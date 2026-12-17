import { useEffect, useState, type ReactNode } from "react";
import { peekAt } from "../../api";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { go, openClaim, trail } from "../../nav";
import { Chip, Icon, money, useCount, Link } from "../../ui";
import { fmtDay } from "../../../../shared/format";
import type { ClaimRow } from "../../../../shared/types";

export function Stat({ value, label, onClick, asMoney, tone }: { value: number; label: string; onClick?: () => void; asMoney?: boolean; tone?: string }) {
  const n = useCount(value);
  return (
    <button className="stat" onClick={onClick}>
      <b className={tone ? `tone-${tone}` : ""}>{asMoney ? money(Math.round(n / 100) * 100) : n.toLocaleString("en-US")}</b>
      <span>{label}</span>
    </button>
  );
}

export const firstName = (n: string) => n.split(" ")[0];

/** j/k over a list of claim ids; Enter opens. */
export function useCursor(ids: string[], enabled = true) {
  // come back to the claim just looked at
  const [at, setAt] = useState(() => Math.max(0, ids.indexOf(trail.last)));
  const i = Math.min(at, Math.max(0, ids.length - 1));
  const current = ids[i];
  useEffect(() => void (current && peekAt(current)), [current]);
  useKeys((_, key) => {
    if (!enabled) return false;
    if (key === "j" || key === "ArrowDown" || key === "k" || key === "ArrowUp") {
      const n = Math.max(0, Math.min(ids.length - 1, i + (key === "j" || key === "ArrowDown" ? 1 : -1)));
      setAt(n);
      document.querySelector(`[data-cursor="${ids[n]}"]`)?.scrollIntoView({ block: "nearest" });
      return true;
    }
    if (key === "Enter" && ids[i]) return openClaim(ids[i]!, ids), true;
    return false;
  });
  return ids[i];
}

export function UrgentCard({ c, n, on, ids }: { c: ClaimRow & { story?: string }; n: number; on: boolean; ids: string[] }) {
  const { codes, today } = useOffice();
  return (
    <article className={on ? "cursor" : ""} data-film={`urgent-${c.id}`} data-cursor={c.id} onMouseMove={() => peekAt(c.id)} onClick={() => openClaim(c.id, ids)}>
      <div className={`why ${c.tone}`}>
        <span className="n">{n}</span>
        <span className="ellipsis">{c.why || c.next}</span>
      </div>
      <div className="inner">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="who ellipsis">{c.customer}</span>
          <span className="muted num">{c.id}</span>
        </div>
        <div className="row wrap">
          <b className="ellipsis" style={{ fontWeight: 600 }}>{codes.losses[c.loss]}</b>
          {!c.covered && <Chip tone="red">Not covered</Chip>}
        </div>
        <div className="story">{c.story}</div>
        <div className="facts">
          <span>
            Loss <b>{fmtDay(c.lossDate, today)}</b>
          </span>
          <span>
            Set aside <b>{money(c.reserveCents)}</b>
          </span>
          <span>
            Quiet <b>{c.silentDays === 0 ? "today" : `${c.silentDays} d`}</b>
          </span>
        </div>
        <div className="do">
          <Icon name="arrow" />
          <span className="ellipsis">{c.next}</span>
          <kbd className="right">{n}</kbd>
        </div>
      </div>
    </article>
  );
}

