import { sound } from '../utils/sound';

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function waitForSelector(
  selector: string,
  signal: AbortSignal,
  timeoutMs = 8000
): Promise<HTMLElement> {
  const start = performance.now();
  while (performance.now() - start < timeoutMs) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const el = document.querySelector(selector) as HTMLElement | null;
    if (el && el.offsetParent !== null) return el;
    await sleep(60, signal);
  }
  throw new Error(`Film director timed out waiting for ${selector}`);
}

function setReactInputValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

class FilmCursor {
  private el: HTMLDivElement;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'film-cursor-ring';
    this.el.style.left = '960px';
    this.el.style.top = '540px';
    this.el.style.opacity = '0';
    document.body.appendChild(this.el);
  }

  public async moveTo(target: HTMLElement, signal: AbortSignal, waitMs = 430) {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(140, signal);
    const rect = target.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    this.el.style.opacity = '1';
    this.el.style.left = `${x}px`;
    this.el.style.top = `${y}px`;
    await sleep(waitMs, signal);
  }

  public async clickElement(target: HTMLElement, signal: AbortSignal, tone: 'click' | 'nav' | 'confirm' | 'notice' = 'click') {
    await this.moveTo(target, signal, 400);
    this.el.classList.add('clicking');
    if (tone === 'nav') sound.navigate();
    else if (tone === 'confirm') sound.confirm(false);
    else if (tone === 'notice') sound.notice();
    else sound.click();
    target.focus();
    target.click();
    await sleep(160, signal);
    this.el.classList.remove('clicking');
  }

  public async typeInto(
    target: HTMLInputElement | HTMLTextAreaElement,
    text: string,
    signal: AbortSignal,
    charDelayMs = 34
  ) {
    await this.moveTo(target, signal, 360);
    target.focus();
    sound.click();
    setReactInputValue(target, '');
    let current = '';
    for (let i = 0; i < text.length; i++) {
      current += text[i];
      setReactInputValue(target, current);
      sound.keyTick(text[i] === ' ');
      await sleep(charDelayMs + Math.floor(Math.random() * 14), signal);
    }
    await sleep(160, signal);
  }

  public hide() {
    this.el.style.opacity = '0';
  }

  public destroy() {
    this.el.remove();
  }
}

/**
 * Runs a real 60-second morning through the actual UI and isolated film sandbox DB:
 * 1. Grace Adeyemi's 61-claim morning -> Claims List -> 26-0100 (CAR, overdue, partial-paid -> final $382.64 payout -> closed)
 * 2. Claims List -> 26-0059 (BOAT, ICE not covered -> server blocks payment -> denial note -> reserve released -> closed)
 * 3. Claims List -> 26-0174 (HOME, July 18 storm, $18,883.43 over Grace's $10k limit -> waiting for second signature)
 * 4. Switch to Supervisor Curtis Bellamy -> Morning team pulse & approvals -> open 26-0174 -> Sign & Pay -> Close -> Office Numbers & Loss Ratios
 */
