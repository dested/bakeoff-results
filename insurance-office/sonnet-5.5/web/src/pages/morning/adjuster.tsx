import { useEffect, useMemo } from "react";
import { peekAt } from "../../api";
import { useName, useOffice } from "../../context";
import { useKeys } from "../../keys";
import { go, openClaim } from "../../nav";
import { Icon, money, plural, Link } from "../../ui";
import type { ClaimRow } from "../../../../shared/types";
import { Stat, firstName, useCursor, UrgentCard, QueueTable } from "./shared";

export function Adjuster({ data }: { data: { cantWait: ClaimRow[]; rest: ClaimRow[]; unassigned: ClaimRow[]; signed: any[]; handed: { id: string; by: string; customer: string }[] } }) {
  const { user } = useOffice();
  const name = useName();
  const all = useMemo(() => [...data.cantWait, ...data.rest], [data]);
  const { today } = useOffice();
  const groups = useMemo(() => {
    const pick = (f: (c: ClaimRow) => boolean, used: Set<string>) =>
      data.rest.filter((c) => !used.has(c.id) && f(c) && (used.add(c.id), true));
    const used = new Set<string>();
    return [
      ["Call these back", pick((c) => c.chasing, used), "they have been asking"],
      ["In your diary", pick((c) => !!c.followUp && c.followUp <= today, used), "you said you would look today"],
      ["Start these", pick((c) => c.status === "new", used), "still marked new"],
      ["Pay what's owed", pick((c) => c.act === "pay", used), "money still to go out"],
      ["Gone quiet", pick((c) => c.overdue && c.act !== "wait", used), "nothing for over 30 days"],
      ["Decide or get the estimate", pick((c) => c.act === "decide" || c.act === "estimate" || c.act === "duplicate", used)],
      ["Close out", pick((c) => c.act === "close", used), "nothing left to pay"],
      ["Waiting on a signature", pick((c) => c.act === "wait", used), "nothing for you to do yet"],
    ] as [string, ClaimRow[], string?][];
  }, [data, today]);
  const ids = useMemo(() => [...data.cantWait.map((c) => c.id), ...groups.flatMap((g) => g[1].map((c) => c.id))], [data, groups]);
  const cursor = useCursor(ids);
  // the three that can't wait are opened more often than not
  useEffect(() => data.cantWait.forEach((c) => peekAt(c.id)), [data]);
  useKeys((_, key) => {
    const n = ["1", "2", "3"].indexOf(key);
    if (n >= 0 && data.cantWait[n]) return openClaim(data.cantWait[n]!.id, ids), true;
    return false;
  });

  const overdue = all.filter((c) => c.overdue).length;
  const waiting = all.filter((c) => (c.waitingCents ?? 0) > 0).length;
  const toPay = all.filter((c) => c.act === "pay");
  return (
    <div className="page">
      <div className="hello">
        <div>
          <h1>Good morning, {firstName(user.name)}.</h1>
          <p>
            {all.length ? (
              <>
                {plural(all.length, "open claim")}. {all.length > 3 ? "These three can't wait." : "Here they are."}
              </>
            ) : (
              "Nothing of yours is open."
            )}
          </p>
        </div>
        <div className="stats">
          <Stat value={overdue} label="overdue" tone={overdue ? "amber" : undefined} onClick={() => go(`/claims?view=overdue&adjuster=${user.id}`)} />
          <Stat value={toPay.length} label="ready to pay" onClick={() => go(`/claims?view=topay&adjuster=${user.id}`)} />
          <Stat value={waiting} label="awaiting signature" onClick={() => go(`/claims?view=waiting&adjuster=${user.id}`)} />
          <Stat value={all.reduce((s, c) => s + c.reserveCents, 0)} label="set aside" asMoney onClick={() => go("/numbers")} />
        </div>
      </div>

      <div className="urgent">
        {data.cantWait.map((c, i) => (
          <UrgentCard key={c.id} c={c} n={i + 1} on={cursor === c.id} ids={ids} />
        ))}
      </div>

      <div className="two">
        <section className="card">
          <header>
            <h2>Then, in this order</h2>
            <span className="right muted">
              <kbd>j</kbd> <kbd>k</kbd> <kbd>↵</kbd>
            </span>
          </header>
          <QueueTable groups={groups} cursor={cursor} ids={ids} />
          {!data.rest.length && <div className="body muted">That's everything.</div>}
        </section>
        <div className="col">
          {data.handed.length > 0 && (
            <section className="card">
              <header>
                <h2>Handed to you today</h2>
                <span className="right muted">{data.handed.length}</span>
              </header>
              <div className="body">
                {data.handed.slice(0, 8).map((h) => (
                  <div key={h.id} className="row" style={{ padding: "3px 0" }}>
                    <Link className="num" onClick={() => openClaim(h.id)}>
                      {h.id}
                    </Link>
                    <span className="grow ellipsis">{h.customer}</span>
                    <span className="muted">by {name(h.by).split(" ")[0]}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {data.signed.length > 0 && (
            <section className="card">
              <header>
                <h2>Signed for you today</h2>
              </header>
              <div className="body">
                {data.signed.map((s) => (
                  <div key={s.id} className="row" style={{ padding: "4px 0" }}>
                    <span style={{ color: "var(--pine)" }}>
                      <Icon name="check" />
                    </span>
                    <span className="grow ellipsis">
                      <Link onClick={() => openClaim(s.claimId)}>{s.claimId}</Link> · {name(s.signedBy)}
                    </span>
                    <b className="num">{money(s.amountCents)}</b>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="card">
            <header>
              <h2>New in {user.team}, not handed out</h2>
              <span className="right muted">{data.unassigned.length}</span>
            </header>
            <div className="body">
              {data.unassigned.slice(0, 8).map((c) => (
                <div key={c.id} className="row" style={{ padding: "3px 0" }}>
                  <Link onClick={() => openClaim(c.id)} className="num">
                    {c.id}
                  </Link>
                  <span className="grow ellipsis">{c.customer}</span>
                  <span className="muted num">{c.ageDays} d</span>
                </div>
              ))}
              {!data.unassigned.length && <span className="muted">All handed out.</span>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- supervisor
