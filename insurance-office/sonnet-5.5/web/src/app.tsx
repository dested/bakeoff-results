import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, dropCache, prefetch, tabSession, useData, useRefresh, whenSignedOut, changed } from "./api";
import { OfficeContext, useOffice, type Office } from "./context";
import { useKeys, useLastKey } from "./keys";
import { forgetTrail, go, usePath } from "./nav";
import { Avatar, Icon, Mark, Modal, Toasts, toast, Link } from "./ui";
import { Palette } from "./palette";
import { fmtDate, money, weekday } from "../../shared/format";
import type { Codes, Person } from "../../shared/types";
import { SignIn } from "./pages/signin";
import { Morning } from "./pages/morning";
import { ClaimPage } from "./pages/claim";
import { ClaimsPage } from "./pages/claims";
import { CustomersPage, PoliciesPage, PaymentsPage } from "./pages/lists";
import { CustomerPage } from "./pages/customer";
import { NumbersPage } from "./pages/numbers";
import { DataPage, LogPage } from "./pages/data";
import { NewClaimPage } from "./pages/newclaim";

interface Boot {
  now: string;
  people: Person[];
  codes: Codes;
  counts: Record<string, number>;
  cleanup: Record<string, number>;
  user: Person | null;
}

const NAV: { path: string; label: string; icon: string; keys: string; roles: string }[] = [
  { path: "/", label: "This morning", icon: "morning", keys: "g m", roles: "IASU" },
  { path: "/claims", label: "Claims", icon: "claims", keys: "g c", roles: "IASU" },
  { path: "/customers", label: "Customers", icon: "customers", keys: "g u", roles: "IASU" },
  { path: "/policies", label: "Policies", icon: "policies", keys: "g p", roles: "IASU" },
  { path: "/payments", label: "Payments", icon: "payments", keys: "g y", roles: "ASU" },
  { path: "/numbers", label: "Numbers", icon: "numbers", keys: "g n", roles: "ASU" },
  { path: "/data", label: "Data problems", icon: "data", keys: "g d", roles: "ASU" },
  { path: "/log", label: "History", icon: "log", keys: "g h", roles: "SU" },
];
function walkRows(key: string): boolean {
  const rows = [...document.querySelectorAll<HTMLElement>(".page tr.click")];
  const at = rows.findIndex((r) => r.classList.contains("cursor"));
  if (key === "Enter") {
    rows[at]?.click();
    return at >= 0;
  }
  if (!rows.length) return false;
  const to = Math.max(0, Math.min(rows.length - 1, at + (key === "j" || key === "ArrowDown" ? 1 : -1)));
  rows[at]?.classList.remove("cursor");
  rows[to]!.classList.add("cursor");
  rows[to]!.scrollIntoView({ block: "nearest" });
  return true;
}

const roleLetter = { INTAKE: "I", ADJUSTER: "A", SUPERVISOR: "S", AUDITOR: "U" } as const;
export const roleName = (p: Person) =>
  p.role === "INTAKE" ? "Intake" : p.role === "ADJUSTER" ? "Adjuster" : p.role === "SUPERVISOR" ? "Supervisor" : "Auditor";

