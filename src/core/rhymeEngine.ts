import {
  FillMode,
  LanguageCode,
  PlannedBar,
  RhymeDepth,
  RhymeFamily,
  RhymeGroupLabel,
  RhymeScheme,
  WordEntry,
  WordPack,
  WordPlanSnapshot,
} from '../types/reovan';
import { t } from '../i18n/translations';
import { createId, normalizeCanonicalText, SeededRNG, sha256SyncHex } from './prng';

export const RHYME_GENERATOR_VERSION = 1;

/**
 * Exact Fill Mode truth table from Spec §5.5 (1-indexed positions mapped to 0..3):
 * AABB: ALL=[T,T,T,T], FIRST=[T,F,T,F], LAST=[F,T,F,T], NONE=[F,F,F,F]
 * ABAB: ALL=[T,T,T,T], FIRST=[T,T,F,F], LAST=[F,F,T,T], NONE=[F,F,F,F]
 * AAAA: ALL=[T,T,T,T], FIRST=[T,F,F,F], LAST=[F,F,F,T], NONE=[F,F,F,F]
 * FREE: ALL=[T,T,T,T], NONE=[F,F,F,F]; FIRST/LAST disabled
 */
export function getFillMask(
  scheme: RhymeScheme,
  fillMode: FillMode
): [boolean, boolean, boolean, boolean] {
  if (fillMode === 'NONE') return [false, false, false, false];
  if (fillMode === 'ALL') return [true, true, true, true];
  if (scheme === 'FREE') {
    throw new Error('FILL_UNSUPPORTED');
  }
  if (scheme === 'AABB') {
    return fillMode === 'FIRST' ? [true, false, true, false] : [false, true, false, true];
  }
  if (scheme === 'ABAB') {
    return fillMode === 'FIRST' ? [true, true, false, false] : [false, false, true, true];
  }
  // AAAA
  return fillMode === 'FIRST' ? [true, false, false, false] : [false, false, false, true];
}

export function getSchemeGroupLabels(
  scheme: RhymeScheme
): [RhymeGroupLabel, RhymeGroupLabel, RhymeGroupLabel, RhymeGroupLabel] {
  switch (scheme) {
    case 'AABB':
      return ['A', 'A', 'B', 'B'];
    case 'ABAB':
      return ['A', 'B', 'A', 'B'];
    case 'AAAA':
      return ['A', 'A', 'A', 'A'];
    case 'FREE':
      return ['–', '–', '–', '–'];
  }
}

function getEligibleFamilies(pack: WordPack): RhymeFamily[] {
  return pack.families
    .map((fam) => {
      // Bundled packs only allow approved entries (basic uses perfect); user packs allow userDefined
      const validEntries = fam.entries.filter((e) => {
        if (pack.source === 'bundled') {
          return e.approvalStatus === 'approved';
        }
        return e.approvalStatus !== 'rejected';
      });
      return { ...fam, entries: validEntries };
    })
    .filter((fam) => {
      if (pack.source === 'bundled' && pack.level === 'basic') {
        return fam.quality === 'perfect' && fam.entries.length > 0;
      }
      return fam.entries.length > 0;
    });
}

export function validatePackForScheme(
  pack: WordPack,
  scheme: RhymeScheme,
  fillMode: FillMode
): { ok: boolean; errorCode?: 'WORD_POOL_INSUFFICIENT' | 'FILL_UNSUPPORTED' } {
  if (scheme === 'FREE' && (fillMode === 'FIRST' || fillMode === 'LAST')) {
    return { ok: false, errorCode: 'FILL_UNSUPPORTED' };
  }
  if (fillMode === 'NONE') {
    return { ok: true };
  }

  const families = getEligibleFamilies(pack);

  if (scheme === 'AABB' || scheme === 'ABAB') {
    const eligible = families.filter((f) => f.entries.length >= 2);
    if (eligible.length < 2) {
      return { ok: false, errorCode: 'WORD_POOL_INSUFFICIENT' };
    }
    return { ok: true };
  }

  if (scheme === 'AAAA') {
    const eligible = families.filter((f) => f.entries.length >= 4);
    if (eligible.length < 1) {
      return { ok: false, errorCode: 'WORD_POOL_INSUFFICIENT' };
    }
    return { ok: true };
  }

  // FREE: need at least 4 distinct entries across all families
  const allEntries = families.flatMap((f) => f.entries);
  if (allEntries.length < 4) {
    return { ok: false, errorCode: 'WORD_POOL_INSUFFICIENT' };
  }
  return { ok: true };
}

