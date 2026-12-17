import { HAND_MAPS } from '../public/js/maps.js';
const R = [0, 17, 23, 30, 38];
for (const h of HAND_MAPS) {
  const m = h.build(); const st = m.stars; const bad = [];
  let minGap = 1e9;
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const d = Math.hypot(st[i].x - st[j].x, st[i].y - st[j].y) - R[st[i].owner >= 0 ? 2 : st[i].level] - R[st[j].owner >= 0 ? 2 : st[j].level];
    if (d < minGap) minGap = d;
    if (d < 38) bad.push(`${i}(${st[i].x.toFixed(0)},${st[i].y.toFixed(0)}) - ${j}(${st[j].x.toFixed(0)},${st[j].y.toFixed(0)}) gap ${d.toFixed(0)}`);
  }
  let oob = st.filter(s => s.x < 50 || s.x > 1550 || s.y < 50 || s.y > 850).length;
  console.log(h.id, 'stars', st.length, 'minGap', minGap.toFixed(0), 'oob', oob, bad.length ? '\n   ' + bad.slice(0, 8).join('\n   ') : '');
}
