import React, { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { sound } from '../sound.ts';

interface FilmDirectorProps {
  onDropSampleFile: (name: string) => Promise<void>;
  onSetDragging: (dragging: boolean) => void;
}

const FILM_FILE = 'Halfmoon Yoga - Sheet1.csv';

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForSelector(selector: string, timeoutMs = 8000): Promise<HTMLElement | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) return el;
    await sleep(60);
  }
  return null;
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  if (setter) {
    setter.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function FilmDirector({ onDropSampleFile, onSetDragging }: FilmDirectorProps) {
  const [cursor, setCursor] = useState({ x: 1480, y: 840, visible: false, clicking: false });
  const [dragGhost, setDragGhost] = useState<{ x: number; y: number; visible: boolean }>({
    x: 1500,
    y: 860,
    visible: false,
  });
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    let cancelled = false;

    const moveToEl = async (el: HTMLElement, durationMs = 700, offsetY = 0) => {
      if (cancelled) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await sleep(220);
      const rect = el.getBoundingClientRect();
      const x = Math.round(rect.left + rect.width * 0.5);
      const y = Math.round(rect.top + rect.height * 0.5 + offsetY);
      setCursor((c) => ({ ...c, x, y, visible: true }));
      await sleep(durationMs);
    };

    const clickEl = async (el: HTMLElement, playClickSound = true) => {
      if (cancelled) return;
      setCursor((c) => ({ ...c, clicking: true }));
      if (playClickSound) sound.playClick();
      await sleep(110);
      el.click();
      await sleep(140);
      setCursor((c) => ({ ...c, clicking: false }));
    };

    const run = async () => {
      // Kick off warm ambient bed right away
      sound.startAmbience();

      // 0.0 - 1.2s: Initial clean empty landing page
      await sleep(900);
      if (cancelled) return;

      // 1.2 - 3.6s: Drag "Halfmoon Yoga - Sheet1.csv" card into drop zone
      const dropEl = await waitForSelector('[data-film="drop-target"]');
      if (!dropEl || cancelled) return;

      setCursor({ x: 1560, y: 820, visible: true, clicking: false });
      setDragGhost({ x: 1575, y: 835, visible: true });
      await sleep(250);

      const dropRect = dropEl.getBoundingClientRect();
      const dropX = Math.round(dropRect.left + dropRect.width * 0.5);
      const dropY = Math.round(dropRect.top + dropRect.height * 0.5);

      setCursor({ x: dropX, y: dropY, visible: true, clicking: false });
      setDragGhost({ x: dropX + 16, y: dropY + 14, visible: true });
      await sleep(750);
      if (cancelled) return;

      onSetDragging(true);
      await sleep(550);
      if (cancelled) return;

      // Release file into drop zone!
      setDragGhost((g) => ({ ...g, visible: false }));
      onSetDragging(false);
      sound.playDrop();
      await onDropSampleFile(FILM_FILE);
      if (cancelled) return;

      // 3.6 - 10.5s: Instant customer reveal — linger and scroll smoothly through real customers
      await waitForSelector('[data-film="commit-btn"]');
      await sleep(2400);
      if (cancelled) return;

      window.scrollTo({ top: 380, behavior: 'smooth' });
      await sleep(2200);
      if (cancelled) return;

      window.scrollTo({ top: 0, behavior: 'smooth' });
      await sleep(1200);
      if (cancelled) return;

      // 10.5 - 17.5s: Columns tab — check all 12 columns & transforms (Zip 4188->04188, Joined 40609->2011-03-07, extra kept!)
      const colsTab = await waitForSelector('[data-film="tab-columns"]');
      if (colsTab && !cancelled) {
        await moveToEl(colsTab, 650);
        await clickEl(colsTab);
        await sleep(1600);
        window.scrollTo({ top: 520, behavior: 'smooth' });
        await sleep(2800);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        await sleep(1000);
      }

      // 16.5 - 22.0s: Commit 605 ready rows right away (good rows don't wait!)
      const commitBtn = await waitForSelector('[data-film="commit-btn"]');
      if (commitBtn && !cancelled) {
        await moveToEl(commitBtn, 700);
        await clickEl(commitBtn, false);
        await waitForSelector('[data-film="commit-receipt"]');
        await sleep(2600);
      }

      // 22.0 - 25.0s: Switch to Waiting tab (15 waiting rows grouped into jobs)
      const waitTab = await waitForSelector('[data-film="tab-waiting"]');
      if (waitTab && !cancelled) {
        await moveToEl(waitTab, 650);
        await clickEl(waitTab);
        await sleep(1800);
      }

      // 25.0 - 29.8s: Batch fix #1 — clear all 9 ruined scientific-notation phones in ONE click!
      const sciBtn = await waitForSelector('[data-film="batch-btn-phone_sci_notation-clear_field"]');
      if (sciBtn && !cancelled) {
        await moveToEl(sciBtn, 750);
        await clickEl(sciBtn, false);
        await sleep(2300);
      }

      // 29.8 - 34.0s: Batch fix #2 — clear all 3 #N/A street addresses in ONE click!
      const naBtn = await waitForSelector('[data-film="batch-btn-street_excel_error:#N/A-clear_field"]');
      if (naBtn && !cancelled) {
        await moveToEl(naBtn, 700);
        await clickEl(naBtn, false);
        await sleep(2000);
      }

      // 34.0 - 37.0s: Fix broken email line 5 (viola.cunningham@orrinnet.) via 1-click completion chip
      const fix5 = await waitForSelector('[data-film="quick-fix-5"]');
      if (fix5 && !cancelled) {
        await moveToEl(fix5, 650);
        await clickEl(fix5, false);
        await sleep(1400);
      }

      // 37.0 - 39.8s: Fix broken email line 555 (billcheung at post.example) via 1-click chip
      const fix555 = await waitForSelector('[data-film="quick-fix-555"]');
      if (fix555 && !cancelled) {
        await moveToEl(fix555, 650);
        await clickEl(fix555, false);
        await sleep(1300);
      }

      // 39.8 - 44.5s: Type the domain live into the LAST waiting row (line 309: claire.buchholz30)!
      const input309 = (await waitForSelector('[data-film="fix-input-309"]')) as HTMLInputElement | null;
      if (input309 && !cancelled) {
        await moveToEl(input309, 600);
        await clickEl(input309);
        input309.focus();
        const suffix = '@orrinnet.example';
        let cur = input309.value;
        for (const ch of suffix) {
          if (cancelled) return;
          cur += ch;
          setNativeInputValue(input309, cur);
          sound.playKey();
          await sleep(68);
        }
        await sleep(220);
        const save309 = await waitForSelector('[data-film="save-fix-309"]');
        if (save309 && !cancelled) {
          await moveToEl(save309, 450);
          await clickEl(save309, false);
        }
        await waitForSelector('[data-film="waiting-all-clear"]');
        await sleep(1100);
      }

      // 44.5 - 48.0s: Commit the final 15 fixed customers!
      const finalCommit = await waitForSelector('[data-film="all-clear-commit-btn"]');
      if (finalCommit && !cancelled) {
        await moveToEl(finalCommit, 600);
        await clickEl(finalCommit, false);
        await sleep(1800);
      }

      // 48.0 - 52.5s: Open Customer Book showing all 620 clean customers!
      const navBook = await waitForSelector('[data-film="nav-book"]');
      if (navBook && !cancelled) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        await moveToEl(navBook, 600);
        await clickEl(navBook);
        await sleep(2900);
      }

      // 52.5 - 58.0s: Open Import History & take the WHOLE import back!
      const navHist = await waitForSelector('[data-film="nav-history"]');
      if (navHist && !cancelled) {
        await moveToEl(navHist, 600);
        await clickEl(navHist);
        await sleep(1400);
      }

      const undoBtn = await waitForSelector('[data-film="history-undo-btn"]');
      if (undoBtn && !cancelled) {
        await moveToEl(undoBtn, 650);
        await clickEl(undoBtn);
        await sleep(1800);
      }

      const confirmUndo = await waitForSelector('[data-film="confirm-undo-btn"]');
      if (confirmUndo && !cancelled) {
        await moveToEl(confirmUndo, 600);
        await clickEl(confirmUndo, false);
        await sleep(2000);
      }

      // Park cursor gently out of the way for clean final frame
      if (!cancelled) {
        setCursor((c) => ({ ...c, x: 1680, y: 920 }));
      }
    };

    run().catch((err) => console.error('Film choreography error:', err));

    return () => {
      cancelled = true;
      sound.stopAmbience();
    };
  }, [onDropSampleFile, onSetDragging]);

  return (
    <>
      {dragGhost.visible && (
        <div
          className="film-drag-ghost"
          style={{
            transform: `translate3d(${dragGhost.x}px, ${dragGhost.y}px, 0)`,
          }}
        >
          <FileSpreadsheet size={18} style={{ color: 'var(--plum)' }} />
          <span>{FILM_FILE}</span>
        </div>
      )}

      {cursor.visible && (
        <div
          className={`film-cursor ${cursor.clicking ? 'clicking' : ''}`}
          style={{
            transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
          }}
        >
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
            <path
              d="M4.5 3.2L20.8 12.6L13.6 14.5L10.4 21.5L4.5 3.2Z"
              fill="#1D1B18"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}
    </>
  );
}
