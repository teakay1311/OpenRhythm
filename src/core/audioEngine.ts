import { AudioClockSnapshot, BarGoal, SourceMode } from '../types/reovan';

export interface TransportConfig {
  sourceMode: SourceMode;
  audioBuffer: AudioBuffer | null;
  practiceBPM: number;
  firstDownbeatSeconds: number;
  barGoal: BarGoal;
  loopEnabled: boolean;
  countInBeats: 4;
}

export class ReoVanAudioEngine {
  private ctx: AudioContext | null = null;
  private beatGain: GainNode | null = null;
  private clickGain: GainNode | null = null;
  private systemClickGain: GainNode | null = null;

  private masterVolume = 0.7;
  private clickVolume = 0.75;
  private clickEnabled = true;

  // Preview state
  private previewSource: AudioBufferSourceNode | null = null;
  private previewBuffer: AudioBuffer | null = null;
  private previewBeatId: string | null = null;
  private previewStartCtxTime = 0;
  private previewStartOffset = 0;
  private previewPlaying = false;
  private previewClickTimer: number | null = null;
  private previewClickNextBeatTime = 0;
  private previewClickBeatIndex = 0;

  // Calibration click tester state
  private calibTimer: number | null = null;
  private calibStartTime = 0;
  private calibNextBeatIdx = 0;
  private calibBpm = 90;
  private calibRunning = false;

  // Session transport state (Single authority)
  private epochId = 0;
  private phase: AudioClockSnapshot['phase'] = 'idle';
  private activeConfig: TransportConfig | null = null;
  private beatSource: AudioBufferSourceNode | null = null;
  private countInStartCtxTime = 0;
  private downbeatCtxTime = 0;
  private pausedPlayedSeconds = 0;
  private metroTimer: number | null = null;
  private nextMetroBeatIndex = 0;
  private onBeat1StartCb: (() => void) | null = null;
  private beat1Notified = false;
  private onRouteInterruptedCb: (() => void) | null = null;
  private scheduledSessionClicks: Set<OscillatorNode> = new Set();

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.beatGain = this.ctx.createGain();
      this.clickGain = this.ctx.createGain();
      this.systemClickGain = this.ctx.createGain();
      this.beatGain.gain.value = this.masterVolume;
      this.clickGain.gain.value = this.clickEnabled ? this.clickVolume * this.masterVolume : 0;
      this.systemClickGain.gain.value = this.clickVolume * this.masterVolume;
      this.beatGain.connect(this.ctx.destination);
      this.clickGain.connect(this.ctx.destination);
      this.systemClickGain.connect(this.ctx.destination);

      this.ctx.onstatechange = () => {
        if (
          this.ctx &&
          this.ctx.state === 'interrupted' &&
          (this.phase === 'playing' || this.phase === 'countIn')
        ) {
          this.pauseSession();
          this.onRouteInterruptedCb?.();
        }
      };
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setOnRouteInterrupted(cb: (() => void) | null): void {
    this.onRouteInterruptedCb = cb;
  }

