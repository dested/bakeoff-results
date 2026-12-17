/**
 * The frame every long list shares: a filter box, quick pills, saved views,
 * an export of exactly what is shown, and a footer that adds up the rows.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, changed, inSandbox, useData } from "./api";
import { useKeys } from "./keys";
import { Icon, Modal, toast } from "./ui";
import { download, toCsv, useFitted, type Column, type Sort } from "./table";
import { useOffice } from "./context";

export interface SavedView {
  id: number;
  name: string;
  state: { filters: Record<string, string>; sort: Sort | null };
}

export function useListState(list: string, defaults: Record<string, string>, sortDefault: Sort, initial: Record<string, string>) {
  const { user } = useOffice();
  const storageKey = `hp:${user.id}:${list}`;
  const link = JSON.stringify(initial);
  const [state, setState] = useState<{ filters: Record<string, string>; sort: Sort }>(() => {
    // Following a new link wins. Coming back (to the same link, or to none) finds the list as it was left.
    let kept: any = null;
    if (!inSandbox()) {
      try {
        kept = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      } catch {
        /* a fresh start is fine */
      }
    }
    const linked = Object.keys(initial).length > 0;
    if (linked && !(kept?.link === link && history.state?.seen)) return { filters: { ...defaults, view: "all", ...initial }, sort: sortDefault };
    if (kept) return { filters: { ...defaults, ...kept.filters }, sort: kept.sort ?? sortDefault };
    return { filters: defaults, sort: sortDefault };
  });
  useEffect(() => {
    if (inSandbox()) return;
    // marks this history entry, so that Back to it keeps what was changed since arriving
    history.replaceState({ ...history.state, seen: true }, "");
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ ...state, link }));
    } catch {
      /* private window */
    }
  }, [state, storageKey, link]);
  return {
    filters: state.filters,
    sort: state.sort,
    set: (patch: Record<string, string>) => setState((s) => ({ ...s, filters: { ...s.filters, ...patch } })),
    setSort: (sort: Sort) => setState((s) => ({ ...s, sort })),
    load: (v: SavedView["state"]) => setState({ filters: { ...defaults, ...v.filters }, sort: v.sort ?? sortDefault }),
    reset: () => setState({ filters: defaults, sort: sortDefault }),
    dirty: JSON.stringify(state.filters) !== JSON.stringify(defaults),
  };
}

