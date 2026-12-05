import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Laptop, Moon, Play, Square, Sun, Terminal, Trash2 } from 'lucide-react';
import { AppSettings, BeatItem, LanguageCode, SessionResult } from '../types/reovan';
import { t } from '../i18n/translations';
import { audioEngine } from '../core/audioEngine';
import { localStore } from '../core/storage';
import { downloadMacOSNativeBundle } from '../core/macosExporter';

/* ==================== STATS SHEET (§10.2) ==================== */

interface StatsSheetProps {
  uiLanguage: LanguageCode;
  history: SessionResult[];
  onRequestClearStats: () => void;
}

export const StatsSheet: React.FC<StatsSheetProps> = ({
  uiLanguage,
  history,
  onRequestClearStats,
}) => {
  const completedOnly = history.filter((h) => h.status === 'completed');
  const completedSessions = completedOnly.length;
  const totalBars = completedOnly.reduce((s, r) => s + r.barsCompleted, 0);
  const totalSeconds = completedOnly.reduce((s, r) => s + r.playingSeconds, 0);

  const fmtTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${mins}m ${rem}s`;
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="grid grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[var(--text-muted)]">{t(uiLanguage, 'stats.completedSessions')}</div>
          <div className="font-mono-num text-2xl font-extrabold text-[var(--brand-gold-text)] mt-1">
            {completedSessions}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[var(--text-muted)]">{t(uiLanguage, 'stats.totalBars')}</div>
          <div className="font-mono-num text-2xl font-extrabold text-[var(--text-primary)] mt-1">
            {totalBars}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[var(--text-muted)]">{t(uiLanguage, 'stats.totalTime')}</div>
          <div className="font-mono-num text-2xl font-extrabold text-[var(--text-primary)] mt-1">
            {fmtTime(totalSeconds)}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'stats.recentTitle')} ({Math.min(50, history.length)})
        </h3>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onRequestClearStats}
            className="text-[var(--danger)] hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t(uiLanguage, 'stats.clearHistory')}</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="p-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center text-[var(--text-muted)]">
          {t(uiLanguage, 'stats.empty')}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[var(--bg-surface)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="py-2.5 px-3 font-medium">{t(uiLanguage, 'stats.colDate')}</th>
                <th className="py-2.5 px-3 font-medium">{t(uiLanguage, 'stats.colSource')}</th>
                <th className="py-2.5 px-3 font-medium">{t(uiLanguage, 'stats.colConfig')}</th>
                <th className="py-2.5 px-3 font-medium text-right">{t(uiLanguage, 'stats.colBars')}</th>
                <th className="py-2.5 px-3 font-medium text-right">{t(uiLanguage, 'stats.colDuration')}</th>
                <th className="py-2.5 px-3 font-medium text-right">{t(uiLanguage, 'stats.colStatus')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--bg-panel)]">
              {history.slice(0, 50).map((row) => (
                <tr key={row.sessionId} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-2.5 px-3 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                    {new Date(row.startAt).toLocaleString(uiLanguage === 'vi' ? 'vi-VN' : 'en-US', {
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--text-primary)]">
                    <div className="font-medium truncate max-w-[180px]">
                      {row.sourceMode === 'beat' ? row.beatTitle : 'Metronome'}
                    </div>
                    {row.producer && (
                      <div className="text-[11px] text-[var(--text-muted)] truncate max-w-[180px]">
                        {row.producer}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                    {Math.round(row.practiceBPM)} BPM · {row.scheme} · {row.practiceLanguage.toUpperCase()}
                  </td>
                  <td className="py-2.5 px-3 font-mono-num text-right text-[var(--text-primary)] font-semibold">
                    {row.barsCompleted}
                  </td>
                  <td className="py-2.5 px-3 font-mono-num text-right text-[var(--text-secondary)]">
                    {fmtTime(row.playingSeconds)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span
                      className={
                        row.status === 'completed'
                          ? 'text-[var(--success)] font-semibold'
                          : row.status === 'error'
                            ? 'text-[var(--danger)]'
                            : 'text-[var(--text-muted)]'
                      }
                    >
                      {t(uiLanguage, `stats.status.${row.status}`)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ==================== SETTINGS SHEET (§11.1 & §8.4 Calibration) ==================== */

interface SettingsSheetProps {
  uiLanguage: LanguageCode;
  settings: AppSettings;
  beats: BeatItem[];
  isPlayingSession: boolean;
  storageRevision?: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
  onClearStats: () => void;
  onDeleteVocalDrafts: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  uiLanguage,
  settings,
  beats,
  isPlayingSession,
  storageRevision = 0,
  onUpdateSettings,
  onResetSettings,
  onClearStats,
  onDeleteVocalDrafts,
}) => {
  const [calibRunning, setCalibRunning] = useState(false);
  const [calibBeatFrac, setCalibBeatFrac] = useState(0);
  const [calibBeatIdx, setCalibBeatIdx] = useState(0);
  const [storage, setStorage] = useState<{
    importedBeatsBytes: number;
    importedBeatsCount: number;
    userPacksCount: number;
    vocalDraftsBytes: number;
    vocalDraftsCount: number;
    sessionsCount: number;
  } | null>(null);

  useEffect(() => {
    void localStore.getStorageStats().then(setStorage);
  }, [storageRevision]);

  useEffect(() => {
    if (!calibRunning) return;
    let raf = 0;
    const tick = () => {
      const st = audioEngine.getCalibrationBeatProgress(settings.visualCorrectionMs);
      if (st.running) {
        setCalibBeatIdx(Math.floor(st.displayBeats) % 4);
        setCalibBeatFrac(st.displayBeats - Math.floor(st.displayBeats));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [calibRunning, settings.visualCorrectionMs]);

  useEffect(() => {
    return () => {
      audioEngine.stopCalibrationTest();
    };
  }, []);

  const toggleCalib = () => {
    if (calibRunning) {
      audioEngine.stopCalibrationTest();
      setCalibRunning(false);
    } else {
      audioEngine.startCalibrationTest(90);
      setCalibRunning(true);
    }
  };

  const fmtBytes = (b: number) =>
    b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;

  const bundledBeats = beats.filter((b) => b.meta.sourceType === 'bundled');

  return (
    <div className="space-y-6 text-xs">
      {isPlayingSession && (
        <div className="p-3 rounded-lg bg-[var(--brand-gold)]/12 border border-[var(--brand-gold)]/45 text-[var(--brand-gold-text)] font-medium">
          {t(uiLanguage, 'settings.playingLockNote')}
        </div>
      )}

      {/* Interface, Light/Dark Theme & Reduce Motion */}
      <section className="space-y-3">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'settings.uiSection')}
        </h3>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-[var(--text-primary)]">{t(uiLanguage, 'settings.themeLabel')}</div>
              <div className="text-[var(--text-muted)] mt-0.5">{t(uiLanguage, 'settings.themeDesc')}</div>
            </div>
            <div className="flex items-center bg-[var(--bg-panel)] p-0.5 rounded-lg border border-[var(--border-subtle)] shrink-0">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{t(uiLanguage, 'theme.light')}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{t(uiLanguage, 'theme.dark')}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border-subtle)]">
            <div>
              <div className="font-semibold text-[var(--text-primary)]">{t(uiLanguage, 'settings.reduceMotion')}</div>
              <div className="text-[var(--text-muted)] mt-0.5">{t(uiLanguage, 'settings.reduceMotionDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.reduceMotion}
              onClick={() => onUpdateSettings({ reduceMotion: !settings.reduceMotion })}
              className={`px-3.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                settings.reduceMotion
                  ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                  : 'bg-[var(--bg-panel-elevated)] border border-[var(--border-strong)] text-[var(--text-secondary)]'
              }`}
            >
              {settings.reduceMotion ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </section>

      {/* Audio & Visual Latency Correction (-250..+250ms step 5ms) */}
      <section className="space-y-3">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'settings.audioSection')}
        </h3>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-secondary)]">{t(uiLanguage, 'game.volume')}</span>
            <div className="flex items-center gap-3 w-56">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
                className="flex-1"
              />
              <span className="font-mono-num text-[var(--text-primary)] w-10 text-right">
                {Math.round(settings.masterVolume * 100)}%
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--text-primary)]">
                {t(uiLanguage, 'settings.visualOffsetLabel')}
              </span>
              <span className="font-mono-num text-sm font-bold text-[var(--brand-gold-text)]">
                {settings.visualCorrectionMs > 0 ? '+' : ''}
                {settings.visualCorrectionMs} ms
              </span>
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              {t(uiLanguage, 'settings.visualOffsetExplain')}
            </p>
            <input
              type="range"
              min={-250}
              max={250}
              step={5}
              value={settings.visualCorrectionMs}
              onChange={(e) => onUpdateSettings({ visualCorrectionMs: Number(e.target.value) })}
              className="w-full"
            />
            <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
              <span>-250ms</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ visualCorrectionMs: 0 })}
                className="text-[var(--text-secondary)] hover:text-[var(--brand-gold-text)] cursor-pointer"
              >
                0ms (Reset)
              </button>
              <span>+250ms</span>
            </div>

            {/* Live Calibration Tester (disabled during active Gameplay) */}
            {!isPlayingSession && (
              <div className="pt-2 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={toggleCalib}
                  className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    calibRunning
                      ? 'bg-[var(--brand-gold)] text-[var(--brand-gold-ink)]'
                      : 'bg-[var(--bg-panel-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {calibRunning ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>{t(uiLanguage, 'settings.stopCalibration')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{t(uiLanguage, 'settings.testCalibration')} (90 BPM)</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  {[0, 1, 2, 3].map((b) => {
                    const active = calibRunning && calibBeatIdx === b;
                    const lift = active && !settings.reduceMotion ? -10 * 4 * calibBeatFrac * (1 - calibBeatFrac) : 0;
                    return (
                      <div
                        key={b}
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center font-mono-num font-bold transition-colors ${
                          active
                            ? 'bg-[var(--brand-purple)] border-[var(--brand-gold)] text-[var(--text-on-purple)]'
                            : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                        }`}
                        style={{ transform: `translateY(${lift.toFixed(1)}px)` }}
                      >
                        {b + 1}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Local Storage & 3 Separate Data Actions */}
      <section className="space-y-3">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'settings.storageSection')}
        </h3>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
          {storage && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-[var(--text-secondary)]">
              <span>Imported Beats: {storage.importedBeatsCount} ({fmtBytes(storage.importedBeatsBytes)})</span>
              <span>·</span>
              <span>User Word Packs: {storage.userPacksCount}</span>
              <span>·</span>
              <span>Vocal Drafts: {storage.vocalDraftsCount} ({fmtBytes(storage.vocalDraftsBytes)})</span>
              <span>·</span>
              <span>History: {storage.sessionsCount}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={isPlayingSession}
              onClick={onResetSettings}
              className="px-3.5 py-2 rounded-lg bg-[var(--bg-panel-elevated)] hover:bg-[var(--bg-hover)] border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t(uiLanguage, 'settings.resetSettings')}
            </button>
            <button
              type="button"
              disabled={isPlayingSession}
              onClick={onClearStats}
              className="px-3.5 py-2 rounded-lg bg-[var(--danger-bg)] hover:opacity-85 text-[var(--danger)] font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t(uiLanguage, 'settings.clearStats')}
            </button>
            <button
              type="button"
              disabled={isPlayingSession}
              onClick={onDeleteVocalDrafts}
              className="px-3.5 py-2 rounded-lg bg-[var(--danger-bg)] hover:opacity-85 text-[var(--danger)] font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t(uiLanguage, 'settings.deleteDrafts')}
            </button>
          </div>
        </div>
      </section>

      {/* Music Credits & Apache 2.0 Open-Source Notice */}
      <section className="space-y-2.5">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'settings.creditsSection')}
        </h3>
        <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2 text-[var(--text-secondary)]">
          <p>
            {t(uiLanguage, 'settings.licenseNotice')}
          </p>
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
            {bundledBeats.map((b) => (
              <div key={b.meta.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[var(--text-primary)]">{b.meta.title} — {b.meta.producer}</span>
                <span className="font-mono-num text-[var(--success)]">{b.meta.licenseID}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

/* ==================== HELP SHEET (§11.3 — 4 Short Cards) ==================== */

export const HelpSheet: React.FC<{ uiLanguage: LanguageCode }> = ({ uiLanguage }) => {
  const cards = [1, 2, 3, 4];
  const shortcuts = [
    ['Space', uiLanguage === 'vi' ? 'Tạm dừng / Tiếp tục (khi đang chơi)' : 'Pause / Resume (Gameplay)'],
    ['Esc', uiLanguage === 'vi' ? 'Đóng sheet trên cùng hoặc mở xác nhận Thoát' : 'Close topmost sheet or Exit dialog'],
    ['Cmd/Ctrl + R', uiLanguage === 'vi' ? 'Chơi lại từ Bar 1 (giữ bộ từ cũ)' : 'Restart from Bar 1 (same plan)'],
    ['Cmd/Ctrl + O', uiLanguage === 'vi' ? 'Nhập tệp Beat từ máy' : 'Import local beat file'],
    ['Cmd/Ctrl + ,', uiLanguage === 'vi' ? 'Mở Cài đặt' : 'Open Settings'],
    ['Cmd/Ctrl + F', uiLanguage === 'vi' ? 'Tìm kiếm trong thư viện Beat' : 'Focus Beat Search'],
    ['Enter', uiLanguage === 'vi' ? 'Bắt đầu luyện tập (nếu preflight hợp lệ)' : 'Start Practice (when valid)'],
  ];

  return (
    <div className="space-y-5 text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {cards.map((n) => (
          <div
            key={n}
            className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5"
          >
            <h3 className="font-display text-sm font-bold text-[var(--brand-gold-text)]">
              {t(uiLanguage, `help.card${n}.title`)}
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              {t(uiLanguage, `help.card${n}.body`)}
            </p>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2.5">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'help.shortcutsTitle')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {shortcuts.map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between gap-2 py-1 border-b border-[var(--border-subtle)]">
              <kbd className="px-2 py-0.5 rounded bg-[var(--bg-panel-elevated)] border border-[var(--border-subtle)] font-mono-num text-[11px] font-bold text-[var(--brand-gold-text)]">
                {key}
              </kbd>
              <span className="text-[var(--text-secondary)] text-right">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ==================== MACOS NATIVE EXPORT SHEET ==================== */

interface MacOSExportSheetProps {
  uiLanguage: LanguageCode;
  onDownloaded: () => void;
}

export const MacOSExportSheet: React.FC<MacOSExportSheetProps> = ({
  uiLanguage,
  onDownloaded,
}) => {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const cmd = 'chmod +x Scripts/*.sh && ./Scripts/build_and_run_macos.sh';

  const handleDownload = async () => {
    setBusy(true);
    try {
      await downloadMacOSNativeBundle();
      onDownloaded();
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    void navigator.clipboard?.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--brand-gold)]/45 flex items-start gap-4">
        <div className="w-11 h-11 rounded-xl bg-[var(--brand-gold)]/15 text-[var(--brand-gold-text)] flex items-center justify-center shrink-0">
          <Laptop className="w-6 h-6" />
        </div>
        <div className="space-y-2 flex-1">
          <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
            {t(uiLanguage, 'macos.subtitle')}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={handleDownload}
            className="px-5 py-2.5 rounded-lg bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-hover)] text-[var(--brand-gold-ink)] font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{busy ? t(uiLanguage, 'macos.downloading') : t(uiLanguage, 'macos.downloadBtn')}</span>
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t(uiLanguage, 'macos.stepsTitle')}
        </h3>
        <ol className="space-y-2 text-[var(--text-secondary)] list-decimal list-inside">
          <li>{t(uiLanguage, 'macos.step1')}</li>
          <li>{t(uiLanguage, 'macos.step2')}</li>
        </ol>

        <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-num text-[var(--success)] overflow-x-auto">
            <Terminal className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
            <code className="whitespace-nowrap">{cmd}</code>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="px-2.5 py-1 rounded bg-[var(--bg-panel-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
        <h4 className="font-semibold text-[var(--text-primary)]">{t(uiLanguage, 'macos.includedTitle')}</h4>
        <ul className="space-y-1 text-[var(--text-secondary)]">
          <li>• SwiftUI macOS 14+ Single-Window App (Light Warm Paper / Dark Midnight, Home, 5×4 Canvas, Summary)</li>
          <li>• AVAudioEngine + AVAudioPlayerNode sample-accurate Clock & Count-in</li>
          <li>• AVAudioEngine isolated Vocal-Only Microphone Recorder (zero beat bus)</li>
          <li>• Audited Single / Double / Triple Rhyme Packs (VI & EN) + Pure Swift PCG32 RhymeEngine + SQLite3 Schema</li>
          <li>• 6 CC0 Beat Generator + SHA-256 & License Audit Scripts + ReoVan.app Bundler</li>
        </ul>
      </div>
    </div>
  );
};