function pickWeightedWithoutReplacement<T extends { id: string }>(
  pool: T[],
  count: number,
  recentIds: string[],
  rng: SeededRNG
): T[] {
  if (pool.length < count) {
    throw new Error('WORD_POOL_INSUFFICIENT');
  }
  const chosen: T[] = [];
  const chosenSet = new Set<string>();
  const recentSet = new Set(recentIds);

  for (let i = 0; i < count; i++) {
    const fresh = pool.filter((item) => !chosenSet.has(item.id) && !recentSet.has(item.id));
    const fallback = pool.filter((item) => !chosenSet.has(item.id));
    const candidates = fresh.length > 0 ? fresh : fallback;
    if (candidates.length === 0) {
      throw new Error('WORD_POOL_INSUFFICIENT');
    }
    const idx = rng.nextInt(candidates.length);
    const pick = candidates[idx];
    chosen.push(pick);
    chosenSet.add(pick.id);
  }
  return chosen;
}

function generateSingleBlock(
  blockIndex: number,
  scheme: RhymeScheme,
  fillMode: FillMode,
  pack: WordPack,
  rng: SeededRNG,
  recentFamilyIds: string[],
  recentEntryIds: string[]
): { bars: PlannedBar[]; usedFamilyIds: string[]; usedEntryIds: string[] } {
  const mask = getFillMask(scheme, fillMode);
  const labels = getSchemeGroupLabels(scheme);
  const baseBarNum = blockIndex * 4 + 1;

  if (fillMode === 'NONE') {
    const bars: PlannedBar[] = ([0, 1, 2, 3] as const).map((pos) => ({
      barNumber: baseBarNum + pos,
      blockIndex,
      posInBlock: pos,
      groupLabel: labels[pos],
      familyId: null,
      entry: null,
      wordVisible: false,
    }));
    return { bars, usedFamilyIds: [], usedEntryIds: [] };
  }

  const families = getEligibleFamilies(pack);

  if (scheme === 'FREE') {
    const allEntries = families.flatMap((f) => f.entries);
    const picked = pickWeightedWithoutReplacement(allEntries, 4, recentEntryIds, rng);
    const bars: PlannedBar[] = ([0, 1, 2, 3] as const).map((pos) => ({
      barNumber: baseBarNum + pos,
      blockIndex,
      posInBlock: pos,
      groupLabel: '–',
      familyId: null,
      entry: picked[pos],
      wordVisible: mask[pos],
    }));
    return {
      bars,
      usedFamilyIds: [],
      usedEntryIds: picked.map((e) => e.id),
    };
  }

  if (scheme === 'AAAA') {
    const eligible = families.filter((f) => f.entries.length >= 4);
    const [famA] = pickWeightedWithoutReplacement(eligible, 1, recentFamilyIds, rng);
    const entriesA = pickWeightedWithoutReplacement(famA.entries, 4, recentEntryIds, rng);
    const bars: PlannedBar[] = ([0, 1, 2, 3] as const).map((pos) => ({
      barNumber: baseBarNum + pos,
      blockIndex,
      posInBlock: pos,
      groupLabel: 'A',
      familyId: famA.id,
      entry: entriesA[pos],
      wordVisible: mask[pos],
    }));
    return {
      bars,
      usedFamilyIds: [famA.id],
      usedEntryIds: entriesA.map((e) => e.id),
    };
  }

  // AABB or ABAB: 2 distinct families, >= 2 entries each
  const eligible = families.filter((f) => f.entries.length >= 2);
  const [famA, famB] = pickWeightedWithoutReplacement(eligible, 2, recentFamilyIds, rng);
  const entriesA = pickWeightedWithoutReplacement(famA.entries, 2, recentEntryIds, rng);
  const entriesB = pickWeightedWithoutReplacement(famB.entries, 2, recentEntryIds, rng);

  const slotData: Array<{ familyId: string; entry: WordEntry }> =
    scheme === 'AABB'
      ? [
          { familyId: famA.id, entry: entriesA[0] },
          { familyId: famA.id, entry: entriesA[1] },
          { familyId: famB.id, entry: entriesB[0] },
          { familyId: famB.id, entry: entriesB[1] },
        ]
      : [
          { familyId: famA.id, entry: entriesA[0] },
          { familyId: famB.id, entry: entriesB[0] },
          { familyId: famA.id, entry: entriesA[1] },
          { familyId: famB.id, entry: entriesB[1] },
        ];

  const bars: PlannedBar[] = ([0, 1, 2, 3] as const).map((pos) => ({
    barNumber: baseBarNum + pos,
    blockIndex,
    posInBlock: pos,
    groupLabel: labels[pos],
    familyId: slotData[pos].familyId,
    entry: slotData[pos].entry,
    wordVisible: mask[pos],
  }));

  return {
    bars,
    usedFamilyIds: [famA.id, famB.id],
    usedEntryIds: slotData.map((s) => s.entry.id),
  };
}

