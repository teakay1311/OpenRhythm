import { useDialogFocus } from './ConfirmModal';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Disc3,
  Heart,
  Info,
  Mic,
  MicOff,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppSettings,
  BarGoal,
  BeatEnergy,
  BeatFilterQuery,
  BeatGenre,
  BeatItem,
  BeatMood,
  BeatSortOption,
  CountingMode,
  FillMode,
  LanguageCode,
  PracticeSetup,
  PreflightReport,
  RhymeDepth,
  RhymeScheme,
  WordPack,
} from '../types/reovan';
import { t } from '../i18n/translations';
import { normalizeSearchText } from '../core/prng';
import { processTapBpm, resolveEffectiveSourceBPM, TapBpmState } from '../core/preflight';
import { getFillMask, getSchemeGroupLabels } from '../core/rhymeEngine';

interface HomeSetupViewProps {
  uiLanguage: LanguageCode;
  settings: AppSettings;
  setup: PracticeSetup;
  beats: BeatItem[];
  wordPacks: WordPack[];
  preflight: PreflightReport;
  isPreparing: boolean;
  previewBeatId: string | null;
  previewPositionSec: number;
  previewDurationSec: number;
  metroAuditioning: boolean;
  beatDrawerOpen: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenBeatDrawer: () => void;
  onCloseBeatDrawer: () => void;
  onUpdateSetup: (patch: Partial<PracticeSetup>) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleFavorite: (beatId: string) => void;
  onTogglePreview: (beat: BeatItem) => void;
  onOpenBeatDetails: (beat: BeatItem) => void;
  onOpenBeatTiming: (beat: BeatItem) => void;
  onOpenImportBeat: () => void;
  onOpenPackManager: () => void;
  onToggleMetroAudition: () => void;
  onToggleRec: (enable: boolean) => void;
  onStartPractice: () => void;
}

const GENRES: Array<BeatGenre | 'all'> = [
  'all',
  'boom-bap',
  'trap',
  'lo-fi',
  'old-school',
  'jazz-hop',
  'drill',
  'other',
];
const MOODS: Array<BeatMood | 'all'> = ['all', 'chill', 'energetic', 'dark', 'melodic', 'uplifting'];
const ENERGIES: Array<BeatEnergy | 'all'> = ['all', 'low', 'medium', 'high'];
const RHYME_DEPTHS: RhymeDepth[] = ['single', 'double', 'triple'];
const SCHEMES: RhymeScheme[] = ['AABB', 'ABAB', 'AAAA', 'FREE'];
const FILL_MODES: FillMode[] = ['ALL', 'FIRST', 'LAST', 'NONE'];
const BAR_OPTIONS: BarGoal[] = [8, 16, 32, 64, 'unlimited'];

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getSamplePreviewWords(
  lang: LanguageCode,
  depth: RhymeDepth,
  scheme: RhymeScheme
): [string, string, string, string] {
  if (lang === 'vi') {
    if (depth === 'double') {
      if (scheme === 'AABB') return ['đêm nay', 'bay ngay', 'sông xa', 'đông qua'];
      if (scheme === 'ABAB') return ['đêm nay', 'sông xa', 'bay ngay', 'đông qua'];
      if (scheme === 'AAAA') return ['đêm nay', 'bay ngay', 'say cay', 'tay hay'];
      return ['đêm nay', 'sông xa', 'mưa rơi', 'đời mới'];
    }
    if (depth === 'triple') {
      if (scheme === 'AABB') return ['bay lên trời', 'say quên lời', 'đi đâu xa', 'ghi câu ca'];
      if (scheme === 'ABAB') return ['bay lên trời', 'đi đâu xa', 'say quên lời', 'ghi câu ca'];
      if (scheme === 'AAAA') return ['bay lên trời', 'tay nên đời', 'say quên lời', 'ngay bên đời'];
      return ['bay lên trời', 'đi đâu xa', 'đêm mưa rơi', 'sông đêm nay'];
    }
    if (scheme === 'AABB') return ['chơi', 'rơi', 'đêm', 'thêm'];
    if (scheme === 'ABAB') return ['chơi', 'đêm', 'rơi', 'thêm'];
    if (scheme === 'AAAA') return ['chơi', 'rơi', 'bơi', 'vơi'];
    return ['sao', 'đêm', 'phố', 'bay'];
  }

  if (depth === 'double') {
    if (scheme === 'AABB') return ['cold night', 'gold light', 'day dream', 'stay clean'];
    if (scheme === 'ABAB') return ['cold night', 'day dream', 'gold light', 'stay clean'];
    if (scheme === 'AAAA') return ['cold night', 'gold light', 'hold tight', 'bold flight'];
    return ['cold night', 'day dream', 'new flow', 'skyline'];
  }
  if (depth === 'triple') {
    if (scheme === 'AABB') return ['cold and bright', 'hold the light', 'stay in lane', 'play the game'];
    if (scheme === 'ABAB') return ['cold and bright', 'stay in lane', 'hold the light', 'play the game'];
    if (scheme === 'AAAA') return ['cold and bright', 'hold the light', 'bold in flight', 'gold in sight'];
    return ['cold and bright', 'stay in lane', 'take it slow', 'run the street'];
  }
  if (scheme === 'AABB') return ['light', 'night', 'flow', 'show'];
  if (scheme === 'ABAB') return ['light', 'flow', 'night', 'show'];
  if (scheme === 'AAAA') return ['light', 'night', 'bright', 'sight'];
  return ['beat', 'gold', 'line', 'move'];
}

