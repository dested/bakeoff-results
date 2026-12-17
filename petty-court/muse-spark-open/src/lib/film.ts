// Shared film helpers — shows a fake tap cursor
export function filmTap(x: number, y: number) {
  if (typeof document === "undefined") return;
  const el = document.createElement("div");
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,210,63,0.45);border:2px solid #FFD23F;pointer-events:none;z-index:9999;transition:transform 0.15s,opacity 0.4s;`;
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = "scale(0.7)"; });
  setTimeout(() => { el.style.opacity = "0"; el.style.transform = "scale(1.4)"; }, 200);
  setTimeout(() => el.remove(), 700);
}