export function createWordPlanSnapshot(params: {
  sessionId: string;
  pack: WordPack;
  scheme: RhymeScheme;
  fillMode: FillMode;
  totalBars: number; // finite N (multiple of 4) or 32 (8 initial blocks for Unlimited)
  seed: number;
}): WordPlanSnapshot {
  const check = validatePackForScheme(params.pack, params.scheme, params.fillMode);
  if (!check.ok) {
    throw new Error(check.errorCode ?? 'WORD_POOL_INSUFFICIENT');
  }

  const numBlocks = Math.max(1, Math.ceil(params.totalBars / 4));
  const rng = new SeededRNG(params.seed);
  const generatedBars: PlannedBar[] = [];
  let recentFamilyIds: string[] = [];
  let recentEntryIds: string[] = [];

  for (let b = 0; b < numBlocks; b++) {
    const result = generateSingleBlock(
      b,
      params.scheme,
      params.fillMode,
      params.pack,
      rng,
      recentFamilyIds,
      recentEntryIds
    );
    generatedBars.push(...result.bars);
    // Keep rolling window of last 4 blocks (max ~8 family IDs) and last 32 bars (32 entry IDs)
    recentFamilyIds = [...recentFamilyIds, ...result.usedFamilyIds].slice(-8);
    recentEntryIds = [...recentEntryIds, ...result.usedEntryIds].slice(-32);
  }

  return {
    id: createId('wplan'),
    sessionId: params.sessionId,
    generatorVersion: RHYME_GENERATOR_VERSION,
    packId: params.pack.id,
    packTitle: params.pack.title,
    packContentHash: params.pack.contentHash,
    scheme: params.scheme,
    fillMode: params.fillMode,
    language: params.pack.language,
    seed: params.seed,
    generatedBars,
    rngStateAfterLastBlock: rng.snapshot(),
    recentFamilyIds,
    recentEntryIds,
    generatedUntilBar: generatedBars.length,
    version: 1,
  };
}

