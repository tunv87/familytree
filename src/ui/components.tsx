import { useEffect, useRef, type ReactNode } from 'react';
import { useNav } from '../app/nav';
import { useT } from '../i18n';
import { LangSwitch } from './LangSwitch';

/**
 * Top bar: ← goes to the screen's parent (see app/nav.ts), the title, the screen's own actions,
 * then 🏠 back to the home page (on every screen but the home page — kiểu H2 on the mock).
 */
export function TopBar({
  title,
  onBack,
  right,
  onTitleTap,
  noBack,
  left,
}: {
  title: string;
  noBack?: boolean;
  left?: ReactNode;
  /** replaces the plain "go to parent" (e.g. to ask before leaving a form) */
  onBack?: () => void;
  right?: ReactNode;
  onTitleTap?: () => void;
}) {
  const t = useT();
  const nav = useNav();
  const showHome = nav.parent !== null;
  return (
    <header className="topbar">
      {!noBack && nav.parent !== null ? (
        <button
          className="icon-btn"
          aria-label={t('back')}
          data-testid="nav-back"
          onClick={() => (onBack ? onBack() : nav.up())}
        >
          ⬅️
        </button>
      ) : (
        (left ?? <span style={{ width: 'var(--tap)' }} />)
      )}
      {/* no title (person page: the name is the page's own h1): no empty heading for readers */}
      {title ? <h1 onClick={onTitleTap}>{title}</h1> : <span className="topbar-spacer" />}
      <div className="topbar-actions">
        <LangSwitch />
        {right}
        {showHome && (
          <button
            className="icon-btn"
            aria-label={t('home')}
            data-testid="nav-home"
            onClick={nav.home}
          >
            🏠
          </button>
        )}
      </div>
    </header>
  );
}

export function Card({
  emoji,
  title,
  hint,
  onClick,
  className = '',
  testId,
}: {
  /** an emoji or an icon (ui/icons.tsx) */
  emoji: ReactNode;
  title: string;
  hint?: string;
  onClick: () => void;
  className?: string;
  testId?: string;
}) {
  return (
    <button className={`card ${className}`} data-testid={testId} onClick={onClick}>
      <span className="emoji" aria-hidden>
        {emoji}
      </span>
      <span>
        <div className="title">{title}</div>
        {hint ? <div className="hint">{hint}</div> : null}
      </span>
    </button>
  );
}

export function Modal({
  children,
  onClose,
  className,
}: {
  children: ReactNode;
  onClose?: () => void;
  /** extra class: "compact" for a form that must fit a short laptop screen */
  className?: string;
}) {
  const t = useT();
  // Escape closes the top-most dialog only (a "discard?" box over a form) — Phase 5
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const me = () => close.current?.();
    openModals.push(me);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openModals[openModals.length - 1] === me && close.current) {
        e.preventDefault();
        close.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openModals.splice(openModals.indexOf(me), 1);
    };
  }, []);
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={className ? `modal ${className}` : 'modal'}
        onClick={(e) => e.stopPropagation()}
      >
        {onClose && (
          <button
            type="button"
            className="modal-close"
            aria-label={t('close')}
            data-testid="modal-close"
            onClick={onClose}
          >
            ✕
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

const openModals: (() => void)[] = [];

/** "Discard changes?" confirmation so a stray tap on Back doesn't lose a half-filled form. */
export function DiscardConfirm({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  return (
    <Modal onClose={onCancel}>
      <h2>{t('discardConfirm')}</h2>
      <div className="stack">
        <button className="btn" onClick={onCancel} data-testid="keep-editing">
          ✏️ {t('keepEditing')}
        </button>
        <button className="btn secondary" onClick={onConfirm} data-testid="confirm-discard">
          🗑️ {t('discard')}
        </button>
      </div>
    </Modal>
  );
}
