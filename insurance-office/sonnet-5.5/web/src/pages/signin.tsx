import { useState } from "react";
import type { Person } from "../../../shared/types";
import { fmtDate, money, weekday } from "../../../shared/format";
import { Avatar, Mark, Toasts, plural } from "../ui";
import { useKeys } from "../keys";

export function LakeScene() {
  return (
    <svg className="scene" viewBox="0 0 600 260" preserveAspectRatio="xMidYMax slice" height="260" aria-hidden>
      <path d="M0 118 C70 88 118 96 170 112 C238 70 302 78 360 106 C420 84 500 70 600 104 V260 H0Z" fill="#163238" />
      <g fill="#1d4a42">
        {Array.from({ length: 34 }, (_, i) => {
          const x = 8 + i * 18 + ((i * 7) % 11);
          const h = 26 + ((i * 37) % 34);
          const y = 140 - ((i * 13) % 9);
          return <path key={i} d={`M${x} ${y - h}l${h * 0.19} ${h * 0.34}h-${h * 0.08}l${h * 0.17} ${h * 0.34}h-${h * 0.09}l${h * 0.16} ${h * 0.32}h-${h * 0.7}l${h * 0.16} -${h * 0.32}h-${h * 0.09}l${h * 0.17} -${h * 0.34}h-${h * 0.08}z`} />;
        })}
      </g>
      <rect y="139" width="600" height="121" fill="#123038" />
      <g stroke="#3d6f70" strokeWidth="1.4" strokeLinecap="round" opacity="0.8">
        {Array.from({ length: 40 }, (_, i) => {
          const x = (i * 97) % 580;
          const y = 148 + ((i * 29) % 100);
          return <path key={i} d={`M${x} ${y}h${8 + ((i * 11) % 30)}`} opacity={0.25 + ((i * 7) % 10) / 18} />;
        })}
      </g>
      <path d="M396 178 l64 0 l-12 13 h-44z" fill="#d9e4df" />
      <path d="M426 134 v42 l-28 0z" fill="#f4f3ee" />
      <path d="M429 146 v30 l20 0z" fill="#cfdcd6" />
    </svg>
  );
}

export function SignIn({ people, counts, today, onPick }: { people: Person[]; counts: Record<string, number>; today: string; onPick(id: string): void }) {
  const [typed, setTyped] = useState("");
  const groups: [string, Person[]][] = [
    ...["North Shore", "South Shore", "Harbor"].map(
      (team) => [team, people.filter((p) => p.team === team).sort((a, b) => Number(b.role === "SUPERVISOR") - Number(a.role === "SUPERVISOR"))] as [string, Person[]],
    ),
    ["Intake", people.filter((p) => p.role === "INTAKE")],
    ["Auditors", people.filter((p) => p.role === "AUDITOR")],
  ];
  const match = (p: Person) => !typed || p.name.toLowerCase().split(" ").some((w) => w.startsWith(typed));
  const matches = people.filter((p) => !p.left && match(p));

  useKeys((_, key) => {
    if (key === "Escape") return setTyped(""), true;
    if (key === "Backspace") return setTyped((t) => t.slice(0, -1)), true;
    if (key === "Enter" && typed && matches[0]) return onPick(matches[0].id), true;
    if (/^[a-z]$/i.test(key)) return setTyped((t) => t + key.toLowerCase()), true;
    return false;
  });

  return (
    <div className="signin">
      <section className="lake">
        <div className="row">
          <Mark size={40} />
          <b style={{ fontFamily: "Source Serif", fontSize: 19 }}>Harbor &amp; Pine</b>
        </div>
        <h1>
          {weekday(today)},
          <br />
          {fmtDate(today).slice(0, -5)}
        </h1>
        <p>
          Claims for {plural(counts.customers ?? 0, "customer record")} around the lake. {plural(counts.claims ?? 0, "claim")} and {plural(counts.policies ?? 0, "policy", "policies")} came across from the old program.
        </p>
        <LakeScene />
      </section>
      <section className="who">
        <div className="row" style={{ marginBottom: 18 }}>
          <h1>Who's signing in?</h1>
          <span className="right muted">{typed ? <>typing “{typed}” — <kbd>Enter</kbd></> : "Click, or type a name"}</span>
        </div>
        {groups.map(([title, list]) => (
          <div className="team" key={title}>
            <h2>{title}</h2>
            <div className="people">
              {list.map((p) => (
                <button key={p.id} className="person" data-film={`person-${p.id}`} disabled={!!p.left || !match(p)} onClick={() => onPick(p.id)}>
                  <Avatar name={p.name} />
                  <div className="grow">
                    <b>{p.name}</b>
                    <small>
                      {p.left
                        ? `Left ${fmtDate(p.left)}`
                        : p.role === "ADJUSTER"
                          ? `Adjuster · up to ${money(p.limitCents)}`
                          : p.role === "SUPERVISOR"
                            ? `Supervisor · signs to ${money(p.limitCents)}`
                            : p.role === "INTAKE"
                              ? "Takes the calls"
                              : "Reads everything"}
                    </small>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      <Toasts />
    </div>
  );
}