  setVolumes(masterVolume: number, clickVolume: number, clickEnabled: boolean): void {
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    this.clickVolume = Math.max(0, Math.min(1, clickVolume));
    this.clickEnabled = clickEnabled;
    if (this.beatGain && this.ctx) {
      this.beatGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.015);
    }
    if (this.clickGain && this.ctx) {
      const effectiveClick = this.clickEnabled ? this.clickVolume * this.masterVolume : 0;
      this.clickGain.gain.setTargetAtTime(effectiveClick, this.ctx.currentTime, 0.015);
    }
    if (this.systemClickGain && this.ctx) {
      const systemVol = this.clickVolume * this.masterVolume;
      this.systemClickGain.gain.setTargetAtTime(systemVol, this.ctx.currentTime, 0.015);
    }
  }

  async decodeAudioBuffer(rawBytes: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    // Always copy bytes so original unmodified ArrayBuffer in memory/IDB is never detached
    const copy = rawBytes.slice(0);
    return ctx.decodeAudioData(copy);
  }

  /** Schedules a crisp studio metronome click directly on the Web Audio timeline */
  private scheduleClickAt(
    ctx: AudioContext,
    time: number,
    accent: boolean,
    options?: { useSystemGain?: boolean; trackSessionNode?: boolean }
  ): void {
    const targetGain = options?.useSystemGain ? this.systemClickGain : this.clickGain;
    if (!targetGain) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 720 : 520, time + 0.035);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(accent ? 0.85 : 0.55, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.048);

    osc.connect(env);
    env.connect(targetGain);
    if (options?.trackSessionNode) {
      this.scheduledSessionClicks.add(osc);
      osc.onended = () => {
        this.scheduledSessionClicks.delete(osc);
        try {
          osc.disconnect();
          env.disconnect();
        } catch {
          // already disconnected
        }
      };
    }
    osc.start(time);
    osc.stop(time + 0.055);
  }

  // ==================== PREVIEW & BEAT TIMING AUDITION ====================

  startPreview(
    beatId: string,
    buffer: AudioBuffer,
    offsetSeconds = 0,
    auditionClick?: { bpm: number; downbeatSeconds: number }
  ): void {
    this.stopPreview();
    this.stopCalibrationTest();
    const ctx = this.ensureContext();
    if (!this.beatGain) return;

    const clampedOffset = Math.max(0, Math.min(buffer.duration - 0.05, offsetSeconds));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 1.0; // Never time-stretch or pitch-shift
    src.connect(this.beatGain);

    const startTime = ctx.currentTime + 0.02;
    src.start(startTime, clampedOffset);

    this.previewSource = src;
    this.previewBuffer = buffer;
    this.previewBeatId = beatId;
    this.previewStartCtxTime = startTime;
    this.previewStartOffset = clampedOffset;
    this.previewPlaying = true;

    src.onended = () => {
      if (this.previewSource === src) {
        this.stopPreview();
      }
    };

    if (auditionClick && auditionClick.bpm >= 50 && auditionClick.bpm <= 240) {
      const spb = 60 / auditionClick.bpm;
      const elapsedFromDownbeat = clampedOffset - auditionClick.downbeatSeconds;
      const nextBeatNum = Math.max(0, Math.ceil(elapsedFromDownbeat / spb));
      this.previewClickBeatIndex = nextBeatNum;
      const nextFileTime = auditionClick.downbeatSeconds + nextBeatNum * spb;
      this.previewClickNextBeatTime = startTime + (nextFileTime - clampedOffset);

      this.previewClickTimer = window.setInterval(() => {
        if (!this.previewPlaying || !this.ctx) return;
        const horizon = this.ctx.currentTime + 0.12;
        while (this.previewClickNextBeatTime < horizon) {
          if (this.previewClickNextBeatTime >= this.ctx.currentTime - 0.01) {
            this.scheduleClickAt(
              this.ctx,
              Math.max(this.ctx.currentTime, this.previewClickNextBeatTime),
              this.previewClickBeatIndex % 4 === 0,
              { useSystemGain: true }
            );
          }
          this.previewClickBeatIndex++;
          this.previewClickNextBeatTime += spb;
        }
      }, 25);
    }
  }

  stopPreview(): void {
    if (this.previewClickTimer !== null) {
      clearInterval(this.previewClickTimer);
      this.previewClickTimer = null;
    }
    if (this.previewSource) {
      try {
        this.previewSource.onended = null;
        this.previewSource.stop();
        this.previewSource.disconnect();
      } catch {
        // already stopped
      }
      this.previewSource = null;
    }
    this.previewPlaying = false;
    this.previewBeatId = null;
  }

  getPreviewState(): {
    playing: boolean;
    beatId: string | null;
    positionSeconds: number;
    durationSeconds: number;
  } {
    if (!this.previewPlaying || !this.ctx || !this.previewBuffer) {
      return { playing: false, beatId: null, positionSeconds: 0, durationSeconds: 0 };
    }
    const elapsed = Math.max(0, this.ctx.currentTime - this.previewStartCtxTime);
    const pos = Math.min(this.previewBuffer.duration, this.previewStartOffset + elapsed);
    return {
      playing: true,
      beatId: this.previewBeatId,
      positionSeconds: pos,
      durationSeconds: this.previewBuffer.duration,
    };
  }

  // ==================== CALIBRATION & METRONOME AUDITION ====================

  startCalibrationTest(bpm = 90, isMetronome = false): void {
    this.stopPreview();
    this.stopCalibrationTest();
    const ctx = this.ensureContext();
    this.calibBpm = Math.max(50, Math.min(200, bpm));
    this.calibStartTime = ctx.currentTime + 0.05;
    this.calibNextBeatIdx = 0;
    this.calibRunning = true;

    const spb = 60 / this.calibBpm;
    this.calibTimer = window.setInterval(() => {
      if (!this.calibRunning || !this.ctx) return;
      const horizon = this.ctx.currentTime + 0.14;
      while (this.calibStartTime + this.calibNextBeatIdx * spb < horizon) {
        const t = this.calibStartTime + this.calibNextBeatIdx * spb;
        this.scheduleClickAt(this.ctx, Math.max(this.ctx.currentTime, t), this.calibNextBeatIdx % 4 === 0, {
          useSystemGain: !isMetronome,
        });
        this.calibNextBeatIdx++;
      }
    }, 25);
  }

  stopCalibrationTest(): void {
    if (this.calibTimer !== null) {
      clearInterval(this.calibTimer);
      this.calibTimer = null;
    }
    this.calibRunning = false;
  }

  getCalibrationBeatProgress(visualCorrectionMs: number): { running: boolean; displayBeats: number } {
    if (!this.calibRunning || !this.ctx) return { running: false, displayBeats: 0 };
    const elapsed = Math.max(0, this.ctx.currentTime - this.calibStartTime);
    const displayBeats = Math.max(0, ((elapsed + visualCorrectionMs / 1000) * this.calibBpm) / 60);
    return { running: true, displayBeats };
  }

  // ==================== PRACTICE SESSION TRANSPORT ====================

  startSession(config: TransportConfig, onBeat1Start?: () => void): number {
    this.stopPreview();
    this.stopCalibrationTest();
    this.stopSession();

    const ctx = this.ensureContext();
    this.epochId += 1;
    this.activeConfig = config;
    this.pausedPlayedSeconds = 0;
    this.beat1Notified = false;
    this.onBeat1StartCb = onBeat1Start ?? null;

    const spb = 60 / config.practiceBPM;
    const leadIn = 0.08;
    this.countInStartCtxTime = ctx.currentTime + leadIn;
    this.downbeatCtxTime = this.countInStartCtxTime + config.countInBeats * spb;
    this.phase = 'countIn';

    // Schedule exact 4 count-in clicks at -4, -3, -2, -1 beats relative to downbeat
    for (let i = 0; i < config.countInBeats; i++) {
      const clickTime = this.countInStartCtxTime + i * spb;
      this.scheduleClickAt(ctx, clickTime, i === 0, {
        useSystemGain: config.sourceMode === 'beat',
        trackSessionNode: true,
      });
    }

    if (config.sourceMode === 'beat' && config.audioBuffer && this.beatGain) {
      this.scheduleBeatSource(ctx, config, this.downbeatCtxTime, config.firstDownbeatSeconds);
    } else if (config.sourceMode === 'metronome') {
      // Schedule continuous metronome clicks starting at beat 0 (Bar 1 Beat 1)
      this.nextMetroBeatIndex = 0;
      this.startMetronomeLookahead(spb);
    }

    return this.epochId;
  }

  private scheduleBeatSource(
    ctx: AudioContext,
    config: TransportConfig,
    whenCtxTime: number,
    fileOffsetSeconds: number
  ): void {
    if (!config.audioBuffer || !this.beatGain) return;
    if (this.beatSource) {
      try {
        this.beatSource.onended = null;
        this.beatSource.stop();
        this.beatSource.disconnect();
      } catch {
        // noop
      }
      this.beatSource = null;
    }

    const src = ctx.createBufferSource();
    src.buffer = config.audioBuffer;
    src.playbackRate.value = 1.0; // Invariant: NEVER alter speed or pitch!

    if (config.loopEnabled) {
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = config.audioBuffer.duration;
    }

    src.connect(this.beatGain);
    const safeOffset = config.loopEnabled
      ? fileOffsetSeconds % config.audioBuffer.duration
      : Math.max(0, Math.min(config.audioBuffer.duration - 0.01, fileOffsetSeconds));

    src.start(whenCtxTime, safeOffset);
    this.beatSource = src;
  }

  private startMetronomeLookahead(spb: number): void {
    if (this.metroTimer !== null) {
      clearInterval(this.metroTimer);
      this.metroTimer = null;
    }
    this.metroTimer = window.setInterval(() => {
      if (!this.ctx || !this.activeConfig) return;
      if (this.phase !== 'countIn' && this.phase !== 'playing') return;
      const horizon = this.ctx.currentTime + 0.14;
      const maxBeats =
        this.activeConfig.barGoal === 'unlimited' ? Infinity : this.activeConfig.barGoal * 4;

      while (
        this.nextMetroBeatIndex < maxBeats &&
        this.downbeatCtxTime + this.nextMetroBeatIndex * spb < horizon
      ) {
        const beatTime = this.downbeatCtxTime + this.nextMetroBeatIndex * spb;
        if (beatTime >= this.ctx.currentTime - 0.015) {
          this.scheduleClickAt(
            this.ctx,
            Math.max(this.ctx.currentTime, beatTime),
            this.nextMetroBeatIndex % 4 === 0,
            { useSystemGain: false, trackSessionNode: true }
          );
        }
        this.nextMetroBeatIndex++;
      }
    }, 25);
  }

  pauseSession(): number {
    if (!this.ctx || (this.phase !== 'playing' && this.phase !== 'countIn')) {
      return this.pausedPlayedSeconds;
    }

    if (this.phase === 'playing') {
      this.pausedPlayedSeconds = Math.max(0, this.ctx.currentTime - this.downbeatCtxTime);
    } else {
      this.pausedPlayedSeconds = 0;
    }

    this.phase = 'paused';
    this.clearScheduledPlaybackNodes();
    return this.pausedPlayedSeconds;
  }

  resumeSession(): number {
    if (!this.ctx || this.phase !== 'paused' || !this.activeConfig) {
      return this.epochId;
    }
    const ctx = this.ensureContext();
    const config = this.activeConfig;
    const spb = 60 / config.practiceBPM;

    this.epochId += 1;
    const resumeDelay = 0.03;
    const resumeCtxTime = ctx.currentTime + resumeDelay;
    // Rebase downbeatCtxTime so elapsed time continues seamlessly from pausedPlayedSeconds
    this.downbeatCtxTime = resumeCtxTime - this.pausedPlayedSeconds;
    this.phase = 'playing';

    if (!this.beat1Notified) {
      this.beat1Notified = true;
      this.onBeat1StartCb?.();
    }

    if (config.sourceMode === 'beat' && config.audioBuffer) {
      const filePos = config.firstDownbeatSeconds + this.pausedPlayedSeconds;
      this.scheduleBeatSource(ctx, config, resumeCtxTime, filePos);
    } else if (config.sourceMode === 'metronome') {
      const currentBeatFloat = this.pausedPlayedSeconds / spb;
      this.nextMetroBeatIndex = Math.ceil(currentBeatFloat - 0.001);
      this.startMetronomeLookahead(spb);
    }

    return this.epochId;
  }

  stopSession(): void {
    this.epochId += 1;
    this.phase = 'idle';
    this.activeConfig = null;
    this.pausedPlayedSeconds = 0;
    this.beat1Notified = false;
    this.onBeat1StartCb = null;
    this.clearScheduledPlaybackNodes();
  }

  private clearScheduledPlaybackNodes(): void {
    if (this.metroTimer !== null) {
      clearInterval(this.metroTimer);
      this.metroTimer = null;
    }
    for (const osc of this.scheduledSessionClicks) {
      try {
        osc.onended = null;
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    }
    this.scheduledSessionClicks.clear();
    if (this.beatSource) {
      try {
        this.beatSource.onended = null;
        this.beatSource.stop();
        this.beatSource.disconnect();
      } catch {
        // already stopped
      }
      this.beatSource = null;
    }
  }

  /**
   * Single-source-of-truth Audio Clock Snapshot per Spec §8.1–8.4:
   * Separates logicalPracticeBeats (for completion, bars, recorder, stats)
   * from displayPracticeBeats (adds visualCorrectionMs strictly for visuals).
   */
  getClockSnapshot(visualCorrectionMs: number): AudioClockSnapshot {
    if (!this.ctx || !this.activeConfig || this.phase === 'idle') {
      return {
        audioEpochId: this.epochId,
        phase: 'idle',
        countInBeat: 0,
        countInFraction: 0,
        playedSinceDownbeatSeconds: 0,
        logicalPracticeBeats: 0,
        displayPracticeBeats: 0,
        currentDisplayBar1: 1,
        currentDisplayBeat1: 1,
        beatFraction: 0,
        barsCompleted: 0,
        loopIndex: 0,
      };
    }

    const config = this.activeConfig;
    const spb = 60 / config.practiceBPM;

    if (this.phase === 'countIn') {
      const now = this.ctx.currentTime;
      if (now < this.downbeatCtxTime) {
        const countElapsed = Math.max(0, now - this.countInStartCtxTime);
        const rawBeat = countElapsed / spb;
        const countInBeat = Math.min(4, Math.floor(rawBeat) + 1);
        const countInFraction = rawBeat - Math.floor(rawBeat);
        return {
          audioEpochId: this.epochId,
          phase: 'countIn',
          countInBeat,
          countInFraction,
          playedSinceDownbeatSeconds: 0,
          logicalPracticeBeats: 0,
          displayPracticeBeats: 0,
          currentDisplayBar1: 1,
          currentDisplayBeat1: 1,
          beatFraction: 0,
          barsCompleted: 0,
          loopIndex: 0,
        };
      } else {
        // Exact boundary reached -> transition to Playing
        this.phase = 'playing';
        if (!this.beat1Notified) {
          this.beat1Notified = true;
          this.onBeat1StartCb?.();
        }
      }
    }

    const playedSinceDownbeatSeconds =
      this.phase === 'paused'
        ? this.pausedPlayedSeconds
        : Math.max(0, this.ctx.currentTime - this.downbeatCtxTime);

    const logicalPracticeBeats = Math.max(0, (playedSinceDownbeatSeconds * config.practiceBPM) / 60);

    // Finite completion check uses strictly logicalPracticeBeats (never visualCorrectionMs!)
    const maxBeats = config.barGoal === 'unlimited' ? Infinity : config.barGoal * 4;
    if (this.phase === 'playing' && logicalPracticeBeats >= maxBeats) {
      this.pausedPlayedSeconds = maxBeats * spb;
      this.phase = 'completed';
      this.clearScheduledPlaybackNodes();
      return {
        audioEpochId: this.epochId,
        phase: 'completed',
        countInBeat: 0,
        countInFraction: 0,
        playedSinceDownbeatSeconds: maxBeats * spb,
        logicalPracticeBeats: maxBeats,
        displayPracticeBeats: maxBeats,
        currentDisplayBar1: config.barGoal === 'unlimited' ? Math.floor(maxBeats / 4) : config.barGoal,
        currentDisplayBeat1: 4,
        beatFraction: 0.999,
        barsCompleted: config.barGoal === 'unlimited' ? Math.floor(maxBeats / 4) : config.barGoal,
        loopIndex:
          config.loopEnabled && config.audioBuffer
            ? Math.floor(playedSinceDownbeatSeconds / config.audioBuffer.duration)
            : 0,
      };
    }

    // Visual display beats include signed visualCorrectionMs, clamped within finite bar N
    const rawDisplayBeats = Math.max(
      0,
      ((playedSinceDownbeatSeconds + visualCorrectionMs / 1000) * config.practiceBPM) / 60
    );
    const displayPracticeBeats =
      config.barGoal === 'unlimited'
        ? rawDisplayBeats
        : Math.min(rawDisplayBeats, maxBeats - 0.0001);

    const currentDisplayBar1 = Math.floor(displayPracticeBeats / 4) + 1;
    const currentDisplayBeat1 = ((Math.floor(displayPracticeBeats) % 4) + 1) as 1 | 2 | 3 | 4;
    const beatFraction = displayPracticeBeats - Math.floor(displayPracticeBeats);
    const barsCompleted = Math.floor(logicalPracticeBeats / 4);
    const loopIndex =
      config.loopEnabled && config.audioBuffer
        ? Math.floor(playedSinceDownbeatSeconds / config.audioBuffer.duration)
        : 0;

    return {
      audioEpochId: this.epochId,
      phase: this.phase,
      countInBeat: 0,
      countInFraction: 0,
      playedSinceDownbeatSeconds,
      logicalPracticeBeats,
      displayPracticeBeats,
      currentDisplayBar1,
      currentDisplayBeat1,
      beatFraction,
      barsCompleted,
      loopIndex,
    };
  }
}

export const audioEngine = new ReoVanAudioEngine();
