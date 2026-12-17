/**
 * ?film=1 — one real morning in sixty seconds, on a throwaway copy of the data.
 * Three claims, from the list to done:
 *   26-0143  the same loss opened twice: closed without paying it twice
 *   26-0145  the balance owed: paid, noted, closed
 *   26-0269  over the adjuster's limit: the supervisor signs, then closes
 * then the supervisor hands out the claims nobody has, and checks the numbers.
 */
import type { Root } from "react-dom/client";
import { App } from "../app";
import { api, setSandbox } from "../api";
import { setQuiet } from "../nav";
import { Actor } from "./actor";
import { Sound } from "./sound";

export async function runFilm(root: Root) {
  setQuiet("/");
  let sound: Sound | null = null;
  try {
    sound = new Sound();
    void sound.ctx.resume();
    // Where a browser holds sound back, the first touch lets it through.
    const unlock = () => void sound!.ctx.resume();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", (e) => e.isTrusted && unlock());
  } catch {
    sound = null;
  }

  const { sandbox } = await api<{ sandbox: string }>("POST", "/api/film");
  setSandbox(sandbox);
  root.render(<App />);
  await document.fonts.ready;

  const a = new Actor(sound);
  await a.find('[data-film="person-praman"]', 15000);
  await new Promise((r) => setTimeout(r, 80));
  a.start();
  sound?.score(sound.ctx.currentTime + 0.05);
  await play(a, sound);
}

