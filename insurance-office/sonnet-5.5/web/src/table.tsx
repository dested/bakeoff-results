/**
 * The grid behind every long list: only the rows on screen are drawn, the keyboard
 * does everything, and the export is built from the very same rows and columns.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useKeys } from "./keys";
import { Icon } from "./ui";

export interface Column<R> {
  key: string;
  label: string;
  width: string;
  right?: boolean;
  /** Left off when the window is narrower than this, on screen and in the export alike. */
  from?: number;
  /** What is written in the cell, and in the export. */
  text(r: R): string;
  sort?(r: R): string | number;
  render?(r: R): ReactNode;
}

const widthListeners = (l: () => void) => {
  window.addEventListener("resize", l);
  return () => window.removeEventListener("resize", l);
};
/**
 * The columns on screen: those there is room for, plus or minus what this person
 * has chosen. Screen and export both use this list.
 */
export function useFitted<R>(columns: Column<R>[], list: string) {
  const width = useSyncExternalStore(widthListeners, () => window.innerWidth);
  const store = `hp:columns:${list}`;
  const [choice, setChoice] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(store) ?? "{}");
    } catch {
      return {};
    }
  });
  const on = (c: Column<R>) => choice[c.key] ?? (!c.from || width >= c.from);
  const shown = useMemo(() => columns.filter(on), [columns, width, choice]);
  const toggle = (c: Column<R>) => {
    const next = { ...choice, [c.key]: !on(c) };
    setChoice(next);
    try {
      localStorage.setItem(store, JSON.stringify(next));
    } catch {
      /* a private window keeps the choice until it closes */
    }
  };
  return { shown, all: columns, on, toggle };
}

export interface Sort {
  key: string;
  dir: 1 | -1;
}

/** One collator for every sort: making one per comparison is what makes sorting slow. */
const collator = new Intl.Collator("en", { numeric: true });

export function useSorted<R>(rows: R[], columns: Column<R>[], sort: Sort | null) {
  return useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const get = col.sort ?? col.text;
    const keyed = rows.map((r, i) => ({ r, k: get(r), i }));
    keyed.sort((a, b) => {
      const d = typeof a.k === "number" && typeof b.k === "number" ? a.k - b.k : collator.compare(String(a.k), String(b.k));
      return d * sort!.dir || a.i - b.i;
    });
    return keyed.map((x) => x.r);
  }, [rows, columns, sort]);
}

