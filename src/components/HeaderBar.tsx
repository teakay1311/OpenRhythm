import React from 'react';
import { BarChart3, Download, HelpCircle, Moon, Settings, Sun } from 'lucide-react';
import { LanguageCode, ThemeMode } from '../types/reovan';
import { t } from '../i18n/translations';

interface HeaderBarProps {
  uiLanguage: LanguageCode;
  theme: ThemeMode;
  onChangeUiLanguage: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onOpenStats: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenMacOS: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  uiLanguage,
  theme,
  onChangeUiLanguage,
  onToggleTheme,
  onOpenStats,
  onOpenSettings,
  onOpenHelp,
  onOpenMacOS,
}) => {
  const isDark = theme === 'dark';

  return (
    <header className="h-14 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] px-6 flex items-center justify-between gap-6 transition-colors">
      {/* Zone 1: Minimal Brand Wordmark */}
      <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
        <span
          aria-hidden="true"
          className="inline-block w-2 h-2 rounded-full bg-[var(--brand-gold)]"
        />
        <span className="font-display text-base font-extrabold tracking-tight text-[var(--text-primary)]">
          {t(uiLanguage, 'app.name')}
        </span>
      </div>

      {/* Zone 2: Airy single-line text navigation */}
      <nav className="flex items-center gap-6 text-[13px] font-medium text-[var(--text-secondary)]">
        <button
          type="button"
          onClick={onOpenStats}
          className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{t(uiLanguage, 'nav.stats')}</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{t(uiLanguage, 'nav.settings')}</span>
        </button>
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{t(uiLanguage, 'nav.help')}</span>
        </button>
        <button
          type="button"
          onClick={onOpenMacOS}
          className="inline-flex items-center gap-1.5 text-[var(--brand-gold-text)] hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 cursor-pointer font-semibold"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t(uiLanguage, 'nav.macos')}</span>
        </button>
      </nav>

      {/* Zone 3: Quiet Light/Dark & VI/EN switches */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? t(uiLanguage, 'theme.switchToLight') : t(uiLanguage, 'theme.switchToDark')}
          aria-label={isDark ? t(uiLanguage, 'theme.switchToLight') : t(uiLanguage, 'theme.switchToDark')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors whitespace-nowrap cursor-pointer"
        >
          {isDark ? (
            <Moon className="w-3.5 h-3.5 text-[var(--brand-gold-text)]" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-[var(--brand-gold-text)]" />
          )}
          <span>{isDark ? t(uiLanguage, 'theme.dark') : t(uiLanguage, 'theme.light')}</span>
        </button>

        <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <div
          className="flex items-center gap-0.5 text-xs font-semibold shrink-0"
          role="group"
          aria-label={t(uiLanguage, 'nav.uiLang')}
        >
          <button
            type="button"
            onClick={() => onChangeUiLanguage('vi')}
            className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              uiLanguage === 'vi'
                ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            VI
          </button>
          <button
            type="button"
            onClick={() => onChangeUiLanguage('en')}
            className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              uiLanguage === 'en'
                ? 'bg-[var(--brand-purple)] text-[var(--text-on-purple)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            EN
          </button>
        </div>
      </div>
    </header>
  );
};