export function QueueTable({ rows, cursor, ids, showAdjuster, groups }: { rows?: ClaimRow[]; groups?: [string, ClaimRow[], string?][]; cursor?: string; ids: string[]; showAdjuster?: boolean }) {
  const { codes } = useOffice();
  const name = useName();
  const body = groups ?? [["", rows ?? []] as [string, ClaimRow[]]];
  const cols = showAdjuster ? 7 : 6;
  return (
    <table className="plain" style={{ tableLayout: "fixed" }}>
      <colgroup>
        <col style={{ width: 82 }} />
        <col style={{ width: "19%" }} />
        <col style={{ width: "19%" }} />
        {showAdjuster && <col style={{ width: "13%" }} />}
        <col />
        <col style={{ width: 92 }} />
        <col style={{ width: 62 }} />
      </colgroup>
      <tbody>
        {body.map(([title, list, hint]) =>
          list.length ? (
            <Rows key={title} title={title} hint={hint} cols={cols}>
              {list.map((c) => (
                <tr key={c.id} data-cursor={c.id} data-film={`q-${c.id}`} className={`click${cursor === c.id ? " cursor" : ""}`} onMouseMove={() => peekAt(c.id)} onClick={() => openClaim(c.id, ids)}>
                  <td className="num muted">{c.id}</td>
                  <td className="ellipsis">{c.customer}</td>
                  <td className="ellipsis muted">{codes.losses[c.loss]}</td>
                  {showAdjuster && <td className="ellipsis">{name(c.adjusterId)}</td>}
                  <td className="ellipsis" title={c.why || c.next}>
                    <span className={c.tone === "red" ? "tone-red" : ""}>{c.why || c.next}</span>
                  </td>
                  <td className="r num">{c.reserveCents ? money(Math.round(c.reserveCents / 100) * 100) : <span className="faint">—</span>}</td>
                  <td className="r num muted" title={`${c.ageDays} days since it was reported`}>
                    {c.ageDays} d
                  </td>
                </tr>
              ))}
            </Rows>
          ) : null,
        )}
      </tbody>
    </table>
  );
}

function Rows({ title, hint, cols, children }: { title: string; hint?: string; cols: number; children: ReactNode }) {
  return (
    <>
      {title && (
        <tr className="section-row">
          <td colSpan={cols}>
            {title} {hint && <span className="muted" style={{ fontWeight: 500 }}>· {hint}</span>}
          </td>
        </tr>
      )}
      {children}
    </>
  );
}

/** Each under the signer's limit, together over it. Not against the rules; worth a look. */
export function Splits({ rows }: { rows: { claimId: string; enteredBy: string; n: number; totalCents: number; limitCents: number }[] }) {
  const name = useName();
  return (
    <section className="card">
      <header>
        <h2>Under the limit one by one, over it together</h2>
        <Chip tone="amber">{rows.length}</Chip>
      </header>
      <table className="plain">
        <tbody>
          {rows.map((r) => (
            <tr key={r.claimId + r.enteredBy} className="click" onClick={() => openClaim(r.claimId)}>
              <td className="num muted">{r.claimId}</td>
              <td>{name(r.enteredBy)}</td>
              <td>
                {r.n} payments, {money(r.totalCents)} in all
              </td>
              <td className="r muted">signs alone to {money(r.limitCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** A number that opens the rows it counts. */
export function Figure({ to, tone, children }: { to: string; tone?: string; children: ReactNode }) {
  return (
    <td className="r num">
      <Link className={`figure ${tone ?? ""}`} onClick={() => go(to)}>
        {children}
      </Link>
    </td>
  );
}

export const FINDING_TITLES: Record<string, [string, "red" | "amber" | "blue"]> = {
  paid_outside_cover: ["Paid on a claim the policy didn't cover", "red"],
  paid_over_limit: ["Paid past the policy limit", "red"],
  orphan_payment: ["Payment with no claim", "red"],
  duplicate_claim: ["Possibly the same loss, opened twice", "red"],
  reserve_uncovered: ["Money set aside on an uncovered claim", "amber"],
  adjuster_left: ["Open claim with an adjuster who has left", "amber"],
  closed_reserve: ["Closed claim still showing money set aside", "amber"],
  recovered_over_paid: ["More came back than was paid", "blue"],
  duplicate_customer: ["Same person on two customer numbers", "blue"],
  outside_period: ["Loss outside the policy period", "blue"],
  not_covered_kind: ["Kind of loss not on the policy", "blue"],
};
