import { audio } from './audio';
import type { NavTab } from '../types';

export interface FilmActions {
  setTab: (tab: NavTab) => void;
  selectReviewCard: (id: string) => void;
  setWorkbenchSelection: (bankIds: string[], bookIds: string[]) => void;
  closeDrawer: () => void;
}

/**
 * Runs a deterministic 60-second showcase of the real application when ?film=1 is set.
 * No fake overlays or slides — only real UI navigation, clicks, scrolling, and audio.
 */
export function startFilmChoreography(actions: FilmActions): () => void {
  const timers: number[] = [];
  let activeHighlight: Element | null = null;

  const clearHighlight = () => {
    if (activeHighlight) {
      activeHighlight.classList.remove('film-focus-ring');
      activeHighlight = null;
    }
  };

  const highlightEl = (selector: string): HTMLElement | null => {
    clearHighlight();
    const el = document.querySelector(selector) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('film-focus-ring');
      activeHighlight = el;
    }
    return el;
  };

  const clickEl = (selector: string) => {
    const el = document.querySelector(selector) as HTMLElement | null;
    if (el) {
      el.click();
    }
  };

  const at = (ms: number, fn: () => void) => {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
  };

  // Start gentle acoustic film score
  audio.setMuted(false);
  audio.unlock();
  at(350, () => {
    audio.startFilmAmbience('warm');
  });

  // 0:00 – 0:06.8: Open on Auto-Matched (hundreds already done), expand Cardpoint batch, verify page
  at(1400, () => {
    highlightEl('[data-match-row="B0024"]');
    audio.playTick();
  });
  at(2200, () => {
    clickEl('[data-match-row="B0024"]');
    audio.playSelect(true);
  });
  at(4200, () => {
    highlightEl('[data-action="verify-page"]');
  });
  at(5000, () => {
    clickEl('[data-action="verify-page"]');
  });
  at(6000, () => {
    clearHighlight();
  });

  // 0:06.8 – 0:14.8: Clear #1 — Needs Thought (Harrow Landing 4-invoice batch $2,579.46)
  at(6800, () => {
    highlightEl('[data-nav="review"]');
    audio.playTick();
  });
  at(7400, () => {
    clearHighlight();
    actions.setTab('review');
  });
  at(8300, () => {
    const cardSel = '[data-card-id="rev-match-B0096-E0134_E0135_E0139_E0140"]';
    highlightEl(cardSel);
    actions.selectReviewCard('rev-match-B0096-E0134_E0135_E0139_E0140');
    audio.playTick();
  });
  at(10800, () => {
    highlightEl('[data-action="accept-primary"]');
  });
  at(12100, () => {
    clickEl('[data-action="accept-primary"]');
    clearHighlight();
  });

  // 0:14.8 – 0:22.8: Clear #2 — Digit Transposition Typo (Marl Bay $504.12 vs $540.12)
  at(14800, () => {
    const cardSel = '[data-card-id="rev-match-B0127-E0179"]';
    highlightEl(cardSel);
    actions.selectReviewCard('rev-match-B0127-E0179');
    audio.playTick();
  });
  at(18600, () => {
    highlightEl('[data-action="accept-primary"]');
  });
  at(20200, () => {
    clickEl('[data-action="accept-primary"]');
    clearHighlight();
  });

  // 0:22.8 – 0:34.5: Clear #3 — Hand-Match 2-to-1 Installments in Manual Workbench!
  at(22800, () => {
    highlightEl('[data-nav="workbench"]');
    audio.playTick();
  });
  at(23500, () => {
    clearHighlight();
    actions.setWorkbenchSelection([], []);
    actions.setTab('workbench');
  });
  at(24600, () => {
    highlightEl('[data-wb-book="E0520"]');
    audio.playTick();
  });
  at(25400, () => {
    clickEl('[data-wb-book="E0520"]');
  });
  at(27000, () => {
    highlightEl('[data-wb-bank="B0336"]');
  });
  at(27800, () => {
    clickEl('[data-wb-bank="B0336"]');
  });
  at(29400, () => {
    highlightEl('[data-wb-bank="B0381"]');
  });
  at(30200, () => {
    clickEl('[data-wb-bank="B0381"]');
  });
  at(31800, () => {
    highlightEl('[data-action="wb-match"]');
  });
  at(33000, () => {
    clickEl('[data-action="wb-match"]');
    clearHighlight();
  });

  // 0:34.5 – 0:44.0: Balance Proof + Drill-Down Drawer + Accountant Handover
  at(34600, () => {
    highlightEl('[data-nav="proof"]');
    audio.playTick();
  });
  at(35300, () => {
    clearHighlight();
    actions.setTab('proof');
    audio.playProofChord();
  });
  at(37400, () => {
    highlightEl('[data-proof-row="adj-cardpoint-fees"]');
  });
  at(38200, () => {
    clickEl('[data-proof-row="adj-cardpoint-fees"]');
    audio.playSelect(true);
    clearHighlight();
  });
  at(40800, () => {
    actions.closeDrawer();
    highlightEl('[data-nav="handover"]');
  });
  at(41400, () => {
    clearHighlight();
    actions.setTab('handover');
    audio.playTick();
  });

  // 0:44.0 – 0:60.0: The Reveal — For the Owner (Colm Pell ..9038)
  at(44000, () => {
    highlightEl('[data-nav="owner"]');
  });
  at(44800, () => {
    clearHighlight();
    actions.setTab('owner');
    audio.stopFilmAmbience();
    audio.playOwnerReveal();
  });
  at(46800, () => {
    audio.startFilmAmbience('grave');
  });
  at(48600, () => {
    const view = document.querySelector('[data-owner-view="true"]') as HTMLElement | null;
    if (view) {
      view.scrollTo({ top: 380, behavior: 'smooth' });
    }
  });
  at(53200, () => {
    highlightEl('[data-owner-row="B0296"]');
    audio.playTick();
  });
  at(54400, () => {
    clickEl('[data-owner-row="B0296"]');
    audio.playSelect(true);
    clearHighlight();
  });
  at(59400, () => {
    audio.stopFilmAmbience();
  });

  return () => {
    timers.forEach((id) => window.clearTimeout(id));
    clearHighlight();
    audio.stopFilmAmbience();
  };
}