export async function runFilmMorning(signal: AbortSignal): Promise<void> {
  sound.enable();
  sound.startMorningAmbient();

  const cursor = new FilmCursor();
  const mainEl = () => document.querySelector('[data-testid="main-scroll"]') as HTMLElement | null;

  try {
    // --- BEAT 1: Grace Adeyemi's Morning Desk (0s -> ~2.0s) ---
    await waitForSelector('[data-testid="nav-claims"]', signal);
    await sleep(1600, signal);

    // --- BEAT 2: Open Claims Workbench & Search Claim #1 (26-0100, Edwin Novak, CAR) ---
    const navClaims = await waitForSelector('[data-testid="nav-claims"]', signal);
    await cursor.clickElement(navClaims, signal, 'nav');

    const search1 = (await waitForSelector('[data-testid="claims-search-input"]', signal)) as HTMLInputElement;
    await sleep(380, signal);
    await cursor.typeInto(search1, '26-0100', signal, 46);
    await sleep(450, signal);

    // --- BEAT 3: Open 26-0100 -> Add Note -> Pay Final Balance ($382.64) -> Close ---
    const row1 = await waitForSelector('[data-testid="claim-row-26-0100"]', signal);
    await cursor.clickElement(row1, signal, 'nav');
    await waitForSelector('[data-testid="fill-suggested-payment"]', signal);
    await sleep(1100, signal);

    // Add note
    const note1 = (await waitForSelector('[data-testid="note-textarea"]', signal)) as HTMLTextAreaElement;
    await cursor.typeInto(
      note1,
      'Final invoice from Clearwater Glass verified. Issuing remaining $382.64 balance.',
      signal,
      20
    );
    const postNote1 = await waitForSelector('[data-testid="post-note-btn"]', signal);
    await cursor.clickElement(postNote1, signal, 'click');
    await sleep(480, signal);

    // Fill suggested remaining payable ($382.64 to Clearwater Glass) & issue payment
    const fill1 = await waitForSelector('[data-testid="fill-suggested-payment"]', signal);
    await cursor.clickElement(fill1, signal, 'click');
    await sleep(480, signal);

    const submitPay1 = await waitForSelector('[data-testid="submit-payment-btn"]', signal);
    await cursor.clickElement(submitPay1, signal, 'confirm');
    await sleep(950, signal);

    // Scroll to top & close claim 26-0100 (releases $400 reserve to $0)
    mainEl()?.scrollTo({ top: 0, behavior: 'smooth' });
    await sleep(320, signal);
    const close1 = await waitForSelector('[data-testid="status-btn-closed"]', signal);
    await cursor.clickElement(close1, signal, 'confirm');
    sound.confirm(true);
    await sleep(1150, signal);

    // --- BEAT 4: Return to Claims List & Search Claim #2 (26-0059, Ruth Wozniak, BOAT, Uncovered ICE) ---
    const back1 = await waitForSelector('[data-testid="back-to-claims"]', signal);
    await cursor.clickElement(back1, signal, 'nav');
    const search2 = (await waitForSelector('[data-testid="claims-search-input"]', signal)) as HTMLInputElement;
    await sleep(280, signal);
    await cursor.typeInto(search2, '26-0059', signal, 46);
    await sleep(450, signal);

    // --- BEAT 5: Open 26-0059 -> Coverage Rule Blocks Payout -> Denial Note -> Close & Release $5,300 Reserve ---
    const row2 = await waitForSelector('[data-testid="claim-row-26-0059"]', signal);
    await cursor.clickElement(row2, signal, 'nav');
    await waitForSelector('[data-testid="payment-blocked-uncovered"]', signal);
    sound.notice();
    await sleep(1250, signal);

    // Scroll gently to show payment-blocked rule & note composer
    const blockedBox = await waitForSelector('[data-testid="payment-blocked-uncovered"]', signal);
    await cursor.moveTo(blockedBox, signal, 400);
    await sleep(550, signal);

    const note2 = (await waitForSelector('[data-testid="note-textarea"]', signal)) as HTMLTextAreaElement;
    await cursor.typeInto(
      note2,
      'Confirmed HP-B-675472 excludes winter lay-up / ice (ICE). Spoke with Ruth; releasing $5,300 reserve and closing.',
      signal,
      19
    );
    const postNote2 = await waitForSelector('[data-testid="post-note-btn"]', signal);
    await cursor.clickElement(postNote2, signal, 'click');
    await sleep(450, signal);

    mainEl()?.scrollTo({ top: 0, behavior: 'smooth' });
    await sleep(320, signal);
    const close2 = await waitForSelector('[data-testid="status-btn-closed"]', signal);
    await cursor.clickElement(close2, signal, 'confirm');
    sound.confirm(true);
    await sleep(1100, signal);

    // --- BEAT 6: Return to Claims List & Search Claim #3 (26-0174, Ted Baptiste, HOME, July 18 Storm, Over $10k Limit) ---
    const back2 = await waitForSelector('[data-testid="back-to-claims"]', signal);
    await cursor.clickElement(back2, signal, 'nav');
    const search3 = (await waitForSelector('[data-testid="claims-search-input"]', signal)) as HTMLInputElement;
    await sleep(280, signal);
    await cursor.typeInto(search3, '26-0174', signal, 46);
    await sleep(450, signal);

    // --- BEAT 7: Open 26-0174 -> Fill $18,883.43 -> Over Grace's $10k Limit -> Submit for Second Signature ---
    const row3 = await waitForSelector('[data-testid="claim-row-26-0174"]', signal);
    await cursor.clickElement(row3, signal, 'nav');
    await waitForSelector('[data-testid="fill-suggested-payment"]', signal);
    await sleep(1100, signal);

    const fill3 = await waitForSelector('[data-testid="fill-suggested-payment"]', signal);
    await cursor.clickElement(fill3, signal, 'click');
    await sleep(750, signal);

    const submitPay3 = await waitForSelector('[data-testid="submit-payment-btn"]', signal);
    await cursor.clickElement(submitPay3, signal, 'notice');
    await sleep(1150, signal);

    // --- BEAT 8: Switch to Supervisor Curtis Bellamy -> Morning Dashboard -> Sign & Pay -> Close 26-0174 ---
    const switcher = await waitForSelector('[data-testid="user-switcher-btn"]', signal);
    await cursor.clickElement(switcher, signal, 'click');
    const pickCurtis = await waitForSelector('[data-testid="switch-user-cbellamy"]', signal);
    await cursor.clickElement(pickCurtis, signal, 'nav');

    // Pause briefly on Curtis Bellamy's Morning Supervisor Desk so approvals + team load shine
    const approvalClaimBtn = await waitForSelector('[data-testid="morning-approval-claim-26-0174"]', signal);
    await sleep(1400, signal);
    await cursor.clickElement(approvalClaimBtn, signal, 'nav');

    // On 26-0174 as Curtis Bellamy: click Sign & Pay on the waiting payment
    const approveBtn = await waitForSelector('[data-testid^="approve-payment-"]', signal);
    await sleep(700, signal);
    await cursor.clickElement(approveBtn, signal, 'confirm');
    sound.confirm(true);
    await sleep(1050, signal);

    // Close 26-0174 cleanly
    mainEl()?.scrollTo({ top: 0, behavior: 'smooth' });
    await sleep(320, signal);
    const close3 = await waitForSelector('[data-testid="status-btn-closed"]', signal);
    await cursor.clickElement(close3, signal, 'confirm');
    sound.confirm(true);
    await sleep(1050, signal);

    // --- BEAT 9: Finish on South Shore Office Numbers & Loss Ratios ---
    const navReports = await waitForSelector('[data-testid="nav-reports"]', signal);
    await cursor.clickElement(navReports, signal, 'nav');
    cursor.hide();
    await sleep(2200, signal);
    mainEl()?.scrollTo({ top: 300, behavior: 'smooth' });
    await sleep(3200, signal);
  } catch (err: any) {
    if (err?.name !== 'AbortError') {
      console.error('[film director]', err);
    }
  } finally {
    cursor.destroy();
    sound.stopAmbient();
  }
}
