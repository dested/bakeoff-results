// Film mode only: a visible "finger" so the viewer can follow every tap. Plain DOM, no React, web only.
let root: HTMLDivElement | null = null;
let dot: HTMLDivElement | null = null;
let cur = { x: 215, y: 700 };
let fadeTimer: ReturnType<typeof setTimeout> | null = null;

function ensure() {
  if (root || typeof document === 'undefined') return;
  root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
  dot = document.createElement('div');
  dot.style.cssText =
    'position:absolute;left:-27px;top:-27px;width:54px;height:54px;border-radius:50%;' +
    'background:rgba(242,177,52,0.14);border:4px solid rgba(255,255,255,0.97);box-shadow:0 0 0 3px rgba(18,61,48,0.7),0 6px 16px rgba(0,0,0,0.3),inset 0 0 0 2px rgba(18,61,48,0.5);' +
    'transform:translate(215px,700px) scale(1);opacity:0;transition:transform 520ms cubic-bezier(.3,.7,.2,1),opacity 250ms;';
  dot.innerHTML = '<div style="position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#F2B134;border:2px solid #fff"></div>';
  root.appendChild(dot);
  document.body.appendChild(root);
}

export const finger = {
  show() {
    ensure();
    if (dot) dot.style.opacity = '1';
  },
  hide() {
    if (dot) dot.style.opacity = '0';
  },
  async moveTo(x: number, y: number, ms = 520) {
    ensure();
    if (!dot) return;
    if (fadeTimer) clearTimeout(fadeTimer);
    dot.style.transition = `transform ${ms}ms cubic-bezier(.3,.7,.2,1),opacity 250ms`;
    dot.style.opacity = '1';
    dot.style.transform = `translate(${x}px,${y}px) scale(1)`;
    cur = { x, y };
    await new Promise((r) => setTimeout(r, ms));
  },
  async press() {
    ensure();
    if (!dot) return;
    dot.style.transition = 'transform 90ms ease-out';
    dot.style.transform = `translate(${cur.x}px,${cur.y}px) scale(0.72)`;
    // ripple
    const ring = document.createElement('div');
    ring.style.cssText = `position:absolute;left:${cur.x - 30}px;top:${cur.y - 30}px;width:60px;height:60px;border-radius:50%;border:4px solid rgba(242,177,52,0.95);opacity:0.9;`;
    root!.appendChild(ring);
    ring.animate([{ transform: 'scale(0.8)', opacity: 0.95 }, { transform: 'scale(2.3)', opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => ring.remove();
    await new Promise((r) => setTimeout(r, 110));
    dot.style.transition = 'transform 160ms ease-out, opacity 400ms';
    dot.style.transform = `translate(${cur.x}px,${cur.y}px) scale(1)`;
    // the finger lifts away shortly after, so it never sits on top of what you are meant to read
    if (fadeTimer) clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => {
      if (dot) dot.style.opacity = '0';
    }, 650);
  },
};
