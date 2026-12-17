import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export function Icon({ name, size = 14 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    home: <><path d="M2.5 6.5 7 2.5l4.5 4" /><path d="M3.5 6v5.5h7V6" /></>,
    list: <><path d="M3 4h8M3 7h8M3 10h5" /></>,
    card: <><rect x="2" y="3.5" width="10" height="7" rx="1.5" /><path d="M2 6h10" /></>,
    users: <><circle cx="5.5" cy="5" r="2.2" /><path d="M2 11.5c0-2 1.6-3.3 3.5-3.3s3.5 1.3 3.5 3.3" /><path d="M9.5 3.4a2 1.8 0 0 1 0 3.4M10 8.6c1.5.3 2.5 1.4 2.5 2.9" /></>,
    file: <><path d="M3.5 2.5h5l3 3v6.5h-8z" /><path d="M8.5 2.5v3h3" /></>,
    chart: <><path d="M2.5 11.5h9" /><path d="M4.5 11.5v-4M7 11.5v-7M9.5 11.5v-5" /></>,
    shield: <><path d="M7 2.2 3 4v3.5c0 2.6 1.7 4.6 4 5.3 2.3-.7 4-2.7 4-5.3V4z" /></>,
    search: <><circle cx="6.5" cy="6.5" r="3.6" /><path d="M9.3 9.3 12 12" /></>,
    check: <path d="M3 7.5 5.8 10 11 4.5" />,
    alert: <><path d="M7 2.5 1.8 11.2h10.4z" /><path d="M7 6v2.6M7 9.6v.6" /></>,
    clock: <><circle cx="7" cy="7" r="5" /><path d="M7 4v3.2l2 1.3" /></>,
    plus: <path d="M7 3v8M3 7h8" />,
    x: <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" />,
    chevron: <path d="M5.5 3.5 9 7l-3.5 3.5" />,
    down: <path d="M3.5 5.5 7 9l3.5-3.5" />,
    download: <><path d="M7 2.5v7" /><path d="M4 6.5 7 9.5l3-3" /><path d="M2.5 11.5h9" /></>,
    filter: <path d="M2 3.5h10L8 8.4v3.6l-2 1V8.4z" />,
    lock: <><rect x="3" y="6.5" width="8" height="5.5" rx="1" /><path d="M5 6.5V5a2 2 0 0 1 4 0v1.5" /></>,
    note: <><rect x="2.5" y="2.5" width="9" height="9" rx="1.5" /><path d="M5 6h4M5 8.5h3" /></>,
    money: <><circle cx="7" cy="7" r="4.6" /><path d="M7 4.8v4.4M8.9 6.1c0-.7-.9-1-1.9-1s-1.9.3-1.9 1 .6.9 1.9 1.1 1.9.4 1.9 1.1-.9 1-1.9 1-1.9-.3-1.9-1" /></>,
    grid: <><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" /><rect x="8" y="2.5" width="4.5" height="4.5" rx="1" /><rect x="2.5" y="8" width="4.5" height="4.5" rx="1" /><rect x="8" y="8" width="4.5" height="4.5" rx="1" /></>,
    arrow: <><path d="M8.5 3.5 5 7l3.5 3.5" /></>,
    play: <path d="M4.5 2.8 11 7l-6.5 4.2z" />,
    sound: <><path d="M2.5 5.5h2.4L7.6 3v8L4.9 8.5H2.5z" /><path d="M9.7 5.2a2.8 2.8 0 0 1 0 3.6" /><path d="M11.5 3.5a5.4 5.4 0 0 1 0 7" /></>,
    mute: <><path d="M2.5 5.5h2.4L7.6 3v8L4.9 8.5H2.5z" /><path d="M10 5.8 12.8 8.6M12.8 5.8 10 8.6" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" stroke="currentColor"
      strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] || paths.list}
    </svg>
  );
}

export function Badge({ kind, children }: { kind?: string; children: React.ReactNode }) {
  return <span className={`badge ${kind || 'gray'}`}>{children}</span>;
}

export function Card({ title, actions, children, flush, className = '' }: {
  title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; flush?: boolean; className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title !== undefined && (
        <header className="card-head">
          <h2>{title}</h2>
          <div className="spacer" />
          {actions}
        </header>
      )}
      <div className={`card-body${flush ? ' flush' : ''}`}>{children}</div>
    </section>
  );
}

export function Stat({ k, v, d, tone, onClick }: {
  k: string; v: React.ReactNode; d?: React.ReactNode; tone?: 'alert' | 'warn'; onClick?: () => void;
}) {
  return (
    <div className={`card stat${tone ? ` ${tone}` : ''}${onClick ? ' click' : ''}`} onClick={onClick}
      role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}>
      <div className="k">{k}</div>
      <div className="v money">{v}</div>
      {d !== undefined && <div className="d">{d}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: {
  title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true">
        <header className="modal-head">
          <h3>{title}</h3>
          <div className="spacer" style={{ flex: 1 }} />
          <button className="btn ghost sm" onClick={onClose} aria-label="Close"><Icon name="x" size={13} /></button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

type Toast = { id: number; text: string; kind?: 'ok' | 'err' };
const ToastCtx = createContext<(text: string, kind?: 'ok' | 'err') => void>(() => {});

// while the film is signing out, answers that were already on their way are
// not worth a red box in the corner of the screen
let quiet = false;
export function setQuiet(v: boolean) { quiet = v; }
export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind?: 'ok' | 'err') => {
    if (quiet) return;
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'err' ? 7000 : 3600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind || ''}`}>
            <Icon name={t.kind === 'err' ? 'alert' : 'check'} size={13} />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="big">{title}</div>
      {children}
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="empty"><span className="spin" /> <span className="muted" style={{ marginLeft: 8 }}>{label}…</span></div>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <span className="kbd">{children}</span>;
}