async function play(a: Actor, s: Sound | null) {
  const f = (name: string) => `[data-film="${name}"]`;
  const after = (seconds: number, fn: () => void) => void a.at(seconds).then(fn);
  // close-ups are planned alongside the hand, on the same clock: few, and held
  const look = (at: number, targets: string[] = [], most = 1.4, ms = 950) => void a.frame(at, targets, most, ms);
  const money = f("money");
  // a claim from the customer's name to the money: the menu is left out, nothing that matters is
  const wholeClaim = [".claim-head h1", ".claim-head .steps", money, f("note-box")];

  // ---------------- Priya signs in
  await a.click(1.7, f("person-praman"), [0.5, 0.5], 900);
  after(1.75, () => s?.page());

  // ---------------- her morning: three that can't wait
  look(2.5, [".hello", ".urgent"], 1.2, 1200);
  await a.point(3.3, f("urgent-26-0355"), [0.55, 0.18]);
  await a.point(4.2, f("urgent-26-0472"), [0.55, 0.18], 550);
  await a.point(5.1, f("urgent-26-0143"), [0.55, 0.18], 550);
  await a.click(5.9, f("urgent-26-0143"), [0.5, 0.55], 400);
  after(5.95, () => s?.page());
  look(5.95, [], 1, 500);

  // ---------------- claim one: the same loss, twice
  look(6.8, wholeClaim, 1.2, 900);
  await a.point(7.7, ".alerts .alert", [0.3, 0.6], 800);
  await a.point(9.6, `${money} .ledger tr.big`, [0.55, 0.5], 700);
  await a.click(10.6, f("step-closed"), [0.5, 0.6], 700);
  await a.point(11.9, f("confirm-close"), [0.5, 0.6], 700);
  await a.press(12.5, "Enter");
  after(12.65, () => s?.done());
  await a.point(13.6, `${money} [data-film="reserve"]`, [1.3, 0.8], 600);
  look(14.3, [], 1, 600);
  await a.press(14.8, "Escape");
  after(14.85, () => s?.page());

  // ---------------- claim two: pay what is owed
  await a.click(16.0, f("q-26-0145"), [0.2, 0.5], 800);
  after(16.05, () => s?.page());
  look(16.8, wholeClaim, 1.2, 1000);
  await a.point(17.7, `${money} [data-film="owed"]`, [0.3, 0.6], 800);
  await a.press(18.5, "p");
  await a.point(19.7, f("payform"), [0.86, 0.42], 700);
  await a.press(21.0, "Enter");
  after(21.2, () => s?.done());
  await a.point(22.2, `${money} .ledger tr.big`, [0.55, 0.9], 600);
  await a.press(22.9, "n");
  await a.at(23.1);
  await a.type(f("note-box"), "Paid the balance. Brenda will send a photo.", 1.6);
  await a.press(25.0, "Enter", true);
  await a.press(26.1, "s");
  await a.point(27.0, f("confirm-close"), [0.5, 0.6], 700);
  await a.press(27.6, "Enter");
  after(27.75, () => s?.done());
  look(28.3, [], 1, 700);

  // ---------------- Marian, who has to sign
  await a.click(29.3, f("switch-user"), [0.5, 0.5], 700);
  after(29.35, () => s?.page());
  await a.click(30.8, f("person-moakes"), [0.5, 0.5], 900);
  after(30.85, () => s?.page());
  look(31.4, [".hello h1", f("sig-26-0238"), f("sig-26-0269")], 1.25, 900);
  await a.point(32.5, f("sig-26-0238"), [0.3, 0.5], 700);
  await a.click(33.7, f("sig-26-0269"), [0.3, 0.5], 600);
  after(33.75, () => s?.page());
  look(33.75, [], 1, 500);

  // ---------------- claim three: over the limit, signed and finished
  look(34.6, wholeClaim, 1.2, 1000);
  await a.point(35.5, `${money} .ledger tr.big`, [0.5, 0.0], 700);
  await a.click(36.5, f("next-action"), [0.5, 0.5], 700);
  await a.point(37.8, f("confirm-sign"), [0.5, 0.6], 800);
  await a.press(38.6, "Enter");
  after(38.75, () => s?.stamp());
  await a.press(40.3, "s");
  await a.point(41.0, f("confirm-close"), [0.5, 0.6], 500);
  await a.press(41.6, "Enter");
  after(41.75, () => s?.done());
  look(42.4, [], 1, 600);
  await a.press(43.0, "Escape");
  after(43.05, () => s?.page());

  // ---------------- nobody is working these: hand them out
  look(43.4, [f("pick-orphans"), ".two .card:first-child"], 1.28, 900);
  await a.click(44.5, f("pick-orphans"), [0.5, 0.5], 850);
  await a.click(45.6, f("assign-selected"), [0.5, 0.5], 500);
  look(45.65, [".modal"], 1.35, 700);
  await a.click(46.9, f("spread"), [0.5, 0.5], 700);
  await a.click(48.2, f("confirm-assign"), [0.5, 0.6], 650);
  after(48.4, () => s?.done());
  look(48.6, [f("team-dhutchins"), f("team-ibarreto"), ".hello h1"], 1.22, 800);
  await a.point(49.5, f("team-ibarreto"), [0.3, 0.5], 700);

  // ---------------- the numbers, and the rows behind them
  look(49.8, [], 1, 500);
  await a.press(50.1, "g");
  await a.press(50.4, "n");
  after(50.45, () => s?.page());
  await a.click(52.3, f("lr:BOAT:paid"), [0.7, 0.5], 900);
  look(52.9, [".charts:nth-of-type(3)", f("sumcheck")], 1.28, 1000);
  await a.point(54.0, f("sumcheck"), [0.4, 1.5], 800);

  // ---------------- anybody, from the last four digits of a policy
  look(54.6, [], 1, 500);
  await a.press(55.0, "/");
  look(55.1, [".modal"], 1.4, 700);
  await a.at(55.3);
  await a.type(f("search-input"), "9413", 0.7);
  await a.point(56.7, f("hit-26-0145"), [0.7, 0.5], 700);
  look(57.6, [], 1, 700);
  await a.press(57.8, "Escape");
  await a.press(58.2, "g");
  await a.press(58.45, "m");
  after(58.5, () => s?.page());
  await a.rest(1875, 640, 900);
}