export function App() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [failed, setFailed] = useState("");

  const load = useCallback(async () => {
    try {
      const b = await api<Boot & { token: string | null }>("GET", "/api/boot");
      // pin this tab to whoever it is showing; a session that has ended is forgotten
      tabSession.set(b.token);
      setBoot(b);
      setFailed("");
    } catch (e) {
      setFailed((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
    whenSignedOut(() => void load());
  }, [load]);

  const switchUser = useCallback(
    async (id: string | null) => {
      try {
        if (id) {
          const r = await api<{ token?: string }>("POST", "/api/session", { userId: id });
          tabSession.set(r.token ?? null);
        } else {
          await api("DELETE", "/api/session");
          tabSession.set(null);
        }
        dropCache();
        forgetTrail();
        if (id) await prefetch("/api/morning");
        await load();
        changed();
      } catch (e) {
        toast((e as Error).message, true);
      }
    },
    [load],
  );

  if (failed) return <div className="grid-empty">{failed}</div>;
  if (!boot) return null;
  if (!boot.user) return <SignIn people={boot.people} counts={boot.counts} today={boot.now.slice(0, 10)} onPick={switchUser} />;
  return <Shell key={boot.user.id} boot={boot} user={boot.user} switchUser={switchUser} />;
}

function Shell({ boot, user, switchUser }: { boot: Boot; user: Person; switchUser(id: string | null): Promise<void> }) {
  const path = usePath();
  const [search, setSearch] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const [leader, setLeader] = useState(false);
  const leaderTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pages = useMemo(() => NAV.filter((n) => n.roles.includes(roleLetter[user.role])), [user]);
  const office = useMemo<Office>(
    () => ({
      user,
      people: boot.people,
      codes: boot.codes,
      counts: boot.counts,
      cleanup: boot.cleanup,
      today: boot.now.slice(0, 10),
      switchUser,
    }),
    [boot, user, switchUser],
  );

  useKeys((_, key) => {
    if (key === "ctrl+k" || key === "/") return setSearch(""), true;
    if (leader) {
      clearTimeout(leaderTimer.current);
      setLeader(false);
      if (key === "s") return void switchUser(null).then(() => go("/", true)), true;
      const hit = pages.find((p) => p.keys === `g ${key}`);
      if (hit) return go(hit.path), true;
      // a letter that goes nowhere is dropped, not handed to the page to act on
      return true;
    }
    if (key === "g") {
      setLeader(true);
      clearTimeout(leaderTimer.current);
      leaderTimer.current = setTimeout(() => setLeader(false), 1500);
      return true;
    }
    if (key === "?") return setHelp(true), true;
    if (key === "n" && (user.role === "INTAKE" || user.role === "SUPERVISOR") && !path.startsWith("/claims/")) return go("/new"), true;
    // Pages without a cursor of their own still move through their rows with j and k.
    if (["j", "k", "ArrowDown", "ArrowUp", "Enter"].includes(key)) return walkRows(key);
    return false;
  }, leader ? 2.5 : 0);

  const [route, query] = path.split("?");
  const parts = route!.split("/").filter(Boolean);
  const params = new URLSearchParams(query ?? "");
  const active = parts[0] === "claims" ? "/claims" : parts[0] === "customers" ? "/customers" : parts[0] ? `/${parts[0]}` : "/";

  const held = useData<{ status: string; canSign: boolean }[]>(user.role === "SUPERVISOR" ? "/api/payments" : null);
  useRefresh(held.reload);
  const toSign = held.data?.filter((p) => p.status === "held" && p.canSign).length ?? 0;

  let page;
  if (!parts.length) page = <Morning />;
  else if (parts[0] === "claims" && parts[1]) page = <ClaimPage key={parts[1]} id={parts[1]} />;
  else if (parts[0] === "claims") page = <ClaimsPage params={params} />;
  else if (parts[0] === "customers" && parts[1]) page = <CustomerPage key={parts[1]} id={parts[1]} />;
  else if (parts[0] === "customers") page = <CustomersPage />;
  else if (parts[0] === "policies") page = <PoliciesPage params={params} />;
  else if (parts[0] === "payments") page = <PaymentsPage params={params} />;
  else if (parts[0] === "numbers") page = <NumbersPage />;
  else if (parts[0] === "data") page = <DataPage params={params} />;
  else if (parts[0] === "log") page = <LogPage />;
  else if (parts[0] === "new") page = <NewClaimPage params={params} />;
  else page = <div className="page">There's no page here. <Link onClick={() => go("/")}>Back to this morning</Link></div>;

  return (
    <OfficeContext.Provider value={office}>
      <div className="shell">
        <nav className="rail">
          <div className="brand">
            <Mark />
            <div>
              <b>Harbor &amp; Pine</b>
              <span>Claims</span>
            </div>
          </div>
          {(user.role === "INTAKE" || user.role === "SUPERVISOR") && (
            <button className="nav" data-film="new-claim" onClick={() => go("/new")}>
              <Icon name="phone" /> New claim <span className="keys">n</span>
            </button>
          )}
          {pages.map((p) => (
            <button key={p.path} data-film={`nav-${p.label}`} className={`nav${active === p.path ? " on" : ""}`} onClick={() => go(p.path)}>
              <Icon name={p.icon} />
              {p.label}
              {p.path === "/payments" && toSign > 0 && <span className="count hot">{toSign}</span>}
              <span className="keys">{p.keys}</span>
            </button>
          ))}
          <div className="spacer" />
          <div className="me">
            <div className="row">
              <Avatar name={user.name} />
              <div className="grow">
                <b>{user.name}</b>
                <small>
                  {roleName(user)}
                  {user.team ? ` · ${user.team}` : ""}
                </small>
              </div>
            </div>
            {user.limitCents != null && <small style={{ marginTop: 6 }}>Signs alone up to {money(user.limitCents)}</small>}
            <button data-film="switch-user" onClick={() => void switchUser(null).then(() => go("/", true))}>
              Change person
            </button>
          </div>
        </nav>
        <div className="main">
          <header className="topbar">
            <div className="searchbox" data-film="searchbox" onClick={() => setSearch("")}>
              <Icon name="search" />
              Find a customer, policy or claim
              <kbd>/</kbd>
            </div>
            <span className="today">
              {weekday(office.today)} {fmtDate(office.today)}
            </span>
            <button className="iconbtn" title="Keyboard shortcuts (?)" onClick={() => setHelp(true)}>
              <Icon name="help" size={18} />
            </button>
          </header>
          {page}
        </div>
        <StatusBar route={parts} leader={leader} />
        {search !== null && <Palette initial={search} onClose={() => setSearch(null)} pages={pages} />}
        {help && <Help onClose={() => setHelp(false)} />}
        <Toasts />
      </div>
    </OfficeContext.Provider>
  );
}

const HINTS: Record<string, [string, string][]> = {
  morning: [["j k", "move"], ["Enter", "open"], ["1 2 3", "the urgent three"], ["/", "find"]],
  team: [["j k", "move"], ["Enter", "open"], ["y", "sign"], ["x", "select"], ["a", "hand over"], ["n", "new claim"], ["/", "find"]],
  start: [["j k", "move"], ["Enter", "open"], ["/", "find"], ["g", "then a letter to jump"]],
  claim: [["p", "pay"], ["n", "note"], ["r", "reserve"], ["m", "estimate"], ["s", "status"], ["e", "facts"], ["f", "diary"], ["[ ]", "previous / next"], ["Esc", "back"]],
  intakeClaim: [["w", "they're asking"], ["n", "note"], ["h", "history"], ["[ ]", "previous / next"], ["Esc", "back"]],
  read: [["h", "history"], ["[ ]", "previous / next"], ["Esc", "back"]],
  list: [["j k", "move"], ["x", "select"], ["Ctrl A", "all"], ["Enter", "open"], ["f", "filter"], ["e", "export"]],
  other: [["/", "find"], ["g", "then a letter to jump"], ["?", "all keys"]],
};

function StatusBar({ route, leader }: { route: string[]; leader: boolean }) {
  const last = useLastKey();
  const { user } = useOffice();
  const reading = user.role === "AUDITOR" ? "read" : user.role === "INTAKE" ? "intakeClaim" : "claim";
  const kind = !route.length ? (user.role === "ADJUSTER" ? "morning" : user.role === "SUPERVISOR" ? "team" : "start") : route[0] === "claims" && route[1] ? reading : ["claims", "customers", "policies", "payments"].includes(route[0]!) && !route[1] ? "list" : "other";
  return (
    <footer className="statusbar">
      {HINTS[kind]!.map(([k, what]) => (
        <span className="hint" key={k}>
          <kbd>{k}</kbd> {what}
        </span>
      ))}
      <span className="last">
        {leader ? (
          <>
            <kbd>g</kbd> then m, c, u, p, y, n, d or h
          </>
        ) : last ? (
          <>
            last key <kbd>{last}</kbd>
          </>
        ) : (
          <>
            <kbd>?</kbd> every key
          </>
        )}
      </span>
    </footer>
  );
}

function Help({ onClose }: { onClose(): void }) {
  const groups: [string, [string, string][]][] = [
    ["Anywhere", [["/ or Ctrl K", "Find a customer, policy or claim"], ["g m · g c · g u · g p", "Morning, claims, customers, policies"], ["g y · g n · g d · g h", "Payments, numbers, data problems, history"], ["n", "New claim (intake and supervisors)"], ["g s", "Change person"], ["?", "This list"]]],
    ["Lists", [["j / k or ↓ ↑", "Move"], ["x", "Select a row"], ["J / K", "Select while moving"], ["Ctrl A", "Select everything filtered"], ["Enter", "Open"], ["f", "Type in the filter"], ["e", "Export what is on screen"], ["a · s · t · d · y", "Assign, status, note, diary or sign the selected"], ["v", "Keep these filters as a view"]]],
    ["One claim", [["p", "Pay"], ["n", "Write a note"], ["r", "Change the reserve"], ["s", "Move to the next status"], ["a", "Hand to somebody else"], ["y · d", "Sign a waiting payment, or send it back"], ["m · e", "Enter the estimate, edit the facts"], ["b", "Money came back"], ["u", "Attach a photo or paper"], ["f", "Look at it again on a day"], ["h", "Notes or history"], ["w", "Intake: log a where-is-it call"], ["[ ]", "Previous / next claim in the list"], ["Ctrl ↵", "Save what you are writing"], ["Esc", "Close, or back to the list"]]],
  ];
  return (
    <Modal title="Keys" onClose={onClose} wide>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 22 }}>
        {groups.map(([title, keys]) => (
          <div key={title}>
            <h2 style={{ marginBottom: 6 }}>{title}</h2>
            {keys.map(([k, what]) => (
              <div key={k} className="row" style={{ padding: "3px 0", alignItems: "baseline" }}>
                <kbd style={{ minWidth: 56 }}>{k}</kbd>
                <span className="grow">{what}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}
