import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FRIENDS, YOU_ID, friendById, pick, displayName } from "@/data/friends";
import { isPettyEnough, MAX_TEXT } from "@/kindness";

export { YOU_ID };

export type EvidenceKind = "photo" | "drawing" | "text";
export interface Evidence {
  kind: EvidenceKind;
  uri?: string;
  svg?: string; // serialized strokes
  text?: string;
}
export type Plea = "guilty" | "not_guilty" | "chaos";
export type Verdict = "guilty" | "not_guilty";
export interface Vote {
  voter: string;
  vote: Verdict;
  comment: string;
}
export type CaseStatus =
  | "awaiting_plea"
  | "in_trial"
  | "verdict"
  | "appealed"
  | "served"
  | "dismissed";

export interface Case {
  id: string;
  plaintiff: string;
  defendant: string;
  charge: string;
  category: string;
  details: string;
  evidence: Evidence;
  createdAt: number;
  status: CaseStatus;
  plea?: Plea;
  pleaLine?: string;
  jury: Vote[];
  verdict?: Verdict;
  sentence?: string;
  fine?: number;
  severity?: number;
  servedAt?: number;
  appeals: number;
  followUps: { from: string; text: string; at: number; done: boolean }[];
  history: { at: number; text: string }[];
}

interface State {
  ready: boolean;
  cases: Case[];
  grudges: Record<string, string[]>;
  lastVisit: number;
}

interface Store extends State {
  fileCase: (defendant: string, charge: string, category: string, details: string, evidence: Evidence) => { ok: true; id: string } | { ok: false; reason: string };
  getCase: (id: string) => Case | undefined;
  setPlea: (id: string, plea: Plea, line?: string) => void;
  startTrial: (id: string) => void;
  addVote: (id: string, v: Vote) => void;
  setVerdict: (id: string, verdict: Verdict, sentence: string, fine: number, severity: number) => void;
  appeal: (id: string) => void;
  serve: (id: string) => void;
  confirmFollowUp: (id: string, idx: number) => void;
  burnCase: (id: string) => void;
  nudge: (id: string) => void;
  resetWorld: () => void;
}

const KEY = "petty-court-v1";
const StoreCtx = createContext<Store | null>(null);

export const useStore = () => {
  const s = useContext(StoreCtx);
  if (!s) throw new Error("no store");
  return s;
};

const newId = () =>
  "c" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

const log = (c: Case, text: string): Case => ({
  ...c,
  history: [...c.history, { at: Date.now(), text }],
});

function seedGrudges(): Record<string, string[]> {
  const g: Record<string, string[]> = { [YOU_ID]: [] };
  for (const f of FRIENDS) g[f.id] = [];
  return g;
}

