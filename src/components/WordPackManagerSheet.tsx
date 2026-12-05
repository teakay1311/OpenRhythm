import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, FileUp, Plus, Trash2, Upload } from 'lucide-react';
import { LanguageCode, RhymeDepth, RhymeFamily, WordEntry, WordPack } from '../types/reovan';
import { t } from '../i18n/translations';
import {
  computeWordPackHash,
  createEmptyUserPack,
  parseWordPackJson,
  parseWordPackTsvCsv,
  serializeWordPackJson,
  validatePackForScheme,
} from '../core/rhymeEngine';
import { createId, normalizeCanonicalText } from '../core/prng';

interface WordPackManagerSheetProps {
  uiLanguage: LanguageCode;
  wordPacks: WordPack[];
  initialPackId: string;
  onSaveUserPack: (pack: WordPack, previousVersion?: number) => Promise<boolean>;
  onDeleteUserPack: (packId: string) => void;
  onSelectPack: (packId: string, lang: LanguageCode, rhymeDepth: RhymeDepth) => void;
  onToast: (msg: string) => void;
}

const RHYME_DEPTHS: RhymeDepth[] = ['single', 'double', 'triple'];

export const WordPackManagerSheet: React.FC<WordPackManagerSheetProps> = ({
  uiLanguage,
  wordPacks,
  initialPackId,
  onSaveUserPack,
  onDeleteUserPack,
  onSelectPack,
  onToast,
}) => {
  const [activePackId, setActivePackId] = useState(initialPackId);
  const [newFamilyLabel, setNewFamilyLabel] = useState('');
  const [newWordByFamily, setNewWordByFamily] = useState<Record<string, string>>({});
  const [pendingImport, setPendingImport] = useState<{ text: string; format?: 'csv' | 'tsv'; packId: string } | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const saveInProgress = useRef(false);

  const tsvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const activePack = useMemo(
    () => wordPacks.find((p) => p.id === activePackId) ?? wordPacks[0],
    [wordPacks, activePackId]
  );

  const tsvPreview = useMemo(() => {
    if (!activePack || activePack.id !== pendingImport?.packId) return null;
    return parseWordPackTsvCsv(pendingImport.text, new Set(activePack.families.map((family) => family.id)), {
      existingWords: activePack.families.flatMap((family) => family.entries.map((entry) => entry.displayText)),
      format: pendingImport.format,
      language: uiLanguage,
    });
  }, [activePack, pendingImport, uiLanguage]);

  const [titleDraft, setTitleDraft] = useState(activePack?.title ?? '');
  useEffect(() => {
    setTitleDraft(activePack?.title ?? '');
  }, [activePack?.id, activePack?.title]);

  const isReadOnly = activePack?.source === 'bundled';

  const commitTitleDraft = () => {
    if (!activePack || isReadOnly) return;
    const cleaned = normalizeCanonicalText(titleDraft);
    if (!cleaned) {
      setTitleDraft(activePack.title);
      onToast(
        uiLanguage === 'vi'
          ? 'Tên bộ từ không được để trống.'
          : 'Word pack title cannot be empty.'
      );
      return;
    }
    if (cleaned !== activePack.title) {
      void saveMutatedPack({ ...activePack, title: cleaned });
    }
  };

  const savePack = async (pack: WordPack, previousVersion?: number) => {
    if (saveInProgress.current) return false;
    saveInProgress.current = true;
    setSaving(true);
    try {
      return await onSaveUserPack(pack, previousVersion);
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  };

  const saveMutatedPack = (nextPack: WordPack) => {
    const updated: WordPack = {
      ...nextPack,
      version: nextPack.version + 1,
      updatedAt: new Date().toISOString(),
    };
    updated.contentHash = computeWordPackHash(updated);
    return savePack(updated, nextPack.version);
  };

  const handleDuplicate = async () => {
    if (!activePack) return;
    const dup: WordPack = {
      ...activePack,
      id: createId('upack'),
      title: `${activePack.title} (Copy)`,
      source: 'user',
      rhymeDepth: activePack.rhymeDepth ?? 'single',
      version: 1,
      rightsMetadata: 'User duplicate of local Word Pack',
      families: activePack.families.map((f) => ({
        ...f,
        entries: f.entries.map((e) => ({ ...e })),
      })),
      updatedAt: new Date().toISOString(),
    };
    dup.contentHash = computeWordPackHash(dup);
    if (!await savePack(dup)) return;
    setActivePackId(dup.id);
    onToast(t(uiLanguage, 'toast.packSaved'));
  };

  const handleCreateNew = async (lang: LanguageCode) => {
    const depth: RhymeDepth = activePack?.rhymeDepth ?? 'single';
    const created = createEmptyUserPack(
      lang === 'vi' ? 'Bộ từ cá nhân mới' : 'New Custom Pack',
      lang,
      depth
    );
    if (!await savePack(created)) return;
    setActivePackId(created.id);
  };

  const handleAddFamily = async () => {
    if (!activePack || isReadOnly || !newFamilyLabel.trim()) return;
    const label = normalizeCanonicalText(newFamilyLabel);
    const fam: RhymeFamily = {
      id: createId('fam'),
      label,
      language: activePack.language,
      quality: 'userDefined',
      phoneticKey: label.toLowerCase(),
      entries: [],
    };
    if (!await saveMutatedPack({ ...activePack, families: [...activePack.families, fam] })) return;
    setNewFamilyLabel('');
  };

  const handleAddWord = async (familyId: string) => {
    if (!activePack || isReadOnly) return;
    const raw = (newWordByFamily[familyId] ?? '').trim();
    if (!raw) return;
    const displayText = normalizeCanonicalText(raw);
    const totalCount = activePack.families.reduce((sum, f) => sum + f.entries.length, 0);
    if (totalCount >= 5000) {
      onToast(
        uiLanguage === 'vi'
          ? 'Bộ từ đã đạt giới hạn tối đa 5.000 mục.'
          : 'Word pack reached the 5,000 entry limit.'
      );
      return;
    }
    const canonicalLower = displayText.toLowerCase();
    const isDuplicate = activePack.families.some((f) =>
      f.entries.some((e) => normalizeCanonicalText(e.displayText).toLowerCase() === canonicalLower)
    );
    if (isDuplicate) {
      onToast(
        uiLanguage === 'vi'
          ? `Từ "${displayText}" đã tồn tại trong bộ từ này.`
          : `"${displayText}" already exists in this word pack.`
      );
      return;
    }
    const depth: RhymeDepth = activePack.rhymeDepth ?? 'single';
    const rhymeAnchor =
      depth === 'single' ? displayText.split(' ').slice(-1)[0] || displayText : displayText;
    const entry: WordEntry = {
      id: createId('w'),
      displayText,
      normalizedText: canonicalLower,
      rhymeAnchor,
      approvalStatus: 'pending',
    };
    const families = activePack.families.map((f) =>
      f.id === familyId ? { ...f, entries: [...f.entries, entry] } : f
    );
    if (!await saveMutatedPack({ ...activePack, families })) return;
    setNewWordByFamily((prev) => ({ ...prev, [familyId]: '' }));
  };

  const handleDeleteWord = (familyId: string, entryId: string) => {
    if (!activePack || isReadOnly) return;
    const families = activePack.families.map((f) =>
      f.id === familyId ? { ...f, entries: f.entries.filter((e) => e.id !== entryId) } : f
    );
    saveMutatedPack({ ...activePack, families });
  };

  const handleDeleteFamily = (familyId: string) => {
    if (!activePack || isReadOnly) return;
    saveMutatedPack({
      ...activePack,
      families: activePack.families.filter((f) => f.id !== familyId),
    });
  };

  const handleExportJson = () => {
    if (!activePack) return;
    const json = serializeWordPackJson(activePack);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePack.id}.reovan-pack.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    onToast(t(uiLanguage, 'toast.packExported'));
  };

  const handleJsonFile = async (file: File) => {
    setJsonError(null);
    const text = await file.text();
    const res = parseWordPackJson(text, uiLanguage);
    if (!res.ok) {
      setJsonError(res.error);
      return;
    }
    const importedPack: WordPack = {
      ...res.pack,
      id: wordPacks.some((p) => p.id === res.pack.id) ? createId('upack') : res.pack.id,
      source: 'user',
    };
    importedPack.contentHash = computeWordPackHash(importedPack);
    if (!await savePack(importedPack)) return;
    setActivePackId(importedPack.id);
    onToast(t(uiLanguage, 'toast.packSaved'));
  };

  const handleTsvFile = async (file: File) => {
    if (!activePack || isReadOnly) return;
    const text = await file.text();
    const filename = file.name.toLowerCase();
    setPendingImport({
      text, packId: activePack.id,
      format: filename.endsWith('.csv') ? 'csv' : filename.endsWith('.tsv') ? 'tsv' : undefined,
    });
  };

  const commitTsvImport = async () => {
    if (!activePack || isReadOnly || !tsvPreview || tsvPreview.errors.length || !tsvPreview.rows.length) return;

    const famMap = new Map(activePack.families.map((f) => [f.id, { ...f, entries: [...f.entries] }]));

    for (const row of tsvPreview.rows) {
      let fam = famMap.get(row.familyId);
      if (!fam) {
        fam = {
          id: row.familyId,
          label: row.familyId,
          language: activePack.language,
          quality: 'userDefined',
          phoneticKey: row.familyId.toLowerCase(),
          entries: [],
        };
        famMap.set(row.familyId, fam);
      }
      fam.entries.push({
        id: createId('w'),
        displayText: row.text,
        normalizedText: row.text.toLowerCase(),
        rhymeAnchor: row.rhymeAnchor,
        approvalStatus: 'pending',
      });
    }

    if (!await saveMutatedPack({ ...activePack, families: Array.from(famMap.values()) })) return;
    setPendingImport(null);
    onToast(t(uiLanguage, 'toast.packSaved'));
  };

  const aabbOk = activePack ? validatePackForScheme(activePack, 'AABB', 'ALL').ok : false;
  const aaaaOk = activePack ? validatePackForScheme(activePack, 'AAAA', 'ALL').ok : false;
  const activeDepth: RhymeDepth = activePack?.rhymeDepth ?? 'single';

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-xs min-h-[440px]">
      {/* Left: Pack List */}
      <div className="md:col-span-4 space-y-3 border-r border-[var(--border-subtle)] pr-4">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleCreateNew('vi')}
            disabled={saving}
            className="flex-1 py-1.5 px-2 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ VI</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateNew('en')}
            disabled={saving}
            className="flex-1 py-1.5 px-2 rounded-lg bg-[var(--brand-purple)] hover:bg-[var(--brand-purple-hover)] text-[var(--text-on-purple)] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ EN</span>
          </button>
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            disabled={saving}
            title={t(uiLanguage, 'packs.importJson')}
            className="p-1.5 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            disabled={saving}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.currentTarget.value = '';
              if (f) void handleJsonFile(f);
            }}
          />
        </div>

        {jsonError && <p className="text-[var(--danger)]">{jsonError}</p>}

        <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
          {wordPacks.map((p) => {
            const selected = p.id === activePack?.id;
            const count = p.families.reduce((s, f) => s + f.entries.length, 0);
            const depth: RhymeDepth = p.rhymeDepth ?? 'single';
            return (
              <button
                key={p.id}
                type="button"
                disabled={saving}
                onClick={() => {
                  setActivePackId(p.id);
                  setPendingImport(null);
                }}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[var(--bg-selected)] border-[var(--brand-purple)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="font-semibold truncate text-[var(--text-primary)]">{p.title}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono-num">
                  {p.language.toUpperCase()} · {t(uiLanguage, `setup.depthShort.${depth}`)} · {t(uiLanguage, 'packs.itemCount', { count })}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Pack Inspector / Editor */}
      {activePack && (
        <div className="md:col-span-8 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {isReadOnly ? (
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">{activePack.title}</h3>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={commitTitleDraft}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-2.5 py-1 text-sm font-bold text-[var(--text-primary)] w-full max-w-xs"
                  />
                  <select
                    aria-label={t(uiLanguage, 'setup.rhymeDepth')}
                    value={activeDepth}
                    onChange={(e) =>
                      saveMutatedPack({ ...activePack, rhymeDepth: e.target.value as RhymeDepth })
                    }
                    className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {RHYME_DEPTHS.map((d) => (
                      <option key={d} value={d}>
                        {t(uiLanguage, `setup.depthShort.${d}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="text-[11px] text-[var(--text-muted)] mt-1 font-mono-num">
                {activePack.language.toUpperCase()} · {t(uiLanguage, `setup.depth.${activeDepth}`)} · AABB/ABAB:{' '}
                {aabbOk ? 'OK' : t(uiLanguage, 'packs.insufficient')} · AAAA: {aaaaOk ? 'OK' : t(uiLanguage, 'packs.insufficient')}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectPack(activePack.id, activePack.language, activeDepth)}
                disabled={saving}
                className="px-3 py-1.5 rounded-lg bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] font-bold cursor-pointer"
              >
                {uiLanguage === 'vi' ? 'Dùng bộ này' : 'Use Pack'}
              </button>
              <button
                type="button"
                onClick={handleDuplicate}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t(uiLanguage, 'packs.duplicate')}</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t(uiLanguage, 'packs.exportJson')}</span>
              </button>
              {!isReadOnly && (
                <button
                  type="button"
                  aria-label={t(uiLanguage, 'packs.deletePack')}
                  disabled={saving}
                  onClick={() => {
                    onDeleteUserPack(activePack.id);
                  }}
                  className="p-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] hover:opacity-85 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {isReadOnly ? (
            <p className="p-2.5 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
              {t(uiLanguage, 'packs.bundledReadOnly')}
            </p>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[var(--brand-gold-text)] font-medium">{t(uiLanguage, 'packs.userDefinedWarn')}</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newFamilyLabel}
                  onChange={(e) => setNewFamilyLabel(e.target.value)}
                  placeholder={t(uiLanguage, 'packs.familyPlaceholder')}
                  className="flex-1 min-w-[180px] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-lg px-3 py-1.5 text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={handleAddFamily}
                  className="px-3 py-1.5 rounded-lg bg-[var(--brand-purple)] text-[var(--text-on-purple)] font-semibold cursor-pointer"
                >
                  {t(uiLanguage, 'packs.addFamily')}
                </button>
                <button
                  type="button"
                  onClick={() => tsvInputRef.current?.click()}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-panel-elevated)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  <span>{t(uiLanguage, 'packs.importTsv')}</span>
                </button>
                <input
                  ref={tsvInputRef}
                  type="file"
                  accept=".tsv,.csv,.txt"
                  disabled={saving}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.currentTarget.value = '';
                    if (f) void handleTsvFile(f);
                  }}
                />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">{t(uiLanguage, 'packs.tsvGuide')}</p>
            </div>
          )}

          {/* TSV/CSV Import Validation Preview */}
          {tsvPreview && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--brand-gold)]/55 space-y-2">
              <div className="font-semibold text-[var(--text-primary)]">
                {t(uiLanguage, 'packs.preview', { rows: tsvPreview.rows.length, errors: tsvPreview.errors.length,
                  duplicates: tsvPreview.duplicateCount })}
                {tsvPreview.newFamilyIds.length > 0 &&
                  ' · ' + t(uiLanguage, 'packs.newGroups', { groups: tsvPreview.newFamilyIds.join(', ') })}
              </div>
              {tsvPreview.errors.length > 0 && (
                <ul className="text-[var(--danger)] space-y-0.5 max-h-24 overflow-y-auto">
                  {tsvPreview.errors.map((err, i) => (
                    <li key={i}>
                      {t(uiLanguage, 'packs.rowError', { line: err.lineNumber, message: err.message })}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  disabled={saving}
                  className="px-3 py-1 rounded bg-[var(--bg-panel-elevated)] text-[var(--text-secondary)] cursor-pointer"
                >
                  {t(uiLanguage, 'packs.cancelImport')}
                </button>
                <button
                  type="button"
                  disabled={saving || tsvPreview.errors.length > 0 || tsvPreview.rows.length === 0}
                  onClick={commitTsvImport}
                  className={`px-3.5 py-1 rounded font-bold ${
                    tsvPreview.errors.length === 0 && tsvPreview.rows.length > 0
                      ? 'bg-[var(--success)] text-white cursor-pointer'
                      : 'bg-[var(--success)]/30 text-white/60 cursor-not-allowed'
                  }`}
                >
                  {t(uiLanguage, 'packs.confirmImport', { count: tsvPreview.rows.length })}
                </button>
              </div>
            </div>
          )}

          {/* Families List */}
          <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
            {activePack.families.map((fam) => (
              <div
                key={fam.id}
                className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{fam.label} <small>{t(uiLanguage, 'packs.code', { id: fam.id })}</small></span>
                    <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                      ({fam.entries.length}) · {fam.quality}
                    </span>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => handleDeleteFamily(fam.id)}
                      className="text-[var(--danger)] hover:underline cursor-pointer"
                    >
                      {t(uiLanguage, 'packs.deleteFamily')}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {fam.entries.map((entry) => (
                    <span
                      key={entry.id}
                      className="px-2 py-0.5 rounded bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <span>{entry.displayText}</span>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => handleDeleteWord(fam.id, entry.id)}
                          aria-label={t(uiLanguage, 'packs.deleteWord', { word: entry.displayText })}
                          className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>

                {!isReadOnly && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newWordByFamily[fam.id] ?? ''}
                      onChange={(e) =>
                        setNewWordByFamily((prev) => ({ ...prev, [fam.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddWord(fam.id);
                      }}
                      placeholder={t(uiLanguage, 'packs.wordPlaceholder')}
                      className="flex-1 bg-[var(--bg-panel)] border border-[var(--border-strong)] rounded px-2.5 py-1 text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddWord(fam.id)}
                      className="px-3 py-1 rounded bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--brand-gold-text)] font-semibold cursor-pointer"
                    >
                      + {t(uiLanguage, 'packs.addWord')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
