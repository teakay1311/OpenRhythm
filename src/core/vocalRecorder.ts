import { SessionSnapshot, VocalDraft, WordPlanSnapshot } from '../types/reovan';
import { createId } from './prng';
import { localStore, lockVocalDraft, VocalChunk } from './storage';

/**
 * Microphone-only Vocal Recorder per Spec §9 & §19A.6:
 * - Never receives digital beat or click playback bus (strictly separate capture context).
 * - Only captures PCM samples during active Playing segments; Pause stops appending
 *   so wall-clock pause silence is NEVER injected into the exported vocal file.
 * - Exports clean 16-bit PCM .WAV and computes lightweight waveform peaks.
 */
export class VocalOnlyRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;

  private chunks: Float32Array[] = [];
  private totalSamples = 0;
  private bufferedSamples = 0;
  private sequence = 0;
  private writes: Promise<void> = Promise.resolve();
  private pending = 0;
  private failedChunks: VocalChunk[] = [];
  private draft: VocalDraft | null = null;
  private releaseLock: (() => void) | null = null;
  private getPlan: (() => WordPlanSnapshot) | null = null;
  private onWriteFailed: (() => void) | null = null;
  private sampleRate = 44100;
  private state: 'idle' | 'prepared' | 'recording' | 'paused' = 'idle';
  private liveLevel = 0;
  private onMicLostCb: (() => void) | null = null;

  async checkAndRequestPermission(): Promise<'granted' | 'denied'> {
    if (!navigator.mediaDevices?.getUserMedia) {
      return 'denied';
    }
    try {
      const testStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false, // Never access camera per §16.2
      });
      testStream.getTracks().forEach((t) => t.stop());
      return 'granted';
    } catch {
      return 'denied';
    }
  }

  async prepare(onMicLost?: () => void): Promise<boolean> {
    await this.discard();
    this.onMicLostCb = onMicLost ?? null;
    if (!navigator.mediaDevices?.getUserMedia) {
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });

      this.stream = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      this.ctx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0; // Never monitor mic back into speakers to avoid feedback

      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        // Compute live RMS level
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / input.length);
        this.liveLevel = Math.min(1, rms * 4.5);

        // Strictly capture PCM only while Playing (not during Count-in or Pause)
        if (this.state === 'recording') {
          this.chunks.push(new Float32Array(input));
          this.totalSamples += input.length;
          this.bufferedSamples += input.length;
          if (this.bufferedSamples >= this.sampleRate) this.flush();
          if (this.pending >= 2) this.stopAfterWriteError();
        }
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      // Monitor hardware mic unplug / permission revocation
      stream.getAudioTracks().forEach((track) => {
        track.onended = () => {
          if (this.state !== 'idle') {
            this.state = 'idle';
            this.flush();
            this.releaseHardware();
            this.onMicLostCb?.();
          }
        };
      });

      this.stream = stream;
      this.ctx = ctx;
      this.sourceNode = source;
      this.processorNode = processor;
      this.silentGain = silentGain;
      this.sampleRate = ctx.sampleRate;
      this.chunks = [];
      this.totalSamples = 0;
      this.state = 'prepared';
      return true;
    } catch {
      await this.discard();
      return false;
    }
  }

  async bind(snapshot: SessionSnapshot, getPlan: () => WordPlanSnapshot, onWriteFailed: () => void) {
    const id = createId('vocal');
    this.releaseLock = await lockVocalDraft(id);
    if (!this.releaseLock) throw new Error('STORAGE_UNAVAILABLE');
    this.getPlan = getPlan;
    this.onWriteFailed = onWriteFailed;
    this.draft = {
      id, sessionId: snapshot.id, sessionSnapshot: snapshot, createdAt: snapshot.createdAt,
      durationSeconds: 0, sampleRate: this.sampleRate, format: 'wav', status: 'recording',
      beatTitle: snapshot.beatTitle, producer: snapshot.beatProducer, barsCompleted: 0,
      practiceLanguage: snapshot.setup.practiceLanguage, waveformPeaks: [],
    };
  }

  private flush() {
    if (!this.draft || !this.getPlan || !this.bufferedSamples) return;
    const samples = this.bufferedSamples;
    const pcm = new ArrayBuffer(samples * 2);
    const view = new DataView(pcm);
    let offset = 0;
    let peak = 0;
    for (const input of this.chunks) {
      for (const value of input) {
        const sample = Math.max(-1, Math.min(1, value));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
        peak = Math.max(peak, Math.abs(sample));
      }
    }
    this.chunks = [];
    this.bufferedSamples = 0;
    const chunk: VocalChunk = { draftId: this.draft.id, sequence: this.sequence++,
      pcm: new Blob([pcm]), samples, peak };
    const draft = { ...this.draft, durationSeconds: this.getDurationSeconds() };
    const plan = this.getPlan();
    this.pending++;
    this.writes = this.writes.then(async () => {
      try {
        if (this.failedChunks.length) throw new Error('STORAGE_ABORTED');
        await localStore.saveVocalChunk(draft, chunk, plan);
      } catch {
        this.failedChunks.push(chunk);
        this.stopAfterWriteError();
      } finally {
        this.pending--;
      }
    });
  }

  private stopAfterWriteError() {
    const wasActive = this.state !== 'idle';
    this.state = 'idle';
    this.releaseHardware();
    if (wasActive) this.onWriteFailed?.();
  }

  start(): void {
    if (this.state === 'prepared' || this.state === 'paused') {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      this.state = 'recording';
    }
  }

  pause(): void {
    if (this.state === 'recording') {
      this.state = 'paused';
      this.liveLevel = 0;
      this.flush();
    }
  }

  resume(): void {
    if (this.state === 'paused') {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      this.state = 'recording';
    }
  }

  hasRecordedData(): boolean {
    return this.totalSamples > 0;
  }

  getLiveLevel(): number {
    return this.state === 'recording' ? this.liveLevel : 0;
  }

  getDurationSeconds(): number {
    return this.totalSamples / this.sampleRate;
  }

  async finalize(barsCompleted: number): Promise<VocalDraft | null> {
    this.state = 'idle';
    this.releaseHardware();
    this.flush();
    await this.writes;
    if (!this.draft || !this.totalSamples) return null;
    const persisted = await localStore.getVocalChunks(this.draft.id);
    return assembleVocalDraft({ ...this.draft, barsCompleted, status: 'finalized' },
      [...persisted, ...this.failedChunks]);
  }

  finish() {
    this.releaseLock?.();
    this.releaseLock = null;
    this.draft = null;
    this.getPlan = null;
    this.onWriteFailed = null;
    this.chunks = [];
    this.failedChunks = [];
    this.totalSamples = 0;
    this.bufferedSamples = 0;
    this.sequence = 0;
    this.liveLevel = 0;
  }

  async discard(): Promise<void> {
    this.pause();
    const id = this.draft?.id;
    await this.writes;
    if (id) await localStore.deleteLockedVocalDraft(id);
    this.state = 'idle';
    this.releaseHardware();
    this.finish();
  }

  private releaseHardware(): void {
    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {
        // noop
      }
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // noop
      }
      this.sourceNode = null;
    }
    if (this.silentGain) {
      try {
        this.silentGain.disconnect();
      } catch {
        // noop
      }
      this.silentGain = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export function assembleVocalDraft(draft: VocalDraft, pieces: VocalChunk[]): VocalDraft | null {
  const chunks = [...pieces].sort((a, b) => a.sequence - b.sequence);
  if (!chunks.length) return null;
  const samples = chunks.reduce((sum, chunk) => sum + chunk.samples, 0);
  const dataBytes = samples * 2;
  const sampleRate = draft.sampleRate;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(off + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  const waveformPeaks = Array<number>(64).fill(0);
  let position = 0;
  for (const chunk of chunks) {
    const first = Math.floor(position * 64 / samples);
    position += chunk.samples;
    const last = Math.min(63, Math.ceil(position * 64 / samples) - 1);
    for (let i = first; i <= last; i++) {
      waveformPeaks[i] = Math.max(waveformPeaks[i], Math.min(1, chunk.peak * 1.4));
    }
  }
  return {
    ...draft,
    durationSeconds: samples / sampleRate,
    wavBlob: new Blob([header, ...chunks.map((chunk) => chunk.pcm)], { type: 'audio/wav' }),
    waveformPeaks,
  };
}

export const vocalRecorder = new VocalOnlyRecorder();
