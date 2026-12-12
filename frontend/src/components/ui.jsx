import { useEffect, useId, useRef } from 'react';

const paths = {
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm4 5-2.5 5.5L8 16l2.5-5.5L16 8Z',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 0v2m0 3v2m0 3v2',
  grid: 'M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  calendar: 'M4 5h16v16H4V5Zm0 5h16M8 2v6m8-6v6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6',
  logout: 'M9 4H4v16h5m5-13 5 5-5 5m-6-5h13',
  edit: 'm15 4 5 5M4 20l5-1L21 7l-5-5L4 14v6Z',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  filter: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  music:
    'M9 18V5l11-2v13M9 8l11-2M5 17a4 3 0 1 0 0 6 4 3 0 0 0 0-6Zm11-2a4 3 0 1 0 0 6 4 3 0 0 0 0-6Z',
};
export function Icon({ name, size = 20, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name] || paths.ticket} />
    </svg>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <Icon name="ticket" size={22} />
      </span>
      gather<span className="brand-dot">.</span>
    </span>
  );
}
export function Field({ label, children, hint, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ? (
        <select id={id} {...props}>
          {children}
        </select>
      ) : (
        <input id={id} {...props} />
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}
export function ErrorMessage({ children }) {
  return children ? (
    <div className="error-message" role="alert">
      {children}
    </div>
  ) : null;
}
export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name="ticket" size={30} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading-grid" role="status" aria-label="Loading">
      <span className="sr-only">Loading…</span>
      {[1, 2, 3].map((n) => (
        <div className="skeleton-card" key={n}>
          <div />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}
export function Dialog({ title, children, onClose, busy = false }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const previous = document.activeElement;
    const shell = document.getElementById('app-shell');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (shell) shell.inert = true;
    (ref.current.querySelector('input, select, button') || ref.current).focus();
    return () => {
      document.body.style.overflow = overflow;
      if (shell) shell.inert = false;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  function keydown(e) {
    if (e.key === 'Escape' && !busy) onClose();
    if (e.key !== 'Tab') return;
    const elements = [
      ...ref.current.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]',
      ),
    ];
    const first = elements[0],
      last = elements.at(-1);
    if (!elements.length) {
      e.preventDefault();
      return;
    }
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        ref={ref}
        onKeyDown={keydown}
      >
        <header className="modal-heading">
          <div>
            <span className="eyebrow">GATHER EXPERIENCES</span>
            <h2 id={id}>{title}</h2>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close dialog"
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