export function appendBlocksToWordPlan(
  snapshot: WordPlanSnapshot,
  pack: WordPack,
  blocksToAdd = 8
): WordPlanSnapshot {
  const rng = new SeededRNG(snapshot.seed, snapshot.rngStateAfterLastBlock);
  const startBlock = Math.floor(snapshot.generatedUntilBar / 4);
  const newBars: PlannedBar[] = [];
  let recentFamilyIds = [...snapshot.recentFamilyIds];
  let recentEntryIds = [...snapshot.recentEntryIds];

  for (let i = 0; i < blocksToAdd; i++) {
    const result = generateSingleBlock(
      startBlock + i,
      snapshot.scheme,
      snapshot.fillMode,
      pack,
      rng,
      recentFamilyIds,
      recentEntryIds
    );
    newBars.push(...result.bars);
    recentFamilyIds = [...recentFamilyIds, ...result.usedFamilyIds].slice(-8);
    recentEntryIds = [...recentEntryIds, ...result.usedEntryIds].slice(-32);
  }

  return {
    ...snapshot,
    generatedBars: [...snapshot.generatedBars, ...newBars],
    rngStateAfterLastBlock: rng.snapshot(),
    recentFamilyIds,
    recentEntryIds,
    generatedUntilBar: snapshot.generatedUntilBar + newBars.length,
  };
}

export function computeWordPackHash(
  pack: Pick<WordPack, 'id' | 'language' | 'version' | 'families'> & { rhymeDepth?: RhymeDepth }
): string {
  const canonical = JSON.stringify({
    id: pack.id,
    language: pack.language,
    rhymeDepth: pack.rhymeDepth ?? 'single',
    version: pack.version,
    families: [...pack.families]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((f) => ({
        id: f.id,
        phoneticKey: f.phoneticKey,
        entries: f.entries.map((e) => ({
          t: normalizeCanonicalText(e.displayText),
          a: normalizeCanonicalText(e.rhymeAnchor),
        })),
      })),
  });
  return sha256SyncHex(canonical);
}

/**
 * RFC 4180 CSV & UTF-8 TSV parser per Spec §19A.9:
 * - Strips UTF-8 BOM
 * - Max 200 chars/line, max 5,000 entries
 * - Skips blank lines, detects canonical duplicates
 * - Returns preview with valid rows & line-numbered errors before commit
 */
export interface ParsedImportRow {
  lineNumber: number;
  text: string;
  familyId: string;
  rhymeAnchor: string;
}

export interface TsvCsvParseResult {
  rows: ParsedImportRow[];
  errors: Array<{ lineNumber: number; message: string }>;
  newFamilyIds: string[];
  duplicateCount: number;
}

function parseCsvLine(line: string): string[] | null {
  const cells: string[] = [];
  let text = '';
  let state: 'field' | 'quoted' | 'closed' = 'field';
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (state === 'quoted') {
      if (char === '"' && line[i + 1] === '"') { text += '"'; i++; }
      else if (char === '"') state = 'closed';
      else text += char;
    } else if (char === ',') {
      cells.push(text);
      text = '';
      state = 'field';
    } else if (state === 'closed') {
      if (char.trim()) return null;
    } else if (char === '"') {
      if (text.trim()) return null;
      text = '';
      state = 'quoted';
    } else {
      text += char;
    }
  }
  if (state === 'quoted') return null;
  cells.push(text);
  return cells;
}

