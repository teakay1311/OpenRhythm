import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { LanguageCode } from '../types/reovan';
import { t } from '../i18n/translations';

interface ModalSheetProps {
  title: string;
  uiLanguage: LanguageCode;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const openDialogs: HTMLElement[] = [];
const focusableSelector = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export function useDialogFocus<Element extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void) {
  const container = useRef<Element>(null);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; }, [onClose]);

  useLayoutEffect(() => {
    const node = container.current;
    if (!open || !node) return;
    const trigger = document.activeElement;
    const previous = openDialogs.at(-1);
    const top = () => openDialogs.at(-1) === node;
    const focusable = () => Array.from(node.querySelectorAll<HTMLElement>(focusableSelector))
      .filter((item) => item.getClientRects().length > 0 && item.tabIndex >= 0);
    openDialogs.push(node);
    node.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (!top()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const items = focusable();
        const index = items.indexOf(document.activeElement as HTMLElement);
        if (index < 0 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
          event.preventDefault();
          (items[event.shiftKey ? items.length - 1 : 0] ?? node).focus();
        }
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (top() && event.target instanceof Node && !node.contains(event.target)) node.focus();
    };
    window.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocus);
    return () => {
      const index = openDialogs.indexOf(node);
      if (index >= 0) openDialogs.splice(index, 1);
      window.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocus);
      if (openDialogs.at(-1) !== previous) return;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
      else previous?.focus();
    };
  }, [open]);

  return container;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  title,
  uiLanguage,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
  footer,
}) => {
  const focusRef = useDialogFocus(true, onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-backdrop)] backdrop-blur-[2px] p-4"
      ref={focusRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] flex flex-col bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-xl shadow-2xl overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(uiLanguage, 'details.close')}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export interface ConfirmDialogAction {
  label: string;
  variant: 'primary' | 'secondary' | 'danger';
  onClick: () => void;
}

interface ConfirmDialogProps {
  title: string;
  body: string;
  onCancel: () => void;
  actions: ConfirmDialogAction[];
  busy?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  title,
  body,
  onCancel,
  actions,
  busy = false,
}) => {
  const focusRef = useDialogFocus(true, () => { if (!busy) onCancel(); });

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-backdrop)] p-4"
      ref={focusRef}
      tabIndex={-1}
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      aria-busy={busy}
    >
      <div className="w-full max-w-md bg-[var(--bg-modal)] border border-[var(--border-strong)] rounded-xl p-6 shadow-2xl">
        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">{title}</h3>
        <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">{body}</p>
        <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
          {actions.map((act, idx) => (
            <button
              key={idx}
              type="button"
              disabled={busy}
              onClick={act.onClick}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                act.variant === 'danger'
                  ? 'bg-[var(--danger)] text-[var(--danger-ink)] hover:opacity-90'
                  : act.variant === 'primary'
                    ? 'bg-[var(--brand-gold)] text-[var(--brand-gold-ink)] hover:bg-[var(--brand-gold-hover)]'
                    : 'bg-[var(--bg-panel-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {act.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

