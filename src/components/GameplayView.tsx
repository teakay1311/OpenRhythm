import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Volume2,
} from 'lucide-react';
import {
  AppSettings,
  AudioClockSnapshot,
  LanguageCode,
  SessionLifecycleState,
  SessionSnapshot,
  ThemeMode,
  WordPlanSnapshot,
} from '../types/reovan';
import { t } from '../i18n/translations';
import { audioEngine } from '../core/audioEngine';
import { vocalRecorder } from '../core/vocalRecorder';

interface GameplayViewProps {
  uiLanguage: LanguageCode;
  settings: AppSettings;
  session: SessionSnapshot;
  wordPlan: WordPlanSnapshot;
  lifecycle: SessionLifecycleState;
  recActive: boolean;
  onUpdateVolume: (vol: number) => void;
  onTogglePause: () => void;
  onRequestRestart: () => void;
  onRequestExit: () => void;
  onEndUnlimited: () => void;
  onOpenSettingsReadOnly: () => void;
  onEnsureUnlimitedBuffer: (currentBar: number) => void;
  onSessionCompleted: (barsCompleted: number, playedSeconds: number) => void;
}

export const GameplayView: React.FC<GameplayViewProps> = ({
  uiLanguage,
  settings,
  session,
  wordPlan,
  lifecycle,
  recActive,
  onUpdateVolume,
  onTogglePause,
  onRequestRestart,
  onRequestExit,
  onEndUnlimited,
  onOpenSettingsReadOnly,
  onEnsureUnlimitedBuffer,
  onSessionCompleted,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const completedFiredRef = useRef(false);
  const lastRequestedBufferBarRef = useRef(0);

  const [hud, setHud] = useState<{
    phase: AudioClockSnapshot['phase'];
    countInBeat: number;
    currentBar1: number;
    barsCompleted: number;
    playedSeconds: number;
    micLevel: number;
  }>({
    phase: 'countIn',
    countInBeat: 1,
    currentBar1: 1,
    barsCompleted: 0,
    playedSeconds: 0,
    micLevel: 0,
  });

  // Reset completion guard when session ID or epoch changes
  useEffect(() => {
    completedFiredRef.current = false;
    lastRequestedBufferBarRef.current = 0;
  }, [session.id, wordPlan.id]);

  // Main 60 FPS requestAnimationFrame renderer strictly driven by Audio Clock Snapshot (§7.1 & §8.4)
  useEffect(() => {
    let rafId = 0;
    let lastHudSyncMs = 0;
    let lastBeatPulseKey = -1;
    let pulseStartMs = 0;

    const renderFrame = (nowMs: number) => {
      const snap = audioEngine.getClockSnapshot(settings.visualCorrectionMs);

      if (snap.phase === 'completed' && !completedFiredRef.current) {
        completedFiredRef.current = true;
        onSessionCompleted(snap.barsCompleted, snap.playedSinceDownbeatSeconds);
        return;
      }

      if (
        session.setup.barGoal === 'unlimited' &&
        snap.currentDisplayBar1 + 16 >= wordPlan.generatedUntilBar &&
        snap.currentDisplayBar1 > lastRequestedBufferBarRef.current
      ) {
        lastRequestedBufferBarRef.current = snap.currentDisplayBar1 + 12;
        onEnsureUnlimitedBuffer(snap.currentDisplayBar1);
      }

      if (nowMs - lastHudSyncMs >= 65) {
        lastHudSyncMs = nowMs;
        setHud({
          phase: snap.phase,
          countInBeat: snap.countInBeat,
          currentBar1: snap.currentDisplayBar1,
          barsCompleted: snap.barsCompleted,
          playedSeconds: snap.playedSinceDownbeatSeconds,
          micLevel: recActive ? vocalRecorder.getLiveLevel() : 0,
        });
      }

      const canvas = canvasRef.current;
      const container = boardContainerRef.current;
      if (canvas && container) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width > 0 && height > 0) {
          const targetW = Math.floor(width * dpr);
          const targetH = Math.floor(height * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);

            const totalBeatInt = Math.floor(snap.displayPracticeBeats);
            if (snap.phase === 'playing' && totalBeatInt !== lastBeatPulseKey) {
              lastBeatPulseKey = totalBeatInt;
              pulseStartMs = nowMs;
            }
            const pulseAlpha =
              snap.phase === 'playing' && !settings.reduceMotion
                ? Math.max(0, 1 - (nowMs - pulseStartMs) / 150)
                : 0;

            drawRhythmBoard({
              ctx,
              width,
              height,
              snap,
              wordPlan,
              barGoal: session.setup.barGoal,
              reduceMotion: settings.reduceMotion,
              pulseAlpha,
              beatWordLabel: t(uiLanguage, 'game.beat'),
              theme: settings.theme,
            });

            ctx.restore();
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    settings.visualCorrectionMs,
    settings.reduceMotion,
    settings.theme,
    session.id,
    session.setup.barGoal,
    wordPlan,
    recActive,
    uiLanguage,
    onEnsureUnlimitedBuffer,
    onSessionCompleted,
  ]);

  const barGoalNum = session.setup.barGoal === 'unlimited' ? null : session.setup.barGoal;
  const progressPct = barGoalNum
    ? Math.min(100, (hud.barsCompleted / barGoalNum) * 100)
    : 0;

  const sessionTooltip = `${session.setup.scheme}/${session.setup.fillMode} · ${t(
    uiLanguage,
    `setup.depthShort.${session.setup.rhymeDepth}`
  )}${session.setup.sourceMode === 'beat' ? ` · ${session.clockCountingMode === 'half' ? 'Half-time' : 'Normal'}` : ''}`;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-primary)] select-none transition-colors">
      {/* MAXIMUM-FOCUS ULTRA-SLIM TOP BAR */}
      <header className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] px-5 flex items-center">
        <div className="max-w-[1440px] w-full mx-auto flex items-center justify-between gap-4">
          {/* Left: Quiet Exit + Minimal Source & BPM */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onRequestExit}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t(uiLanguage, 'game.exit')}</span>
            </button>

            <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border-subtle)] shrink-0" />

            <div
              title={sessionTooltip}
              className="flex items-center gap-2 min-w-0 text-xs"
            >
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {session.setup.sourceMode === 'beat'
                  ? `${session.beatTitle} — ${session.beatProducer || t(uiLanguage, 'beat.unknownProducer')}`
                  : t(uiLanguage, 'source.metroShort')}
              </span>
              <span aria-hidden="true" className="text-[var(--text-muted)]">·</span>
              <span className="font-mono-num font-semibold text-[var(--brand-gold-text)] whitespace-nowrap shrink-0">
                {Math.round(session.practiceBPM * 10) / 10} BPM
              </span>
            </div>
          </div>

          {/* Right: Crisp Bar Progress + Quiet REC Indicator + Settings */}
          <div className="flex items-center gap-3.5 shrink-0">
            <div className="font-mono-num text-sm font-bold text-[var(--text-primary)] whitespace-nowrap">
              {barGoalNum !== null
                ? t(uiLanguage, 'game.barProgress', {
                    current: Math.min(barGoalNum, hud.currentBar1),
                    total: barGoalNum,
                  })
                : t(uiLanguage, 'game.barUnlimited', { current: hud.currentBar1 })}
            </div>

            {recActive ? (
              <div
                title={t(uiLanguage, 'game.recReadOnlyTip')}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-mono-num font-semibold ${
                  lifecycle === 'Paused'
                    ? 'text-[var(--brand-gold-text)] bg-[var(--brand-gold)]/12'
                    : 'text-[var(--danger)] bg-[var(--danger-bg)]'
                }`}
              >
                <Mic className="w-3 h-3" />
                <span>{lifecycle === 'Paused' ? 'REC ❚❚' : 'REC'}</span>
                {lifecycle === 'Playing' && (
                  <div className="w-8 h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--danger)] transition-all duration-75"
                      style={{ width: `${Math.round(hud.micLevel * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <span
                title={t(uiLanguage, 'game.recReadOnlyTip')}
                className="text-[var(--text-muted)]/60"
                aria-label={t(uiLanguage, 'game.recOff')}
              >
                <MicOff className="w-3.5 h-3.5" />
              </span>
            )}

            <button
              type="button"
              onClick={onOpenSettingsReadOnly}
              aria-label={t(uiLanguage, 'nav.settings')}
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* MAXIMIZED 5×4 RHYTHM BOARD STAGE */}
      <main className="flex-1 min-h-0 px-5 py-3 flex flex-col">
        <div
          ref={boardContainerRef}
          className="relative flex-1 min-h-0 max-w-[1440px] w-full mx-auto rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden"
        >
          <canvas ref={canvasRef} className="block w-full h-full" />

          {/* No Words quiet hint */}
          {session.setup.fillMode === 'NONE' && lifecycle === 'Playing' && (
            <div className="absolute top-3 right-4 text-xs text-[var(--text-muted)] pointer-events-none">
              {t(uiLanguage, 'game.noWordsHint')}
            </div>
          )}

          {/* Integrated 2.5px Hairline Progress Bar along bottom edge (hidden in Unlimited) */}
          {barGoalNum !== null && (
            <div className="absolute bottom-0 inset-x-0 h-[3px] bg-[var(--border-subtle)]/50 pointer-events-none">
              <div
                className="h-full bg-[var(--brand-gold)] transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* Count-In 1-2-3-4 Overlay */}
          {hud.phase === 'countIn' && lifecycle !== 'Paused' && (
            <div className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px] flex flex-col items-center justify-center pointer-events-none">
              <div className="px-10 py-6 rounded-2xl bg-[var(--bg-modal)]/95 border border-[var(--border-strong)] shadow-2xl flex flex-col items-center">
                <span className="text-xs font-semibold tracking-[0.22em] text-[var(--text-secondary)] mb-2">
                  {t(uiLanguage, 'game.countIn')}
                </span>
                <span className="font-mono-num text-8xl font-extrabold text-[var(--brand-gold-text)]">
                  {hud.countInBeat}
                </span>
              </div>
            </div>
          )}

          {/* Paused Overlay */}
          {lifecycle === 'Paused' && (
            <div className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
              <div className="px-8 py-6 rounded-2xl bg-[var(--bg-modal)] border border-[var(--border-strong)] shadow-2xl max-w-md space-y-4">
                <h2 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                  {t(uiLanguage, 'game.paused')}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {t(uiLanguage, 'game.pausedHint')}
                </p>
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="px-6 py-2.5 rounded-xl bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{t(uiLanguage, 'game.resume')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRequestRestart}
                    className="px-4 py-2.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                  >
                    {t(uiLanguage, 'game.restart')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* MINIMAL SLIM TRANSPORT BAR */}
      <footer className="h-16 shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-primary)] px-5 flex items-center">
        <div className="max-w-[1440px] w-full mx-auto grid grid-cols-3 items-center gap-4">
          {/* Left: Quiet Restart */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={onRequestRestart}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t(uiLanguage, 'game.restart')}</span>
            </button>
          </div>

          {/* Center: Primary Pause/Resume (+ End Unlimited) */}
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={hud.phase === 'countIn' && lifecycle !== 'Paused'}
              onClick={onTogglePause}
              className={`px-7 py-2.5 rounded-xl font-display text-sm font-extrabold inline-flex items-center gap-2 transition-transform active:scale-95 whitespace-nowrap ${
                hud.phase === 'countIn' && lifecycle !== 'Paused'
                  ? 'bg-[var(--brand-gold)]/35 text-[var(--brand-gold-ink)]/55 cursor-not-allowed'
                  : 'bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] cursor-pointer shadow-sm'
              }`}
            >
              {lifecycle === 'Paused' ? (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t(uiLanguage, 'game.resume')}</span>
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>{t(uiLanguage, 'game.pause')}</span>
                </>
              )}
            </button>

            {session.setup.barGoal === 'unlimited' && (
              <button
                type="button"
                onClick={onEndUnlimited}
                className="px-4 py-2.5 rounded-xl bg-[var(--success-bg)] hover:opacity-90 border border-[var(--success)]/45 text-[var(--success)] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t(uiLanguage, 'game.endUnlimited')}</span>
              </button>
            )}
          </div>

          {/* Right: Compact Volume */}
          <div className="flex items-center justify-end gap-2">
            <Volume2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            <input
              type="range"
              aria-label={t(uiLanguage, 'game.volume')}
              min={0}
              max={1}
              step={0.02}
              value={settings.masterVolume}
              onChange={(e) => onUpdateVolume(Number(e.target.value))}
              className="w-24"
            />
            <span className="font-mono-num text-xs text-[var(--text-muted)] w-8 text-right">
              {Math.round(settings.masterVolume * 100)}%
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

interface BoardPalette {
  rhymeA: string;
  rhymeAFill: string;
  rhymeB: string;
  rhymeBFill: string;
  rhymeNeutral: string;
  rhymeNeutralFill: string;
  barNumActive: string;
  barNumIdle: string;
  placeholderFill: string;
  placeholderStroke: string;
  activeCellFill: string;
  activeCellStroke: string;
  upcomingCellFill: string;
  upcomingCellStroke: string;
  currentBeatFillRgba: (alpha: number) => string;
  currentBeatStrokeNormal: string;
  currentBeatStrokeWord: string;
  beatLabelActive: string;
  beatLabelIdle: string;
  wordBeat4Active: string;
  wordIdle: string;
  wordHiddenCue: string;
  ballShadow: string;
  ballStatic: string;
  ballGrad0: string;
  ballGrad1: string;
  ballGrad2: string;
}

const LIGHT_BOARD_PALETTE: BoardPalette = {
  rhymeA: '#B85A00',
  rhymeAFill: 'rgba(184, 90, 0, 0.12)',
  rhymeB: '#1D64D8',
  rhymeBFill: 'rgba(29, 100, 216, 0.12)',
  rhymeNeutral: '#6F6388',
  rhymeNeutralFill: 'rgba(111, 99, 136, 0.12)',
  barNumActive: '#1B132B',
  barNumIdle: '#5B4E73',
  placeholderFill: '#EAE4D8',
  placeholderStroke: 'rgba(27, 19, 43, 0.08)',
  activeCellFill: '#FFFFFF',
  activeCellStroke: 'rgba(91, 46, 224, 0.28)',
  upcomingCellFill: '#FAF7F1',
  upcomingCellStroke: 'rgba(27, 19, 43, 0.11)',
  currentBeatFillRgba: (alpha) => `rgba(91, 46, 224, ${(alpha * 0.24).toFixed(3)})`,
  currentBeatStrokeNormal: '#5B2EE0',
  currentBeatStrokeWord: '#D97706',
  beatLabelActive: '#5B2EE0',
  beatLabelIdle: 'rgba(91, 78, 115, 0.62)',
  wordBeat4Active: '#B85A00',
  wordIdle: '#1B132B',
  wordHiddenCue: 'rgba(91, 78, 115, 0.35)',
  ballShadow: 'rgba(27, 19, 43, 0.22)',
  ballStatic: '#D97706',
  ballGrad0: '#FFE08A',
  ballGrad1: '#F59E0B',
  ballGrad2: '#B45309',
};

const DARK_BOARD_PALETTE: BoardPalette = {
  rhymeA: '#FF9F24',
  rhymeAFill: 'rgba(255, 159, 36, 0.18)',
  rhymeB: '#58A5FF',
  rhymeBFill: 'rgba(88, 165, 255, 0.18)',
  rhymeNeutral: '#9381BE',
  rhymeNeutralFill: 'rgba(147, 129, 190, 0.14)',
  barNumActive: '#F5F3FF',
  barNumIdle: '#C9B9ED',
  placeholderFill: '#110922',
  placeholderStroke: 'rgba(201, 185, 237, 0.08)',
  activeCellFill: '#24153F',
  activeCellStroke: 'rgba(201, 185, 237, 0.22)',
  upcomingCellFill: '#1D1235',
  upcomingCellStroke: 'rgba(201, 185, 237, 0.1)',
  currentBeatFillRgba: (alpha) => `rgba(88, 41, 232, ${alpha.toFixed(3)})`,
  currentBeatStrokeNormal: '#9B7CFF',
  currentBeatStrokeWord: '#FFA500',
  beatLabelActive: '#F5F3FF',
  beatLabelIdle: 'rgba(201, 185, 237, 0.42)',
  wordBeat4Active: '#FFA500',
  wordIdle: '#F5F3FF',
  wordHiddenCue: 'rgba(201, 185, 237, 0.25)',
  ballShadow: 'rgba(0, 0, 0, 0.45)',
  ballStatic: '#FFA500',
  ballGrad0: '#FFE08A',
  ballGrad1: '#FFA500',
  ballGrad2: '#CC7A00',
};

function splitPhraseIntoTwoLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const tokens = text.split(' ');
  if (tokens.length <= 1) return [text];
  let bestSplit = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < tokens.length; i++) {
    const a = tokens.slice(0, i).join(' ');
    const b = tokens.slice(i).join(' ');
    const diff = Math.abs(ctx.measureText(a).width - ctx.measureText(b).width);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = i;
    }
  }
  return [tokens.slice(0, bestSplit).join(' '), tokens.slice(bestSplit).join(' ')];
}

