import '@fontsource/newsreader/latin-400.css';
import '@fontsource/newsreader/latin-400-italic.css';
import '@fontsource/newsreader/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';

import './styles.css';
import {
  getState,
  setAllSwitches,
  setAmbience,
  setFinish,
  setSoundEnabled,
  subscribe,
  toggleSwitch,
  type Ambience,
  type Finish,
  type OrderPlan,
  type PairFinish,
} from './state';
import { playSwitchClick } from './audio';
import type { Lamp3DController } from './lamp3d';
import { mountRadioDemo } from './radioDemo';
import { renderBlueprintSvg } from './blueprintSvg';
import { mountStairwellScene } from './stairwellScene';
import { formatSelectionSummary, validateEmailAddress } from './emailForm';

function init(): void {
  const initial = getState();
  let lamp3d: Lamp3DController | null = null;

  // 1. Build accessible switch buttons in hero dock immediately for fast first paint
  const switchBtnsHost = document.getElementById('hero-switch-buttons');
  const dockSwitchBtns: HTMLButtonElement[] = [];

  if (switchBtnsHost) {
    for (let i = 0; i < 6; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-switch-btn';
      btn.setAttribute('aria-label', `Switch ${i + 1}`);
      btn.setAttribute('aria-pressed', initial.switches[i] ? 'true' : 'false');
      btn.innerHTML = `<span class="dock-switch-pip" aria-hidden="true"></span><span>${i + 1}</span>`;
      btn.addEventListener('click', () => {
        const nextOn = toggleSwitch(i, 'controls');
        playSwitchClick(nextOn, getState().soundEnabled);
      });
      switchBtnsHost.appendChild(btn);
      dockSwitchBtns.push(btn);
    }
  }

  // 2. Mount Two Streets Away live radio demo
  const radioHost = document.getElementById('radio-demo-host');
  const radioDemo = radioHost
    ? mountRadioDemo(
        radioHost,
        initial.switches,
        initial.finish,
        initial.reducedMotion,
        (idx, side) => {
          const nextOn = toggleSwitch(
            idx,
            side === 'home' ? 'radio-home' : 'radio-grandma'
          );
          playSwitchClick(nextOn, getState().soundEnabled);
        }
      )
    : null;

  // 3. Render orthographic blueprint SVG
  const blueprintHost = document.getElementById('blueprint-host');
  const blueprint = blueprintHost
    ? renderBlueprintSvg(blueprintHost, initial.switches)
    : null;

  // 4. Mount "From the top of the stairs" live coded scene
  const stairwellCanvas = document.getElementById(
    'stairwell-canvas'
  ) as HTMLCanvasElement | null;
  const stairwell = stairwellCanvas
    ? mountStairwellScene(stairwellCanvas, initial.switches, initial.reducedMotion)
    : null;

  const stairPresetBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-stair-preset]')
  );
  for (const btn of stairPresetBtns) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.stairPreset;
      if (mode === '0') {
        setAllSwitches([false, false, false, false, false, false], 'controls');
        playSwitchClick(false, getState().soundEnabled);
      } else if (mode === '1') {
        setAllSwitches([true, false, false, false, false, false], 'controls');
        playSwitchClick(true, getState().soundEnabled);
      } else {
        setAllSwitches([true, false, true, true, false, false], 'controls');
        playSwitchClick(true, getState().soundEnabled);
      }
    });
  }

  // 5. Wire finish, ambience, sound, and camera reset controls
  const finishBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-finish-btn]')
  );
  const finishCards = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-finish-card]')
  );
  const ambienceBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-ambience-btn]')
  );
  const soundBtn = document.getElementById('sound-toggle-btn');
  const resetViewBtn = document.getElementById('reset-view-btn');
  const brandPip = document.getElementById('brand-pip');
  const heroLitCount = document.getElementById('hero-lit-count');
  const stairwellStatus = document.getElementById('stairwell-status');

  for (const btn of finishBtns) {
    btn.addEventListener('click', () => {
      setFinish(btn.dataset.finishBtn as Finish);
    });
  }

  for (const card of finishCards) {
    card.addEventListener('click', () => {
      setFinish(card.dataset.finishCard as Finish);
    });
  }

  for (const btn of ambienceBtns) {
    btn.addEventListener('click', () => {
      setAmbience(btn.dataset.ambienceBtn as Ambience);
    });
  }

  soundBtn?.addEventListener('click', () => {
    const next = !getState().soundEnabled;
    setSoundEnabled(next);
    if (next) playSwitchClick(true, true);
  });

  resetViewBtn?.addEventListener('click', () => {
    lamp3d?.resetView();
  });

  // Keyboard shortcuts 1-6 when not typing inside a form field
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (e.key >= '1' && e.key <= '6') {
      const idx = Number.parseInt(e.key, 10) - 1;
      const nextOn = toggleSwitch(idx, 'keyboard');
      playSwitchClick(nextOn, getState().soundEnabled);
    }
  });

  // 6. Reserve form & plan/finish state
  let selectedPlan: OrderPlan = 'single';
  let singleFinish: Finish = initial.finish;
  let pairFinish: PairFinish = 'one-of-each';
  const submittedEmails = new Set<string>();

  const planBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-plan]')
  );
  const finishOptionsHost = document.getElementById('reserve-finish-options');
  const form = document.getElementById('reserve-form') as HTMLFormElement | null;
  const emailInput = document.getElementById('reserve-email') as HTMLInputElement | null;
  const feedbackEl = document.getElementById('reserve-feedback');

  const renderReserveFinishOptions = () => {
    if (!finishOptionsHost) return;
    finishOptionsHost.innerHTML = '';

    const choices: { id: string; label: string; active: boolean; onPick: () => void }[] =
      selectedPlan === 'single'
        ? [
            {
              id: 'brass',
              label: 'Brass',
              active: singleFinish === 'brass',
              onPick: () => {
                singleFinish = 'brass';
                setFinish('brass');
                renderReserveFinishOptions();
              },
            },
            {
              id: 'black',
              label: 'Black',
              active: singleFinish === 'black',
              onPick: () => {
                singleFinish = 'black';
                setFinish('black');
                renderReserveFinishOptions();
              },
            },
          ]
        : [
            {
              id: 'one-of-each',
              label: 'One brass, one black',
              active: pairFinish === 'one-of-each',
              onPick: () => {
                pairFinish = 'one-of-each';
                renderReserveFinishOptions();
              },
            },
            {
              id: 'both-brass',
              label: 'Two in brass',
              active: pairFinish === 'both-brass',
              onPick: () => {
                pairFinish = 'both-brass';
                setFinish('brass');
                renderReserveFinishOptions();
              },
            },
            {
              id: 'both-black',
              label: 'Two in black',
              active: pairFinish === 'both-black',
              onPick: () => {
                pairFinish = 'both-black';
                setFinish('black');
                renderReserveFinishOptions();
              },
            },
          ];

    for (const c of choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `finish-pill${c.active ? ' is-selected' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', c.active ? 'true' : 'false');
      btn.textContent = c.label;
      btn.addEventListener('click', c.onPick);
      finishOptionsHost.appendChild(btn);
    }
  };

  for (const pBtn of planBtns) {
    pBtn.addEventListener('click', () => {
      const plan = pBtn.dataset.plan as OrderPlan;
      selectedPlan = plan;
      for (const other of planBtns) {
        const active = other.dataset.plan === plan;
        other.classList.toggle('is-selected', active);
        other.setAttribute('aria-checked', active ? 'true' : 'false');
      }
      renderReserveFinishOptions();
    });
  }

  renderReserveFinishOptions();

  if (form && emailInput && feedbackEl) {
    const clearErrorOnType = () => {
      if (emailInput.getAttribute('aria-invalid') === 'true') {
        emailInput.removeAttribute('aria-invalid');
        feedbackEl.className = 'form-feedback';
        feedbackEl.textContent = '';
      }
    };
    emailInput.addEventListener('input', clearErrorOnType);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const result = validateEmailAddress(emailInput.value);

      if (!result.valid) {
        emailInput.setAttribute('aria-invalid', 'true');
        feedbackEl.className = 'form-feedback is-error';
        feedbackEl.textContent = result.message;
        emailInput.focus();
        return;
      }

      emailInput.removeAttribute('aria-invalid');
      const summary = formatSelectionSummary(selectedPlan, singleFinish, pairFinish);
      const alreadyListed = submittedEmails.has(result.normalized);
      submittedEmails.add(result.normalized);

      feedbackEl.className = 'form-feedback is-success';
      feedbackEl.innerHTML = '';

      const lead = document.createElement('strong');
      lead.textContent = alreadyListed ? 'Preference updated. ' : 'You are on the list. ';
      const rest = document.createElement('span');
      rest.textContent = `We noted ${result.normalized} for ${summary}, and will write when orders open on the first of the month.`;

      feedbackEl.appendChild(lead);
      feedbackEl.appendChild(rest);
      emailInput.value = '';
    });
  }

  // 7. Unified state sync across every visual on the page
  const renderUI = () => {
    const s = getState();
    const litCount = s.switches.filter(Boolean).length;

    brandPip?.classList.toggle('is-off', litCount === 0);

    if (heroLitCount) {
      heroLitCount.textContent =
        litCount === 0 ? 'All 6 switches off' : `${litCount} of 6 glowing`;
    }

    if (stairwellStatus) {
      stairwellStatus.textContent =
        litCount === 0
          ? 'Front hall dark'
          : litCount === 1
            ? '1 light glowing below'
            : `${litCount} lights glowing below`;
    }

    for (let i = 0; i < dockSwitchBtns.length; i++) {
      const on = s.switches[i];
      dockSwitchBtns[i].classList.toggle('is-on', on);
      dockSwitchBtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    for (const btn of finishBtns) {
      const active = btn.dataset.finishBtn === s.finish;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    for (const card of finishCards) {
      const active = card.dataset.finishCard === s.finish;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    for (const btn of ambienceBtns) {
      const active = btn.dataset.ambienceBtn === s.ambience;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    if (soundBtn) {
      soundBtn.textContent = s.soundEnabled ? 'Click: On' : 'Click: Off';
      soundBtn.setAttribute('aria-pressed', s.soundEnabled ? 'true' : 'false');
    }
  };

  renderUI();

  subscribe((s, changed) => {
    renderUI();

    if (changed === 'switches') {
      lamp3d?.setSwitches(s.switches);
      radioDemo?.sync(s.switches, s.finish, s.reducedMotion, s.lastChange);
      blueprint?.update(s.switches);
      stairwell?.update(s.switches, s.reducedMotion);
    } else if (changed === 'finish') {
      lamp3d?.setFinish(s.finish);
      radioDemo?.sync(s.switches, s.finish, s.reducedMotion, null);
      if (selectedPlan === 'single') {
        singleFinish = s.finish;
        renderReserveFinishOptions();
      }
    } else if (changed === 'ambience') {
      lamp3d?.setAmbience(s.ambience);
    } else if (changed === 'reducedMotion') {
      lamp3d?.setReducedMotion(s.reducedMotion);
      radioDemo?.sync(s.switches, s.finish, s.reducedMotion, null);
      stairwell?.update(s.switches, s.reducedMotion);
    }
  });

  // 8. Defer Three.js WebGL2 chunk load until after first composite paint so FCP is immediate
  const lampHost = document.getElementById('lamp-3d-canvas');
  if (lampHost) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        import('./lamp3d')
          .then(({ mountLamp3D }) => {
            const cur = getState();
            lamp3d = mountLamp3D({
              container: lampHost,
              initialSwitches: cur.switches,
              initialFinish: cur.finish,
              initialAmbience: cur.ambience,
              reducedMotion: cur.reducedMotion,
              onToggleSwitch: (idx) => {
                const nextOn = toggleSwitch(idx, 'hero');
                playSwitchClick(nextOn, getState().soundEnabled);
              },
            });
          })
          .catch(() => {
            // Keeps the clean SVG silhouette if WebGL is unavailable
          });
      });
    });
  }
}

init();
