/** Remove leading/trailing near-silence (keeps ~15 ms lead and a short tail). */
export function trimSilence(x, sr, thresh = 0.01) {
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const th = peak * thresh;
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < th) a++;
  while (b > a && Math.abs(x[b]) < th) b--;
  a = Math.max(0, a - Math.floor(sr * 0.015));
  b = Math.min(x.length, b + Math.floor(sr * 0.05));
  return x.slice(a, b);
}
