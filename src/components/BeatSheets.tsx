import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Play,
  RotateCcw,
  Sliders,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BeatEnergy,
  BeatGenre,
  BeatItem,
  BeatMood,
  LanguageCode,
  LoopEvidence,
} from '../types/reovan';
import { t } from '../i18n/translations';
import {
  evaluateLoopMetrics,
  processTapBpm,
  resolveEffectiveDownbeat,
  resolveEffectiveSourceBPM,
  isLoopEvidenceValid,
  TapBpmState,
} from '../core/preflight';
import { audioEngine } from '../core/audioEngine';
import { localStore } from '../core/storage';
import { sha256Hex } from '../core/prng';

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, '0');
  return `${m}:${s}`;
}

/* ==================== BEAT DETAILS & CREDITS SHEET ==================== */

interface BeatDetailsSheetProps {
  uiLanguage: LanguageCode;
  beat: BeatItem;
  onClose: () => void;
  onOpenTiming: () => void;
  onDeleteImported?: () => void;
}

export const BeatDetailsSheet: React.FC<BeatDetailsSheetProps> = ({
  uiLanguage,
  beat,
  onClose,
  onOpenTiming,
  onDeleteImported,
}) => {
  const effBpm = resolveEffectiveSourceBPM(beat);
  const effDownbeat = resolveEffectiveDownbeat(beat) ?? 0;

  const renderLoopStatus = (ev: LoopEvidence | null) => {
    if (!ev || ev.status === 'unverified') {
      return <span className="text-[var(--text-muted)]">{t(uiLanguage, 'details.loopUnverified')}</span>;
    }
    if (ev.status === 'verifiedPublisher') {
      return <span className="text-[var(--success)] font-semibold">{t(uiLanguage, 'details.loopVerifiedPub')}</span>;
    }
    if (ev.status === 'verifiedUser') {
      return <span className="text-[var(--brand-gold-text)] font-semibold">{t(uiLanguage, 'details.loopVerifiedUser')}</span>;
    }
    return <span className="text-[var(--danger)]">{t(uiLanguage, 'details.loopRejected')}</span>;
  };

  const currentEvidence = (mode: 'normal' | 'half') => {
    const evidence = beat.loopEvidence[mode];
    if (!evidence || evidence.status === 'rejected') return evidence;
    const downbeat = resolveEffectiveDownbeat(beat);
    return effBpm != null && downbeat != null && isLoopEvidenceValid(beat, mode, effBpm, downbeat)
      ? evidence : null;
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-start justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">{beat.meta.title}</h3>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {t(uiLanguage, 'beat.producedBy')} <strong className="text-[var(--text-primary)]">{beat.meta.producer}</strong>
          </p>
          <p className="text-[var(--success)] mt-2 inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t(uiLanguage, 'details.originalUnmodified')}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenTiming}
          className="px-3.5 py-2 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{t(uiLanguage, 'details.editTiming')}</span>
        </button>
      </div>

      {/* Metadata rows */}
      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
        <div className="py-2.5 flex items-center justify-between gap-4">
          <span className="text-[var(--text-muted)]">{t(uiLanguage, 'details.license')}</span>
          <div className="text-right text-[var(--text-primary)] font-medium">
            <span>{beat.meta.licenseID ?? (beat.meta.sourceType === 'imported' ? 'Local User File' : '—')}</span>
            {beat.meta.licenseURL && (
              <a
                href={beat.meta.licenseURL}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 text-[var(--brand-gold-text)] hover:underline inline-flex items-center gap-1"
              >
                <span>Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>

        <div className="py-2.5 flex items-start justify-between gap-4">
          <span className="text-[var(--text-muted)] shrink-0">{t(uiLanguage, 'details.attribution')}</span>
          <span className="text-[var(--text-secondary)] text-right">
            {beat.meta.attribution ?? `${beat.meta.title} — ${beat.meta.producer}`}
          </span>
        </div>

        <div className="py-2.5 flex items-center justify-between gap-4">
          <span className="text-[var(--text-muted)]">BPM / Tempo</span>
          <span className="font-mono-num text-[var(--text-primary)]">
            {effBpm !== null ? `${effBpm} BPM (4/4)` : t(uiLanguage, 'beat.unconfirmedBpm')}
            {effBpm !== null && effBpm / 2 >= 50 && ` · Half-time ${effBpm / 2} BPM`}
          </span>
        </div>

        <div className="py-2.5 flex items-center justify-between gap-4">
          <span className="text-[var(--text-muted)]">{t(uiLanguage, 'details.downbeat')}</span>
          <span className="font-mono-num text-[var(--text-primary)]">{formatSec(effDownbeat)}</span>
        </div>

        <div className="py-2.5 flex items-center justify-between gap-4">
          <span className="text-[var(--text-muted)]">{t(uiLanguage, 'details.duration')}</span>
          <span className="font-mono-num text-[var(--text-primary)]">
            {formatSec(beat.meta.durationSeconds)} ({beat.meta.sampleRate} Hz)
          </span>
        </div>

        <div className="py-2.5 flex items-center justify-between gap-4">
          <span className="text-[var(--text-muted)]">{t(uiLanguage, 'details.loopEvidence')} (Normal)</span>
          {renderLoopStatus(currentEvidence('normal'))}
        </div>

        <div className="py-2.5 flex items-center justify-between gap-4">
          <span className="text-[var(--text-muted)]">{t(uiLanguage, 'details.loopEvidence')} (Half-time)</span>
          {renderLoopStatus(currentEvidence('half'))}
        </div>

        <div className="py-2.5 flex items-start justify-between gap-4">
          <span className="text-[var(--text-muted)] shrink-0">{t(uiLanguage, 'details.sha256')}</span>
          <span className="font-mono-num text-[11px] text-[var(--text-secondary)] break-all text-right">
            {beat.meta.originalFileHashSHA256}
          </span>
        </div>
      </div>

      <p className="text-[var(--text-muted)] bg-[var(--bg-surface)] px-3.5 py-2.5 rounded-lg border border-[var(--border-subtle)]">
        {t(uiLanguage, 'details.downbeatNotice', { time: formatSec(effDownbeat) })}
      </p>

      <div className="flex items-center justify-between pt-1">
        {beat.meta.sourceType === 'imported' && onDeleteImported ? (
          <button
            type="button"
            onClick={onDeleteImported}
            className="px-3.5 py-2 rounded-lg bg-[var(--danger-bg)] hover:opacity-90 text-[var(--danger)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t(uiLanguage, 'details.deleteImported')}</span>
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold cursor-pointer"
        >
          {t(uiLanguage, 'details.close')}
        </button>
      </div>
    </div>
  );
};

/* ==================== BEAT TIMING CALIBRATION SHEET (§3.3) ==================== */

interface BeatTimingSheetProps {
  uiLanguage: LanguageCode;
  beat: BeatItem;
  audioBuffer: AudioBuffer | null;
  saving: boolean;
  onSaveTiming: (params: {
    bpm: number;
    downbeatSeconds: number;
    userLoopVerifiedNormal?: LoopEvidence;
    userLoopVerifiedHalf?: LoopEvidence;
  }) => void;
  onRestoreTiming: () => void;
  onClose: () => void;
}

export const BeatTimingSheet: React.FC<BeatTimingSheetProps> = ({
  uiLanguage,
  beat,
  audioBuffer,
  saving,
  onSaveTiming,
  onRestoreTiming,
  onClose,
}) => {
  const initialBpm = resolveEffectiveSourceBPM(beat) ?? beat.meta.sourceBPM ?? 90;
  const initialDownbeat = resolveEffectiveDownbeat(beat) ?? beat.meta.firstDownbeatSeconds ?? 0;

  const [bpmInput, setBpmInput] = useState(String(initialBpm));
  const [downbeatInput, setDownbeatInput] = useState(initialDownbeat.toFixed(3));
  const [auditionClick, setAuditionClick] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playPos, setPlayPos] = useState(0);
  const [verifyNormalLoop, setVerifyNormalLoop] = useState(
    beat.loopEvidence.normal?.status === 'verifiedUser' ||
      beat.loopEvidence.normal?.status === 'verifiedPublisher'
  );
  const [verifyHalfLoop, setVerifyHalfLoop] = useState(
    beat.loopEvidence.half?.status === 'verifiedUser' ||
      beat.loopEvidence.half?.status === 'verifiedPublisher'
  );
  const [tapState, setTapState] = useState<TapBpmState>({
    timestampsMs: [],
    estimatedBpm: null,
    tapCount: 0,
    outOfRange: false,
  });

  const isPlayingRef = useRef(false);
  const playPosRef = useRef(0);

  const parsedBpm = Number(bpmInput);
  const parsedDownbeat = downbeatInput.trim() ? Number(downbeatInput) : Number.NaN;
  const bpmValid = Number.isFinite(parsedBpm) && parsedBpm >= 50 && parsedBpm <= 240;
  const downbeatValid =
    Number.isFinite(parsedDownbeat) &&
    parsedDownbeat >= 0 &&
    parsedDownbeat < beat.meta.durationSeconds;

  useEffect(() => {
    const id = window.setInterval(() => {
      const st = audioEngine.getPreviewState();
      if (st.playing && st.beatId === `timing_${beat.meta.id}`) {
        isPlayingRef.current = true;
        playPosRef.current = st.positionSeconds;
        setIsPlaying(true);
        setPlayPos(st.positionSeconds);
      } else {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    }, 50);
    return () => {
      clearInterval(id);
      isPlayingRef.current = false;
      audioEngine.stopPreview();
    };
  }, [beat.meta.id]);

  const startOrSeekPreview = (offset: number) => {
    if (!audioBuffer) return;
    audioEngine.startPreview(
      `timing_${beat.meta.id}`,
      audioBuffer,
      offset,
      auditionClick && bpmValid && downbeatValid
        ? { bpm: parsedBpm, downbeatSeconds: parsedDownbeat }
        : undefined
    );
    playPosRef.current = offset;
    isPlayingRef.current = true;
    setPlayPos(offset);
    setIsPlaying(true);
  };

  // Live-sync click audition whenever BPM, downbeat, or click toggle changes while playing
  useEffect(() => {
    if (!isPlayingRef.current || !audioBuffer) return;
    const timer = window.setTimeout(() => {
      if (!isPlayingRef.current) return;
      const st = audioEngine.getPreviewState();
      const offset = st.playing && st.beatId === `timing_${beat.meta.id}` ? st.positionSeconds : playPosRef.current;
      audioEngine.startPreview(
        `timing_${beat.meta.id}`,
        audioBuffer,
        offset,
        auditionClick && bpmValid && downbeatValid
          ? { bpm: parsedBpm, downbeatSeconds: parsedDownbeat }
          : undefined
      );
    }, 120);
    return () => clearTimeout(timer);
  }, [auditionClick, parsedBpm, parsedDownbeat, bpmValid, downbeatValid, audioBuffer, beat.meta.id]);

  const togglePlay = () => {
    if (isPlaying) {
      audioEngine.stopPreview();
      setIsPlaying(false);
    } else {
      startOrSeekPreview(playPos);
    }
  };

  const nudgeDownbeat = (deltaSec: number) => {
    const cur = Number.isFinite(parsedDownbeat) ? parsedDownbeat : 0;
    const next = Math.max(0, Math.min(beat.meta.durationSeconds - 0.1, cur + deltaSec));
    setDownbeatInput(next.toFixed(3));
  };

  const handleSave = () => {
    if (saving || !bpmValid || !downbeatValid) return;
    audioEngine.stopPreview();

    let userLoopNormal: LoopEvidence | undefined;
    let userLoopHalf: LoopEvidence | undefined;
    if (beat.meta.sourceType === 'imported') {
      userLoopNormal = evaluateLoopMetrics({
        beat,
        countingMode: 'normal',
        effectiveSourceBPM: parsedBpm,
        effectiveDownbeat: parsedDownbeat,
        seamAuditionAccepted: verifyNormalLoop,
      });
      userLoopHalf = evaluateLoopMetrics({
        beat,
        countingMode: 'half',
        effectiveSourceBPM: parsedBpm,
        effectiveDownbeat: parsedDownbeat,
        seamAuditionAccepted: verifyHalfLoop,
      });
    }

    onSaveTiming({
      bpm: parsedBpm,
      downbeatSeconds: parsedDownbeat,
      userLoopVerifiedNormal: userLoopNormal,
      userLoopVerifiedHalf: userLoopHalf,
    });
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-bold text-[var(--text-primary)]">{beat.meta.title}</div>
          <div className="text-[var(--text-secondary)]">
            {t(uiLanguage, 'beat.producedBy')} {beat.meta.producer}
          </div>
        </div>
        <span className="font-mono-num text-[var(--text-muted)]">
          {formatSec(beat.meta.durationSeconds)}
        </span>
      </div>

      {/* Preview Player + Seek Bar */}
      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!audioBuffer}
            onClick={togglePlay}
            className="w-10 h-10 rounded-lg bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isPlaying ? <Square className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <div className="flex-1 space-y-1">
            <input
              type="range"
              min={0}
              max={beat.meta.durationSeconds}
              step={0.01}
              value={playPos}
              onChange={(e) => {
                const v = Number(e.target.value);
                setPlayPos(v);
                if (isPlaying) startOrSeekPreview(v);
              }}
              className="w-full"
            />
            <div className="flex items-center justify-between font-mono-num text-[11px] text-[var(--text-muted)]">
              <span>{formatSec(playPos)}</span>
              <span>Downbeat: {downbeatValid ? formatSec(parsedDownbeat) : '—'}</span>
              <span>{formatSec(beat.meta.durationSeconds)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="inline-flex items-center gap-2 text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={auditionClick}
              onChange={(e) => setAuditionClick(e.target.checked)}
              className="accent-[var(--brand-gold)]"
            />
            <span>{t(uiLanguage, 'timing.auditionClick')}</span>
          </label>
          <button
            type="button"
            onClick={() => setDownbeatInput(playPos.toFixed(3))}
            className="px-3 py-1.5 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] font-semibold cursor-pointer"
          >
            {t(uiLanguage, 'timing.setDownbeatHere')} ({playPos.toFixed(2)}s)
          </button>
        </div>
      </div>

      {/* BPM & Tap BPM + Downbeat Nudge */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
          <label className="block space-y-1.5">
            <span className="text-[var(--text-secondary)] font-medium">{t(uiLanguage, 'timing.effectiveBpm')}</span>
            <input
              type="number"
              step={0.1}
              value={bpmInput}
              onChange={(e) => setBpmInput(e.target.value)}
              className="w-full bg-[var(--bg-panel)] border border-[var(--border-strong)] rounded-lg px-3 py-2 font-mono-num text-base font-bold text-[var(--text-primary)]"
            />
          </label>
          {!bpmValid && <p className="text-[var(--danger)]">{t(uiLanguage, 'timing.invalidBpm')}</p>}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                setTapState((prev) => processTapBpm(prev.timestampsMs, performance.now(), 50, 240))
              }
              className="px-3.5 py-2 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold cursor-pointer"
            >
              {t(uiLanguage, 'metro.tapBpm')} {tapState.tapCount > 0 ? `(${tapState.tapCount})` : ''}
            </button>
            {tapState.estimatedBpm !== null && !tapState.outOfRange && (
              <button
                type="button"
                onClick={() => setBpmInput(String(Math.round(tapState.estimatedBpm!)))}
                className="px-3 py-2 rounded-lg bg-[var(--brand-gold)] text-[var(--brand-gold-ink)] font-bold cursor-pointer"
              >
                {t(uiLanguage, 'metro.useBpm')} ({Math.round(tapState.estimatedBpm)})
              </button>
            )}
          </div>
          {bpmValid && (
            <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
              Normal: {parsedBpm} BPM · Half-time: {(parsedBpm / 2).toFixed(1)} BPM
              {parsedBpm / 2 < 50 ? ' (disabled < 50)' : ''}
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
          <label className="block space-y-1.5">
            <span className="text-[var(--text-secondary)] font-medium">{t(uiLanguage, 'timing.downbeatSec')}</span>
            <input
              type="number"
              step={0.01}
              value={downbeatInput}
              onChange={(e) => setDownbeatInput(e.target.value)}
              className="w-full bg-[var(--bg-panel)] border border-[var(--border-strong)] rounded-lg px-3 py-2 font-mono-num text-base font-bold text-[var(--text-primary)]"
            />
          </label>
          {!downbeatValid && <p className="text-[var(--danger)]">{t(uiLanguage, 'timing.invalidDownbeat')}</p>}

          <div className="grid grid-cols-4 gap-1.5 font-mono-num">
            {[-0.05, -0.01, 0.01, 0.05].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => nudgeDownbeat(d)}
                className="py-1.5 rounded bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {d > 0 ? `+${d * 1000}ms` : `${d * 1000}ms`}
              </button>
            ))}
          </div>

          {beat.meta.sourceType === 'imported' && (
            <div className="space-y-1.5 pt-1">
              <label className="flex items-start gap-2 text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifyNormalLoop}
                  onChange={(e) => setVerifyNormalLoop(e.target.checked)}
                  className="accent-[var(--brand-gold)] mt-0.5"
                />
                <span>{t(uiLanguage, 'timing.verifyLoopUser')}</span>
              </label>
              {bpmValid && parsedBpm / 2 >= 50 && (
                <label className="flex items-start gap-2 text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifyHalfLoop}
                    onChange={(e) => setVerifyHalfLoop(e.target.checked)}
                    className="accent-[var(--brand-gold)] mt-0.5"
                  />
                  <span>
                    {uiLanguage === 'vi'
                      ? 'Xác nhận vòng lặp Half-time (½×) khớp nhịp liền mạch'
                      : 'Confirm Half-time (½×) loop seam is beat-accurate'}
                  </span>
                </label>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer buttons */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            audioEngine.stopPreview();
            onRestoreTiming();
          }}
          className="px-3.5 py-2 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-secondary)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{t(uiLanguage, 'timing.restore')}</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              audioEngine.stopPreview();
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-[var(--bg-panel-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold cursor-pointer"
          >
            {t(uiLanguage, 'details.close')}
          </button>
          <button
            type="button"
            disabled={saving || !bpmValid || !downbeatValid}
            onClick={handleSave}
            className={`px-5 py-2 rounded-lg font-bold ${
              bpmValid && downbeatValid
                ? 'bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] cursor-pointer'
                : 'bg-[var(--brand-gold)]/35 text-[var(--brand-gold-ink)]/50 cursor-not-allowed'
            }`}
          >
            {t(uiLanguage, 'timing.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== IMPORT BEAT SHEET (§4.3) ==================== */

interface ImportBeatSheetProps {
  uiLanguage: LanguageCode;
  existingHashes: Map<string, BeatItem>;
  onDuplicateFound: (existingBeat: BeatItem) => void;
  onImportCommitted: (params: {
    rawBytes: ArrayBuffer;
    sha256: string;
    fileName: string;
    durationSeconds: number;
    sampleRate: number;
    decodedFrameCount: number;
    title: string;
    producer: string;
    genre: BeatGenre;
    mood: BeatMood;
    energy: BeatEnergy;
    sourceBPM: number | null;
    firstDownbeatSeconds: number;
  }) => Promise<void>;
  onClose: () => void;
}

export const ImportBeatSheet: React.FC<ImportBeatSheetProps> = ({
  uiLanguage,
  existingHashes,
  onDuplicateFound,
  onImportCommitted,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<{
    rawBytes: ArrayBuffer;
    sha256: string;
    fileName: string;
    durationSeconds: number;
    sampleRate: number;
    decodedFrameCount: number;
  } | null>(null);

  const [title, setTitle] = useState('');
  const [producer, setProducer] = useState(t(uiLanguage, 'beat.unknownProducer'));
  const [genre, setGenre] = useState<BeatGenre>('boom-bap');
  const [mood, setMood] = useState<BeatMood>('chill');
  const [energy, setEnergy] = useState<BeatEnergy>('medium');
  const [bpmStr, setBpmStr] = useState('');
  const [downbeatStr, setDownbeatStr] = useState('0.00');

  const handleFile = async (file: File) => {
    setError(null);
    setDecoding(true);
    setDecoded(null);
    try {
      const rawBytes = await file.arrayBuffer();
      const hash = await sha256Hex(rawBytes);

      const dup = existingHashes.get(hash);
      const imported = dup?.meta.sourceType === 'imported' ? await localStore.findImportedBeat(hash) : null;
      if (dup && (dup.meta.sourceType === 'bundled' || (imported?.id === dup.meta.id && !dup.missingAudio))) {
        onDuplicateFound(dup);
        return;
      }

      const buffer = await audioEngine.decodeAudioBuffer(rawBytes);
      setDecoded({
        rawBytes,
        sha256: hash,
        fileName: file.name,
        durationSeconds: buffer.duration,
        sampleRate: buffer.sampleRate,
        decodedFrameCount: buffer.length,
      });
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch {
      setError(t(uiLanguage, 'err.BEAT_DECODE_FAILED'));
    } finally {
      setDecoding(false);
    }
  };

  const parsedBpm = bpmStr.trim() ? Number(bpmStr) : null;
  const bpmInvalid =
    parsedBpm !== null && (!Number.isFinite(parsedBpm) || parsedBpm < 50 || parsedBpm > 240);
  const parsedDownbeat = Number(downbeatStr);
  const downbeatInvalid =
    !Number.isFinite(parsedDownbeat) ||
    parsedDownbeat < 0 ||
    (decoded !== null && parsedDownbeat >= decoded.durationSeconds);

  const canSave =
    !saving && decoded !== null &&
    title.trim().length > 0 &&
    producer.trim().length > 0 &&
    !bpmInvalid &&
    !downbeatInvalid;

  return (
    <div className="space-y-4 text-xs">
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFile(f);
        }}
        className="p-6 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--brand-gold)] transition-colors text-center cursor-pointer"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp3,.wav,.m4a,audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.currentTarget.value = '';
            if (f) void handleFile(f);
          }}
        />
        <Upload className="w-6 h-6 text-[var(--brand-gold-text)] mx-auto mb-2" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{t(uiLanguage, 'import.dropzone')}</p>
        <p className="text-[var(--text-muted)] mt-1">MP3 · WAV · M4A</p>
        {decoding && <p className="text-[var(--brand-gold-text)] mt-2">Decoding & SHA-256...</p>}
        {decoded && (
          <p className="font-mono-num text-[var(--success)] mt-2">
            {t(uiLanguage, 'import.fileInfo', {
              duration: decoded.durationSeconds.toFixed(1),
              hash: decoded.sha256.slice(0, 14) + '…',
            })}
          </p>
        )}
      </div>

      {error && (
        <p className="p-3 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger)]/40">
          {error}
        </p>
      )}

      {decoded && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'import.beatTitle')}</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'import.producer')}</span>
            <input
              type="text"
              value={producer}
              onChange={(e) => setProducer(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-[var(--text-primary)]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'beat.filter.genre')}</span>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value as BeatGenre)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-[var(--text-primary)]"
            >
              {(['boom-bap', 'trap', 'lo-fi', 'old-school', 'jazz-hop', 'drill', 'other'] as BeatGenre[]).map(
                (g) => (
                  <option key={g} value={g}>
                    {t(uiLanguage, `beat.genre.${g}`)}
                  </option>
                )
              )}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'beat.filter.mood')}</span>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value as BeatMood)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-2.5 py-2 text-[var(--text-primary)]"
              >
                {(['chill', 'energetic', 'dark', 'melodic', 'uplifting'] as BeatMood[]).map((m) => (
                  <option key={m} value={m}>
                    {t(uiLanguage, `beat.mood.${m}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'beat.filter.energy')}</span>
              <select
                value={energy}
                onChange={(e) => setEnergy(e.target.value as BeatEnergy)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-2.5 py-2 text-[var(--text-primary)]"
              >
                {(['low', 'medium', 'high'] as BeatEnergy[]).map((en) => (
                  <option key={en} value={en}>
                    {t(uiLanguage, `beat.energy.${en}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'import.bpmOptional')}</span>
            <input
              type="number"
              step={0.5}
              placeholder="e.g. 92"
              value={bpmStr}
              onChange={(e) => setBpmStr(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 font-mono-num text-[var(--text-primary)]"
            />
            {bpmInvalid && <span className="text-[var(--danger)]">BPM: 50–240</span>}
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)] block">{t(uiLanguage, 'import.downbeatOptional')}</span>
            <input
              type="number"
              step={0.01}
              value={downbeatStr}
              onChange={(e) => setDownbeatStr(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-2 font-mono-num text-[var(--text-primary)]"
            />
          </label>
        </div>
      )}

      <p className="text-[var(--text-muted)]">{t(uiLanguage, 'import.licenseNote')}</p>

      <div className="flex justify-end gap-2.5 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg bg-[var(--bg-panel-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold cursor-pointer"
        >
          {t(uiLanguage, 'details.close')}
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={async () => {
            if (!decoded || !canSave) return;
            setSaving(true);
            setError(null);
            try {
              await onImportCommitted({
              ...decoded,
              title: title.trim(),
              producer: producer.trim(),
              genre,
              mood,
              energy,
              sourceBPM: parsedBpm,
                firstDownbeatSeconds: parsedDownbeat,
              });
            } catch {
              setError(t(uiLanguage, 'err.STORAGE_WRITE'));
            } finally {
              setSaving(false);
            }
          }}
          className={`px-5 py-2 rounded-lg font-bold ${
            canSave
              ? 'bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] cursor-pointer'
              : 'bg-[var(--brand-gold)]/35 text-[var(--brand-gold-ink)]/50 cursor-not-allowed'
          }`}
        >
          {t(uiLanguage, 'import.saveBeat')}
        </button>
      </div>
    </div>
  );
};