export function ListToolbar<R>({
  list, state, fitted, columns: given, rows, fileName, placeholder, pills, selects, extra,
}: {
  list: string;
  state: ReturnType<typeof useListState>;
  fitted?: ReturnType<typeof useFitted<R>>;
  columns?: Column<R>[];
  rows: R[];
  fileName: string;
  placeholder: string;
  pills?: [string, string, number?][];
  selects?: ReactNode;
  extra?: ReactNode;
}) {
  const box = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState(false);
  const columns = fitted?.shown ?? given!;
  const saved = useData<SavedView[]>("/api/views").data ?? [];
  const mine = (saved as (SavedView & { list?: string })[]).filter((v) => v.list === list);
  const [naming, setNaming] = useState(false);

  const exportNow = () => {
    download(fileName, toCsv(rows, columns));
    toast(`Exported ${rows.length.toLocaleString("en-US")} rows to ${fileName}.`);
  };
  useKeys((_, key) => {
    if (key === "f") return box.current?.select(), true;
    if (key === "e") return exportNow(), true;
    if (key === "v") return setNaming(true), true;
    if (key === "c" && fitted) return setPicking((v) => !v), true;
    if (key === "Escape" && document.activeElement === box.current) return box.current!.blur(), true;
    if (key === "Enter" && document.activeElement === box.current) return box.current!.blur(), true;
    const n = Number(key);
    if (pills && n >= 1 && n <= Math.min(9, pills.length)) return state.set({ view: pills[n - 1]![0] }), true;
    return false;
  }, 2);

  const forget = async (v: SavedView) => {
    await api("DELETE", `/api/views/${v.id}`);
    changed();
  };

  return (
    <>
      {pills && (
        <div className="toolbar" style={{ marginBottom: 8 }}>
          {pills.map(([key, label, count], i) => (
            <button key={key} data-film={`pill-${key}`} className={`pill${state.filters.view === key ? " on" : ""}`} title={i < 9 ? `Press ${i + 1}` : undefined} onClick={() => state.set({ view: key })}>
              {label}
              {count !== undefined && <small>{count.toLocaleString("en-US")}</small>}
            </button>
          ))}
          {mine.length > 0 && <span className="faint">|</span>}
          {mine.map((v) => (
            <span key={v.id} className="pill" onClick={() => state.load(v.state)} data-film={`view-${v.name}`}>
              ★ {v.name}{" "}
              <span className="faint" title="Forget this view" onClick={(e) => (e.stopPropagation(), void forget(v))}>
                ×
              </span>
            </span>
          ))}
        </div>
      )}
      <div className="toolbar">
        <input ref={box} type="search" data-film="list-filter" style={{ width: 260 }} placeholder={`${placeholder}  (f)`} value={state.filters.q ?? ""} onChange={(e) => state.set({ q: e.target.value })} spellCheck={false} />
        {selects}
        {state.dirty && (
          <button className="btn ghost" onClick={state.reset}>
            Clear
          </button>
        )}
        <span className="right" />
        {extra}
        {fitted && (
          <span style={{ position: "relative" }}>
            <button className="btn ghost" onClick={() => setPicking((v) => !v)} aria-expanded={picking} title="Choose columns (c)">
              Columns{fitted.shown.length < fitted.all.length ? ` ${fitted.shown.length}/${fitted.all.length}` : ""}
            </button>
            {picking && <ColumnPicker fitted={fitted} onClose={() => setPicking(false)} />}
          </span>
        )}
        <button className="btn" data-film="keep-view" onClick={() => setNaming(true)} title="Keep these filters (v)">
          Keep view
        </button>
        <button className="btn" data-film="export" onClick={exportNow} title="Exactly the rows and columns below (e)">
          <Icon name="download" /> Export <span className="muted num">{rows.length.toLocaleString("en-US")}</span>
        </button>
      </div>
      {naming && <NameView list={list} state={state} onClose={() => setNaming(false)} />}
    </>
  );
}

function NameView({ list, state, onClose }: { list: string; state: ReturnType<typeof useListState>; onClose(): void }) {
  const [name, setName] = useState("");
  const save = async () => {
    if (!name.trim()) return;
    try {
      await api("POST", "/api/views", { list, name, state: { filters: state.filters, sort: state.sort } });
      toast(`Kept as “${name.trim()}”.`);
      changed();
      onClose();
    } catch (e) {
      toast((e as Error).message, true);
    }
  };
  useKeys((_, key) => (key === "Enter" || key === "ctrl+enter" ? (void save(), true) : false), 4);
  return (
    <Modal
      title="Keep these filters"
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={save} disabled={!name.trim()}>
          Keep <kbd>↵</kbd>
        </button>
      }
    >
      <label className="field">
        A name you'll recognise
        <input type="text" autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
      </label>
    </Modal>
  );
}

export function Select({ value, onChange, options, label }: { value: string; onChange(v: string): void; options: [string, string][]; label: string }) {
  return (
    <select aria-label={label} data-film={`select-${label}`} value={value} onChange={(e) => onChange(e.target.value)} style={value ? { borderColor: "var(--ink)", fontWeight: 600 } : {}}>
      <option value="">{label}: any</option>
      {options.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  );
}

function ColumnPicker<R>({ fitted, onClose }: { fitted: ReturnType<typeof useFitted<R>>; onClose(): void }) {
  useKeys((_, key) => {
    if (key === "Escape") return onClose(), true;
    const c = fitted.all[Number(key) - 1];
    if (c) return fitted.toggle(c), true;
    return false;
  }, 3);
  return (
    <div className="card" style={{ position: "absolute", right: 0, top: "calc(100% + 4px)", zIndex: 30, padding: "8px 12px", minWidth: 190, boxShadow: "var(--shadow-lg)" }} onMouseLeave={onClose}>
      {fitted.all.map((c, i) => (
        <label key={c.key} className="check" style={{ padding: "2px 0", whiteSpace: "nowrap" }}>
          <input type="checkbox" checked={fitted.on(c)} onChange={() => fitted.toggle(c)} />
          <span className="grow">{c.label || "Filed twice"}</span>
          {i < 9 && <kbd>{i + 1}</kbd>}
        </label>
      ))}
    </div>
  );
}