function drawRhythmBoard(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  snap: AudioClockSnapshot;
  wordPlan: WordPlanSnapshot;
  barGoal: number | 'unlimited';
  reduceMotion: boolean;
  pulseAlpha: number;
  beatWordLabel: string;
  theme: ThemeMode;
}): void {
  const {
    ctx,
    width,
    height,
    snap,
    wordPlan,
    barGoal,
    reduceMotion,
    pulseAlpha,
    beatWordLabel,
    theme,
  } = params;

  const pal = theme === 'dark' ? DARK_BOARD_PALETTE : LIGHT_BOARD_PALETTE;
  ctx.clearRect(0, 0, width, height);

  const padXLeft = Math.max(82, Math.min(116, width * 0.095));
  const padXRight = 24;
  const padY = 18;
  const rows = 5;
  const usableH = height - padY * 2;
  const rowGap = 10;
  const rowH = (usableH - rowGap * (rows - 1)) / rows;
  const gridW = width - padXLeft - padXRight;
  const cellGap = 10;
  const cellW = (gridW - cellGap * 3) / 4;

  const activeBar1 = snap.currentDisplayBar1;
  const activeBeat0 = snap.currentDisplayBeat1 - 1;
  const u = snap.beatFraction;
  const isPlayingOrPaused = snap.phase === 'playing' || snap.phase === 'paused';

  const rowOpacities = [0.46, 1.0, 0.88, 0.76, 0.64];

  for (let r = 0; r < rows; r++) {
    const barNum = activeBar1 - 1 + r;
    const isActiveRow = r === 1;
    const y = padY + r * (rowH + rowGap);
    const isBeyondFinite = barGoal !== 'unlimited' && barNum > barGoal;
    const isPlaceholder = barNum < 1 || isBeyondFinite;
    const planned = !isPlaceholder ? wordPlan.generatedBars[barNum - 1] ?? null : null;

    ctx.save();
    ctx.globalAlpha = isPlaceholder ? 0.35 : rowOpacities[r];

    if (!isPlaceholder && planned) {
      const groupColor =
        planned.groupLabel === 'A'
          ? pal.rhymeA
          : planned.groupLabel === 'B'
            ? pal.rhymeB
            : pal.rhymeNeutral;

      ctx.font = `600 ${isActiveRow ? 14 : 12}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isActiveRow ? pal.barNumActive : pal.barNumIdle;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${barNum}`, padXLeft - 42, y + rowH / 2);

      const badgeSize = isActiveRow ? 26 : 22;
      const bx = padXLeft - 32;
      const by = y + rowH / 2 - badgeSize / 2;
      drawRoundedRect(ctx, bx, by, badgeSize, badgeSize, 6);
      ctx.fillStyle =
        planned.groupLabel === 'A'
          ? pal.rhymeAFill
          : planned.groupLabel === 'B'
            ? pal.rhymeBFill
            : pal.rhymeNeutralFill;
      ctx.fill();
      ctx.strokeStyle = groupColor;
      ctx.lineWidth = isActiveRow ? 1.5 : 1;
      ctx.stroke();

      ctx.font = `700 ${isActiveRow ? 13 : 11}px "JetBrains Mono", monospace`;
      ctx.fillStyle = groupColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(planned.groupLabel, bx + badgeSize / 2, y + rowH / 2 + 0.5);
    }

    for (let c = 0; c < 4; c++) {
      const cx = padXLeft + c * (cellW + cellGap);
      const isCurrentBeatCell = isActiveRow && isPlayingOrPaused && c === activeBeat0;
      const isWordCell = c === 3;

      drawRoundedRect(ctx, cx, y, cellW, rowH, 12);

      if (isPlaceholder) {
        ctx.fillStyle = pal.placeholderFill;
        ctx.fill();
        ctx.strokeStyle = pal.placeholderStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
        continue;
      }

      if (isCurrentBeatCell) {
        const boost = 0.52 + pulseAlpha * 0.25;
        ctx.fillStyle = pal.currentBeatFillRgba(boost);
        ctx.fill();
        ctx.strokeStyle = isWordCell ? pal.currentBeatStrokeWord : pal.currentBeatStrokeNormal;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (isActiveRow) {
        ctx.fillStyle = pal.activeCellFill;
        ctx.fill();
        ctx.strokeStyle = pal.activeCellStroke;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      } else {
        ctx.fillStyle = pal.upcomingCellFill;
        ctx.fill();
        ctx.strokeStyle = pal.upcomingCellStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.font = `600 11px "JetBrains Mono", monospace`;
      ctx.fillStyle = isCurrentBeatCell ? pal.beatLabelActive : pal.beatLabelIdle;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        isActiveRow ? `${beatWordLabel} ${c + 1}` : `${c + 1}`,
        cx + 12,
        y + 9
      );

      if (isWordCell && planned && planned.wordVisible && planned.entry) {
        const word = planned.entry.displayText;
        const isBeat4Active = isActiveRow && isPlayingOrPaused && activeBeat0 === 3;
        const groupColor =
          planned.groupLabel === 'A'
            ? pal.rhymeA
            : planned.groupLabel === 'B'
              ? pal.rhymeB
              : pal.wordIdle;

        const baseFontSize = Math.max(15, Math.min(26, rowH * 0.34));
        const scale = isBeat4Active && !reduceMotion ? 1 + 0.05 * Math.sin(Math.PI * u) : 1;

        ctx.save();
        ctx.translate(cx + cellW / 2, y + rowH / 2 + 2);
        ctx.scale(scale, scale);

        let fontSize = baseFontSize;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Be Vietnam Pro", sans-serif`;
        const maxWordW = cellW - 20;
        while (ctx.measureText(word).width > maxWordW && fontSize > 13.5) {
          fontSize -= 1;
          ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Be Vietnam Pro", sans-serif`;
        }

        const lines = splitPhraseIntoTwoLines(ctx, word, maxWordW);
        if (lines.length === 2) {
          fontSize = Math.min(fontSize, Math.max(12, Math.min(19, rowH * 0.26)));
          ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Be Vietnam Pro", sans-serif`;
          while (
            Math.max(ctx.measureText(lines[0]).width, ctx.measureText(lines[1]).width) > maxWordW &&
            fontSize > 11
          ) {
            fontSize -= 1;
            ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Be Vietnam Pro", sans-serif`;
          }
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isBeat4Active
          ? pal.wordBeat4Active
          : isActiveRow
            ? groupColor
            : pal.wordIdle;

        if (lines.length === 1) {
          ctx.fillText(lines[0], 0, 0);
        } else {
          const lineH = fontSize * 1.18;
          ctx.fillText(lines[0], 0, -lineH / 2);
          ctx.fillText(lines[1], 0, lineH / 2);
        }
        ctx.restore();
      } else if (isWordCell && planned && !planned.wordVisible) {
        ctx.font = `500 13px "JetBrains Mono", monospace`;
        ctx.fillStyle = pal.wordHiddenCue;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('— —', cx + cellW / 2, y + rowH / 2 + 2);
      }
    }

    ctx.restore();
  }

  if (isPlayingOrPaused) {
    const activeRowY = padY + 1 * (rowH + rowGap);
    const baselineY = activeRowY + rowH * 0.78;
    const bounceHeight = reduceMotion ? 0 : rowH * 0.32;
    const centerX = (beatIdx: number) => padXLeft + beatIdx * (cellW + cellGap) + cellW / 2;

    const x =
      activeBeat0 < 3
        ? centerX(activeBeat0) + (centerX(activeBeat0 + 1) - centerX(activeBeat0)) * u
        : centerX(3);
    const y = baselineY - 4 * bounceHeight * u * (1 - u);
    const baseRadius = Math.max(10, Math.min(15, rowH * 0.15));
    const scale = reduceMotion ? 1 : 1 + 0.08 * Math.sin(Math.PI * u);
    const r = baseRadius * scale;

    if (reduceMotion) {
      const staticX = centerX(activeBeat0);
      ctx.beginPath();
      ctx.arc(staticX, baselineY, baseRadius * 0.9, 0, Math.PI * 2);
      ctx.fillStyle = pal.ballStatic;
      ctx.fill();
    } else {
      const shadowScale = 1 - 0.45 * (4 * u * (1 - u));
      ctx.beginPath();
      ctx.ellipse(
        x,
        baselineY + baseRadius * 0.65,
        r * shadowScale,
        r * 0.28 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = pal.ballShadow;
      ctx.fill();

      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
      grad.addColorStop(0, pal.ballGrad0);
      grad.addColorStop(0.55, pal.ballGrad1);
      grad.addColorStop(1, pal.ballGrad2);

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
