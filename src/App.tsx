/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  BeatItem,
  BeatMetadata,
  BeatUserState,
  CountingMode,
  LanguageCode,
  LoopEvidence,
  PracticeSetup,
  RhymeDepth,
  SessionLifecycleState,
  SessionResult,
  SessionSnapshot,
  VocalDraft,
  WordPack,
  WordPlanSnapshot,
} from './types/reovan';
import { t } from './i18n/translations';
import { BUNDLED_WORD_PACKS } from './core/wordPacks';
import { buildBundledBeatItems, buildBundledLoopEvidence, getBundledBeatWav } from './core/beatSynth';
import {
  appendBlocksToWordPlan,
  computeWordPackHash,
  createWordPlanSnapshot,
} from './core/rhymeEngine';
import {
  isLoopEvidenceValid,
  resolveEffectiveDownbeat,
  resolveEffectiveSourceBPM,
  runPreflight,
} from './core/preflight';
import {
  getDefaultSettings,
  loadSettings,
  localStore,
  lockVocalDraft,
  makeLoopKey,
  saveSettings,
} from './core/storage';
import { audioEngine } from './core/audioEngine';
import { assembleVocalDraft, vocalRecorder } from './core/vocalRecorder';
import { createId, generateSessionSeed } from './core/prng';

import { HeaderBar } from './components/HeaderBar';
import { HomeSetupView } from './components/HomeSetupView';
import { GameplayView } from './components/GameplayView';
import { SummaryResult, SummaryView } from './components/SummaryView';
import { ConfirmDialog, ConfirmDialogAction, ModalSheet } from './components/ConfirmModal';
import { BeatDetailsSheet, BeatTimingSheet, ImportBeatSheet } from './components/BeatSheets';
import { WordPackManagerSheet } from './components/WordPackManagerSheet';
import {
  HelpSheet,
  MacOSExportSheet,
  SettingsSheet,
  StatsSheet,
} from './components/UtilitySheets';

type AppScreen = 'home' | 'gameplay' | 'summary';
type ActiveSheet =
  | null
  | { type: 'beatDetails'; beatId: string }
  | { type: 'beatTiming'; beatId: string }
  | { type: 'importBeat' }
  | { type: 'wordPackManager' }
  | { type: 'stats' }
  | { type: 'settings' }
  | { type: 'help' }
  | { type: 'macos' };