// Simulated friends: they file cases while you're away and remember grudges.
function spawnIncoming(cases: Case[], grudges: Record<string, string[]>, now: number): { cases: Case[]; grudges: Record<string, string[]> } {
  const g = { ...grudges };
  let out = [...cases];
  const openAgainstYou = out.filter((c) => c.defendant === YOU_ID && c.status !== "served" && c.status !== "dismissed").length;
  const candidates = FRIENDS.filter((f) => !out.some((c) => c.plaintiff === f.id && c.status !== "served" && c.status !== "dismissed"));
  const n = openAgainstYou === 0 ? 1 : Math.random() < 0.25 ? 1 : 0;
  for (let i = 0; i < n && candidates.length; i++) {
    const f = pick(candidates.filter((c) => !out.some((x) => x.plaintiff === c.id && x.status === "awaiting_plea")));
    if (!f) break;
    const gr = pick(f.grievances);
    const agoH = 2 + Math.floor(Math.random() * 46);
    const c: Case = {
      id: newId(),
      plaintiff: f.id,
      defendant: YOU_ID,
      charge: gr.charge,
      category: "custom",
      details: gr.details,
      evidence: { kind: "text", text: gr.evidence },
      createdAt: now - agoH * 3600 * 1000,
      status: "awaiting_plea",
      jury: [],
      appeals: 0,
      followUps: [],
      history: [
        { at: now - agoH * 3600 * 1000, text: `${f.name} filed a case against you (${agoH}h ago).` },
        { at: now, text: "It was waiting for you when you opened the app." },
      ],
    };
    out = [c, ...out];
    g[f.id] = [...(g[f.id] ?? []), gr.charge];
  }
  return { cases: out, grudges: g };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({ ready: false, cases: [], grudges: seedGrudges(), lastVisit: Date.now() });
  const stateRef = useRef(state);
  stateRef.current = state;

  const persist = useCallback((s: State) => {
    AsyncStorage.setItem(KEY, JSON.stringify({ cases: s.cases, grudges: s.grudges, lastVisit: s.lastVisit })).catch(() => {});
  }, []);

  const update = useCallback((fn: (s: State) => State) => {
    setState((prev) => {
      const next = fn(prev);
      persist(next);
      return next;
    });
  }, [persist]);

  useEffect(() => {
    (async () => {
      let s: State | null = null;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const p = JSON.parse(raw);
          s = { ready: true, cases: p.cases ?? [], grudges: { ...seedGrudges(), ...(p.grudges ?? {}) }, lastVisit: p.lastVisit ?? Date.now() };
        }
      } catch {}
      let fresh = false;
      if (!s) {
        s = { ready: true, cases: [], grudges: seedGrudges(), lastVisit: Date.now() };
        fresh = true;
      }
      const now = Date.now();
      const awayMin = fresh ? 9999 : s.lastVisit ? (now - s.lastVisit) / 60000 : 0;
      if (awayMin > 20) {
        const spawned = spawnIncoming(s.cases, s.grudges, now);
        s = { ...s, cases: spawned.cases, grudges: spawned.grudges, lastVisit: now };
      } else {
        s = { ...s, lastVisit: now };
      }
      setState(s);
      persist(s);
    })();
  }, [persist]);

  const fileCase = useCallback((defendant: string, charge: string, category: string, details: string, evidence: Evidence) => {
    const all = [charge, details, evidence.text ?? ""].join(" ");
    if (!isPettyEnough(all)) return { ok: false as const, reason: "mean" };
    if (!charge.trim()) return { ok: false as const, reason: "no charge" };
    if (!details.trim() && evidence.kind === "text" && !evidence.text?.trim())
      return { ok: false as const, reason: "no details" };
    const id = newId();
    const c: Case = {
      id,
      plaintiff: YOU_ID,
      defendant,
      charge: charge.trim().slice(0, 60),
      category,
      details: details.trim().slice(0, MAX_TEXT),
      evidence: { ...evidence, text: evidence.text?.slice(0, MAX_TEXT) },
      createdAt: Date.now(),
      status: "awaiting_plea",
      jury: [],
      appeals: 0,
      followUps: [],
      history: [{ at: Date.now(), text: `You filed a case against ${displayName(defendant)}: “${charge.trim().slice(0, 60)}”.` }],
    };
    update((s) => ({ ...s, cases: [c, ...s.cases] }));
    return { ok: true as const, id };
  }, [update]);

  const getCase = useCallback((id: string) => stateRef.current.cases.find((c) => c.id === id), []);

  const mutateCase = useCallback((id: string, fn: (c: Case) => Case) => {
    update((s) => ({ ...s, cases: s.cases.map((c) => (c.id === id ? fn(c) : c)) }));
  }, [update]);

  const setPlea = useCallback((id: string, plea: Plea, line?: string) => {
    mutateCase(id, (c) => log({ ...c, plea, pleaLine: line, status: "in_trial" }, `Plea entered: ${plea === "guilty" ? "GUILTY" : plea === "not_guilty" ? "NOT GUILTY" : "CHAOS"}.`));
  }, [mutateCase]);

  const startTrial = useCallback((id: string) => {
    mutateCase(id, (c) => log({ ...c, status: "in_trial" }, "The court is now in session."));
  }, [mutateCase]);

  const addVote = useCallback((id: string, v: Vote) => {
    mutateCase(id, (c) => ({ ...c, jury: [...c.jury, v] }));
  }, [mutateCase]);

  const setVerdict = useCallback((id: string, verdict: Verdict, sentence: string, fine: number, severity: number) => {
    mutateCase(id, (c) =>
      log(
        { ...c, verdict, sentence, fine, severity, status: "verdict" as CaseStatus },
        verdict === "guilty" ? "Verdict: GUILTY. Sentence passed." : "Verdict: NOT GUILTY. Case dismissed."
      )
    );
    if (verdict === "guilty") {
      const c = stateRef.current.cases.find((x) => x.id === id);
      if (c) {
        update((s) => ({
          ...s,
          grudges: { ...s.grudges, [c.defendant]: [...new Set([...(s.grudges[c.defendant] ?? []), c.charge])] },
        }));
      }
    }
  }, [mutateCase, update]);

  const appeal = useCallback((id: string) => {
    mutateCase(id, (c) => log({ ...c, status: "appealed", appeals: c.appeals + 1, jury: [], verdict: undefined, sentence: undefined }, "APPEAL FILED. The court will hear it again. Careful — appeals can backfire."));
  }, [mutateCase]);

  const serve = useCallback((id: string) => {
    mutateCase(id, (c) => {
      const from = c.plaintiff === YOU_ID ? c.defendant : c.plaintiff;
      const f = friendById(from) ?? FRIENDS[0];
      const text = pick([
        `Did ${displayName(c.defendant)} actually do it? The jury is watching. 👀`,
        `Follow-up: I heard ${displayName(c.defendant)} completed the sentence. Confirm?`,
        `The group wants proof that the sentence was served. Confirm it's done.`,
      ]);
      return log(
        { ...c, status: "served", servedAt: Date.now(), followUps: [...c.followUps, { from: f.id, text, at: Date.now(), done: false }] },
        `Sentence served by ${displayName(c.defendant)}. Follow-up scheduled.`
      );
    });
  }, [mutateCase]);

  const confirmFollowUp = useCallback((id: string, idx: number) => {
    mutateCase(id, (c) =>
      log(
        { ...c, followUps: c.followUps.map((f, i) => (i === idx ? { ...f, done: true } : f)) },
        "Follow-up confirmed: the sentence was really served. Grudge settled."
      )
    );
    update((s) => {
      const c = s.cases.find((x) => x.id === id);
      if (!c) return s;
      return {
        ...s,
        grudges: { ...s.grudges, [c.defendant]: (s.grudges[c.defendant] ?? []).filter((g) => g !== c.charge) },
      };
    });
  }, [mutateCase, update]);

  const burnCase = useCallback((id: string) => {
    update((s) => ({ ...s, cases: s.cases.filter((c) => c.id !== id) }));
  }, [update]);

  const nudge = useCallback((id: string) => {
    mutateCase(id, (c) => log(c, `You nudged ${displayName(c.defendant)} to serve the sentence.`));
  }, [mutateCase]);

  const resetWorld = useCallback(() => {
    const s: State = { ready: true, cases: [], grudges: seedGrudges(), lastVisit: Date.now() };
    setState(s);
    persist(s);
  }, [persist]);

  const value: Store = useMemo(
    () => ({
      ...state,
      fileCase, getCase, setPlea, startTrial, addVote, setVerdict, appeal, serve, confirmFollowUp, burnCase, nudge, resetWorld,
    }),
    [state, fileCase, getCase, setPlea, startTrial, addVote, setVerdict, appeal, serve, confirmFollowUp, burnCase, nudge, resetWorld]
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const isYou = (id: string) => id === YOU_ID;

export function juryFor(c: Case, grudges: Record<string, string[]>): string[] {
  const pool = FRIENDS.filter((f) => f.id !== c.plaintiff && f.id !== c.defendant);
  // friends holding a grudge against the defendant are more likely to be seated
  const scored = pool.map((f) => ({
    id: f.id,
    w:
      Math.random() +
      (grudges[f.id]?.includes(c.charge) ? 1.5 : 0) +
      ((grudges[c.defendant] ?? []).length > 0 ? 0.4 : 0),
  }));
  scored.sort((a, b) => b.w - a.w);
  return scored.slice(0, 5).map((s) => s.id);
}

export function jurorVote(c: Case, voterId: string, grudges: Record<string, string[]>): Vote {
  const f = friendById(voterId)!;
  const base: Record<EvidenceKind, number> = { photo: 0.72, drawing: 0.58, text: 0.55 };
  let p = base[c.evidence.kind] ?? 0.55;
  if ((grudges[c.defendant] ?? []).length > 0) p += 0.12;
  if (c.plaintiff !== YOU_ID && (grudges[YOU_ID] ?? []).length > 0 && c.defendant === YOU_ID) p += 0.1;
  if (c.plaintiff === YOU_ID && (grudges[c.defendant] ?? []).includes(c.charge)) p += 0.15;
  if (c.plea === "guilty") p += 0.18;
  if (c.plea === "not_guilty") p -= 0.08;
  p = Math.min(0.95, Math.max(0.08, p + (Math.random() - 0.5) * 0.2));
  const vote: Verdict = Math.random() < p ? "guilty" : "not_guilty";
  const comment = pick(vote === "guilty" ? f.voteGuilty : f.voteNotGuilty);
  return { voter: voterId, vote, comment };
}
