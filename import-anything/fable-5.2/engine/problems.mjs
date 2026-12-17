// Forty rows with the same problem are one job.
import { norm } from './words.mjs';

const n = (k, one, many) => (k === 1 ? one : many.replace('#', k.toLocaleString('en-US')));
const TITLES = {
  'email-at': k => [n(k, 'An e-mail address has “at” where the @ should be', '# e-mail addresses have “at” where the @ should be')],
  'email-two-ats': k => [n(k, 'An e-mail address has two @ signs', '# e-mail addresses have two @ signs')],
  'email-cut': k => [n(k, 'An e-mail address is cut off at the end', '# e-mail addresses are cut off at the end')],
  'email-no-at': k => [n(k, 'An e-mail address has no @ in it', '# e-mail addresses have no @ in them')],
  'email-space': k => [n(k, 'An e-mail address has a space in it', '# e-mail addresses have a space in them')],
  'email-comma': k => [n(k, 'An e-mail address has a comma for a dot', '# e-mail addresses have a comma for a dot')],
  'email-dots': k => [n(k, 'An e-mail address has two dots in a row', '# e-mail addresses have two dots in a row')],
  'email-broken': k => [n(k, 'An e-mail address isn’t quite one', '# e-mail addresses aren’t quite right')],
  'email-words': k => [n(k, 'There is something else where an e-mail address should be', '# rows have something else where the e-mail address should be')],
  'phone-ruined': k => [n(k, 'A phone number was ruined by a spreadsheet', '# phone numbers were ruined by a spreadsheet'), 'It rounded them off, so the last digits are gone from the file. If you know a number, type it. If not, leave it empty.'],
  'phone-short': k => [n(k, 'A phone number is too short', '# phone numbers are too short')],
  'phone-long': k => [n(k, 'A phone number is too long', '# phone numbers are too long')],
  'phone-words': k => [n(k, 'There is something else where a phone number should be', '# rows have something else where the phone number should be')],
  'date-impossible': k => [n(k, 'A date that doesn’t exist', '# dates that don’t exist'), 'Type the right day, or leave it empty.'],
  'date-part': k => [n(k, 'A date with part of it missing', '# dates with part missing'), 'The book keeps whole dates. Type one, or leave it empty.'],
  'date-unreadable': k => [n(k, 'A date that can’t be read', '# dates that can’t be read'), 'Type the date, or leave it empty.'],
  'money-unreadable': k => [n(k, 'An amount that can’t be read', '# amounts that can’t be read')],
  'money-ruined': k => [n(k, 'An amount was ruined by a spreadsheet', '# amounts were ruined by a spreadsheet')],
  'lost-letter': k => [n(k, 'A letter is missing', '# rows have a letter missing'), 'An older program threw it away before the file got here.'],
  'not-a-name': k => [n(k, 'A name that isn’t a name', '# names that aren’t names')],
  'no-name': k => [n(k, 'Somebody has no name', '# people have no name'), 'The e-mail address often gives it away.'],
  'no-contact': k => [n(k, 'Somebody has no e-mail and no phone number', '# people have no e-mail and no phone number'), 'The book needs one of the two. If you don’t know either, leave them out.'],
};
const WHAT = { name: 'name', email: 'e-mail address', phone: 'phone number', street: 'street', city: 'town', postcode: 'postcode', since: 'date', owesCents: 'amount', mayEmail: 'answer' };

export function groupProblems(i) {
  const groups = new Map();
  for (const r of i.rows.values()) {
    if (i.in.has(r.line) || i.parked.has(r.line) || !r.problems.length) continue;
    const p = r.problems[0];
    const key = [p.field, p.kind, p.kind === 'yesno' || p.kind === 'sheet-error' ? norm(p.raw) || p.raw : ''].join('|');
    if (!groups.has(key)) groups.set(key, { key, field: p.field, kind: p.kind, rows: [] });
    const others = r.problems.some(q => q.field === 'email' || q.field === 'phone');
    // leaving it out is only an answer when there is still a way to reach them
    const reach = p.field === 'email' ? !!r.v.phone : p.field === 'phone' ? !!r.v.email : true;
    groups.get(key).rows.push({ line: r.line, raw: p.raw, reason: p.reason, typed: !!p.typed, suggestion: p.suggestion || null, canBlank: p.field !== 'name' && p.kind !== 'no-contact' && reach, left: r.problems.length, others, v: r.v });
  }
  const out = [...groups.values()].map(g => {
    const k = g.rows.length;
    let [title, help = ''] = TITLES[g.kind]?.(k) || ['', ''];
    if (g.kind === 'sheet-error') { title = n(k, `A ${WHAT[g.field]} says ${g.rows[0].raw}`, `# ${WHAT[g.field] === 'address' ? 'addresses' : WHAT[g.field] + 's'} say ${g.rows[0].raw}`).replace('A e-mail', 'An e-mail').replace('A amount', 'An amount'); help = 'That is what a spreadsheet writes when it has lost what was there.'; }
    if (g.kind === 'yesno') { title = n(k, `Somebody’s answer to “may we e-mail” is “${g.rows[0].raw}”`, `# answers to “may we e-mail” are “${g.rows[0].raw}”`); help = 'What does that mean in your shop?'; }
    const offers = g.rows.filter(r => r.suggestion).length, blanks = g.rows.filter(r => r.canBlank).length;
    const alike = k > 1 && g.kind === 'sheet-error' && g.field === 'city';
    return { ...g, title, help, offers, blanks, alike, what: WHAT[g.field] };
  });
  // always the same order, so nothing jumps about while somebody is typing
  const order = Object.keys(TITLES), rank = g => (order.indexOf(g.kind) + 1 || order.length + 1) * 10 + ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail'].indexOf(g.field);
  return out.sort((a, b) => rank(a) - rank(b) || (a.key < b.key ? -1 : 1));
}