export function parseWordPackTsvCsv(
  rawContent: string,
  existingFamilyIds: Set<string>,
  options: { existingWords?: string[]; format?: 'csv' | 'tsv'; language?: LanguageCode } = {}
): TsvCsvParseResult {
  const cleaned = rawContent.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/);
  const rows: ParsedImportRow[] = [];
  const errors: Array<{ lineNumber: number; message: string }> = [];
  const seenCanonical = new Set<string>();
  const newFamiliesSet = new Set<string>();

  const lang = options.language ?? 'vi';
  const existing = new Set(options.existingWords?.map((word) => normalizeCanonicalText(word).toLowerCase()));
  let duplicateCount = 0;
  const first = lines.findIndex((line) => line.trim());
  const firstLine = lines[first] ?? '';
  const isTsv = options.format ? options.format === 'tsv' : !firstLine.includes(',') || firstLine.includes('\t');
  const columns = (line: string) => isTsv ? line.split('\t') : parseCsvLine(line);
  const header = columns(firstLine)?.map((col) => col.trim().toLowerCase());
  const hasHeader = header?.[0] === 'text' && header[1] === 'familyid' &&
    (header.length === 2 || (header.length === 3 && header[2] === 'rhymeanchor'));
  if (first >= 0 && !isTsv && !hasHeader) {
    return { rows, errors: [{ lineNumber: first + 1, message: t(lang, 'packs.csvHeader') }],
      newFamilyIds: [], duplicateCount };
  }
  const startIdx = hasHeader ? first + 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];
    if (!rawLine.trim()) continue;

    if (rawLine.length > 200) {
      errors.push({ lineNumber: lineNum, message: t(lang, 'packs.rowLength') });
      continue;
    }

    const cols = columns(rawLine);
    if (!cols || cols.length < 2 || cols.length > 3) {
      errors.push({ lineNumber: lineNum, message: t(lang, cols ? 'packs.columns' : 'packs.csvQuotes') });
      continue;
    }

    const text = normalizeCanonicalText(cols[0] ?? '');
    const familyId = normalizeCanonicalText(cols[1] ?? '');
    const anchor = normalizeCanonicalText(cols[2] ?? '') || text.split(' ').slice(-1)[0] || text;

    if (!text) {
      errors.push({ lineNumber: lineNum, message: t(lang, 'packs.emptyWord') });
      continue;
    }
    if (!familyId) {
      errors.push({ lineNumber: lineNum, message: t(lang, 'packs.emptyFamily') });
      continue;
    }

    const canonicalKey = text.toLowerCase();
    if (seenCanonical.has(canonicalKey)) {
      errors.push({ lineNumber: lineNum, message: t(lang, 'packs.duplicateRow', { word: text }) });
      continue;
    }
    seenCanonical.add(canonicalKey);
    if (existing.has(canonicalKey)) {
      duplicateCount++;
      continue;
    }

    if (!existingFamilyIds.has(familyId)) {
      newFamiliesSet.add(familyId);
    }

    if (rows.length + (options.existingWords?.length ?? 0) >= 5000) {
      errors.push({ lineNumber: lineNum, message: t(lang, 'packs.entryLimit') });
      break;
    }

    rows.push({
      lineNumber: lineNum,
      text,
      familyId,
      rhymeAnchor: anchor,
    });
  }

  return {
    rows,
    errors,
    newFamilyIds: Array.from(newFamiliesSet),
    duplicateCount,
  };
}

export interface ExportedWordPackJson {
  schemaVersion: 1;
  exportedAt: string;
  contentHash: string;
  pack: WordPack;
}

