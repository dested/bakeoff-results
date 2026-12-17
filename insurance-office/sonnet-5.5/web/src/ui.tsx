import { useEffect, useRef, useState, useSyncExternalStore, type AnchorHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { money } from "../../shared/format";
import { useKeys } from "./keys";

export { money };

// ---------------------------------------------------------------- icons (drawn here, no fonts, no CDNs)
const PATHS: Record<string, string> = {
  morning: "M3 17h18M6 17a6 6 0 0 1 12 0M12 4v3M4.6 8.6l2 2M19.4 8.6l-2 2M2 21h20",
  claims: "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6M10 8h2",
  customers: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M16 5.2a3 3 0 0 1 0 5.6M18 15.4c2 .7 3.2 2.2 3.7 4.6",
  policies: "M12 3l8 3v6c0 4.6-3.2 8-8 9-4.8-1-8-4.4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  payments: "M3 6h18v12H3zM3 10h18M7 15h4",
  numbers: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  data: "M12 4l9 16H3zM12 10v4M12 17v.5",
  log: "M12 7v5l3 2M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  check: "M5 12.5l4.5 4.5L19 7",
  cross: "M6 6l12 12M18 6L6 18",
  warn: "M12 4l9 16H3zM12 10v4M12 17v.5",
  download: "M12 3v12M7 10l5 5 5-5M4 20h16",
  sound: "M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4M12 16.8v.2",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4c0 1-1 2-2 2A15 15 0 0 1 3 6c0-1 1-2 2-2z",
  eye: "M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
};
export function Icon({ name, size = 16 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#1d5c49" />
      <path d="M16 4.5l5 7h-2.6l4.3 6h-5v3.2h-3.4v-3.2h-5l4.3-6H11z" fill="#f4f3ee" />
      <path d="M5 24.2c2.2 0 2.2 1.4 4.4 1.4s2.2-1.4 4.4-1.4 2.2 1.4 4.4 1.4 2.2-1.4 4.4-1.4 2.2 1.4 4.4 1.4" fill="none" stroke="#9fd0c0" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const HUES = [158, 204, 28, 262, 340, 96, 186, 12, 228, 130];
export function Avatar({ name, small }: { name: string; small?: boolean }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className={`avatar${small ? " sm" : ""}`} style={{ background: `hsl(${HUES[h % HUES.length]} 38% 36%)` }} title={name}>
      {initials}
    </span>
  );
}

/** "decided" -> "Decided", so what is exported is exactly what is shown. */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const Status = ({ s }: { s: string }) => (
  <span className="status">
    <i className={`dot ${s}`} />
    {cap(s)}
  </span>
);

export function Chip({ tone, children, title }: { tone?: string; children: ReactNode; title?: string }) {
  return (
    <span className={`chip ${tone ?? ""}`} title={title}>
      {children}
    </span>
  );
}

// ---------------------------------------------------------------- dialogs
/** Tab goes round inside the dialog, never out to the page behind it. */
export function keepTabInside(e: ReactKeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return;
  // as the browser does it: of a set of radio buttons, only the chosen one is a stop
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")].filter(
    (el) => !(el as HTMLButtonElement).disabled && !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked),
  );
  if (!all.length) return;
  const i = all.indexOf(document.activeElement as HTMLElement);
  const next = e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : i === all.length - 1 ? 0 : i + 1;
  e.preventDefault();
  all[next]!.focus();
}

export function Modal({ title, onClose, children, footer, wide }: { title: ReactNode; onClose(): void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useKeys((e, key) => {
    if (key === "Escape") {
      onClose();
      return true;
    }
    const at = e.target as HTMLElement;
    // Enter the dialog didn't use stops here too, rather than opening something behind it.
    if (key === "Enter") return "native";
    // Arrows choose between radio buttons and move within date fields.
    if (key.startsWith("Arrow") && at.matches?.('input[type="radio"], input[type="date"], select')) return "native";
    // Keys meant for the page underneath stop here.
    return key.length === 1 || key.startsWith("Arrow");
  }, 3);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current!;
    // A field that asked for focus has it already; otherwise take the first sensible thing.
    if (!el.contains(document.activeElement)) (el.querySelector<HTMLElement>("input, textarea, select, .btn.primary") ?? el).focus();
    return () => before?.focus?.();
  }, []);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? " wide" : ""}`} role="dialog" aria-modal ref={ref} tabIndex={-1} onKeyDown={keepTabInside}>
        <header>
          <h3>{title}</h3>
          <span className="right">
            <kbd>Esc</kbd>
          </span>
        </header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- toasts
interface ToastAction {
  label: string;
  run(): void;
}
let toasts: { id: number; text: string; bad: boolean; action?: ToastAction }[] = [];
let toastId = 0;
const toastListeners = new Set<() => void>();
const push = (next: typeof toasts) => {
  toasts = next;
  toastListeners.forEach((l) => l());
};
export function toast(text: string, bad = false, action?: ToastAction) {
  const id = ++toastId;
  push([...toasts.slice(-3), { id, text, bad, action }]);
  setTimeout(() => push(toasts.filter((t) => t.id !== id)), action ? 15000 : bad ? 6500 : 3600);
}
const drop = (id: number) => push(toasts.filter((t) => t.id !== id));
export function Toasts() {
  const list = useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
  );
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast${t.bad ? " bad" : ""}`}>
          <Icon name={t.bad ? "warn" : "check"} />
          <span>{t.text}</span>
          {t.action && (
            <button
              className="btn sm"
              data-film="toast-action"
              onClick={() => {
                drop(t.id);
                t.action!.run();
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- money in
export function parseMoney(s: string): number | null {
  const t = s.replace(/[$,\s]/g, "");
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
export const moneyText = (cents: number | null | undefined) =>
  cents == null ? "" : (cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });

export function MoneyInput({ value, onChange, autoFocus, label, id }: { value: string; onChange(v: string): void; autoFocus?: boolean; label?: string; id?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.select();
  }, [autoFocus]);
  return (
    <span className="moneyinput">
      <span>$</span>
      <input ref={ref} data-film={id} type="text" inputMode="decimal" value={value} aria-label={label} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

/** Counts up to its value the first time it appears. */
export function useCount(value: number, ms = 600) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current;
    if (a === value) return setShown(value);
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const v = Math.round(a + (value - a) * (1 - Math.pow(1 - p, 3)));
      setShown(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

export const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** Wraps a figure so that a change to it is noticed. */
export function Flash({ value, children }: { value: unknown; children: ReactNode }) {
  const first = useRef(value);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (first.current === value) return;
    first.current = value;
    setN((x) => x + 1);
  }, [value]);
  return (
    <span key={n} className={n ? "flash" : ""}>
      {children}
    </span>
  );
}

/** An in-app link that Tab can reach and Enter can follow. */
export function Link({ onClick, children, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "onClick" | "href"> & { onClick(): void; "data-film"?: string }) {
  return (
    <a
      {...rest}
      href="#"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
    >
      {children}
    </a>
  );
}