export function toCsv<R>(rows: R[], columns: Column<R>[]): string {
  const cell = (s: string) => {
    const safe = /^[=+@\t\r]|^-(?![\d$])/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [columns.map((c) => cell(c.label)).join(","), ...rows.map((r) => columns.map((c) => cell(c.text(r))).join(","))].join("\r\n") + "\r\n";
}

export function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ROW = 34;
/** Where each list was left, so coming back from a claim lands on the same row. */
const places = new Map<string, { key?: string; cursor: number; top: number }>();

export function DataTable<R>({
  rows, columns, rowId, sort, onSort, onOpen, selected, onSelected, footer, empty, rowClass, resetKey, place,
}: {
  rows: R[];
  columns: Column<R>[];
  rowId(r: R): string;
  sort: Sort | null;
  onSort(s: Sort): void;
  onOpen?(r: R): void;
  selected?: Set<string>;
  onSelected?(s: Set<string>): void;
  footer?: ReactNode;
  empty?: ReactNode;
  rowClass?(r: R): string;
  /** When this changes (a new filter) the cursor goes back to the top. */
  resetKey?: string;
  /** A name under which to remember the cursor and scroll position. */
  place?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [saved] = useState(() => {
    const p = place ? places.get(place) : undefined;
    return p && p.key === resetKey ? p : undefined;
  });
  const [top, setTop] = useState(saved?.top ?? 0);
  const [height, setHeight] = useState(600);
  const [cursor, setCursorState] = useState(saved?.cursor ?? 0);
  const anchor = useRef(saved?.cursor ?? 0);
  // Keys can arrive faster than the screen redraws, so the cursor and the selection are also kept here.
  const here = useRef(saved?.cursor ?? 0);
  const keep = () => {
    if (place && scroller.current) places.set(place, { key: resetKey, cursor: here.current, top: scroller.current.scrollTop });
  };
  const setCursor = (i: number, extending = false) => {
    here.current = i;
    cursorId.current = rows[i] ? rowId(rows[i]!) : null;
    if (!extending) {
      anchor.current = i;
      anchorId.current = cursorId.current;
    }
    setCursorState(i);
    keep();
  };
  const picks = useRef(selected ?? new Set<string>());
  picks.current = selected ?? picks.current;
  const select = (next: Set<string>) => {
    picks.current = next;
    onSelected?.(next);
  };
  // which row the cursor and the start of a range are on, so that sorting and refreshing don't move them
  const cursorId = useRef<string | null>(null);
  const anchorId = useRef<string | null>(null);
  const find = (id: string | null, fallback: number) => {
    const i = id === null ? -1 : rows.findIndex((r) => rowId(r) === id);
    return i >= 0 ? i : Math.min(fallback, Math.max(0, rows.length - 1));
  };
  const at = find(cursorId.current, cursor);

  useLayoutEffect(() => {
    const el = scroller.current!;
    const measure = () => setHeight(el.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // put the list back where it was, once there are rows to scroll to
  const restored = useRef(!saved);
  useLayoutEffect(() => {
    if (restored.current || !rows.length) return;
    restored.current = true;
    if (scroller.current) scroller.current.scrollTop = saved!.top;
  }, [rows.length]);

  const filteredBy = useRef(resetKey);
  useEffect(() => {
    if (filteredBy.current === resetKey) return;
    filteredBy.current = resetKey;
    setCursor(0);
    cursorId.current = anchorId.current = null;
    scroller.current?.scrollTo({ top: 0 });
  }, [resetKey]);

  const reveal = (i: number) => {
    const el = scroller.current!;
    const y = i * ROW;
    if (y < el.scrollTop) el.scrollTop = y;
    else if (y + ROW > el.scrollTop + el.clientHeight - 31) el.scrollTop = y + ROW - el.clientHeight + 31;
  };
  const move = (to: number, extending = false) => {
    const i = Math.max(0, Math.min(rows.length - 1, to));
    setCursor(i, extending);
    reveal(i);
    return i;
  };
  const toggle = (i: number) => {
    if (!onSelected || !rows[i]) return;
    const next = new Set(picks.current);
    const id = rowId(rows[i]!);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    select(next);
    anchor.current = i;
    anchorId.current = id;
  };
  const range = (to: number) => {
    if (!onSelected) return;
    const next = new Set(picks.current);
    const from = find(anchorId.current, anchor.current);
    const [a, b] = [Math.min(from, to), Math.max(from, to)];
    for (let i = a; i <= b; i++) if (rows[i]) next.add(rowId(rows[i]!));
    select(next);
  };

  useKeys((_, key) => {
    const at = find(cursorId.current, here.current);
    const page = Math.max(1, Math.floor(height / ROW) - 2);
    if (key === "j" || key === "ArrowDown") return move(at + 1), true;
    if (key === "k" || key === "ArrowUp") return move(at - 1), true;
    if (key === "J" || key === "shift+ArrowDown") {
      range(move(at + 1, true));
      return true;
    }
    if (key === "K" || key === "shift+ArrowUp") {
      range(move(at - 1, true));
      return true;
    }
    if (key === "PageDown") return move(at + page), true;
    if (key === "PageUp") return move(at - page), true;
    if (key === "Home") return move(0), true;
    if (key === "End") return move(rows.length - 1), true;
    if (key === "Enter" && onOpen && rows[at]) return onOpen(rows[at]!), true;
    if (key === "x" && onSelected) return toggle(at), true;
    if (key === "ctrl+a" && onSelected) return select(new Set(rows.map(rowId))), true;
    if (key === "Escape" && picks.current.size) return select(new Set()), true;
    return false;
  }, 1);

  const template = (onSelected ? "38px " : "") + columns.map((c) => c.width).join(" ");
  // The least the columns can be squeezed to; below that the grid scrolls sideways.
  const narrowest = (onSelected ? 38 : 0) + columns.reduce((s, c) => s + parseInt(c.width.replace("minmax(", ""), 10), 0);
  const from = Math.max(0, Math.floor(top / ROW) - 8);
  const to = Math.min(rows.length, Math.ceil((top + height) / ROW) + 8);
  const allPicked = !!onSelected && rows.length > 0 && rows.every((r) => selected!.has(rowId(r)));

  return (
    <div className="grid-wrap">
      <div className="grid-scroll" ref={scroller} onScroll={(e) => {
          setTop(e.currentTarget.scrollTop);
          if (restored.current) keep();
        }} role="grid" aria-rowcount={rows.length}>
        <div className="grid-head" style={{ gridTemplateColumns: template, minWidth: narrowest }} role="row">
          {onSelected && (
            <div style={{ paddingLeft: 12 }}>
              <span className={`box${allPicked ? " on" : ""}`} data-film="select-all" onClick={() => onSelected(allPicked ? new Set() : new Set(rows.map(rowId)))}>
                {allPicked && <Icon name="check" size={11} />}
              </span>
            </div>
          )}
          {columns.map((c) => (
            <button
              key={c.key}
              className={`${c.right ? "r" : ""}${sort?.key === c.key ? " on" : ""}`}
              onClick={() => onSort({ key: c.key, dir: sort?.key === c.key ? (-sort.dir as 1 | -1) : c.right ? -1 : 1 })}
            >
              {c.label}
              {sort?.key === c.key && (sort.dir === 1 ? " ↑" : " ↓")}
            </button>
          ))}
        </div>
        <div style={{ height: rows.length * ROW, position: "relative", minWidth: narrowest }}>
          {rows.slice(from, to).map((r, n) => {
            const i = from + n;
            const id = rowId(r);
            const picked = selected?.has(id);
            return (
              <div
                key={id}
                role="row"
                data-row={id}
                className={`grid-row${i === at ? " cursor" : ""}${picked ? " picked" : ""} ${rowClass?.(r) ?? ""}`}
                style={{ top: i * ROW, gridTemplateColumns: template }}
                onClick={(e) => {
                  setCursor(i, e.shiftKey);
                  if (e.shiftKey) return range(i);
                  if (e.ctrlKey || e.metaKey) return toggle(i);
                  onOpen?.(r);
                }}
              >
                {onSelected && (
                  <div
                    style={{ paddingLeft: 12 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCursor(i, e.shiftKey);
                      if (e.shiftKey) range(i);
                      else toggle(i);
                    }}
                  >
                    <span className={`box${picked ? " on" : ""}`} data-film={`box-${id}`}>
                      {picked && <Icon name="check" size={11} />}
                    </span>
                  </div>
                )}
                {columns.map((c) => (
                  <div key={c.key} className={c.right ? "r num" : ""} role="gridcell" title={c.width.includes("fr") ? c.text(r) : undefined}>
                    {c.render ? c.render(r) : c.text(r)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        {!rows.length && <div className="grid-empty">{empty ?? "Nothing matches."}</div>}
      </div>
      {footer && <div className="grid-foot">{footer}</div>}
    </div>
  );
}