interface ConfirmState {
  title: string;
  body: string;
  actions: ConfirmDialogAction[];
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootAttempt, setBootAttempt] = useState(0);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [beats, setBeats] = useState<BeatItem[]>([]);
  const [userPacks, setUserPacks] = useState<WordPack[]>([]);
  const [history, setHistory] = useState<SessionResult[]>([]);

  // Main navigation & single-authority session state
  const [screen, setScreen] = useState<AppScreen>('home');
  const [lifecycle, setLifecycle] = useState<SessionLifecycleState>('Idle');
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [beatDrawerOpen, setBeatDrawerOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [storageRevision, setStorageRevision] = useState(0);
  const toastTimerRef = useRef<number | null>(null);

  // Setup state (REC strictly defaults to OFF on launch per §1.3)
  const [setup, setSetup] = useState<PracticeSetup>(() => {
    const s = loadSettings();
    const initialPackId = s.lastWordPackByLang[s.defaultPracticeLanguage] ?? 'vi-basic-life';
    const matchedPack = BUNDLED_WORD_PACKS.find((p) => p.id === initialPackId);
    const initialDepth: RhymeDepth = matchedPack?.rhymeDepth ?? s.defaultRhymeDepth ?? 'single';
    return {
      sourceMode: s.lastSourceMode,
      beatId: s.lastBeatId,
      metronomeBPM: s.lastMetronomeBPM,
      practiceLanguage: s.defaultPracticeLanguage,
      rhymeDepth: initialDepth,
      packId: initialPackId,
      scheme: s.defaultScheme,
      fillMode: s.defaultFillMode,
      barGoal: s.defaultBars,
      countingMode: s.defaultCountingMode,
      recEnabled: false,
      countInBeats: 4,
    };
  });

  const [micPermissionDenied, setMicPermissionDenied] = useState(false);

  // Active frozen session state
  const [activeSession, setActiveSession] = useState<SessionSnapshot | null>(null);
  const [activeWordPlan, setActiveWordPlan] = useState<WordPlanSnapshot | null>(null);
  const [recActiveInSession, setRecActiveInSession] = useState(false);
  const [lastResult, setLastResult] = useState<SummaryResult | null>(null);
  const [activeVocalDraft, setActiveVocalDraft] = useState<VocalDraft | null>(null);

  const [summarySetup, setSummarySetup] = useState<PracticeSetup | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'failed' | null>(null);
  const pendingResult = useRef<{
    result: SessionResult; plan: WordPlanSnapshot | null; draft: VocalDraft | null;
  } | null>(null);
  const preparing = useRef(false);
  const [discardingVocal, setDiscardingVocal] = useState(false);
  const clearingVocalDrafts = useRef(false);
  const exportingVocal = useRef(false);
  const savingBeatTiming = useRef(false);
  const [beatTimingPending, setBeatTimingPending] = useState(false);
  const writingPack = useRef(false);
  const finalizedSession = useRef<string | null>(null);
  const latestPlan = useRef<WordPlanSnapshot | null>(null);
  const previewRequest = useRef(0);
  const pendingPreview = useRef<string | null>(null);
  const restartCountIn = useRef<(() => void) | null>(null);

  // Audio preview / audition state
  const [previewBeatId, setPreviewBeatId] = useState<string | null>(null);
  const [previewPosSec, setPreviewPosSec] = useState(0);
  const [previewDurSec, setPreviewDurSec] = useState(0);
  const [metroAuditioning, setMetroAuditioning] = useState(false);
  const [timingAudioBuffer, setTimingAudioBuffer] = useState<AudioBuffer | null>(null);

  const decodedBufferCache = useRef<Map<string, AudioBuffer>>(new Map());
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const uiLang = settings.uiLanguage;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3600);
  }, []);

  const showStorageError = useCallback(() => showToast(t(uiLang, 'err.STORAGE_WRITE')), [showToast, uiLang]);

  // Combined read-only bundled + user word packs
  const allWordPacks = useMemo(
    () => [...BUNDLED_WORD_PACKS, ...userPacks],
    [userPacks]
  );

  // Sync Light/Dark theme class on <html> root (Warm Studio Paper default, .dark for Midnight)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  // Sync volumes into AudioEngine
  useEffect(() => {
    audioEngine.setVolumes(settings.masterVolume, settings.clickVolume, settings.clickEnabled);
  }, [settings.masterVolume, settings.clickVolume, settings.clickEnabled]);

  // Boot offline data: 6 CC0 beats + imported beats + user packs + history + draft recovery
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const [userStates, importedMetas, loopMap, savedPacks, savedHistory, savedDrafts] =
        await Promise.all([
          localStore.loadBeatUserStates(),
          localStore.loadImportedBeatsMeta(),
          localStore.loadLoopEvidenceMap(),
          localStore.loadUserWordPacks(),
          localStore.loadSessionResults(),
          localStore.loadVocalDrafts(),
        ]);

      const bundled = await buildBundledBeatItems(userStates);

      const importedItems: BeatItem[] = [];
      for (const meta of importedMetas) {
        const bytes = await localStore.getBeatRawBytes(meta.originalFileHashSHA256);
        const uState: BeatUserState = userStates.get(meta.id) ?? {
          beatId: meta.id,
          isFavorite: false,
          bpmConfirmedByUser: meta.sourceBPM != null,
          downbeatConfirmedByUser: meta.firstDownbeatSeconds != null,
          customTags: [],
        };
        const normalEv = loopMap.get(makeLoopKey(meta.id, 'normal')) ?? null;
        const halfEv = loopMap.get(makeLoopKey(meta.id, 'half')) ?? null;
        importedItems.push({
          meta,
          userState: uState,
          loopEvidence: { normal: normalEv, half: halfEv },
          missingAudio: !bytes,
        });
      }

      if (cancelled) return;
      const mergedBeats = [...bundled, ...importedItems];
      setBeats(mergedBeats);
      setUserPacks(savedPacks.map((pack) => ({ ...pack, contentHash: computeWordPackHash(pack) })));
      setHistory(savedHistory);

      // Ensure selected beatId and packId exist and align with rhymeDepth
      setSetup((prev) => {
        const beatValid = mergedBeats.some((b) => b.meta.id === prev.beatId);
        const allPacks = [...BUNDLED_WORD_PACKS, ...savedPacks];
        const currentPack = allPacks.find(
          (p) => p.id === prev.packId && p.language === prev.practiceLanguage
        );
        const fallbackPack =
          allPacks.find(
            (p) =>
              p.language === prev.practiceLanguage &&
              (p.rhymeDepth ?? 'single') === prev.rhymeDepth
          ) ?? allPacks.find((p) => p.language === prev.practiceLanguage);
        const resolvedPack = currentPack ?? fallbackPack;
        return {
          ...prev,
          beatId: beatValid ? prev.beatId : mergedBeats[0]?.meta.id ?? null,
          packId: resolvedPack?.id ?? 'vi-basic-life',
          rhymeDepth: resolvedPack?.rhymeDepth ?? prev.rhymeDepth,
        };
      });

      const lang = loadSettings().uiLanguage;
      for (const draft of savedDrafts) {
        if (cancelled || draft.status === 'saved' || draft.status === 'discarded') continue;
        const release = await lockVocalDraft(draft.id);
        if (!release) continue;
        release();
        const linked = savedHistory.find((result) => result.sessionId === draft.sessionId);
        setConfirmState({
          title: t(lang, 'confirm.recoverableDraftTitle'),
          body: t(lang, 'confirm.recoverableDraftBody'),
          actions: [
            {
              label: t(lang, 'confirm.delete'),
              variant: 'danger',
              onClick: async () => {
                try {
                  if (!(await localStore.deleteVocalDraft(draft.id))) throw new Error('DRAFT_BUSY');
                  setHistory(await localStore.loadSessionResults());
                  setConfirmState(null);
                } catch { showToast(t(lang, 'err.STORAGE_WRITE')); }
              },
            },
            {
              label: t(lang, 'confirm.recover'),
              variant: 'primary',
              onClick: async () => {
                let unlock: (() => void) | null = null;
                try {
                  unlock = await lockVocalDraft(draft.id);
                  if (!unlock) throw new Error('DRAFT_BUSY');
                  const current = await localStore.getVocalDraft(draft.id);
                  if (!current || current.status === 'saved') {
                    setConfirmState(null);
                    return;
                  }
                  const recovered = current.wavBlob ? current : assembleVocalDraft(
                    { ...current, status: 'recoverable' }, await localStore.getVocalChunks(draft.id)
                  );
                  if (!recovered) throw new Error('DRAFT_EMPTY');
                  const snapshot = recovered.sessionSnapshot;
                  const id = linked?.wordPlanSnapshotId || snapshot?.immutableWordPlanId;
                  const plan = id ? await localStore.getWordPlanSnapshot(id) : null;
                  const bars = snapshot
                    ? Math.floor(recovered.durationSeconds * snapshot.practiceBPM / 240)
                    : recovered.barsCompleted;
                  const display = linked ?? (snapshot ? makeSessionResult(snapshot, plan, {
                    status: 'cancelled', barsCompleted: bars, playingSeconds: recovered.durationSeconds,
                  }, recovered) : {
                    sessionId: recovered.sessionId, status: 'cancelled' as const,
                    playingSeconds: recovered.durationSeconds, barsCompleted: bars,
                    sourceMode: recovered.beatTitle ? 'beat' as const : undefined,
                    beatTitle: recovered.beatTitle, producer: recovered.producer,
                    practiceLanguage: recovered.practiceLanguage,
                  });
                  setActiveVocalDraft({ ...recovered, barsCompleted: display.barsCompleted });
                  setLastResult(display);
                  latestPlan.current = plan;
                  setActiveWordPlan(plan);
                  setActiveSession(null);
                  setSummarySetup(snapshot?.setup ?? (linked ? {
                    sourceMode: linked.sourceMode, beatId: linked.sourceMode === 'beat' ? linked.beatId : null,
                    metronomeBPM: linked.practiceBPM, practiceLanguage: linked.practiceLanguage,
                    rhymeDepth: [...BUNDLED_WORD_PACKS, ...savedPacks].find((p) => p.id === linked.packId)?.rhymeDepth ?? 'single',
                    packId: linked.packId, scheme: linked.scheme, fillMode: linked.fillMode,
                    barGoal: linked.barGoal, countingMode: linked.countingMode,
                    recEnabled: false, countInBeats: 4,
                  } : null));
                  setScreen('summary');
                  setConfirmState(null);
                } catch {
                  showToast(t(lang, 'err.STORAGE_WRITE'));
                } finally { unlock?.(); }
              },
            },
          ],
        });
        break;
      }

      if (!cancelled) setBooting(false);
    }
    void init().catch((error: unknown) => {
      if (cancelled) return;
      setBootError(error instanceof Error && error.message === 'STORAGE_BLOCKED'
        ? 'err.STORAGE_BLOCKED' : 'err.STORAGE_UNAVAILABLE');
      setBooting(false);
    });
    return () => { cancelled = true; };
  }, [bootAttempt, showToast]);

  // Poll preview progress bar when previewing on Home
  useEffect(() => {
    if (!previewBeatId) return;
    const id = window.setInterval(() => {
      const st = audioEngine.getPreviewState();
      if (!st.playing) {
        setPreviewBeatId(null);
        setPreviewPosSec(0);
      } else {
        setPreviewPosSec(st.positionSeconds);
        setPreviewDurSec(st.durationSeconds);
      }
    }, 80);
    return () => clearInterval(id);
  }, [previewBeatId]);

  const getDecodedAudioForBeat = useCallback(async (beat: BeatItem): Promise<AudioBuffer> => {
    const cached = decodedBufferCache.current.get(beat.meta.originalFileHashSHA256);
    if (cached) return cached;

    let rawBytes: ArrayBuffer | null = null;
    if (beat.meta.sourceType === 'bundled') {
      const bundled = await getBundledBeatWav(beat.meta.id);
      rawBytes = bundled?.wavBuffer ?? null;
    } else {
      rawBytes = await localStore.getBeatRawBytes(beat.meta.originalFileHashSHA256);
    }

    if (!rawBytes) {
      throw new Error('BEAT_MISSING');
    }
    const decoded = await audioEngine.decodeAudioBuffer(rawBytes);
    decodedBufferCache.current.set(beat.meta.originalFileHashSHA256, decoded);
    return decoded;
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const updateSetup = useCallback(
    (patch: Partial<PracticeSetup>, expectedBeatId?: string) => {
      setSetup((prev) => {
        if (expectedBeatId !== undefined && prev.beatId !== expectedBeatId) return prev;
        const next: PracticeSetup = { ...prev, ...patch };

        // Stop preview if switching source or beat
        if (patch.sourceMode !== undefined && patch.sourceMode !== prev.sourceMode) {
          previewRequest.current++;
          pendingPreview.current = null;
          audioEngine.stopPreview();
          audioEngine.stopCalibrationTest();
          setPreviewBeatId(null);
          setMetroAuditioning(false);
        }
        if (patch.beatId !== undefined && patch.beatId !== prev.beatId) {
          previewRequest.current++;
          pendingPreview.current = null;
          audioEngine.stopPreview();
          setPreviewBeatId(null);
        }

        // Switching practice language or rhyme depth automatically picks a matching WordPack
        const langChanged =
          patch.practiceLanguage !== undefined && patch.practiceLanguage !== prev.practiceLanguage;
        const depthChanged =
          patch.rhymeDepth !== undefined && patch.rhymeDepth !== prev.rhymeDepth;

        if ((langChanged || depthChanged) && patch.packId === undefined) {
          const targetLang = next.practiceLanguage;
          const targetDepth = next.rhymeDepth;
          const preferredId = settings.lastWordPackByLang[targetLang];
          const preferredMatchesBoth = allWordPacks.find(
            (p) =>
              p.id === preferredId &&
              p.language === targetLang &&
              (p.rhymeDepth ?? 'single') === targetDepth
          );
          const firstMatchingDepth = allWordPacks.find(
            (p) => p.language === targetLang && (p.rhymeDepth ?? 'single') === targetDepth
          );
          const firstMatchingLang = allWordPacks.find((p) => p.language === targetLang);
          const chosen = preferredMatchesBoth ?? firstMatchingDepth ?? firstMatchingLang;
          if (chosen) {
            next.packId = chosen.id;
            next.rhymeDepth = chosen.rhymeDepth ?? targetDepth;
          }
        } else if (patch.packId !== undefined && patch.rhymeDepth === undefined) {
          const pickedPack = allWordPacks.find((p) => p.id === patch.packId);
          if (pickedPack?.rhymeDepth) {
            next.rhymeDepth = pickedPack.rhymeDepth;
          }
        }

        // FREE scheme disables FIRST/LAST -> auto switch to ALL with toast (§5.5)
        if (next.scheme === 'FREE' && (next.fillMode === 'FIRST' || next.fillMode === 'LAST')) {
          next.fillMode = 'ALL';
          showToast(t(uiLang, 'toast.freeFillSwitched'));
        }

        // Auto-correct countingMode to normal if new beat cannot support half-time (<50 BPM)
        if (patch.beatId && patch.countingMode === undefined && next.countingMode === 'half') {
          const targetBeat = beats.find((b) => b.meta.id === patch.beatId);
          const effBpm = targetBeat ? resolveEffectiveSourceBPM(targetBeat) : null;
          if (effBpm === null || effBpm / 2 < 50) {
            next.countingMode = 'normal';
          }
        }

        // Persist last-used preferences (never persists recEnabled!)
        updateSettings({
          lastSourceMode: next.sourceMode,
          lastBeatId: next.beatId,
          ...(next.metronomeBPM >= 50 && next.metronomeBPM <= 200 ? { lastMetronomeBPM: next.metronomeBPM } : {}),
          defaultPracticeLanguage: next.practiceLanguage,
          defaultRhymeDepth: next.rhymeDepth,
          defaultScheme: next.scheme,
          defaultFillMode: next.fillMode,
          defaultBars: next.barGoal,
          defaultCountingMode: next.countingMode,
          lastWordPackByLang: {
            ...settings.lastWordPackByLang,
            [next.practiceLanguage]: next.packId,
          },
        });

        return next;
      });
    },
    [allWordPacks, beats, settings.lastWordPackByLang, showToast, uiLang, updateSettings]
  );

  const selectedBeat = useMemo(
    () => beats.find((b) => b.meta.id === setup.beatId) ?? null,
    [beats, setup.beatId]
  );
  const selectedPack = useMemo(
    () => allWordPacks.find((p) => p.id === setup.packId) ?? null,
    [allWordPacks, setup.packId]
  );

  const preflight = useMemo(
    () =>
      runPreflight({
        setup,
        beat: selectedBeat,
        pack: selectedPack,
        micPermissionDenied,
      }),
    [setup, selectedBeat, selectedPack, micPermissionDenied]
  );

  // Toggle Preview on a beat card
  const handleTogglePreview = useCallback(
    async (beat: BeatItem) => {
      audioEngine.stopCalibrationTest();
      setMetroAuditioning(false);

      const requestId = ++previewRequest.current;
      if (previewBeatId === beat.meta.id || pendingPreview.current === beat.meta.id) {
        pendingPreview.current = null;
        audioEngine.stopPreview();
        setPreviewBeatId(null);
        return;
      }
      pendingPreview.current = beat.meta.id;
      try {
        const buffer = await getDecodedAudioForBeat(beat);
        if (requestId !== previewRequest.current) return;
        audioEngine.startPreview(beat.meta.id, buffer, 0);
        setPreviewBeatId(beat.meta.id);
        setPreviewDurSec(buffer.duration);
      } catch {
        if (requestId === previewRequest.current) showToast(t(uiLang, 'err.BEAT_DECODE_FAILED'));
      } finally {
        if (requestId === previewRequest.current) pendingPreview.current = null;
      }
    },
    [getDecodedAudioForBeat, previewBeatId, showToast, uiLang]
  );

  const handleToggleMetroAudition = useCallback(() => {
    previewRequest.current++;
    pendingPreview.current = null;
    audioEngine.stopPreview();
    setPreviewBeatId(null);
    if (!Number.isFinite(setup.metronomeBPM)) return;
    if (metroAuditioning) {
      audioEngine.stopCalibrationTest();
      setMetroAuditioning(false);
    } else {
      audioEngine.startCalibrationTest(setup.metronomeBPM, true);
      setMetroAuditioning(true);
    }
  }, [metroAuditioning, setup.metronomeBPM]);

  const removeUnavailableBeat = useCallback((beatId: string) => {
    const fallback = beats.find((item) => item.meta.sourceType === 'bundled' && item.meta.id !== beatId);
    setBeats((items) => items.filter((item) => item.meta.id !== beatId));
    updateSetup({ beatId: fallback?.meta.id ?? null }, beatId);
    setActiveSheet((sheet) =>
      (sheet?.type === 'beatTiming' || sheet?.type === 'beatDetails') && sheet.beatId === beatId ? null : sheet);
    if (previewBeatId === beatId || pendingPreview.current === beatId) {
      previewRequest.current++;
      pendingPreview.current = null;
      audioEngine.stopPreview();
      setPreviewBeatId(null);
    }
    setStorageRevision((revision) => revision + 1);
    showToast(t(uiLang, 'err.BEAT_REMOVED'));
  }, [beats, previewBeatId, showToast, uiLang, updateSetup]);

  // Toggle Favorite (immediately persisted locally)
  const handleToggleFavorite = useCallback(
    async (beatId: string) => {
      const beat = beats.find((item) => item.meta.id === beatId);
      if (!beat) return;
      try {
        const updated = await localStore.toggleBeatFavorite(beat.meta, beat.userState);
        if (!updated) {
          removeUnavailableBeat(beatId);
          return;
        }
        setBeats((items) => items.map((item) => item.meta.id === beatId
          ? { ...item, userState: updated.userState, loopEvidence: updated.loopEvidence ?? item.loopEvidence }
          : item));
      } catch {
        showStorageError();
      }
    },
    [beats, removeUnavailableBeat, showStorageError]
  );

  // Toggle REC Vocal-Only (requests mic permission ONLY when enabled per §9.1)
  const handleToggleRec = useCallback(
    async (enable: boolean) => {
      if (!enable) {
        setMicPermissionDenied(false);
        updateSetup({ recEnabled: false });
        return;
      }
      const perm = await vocalRecorder.checkAndRequestPermission();
      if (perm === 'granted') {
        setMicPermissionDenied(false);
        updateSetup({ recEnabled: true });
      } else {
        setMicPermissionDenied(true);
        updateSetup({ recEnabled: true });
      }
    },
    [updateSetup]
  );

  // Open Beat Timing sheet (preloads AudioBuffer for seek/click audition)
  const handleOpenBeatTiming = useCallback(
    async (beat: BeatItem) => {
      const requestId = ++previewRequest.current;
      pendingPreview.current = null;
      setTimingAudioBuffer(null);
      audioEngine.stopPreview();
      setPreviewBeatId(null);
      setActiveSheet({ type: 'beatTiming', beatId: beat.meta.id });
      try {
        const buf = await getDecodedAudioForBeat(beat);
        if (requestId === previewRequest.current) setTimingAudioBuffer(buf);
      } catch {
        if (requestId === previewRequest.current) setTimingAudioBuffer(null);
      }
    },
    [getDecodedAudioForBeat]
  );

  // ==================== START / REPLAY / RESTART / PAUSE / EXIT ====================

  const prepareSessionVocal = useCallback(async (snapshot: SessionSnapshot, plan: WordPlanSnapshot) => {
    const ready = await vocalRecorder.prepare(() => {
      setRecActiveInSession(false);
      showToast(t(uiLang, 'toast.micLostDuringPlay'));
    });
    if (!ready) return false;
    await vocalRecorder.bind(snapshot, () => latestPlan.current ?? plan, () => {
      setRecActiveInSession(false);
      showStorageError();
    });
    return true;
  }, [showStorageError, showToast, uiLang]);

  const startSessionCore = useCallback(
    async (options?: { reusePlan?: WordPlanSnapshot | null; setupOverride?: PracticeSetup }) => {
      if (preparing.current || pendingResult.current) return;
      const targetSetup = options?.setupOverride ?? setup;
      const targetBeat = beats.find((b) => b.meta.id === targetSetup.beatId) ?? null;
      const targetPack = allWordPacks.find((p) => p.id === targetSetup.packId) ?? null;

      const report = runPreflight({
        setup: targetSetup,
        beat: targetBeat,
        pack: targetPack,
        micPermissionDenied,
        reuseWordPlan: Boolean(options?.reusePlan && (targetSetup.barGoal !== 'unlimited' || targetPack)),
      });

      if (!report.valid || report.practiceBPM === null) {
        const firstErr = report.issues.find((i) => i.blocking);
        if (firstErr) {
          showToast(t(uiLang, firstErr.messageKey, firstErr.params));
        }
        return;
      }

      preparing.current = true;
      setLifecycle('Preparing');
      previewRequest.current++;
      pendingPreview.current = null;
      audioEngine.stopPreview();
      audioEngine.stopCalibrationTest();
      setPreviewBeatId(null);
      setMetroAuditioning(false);

      try {
        let decodedBeat: AudioBuffer | null = null;
        if (targetSetup.sourceMode === 'beat' && targetBeat) {
          decodedBeat = await getDecodedAudioForBeat(targetBeat);
        }

        const sessionId = createId('sess');
        const seed = options?.reusePlan ? options.reusePlan.seed : generateSessionSeed();
        const barsToGenerate = targetSetup.barGoal === 'unlimited' ? 32 : targetSetup.barGoal;

        let wordPlan: WordPlanSnapshot;
        if (options?.reusePlan) {
          // Replay uses frozen generatedBars even if the word pack changed (§19A.4).
          wordPlan = {
            ...options.reusePlan,
            id: createId('wplan'),
            sessionId,
          };
        } else {
          if (!targetPack) throw new Error('WORD_POOL_INSUFFICIENT');
          wordPlan = createWordPlanSnapshot({
            sessionId,
            pack: targetPack,
            scheme: targetSetup.scheme,
            fillMode: targetSetup.fillMode,
            totalBars: barsToGenerate,
            seed,
          });
        }

        const snapshot: SessionSnapshot = {
          id: sessionId,
          setup: { ...targetSetup },
          beatTitle: targetSetup.sourceMode === 'beat' ? targetBeat?.meta.title ?? null : null,
          beatProducer: targetSetup.sourceMode === 'beat' ? targetBeat?.meta.producer ?? null : null,
          beatHash:
            targetSetup.sourceMode === 'beat'
              ? targetBeat?.meta.originalFileHashSHA256 ?? null
              : null,
          resolvedEffectiveSourceBPM: report.resolvedEffectiveSourceBPM,
          practiceBPM: report.practiceBPM,
          firstDownbeatSeconds: report.effectiveDownbeatSeconds,
          wordPackVersion: targetPack?.version ?? 1,
          packContentHash: wordPlan.packContentHash,
          randomSeed: seed,
          createdAt: new Date().toISOString(),
          immutableWordPlanId: wordPlan.id,
          clockCountingMode: targetSetup.countingMode,
          loopEnabled: targetSetup.barGoal === 'unlimited' && report.loopEligible,
          loopDurationSeconds: decodedBeat?.duration ?? null,
        };

        let recReady = false;
        if (targetSetup.recEnabled) {
          recReady = await prepareSessionVocal(snapshot, wordPlan);
          if (!recReady) {
            setMicPermissionDenied(true);
            setLifecycle('Idle');
            showToast(t(uiLang, 'err.REC_PERMISSION_DENIED'));
            return;
          }
        } else {
          await vocalRecorder.discard();
        }
        await localStore.saveWordPlanSnapshot(wordPlan);
        latestPlan.current = wordPlan;

        setActiveSession(snapshot);
        setActiveWordPlan(wordPlan);
        setRecActiveInSession(recReady);
        setActiveVocalDraft(null);
        setActiveSheet(null);

        // Handle audio route interruption -> safe Pause (§8.5)
        audioEngine.setOnRouteInterrupted(() => {
          setLifecycle('Paused');
          vocalRecorder.pause();
          showToast(t(uiLang, 'game.pausedHint'));
        });

        const beginCountIn = () => audioEngine.startSession(
          {
            sourceMode: targetSetup.sourceMode,
            audioBuffer: decodedBeat,
            practiceBPM: snapshot.practiceBPM,
            firstDownbeatSeconds: snapshot.firstDownbeatSeconds,
            barGoal: targetSetup.barGoal,
            loopEnabled: snapshot.loopEnabled,
            countInBeats: 4,
          },
          () => {
            // Exact Bar 1 Beat 1 transition callback: begin Playing & Vocal Capture
            setLifecycle('Playing');
            vocalRecorder.start();
          }
        );

        restartCountIn.current = () => { beginCountIn(); setLifecycle('CountIn'); };
        restartCountIn.current();
        setScreen('gameplay');
      } catch {
        await vocalRecorder.discard().catch(showStorageError);
        audioEngine.stopSession();
        setLifecycle('Idle');
        showStorageError();
      } finally {
        preparing.current = false;
      }
    },
    [
      allWordPacks,
      beats,
      getDecodedAudioForBeat,
      micPermissionDenied,
      prepareSessionVocal,
      showStorageError,
      setup,
      showToast,
      uiLang,
    ]
  );

  const commitResult = useCallback(async () => {
    const writing = pendingResult.current;
    if (!writing || saveStatus === 'saving') return;
    setSaveStatus('saving');
    try {
      await localStore.saveSessionResult(writing.result, writing.plan, writing.draft);
      pendingResult.current = null;
      setHistory((previous) => [writing.result, ...previous.filter(
        (row) => row.sessionId !== writing.result.sessionId
      )].sort((a, b) => b.startAt.localeCompare(a.startAt)));
      setSaveStatus(null);
      setStorageRevision((revision) => revision + 1);
    } catch {
      setSaveStatus('failed');
    }
    if (!pendingResult.current) {
      vocalRecorder.finish();
    }
  }, [saveStatus]);

  const finalizeSession = useCallback(async (params: {
    status: 'completed' | 'cancelled'; barsCompleted: number; playingSeconds: number; saveVocal: boolean;
  }) => {
    const snap = activeSession;
    if (!snap || preparing.current || finalizedSession.current === snap.id) return;
    finalizedSession.current = snap.id;
    audioEngine.stopSession();
    audioEngine.setOnRouteInterrupted(null);

    let draft: VocalDraft | null = null;
    try {
      if (params.saveVocal && vocalRecorder.hasRecordedData()) {
        draft = await vocalRecorder.finalize(params.barsCompleted);
      } else {
        await vocalRecorder.discard();
      }
    } catch {
      vocalRecorder.finish();
      showStorageError();
    }

    const plan = latestPlan.current ?? activeWordPlan;
    const result = makeSessionResult(snap, plan, params, draft);
    setSummarySetup(snap.setup);
    setRecActiveInSession(false);
    setActiveVocalDraft(draft);
    setLastResult(result);
    setLifecycle(params.status === 'completed' ? 'Completed' : 'Cancelled');
    setScreen('summary');

    if (params.status === 'completed' || params.playingSeconds > 0.5 || draft) {
      pendingResult.current = { result, plan, draft };
      await commitResult();
    }
  }, [activeSession, activeWordPlan, commitResult, showStorageError]);

  const handleTogglePause = useCallback(() => {
    if (preparing.current) return;
    if (lifecycle === 'Playing') {
      audioEngine.pauseSession();
      if (recActiveInSession) vocalRecorder.pause();
      setLifecycle('Paused');
    } else if (lifecycle === 'Paused') {
      audioEngine.resumeSession();
      if (recActiveInSession) vocalRecorder.resume();
      setLifecycle('Playing');
    }
  }, [lifecycle, recActiveInSession]);

  const handleRequestRestart = useCallback(() => {
    const snapshot = activeSession;
    const plan = latestPlan.current;
    const countIn = restartCountIn.current;
    if (!snapshot || !plan || !countIn || preparing.current || finalizedSession.current === snapshot.id) return;

    const restart = async () => {
      if (preparing.current || finalizedSession.current === snapshot.id) return;
      preparing.current = true;
      setConfirmState(null);
      audioEngine.pauseSession();
      vocalRecorder.pause();
      setRecActiveInSession(false);
      setLifecycle('Paused');
      try {
        let recReady = false;
        if (snapshot.setup.recEnabled) {
          recReady = await prepareSessionVocal(snapshot, plan);
          if (!recReady) {
            showToast(t(uiLang, 'err.REC_PERMISSION_DENIED'));
            return;
          }
        }
        setRecActiveInSession(recReady);
        countIn();
      } catch {
        showStorageError();
      } finally {
        preparing.current = false;
      }
    };

    if (vocalRecorder.hasRecordedData()) {
      const wasPlaying = lifecycle === 'Playing';
      if (wasPlaying) {
        audioEngine.pauseSession();
        vocalRecorder.pause();
        setLifecycle('Paused');
      }
      setConfirmState({
        title: t(uiLang, 'confirm.restartWithRecTitle'),
        body: t(uiLang, 'confirm.restartWithRecBody'),
        actions: [
          {
            label: t(uiLang, 'confirm.cancel'),
            variant: 'secondary',
            onClick: () => {
              setConfirmState(null);
              if (wasPlaying) {
                audioEngine.resumeSession();
                vocalRecorder.resume();
                setLifecycle('Playing');
              }
            },
          },
          {
            label: t(uiLang, 'confirm.discard'),
            variant: 'danger',
            onClick: restart,
          },
        ],
      });
    } else {
      void restart();
    }
  }, [activeSession, lifecycle, prepareSessionVocal, showStorageError, showToast, uiLang]);

  const handleRequestExit = useCallback(() => {
    if (preparing.current) return;
    const snap = audioEngine.getClockSnapshot(settings.visualCorrectionMs);
    const interruptedCountIn = snap.phase === 'countIn';
    if (lifecycle === 'Playing' || lifecycle === 'CountIn') {
      audioEngine.pauseSession();
      if (recActiveInSession) vocalRecorder.pause();
      setLifecycle('Paused');
    }

    const leaveAfterDiscard = async () => {
      if (preparing.current) return;
      preparing.current = true;
      setDiscardingVocal(true);
      try {
        await vocalRecorder.discard();
        audioEngine.stopSession();
        audioEngine.setOnRouteInterrupted(null);
        setRecActiveInSession(false);
        setConfirmState(null);
        setLifecycle('Idle');
        setScreen('home');
      } catch {
        showStorageError();
      } finally {
        preparing.current = false;
        setDiscardingVocal(false);
      }
    };

    if (vocalRecorder.hasRecordedData()) {
      setConfirmState({
        title: t(uiLang, 'confirm.exitWithRecTitle'),
        body: t(uiLang, 'confirm.exitWithRecBody'),
        actions: [
          {
            label: t(uiLang, 'confirm.cancel'),
            variant: 'secondary',
            onClick: () => {
              setConfirmState(null);
              if (interruptedCountIn) restartCountIn.current?.();
            },
          },
          {
            label: t(uiLang, 'confirm.discardAndExit'),
            variant: 'danger',
            onClick: leaveAfterDiscard,
          },
          {
            label: t(uiLang, 'confirm.saveAndExit'),
            variant: 'primary',
            onClick: () => {
              setConfirmState(null);
              void finalizeSession({
                status: 'cancelled',
                barsCompleted: snap.barsCompleted,
                playingSeconds: snap.playedSinceDownbeatSeconds,
                saveVocal: true,
              });
            },
          },
        ],
      });
    } else {
      setConfirmState({
        title: t(uiLang, 'confirm.exitSessionTitle'),
        body: t(uiLang, 'confirm.exitSessionBody'),
        actions: [
          {
            label: t(uiLang, 'confirm.cancel'),
            variant: 'secondary',
            onClick: () => {
              setConfirmState(null);
              if (interruptedCountIn) restartCountIn.current?.();
            },
          },
          {
            label: t(uiLang, 'game.exit'),
            variant: 'danger',
            onClick: () => {
              if (snap.playedSinceDownbeatSeconds > 0.5) {
                setConfirmState(null);
                void finalizeSession({
                  status: 'cancelled',
                  barsCompleted: snap.barsCompleted,
                  playingSeconds: snap.playedSinceDownbeatSeconds,
                  saveVocal: false,
                });
              } else {
                void leaveAfterDiscard();
              }
            },
          },
        ],
      });
    }
  }, [finalizeSession, lifecycle, recActiveInSession, settings.visualCorrectionMs, showStorageError, uiLang]);

  const handleEndUnlimited = useCallback(() => {
    const snap = audioEngine.getClockSnapshot(settings.visualCorrectionMs);
    // Spec §10.2 & §19A.5: Unlimited counts as Completed ONLY if barsCompleted >= 4
    const isCompleted = snap.barsCompleted >= 4;
    void finalizeSession({
      status: isCompleted ? 'completed' : 'cancelled',
      barsCompleted: snap.barsCompleted,
      playingSeconds: snap.playedSinceDownbeatSeconds,
      saveVocal: true,
    });
  }, [finalizeSession, settings.visualCorrectionMs]);

  const handleEnsureUnlimitedBuffer = useCallback(
    (_currentBar: number) => {
      const plan = latestPlan.current;
      if (!plan) return;
      const pack = allWordPacks.find((item) => item.id === plan.packId);
      if (!pack) return;
      try {
        const extended = appendBlocksToWordPlan(plan, pack, 8);
        latestPlan.current = extended;
        setActiveWordPlan(extended);
      } catch {
        showToast(t(uiLang, 'err.WORD_POOL_INSUFFICIENT'));
      }
    },
    [allWordPacks, showToast, uiLang]
  );

  // Vocal WAV Save & Delete on Summary
  const handleSaveVocalWav = useCallback(
    async (draft: VocalDraft): Promise<boolean> => {
      if (!draft.wavBlob || exportingVocal.current || pendingResult.current) return false;
      exportingVocal.current = true;
      try {
        const savedDraft = await localStore.markVocalDraftExported(draft, assembleVocalDraft);
        if (!savedDraft?.wavBlob) {
          setActiveVocalDraft(null);
          setConfirmState(null);
          setHistory((items) => items.map((item) => item.vocalDraftId === draft.id
            ? { ...item, vocalDraftId: null } : item));
          setStorageRevision((revision) => revision + 1);
          showToast(t(uiLang, 'err.VOCAL_DRAFT_REMOVED'));
          return false;
        }
        const url = URL.createObjectURL(savedDraft.wavBlob);
        const a = document.createElement('a');
        const safeBeat = (savedDraft.beatTitle ?? 'metronome').replace(/[^a-zA-Z0-9_-]+/g, '_');
        a.href = url;
        a.download = `ReoVan_Vocal_${safeBeat}_${savedDraft.barsCompleted}bars.wav`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setActiveVocalDraft(savedDraft);
        showToast(t(uiLang, 'toast.vocalSaved'));
        return true;
      } catch {
        showStorageError();
        return false;
      } finally {
        exportingVocal.current = false;
      }
    },
    [showStorageError, showToast, uiLang]
  );

  const removeDraft = useCallback(async (draft: VocalDraft) => {
    if (exportingVocal.current) return false;
    try {
      if (!(await localStore.deleteVocalDraft(draft.id))) throw new Error('DRAFT_BUSY');
      const pending = pendingResult.current;
      if (pending?.draft?.id === draft.id) {
        pending.draft = null;
        pending.result = { ...pending.result, vocalDraftId: null };
      }
      setHistory((items) => items.map((item) => item.vocalDraftId === draft.id
        ? { ...item, vocalDraftId: null } : item));
      setActiveVocalDraft(null);
      setStorageRevision((revision) => revision + 1);
      return true;
    } catch {
      showStorageError();
      return false;
    }
  }, [showStorageError]);

  const handleDeleteVocal = useCallback((draft: VocalDraft) => {
    setConfirmState({
      title: t(uiLang, 'summary.vocalDelete'),
      body: t(uiLang, 'confirm.unsavedVocalBody'),
      actions: [
        { label: t(uiLang, 'confirm.cancel'), variant: 'secondary', onClick: () => setConfirmState(null) },
        { label: t(uiLang, 'confirm.delete'), variant: 'danger', onClick: async () => {
          if (await removeDraft(draft)) setConfirmState(null);
        } },
      ],
    });
  }, [removeDraft, uiLang]);

  const leaveSummary = useCallback((action: () => void) => {
    if (pendingResult.current || exportingVocal.current) return;
    if (!activeVocalDraft || activeVocalDraft.status === 'saved') {
      action();
      return;
    }
    setConfirmState({
      title: t(uiLang, 'confirm.unsavedVocalTitle'),
      body: t(uiLang, 'confirm.unsavedVocalBody'),
      actions: [
        { label: t(uiLang, 'confirm.cancel'), variant: 'secondary', onClick: () => setConfirmState(null) },
        { label: t(uiLang, 'confirm.deleteAndLeave'), variant: 'danger', onClick: async () => {
          if (await removeDraft(activeVocalDraft)) { setConfirmState(null); action(); }
        } },
        { label: t(uiLang, 'confirm.saveVocal'), variant: 'primary', onClick: async () => {
          if (await handleSaveVocalWav(activeVocalDraft)) { setConfirmState(null); action(); }
        } },
      ],
    });
  }, [activeVocalDraft, handleSaveVocalWav, removeDraft, uiLang]);

  // ==================== GLOBAL KEYBOARD SHORTCUTS (§11.2 & §19A.10) ====================
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmState) return; // ConfirmDialog handles its own Esc

      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const isMod = e.metaKey || e.ctrlKey;

      // Cmd/Ctrl + , -> Settings
      if (isMod && e.key === ',') {
        e.preventDefault();
        setActiveSheet({ type: 'settings' });
        return;
      }

      if (activeSheet) return; // Sheet owns Esc and input

      if (screen === 'home') {
        if (e.key === 'Escape' && beatDrawerOpen) {
          e.preventDefault();
          setBeatDrawerOpen(false);
          return;
        }
        if (isMod && e.key.toLowerCase() === 'o') {
          e.preventDefault();
          setActiveSheet({ type: 'importBeat' });
          return;
        }
        if (isMod && e.key.toLowerCase() === 'f') {
          e.preventDefault();
          if (setup.sourceMode !== 'beat') {
            updateSetup({ sourceMode: 'beat' });
          }
          setBeatDrawerOpen(true);
          requestAnimationFrame(() => searchInputRef.current?.focus());
          return;
        }
        if (
          e.key === 'Enter' &&
          !beatDrawerOpen &&
          !isTextInput &&
          target?.tagName !== 'BUTTON' &&
          preflight.valid
        ) {
          e.preventDefault();
          void startSessionCore();
        }
        return;
      }

      if (screen === 'gameplay') {
        if (e.key === ' ' && !isTextInput && target?.tagName !== 'BUTTON') {
          e.preventDefault();
          handleTogglePause();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          handleRequestExit();
          return;
        }
        if (isMod && e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleRequestRestart();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSheet,
    beatDrawerOpen,
    confirmState,
    handleRequestExit,
    handleRequestRestart,
    handleTogglePause,
    preflight.valid,
    screen,
    setup.sourceMode,
    startSessionCore,
    updateSetup,
  ]);

  // Existing SHA-256 map for import deduplication
  const existingBeatHashMap = useMemo(
    () => new Map(beats.map((b) => [b.meta.originalFileHashSHA256, b])),
    [beats]
  );

  const persistBeatTiming = async (
    beat: BeatItem, bpm: number | null, downbeat: number | null,
    importedEvidence?: Record<CountingMode, LoopEvidence | null>
  ) => {
    if (savingBeatTiming.current) return;
    savingBeatTiming.current = true;
    setBeatTimingPending(true);
    const timing = {
      effectiveBPMOverride: bpm,
      bpmConfirmedByUser: bpm !== null,
      downbeatOverrideSeconds: downbeat,
      downbeatConfirmedByUser: downbeat !== null,
    };
    const restored = { ...beat, userState: { ...beat.userState, ...timing } };
    let evidence = beat.meta.sourceType === 'bundled'
      ? buildBundledLoopEvidence(beat.meta.id, beat.meta)
      : importedEvidence ?? beat.loopEvidence;
    if (beat.meta.sourceType === 'imported' && !importedEvidence) {
      const sourceBpm = resolveEffectiveSourceBPM(restored);
      const firstDownbeat = resolveEffectiveDownbeat(restored);
      const restoreMode = (mode: CountingMode) => sourceBpm !== null && firstDownbeat !== null &&
        isLoopEvidenceValid(restored, mode, sourceBpm, firstDownbeat) ? evidence[mode] : null;
      evidence = { normal: restoreMode('normal'), half: restoreMode('half') };
    }
    try {
      const state = await localStore.saveBeatTiming(beat.meta, beat.userState, timing, evidence);
      if (state) {
        setBeats((items) => items.map((item) => item.meta.id === beat.meta.id
          ? { ...item, userState: state, loopEvidence: evidence } : item));
        showToast(t(uiLang, bpm === null ? 'toast.timingRestored' : 'toast.timingSaved'));
      } else {
        removeUnavailableBeat(beat.meta.id);
        return;
      }
      previewRequest.current++;
      audioEngine.stopPreview();
      setActiveSheet((sheet) => sheet?.type === 'beatTiming' && sheet.beatId === beat.meta.id ? null : sheet);
    } catch {
      showStorageError();
    } finally {
      savingBeatTiming.current = false;
      setBeatTimingPending(false);
    }
  };

  // Sheet target beat lookup
  const sheetBeat = useMemo(() => {
    if (activeSheet?.type === 'beatDetails' || activeSheet?.type === 'beatTiming') {
      return beats.find((b) => b.meta.id === activeSheet.beatId) ?? null;
    }
    return null;
  }, [activeSheet, beats]);

  if (bootError) return (
    <main className="min-h-screen grid place-content-center gap-4 p-6 text-center">
      <p role="alert">{t(uiLang, bootError)}</p>
      <button type="button" onClick={() => {
        setBootError(null); setBooting(true); setBootAttempt((attempt) => attempt + 1);
      }}>{t(uiLang, 'action.retry')}</button>
    </main>
  );

  if (booting) {
    return (
      <div className="h-full bg-[var(--bg-primary)] flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-secondary)]">
        <div className="w-4 h-4 rounded-full bg-[var(--brand-gold)] animate-bounce" />
        <span className="font-display font-bold text-[var(--text-primary)]">REO VẦN</span>
      </div>
    );
  }

  return (
    <div className="h-full min-h-[640px] flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] overflow-hidden transition-colors">
      {/* Top Studio Header (Shown on Home & Summary; Gameplay uses dedicated Gameplay Header) */}
      {screen !== 'gameplay' && (
        <HeaderBar
          uiLanguage={uiLang}
          theme={settings.theme}
          onChangeUiLanguage={(lang: LanguageCode) => updateSettings({ uiLanguage: lang })}
          onToggleTheme={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          onOpenStats={() => setActiveSheet({ type: 'stats' })}
          onOpenSettings={() => setActiveSheet({ type: 'settings' })}
          onOpenHelp={() => setActiveSheet({ type: 'help' })}
          onOpenMacOS={() => setActiveSheet({ type: 'macos' })}
        />
      )}

      {/* 3 Core Screens */}
      {screen === 'home' && (
        <HomeSetupView
          uiLanguage={uiLang}
          settings={settings}
          setup={setup}
          beats={beats}
          wordPacks={allWordPacks}
          preflight={preflight}
          isPreparing={lifecycle === 'Preparing'}
          previewBeatId={previewBeatId}
          previewPositionSec={previewPosSec}
          previewDurationSec={previewDurSec}
          metroAuditioning={metroAuditioning}
          beatDrawerOpen={beatDrawerOpen}
          searchInputRef={searchInputRef}
          onOpenBeatDrawer={() => setBeatDrawerOpen(true)}
          onCloseBeatDrawer={() => setBeatDrawerOpen(false)}
          onUpdateSetup={updateSetup}
          onUpdateSettings={updateSettings}
          onToggleFavorite={handleToggleFavorite}
          onTogglePreview={handleTogglePreview}
          onOpenBeatDetails={(b) => setActiveSheet({ type: 'beatDetails', beatId: b.meta.id })}
          onOpenBeatTiming={(b) => void handleOpenBeatTiming(b)}
          onOpenImportBeat={() => setActiveSheet({ type: 'importBeat' })}
          onOpenPackManager={() => setActiveSheet({ type: 'wordPackManager' })}
          onToggleMetroAudition={handleToggleMetroAudition}
          onToggleRec={(en) => void handleToggleRec(en)}
          onStartPractice={() => {
            setBeatDrawerOpen(false);
            void startSessionCore();
          }}
        />
      )}

      {screen === 'gameplay' && activeSession && activeWordPlan && (
        <GameplayView
          uiLanguage={uiLang}
          settings={settings}
          session={activeSession}
          wordPlan={activeWordPlan}
          lifecycle={lifecycle}
          recActive={recActiveInSession}
          onUpdateVolume={(v) => updateSettings({ masterVolume: v })}
          onTogglePause={handleTogglePause}
          onRequestRestart={handleRequestRestart}
          onRequestExit={handleRequestExit}
          onEndUnlimited={handleEndUnlimited}
          onOpenSettingsReadOnly={() => setActiveSheet({ type: 'settings' })}
          onEnsureUnlimitedBuffer={handleEnsureUnlimitedBuffer}
          onSessionCompleted={(barsCompleted, playedSeconds) => {
            void finalizeSession({
              status: 'completed',
              barsCompleted,
              playingSeconds: playedSeconds,
              saveVocal: true,
            });
          }}
        />
      )}

      {screen === 'summary' && lastResult && (
        <SummaryView
          uiLanguage={uiLang}
          result={lastResult}
          vocalDraft={activeVocalDraft}
          saveStatus={saveStatus}
          onRetrySave={() => void commitResult()}
          onReplaySamePlan={summarySetup && activeWordPlan &&
            (summarySetup.barGoal !== 'unlimited' || allWordPacks.some((pack) => pack.id === summarySetup.packId))
            ? () => leaveSummary(() => void startSessionCore({
                reusePlan: activeWordPlan, setupOverride: summarySetup,
              })) : undefined}
          onNewWords={summarySetup ? () => leaveSummary(() => void startSessionCore({
            setupOverride: summarySetup,
          })) : undefined}
          onGoHome={() => leaveSummary(() => { setLifecycle('Idle'); setScreen('home'); })}
          onSaveVocalWav={handleSaveVocalWav}
          onDeleteVocal={handleDeleteVocal}
        />
      )}

      {/* ==================== IN-WINDOW SHEETS ==================== */}

      {activeSheet?.type === 'beatDetails' && sheetBeat && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'details.title')}
          onClose={() => setActiveSheet(null)}
        >
          <BeatDetailsSheet
            uiLanguage={uiLang}
            beat={sheetBeat}
            onClose={() => setActiveSheet(null)}
            onOpenTiming={() => void handleOpenBeatTiming(sheetBeat)}
            onDeleteImported={
              sheetBeat.meta.sourceType === 'imported'
                ? () => {
                    setConfirmState({
                      title: t(uiLang, 'confirm.deleteBeatTitle'),
                      body: t(uiLang, 'confirm.deleteBeatBody'),
                      actions: [
                        {
                          label: t(uiLang, 'confirm.cancel'),
                          variant: 'secondary',
                          onClick: () => setConfirmState(null),
                        },
                        {
                          label: t(uiLang, 'confirm.delete'),
                          variant: 'danger',
                          onClick: async () => {
                            try {
                              await localStore.deleteImportedBeat(sheetBeat.meta.id);
                              const next = beats.filter((b) => b.meta.id !== sheetBeat.meta.id);
                              setBeats(next);
                              if (setup.beatId === sheetBeat.meta.id) updateSetup({ beatId: next[0]?.meta.id ?? null });
                              setStorageRevision((r) => r + 1);
                              setConfirmState(null);
                              setActiveSheet(null);
                            } catch { showStorageError(); }
                          },
                        },
                      ],
                    });
                  }
                : undefined
            }
          />
        </ModalSheet>
      )}

      {activeSheet?.type === 'beatTiming' && sheetBeat && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'timing.title')}
          subtitle={t(uiLang, 'timing.subtitle')}
          onClose={() => {
            previewRequest.current++;
            audioEngine.stopPreview();
            setActiveSheet(null);
          }}
        >
          <BeatTimingSheet
            uiLanguage={uiLang}
            beat={sheetBeat}
            audioBuffer={timingAudioBuffer}
            saving={beatTimingPending}
            onSaveTiming={({ bpm, downbeatSeconds, userLoopVerifiedNormal, userLoopVerifiedHalf }) =>
              void persistBeatTiming(sheetBeat, bpm, downbeatSeconds,
                { normal: userLoopVerifiedNormal ?? null, half: userLoopVerifiedHalf ?? null })}
            onRestoreTiming={() => void persistBeatTiming(sheetBeat, null, null)}
            onClose={() => {
              previewRequest.current++;
              audioEngine.stopPreview();
              setActiveSheet(null);
            }}
          />
        </ModalSheet>
      )}

      {activeSheet?.type === 'importBeat' && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'import.title')}
          subtitle={t(uiLang, 'import.subtitle')}
          onClose={() => setActiveSheet(null)}
        >
          <ImportBeatSheet
            uiLanguage={uiLang}
            existingHashes={existingBeatHashMap}
            onDuplicateFound={(dup) => {
              updateSetup({ beatId: dup.meta.id, sourceMode: 'beat' });
              setActiveSheet({ type: 'beatDetails', beatId: dup.meta.id });
              showToast(t(uiLang, 'toast.beatDuplicate'));
            }}
            onImportCommitted={async (input) => {
              const beatId = createId('imp');
              const nowIso = new Date().toISOString();
              const meta: BeatMetadata = {
                id: beatId,
                title: input.title,
                producer: input.producer,
                originalFileHashSHA256: input.sha256,
                sourceType: 'imported',
                originalFileUnmodified: true,
                genre: input.genre,
                moods: [input.mood],
                energy: input.energy,
                sourceBPM: input.sourceBPM,
                bpmConfidence: input.sourceBPM !== null ? 'userConfirmed' : 'unknown',
                timeSignature: [4, 4],
                firstDownbeatSeconds: input.firstDownbeatSeconds,
                durationSeconds: input.durationSeconds,
                sampleRate: input.sampleRate,
                decodedFrameCount: input.decodedFrameCount,
                fileName: input.fileName,
              };
              const uState: BeatUserState = {
                beatId,
                isFavorite: false,
                importedAt: nowIso,
                effectiveBPMOverride: input.sourceBPM,
                bpmConfirmedByUser: input.sourceBPM !== null,
                downbeatOverrideSeconds: input.firstDownbeatSeconds,
                downbeatConfirmedByUser: true,
                customTags: [],
              };

              const saved = await localStore.saveImportedBeat(meta, input.rawBytes, uState);
              const evidence = saved.duplicate ? await localStore.loadLoopEvidenceMap() : null;
              const newItem: BeatItem = {
                meta: saved.meta, userState: saved.state,
                loopEvidence: {
                  normal: evidence?.get(makeLoopKey(saved.meta.id, 'normal')) ?? null,
                  half: evidence?.get(makeLoopKey(saved.meta.id, 'half')) ?? null,
                },
              };
              setBeats((prev) => {
                const updated = prev.map((item) => {
                  if (item.meta.id === saved.meta.id) return newItem;
                  if (item.meta.originalFileHashSHA256 === input.sha256) return { ...item, missingAudio: false };
                  return item;
                });
                return updated.includes(newItem) ? updated : [...updated, newItem];
              });
              setStorageRevision((r) => r + 1);
              if (saved.meta.id === beatId) {
                // A newly imported beat is not present in the previous render's beat list.
                updateSetup({ beatId, sourceMode: 'beat', countingMode: input.sourceBPM != null && input.sourceBPM >= 100
                  ? setup.countingMode : 'normal' });
              } else {
                updateSetup({ beatId: saved.meta.id, sourceMode: 'beat' });
              }
              setActiveSheet(saved.duplicate ? { type: 'beatDetails', beatId: saved.meta.id } : null);
              showToast(t(uiLang, saved.duplicate ? 'toast.beatDuplicate' : 'toast.beatImported'));
            }}
            onClose={() => setActiveSheet(null)}
          />
        </ModalSheet>
      )}

      {activeSheet?.type === 'wordPackManager' && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'packs.title')}
          maxWidthClass="max-w-4xl"
          onClose={() => setActiveSheet(null)}
        >
          <WordPackManagerSheet
            uiLanguage={uiLang}
            wordPacks={allWordPacks}
            initialPackId={setup.packId}
            onSaveUserPack={async (pack, previousVersion) => {
              if (writingPack.current) return false;
              writingPack.current = true;
              try {
                await localStore.saveUserWordPack(pack, previousVersion);
                setUserPacks((prev) => previousVersion === undefined
                  ? [...prev, pack] : prev.map((item) => item.id === pack.id ? pack : item));
                setStorageRevision((r) => r + 1);
                return true;
              } catch (error) {
                if (error instanceof Error && error.message === 'PACK_CHANGED') showToast(t(uiLang, 'err.PACK_CHANGED'));
                else showStorageError();
                return false;
              } finally {
                writingPack.current = false;
              }
            }}
            onDeleteUserPack={(packId) => {
              const target = userPacks.find((p) => p.id === packId);
              if (!target) return;
              setConfirmState({
                title:
                  uiLang === 'vi'
                    ? `Xóa bộ từ "${target.title}"?`
                    : `Delete word pack "${target.title}"?`,
                body:
                  uiLang === 'vi'
                    ? 'Bộ từ cá nhân này sẽ bị xóa khỏi lưu trữ cục bộ. Lịch sử thống kê và các phiên đã lưu không bị ảnh hưởng.'
                    : 'This custom word pack will be removed from local storage. Past statistics and saved sessions are unaffected.',
                actions: [
                  {
                    label: t(uiLang, 'confirm.cancel'),
                    variant: 'secondary',
                    onClick: () => setConfirmState(null),
                  },
                  {
                    label: t(uiLang, 'confirm.delete'),
                    variant: 'danger',
                    onClick: async () => {
                      if (writingPack.current) return;
                      writingPack.current = true;
                      try {
                        await localStore.deleteUserWordPack(packId, target.version);
                      } catch (error) {
                        if (error instanceof Error && error.message === 'PACK_CHANGED') showToast(t(uiLang, 'err.PACK_CHANGED'));
                        else showStorageError();
                        return;
                      } finally {
                        writingPack.current = false;
                      }
                      setUserPacks((prev) => prev.filter((p) => p.id !== packId));
                      setStorageRevision((r) => r + 1);
                      if (setup.packId === packId) {
                        const fallback =
                          BUNDLED_WORD_PACKS.find(
                            (p) =>
                              p.language === setup.practiceLanguage &&
                              (p.rhymeDepth ?? 'single') === setup.rhymeDepth
                          ) ??
                          BUNDLED_WORD_PACKS.find((p) => p.language === setup.practiceLanguage) ??
                          BUNDLED_WORD_PACKS[0];
                        updateSetup({
                          packId: fallback.id,
                          rhymeDepth: fallback.rhymeDepth ?? setup.rhymeDepth,
                        });
                      }
                      setConfirmState(null);
                    },
                  },
                ],
              });
            }}
            onSelectPack={(packId, lang, rhymeDepth) => {
              updateSetup({ practiceLanguage: lang, rhymeDepth, packId });
              setActiveSheet(null);
            }}
            onToast={showToast}
          />
        </ModalSheet>
      )}

      {activeSheet?.type === 'stats' && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'stats.title')}
          maxWidthClass="max-w-3xl"
          onClose={() => setActiveSheet(null)}
        >
          <StatsSheet
            uiLanguage={uiLang}
            history={history}
            onRequestClearStats={() => {
              setConfirmState({
                title: t(uiLang, 'confirm.clearStatsTitle'),
                body: t(uiLang, 'confirm.clearStatsBody'),
                actions: [
                  {
                    label: t(uiLang, 'confirm.cancel'),
                    variant: 'secondary',
                    onClick: () => setConfirmState(null),
                  },
                  {
                    label: t(uiLang, 'confirm.delete'),
                    variant: 'danger',
                    onClick: async () => {
                      try { await localStore.clearSessionHistory(); } catch { showStorageError(); return; }
                      setHistory([]);
                      setStorageRevision((r) => r + 1);
                      setConfirmState(null);
                      showToast(t(uiLang, 'toast.statsCleared'));
                    },
                  },
                ],
              });
            }}
          />
        </ModalSheet>
      )}

      {activeSheet?.type === 'settings' && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'settings.title')}
          maxWidthClass="max-w-2xl"
          onClose={() => {
            audioEngine.stopCalibrationTest();
            setActiveSheet(null);
          }}
        >
          <SettingsSheet
            uiLanguage={uiLang}
            settings={settings}
            beats={beats}
            isPlayingSession={screen === 'gameplay'}
            storageRevision={storageRevision}
            onUpdateSettings={updateSettings}
            onResetSettings={() => {
              const def = getDefaultSettings();
              setSettings(def);
              saveSettings(def);
              const defaultBeatValid = beats.some((b) => b.meta.id === def.lastBeatId);
              const defaultPackId =
                def.lastWordPackByLang[def.defaultPracticeLanguage] ?? 'vi-basic-life';
              setSetup({
                sourceMode: def.lastSourceMode,
                beatId: defaultBeatValid ? def.lastBeatId : beats[0]?.meta.id ?? null,
                metronomeBPM: def.lastMetronomeBPM,
                practiceLanguage: def.defaultPracticeLanguage,
                rhymeDepth: def.defaultRhymeDepth,
                packId: defaultPackId,
                scheme: def.defaultScheme,
                fillMode: def.defaultFillMode,
                barGoal: def.defaultBars,
                countingMode: def.defaultCountingMode,
                recEnabled: false,
                countInBeats: 4,
              });
              setMicPermissionDenied(false);
              showToast(t(def.uiLanguage, 'toast.settingsReset'));
            }}
            onClearStats={() => {
              setConfirmState({
                title: t(uiLang, 'confirm.clearStatsTitle'),
                body: t(uiLang, 'confirm.clearStatsBody'),
                actions: [
                  {
                    label: t(uiLang, 'confirm.cancel'),
                    variant: 'secondary',
                    onClick: () => setConfirmState(null),
                  },
                  {
                    label: t(uiLang, 'confirm.delete'),
                    variant: 'danger',
                    onClick: async () => {
                      try { await localStore.clearSessionHistory(); } catch { showStorageError(); return; }
                      setHistory([]);
                      setStorageRevision((r) => r + 1);
                      setConfirmState(null);
                      showToast(t(uiLang, 'toast.statsCleared'));
                    },
                  },
                ],
              });
            }}
            onDeleteVocalDrafts={async () => {
              if (clearingVocalDrafts.current) return;
              clearingVocalDrafts.current = true;
              try {
                const counts = await localStore.clearAllVocalDrafts();
                if (activeVocalDraft && !await localStore.getVocalDraft(activeVocalDraft.id)) setActiveVocalDraft(null);
                setHistory(await localStore.loadSessionResults());
                setStorageRevision((r) => r + 1);
                showToast(t(uiLang, counts.busy || counts.failed ? 'toast.draftsDeletePartial' : 'toast.draftsDeleted', counts));
              } catch {
                showStorageError();
              } finally {
                clearingVocalDrafts.current = false;
              }
            }}
          />
        </ModalSheet>
      )}

      {activeSheet?.type === 'help' && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'help.title')}
          maxWidthClass="max-w-3xl"
          onClose={() => setActiveSheet(null)}
        >
          <HelpSheet uiLanguage={uiLang} />
        </ModalSheet>
      )}

      {activeSheet?.type === 'macos' && (
        <ModalSheet
          uiLanguage={uiLang}
          title={t(uiLang, 'macos.title')}
          maxWidthClass="max-w-2xl"
          onClose={() => setActiveSheet(null)}
        >
          <MacOSExportSheet
            uiLanguage={uiLang}
            onDownloaded={() => showToast(t(uiLang, 'toast.macosZipReady'))}
          />
        </ModalSheet>
      )}

      {/* Confirm Dialog (Topmost z-index) */}
      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          body={confirmState.body}
          busy={discardingVocal}
          onCancel={() => {
            if (preparing.current) return;
            const cancel = confirmState.actions.find((action) => action.variant === 'secondary');
            if (cancel) cancel.onClick();
            else setConfirmState(null);
          }}
          actions={confirmState.actions}
        />
      )}

      {/* Non-intrusive Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-xl bg-[var(--bg-modal)] border border-[var(--brand-gold)]/55 text-xs font-medium text-[var(--text-primary)] shadow-xl max-w-md text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}


function makeSessionResult(
  snapshot: SessionSnapshot,
  plan: WordPlanSnapshot | null,
  timing: Pick<SessionResult, 'status' | 'barsCompleted' | 'playingSeconds'>,
  draft: VocalDraft | null
): SessionResult {
  const setup = snapshot.setup;
  return {
    ...timing, sessionId: snapshot.id, startAt: snapshot.createdAt, endAt: new Date().toISOString(),
    barGoal: setup.barGoal, sourceMode: setup.sourceMode,
    beatId: setup.sourceMode === 'beat' ? setup.beatId : null,
    beatTitle: snapshot.beatTitle, producer: snapshot.beatProducer,
    practiceLanguage: setup.practiceLanguage, packId: setup.packId, packTitle: plan?.packTitle ?? '—',
    scheme: setup.scheme, fillMode: setup.fillMode,
    sourceBPM: snapshot.resolvedEffectiveSourceBPM, practiceBPM: snapshot.practiceBPM,
    countingMode: snapshot.clockCountingMode, wordPlanSnapshotId: snapshot.immutableWordPlanId,
    vocalDraftId: draft?.id ?? null,
  };
}