export function serializeWordPackJson(pack: WordPack): string {
  const contentHash = computeWordPackHash(pack);
  const payload: ExportedWordPackJson = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    contentHash,
    pack: { ...pack, contentHash },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWordPackJson(
  rawJson: string,
  lang: LanguageCode = 'vi'
): { ok: true; pack: WordPack } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ExportedWordPackJson>;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1 || !parsed.pack || typeof parsed.pack !== 'object') {
      return { ok: false, error: t(lang, 'packs.jsonSchema') };
    }
    const p = parsed.pack as Partial<WordPack>;
    if (
      typeof p.id !== 'string' ||
      !p.id.trim() ||
      typeof p.title !== 'string' ||
      !p.title.trim() ||
      (p.language !== 'vi' && p.language !== 'en') ||
      !Array.isArray(p.families)
    ) {
      return { ok: false, error: t(lang, 'packs.jsonFields') };
    }

    const validatedFamilies: RhymeFamily[] = [];
    let totalEntries = 0;
    for (let fi = 0; fi < p.families.length; fi++) {
      const fam = p.families[fi] as Partial<RhymeFamily> | null | undefined;
      if (!fam || typeof fam !== 'object' || typeof fam.id !== 'string' || !fam.id.trim() || !Array.isArray(fam.entries)) {
        return { ok: false, error: t(lang, 'packs.jsonFamily', { index: fi + 1 }) };
      }
      const validatedEntries: WordEntry[] = [];
      for (let ei = 0; ei < fam.entries.length; ei++) {
        const entry = fam.entries[ei] as Partial<WordEntry> | null | undefined;
        if (!entry || typeof entry !== 'object' || typeof entry.displayText !== 'string' || !entry.displayText.trim()) {
          return { ok: false, error: t(lang, 'packs.jsonEntry', { index: ei + 1, id: fam.id }) };
        }
        const displayText = normalizeCanonicalText(entry.displayText);
        const rhymeAnchor =
          typeof entry.rhymeAnchor === 'string' && entry.rhymeAnchor.trim()
            ? normalizeCanonicalText(entry.rhymeAnchor)
            : displayText;
        const status =
          entry.approvalStatus === 'approved' || entry.approvalStatus === 'rejected'
            ? entry.approvalStatus
            : 'pending';
        validatedEntries.push({
          ...entry,
          id: typeof entry.id === 'string' && entry.id.trim() ? entry.id : createId('w'),
          displayText,
          normalizedText: displayText.toLowerCase(),
          rhymeAnchor,
          approvalStatus: status,
        });
      }
      totalEntries += validatedEntries.length;
      if (totalEntries > 5000) {
        return { ok: false, error: t(lang, 'packs.entryLimit') };
      }
      validatedFamilies.push({
        id: fam.id.trim(),
        label: typeof fam.label === 'string' && fam.label.trim() ? fam.label.trim() : fam.id.trim(),
        language: p.language,
        quality: fam.quality === 'perfect' || fam.quality === 'near' ? fam.quality : 'userDefined',
        phoneticKey: typeof fam.phoneticKey === 'string' && fam.phoneticKey.trim() ? fam.phoneticKey : fam.id.trim().toLowerCase(),
        reviewedBy: typeof fam.reviewedBy === 'string' ? fam.reviewedBy : undefined,
        entries: validatedEntries,
      });
    }

    const rhymeDepth: RhymeDepth =
      p.rhymeDepth === 'double' || p.rhymeDepth === 'triple' ? p.rhymeDepth : 'single';
    const candidatePack: WordPack = {
      id: p.id.trim(),
      language: p.language,
      rhymeDepth,
      title: normalizeCanonicalText(p.title),
      topic: typeof p.topic === 'string' ? p.topic : 'Custom',
      level: p.level === 'basic' || p.level === 'intermediate' || p.level === 'advanced' ? p.level : 'basic',
      version: typeof p.version === 'number' && Number.isFinite(p.version) ? p.version : 1,
      source: 'user',
      rightsMetadata: typeof p.rightsMetadata === 'string' ? p.rightsMetadata : 'User-authored local pack',
      contentHash: '',
      families: validatedFamilies,
      updatedAt: new Date().toISOString(),
    };

    const recomputedHash = computeWordPackHash(candidatePack);
    if (parsed.contentHash !== recomputedHash) {
      return { ok: false, error: t(lang, 'packs.jsonHash') };
    }

    candidatePack.contentHash = recomputedHash;
    return { ok: true, pack: candidatePack };
  } catch {
    return { ok: false, error: t(lang, 'packs.jsonSyntax') };
  }
}

export function createEmptyUserPack(
  title: string,
  language: LanguageCode,
  rhymeDepth: RhymeDepth = 'single'
): WordPack {
  const id = createId('upack');
  const base: WordPack = {
    id,
    language,
    rhymeDepth,
    title: normalizeCanonicalText(title) || (language === 'vi' ? 'Bộ từ mới' : 'New Pack'),
    topic: language === 'vi' ? 'Cá nhân' : 'Custom',
    level: rhymeDepth === 'triple' ? 'advanced' : rhymeDepth === 'double' ? 'intermediate' : 'basic',
    version: 1,
    source: 'user',
    rightsMetadata: 'User-created local Word Pack',
    contentHash: '',
    families: [],
    updatedAt: new Date().toISOString(),
  };
  base.contentHash = computeWordPackHash(base);
  return base;
}
