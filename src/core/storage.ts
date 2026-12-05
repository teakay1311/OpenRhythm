import {
  AppSettings,
  BeatMetadata,
  BeatUserState,
  CountingMode,
  LoopEvidence,
  SessionResult,
  VocalDraft,
  WordPack,
  WordPlanSnapshot,
} from '../types/reovan';

const SETTINGS_KEY = 'reovan_settings_v4';
const DB_NAME = 'ReoVanLocalDB_v4';
const DB_VERSION = 2;

export interface VocalChunk {
  draftId: string;
  sequence: number;
  pcm: Blob;
  samples: number;
  peak: number;
}

type VocalDraftDeletion = 'deleted' | 'missing' | 'saved' | 'busy';

export async function lockVocalDraft(id: string): Promise<(() => void) | null> {
  if (!navigator.locks) throw new Error('STORAGE_UNAVAILABLE');
  return new Promise((resolve, reject) => {
    void navigator.locks.request(`reovan-vocal-${id}`, { ifAvailable: true }, (lock) => {
      if (!lock) {
        resolve(null);
        return;
      }
      return new Promise<void>((release) => resolve(release));
    }).catch(reject);
  });
}

export function getDefaultSettings(): AppSettings {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return {
    schemaVersion: 4,
    theme: 'light',
    uiLanguage: 'vi',
    defaultPracticeLanguage: 'vi',
    defaultRhymeDepth: 'single',
    lastWordPackByLang: {
      vi: 'vi-basic-life',
      en: 'en-core-flow',
    },
    lastBeatId: 'cc0-saigon-midnight',
    lastSourceMode: 'beat',
    lastMetronomeBPM: 90,
    masterVolume: 0.7,
    clickVolume: 0.75,
    clickEnabled: true,
    reduceMotion: Boolean(prefersReducedMotion),
    visualCorrectionMs: 0,
    defaultScheme: 'AABB',
    defaultFillMode: 'ALL',
    defaultBars: 16,
    defaultCountingMode: 'normal',
    onboardingDone: false,
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const defaults = getDefaultSettings();
    return {
      ...defaults,
      ...parsed,
      schemaVersion: 4,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      defaultRhymeDepth:
        parsed.defaultRhymeDepth === 'double' || parsed.defaultRhymeDepth === 'triple'
          ? parsed.defaultRhymeDepth
          : 'single',
      lastWordPackByLang: {
        ...defaults.lastWordPackByLang,
        ...(parsed.lastWordPackByLang ?? {}),
      },
    };
  } catch {
    return getDefaultSettings();
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage quota fallback silently ignored
  }
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('vocalChunks')) {
        db.createObjectStore('vocalChunks', { keyPath: ['draftId', 'sequence'] });
      }
      if (!db.objectStoreNames.contains('importedBeatsMeta')) {
        db.createObjectStore('importedBeatsMeta', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('beatsRawBytes')) {
        db.createObjectStore('beatsRawBytes', { keyPath: 'sha256' });
      }
      if (!db.objectStoreNames.contains('beatUserStates')) {
        db.createObjectStore('beatUserStates', { keyPath: 'beatId' });
      }
      if (!db.objectStoreNames.contains('loopEvidence')) {
        db.createObjectStore('loopEvidence', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('userWordPacks')) {
        db.createObjectStore('userWordPacks', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sessionResults')) {
        db.createObjectStore('sessionResults', { keyPath: 'sessionId' });
      }
      if (!db.objectStoreNames.contains('wordPlanSnapshots')) {
        db.createObjectStore('wordPlanSnapshots', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('vocalDrafts')) {
        db.createObjectStore('vocalDrafts', { keyPath: 'id' });
      }
    };
    let blocked = false;
    req.onblocked = () => {
      blocked = true;
      reject(new Error('STORAGE_BLOCKED'));
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      if (blocked) db.close();
      else resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function transact<T>(
  stores: string | string[],
  mode: IDBTransactionMode,
  operation: (tx: IDBTransaction) => T | Promise<T>
): Promise<T> {
  const db = await openDB();
  try {
    const tx = db.transaction(stores, mode);
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('STORAGE_ABORTED'));
    });
    try {
      const work = operation(tx);
      const [result] = await Promise.all([work, done]);
      return result;
    } catch (error) {
      try { tx.abort(); } catch { /* The transaction already ended. */ }
      await done.catch(() => {});
      throw error;
    }
  } finally {
    db.close();
  }
}

const idbGetAll = <T>(name: string) =>
  transact(name, 'readonly', (tx) => request<T[]>(tx.objectStore(name).getAll()));

const idbGet = <T>(name: string, key: IDBValidKey) =>
  transact(name, 'readonly', (tx) => request<T | undefined>(tx.objectStore(name).get(key)));

const idbPut = <T>(name: string, value: T) =>
  transact(name, 'readwrite', (tx) => request(tx.objectStore(name).put(value)));

function vocalChunkRange(id: string): IDBKeyRange {
  return IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
}

export const localStore = {
  async loadImportedBeatsMeta(): Promise<BeatMetadata[]> {
    return idbGetAll<BeatMetadata>('importedBeatsMeta');
  },

  async findImportedBeat(hash: string): Promise<BeatMetadata | undefined> {
    return transact(['importedBeatsMeta', 'beatsRawBytes'], 'readonly', async (tx) => {
      const available = await request(tx.objectStore('beatsRawBytes').getKey(hash));
      if (!available) return undefined;
      const candidates = await request<BeatMetadata[]>(tx.objectStore('importedBeatsMeta').getAll());
      return candidates.find((item) => item.originalFileHashSHA256 === hash);
    });
  },

  async saveImportedBeat(
    meta: BeatMetadata, rawBytes: ArrayBuffer, state: BeatUserState
  ): Promise<{ meta: BeatMetadata; state: BeatUserState; duplicate: boolean }> {
    return transact(
      ['beatsRawBytes', 'importedBeatsMeta', 'beatUserStates'], 'readwrite', async (tx) => {
        const hash = meta.originalFileHashSHA256;
        const records = tx.objectStore('importedBeatsMeta');
        const bytes = tx.objectStore('beatsRawBytes');
        const states = tx.objectStore('beatUserStates');
        const matches = (await request<BeatMetadata[]>(records.getAll()))
          .filter((item) => item.originalFileHashSHA256 === hash);
        const existing = matches[0];
        if (existing) {
          const previous = await request<BeatUserState | undefined>(states.get(existing.id));
          if (!(await request(bytes.getKey(hash)))) bytes.put({ sha256: hash, bytes: rawBytes });
          return { meta: existing, state: previous ?? {
            beatId: existing.id, isFavorite: false, customTags: [],
            bpmConfirmedByUser: existing.sourceBPM != null,
            downbeatConfirmedByUser: existing.firstDownbeatSeconds != null,
          }, duplicate: true };
        }
        bytes.put({ sha256: hash, bytes: rawBytes });
        records.add(meta);
        states.put(state);
        return { meta, state, duplicate: false };
      }
    );
  },

  async getBeatRawBytes(sha256: string): Promise<ArrayBuffer | null> {
    const rec = await idbGet<{ sha256: string; bytes: ArrayBuffer }>('beatsRawBytes', sha256);
    return rec?.bytes ?? null;
  },

  async deleteImportedBeat(beatId: string): Promise<void> {
    await transact(
      ['beatsRawBytes', 'importedBeatsMeta', 'beatUserStates', 'loopEvidence'], 'readwrite', async (tx) => {
        const records = tx.objectStore('importedBeatsMeta');
        const existing = await request<BeatMetadata | undefined>(records.get(beatId));
        if (!existing) return;
        const remaining = await request<BeatMetadata[]>(records.getAll());
        records.delete(beatId);
        tx.objectStore('beatUserStates').delete(beatId);
        tx.objectStore('loopEvidence').delete(makeLoopKey(beatId, 'normal'));
        tx.objectStore('loopEvidence').delete(makeLoopKey(beatId, 'half'));
        const hash = existing.originalFileHashSHA256;
        if (!remaining.some((item) => item.id !== beatId && item.originalFileHashSHA256 === hash)) {
          tx.objectStore('beatsRawBytes').delete(hash);
        }
      }
    );
  },

  async loadBeatUserStates(): Promise<Map<string, BeatUserState>> {
    const list = await idbGetAll<BeatUserState>('beatUserStates');
    return new Map(list.map((s) => [s.beatId, s]));
  },

  async toggleBeatFavorite(beat: BeatMetadata, fallback: BeatUserState): Promise<{
    userState: BeatUserState;
    loopEvidence?: Record<CountingMode, LoopEvidence | null>;
  } | null> {
    return transact(['importedBeatsMeta', 'beatUserStates', 'loopEvidence'], 'readwrite', async (tx) => {
      const imported = beat.sourceType === 'imported';
      if (imported && !await request(tx.objectStore('importedBeatsMeta').getKey(beat.id))) {
        return null;
      }
      const states = tx.objectStore('beatUserStates');
      const current = (await request<BeatUserState | undefined>(states.get(beat.id))) ?? fallback;
      const userState = { ...current, isFavorite: !current.isFavorite };
      states.put(userState);
      if (!imported) return { userState };

      const loops = tx.objectStore('loopEvidence');
      const readEvidence = (mode: CountingMode) =>
        request<{ evidence: LoopEvidence } | undefined>(loops.get(makeLoopKey(beat.id, mode)));
      const [normal, half] = await Promise.all([readEvidence('normal'), readEvidence('half')]);
      return { userState, loopEvidence: { normal: normal?.evidence ?? null, half: half?.evidence ?? null } };
    });
  },

  async loadLoopEvidenceMap(): Promise<Map<string, LoopEvidence>> {
    const list = await idbGetAll<{ key: string; evidence: LoopEvidence }>('loopEvidence');
    return new Map(list.map((row) => [row.key, row.evidence]));
  },

  async saveBeatTiming(
    beat: BeatMetadata,
    fallback: BeatUserState,
    timing: Pick<BeatUserState, 'effectiveBPMOverride' | 'bpmConfirmedByUser' |
      'downbeatOverrideSeconds' | 'downbeatConfirmedByUser'>,
    evidence: Record<CountingMode, LoopEvidence | null>
  ): Promise<BeatUserState | null> {
    return transact(['importedBeatsMeta', 'beatUserStates', 'loopEvidence'], 'readwrite', async (tx) => {
      if (beat.sourceType === 'imported' && !await request(tx.objectStore('importedBeatsMeta').getKey(beat.id))) {
        return null;
      }
      const states = tx.objectStore('beatUserStates');
      const current = await request<BeatUserState | undefined>(states.get(beat.id));
      const state = { ...(current ?? fallback), ...timing };
      states.put(state);
      if (beat.sourceType === 'imported') {
        const loops = tx.objectStore('loopEvidence');
        for (const mode of ['normal', 'half'] as const) {
          const key = makeLoopKey(beat.id, mode);
          if (evidence[mode]) loops.put({ key, evidence: evidence[mode] });
          else loops.delete(key);
        }
      }
      return state;
    });
  },

  async loadUserWordPacks(): Promise<WordPack[]> {
    return idbGetAll<WordPack>('userWordPacks');
  },

  async saveUserWordPack(pack: WordPack, previousVersion?: number): Promise<void> {
    await transact('userWordPacks', 'readwrite', async (tx) => {
      const packs = tx.objectStore('userWordPacks');
      if (previousVersion === undefined) {
        await request(packs.add(pack));
        return;
      }
      const current = await request<WordPack | undefined>(packs.get(pack.id));
      if (current?.version !== previousVersion) throw new Error('PACK_CHANGED');
      packs.put(pack);
    });
  },

  async deleteUserWordPack(packId: string, version: number): Promise<void> {
    await transact('userWordPacks', 'readwrite', async (tx) => {
      const packs = tx.objectStore('userWordPacks');
      const current = await request<WordPack | undefined>(packs.get(packId));
      if (current?.version !== version) throw new Error('PACK_CHANGED');
      packs.delete(packId);
    });
  },

  async saveWordPlanSnapshot(snapshot: WordPlanSnapshot): Promise<void> {
    await idbPut('wordPlanSnapshots', snapshot);
  },

  async getWordPlanSnapshot(id: string): Promise<WordPlanSnapshot | null> {
    const found = await idbGet<WordPlanSnapshot>('wordPlanSnapshots', id);
    return found ?? null;
  },

  async loadSessionResults(): Promise<SessionResult[]> {
    const list = await idbGetAll<SessionResult>('sessionResults');
    return list.sort((a, b) => b.startAt.localeCompare(a.startAt));
  },

  async saveSessionResult(
    result: SessionResult, plan: WordPlanSnapshot | null, draft: VocalDraft | null
  ): Promise<void> {
    await transact(
      ['sessionResults', 'wordPlanSnapshots', 'vocalDrafts', 'vocalChunks'], 'readwrite', (tx) => {
        if (plan) tx.objectStore('wordPlanSnapshots').put(plan);
        if (draft) {
          tx.objectStore('vocalDrafts').put(draft);
          if (draft.wavBlob) tx.objectStore('vocalChunks').delete(vocalChunkRange(draft.id));
        }
        tx.objectStore('sessionResults').put(result);
      }
    );
  },

  async clearSessionHistory(): Promise<void> {
    await transact(['sessionResults', 'wordPlanSnapshots', 'vocalDrafts'], 'readwrite', async (tx) => {
      const drafts = await request<VocalDraft[]>(tx.objectStore('vocalDrafts').getAll());
      const plans = tx.objectStore('wordPlanSnapshots');
      const sessions = tx.objectStore('sessionResults');
      const results = await request<SessionResult[]>(sessions.getAll());
      const retained = new Set(drafts.filter((draft) => draft.status !== 'saved')
        .map((draft) => draft.sessionSnapshot?.immutableWordPlanId));
      for (const result of results) {
        if (!retained.has(result.wordPlanSnapshotId)) plans.delete(result.wordPlanSnapshotId);
      }
      sessions.clear();
    });
  },

  async loadVocalDrafts(): Promise<VocalDraft[]> {
    return idbGetAll<VocalDraft>('vocalDrafts');
  },

  async getVocalDraft(id: string) {
    return idbGet<VocalDraft>('vocalDrafts', id);
  },

  async markVocalDraftExported(
    draft: VocalDraft, assemble: (draft: VocalDraft, chunks: VocalChunk[]) => VocalDraft | null
  ): Promise<VocalDraft | null> {
    const release = await lockVocalDraft(draft.id);
    if (!release) throw new Error('DRAFT_BUSY');
    try {
      return await transact(['vocalDrafts', 'vocalChunks', 'sessionResults'], 'readwrite', async (tx) => {
        const drafts = tx.objectStore('vocalDrafts');
        const current = await request<VocalDraft | undefined>(drafts.get(draft.id));
        if (!current) return null;
        const sessions = tx.objectStore('sessionResults');
        const result = await request<SessionResult | undefined>(sessions.get(current.sessionId));
        if (current.sessionId !== draft.sessionId || (result?.vocalDraftId && result.vocalDraftId !== current.id)) {
          throw new Error('DRAFT_CHANGED');
        }
        const chunks = tx.objectStore('vocalChunks');
        const range = vocalChunkRange(current.id);
        const vocal = current.wavBlob ? current : assemble(current, await request<VocalChunk[]>(chunks.getAll(range)));
        if (!vocal?.wavBlob) throw new Error('DRAFT_EMPTY');
        const saved: VocalDraft = { ...vocal, status: 'saved',
          barsCompleted: result?.barsCompleted ?? draft.barsCompleted };
        drafts.put(saved);
        chunks.delete(range);
        return saved;
      });
    } finally {
      release();
    }
  },

  async saveVocalChunk(draft: VocalDraft, chunk: VocalChunk, plan: WordPlanSnapshot): Promise<void> {
    await transact(['vocalDrafts', 'vocalChunks', 'wordPlanSnapshots'], 'readwrite', (tx) => {
      tx.objectStore('vocalDrafts').put(draft);
      tx.objectStore('vocalChunks').put(chunk);
      tx.objectStore('wordPlanSnapshots').put(plan);
    });
  },

  async getVocalChunks(id: string): Promise<VocalChunk[]> {
    return transact('vocalChunks', 'readonly', (tx) =>
      request<VocalChunk[]>(tx.objectStore('vocalChunks').getAll(vocalChunkRange(id))));
  },

  async deleteVocalDraft(id: string): Promise<boolean> {
    return await removeVocalDraft(id, false) !== 'busy';
  },

  // Used by the recorder while it still owns the draft lock.
  async deleteLockedVocalDraft(id: string): Promise<void> {
    await deleteVocalDraftRecords(id, false);
  },

  async clearAllVocalDrafts(): Promise<{ deleted: number; busy: number; failed: number }> {
    const drafts = await idbGetAll<VocalDraft>('vocalDrafts');
    const counts = { deleted: 0, busy: 0, failed: 0 };
    for (const draft of drafts) {
      if (draft.status === 'saved') continue;
      try {
        const result = await removeVocalDraft(draft.id, true);
        if (result === 'deleted' || result === 'busy') counts[result]++;
      } catch {
        counts.failed++;
      }
    }
    return counts;
  },

  async getStorageStats(): Promise<{
    importedBeatsBytes: number;
    importedBeatsCount: number;
    userPacksCount: number;
    vocalDraftsBytes: number;
    vocalDraftsCount: number;
    sessionsCount: number;
  }> {
    const [rawBeats, packs, drafts, sessions] = await Promise.all([
      idbGetAll<{ sha256: string; bytes: ArrayBuffer }>('beatsRawBytes'),
      idbGetAll<WordPack>('userWordPacks'),
      idbGetAll<VocalDraft>('vocalDrafts'),
      idbGetAll<SessionResult>('sessionResults'),
    ]);
    return {
      importedBeatsBytes: rawBeats.reduce((sum, b) => sum + (b.bytes?.byteLength ?? 0), 0),
      importedBeatsCount: rawBeats.length,
      userPacksCount: packs.length,
      vocalDraftsBytes: drafts.reduce((sum, d) => sum + (d.wavBlob?.size ?? Math.round(d.durationSeconds * d.sampleRate) * 2), 0),
      vocalDraftsCount: drafts.length,
      sessionsCount: sessions.length,
    };
  },
};

export function makeLoopKey(beatId: string, mode: CountingMode): string {
  return `${beatId}:${mode}`;
}


async function removeVocalDraft(id: string, onlyUnsaved: boolean): Promise<VocalDraftDeletion> {
  const release = await lockVocalDraft(id);
  if (!release) return 'busy';
  try {
    return await deleteVocalDraftRecords(id, onlyUnsaved);
  } finally {
    release();
  }
}

async function deleteVocalDraftRecords(id: string, onlyUnsaved: boolean): Promise<VocalDraftDeletion> {
  return transact(['vocalDrafts', 'vocalChunks', 'sessionResults'], 'readwrite', async (tx) => {
    const drafts = tx.objectStore('vocalDrafts');
    const draft = await request<VocalDraft | undefined>(drafts.get(id));
    if (onlyUnsaved && draft?.status === 'saved') return 'saved';
    const sessions = tx.objectStore('sessionResults');
    for (const result of await request<SessionResult[]>(sessions.getAll())) {
      if (result.vocalDraftId === id) sessions.put({ ...result, vocalDraftId: null });
    }
    drafts.delete(id);
    tx.objectStore('vocalChunks').delete(vocalChunkRange(id));
    return draft ? 'deleted' : 'missing';
  });
}
