import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Home,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  StopCircle,
  Trash2,
} from 'lucide-react';
import { LanguageCode, SessionResult, VocalDraft } from '../types/reovan';
import { t } from '../i18n/translations';

export type SummaryResult = Pick<SessionResult, 'sessionId' | 'status' | 'playingSeconds' | 'barsCompleted' | 'practiceLanguage'> &
  Partial<Omit<SessionResult, 'sessionId' | 'status' | 'playingSeconds' | 'barsCompleted' | 'practiceLanguage'>>;

interface SummaryViewProps {
  uiLanguage: LanguageCode;
  result: SummaryResult;
  saveStatus: 'saving' | 'failed' | null;
  onRetrySave: () => void;
  vocalDraft: VocalDraft | null;
  onReplaySamePlan?: () => void;
  onNewWords?: () => void;
  onGoHome: () => void;
  onSaveVocalWav: (draft: VocalDraft) => void;
  onDeleteVocal: (draft: VocalDraft) => void;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${m}:${s.toString().padStart(2, '0')}.${tenths}`;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  uiLanguage,
  result,
  saveStatus,
  onRetrySave,
  vocalDraft,
  onReplaySamePlan,
  onNewWords,
  onGoHome,
  onSaveVocalWav,
  onDeleteVocal,
}) => {
  const isCompleted = result.status === 'completed';
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlayingVocal, setIsPlayingVocal] = useState(false);
  const [vocalProgress, setVocalProgress] = useState(0);

  useEffect(() => {
    if (!vocalDraft?.wavBlob) {
      setAudioUrl(null);
      return;
    }
    const url = URL.createObjectURL(vocalDraft.wavBlob);
    setAudioUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      setIsPlayingVocal(false);
      setVocalProgress(0);
    };
  }, [vocalDraft?.id, vocalDraft?.wavBlob]);

  const togglePlayVocal = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlayingVocal) {
      el.pause();
      setIsPlayingVocal(false);
    } else {
      void el.play();
      setIsPlayingVocal(true);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-8 flex items-center justify-center">
      <div className="w-full max-w-2xl bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-2xl divide-y divide-[var(--border-subtle)] shadow-sm">
        {/* Heading */}
        <div className="p-6 md:p-7 space-y-1.5">
          <div className="inline-flex items-center gap-2.5">
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5 text-[var(--success)]" />
            ) : (
              <StopCircle className="w-5 h-5 text-[var(--brand-gold-text)]" />
            )}
            <h1 className="font-display text-xl font-extrabold text-[var(--text-primary)]">
              {isCompleted
                ? t(uiLanguage, 'summary.completedTitle')
                : t(uiLanguage, 'summary.stoppedTitle')}
            </h1>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {t(uiLanguage, 'summary.honestNote')}
          </p>
          {saveStatus === 'failed' && (
            <p role="alert" className="text-[var(--danger)] text-xs">
              {t(uiLanguage, 'summary.unsavedSession')}{' '}
              <button type="button" className="underline" onClick={onRetrySave}>{t(uiLanguage, 'action.retry')}</button>
            </p>
          )}
          {saveStatus === 'saving' && <p role="status">{t(uiLanguage, 'summary.savingSession')}</p>}
          {!isCompleted && (
            <p className="text-xs text-[var(--brand-gold-text)] font-medium">
              {t(uiLanguage, 'summary.notCountedStats')}
            </p>
          )}
        </div>

        {/* Unboxed 3-Column Tabular Metrics Band */}
        <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)]">
          <div className="p-5 md:p-6">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {t(uiLanguage, 'summary.barsCompleted')}
            </div>
            <div className="font-mono-num text-2xl md:text-3xl font-extrabold text-[var(--brand-gold-text)] mt-1">
              {result.barsCompleted}
              {result.barGoal != null && result.barGoal !== 'unlimited' && (
                <span className="text-sm font-medium text-[var(--text-muted)]">
                  {' '}
                  / {result.barGoal}
                </span>
              )}
            </div>
          </div>

          <div className="p-5 md:p-6">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {t(uiLanguage, 'summary.playingTime')}
            </div>
            <div className="font-mono-num text-2xl md:text-3xl font-extrabold text-[var(--text-primary)] mt-1">
              {formatDuration(result.playingSeconds)}
            </div>
          </div>

          <div className="p-5 md:p-6">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {t(uiLanguage, 'summary.tempo')}
            </div>
            <div className="font-mono-num text-2xl md:text-3xl font-extrabold text-[var(--text-primary)] mt-1">
              {result.practiceBPM == null ? '—' : Math.round(result.practiceBPM * 10) / 10}
              {result.practiceBPM != null && <span className="text-xs font-medium text-[var(--text-muted)] ml-1">BPM</span>}
            </div>
          </div>
        </div>

        {/* Compact Hairline Session Details */}
        <div className="px-6 md:px-7 py-2 divide-y divide-[var(--border-subtle)] text-xs">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[var(--text-muted)]">{t(uiLanguage, 'summary.source')}</span>
            <span className="text-[var(--text-primary)] font-medium text-right">
              {result.sourceMode === 'beat'
                ? `${result.beatTitle} — ${result.producer}`
                : result.sourceMode === 'metronome' ? t(uiLanguage, 'metro.noProducer') : '—'}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[var(--text-muted)]">{t(uiLanguage, 'summary.rhymeConfig')}</span>
            <span className="font-mono-num text-[var(--text-primary)] font-medium">
              {[result.scheme, result.fillMode, result.packTitle].filter(Boolean).join(' · ') || '—'}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[var(--text-muted)]">{t(uiLanguage, 'summary.practiceLang')}</span>
            <span className="text-[var(--text-primary)] font-medium">
              {t(uiLanguage, `setup.lang.${result.practiceLanguage}`)}
              {result.sourceMode === 'beat' && result.sourceBPM
                ? ` · ${result.sourceBPM} BPM (${result.countingMode === 'half' ? 'Half-time' : 'Normal'})`
                : ''}
            </span>
          </div>
        </div>

        {/* Vocal-Only Draft Section (if recorded) */}
        {vocalDraft && audioUrl && (
          <div className="p-6 md:p-7 space-y-3 bg-[var(--bg-surface)]/45">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {t(uiLanguage, 'summary.vocalSection')}
              </div>
              <div className="flex items-center gap-2 text-xs">
                {vocalDraft.status === 'saved' && (
                  <span className="text-[var(--success)] font-semibold">
                    {t(uiLanguage, 'summary.vocalSavedBadge')}
                  </span>
                )}
                <span className="font-mono-num text-[var(--text-secondary)]">
                  {formatDuration(vocalDraft.durationSeconds)}
                </span>
              </div>
            </div>

            <div className="h-11 flex items-center gap-[3px] px-2 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-lg">
              {vocalDraft.waveformPeaks.map((peak, i) => {
                const barPct = (i / vocalDraft.waveformPeaks.length) * 100;
                const active = barPct <= vocalProgress * 100;
                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-sm transition-colors ${
                      active ? 'bg-[var(--brand-gold)]' : 'bg-[var(--brand-purple)]/45'
                    }`}
                    style={{ height: `${Math.max(12, Math.round(peak * 100))}%` }}
                  />
                );
              })}
            </div>

            <audio
              ref={audioRef}
              src={audioUrl}
              onTimeUpdate={(e) => {
                const el = e.currentTarget;
                if (el.duration > 0) setVocalProgress(el.currentTime / el.duration);
              }}
              onEnded={() => {
                setIsPlayingVocal(false);
                setVocalProgress(0);
              }}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={togglePlayVocal}
                className="px-4 py-2 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPlayingVocal ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>{t(uiLanguage, 'summary.vocalPause')}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t(uiLanguage, 'summary.vocalPlay')}</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSaveVocalWav(vocalDraft)}
              disabled={Boolean(saveStatus)}
                  className="px-4 py-2 rounded-lg bg-[var(--success)] hover:opacity-90 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t(uiLanguage, 'summary.vocalSaveWav')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteVocal(vocalDraft)}
              disabled={Boolean(saveStatus)}
                  className="px-3.5 py-2 rounded-lg text-[var(--danger)] hover:bg-[var(--danger-bg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t(uiLanguage, 'summary.vocalDelete')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Primary Summary Actions */}
        <div className="p-5 md:px-7 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onGoHome}
              disabled={Boolean(saveStatus)}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>{t(uiLanguage, 'summary.home')}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onNewWords}
              disabled={Boolean(saveStatus) || !onNewWords}
              className="px-4 py-2.5 rounded-xl bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-xs font-bold text-[var(--text-on-purple)] inline-flex items-center gap-2 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>{t(uiLanguage, 'summary.newWords')}</span>
            </button>
            <button
              type="button"
              onClick={onReplaySamePlan}
              disabled={Boolean(saveStatus) || !onReplaySamePlan}
              className="px-5 py-2.5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-xs font-extrabold text-[var(--brand-gold-ink)] inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t(uiLanguage, 'summary.replaySame')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
