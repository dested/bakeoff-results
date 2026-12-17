import { useState } from "react";
import { api, changed, useData } from "../api";
import { useName, useOffice } from "../context";
import { useKeys } from "../keys";
import { go, openClaim } from "../nav";
import { Chip, Icon, Status, money, plural, Modal, toast } from "../ui";
import { fmtDate, fmtDay, shortLoss } from "../../../shared/format";

export function CustomerPage({ id }: { id: string }) {
  const { data, error } = useData<any>(`/api/customers/${id}`);
  const { user, codes, today } = useOffice();
  const name = useName();
  const [editing, setEditing] = useState<any>(null);
  const corrects = user.role !== "AUDITOR";
  const opens = user.role === "INTAKE" || user.role === "SUPERVISOR";
  useKeys((_, key) => {
    if (key === "Escape") return history.length > 1 ? history.back() : go("/customers"), true;
    if (key === "n" && opens) return go(`/new?customer=${id}`), true;
    if (key === "e" && corrects && data) return setEditing(data.records.find((r: any) => r.id === id) ?? data.records[0]), true;
    return false;
  });
  if (error) return <div className="page">{error.message}</div>;
  if (!data) return <div className="page" />;
  const main = data.records.find((r: any) => r.id === id) ?? data.records[0];
  const open = data.claims.filter((c: any) => c.status !== "closed").length;
  const live = data.policies.filter((p: any) => !p.end || p.end >= today);
  return (
    <div className="page">
      <div className="claim-head">
        <button className="btn ghost" onClick={() => history.back()} style={{ marginTop: 6 }}>
          <Icon name="back" />
        </button>
        <div className="grow">
          <div className="id">CUSTOMER {data.records.map((r: any) => r.id).join(" · ")}</div>
          <h1>{main.name}</h1>
          <div className="chips">
            <span className="muted">
              born {main.born} · with us since {data.records[0].since.slice(0, 4)} · {plural(live.length, "live policy", "live policies")} · {plural(open, "open claim")}
            </span>
          </div>
        </div>
        {opens && (
          <button className="btn primary" data-film="new-claim-for" onClick={() => go(`/new?customer=${id}`)}>
            <Icon name="phone" /> New claim <kbd>n</kbd>
          </button>
        )}
      </div>
      {data.findings.map((f: any) => (
        <div key={f.id} className="alert blue" style={{ marginBottom: 8 }}>
          {f.message}
        </div>
      ))}
      <div className="two" style={{ gridTemplateColumns: "minmax(0,1fr) 360px" }}>
        <div className="col">
          <section className="card">
            <header>
              <h2>Policies</h2>
              <span className="right muted">{data.policies.length}</span>
            </header>
            <table className="plain">
              <thead>
                <tr>
                  <th>Policy</th>
                  <th>Insured</th>
                  <th>Covers</th>
                  <th className="r">Limit</th>
                  <th className="r">Deductible</th>
                  <th>Period</th>
                  {opens && <th />}
                </tr>
              </thead>
              <tbody>
                {data.policies.map((p: any) => {
                  const active = p.start <= today && (!p.end || p.end >= today);
                  return (
                    <tr key={p.id} style={active ? {} : { color: "var(--muted)" }}>
                      <td className="num">
                        {p.id.slice(0, -4)}
                        <b>{p.id.slice(-4)}</b>
                      </td>
                      <td>{p.insured}</td>
                      <td>
                        <div className="covers" title={p.covers.map((k: string) => codes.losses[k]).join("\n")}>
                          {p.covers.map((k: string) => (
                            <span key={k} className="chip">
                              {shortLoss(k)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="r num">{money(p.limitCents)}</td>
                      <td className="r num">{money(p.deductibleCents)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {fmtDate(p.start)} – {p.end ? fmtDate(p.end) : "running"}
                        {p.endedBecause && <span className="faint"> · {p.endedBecause}</span>}
                      </td>
                      {opens && (
                        <td className="r">
                          <button className="btn sm" data-film={`claim-on-${p.id}`} onClick={() => go(`/new?policy=${p.id}&customer=${p.customerId}`)}>
                            New claim
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <section className="card">
            <header>
              <h2>Claims</h2>
              <span className="right muted">{data.claims.length}</span>
            </header>
            <table className="plain">
              <tbody>
                {data.claims.map((c: any) => (
                  <tr key={c.id} className={c.canOpen ? "click" : ""} onClick={() => c.canOpen && openClaim(c.id)}>
                    <td className="num">{c.id}</td>
                    <td>{shortLoss(c.loss)}</td>
                    <td className="muted">{fmtDay(c.lossDate, today)}</td>
                    <td>
                      <Status s={c.status} />
                    </td>
                    <td className="muted">{name(c.adjusterId)}</td>
                    <td className="ellipsis muted" style={{ maxWidth: 360 }}>
                      {c.story}
                    </td>
                    <td className="r num">{c.canOpen && c.paidCents != null ? money(c.paidCents) : ""}</td>
                    <td className="r">{!c.covered && <Chip tone="red">Not covered</Chip>}</td>
                  </tr>
                ))}
                {!data.claims.length && (
                  <tr>
                    <td className="muted">No claims yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
        <div className="col">
          {data.records.map((r: any) => (
            <section className="card" key={r.id}>
              <header>
                <h2>{data.records.length > 1 ? `Record ${r.id}` : "Contact"}</h2>
                {corrects && (
                  <span className="right">
                    <button className="btn sm ghost" data-film={`edit-${r.id}`} onClick={() => setEditing(r)}>
                      Correct <kbd>e</kbd>
                    </button>
                  </span>
                )}
              </header>
              <div className="body">
                <dl className="facts">
                  <dt>Name as filed</dt>
                  <dd>{r.nameRaw}</dd>
                  <dt>Phone</dt>
                  <dd className="num">{r.phone}</dd>
                  <dt>Email</dt>
                  <dd>{r.email ?? <span className="faint">none</span>}</dd>
                  <dt>Address</dt>
                  <dd>
                    {r.address}, {r.town}
                  </dd>
                  <dt>Since</dt>
                  <dd>{fmtDate(r.since)}</dd>
                </dl>
              </div>
            </section>
          ))}
          {data.changes.length > 0 && (
            <section className="card">
              <header>
                <h2>Corrected since the move</h2>
              </header>
              <div className="body">
                {data.changes.map((h: any) => (
                  <div key={h.seq} style={{ padding: "3px 0" }}>
                    <span className="muted">
                      {fmtDay(h.at, today)} · {name(h.userId)}
                    </span>
                    <div>
                      {h.field}: <span className="muted">{h.from ?? "—"}</span> → <b>{h.to ?? "—"}</b>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
      {editing && <ContactDialog record={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

const FIELDS = [
  ["name", "Name"],
  ["phone", "Phone"],
  ["email", "E-mail"],
  ["address", "Address"],
  ["town", "Town"],
] as const;

/** What the old program was opened for most: a new number, a new address. */
function ContactDialog({ record, onClose }: { record: any; onClose(): void }) {
  const [was] = useState(record);
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map(([k]) => [k, record[k] ?? ""])));
  const save = async () => {
    const body = Object.fromEntries(FIELDS.filter(([k]) => v[k] !== (was[k] ?? "")).map(([k]) => [k, v[k]]));
    if (!Object.keys(body).length) return onClose();
    try {
      await api("PATCH", `/api/customers/${was.id}`, { ...body, was: Object.fromEntries(Object.keys(body).map((k) => [k, was[k]])) });
      toast("Saved. The change is in the history.");
      changed();
      onClose();
    } catch (e) {
      toast((e as Error).message, true);
      changed();
    }
  };
  useKeys((_, key) => (key === "Enter" || key === "ctrl+enter" ? (void save(), true) : false), 4);
  return (
    <Modal
      title={`Correct ${was.id}`}
      onClose={onClose}
      footer={
        <button className="btn primary" onClick={save}>
          Save <kbd>↵</kbd>
        </button>
      }
    >
      {FIELDS.map(([k, label], i) => (
        <label key={k} className="field">
          {label}
          <input type="text" autoFocus={i === 1} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        </label>
      ))}
    </Modal>
  );
}
