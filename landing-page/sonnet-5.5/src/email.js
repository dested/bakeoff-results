/* Shared by the page (inlined at build time) and by the server (imported). */
const TYPOS = {
  'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com',
  'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmail.co': 'gmail.com', 'gmaill.com': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com',
  'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'iclould.com': 'icloud.com', 'icloud.con': 'icloud.com', 'icoud.com': 'icloud.com'
};

function checkEmail(raw) {
  const bad = (message, suggest) => ({ ok: false, message, suggest: suggest || null });
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return bad('Enter your email address and we’ll take it from there.');
  if (/\s/.test(s)) return bad('An email address can’t have spaces in it.');
  if (s.length > 254) return bad('That address is too long to be real.');
  const at = s.indexOf('@');
  if (at < 0) return bad('That’s missing an @. It should look like name@example.com.');
  if (s.indexOf('@', at + 1) >= 0) return bad('There’s more than one @ in that address.');
  const local = s.slice(0, at);
  const domain = s.slice(at + 1).toLowerCase();
  if (!local) return bad('There’s nothing before the @. Add your name or nickname first.');
  if (local.length > 64) return bad('The part before the @ is too long.');
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return bad('The part before the @ has a character email can’t use.');
  if (local[0] === '.' || local[local.length - 1] === '.' || local.indexOf('..') >= 0) return bad('The part before the @ can’t start or end with a dot, or have two in a row.');
  if (!domain) return bad('There’s nothing after the @. Add the mail provider, like gmail.com.');
  if (domain.indexOf('.') < 0) return bad('The part after the @ needs a dot, like example.com.');
  const labels = domain.split('.');
  for (const l of labels) {
    if (!l) return bad('The part after the @ has an empty piece. Check for a stray or doubled dot.');
    if (l.length > 63 || !/^[\p{L}\p{N}]([\p{L}\p{N}-]*[\p{L}\p{N}])?$/u.test(l)) return bad('The part after the @ has a character a domain can’t use.');
  }
  const tld = labels[labels.length - 1];
  if (!/^(\p{L}{2,}|xn--[a-z0-9-]+)$/u.test(tld)) return bad('The ending, like .com, needs at least two letters.');
  if (TYPOS[domain]) return bad('Did you mean ' + local + '@' + TYPOS[domain] + '?', local + '@' + TYPOS[domain]);
  return { ok: true, email: local + '@' + domain };
}
