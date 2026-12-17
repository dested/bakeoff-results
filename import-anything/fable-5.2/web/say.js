// Numbers and dates the way people say them.
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const int = n => Number(n).toLocaleString('en-US');
export const plural = (n, one) => `${int(n)} ${n === 1 ? one : one + (one.endsWith('s') ? 'es' : 's')}`;
export const money = (c, cur = { sign: '' }) => {
  const s = (Math.abs(c) / 100).toLocaleString(cur?.comma ? 'de-DE' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), sign = cur?.sign || '';
  return (c < 0 ? '−' : '') + (cur?.after ? s + sign : cur?.comma && sign ? `${s} ${sign.trim()}` : sign + s); // 29,85 € where commas are the custom
};
export const sayDate = v => { const [y, m, d] = v.split('-').map(Number); return `${d} ${M[m - 1].slice(0, 3)} ${y}`; };
export const day = iso => { const d = new Date(iso); return `${d.getDate()} ${M[d.getMonth()]}`; };
export const stampTime = iso => { const d = new Date(iso); return `${d.getDate()} ${M[d.getMonth()].slice(0, 3)} ${d.getFullYear()}  ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const listOf = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
