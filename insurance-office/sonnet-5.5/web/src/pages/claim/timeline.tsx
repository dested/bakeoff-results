/** Notes people wrote, and the history nobody can rewrite. */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { api, changed, useOnce } from "../../api";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { Icon, cap, money, toast, Link } from "../../ui";
import { fmtDate, fmtDay } from "../../../../shared/format";
import type { ClaimFull } from "../../../../shared/types";

export const fieldName: Record<string, string> = {
  status: "Status", adjusterId: "Adjuster", reserveCents: "Set aside", estimateCents: "Estimate", loss: "Kind of loss",
  lossDate: "Date of loss", place: "Place", story: "What happened", payment: "Payment", recovery: "Money back", note: "Note",
  followUp: "Look again", file: "File", decision: "Decision",
};

export function useHistoryText() {
  const name = useName();
  const { codes } = useOffice();
  return useCallback(
    (field: string, v: unknown): string => {
      if (v === null || v === undefined) return "—";
      if (field === "reserveCents" || field === "estimateCents" || field === "recovery") return money(v as number);
      if (field === "adjusterId") return name(v as string);
      if (field === "loss") return codes.losses[v as string] ?? String(v);
      if (field === "lossDate" || field === "followUp") return fmtDate(v as string);
      if (field === "status" || field === "payment") return cap(String(v));
      return String(v);
    },
    [name, codes],
  );
}

/** Half-written notes, so that looking elsewhere doesn't throw one away. */
const drafts = new Map<string, string>();

export function Notes({ data, box }: { data: ClaimFull; box: React.RefObject<HTMLTextAreaElement | null> }) {
  const { user, today, people } = useOffice();
  const name = useName();
  const draftKey = `${user.id}:${data.claim.id}`;
  const [text, setTextState] = useState(() => drafts.get(draftKey) ?? "");
  const setText = (t: string) => {
    drafts.set(draftKey, t);
    setTextState(t);
  };
  const [all, setAll] = useState(false);
  const once = useOnce();
  const save = () => once(async () => {
    if (!text.trim()) return;
    try {
      await api("POST", `/api/claims/${data.claim.id}/notes`, { text });
      setText("");
      box.current?.blur();
      toast("Note saved.");
      changed();
    } catch (e) {
      toast((e as Error).message, true);
    }
  });
  useKeys((_, key) => (key === "ctrl+enter" && document.activeElement === box.current ? (void save(), true) : false), 2);
  const notes = [...data.notes].reverse();
  const shown = all ? notes : notes.slice(0, 12);
  return (
    <>
      {data.can.note && (
        <div className="composer">
          <textarea ref={box} data-film="note-box" placeholder={`Write a note as ${user.name}…  (n)`} value={text} onChange={(e) => setText(e.target.value)} />
          {text && (
            <div className="row" style={{ justifyContent: "flex-end", marginTop: 4 }}>
              <button className="btn sm primary" data-film="save-note" onClick={save}>
                Save note <kbd>Ctrl ↵</kbd>
              </button>
            </div>
          )}
        </div>
      )}
      <ul className="timeline">
        {shown.map((n) => (
          <li key={n.id}>
            <div className="when">
              {n.at.slice(0, 10) === today ? "Today" : fmtDay(n.at, today)}
              <br />
              {n.at.slice(11, 16)}
            </div>
            <div className={n.at.slice(0, 10) === today ? "fresh" : ""}>
              <div className="who">
                {name(n.by)} {people.find((p) => p.id === n.by)?.role === "INTAKE" && <span className="faint">· intake</span>}
              </div>
              {n.text === null ? (
                <div className="faint">
                  <Icon name="lock" size={12} /> A note about money, not shown to intake.
                </div>
              ) : (
                <div className="text">{n.text}</div>
              )}
            </div>
          </li>
        ))}
        {!shown.length && <li className="muted">No notes yet.</li>}
      </ul>
      {notes.length > shown.length && (
        <p style={{ padding: "0 14px 12px" }}>
          <Link onClick={() => setAll(true)}>Show {notes.length - shown.length} older notes</Link>
        </p>
      )}
    </>
  );
}

export function History({ data }: { data: ClaimFull }) {
  const { today } = useOffice();
  const name = useName();
  const show = useHistoryText();
  const before = useMemo(() => {
    const out: { at: string; text: ReactNode }[] = [{ at: data.claim.reported, text: <>Claim reported</> }];
    for (const p of data.payments ?? []) {
      if (!p.enteredBy || data.history.some((h) => h.detail?.startsWith(p.id))) continue;
      out.push({
        at: p.date,
        text: (
          <>
            {name(p.enteredBy)} entered {p.id}: {money(p.amountCents)} {p.amountCents < 0 ? "from" : "to"} {p.payee}
            {p.signedBy && <>, signed by {name(p.signedBy)}</>}
            {p.status !== "issued" && <> ({p.status === "held" ? "waiting" : "stopped"})</>}
          </>
        ),
      });
    }
    if (data.claim.closed && !data.history.some((h) => h.field === "status" && h.to === "closed")) out.push({ at: data.claim.closed, text: <>Closed</> });
    return out.sort((a, b) => (a.at < b.at ? 1 : -1));
  }, [data, name]);
  return (
    <ul className="timeline">
      {[...data.history].reverse().map((h) => (
        <li key={h.seq}>
          <div className="when">
            {h.at.slice(0, 10) === today ? "Today" : fmtDay(h.at, today)}
            <br />
            {h.at.slice(11, 19)}
          </div>
          <div>
            <div className="who">{name(h.userId)}</div>
            <div>
              <b>{fieldName[h.field] ?? h.field}</b>
              {h.field === "note" ? (
                <span className="muted"> added</span>
              ) : (
                <>
                  : <span className="muted">{show(h.field, h.from)}</span> → <b>{show(h.field, h.to)}</b>
                </>
              )}
              {h.detail && h.detail !== "money" && <div className="muted">{h.detail}</div>}
            </div>
          </div>
        </li>
      ))}
      <li>
        <div />
        <div className="muted" style={{ fontSize: 11.5 }}>
          <Icon name="lock" size={12} /> Every change since the move is kept and chained; nobody can edit it. Older entries below are what the 2004 program recorded.
        </div>
      </li>
      {before.map((b, i) => (
        <li key={i} className="muted">
          <div className="when">{fmtDay(b.at, today)}</div>
          <div>{b.text}</div>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- money