export const HomeSetupView: React.FC<HomeSetupViewProps> = ({
  uiLanguage,
  settings,
  setup,
  beats,
  wordPacks,
  preflight,
  isPreparing,
  previewBeatId,
  previewPositionSec,
  previewDurationSec,
  metroAuditioning,
  beatDrawerOpen,
  searchInputRef,
  onOpenBeatDrawer,
  onCloseBeatDrawer,
  onUpdateSetup,
  onUpdateSettings,
  onToggleFavorite,
  onTogglePreview,
  onOpenBeatDetails,
  onOpenBeatTiming,
  onOpenImportBeat,
  onOpenPackManager,
  onToggleMetroAudition,
  onToggleRec,
  onStartPractice,
}) => {
  const beatDrawerFocus = useDialogFocus<HTMLElement>(beatDrawerOpen, onCloseBeatDrawer);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState<BeatFilterQuery>({
    search: '',
    genre: 'all',
    bpmMin: null,
    bpmMax: null,
    mood: 'all',
    energy: 'all',
    source: 'all',
    favoritesOnly: false,
    sort: 'az',
  });

  // Tap BPM state for Metronome mode
  const [tapState, setTapState] = useState<TapBpmState>({
    timestampsMs: [],
    estimatedBpm: null,
    tapCount: 0,
    outOfRange: false,
  });

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (query.genre !== 'all') count++;
    if (query.mood !== 'all') count++;
    if (query.energy !== 'all') count++;
    if (query.source !== 'all') count++;
    if (query.favoritesOnly) count++;
    if (query.bpmMin !== null || query.bpmMax !== null) count++;
    return count;
  }, [query]);

  // Filter (AND across groups, OR across title/producer diacritic-insensitive) & Sort per §4.1
  const filteredBeats = useMemo(() => {
    const qNorm = normalizeSearchText(query.search);
    const list = beats.filter((item) => {
      if (qNorm) {
        const matchTitle = normalizeSearchText(item.meta.title).includes(qNorm);
        const matchProd = normalizeSearchText(item.meta.producer).includes(qNorm);
        if (!matchTitle && !matchProd) return false;
      }
      if (query.genre !== 'all' && item.meta.genre !== query.genre) return false;
      if (query.mood !== 'all' && !item.meta.moods.includes(query.mood)) return false;
      if (query.energy !== 'all' && item.meta.energy !== query.energy) return false;
      if (query.source !== 'all' && item.meta.sourceType !== query.source) return false;
      if (query.favoritesOnly && !item.userState.isFavorite) return false;

      const effBpm = resolveEffectiveSourceBPM(item);
      if (query.bpmMin !== null && (effBpm === null || effBpm < query.bpmMin)) return false;
      if (query.bpmMax !== null && (effBpm === null || effBpm > query.bpmMax)) return false;
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (query.sort === 'az') {
        return a.meta.title.localeCompare(b.meta.title, 'vi');
      }
      if (query.sort === 'bpmAsc') {
        const ba = resolveEffectiveSourceBPM(a) ?? 9999;
        const bb = resolveEffectiveSourceBPM(b) ?? 9999;
        return ba - bb || a.meta.title.localeCompare(b.meta.title, 'vi');
      }
      if (query.sort === 'bpmDesc') {
        const ba = resolveEffectiveSourceBPM(a) ?? -1;
        const bb = resolveEffectiveSourceBPM(b) ?? -1;
        return bb - ba || a.meta.title.localeCompare(b.meta.title, 'vi');
      }
      if (a.meta.sourceType === 'imported' && b.meta.sourceType !== 'imported') return -1;
      if (a.meta.sourceType !== 'imported' && b.meta.sourceType === 'imported') return 1;
      if (a.meta.sourceType === 'imported' && b.meta.sourceType === 'imported') {
        return (b.userState.importedAt ?? '').localeCompare(a.userState.importedAt ?? '');
      }
      return a.meta.title.localeCompare(b.meta.title, 'vi');
    });
    return sorted;
  }, [beats, query]);

  const selectedBeat = useMemo(
    () => beats.find((b) => b.meta.id === setup.beatId) ?? null,
    [beats, setup.beatId]
  );

  const selectedPack = useMemo(
    () => wordPacks.find((p) => p.id === setup.packId) ?? null,
    [wordPacks, setup.packId]
  );

  const packsForPracticeLangAndDepth = useMemo(() => {
    const byLang = wordPacks.filter((p) => p.language === setup.practiceLanguage);
    const byDepth = byLang.filter((p) => (p.rhymeDepth ?? 'single') === setup.rhymeDepth);
    return byDepth.length > 0 ? byDepth : byLang;
  }, [wordPacks, setup.practiceLanguage, setup.rhymeDepth]);

  const effectiveSourceBPM = selectedBeat ? resolveEffectiveSourceBPM(selectedBeat) : null;
  const halfTimeBpmPreview = effectiveSourceBPM !== null ? effectiveSourceBPM / 2 : null;
  const halfTimeDisabled =
    setup.sourceMode === 'beat' &&
    (halfTimeBpmPreview === null || halfTimeBpmPreview < 50 || halfTimeBpmPreview > 200);

  const selectedBeatIsPreviewing = selectedBeat !== null && previewBeatId === selectedBeat.meta.id;
  const selectedBeatIsAdjusted =
    selectedBeat !== null &&
    selectedBeat.userState.bpmConfirmedByUser &&
    selectedBeat.userState.effectiveBPMOverride != null &&
    selectedBeat.userState.effectiveBPMOverride !== selectedBeat.meta.sourceBPM;

  // 4-bar fill preview words
  const previewMask = useMemo(() => {
    try {
      return getFillMask(setup.scheme, setup.fillMode);
    } catch {
      return [true, true, true, true];
    }
  }, [setup.scheme, setup.fillMode]);

  const previewLabels = useMemo(() => getSchemeGroupLabels(setup.scheme), [setup.scheme]);
  const samplePreviewWords = useMemo(
    () => getSamplePreviewWords(setup.practiceLanguage, setup.rhymeDepth, setup.scheme),
    [setup.practiceLanguage, setup.rhymeDepth, setup.scheme]
  );

  const handleTapMetro = () => {
    const next = processTapBpm(tapState.timestampsMs, performance.now(), 50, 200);
    setTapState(next);
  };

  const clearFilters = () => {
    setQuery({
      search: '',
      genre: 'all',
      bpmMin: null,
      bpmMax: null,
      mood: 'all',
      energy: 'all',
      source: 'all',
      favoritesOnly: false,
      sort: 'az',
    });
  };

  const primaryBlockingIssue = preflight.issues.find((i) => i.blocking) ?? null;
  const tapBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
      {/* Centered Minimalist Studio Column */}
      <div className="flex-1 overflow-y-auto px-5 py-7 md:py-10 flex flex-col items-center">
        <div className="w-full max-w-[660px] my-auto bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-2xl divide-y divide-[var(--border-subtle)] shadow-sm">
          {/* ==================== 1. RHYTHM SOURCE (BEAT / METRONOME) ==================== */}
          <section className="p-5 md:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t(uiLanguage, 'source.label')}
              </span>
              <div className="inline-flex items-center bg-[var(--bg-surface)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onUpdateSetup({ sourceMode: 'beat' })}
                  className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    setup.sourceMode === 'beat'
                      ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Disc3 className="w-3.5 h-3.5" />
                  <span>{t(uiLanguage, 'source.beatShort')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSetup({ sourceMode: 'metronome' })}
                  className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    setup.sourceMode === 'metronome'
                      ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>{t(uiLanguage, 'source.metroShort')}</span>
                </button>
              </div>
            </div>

            {setup.sourceMode === 'beat' ? (
              selectedBeat ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3.5">
                    {/* Quick Preview Play/Stop */}
                    <button
                      type="button"
                      onClick={() => onTogglePreview(selectedBeat)}
                      aria-label={
                        selectedBeatIsPreviewing
                          ? t(uiLanguage, 'beat.stopPreview')
                          : t(uiLanguage, 'beat.preview')
                      }
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        selectedBeatIsPreviewing
                          ? 'bg-[var(--brand-gold)] text-[var(--brand-gold-ink)]'
                          : 'bg-[var(--brand-purple)] text-[var(--text-on-purple)] hover:bg-[var(--brand-purple-hover)]'
                      }`}
                    >
                      {selectedBeatIsPreviewing ? (
                        <Square className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>

                    {/* Active Beat Info */}
                    <div className="flex-1 min-w-0">
                      <div className="text-base font-bold text-[var(--text-primary)] truncate">
                        {selectedBeat.meta.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--text-secondary)] mt-0.5">
                        <span className="truncate max-w-[180px]">{selectedBeat.meta.producer}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {effectiveSourceBPM !== null
                            ? `${effectiveSourceBPM} BPM`
                            : t(uiLanguage, 'beat.unconfirmedBpm')}
                        </span>
                        {selectedBeatIsAdjusted && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--brand-gold-text)] font-medium">
                              {t(uiLanguage, 'beat.bpmAdjusted')}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{t(uiLanguage, `beat.genre.${selectedBeat.meta.genre}`)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-[var(--text-muted)]">
                          {formatDuration(selectedBeat.meta.durationSeconds)}
                        </span>
                      </div>
                    </div>

                    {/* Row Actions + Drawer Trigger */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(selectedBeat.meta.id)}
                        aria-label={t(uiLanguage, 'beat.favorite')}
                        title={t(uiLanguage, 'beat.favorite')}
                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                          selectedBeat.userState.isFavorite
                            ? 'text-[var(--brand-gold-text)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${selectedBeat.userState.isFavorite ? 'fill-current' : ''}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenBeatDetails(selectedBeat)}
                        aria-label={t(uiLanguage, 'beat.details')}
                        title={t(uiLanguage, 'beat.details')}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                      >
                        <Info className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={onOpenBeatDrawer}
                        className="ml-1 pl-3 pr-2.5 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <span>{t(uiLanguage, 'beat.change')}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      </button>
                    </div>
                  </div>

                  {/* Slim preview scrub indicator */}
                  {selectedBeatIsPreviewing && previewDurationSec > 0 && (
                    <div className="flex items-center gap-2.5 pt-0.5">
                      <div className="flex-1 h-1 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[var(--brand-gold)] transition-all duration-100"
                          style={{
                            width: `${Math.min(100, (previewPositionSec / previewDurationSec) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        {formatDuration(previewPositionSec)}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 py-1">
                  <span className="text-sm text-[var(--text-secondary)]">
                    {t(uiLanguage, 'beat.missingFile')}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenBeatDrawer}
                    className="px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{t(uiLanguage, 'beat.change')}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )
            ) : (
              /* METRONOME / TAP BPM INLINE MINIMALIST CONTROL */
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-baseline gap-2">
                    <input
                      id="metro-bpm-input"
                      type="number"
                      aria-label={t(uiLanguage, 'metro.bpmLabel')}
                      min={50}
                      max={200}
                      value={Number.isFinite(setup.metronomeBPM) ? setup.metronomeBPM : ''}
                      onChange={(e) => {
                        onUpdateSetup({ metronomeBPM: e.target.value.trim() ? Number(e.target.value) : Number.NaN });
                      }}
                      className="w-20 font-mono-num text-3xl font-extrabold bg-transparent border-b border-[var(--border-strong)] focus:border-[var(--brand-purple)] text-[var(--brand-gold-text)] pb-0.5 focus:outline-none"
                    />
                    <span className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
                      BPM
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      ref={tapBtnRef}
                      type="button"
                      onClick={handleTapMetro}
                      className="px-3.5 py-2 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] text-xs font-bold transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      {t(uiLanguage, 'metro.tapBpm')}
                      {tapState.tapCount > 0 ? ` (${tapState.tapCount})` : ''}
                    </button>

                    {tapState.estimatedBpm !== null && !tapState.outOfRange && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSetup({ metronomeBPM: Math.round(tapState.estimatedBpm!) });
                          setTapState({
                            timestampsMs: [],
                            estimatedBpm: null,
                            tapCount: 0,
                            outOfRange: false,
                          });
                        }}
                        className="px-3 py-2 rounded-lg bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        {t(uiLanguage, 'metro.useBpm')} ({Math.round(tapState.estimatedBpm)})
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <input
                    type="range"
                    aria-label={t(uiLanguage, 'metro.bpmLabel')}
                    min={50}
                    max={200}
                    step={1}
                    value={Math.max(50, Math.min(200, Number.isFinite(setup.metronomeBPM) ? setup.metronomeBPM : 90))}
                    onChange={(e) => onUpdateSetup({ metronomeBPM: Number(e.target.value) })}
                    className="w-full"
                  />
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
                    <span>50</span>
                    <span>90</span>
                    <span>120</span>
                    <span>160</span>
                    <span>200</span>
                  </div>
                </div>

                {tapState.tapCount > 0 && (
                  <p className="text-xs text-[var(--text-muted)]">
                    {tapState.estimatedBpm !== null
                      ? tapState.outOfRange
                        ? t(uiLanguage, 'err.PRACTICE_BPM_OUT_OF_RANGE', {
                            bpm: tapState.estimatedBpm,
                          })
                        : t(uiLanguage, 'metro.tapMeasured', {
                            count: tapState.tapCount,
                            bpm: tapState.estimatedBpm,
                          })
                      : t(uiLanguage, 'metro.tapHint')}
                  </p>
                )}

                {/* Quiet inline click audition & volume */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ clickEnabled: !settings.clickEnabled })
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        settings.clickEnabled
                          ? 'bg-[var(--brand-purple-soft)] border-[var(--brand-purple)]/40 text-[var(--text-primary)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {settings.clickEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-[var(--brand-gold-text)]" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      <span>Click {settings.clickEnabled ? 'ON' : 'OFF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleMetroAudition}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        metroAuditioning
                          ? 'bg-[var(--brand-gold)] text-[var(--brand-gold-ink)]'
                          : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {metroAuditioning
                        ? t(uiLanguage, 'metro.stopClick')
                        : t(uiLanguage, 'metro.testClick')}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      aria-label={t(uiLanguage, 'metro.clickVolume')}
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.clickVolume}
                      onChange={(e) => onUpdateSettings({ clickVolume: Number(e.target.value) })}
                      className="w-24"
                    />
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)] w-8 text-right">
                      {Math.round(settings.clickVolume * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ==================== 2. RHYME DEPTH + PRACTICE LANGUAGE ==================== */}
          <section className="p-5 md:p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t(uiLanguage, 'setup.rhymeDepth')}
              </span>

              {/* Quick 1-click Practice Language toggle right on the row header */}
              <div
                className="inline-flex items-center bg-[var(--bg-surface)] p-0.5 rounded-lg border border-[var(--border-subtle)]"
                role="group"
                aria-label={t(uiLanguage, 'setup.practiceLanguage')}
              >
                <button
                  type="button"
                  onClick={() => onUpdateSetup({ practiceLanguage: 'vi' })}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    setup.practiceLanguage === 'vi'
                      ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(uiLanguage, 'setup.lang.vi')}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSetup({ practiceLanguage: 'en' })}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    setup.practiceLanguage === 'en'
                      ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(uiLanguage, 'setup.lang.en')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {RHYME_DEPTHS.map((depth) => (
                <button
                  key={depth}
                  type="button"
                  onClick={() => onUpdateSetup({ rhymeDepth: depth })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    setup.rhymeDepth === depth
                      ? 'bg-[var(--brand-purple)] border-[var(--brand-purple)] text-[var(--text-on-purple)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {t(uiLanguage, `setup.depthShort.${depth}`)}
                </button>
              ))}
            </div>
          </section>

          {/* ==================== 3. RHYME SCHEME ==================== */}
          <section className="p-5 md:p-6 space-y-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
              {t(uiLanguage, 'setup.scheme')}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {SCHEMES.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => onUpdateSetup({ scheme: sc })}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold font-mono-num border transition-colors cursor-pointer whitespace-nowrap ${
                    setup.scheme === sc
                      ? 'bg-[var(--brand-purple)] border-[var(--brand-purple)] text-[var(--text-on-purple)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
          </section>

          {/* ==================== 4. BAR GOAL ==================== */}
          <section className="p-5 md:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t(uiLanguage, 'setup.bars')}
              </span>
              <span className="text-xs font-mono-num text-[var(--text-muted)]">
                {setup.barGoal === 'unlimited'
                  ? t(uiLanguage, 'setup.estUnlimited')
                  : preflight.estimatedDurationSeconds
                    ? `~${formatDuration(preflight.estimatedDurationSeconds)}`
                    : ''}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {BAR_OPTIONS.map((b) => {
                const isUnlim = b === 'unlimited';
                const unlimBlocked = isUnlim && setup.sourceMode === 'beat' && !preflight.loopEligible;
                return (
                  <button
                    key={String(b)}
                    type="button"
                    onClick={() => onUpdateSetup({ barGoal: b })}
                    title={unlimBlocked ? t(uiLanguage, 'err.BEAT_LOOP_UNVERIFIED') : undefined}
                    className={`py-2.5 px-2 rounded-xl text-xs font-semibold font-mono-num border transition-colors whitespace-nowrap cursor-pointer ${
                      setup.barGoal === b
                        ? unlimBlocked
                          ? 'bg-[var(--danger-bg)] border-[var(--danger)] text-[var(--danger)]'
                          : 'bg-[var(--brand-purple)] border-[var(--brand-purple)] text-[var(--text-on-purple)]'
                        : unlimBlocked
                          ? 'bg-[var(--bg-surface)]/60 border-[var(--border-subtle)] text-[var(--text-muted)]/55 hover:text-[var(--text-secondary)]'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {isUnlim ? '∞' : b}
                  </button>
                );
              })}
            </div>
          </section>

          {/* ==================== 5. PROGRESSIVE DISCLOSURE: ADVANCED OPTIONS ==================== */}
          <section>
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              aria-expanded={advancedOpen}
              className="w-full px-5 md:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-hover)]/60 transition-colors cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>{t(uiLanguage, 'setup.advanced')}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--text-muted)] mt-1 truncate">
                  <span className="truncate max-w-[180px] text-[var(--text-secondary)]">
                    {selectedPack?.title ?? setup.packId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">Fill: {setup.fillMode}</span>
                  {setup.sourceMode === 'beat' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {setup.countingMode === 'half' ? 'Half-time' : 'Normal'}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      setup.recEnabled
                        ? 'text-[var(--danger)] font-semibold'
                        : 'text-[var(--text-muted)]'
                    }
                  >
                    {setup.recEnabled
                      ? t(uiLanguage, 'setup.recShortOn')
                      : t(uiLanguage, 'setup.recShortOff')}
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-150 ${
                  advancedOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {advancedOpen && (
              <div className="px-5 md:px-6 pb-6 pt-2 space-y-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/45">
                {/* Word Pack Selector + Manager */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="word-pack-select"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {t(uiLanguage, 'setup.wordPack')}
                    </label>
                    <button
                      type="button"
                      onClick={onOpenPackManager}
                      className="text-xs font-semibold text-[var(--brand-gold-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{t(uiLanguage, 'setup.managePacks')}</span>
                    </button>
                  </div>
                  <select
                    id="word-pack-select"
                    value={setup.packId}
                    onChange={(e) => onUpdateSetup({ packId: e.target.value })}
                    className="w-full bg-[var(--bg-panel)] border border-[var(--border-strong)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {packsForPracticeLangAndDepth.map((pack) => {
                      const totalWords = pack.families.reduce((s, f) => s + f.entries.length, 0);
                      return (
                        <option key={pack.id} value={pack.id}>
                          {pack.title} · {pack.topic} ({t(uiLanguage, 'packs.groupCount', { count: pack.families.length })} / {totalWords})
                          {pack.source === 'user' ? ' [User]' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Fill Mode + Clean Hairline 4-Bar Preview */}
                <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {t(uiLanguage, 'setup.fillMode')}
                    </span>
                    <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      {t(uiLanguage, 'setup.fillPreview')}: {setup.scheme} · {setup.fillMode}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {FILL_MODES.map((fm) => {
                      const disabled =
                        setup.scheme === 'FREE' && (fm === 'FIRST' || fm === 'LAST');
                      return (
                        <button
                          key={fm}
                          type="button"
                          disabled={disabled}
                          title={disabled ? t(uiLanguage, 'err.FILL_UNSUPPORTED') : undefined}
                          onClick={() => onUpdateSetup({ fillMode: fm })}
                          className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                            disabled
                              ? 'bg-[var(--bg-panel)]/50 border-[var(--border-subtle)] text-[var(--text-muted)]/45 cursor-not-allowed'
                              : setup.fillMode === fm
                                ? 'bg-[var(--brand-purple)] border-[var(--brand-purple)] text-[var(--text-on-purple)] cursor-pointer'
                                : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'
                          }`}
                        >
                          {fm}
                        </button>
                      );
                    })}
                  </div>

                  {/* Flat 4-bar preview strip (no nested card) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {[0, 1, 2, 3].map((idx) => {
                      const lbl = previewLabels[idx];
                      const visible = previewMask[idx];
                      const colorClass =
                        lbl === 'A'
                          ? 'text-[var(--rhyme-a)]'
                          : lbl === 'B'
                            ? 'text-[var(--rhyme-b)]'
                            : 'text-[var(--text-muted)]';
                      return (
                        <div
                          key={idx}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-xs"
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono-num text-[var(--text-muted)]">
                            <span>Bar {idx + 1}</span>
                            <span className={`font-bold ${colorClass}`}>{lbl}</span>
                          </div>
                          <div
                            className={`font-semibold truncate mt-0.5 ${
                              visible ? colorClass : 'text-[var(--text-muted)]/45 font-normal'
                            }`}
                          >
                            {visible ? samplePreviewWords[idx] : '— —'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Counting Mode (Beat Mode Only) */}
                {setup.sourceMode === 'beat' && (
                  <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
                    <span className="text-xs font-medium text-[var(--text-secondary)] block">
                      {t(uiLanguage, 'setup.counting')}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['normal', 'half'] as CountingMode[]).map((cm) => {
                        const isHalf = cm === 'half';
                        const disabled = isHalf && halfTimeDisabled;
                        return (
                          <button
                            key={cm}
                            type="button"
                            disabled={disabled}
                            title={
                              disabled && halfTimeBpmPreview !== null
                                ? t(uiLanguage, 'setup.counting.halfDisabled', {
                                    bpm: Math.round(halfTimeBpmPreview * 10) / 10,
                                  })
                                : t(uiLanguage, 'setup.counting.halfExplain')
                            }
                            onClick={() => onUpdateSetup({ countingMode: cm })}
                            className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                              disabled
                                ? 'bg-[var(--bg-panel)]/50 border-[var(--border-subtle)] text-[var(--text-muted)]/45 cursor-not-allowed'
                                : setup.countingMode === cm
                                  ? 'bg-[var(--brand-purple)] border-[var(--brand-purple)] text-[var(--text-on-purple)] cursor-pointer'
                                  : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'
                            }`}
                          >
                            {t(uiLanguage, `setup.counting.${cm}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Vocal-Only REC Toggle */}
                <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`mt-0.5 shrink-0 ${
                        setup.recEnabled ? 'text-[var(--danger)]' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {setup.recEnabled ? (
                        <Mic className="w-4 h-4" />
                      ) : (
                        <MicOff className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {t(uiLanguage, 'setup.rec')}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                        {t(uiLanguage, 'setup.recDesc')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={setup.recEnabled}
                    onClick={() => onToggleRec(!setup.recEnabled)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      setup.recEnabled
                        ? 'bg-[var(--danger)] border-[var(--danger)] text-[var(--danger-ink)]'
                        : 'bg-[var(--bg-panel)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {setup.recEnabled
                      ? t(uiLanguage, 'setup.recShortOn')
                      : t(uiLanguage, 'setup.recShortOff')}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* ==================== 6. INLINE PREFLIGHT + PRIMARY CTA ==================== */}
          <section className="p-5 md:p-6 space-y-3">
            {primaryBlockingIssue && (() => {
              const suggestedFiniteBar =
                primaryBlockingIssue.code === 'BEAT_LOOP_UNVERIFIED'
                  ? ([16, 8] as const).find(
                      (b) =>
                        preflight.maxFiniteBarsAvailable === null ||
                        b <= preflight.maxFiniteBarsAvailable
                    ) ?? null
                  : ([64, 32, 16, 8] as const).find(
                      (b) =>
                        preflight.maxFiniteBarsAvailable !== null &&
                        b <= preflight.maxFiniteBarsAvailable
                    ) ?? null;

              return (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger)]/40 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2 text-xs text-[var(--text-primary)]">
                    <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" />
                    <span>
                      {t(uiLanguage, primaryBlockingIssue.messageKey, primaryBlockingIssue.params)}
                    </span>
                  </div>
                  {primaryBlockingIssue.action === 'openTiming' && selectedBeat && (
                    <button
                      type="button"
                      onClick={() => onOpenBeatTiming(selectedBeat)}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t(uiLanguage, 'beat.timing')}
                    </button>
                  )}
                  {primaryBlockingIssue.action === 'useFiniteBars' &&
                    suggestedFiniteBar !== null &&
                    suggestedFiniteBar !== setup.barGoal && (
                      <button
                        type="button"
                        onClick={() => onUpdateSetup({ barGoal: suggestedFiniteBar })}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {suggestedFiniteBar} Bars
                      </button>
                    )}
                  {primaryBlockingIssue.action === 'useNormalCounting' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSetup({ countingMode: 'normal' })}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Normal (1×)
                    </button>
                  )}
                  {primaryBlockingIssue.action === 'openPackManager' && (
                    <button
                      type="button"
                      onClick={onOpenPackManager}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t(uiLanguage, 'setup.managePacks')}
                    </button>
                  )}
                  {primaryBlockingIssue.action === 'disableRec' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSetup({ recEnabled: false })}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t(uiLanguage, 'setup.recShortOff')}
                    </button>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              disabled={!preflight.valid || isPreparing}
              onClick={onStartPractice}
              className={`w-full h-12 rounded-xl font-display text-sm font-extrabold tracking-wide transition-all ${
                !preflight.valid || isPreparing
                  ? 'bg-[var(--brand-gold)]/35 text-[var(--brand-gold-ink)]/55 cursor-not-allowed'
                  : 'bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] active:scale-[0.99] cursor-pointer shadow-md shadow-[var(--brand-gold)]/20'
              }`}
            >
              {isPreparing ? t(uiLanguage, 'setup.preparing') : t(uiLanguage, 'setup.startCta')}
            </button>

            <p className="text-center text-[11px] text-[var(--text-muted)]">
              {t(uiLanguage, 'setup.startHint')}
            </p>
          </section>
        </div>
      </div>

      {/* ==================== SLIDE-OVER BEAT LIBRARY DRAWER ==================== */}
      {beatDrawerOpen && (
        <div className="fixed inset-0 z-40 flex justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px]"
            onClick={onCloseBeatDrawer}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <aside
            ref={beatDrawerFocus}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={t(uiLanguage, 'beat.drawerTitle')}
            className="relative z-10 w-full max-w-[460px] h-full bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)] truncate">
                  {t(uiLanguage, 'beat.drawerTitle')}
                </h2>
                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                  {t(uiLanguage, 'beat.countLabel', { count: filteredBeats.length })}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenImportBeat}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--brand-gold-text)]" />
                  <span>{t(uiLanguage, 'beat.import')}</span>
                </button>
                <button
                  type="button"
                  onClick={onCloseBeatDrawer}
                  aria-label={t(uiLanguage, 'beat.drawerDone')}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search, Filter, Sort Toolbar */}
            <div className="px-5 py-3 border-b border-[var(--border-subtle)] space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query.search}
                  onChange={(e) => setQuery((q) => ({ ...q, search: e.target.value }))}
                  placeholder={t(uiLanguage, 'beat.searchPlaceholder')}
                  className="w-full pl-8 pr-3 py-2 text-xs bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFilterOpen((o) => !o)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filterOpen || activeFilterCount > 0
                        ? 'bg-[var(--brand-purple-soft)] border-[var(--brand-purple)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>
                      {t(uiLanguage, 'beat.filters')}
                      {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setQuery((q) => ({ ...q, favoritesOnly: !q.favoritesOnly }))
                    }
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      query.favoritesOnly
                        ? 'bg-[var(--brand-gold)]/15 border-[var(--brand-gold)] text-[var(--brand-gold-text)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Heart className="w-3 h-3" />
                    <span>{t(uiLanguage, 'beat.favorite')}</span>
                  </button>
                </div>

                <select
                  aria-label={t(uiLanguage, 'beat.sortLabel')}
                  value={query.sort}
                  onChange={(e) =>
                    setQuery((q) => ({ ...q, sort: e.target.value as BeatSortOption }))
                  }
                  className="text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-2 py-1 text-[var(--text-secondary)]"
                >
                  <option value="az">{t(uiLanguage, 'beat.sort.az')}</option>
                  <option value="bpmAsc">{t(uiLanguage, 'beat.sort.bpmAsc')}</option>
                  <option value="bpmDesc">{t(uiLanguage, 'beat.sort.bpmDesc')}</option>
                  <option value="newestImport">{t(uiLanguage, 'beat.sort.newestImport')}</option>
                </select>
              </div>

              {/* Collapsible AND Filter Panel */}
              {filterOpen && (
                <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[var(--text-muted)] block">
                        {t(uiLanguage, 'beat.filter.genre')}
                      </span>
                      <select
                        value={query.genre}
                        onChange={(e) =>
                          setQuery((q) => ({ ...q, genre: e.target.value as BeatGenre | 'all' }))
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-1 text-[var(--text-primary)]"
                      >
                        {GENRES.map((g) => (
                          <option key={g} value={g}>
                            {g === 'all'
                              ? t(uiLanguage, 'beat.filter.all')
                              : t(uiLanguage, `beat.genre.${g}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[var(--text-muted)] block">
                        {t(uiLanguage, 'beat.filter.mood')}
                      </span>
                      <select
                        value={query.mood}
                        onChange={(e) =>
                          setQuery((q) => ({ ...q, mood: e.target.value as BeatMood | 'all' }))
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-1 text-[var(--text-primary)]"
                      >
                        {MOODS.map((m) => (
                          <option key={m} value={m}>
                            {m === 'all'
                              ? t(uiLanguage, 'beat.filter.all')
                              : t(uiLanguage, `beat.mood.${m}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[var(--text-muted)] block">
                        {t(uiLanguage, 'beat.filter.energy')}
                      </span>
                      <select
                        value={query.energy}
                        onChange={(e) =>
                          setQuery((q) => ({ ...q, energy: e.target.value as BeatEnergy | 'all' }))
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-1 text-[var(--text-primary)]"
                      >
                        {ENERGIES.map((en) => (
                          <option key={en} value={en}>
                            {en === 'all'
                              ? t(uiLanguage, 'beat.filter.all')
                              : t(uiLanguage, `beat.energy.${en}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[var(--text-muted)] block">
                        {t(uiLanguage, 'beat.filter.source')}
                      </span>
                      <select
                        value={query.source}
                        onChange={(e) =>
                          setQuery((q) => ({
                            ...q,
                            source: e.target.value as 'all' | 'bundled' | 'imported',
                          }))
                        }
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-1 text-[var(--text-primary)]"
                      >
                        <option value="all">{t(uiLanguage, 'beat.filter.all')}</option>
                        <option value="bundled">{t(uiLanguage, 'beat.source.bundled')}</option>
                        <option value="imported">{t(uiLanguage, 'beat.source.imported')}</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)]">
                        {t(uiLanguage, 'beat.filter.bpmRange')}:
                      </span>
                      <input
                        type="number"
                        min={50}
                        max={240}
                        placeholder="50"
                        value={query.bpmMin ?? ''}
                        onChange={(e) =>
                          setQuery((q) => ({
                            ...q,
                            bpmMin: e.target.value ? Number(e.target.value) : null,
                          }))
                        }
                        className="w-16 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-1 font-mono-num text-[var(--text-primary)]"
                      />
                      <span className="text-[var(--text-muted)]">–</span>
                      <input
                        type="number"
                        min={50}
                        max={240}
                        placeholder="240"
                        value={query.bpmMax ?? ''}
                        onChange={(e) =>
                          setQuery((q) => ({
                            ...q,
                            bpmMax: e.target.value ? Number(e.target.value) : null,
                          }))
                        }
                        className="w-16 bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-1 font-mono-num text-[var(--text-primary)]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-[var(--brand-gold-text)] hover:underline font-medium cursor-pointer"
                    >
                      {t(uiLanguage, 'beat.clearFilters')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Beat List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {filteredBeats.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm text-[var(--text-secondary)]">
                    {t(uiLanguage, 'beat.emptyFiltered')}
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--bg-surface)] text-[var(--brand-gold-text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    {t(uiLanguage, 'beat.clearFilters')}
                  </button>
                </div>
              ) : (
                filteredBeats.map((item) => {
                  const isSelected = setup.beatId === item.meta.id;
                  const isPreviewing = previewBeatId === item.meta.id;
                  const effBpm = resolveEffectiveSourceBPM(item);
                  const isAdjusted =
                    item.userState.bpmConfirmedByUser &&
                    item.userState.effectiveBPMOverride != null &&
                    item.userState.effectiveBPMOverride !== item.meta.sourceBPM;

                  return (
                    <div
                      key={item.meta.id}
                      onClick={() => onUpdateSetup({ beatId: item.meta.id, sourceMode: 'beat' })}
                      onDoubleClick={() => {
                        onUpdateSetup({ beatId: item.meta.id, sourceMode: 'beat' });
                        onCloseBeatDrawer();
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onUpdateSetup({ beatId: item.meta.id, sourceMode: 'beat' });
                        }
                      }}
                      className={`px-5 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-[var(--bg-selected)]' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {/* Preview button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePreview(item);
                        }}
                        aria-label={
                          isPreviewing
                            ? t(uiLanguage, 'beat.stopPreview')
                            : t(uiLanguage, 'beat.preview')
                        }
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isPreviewing
                            ? 'bg-[var(--brand-gold)] text-[var(--brand-gold-ink)]'
                            : isSelected
                              ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isPreviewing ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>

                      {/* Beat Metadata */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold truncate text-[var(--text-primary)]">
                            {item.meta.title}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-[var(--brand-gold-text)] shrink-0">
                              ●
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                          {item.meta.producer}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--text-muted)] mt-0.5">
                          <span>{t(uiLanguage, `beat.genre.${item.meta.genre}`)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num text-[var(--text-primary)] font-medium">
                            {effBpm !== null
                              ? `${effBpm} BPM`
                              : t(uiLanguage, 'beat.unconfirmedBpm')}
                          </span>
                          {isAdjusted && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--brand-gold-text)] font-medium">
                                {t(uiLanguage, 'beat.bpmAdjusted')}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{t(uiLanguage, `beat.mood.${item.meta.moods[0] ?? 'chill'}`)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">
                            {formatDuration(item.meta.durationSeconds)}
                          </span>
                        </div>
                        {isPreviewing && previewDurationSec > 0 && (
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="flex-1 h-1 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[var(--brand-gold)]"
                                style={{
                                  width: `${Math.min(100, (previewPositionSec / previewDurationSec) * 100)}%`,
                                }}
                              />
                            </div>
                            <span className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                              {formatDuration(previewPositionSec)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Favorite & Details */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(item.meta.id);
                          }}
                          aria-label={t(uiLanguage, 'beat.favorite')}
                          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                            item.userState.isFavorite
                              ? 'text-[var(--brand-gold-text)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 ${item.userState.isFavorite ? 'fill-current' : ''}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenBeatDetails(item);
                          }}
                          aria-label={t(uiLanguage, 'beat.details')}
                          title={t(uiLanguage, 'beat.details')}
                          className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                        >
                          <Info className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Drawer Footer */}
            <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs text-[var(--text-secondary)] truncate">
                {selectedBeat ? selectedBeat.meta.title : ''}
              </span>
              <button
                type="button"
                onClick={onCloseBeatDrawer}
                className="px-4 py-1.5 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {t(uiLanguage, 'beat.drawerDone')}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
