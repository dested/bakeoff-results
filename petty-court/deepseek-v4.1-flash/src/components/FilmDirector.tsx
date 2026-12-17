import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { FILM_MODE } from '@/lib/film';
import { setMusicDuck, startMusic, unlockAudio } from '@/lib/sfx';

const FILM_LENGTH_MS = 60000;

export function FilmDirector() {
  const router = useRouter();
  useEffect(() => {
    if (!FILM_MODE || typeof document === 'undefined') return;

    let cancelled = false;
    const startAt = performance.now();
    const mark = (label: string) => {
      // eslint-disable-next-line no-console
      console.log(`[film +${((performance.now() - startAt) / 1000).toFixed(1)}s] ${label}`);
    };

    const layer = document.createElement('div');
    layer.id = 'film-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = `
      <style>
        #film-layer { position: fixed; inset: 0; pointer-events: none; z-index: 2147483000; font-family: 'DMSans_500Medium', -apple-system, sans-serif; }
        #film-progress-track { position: fixed; top: 0; left: 0; right: 0; height: 3px; background: rgba(28,23,18,0.12); z-index: 2147483001; transition: opacity .4s ease; }
        #film-progress { height: 100%; width: 0%; background: #EF4B2B; transition: width .2s linear; }
        #film-dot { position: fixed; left: -100px; top: -100px; width: 46px; height: 46px; margin-left: -23px; margin-top: -23px; border-radius: 50%; border: 2px solid #1C1712; background: rgba(251,246,236,0.55); box-shadow: 0 0 0 5px rgba(28,23,18,0.10), inset 0 0 0 1px rgba(255,255,255,0.45); z-index: 2147483002; pointer-events: none; opacity: 0; display: flex; align-items: center; justify-content: center; transition: left .3s cubic-bezier(.22,.8,.28,1), top .3s cubic-bezier(.22,.8,.28,1), opacity .3s ease, transform .1s ease, background .1s ease; will-change: left, top, transform; }
        #film-dot.visible { opacity: .95; }
        #film-dot.down { transform: scale(.78); background: rgba(246,200,74,.8); }
        #film-dot-inner { width: 10px; height: 10px; border-radius: 50%; background: #1C1712; }
        #film-ripple { position: fixed; left: -100px; top: -100px; width: 46px; height: 46px; margin-left: -23px; margin-top: -23px; border-radius: 50%; border: 2.5px solid rgba(28,23,18,.8); background: rgba(246,200,74,.25); z-index: 2147483000; pointer-events: none; opacity: 0; }
        #film-end { position: fixed; inset: 0; z-index: 2147483010; background: #1C1712; display: flex; align-items: center; justify-content: center; opacity: 0; pointer-events: none; transition: opacity .8s ease; }
        #film-end.show { opacity: 1; pointer-events: auto; }
        .film-end-inner { width: 100%; max-width: 390px; padding: 0 28px; text-align: center; color: #FBF6EC; }
        .film-end-kicker { font-family: 'IBMPlexMono_600SemiBold', monospace; font-size: 10px; letter-spacing: 2px; color: #F6C84A; text-transform: uppercase; }
        .film-end-title { font-family: 'Fraunces_900Black', Georgia, serif; font-size: 58px; line-height: 60px; letter-spacing: -2px; margin-top: 16px; color: #FBF6EC; }
        .film-end-sub { font-family: 'Fraunces_700Bold_Italic', Georgia, serif; font-size: 21px; line-height: 27px; color: #F6C84A; margin-top: 12px; }
        .film-end-rule { width: 64px; height: 3px; background: #EF4B2B; margin: 24px auto 20px; border-radius: 2px; }
        .film-end-line { font-family: 'Fraunces_600SemiBold', Georgia, serif; font-size: 18px; line-height: 25px; color: #FBF6EC; }
        .film-end-replay { appearance: none; border: 2px solid #1C1712; background: #F6C84A; color: #1C1712; font-family: 'DMSans_700Bold', sans-serif; font-size: 15px; padding: 13px 26px; border-radius: 999px; margin-top: 26px; cursor: pointer; box-shadow: 4px 4px 0 #EF4B2B; }
        .film-end-replay:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 #EF4B2B; }
        .film-end-foot { font-family: 'IBMPlexMono_500Medium', monospace; font-size: 9px; letter-spacing: 1.4px; color: #A89B8B; text-transform: uppercase; margin-top: 34px; line-height: 16px; }
      </style>
      <div id="film-progress-track"><div id="film-progress"></div></div>
      <div id="film-ripple"></div>
      <div id="film-dot"><div id="film-dot-inner"></div></div>
      <div id="film-end">
        <div class="film-end-inner">
          <div class="film-end-kicker">Court of Petty Crimes · The Film</div>
          <div class="film-end-title">Misdemeanor<span style="color:#EF4B2B">.</span></div>
          <div class="film-end-sub">No crime too small.<br/>No fry unavenged.</div>
          <div class="film-end-rule"></div>
          <div class="film-end-line">Case closed. Court adjourned.</div>
          <button class="film-end-replay" id="film-replay" type="button">▶ Watch again</button>
          <div class="film-end-foot">Presided over by the Right Honourable Judge Pigeon</div>
        </div>
      </div>
    `;
    document.body.appendChild(layer);

    const progress = layer.querySelector('#film-progress') as HTMLElement;
    const progressTrack = layer.querySelector('#film-progress-track') as HTMLElement;
    const dot = layer.querySelector('#film-dot') as HTMLElement;
    const ripple = layer.querySelector('#film-ripple') as HTMLElement;
    const endCard = layer.querySelector('#film-end') as HTMLElement;
    const replay = layer.querySelector('#film-replay') as HTMLButtonElement;

    const onReplay = () => window.location.reload();
    replay.addEventListener('click', onReplay);

    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const cancelledError = () => new Error('film-cancelled');

    const q = (testId: string): HTMLElement | null =>
      document.querySelector(`[data-testid="${testId}"]`) as HTMLElement | null;
    const qPrefix = (prefix: string): HTMLElement[] =>
      Array.from(document.querySelectorAll(`[data-testid^="${prefix}"]`)) as HTMLElement[];

    async function waitFor(testId: string, timeout = 10000): Promise<HTMLElement> {
      const started = performance.now();
      while (!cancelled) {
        const el = q(testId);
        if (el) return el;
        if (performance.now() - started > timeout) throw new Error(`timed out waiting for ${testId}`);
        await sleep(90);
      }
      throw cancelledError();
    }

    async function waitEnabled(testId: string, timeout = 7000): Promise<HTMLElement> {
      const started = performance.now();
      while (!cancelled) {
        const el = q(testId) as HTMLButtonElement | null;
        if (el && !el.disabled && el.getAttribute('aria-disabled') !== 'true') return el;
        if (performance.now() - started > timeout) throw new Error(`timed out waiting for enabled ${testId}`);
        await sleep(90);
      }
      throw cancelledError();
    }

    let dotVisible = false;
    async function moveDot(x: number, y: number, wait = 460) {
      if (cancelled) throw cancelledError();
      if (!dotVisible) {
        dot.style.transition = 'none';
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
        void dot.offsetWidth;
        dot.style.transition = '';
        dot.classList.add('visible');
        dotVisible = true;
        await sleep(260);
        return;
      }
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      await sleep(wait);
    }

    function hideDot() {
      dot.classList.remove('visible');
      dotVisible = false;
    }

    function pulseRipple(x: number, y: number) {
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      try {
        ripple.animate(
          [
            { transform: 'scale(0.55)', opacity: 0.9 },
            { transform: 'scale(2.15)', opacity: 0 },
          ],
          { duration: 540, easing: 'cubic-bezier(.2,.7,.3,1)' }
        );
      } catch {}
    }

    interface TapOpts {
      scroll?: boolean;
      block?: ScrollLogicalPosition;
      inline?: ScrollLogicalPosition;
      scrollWait?: number;
      moveWait?: number;
      after?: number;
      timeout?: number;
      enabled?: boolean;
      still?: boolean;
    }

    async function tap(testId: string, opts: TapOpts = {}) {
      if (cancelled) throw cancelledError();
      const doScroll = opts.scroll !== false;
      let el: HTMLElement;
      if (opts.enabled) {
        el = await waitEnabled(testId, opts.timeout);
      } else {
        el = await waitFor(testId, opts.timeout ?? 10000);
      }
      if (doScroll) {
        el.scrollIntoView({
          block: opts.block ?? 'center',
          inline: opts.inline ?? 'center',
          behavior: 'smooth',
        });
        await sleep(opts.scrollWait ?? 520);
        if (cancelled) throw cancelledError();
      }
      const target = q(testId) ?? el;
      const rect = target.getBoundingClientRect();
      const x = Math.max(18, Math.min(window.innerWidth - 18, rect.left + rect.width / 2));
      const y = Math.max(18, Math.min(window.innerHeight - 18, rect.top + rect.height / 2));
      if (!opts.still) await moveDot(x, y, opts.moveWait ?? 300);
      dot.classList.add('down');
      pulseRipple(x, y);
      await sleep(110);
      if (cancelled) throw cancelledError();
      dot.classList.remove('down');
      const finalEl = q(testId) ?? target;
      finalEl.click();
      await sleep(opts.after ?? 380);
    }

    async function scrollTo(testId: string, block: ScrollLogicalPosition = 'center', wait = 600, inline: ScrollLogicalPosition = 'center') {
      const el = await waitFor(testId);
      el.scrollIntoView({ block, inline, behavior: 'smooth' });
      await sleep(wait);
    }

    async function tapFirstPrefix(prefix: string, opts: TapOpts = {}): Promise<boolean> {
      const el = qPrefix(prefix)[0];
      if (!el) return false;
      const testId = el.getAttribute('data-testid');
      if (!testId) return false;
      await tap(testId, opts);
      return true;
    }

    function showEndCard() {
      if (cancelled) return;
      mark('end card');
      progress.style.width = '100%';
      dot.classList.remove('visible');
      endCard.style.display = 'flex';
      progressTrack.style.opacity = '0.35';
      requestAnimationFrame(() => endCard.classList.add('show'));
    }

    let raf = 0;
    const tickProgress = () => {
      if (cancelled) return;
      const pct = Math.min(100, ((performance.now() - startAt) / FILM_LENGTH_MS) * 100);
      if (!endCard.classList.contains('show')) progress.style.width = `${pct}%`;
      raf = requestAnimationFrame(tickProgress);
    };
    raf = requestAnimationFrame(tickProgress);

    async function run() {
      try {
        await waitFor('docket-screen', 15000);
        try {
          router.prefetch('/file');
          router.prefetch('/case/case-0416');
          router.prefetch('/record');
          router.prefetch('/record/sofia');
        } catch {}
        await sleep(300);
        startMusic(0.24);
        unlockAudio();
        mark('docket');
        await moveDotToTestId('hero-file');
        await sleep(800);

        // ---------------- I. File a case ----------------
        mark('hero-file');
        await tap('hero-file', { scroll: false, still: true, after: 450 });
        await waitFor('file-screen', 15000);
        await sleep(550);
        mark('file screen');

        await tap('file-accused-marcus', { scrollWait: 440, moveWait: 280, after: 460 });
        await tap('file-crime-fry', { scrollWait: 480, moveWait: 280, after: 500 });
        await tap('file-add-doodle', { scrollWait: 480, moveWait: 280, after: 360 });
        await waitFor('doodle-overlay', 5000);
        hideDot();
        mark('doodle open');
        await sleep(1900);
        await tap('doodle-add', { scroll: false, enabled: true, moveWait: 220, after: 580 });
        mark('doodle added');
        await sleep(200);
        await tap('file-submit', { scroll: false, enabled: true, moveWait: 220, after: 500 });
        mark('filed');
        await waitFor('case-screen', 15000);
        await sleep(350);
        mark('case 0417 screen');

        // ---------------- II. The verdict ----------------
        await waitFor('hear-verdict', 12000);
        await sleep(250);
        await scrollTo('hear-verdict', 'center', 520);
        setMusicDuck(0.28);
        await tap('hear-verdict', { scroll: false, moveWait: 240, after: 300 });
        hideDot();
        await waitFor('verdict-show', 6000);
        mark('verdict show 1');
        await waitFor('verdict-cta', 9000);
        await sleep(500);
        await tap('verdict-cta', { scroll: false, moveWait: 220, after: 500 });
        setMusicDuck(1);
        await sleep(280);
        mark('verdict 1 done');

        // Share the verdict poster
        await tap('case-share', { block: 'start', scrollWait: 480, moveWait: 280, after: 720 });
        await waitFor('share-modal', 6000);
        mark('share poster open');
        await sleep(1600);
        await tap('share-close', { scroll: false, moveWait: 220, after: 500 });
        mark('share closed');
        await sleep(200);

        await tap('case-back', { block: 'start', scrollWait: 460, moveWait: 240, after: 800 });
        await waitFor('docket-screen', 9000);
        await sleep(500);

        // ---------------- III. Justice, served ----------------
        mark('open 0416');
        await tap('case-card-0416', { scrollWait: 440, moveWait: 260, after: 440 });
        await waitFor('case-screen', 15000);
        await sleep(500);
        await tap('plea-guilty', { scrollWait: 440, moveWait: 260, after: 420 });
        await tap('plea-submit', { scrollWait: 420, moveWait: 240, after: 520 });
        mark('pleaded');
        await waitFor('hear-verdict', 9000);
        await sleep(250);
        await scrollTo('hear-verdict', 'center', 480);
        setMusicDuck(0.28);
        await tap('hear-verdict', { scroll: false, moveWait: 240, after: 300 });
        hideDot();
        await waitFor('verdict-show', 6000);
        mark('verdict show 2');
        await sleep(850);
        await tap('verdict-skip', { scroll: false, moveWait: 220, after: 360 });
        hideDot();
        await waitFor('verdict-cta', 4000);
        await sleep(550);
        await tap('verdict-cta', { scroll: false, moveWait: 220, after: 500 });
        setMusicDuck(1);
        await sleep(280);

        mark('appeal open');
        await tap('appeal-open', { scrollWait: 480, moveWait: 260, after: 620 });
        await waitFor('appeal-modal', 6000);
        await sleep(300);
        await tap('appeal-ground-hungry', { scrollWait: 360, moveWait: 220, after: 400 });
        await tap('appeal-submit', { scrollWait: 360, moveWait: 220, after: 520 });
        await waitFor('appeal-result-title', 6000);
        mark('appeal result');
        await sleep(1400);
        await tap('appeal-close', { scrollWait: 340, moveWait: 200, after: 520 });
        mark('appeal closed');
        await sleep(100);

        let firstServe = true;
        let guard = 0;
        while (!cancelled && qPrefix('serve-task-').length > 0 && guard < 6) {
          guard += 1;
          await tapFirstPrefix(
            'serve-task-',
            firstServe
              ? { scrollWait: 420, moveWait: 220, after: 450 }
              : { scroll: false, moveWait: 160, after: 420 }
          );
          firstServe = false;
          await sleep(80);
        }
        mark('sentence served');
        await waitFor('result-share', 5000);
        await scrollTo('result-share', 'center', 520);
        await sleep(1000);
        mark('closed result');
        await tap('case-back', { block: 'start', scrollWait: 440, moveWait: 240, after: 680 });
        await waitFor('docket-screen', 9000);
        await sleep(420);

        // ---------------- IV. The record ----------------
        mark('record');
        await tap('dock-record', { scroll: false, moveWait: 240, after: 700 });
        await waitFor('record-screen', 10000);
        await sleep(450);
        await scrollTo('grudge-board', 'start', 540);
        await sleep(950);
        mark('grudge board');
        await tap('grudge-row-sofia', { scroll: false, moveWait: 220, after: 560 });
        await waitFor('record-detail-screen', 10000);
        await sleep(450);
        await scrollTo('record-entry-sofia-r1', 'center', 600);
        mark('rap sheet');
        await sleep(1350);

        showEndCard();
      } catch (err) {
        if (cancelled) return;
        // eslint-disable-next-line no-console
        console.warn('[film] stopped early:', err);
        showEndCard();
      }
    }

    async function moveDotToTestId(testId: string) {
      const el = await waitFor(testId, 8000);
      const rect = el.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      await moveDot(x, y, 300);
    }

    const timeout = window.setTimeout(() => {
      run();
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      cancelAnimationFrame(raf);
      replay.removeEventListener('click', onReplay);
      layer.remove();
    };
  }, []);

  return null;
}
