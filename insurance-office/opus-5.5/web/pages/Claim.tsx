import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Claim, ClaimRow, Customer, FileRow, HistoryRow, Issue, Note, Party, Payment, Policy, Status } from '../../shared/types.ts';
import type { Cover, MoneyState } from '../../shared/rules.ts';
import { LOSS_SHORT, onlyTried } from '../../shared/rules.ts';
import { ago, daysBetween, sayDate } from '../../shared/dates.ts';
import { usd, usdShort } from '../../shared/money.ts';
import { api, ApiError, get, inFilm, newKey, post, upload } from '../lib/api.ts';
import { useKeys, type Binding } from '../lib/keys.ts';
import { back, go } from '../lib/router.ts';
import { boot, claimById, firstOf, me, draftKey, nameOf, pulse, queue, recovered, say, sayError, sayPaid, signPause, today, viewers, watching } from '../lib/store.ts';
import { cue } from '../lib/sound.ts';
import { fieldName, sayAt, sayChange, sayValue, voidWord } from '../lib/changes.ts';
import { Button, cx, Dialog, Empty, Field, Flags, Icon, initials, Kbd, MoneyInput, productIcon, STATUS, StatusMark, useFocus, Who } from '../ui/bits.tsx';
import { FollowUp, PickAdjuster } from '../ui/forms.tsx';
import { fold } from '../ui/List.tsx';

export interface FullClaim {
  row: ClaimRow; claim: Claim; policy: Policy; customer: Customer & { also: { id: string; name: string }[] }; cover: Cover; money: MoneyState | null; payments: Payment[] | null;
  notes: Note[]; hiddenNotes: number; files: FileRow[]; parties: Party[]; history: HistoryRow[]; otherClaims: ClaimRow[]; sameLoss: string[]; betterPolicies: { id: string; insured: string }[]; issues: Issue[];
  whyNot: string | null; team: { id: string; name: string; open: number }[]; viewers: { userId: string; doing: string }[];
}
type Job = 'pay' | 'reserve' | 'estimate' | 'decide' | 'close' | 'hand' | 'back' | 'facts' | 'again' | 'stop';
const DOING: Record<Job, string> = { pay: 'entering a payment', reserve: 'changing the money set aside', estimate: 'entering the estimate', decide: 'deciding', close: 'closing it', hand: 'handing it on', back: 'entering money that came back', facts: 'correcting the facts', again: 'setting a day', stop: 'stopping a payment' };

export function ClaimPage({ id }: { id: string }) {
  const [d, setD] = useState<FullClaim | null>(null), [gone, setGone] = useState('');
  const [job, setJob] = useState<Job | null>(null), [stopping, setStopping] = useState<string | null>(null);
  const [news, setNews] = useState<{ by: string; what: string[]; fields: string[] } | null>(null);
  const shown = useRef<FullClaim | null>(null), note = useRef<HTMLTextAreaElement>(null), chooser = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false), [sending, setSending] = useState(0), [letter, setLetter] = useState(false);
  const row = claimById.value.get(id), p = me.value!;

  const want = useRef(id);
  want.current = id;
  const take = useCallback((n: FullClaim, quiet = false) => {
    // an answer that comes after somebody has moved on to the next claim belongs to the last one
    if (n.claim.id !== want.current) return;
    const old = shown.current;
    if (!quiet && old && old.claim.id === n.claim.id) {
      const fresh = n.history.filter(h => h.id > (old.history.at(-1)?.id ?? 0) && h.userId !== me.value?.id);
      if (fresh.length) setNews({ by: fresh.at(-1)!.userId, what: fresh.map(sayChange), fields: fresh.map(h => h.field) });
    }
    shown.current = n; setD(n); viewers.value = n.viewers;
  }, []);
  const load = useCallback(async () => { try { const n = await get<FullClaim>(`/api/claims/${encodeURIComponent(id)}/full`); take(n); return n; } catch (e) { if (want.current !== id) return null; if (e instanceof ApiError && e.status === 404) setGone(e.message); else sayError(e); return null; } }, [id]);
  useLayoutEffect(() => { shown.current = null; setJob(null); setNews(null); setGone(''); void load(); document.querySelector('.claim-cols')?.scrollTo({ top: 0 }); }, [id]);
  // somebody else changed it, or wrote on it
  const seenRow = useRef(row);
  useEffect(() => { if (seenRow.current === row) return; const same = seenRow.current?.id === row?.id; seenRow.current = row; if (same && shown.current) void load(); }, [row]);
  // the server was away when this was opened
  useEffect(() => { if (recovered.value) void load(); }, [recovered.value]);
  useEffect(() => { watching.value = { claim: id, doing: job ? DOING[job] : '' }; void pulse(); return () => { watching.value = { claim: null, doing: '' }; }; }, [id, job]);

  const q = queue.value, at = q ? q.ids.indexOf(id) : -1;
  const turn = (n: number) => { if (!job && q && at >= 0 && q.ids[at + n]) go(`/claims/${q.ids[at + n]}`, { replace: true }); };
  const open = (j: Job) => { setJob(j); cue('open'); };
  const can = d != null && d.claim.id === id && !d.whyNot, closed = d?.claim.status === 'closed', money = p.role !== 'intake';
  const waiting = d?.payments?.filter(x => x.status === 'waiting') ?? [];
  const mayNote = d != null && p.role !== 'auditor' && (p.role === 'intake' || d.claim.office === p.team);
  const maySign = (x: Payment) => p.role === 'supervisor' && x.enteredBy !== p.id && x.firstSignedBy !== p.id && (d!.claim.office === p.team || !!x.firstSignedBy || nameOf(x.enteredBy) !== '' && boot.value!.people.find(y => y.id === x.enteredBy)?.role === 'supervisor');
  const addFiles = async (list: Iterable<File>) => {
    const files = [...list];
    if (!files.length) return;
    let n = 0;
    setSending(files.length);
    for (const f of files) { try { take(await upload<FullClaim>(`/api/claims/${id}/files`, f), true); n++; } catch (e) { sayError(e); } setSending(x => x - 1); }
    if (n) say(n === 1 ? `${files[0].name} is on the claim.` : `${n} files are on the claim.`);
    void pulse();
  };
  // a photo can be dropped anywhere on the claim, or pasted
  useEffect(() => {
    if (!mayNote) return;
    const paste = (e: ClipboardEvent) => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length) { e.preventDefault(); void addFiles(f.map(x => x.name === 'image.png' ? new File([x], `Pasted ${new Date().toTimeString().slice(0, 5).replace(':', '.')}.png`, { type: x.type }) : x)); } };
    addEventListener('paste', paste);
    return () => removeEventListener('paste', paste);
  }, [mayNote, id]);
  const sign = async (x: Payment) => {
    if (signPause()) return;
    signPause(true);
    try {
      const r = await post(`/api/payments/${x.id}/approve`, { fromReserve: true });
      cue('money');
      if (r.status === 'paid') sayPaid(`Signed. ${usd(x.amountCents)} to ${x.payee} has gone out.`, [x.id]); else say('Signed. It is over your limit, so a second supervisor signs as well.', { quiet: true });
      await Promise.all([load(), pulse()]);
    } catch (e) { sayError(e); }
  };
  // While a form is open the letters that open another one do nothing, or a slip of the finger would throw away what was typed.
  const acts: Binding[] = !d || d.claim.id !== id ? [] : job ? (mayNote ? [{ key: 'n', label: 'Note', run: () => note.current?.focus(), bar: true }] : []) : [
    ...(mayNote ? [{ key: 'n', label: 'Note', run: () => note.current?.focus(), bar: true }, { key: 'u', label: 'Add a photo or a paper', run: () => chooser.current?.click() }] : []),
    ...(d.claim.decision && money ? [{ key: 't', label: 'Letter to the customer', run: () => setLetter(true) }] : []),
    ...(can && money && !closed ? [
      { key: 'p', label: 'Pay', run: () => open('pay'), bar: true }, { key: 'm', label: 'Estimate', run: () => open('estimate'), bar: true }, { key: 'r', label: 'Set aside', run: () => open('reserve'), bar: true },
      { key: 'd', label: 'Decide', run: () => open('decide'), bar: true }, { key: 'c', label: 'Close', run: () => open('close'), bar: true }, { key: 'l', label: 'Diary', run: () => open('again') },
    ] : []),
    ...(can && money ? [{ key: 'b', label: 'Money came back', run: () => open('back') }] : []),
    ...(can && p.role !== 'adjuster' && !closed ? [{ key: 'a', label: 'Hand on', run: () => open('hand'), bar: true }] : []),
    ...(can && !closed ? [{ key: 'w', label: 'Correct the facts', run: () => open('facts') }] : []),
    ...(can && closed ? [{ key: 'o', label: 'Open it again', run: () => void reopen(), bar: true }] : []),
    ...(waiting.some(maySign) ? [{ key: 's', label: 'Sign', run: () => { const x = waiting.find(maySign); if (x) void sign(x); }, bar: true }] : []),
  ];
  const reopen = async () => { try {
    // what was set aside when it was closed is set aside again
    const shut = d!.history.filter(h => h.field === 'status' && h.to === 'closed').at(-1), was = shut && d!.history.find(h => h.field === 'reserveCents' && h.at === shut.at && h.to === 0 && h.userId !== 'import')?.from as number | undefined;
    take(await api<FullClaim>('PATCH', `/api/claims/${id}/full`, { version: d!.claim.version, status: 'open', ...(was ? { reserveCents: was } : {}) }), true); say(`${id} is open again${was ? `, with ${usdShort(was)} set aside as before` : ''}.`); void pulse(); } catch (e) { sayError(e); await load(); } };
  useKeys([
    ...(q && at >= 0 ? [{ key: 'j', label: 'Next or previous claim', run: () => turn(1), show: 'J / K', bar: true }, { key: 'k', label: 'Previous claim', run: () => turn(-1) }, { key: 'ArrowRight', label: 'Next claim', run: () => turn(1) }, { key: 'ArrowLeft', label: 'Claim before', run: () => turn(-1) }] : []),
    { key: 'Escape', label: q ? 'Back to the list' : 'Back', run: () => { if (job) setJob(null); else if (q) go(q.href); else back('/claims'); }, bar: true },
    ...acts,
  ], { title: 'This claim' });

  if (gone) return <div class="page"><h1>{gone}</h1><p><a class="link" href="/claims">All claims</a></p></div>;
  const ready = d && d.claim.id === id;
  return <div class={cx('claim', q && at >= 0 && 'with-queue', over && 'dropping')} onDragOver={e => { if (mayNote && e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
    onDrop={e => { if (!mayNote) return; e.preventDefault(); setOver(false); void addFiles(e.dataTransfer?.files ?? []); }}>
    <input ref={chooser} type="file" multiple hidden accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.eml,.heic" onChange={e => { void addFiles(e.currentTarget.files ?? []); e.currentTarget.value = ''; }} />
    {letter && d && <Letter d={d} close={() => setLetter(false)} />}
    {q && at >= 0 && <QueueRail id={id} />}
    {!ready ? <div class="loading" aria-busy="true" /> : <div class="claim-main">
      <Header d={d} onHand={can && p.role !== 'adjuster' && !closed ? () => open('hand') : undefined} />
      {d.whyNot && <p class="read-only"><Icon name="eye" size={14} />{d.whyNot}</p>}
      {news && <p class="news"><i>{initials(nameOf(news.by))}</i><span><b>{nameOf(news.by)}</b> just changed this claim. {news.what.join('. ')}.</span><button type="button" class="link" onClick={() => setNews(null)}>Seen</button></p>}
      <Next d={d} can={can} open={open} sign={waiting.find(maySign) ? { cents: waiting.find(maySign)!.amountCents, run: () => void sign(waiting.find(maySign)!) } : undefined} />
      <div class="claim-cols">
        <Facts d={d} edit={can && !closed ? () => open('facts') : undefined} news={news?.fields ?? []} take={n => take(n, true)} add={mayNote ? () => chooser.current?.click() : undefined} sending={sending} letter={money && d.claim.decision ? () => setLetter(true) : undefined} />
        <Timeline d={d} mayNote={mayNote} note={note} take={n => take(n, true)} reload={() => void load()} />
        {money ? <div class="col col-money">
          {job && job !== 'stop' && <Work key={job + id} job={job} d={d} close={() => setJob(null)} take={n => take(n, true)} reload={load} />}
          {job === 'stop' && stopping && <StopForm refuse={p.role === 'supervisor' && d.payments!.find(x => x.id === stopping)!.enteredBy !== p.id} payment={d.payments!.find(x => x.id === stopping)!} close={() => setJob(null)} done={async () => { setJob(null); await Promise.all([load(), pulse()]); }} />}
          <MoneyCard d={d} can={can} open={open} news={news?.fields ?? []} maySign={maySign} sign={sign} stop={x => { setStopping(x.id); open('stop'); }} />
          {d.issues.filter(i => !settled(i, d.row)).map(i => <Found key={i.id} i={i} may={p.role === 'supervisor' && d.claim.office === p.team} done={load} />)}
        </div> : <div class="col col-money">{job === 'facts' && <Work key={`facts${id}`} job="facts" d={d} close={() => setJob(null)} take={n => take(n, true)} reload={load} />}
          {can ? <Work key={`hand${id}`} job="hand" d={d} close={() => {}} take={n => take(n, true)} reload={load} always /> : <section class="card"><h2>{closed ? 'Closed' : `With ${nameOf(d.claim.adjusterId) || 'nobody yet'}`}</h2><p class="dim">{closed ? 'Nothing is being done on it any more. For a new loss, open a new claim.' : 'Work on this claim has started. If the customer calls, write a note and say that they are waiting: that puts it at the top of the adjuster’s day.'}</p></section>}</div>}
      </div></div>}
  </div>;
}

function QueueRail({ id }: { id: string }) {
  const q = queue.value!, box = useRef<HTMLDivElement>(null), H = 50, at = q.ids.indexOf(id);
  const [top, setTop] = useState(0), [h, setH] = useState(900);
  useLayoutEffect(() => {
    const el = box.current!, f = () => { setTop(el.scrollTop); setH(el.clientHeight); };
    el.scrollTop = Math.max(0, at * H - el.clientHeight / 3); f();
    el.addEventListener('scroll', f, { passive: true }); const o = new ResizeObserver(f); o.observe(el);
    return () => { el.removeEventListener('scroll', f); o.disconnect(); };
  }, []);
  useEffect(() => { const el = box.current!, y = at * H; if (y < el.scrollTop + H) el.scrollTo({ top: y - H, behavior: 'smooth' }); else if (y + H * 2 > el.scrollTop + el.clientHeight) el.scrollTo({ top: y + H * 2 - el.clientHeight, behavior: 'smooth' }); }, [at]);
  const from = Math.max(0, Math.floor(top / H) - 4), to = Math.min(q.ids.length, Math.ceil((top + h) / H) + 4);
  return <aside class="queue" aria-label={q.label}><header><a href={q.href} class="link"><Icon name="left" size={12} />{q.label}</a><span class="num">{at + 1} of {q.ids.length.toLocaleString('en-US')}</span></header>
    <div class="queue-list" ref={box}><div style={{ height: `${q.ids.length * H}px` }}>{q.ids.slice(from, to).map((x, n) => { const r = claimById.value.get(x); return r && <button type="button" key={x} class={cx('q', x === id && 'on', r.status === 'closed' && 'done')} style={{ top: `${(from + n) * H}px` }} aria-current={x === id ? 'true' : undefined} onClick={() => go(`/claims/${x}`, { replace: true })}>
      <span class="q-top"><b>{r.customer}</b><StatusMark s={r.status} label={false} /></span><span class="q-sub"><span class="num">{r.id}</span> {r.status === 'closed' ? 'Closed' : r.step.label}</span></button>; })}</div></div></aside>;
}

const STEPS: Status[] = ['new', 'open', 'decided', 'closed'];
function Header({ d, onHand }: { d: FullClaim; onHand?: () => void }) {
  const c = d.claim, r = d.row, others = viewers.value;
  return <header class="claim-head">
    <div class="claim-title"><h1><span class="num">{c.id}</span> {d.customer.name}</h1>
      <p><Icon name={productIcon(d.policy.product)} size={14} />{LOSS_SHORT[c.loss]}, {d.policy.insured}. {c.status === 'closed' ? `Closed after ${r.age} days` : `Reported ${ago(c.reported, today.value)}`}. <Flags r={r} /></p></div>
    <ol class="steps" aria-label={`Status: ${STATUS[c.status]}`}>{STEPS.map((s, i) => <li class={cx(i < STEPS.indexOf(c.status) && 'past', s === c.status && 'now')}><StatusMark s={s} label={false} />{STATUS[s]}</li>)}</ol>
    <div class="claim-who">{others.map(v => <span class="here" title={`${nameOf(v.userId)} has this claim open${v.doing ? ` and is ${v.doing}` : ''}`}><i>{initials(nameOf(v.userId))}</i>{firstOf(v.userId)} is {v.doing || 'here too'}</span>)}
      {onHand ? <button type="button" class="owner" onClick={onHand}><Who id={c.adjusterId} /><Kbd k="a" /></button> : <span class="owner"><Who id={c.adjusterId} /></span>}<small>{c.office}</small></div>
  </header>;
}

/** The one thing to do now, why, and the button that does it. */
function Next({ d, can, open, sign }: { d: FullClaim; can: boolean; open: (j: Job) => void; sign?: { cents: number; run: () => void } }) {
  const s = d.row.step, c = d.claim, role = me.value!.role, closed = c.status === 'closed';
  const main: Partial<Record<typeof s.code, [string, string, () => void]>> = {
    call: ['Write what was said', 'n', () => (document.querySelector('#note') as HTMLElement)?.focus()], estimate: ['Enter the estimate', 'm', () => open('estimate')], decide: ['Decide', 'd', () => open('decide')], notcovered: ['Decide not to pay', 'd', () => open('decide')],
    pay: ['Pay', 'p', () => open('pay')], close: ['Close it', 'c', () => open('close')], below: ['Close it', 'c', () => open('close')], overlimit: ['Enter money that came back', 'b', () => open('back')],
    ...(role !== 'adjuster' ? { assign: ['Choose an adjuster', 'a', () => open('hand')], owner: ['Choose an adjuster', 'a', () => open('hand')] } as const : {}),
  } as any;
  const b = s.code === 'signature' ? (sign ? [`Sign ${usd(sign.cents)}`, 's', sign.run] as const : undefined) : can ? main[s.code] : undefined;
  const label = role === 'intake' && s.code === 'none' && !closed ? (d.row.asking ? 'Their question is with the adjuster' : 'With the adjuster') : s.label;
  const late = !closed && role !== 'intake' && (d.row.overdue || d.row.asking || !!c.refused || s.code === 'call' && d.row.age > 2 || c.followKind === 'promise' && c.followUp! < today.value);
  return <section class={cx('next', closed && 'next-done', late && 'next-late')}><div><h2>{closed ? (c.decision === 'deny' ? 'Closed. We did not pay.' : 'Closed') : label}</h2><p>{s.why}{role === 'intake' && !closed && s.code === 'none' && ` ${d.row.quiet ? `Something last happened ${ago(d.row.last, today.value)}` : 'Something happened today'}.${d.row.asking ? '' : ' If they want more than that, write a note and tick that they are waiting.'}`}</p></div>
    {b && <Button kind="main" k={b[1]} onClick={b[2]}>{b[0]}</Button>}
    {!b && closed && can && role !== 'intake' && <Button k="o" onClick={() => dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }))}>Open it again</Button>}</section>;
}

const isPhoto = (f: FileRow) => /^image\/(jpeg|png|gif|webp)$/.test(f.type);
const kb = (n: number) => n < 1e6 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`;
function Files({ d, add, sending }: { d: FullClaim; add?: () => void; sending: number }) {
  if (!add && !d.files.length) return null;
  const href = (f: FileRow) => `/api/claims/${d.claim.id}/files/${f.id}`, photos = d.files.filter(isPhoto), papers = d.files.filter(f => !isPhoto(f));
  return <section class="card"><header><h2>Photos and papers</h2>{add && <button type="button" class="link" onClick={add}>Add <Kbd k="u" /></button>}</header>
    {photos.length > 0 && <div class="photos">{photos.map(f => <a href={href(f)} target="_blank" rel="noopener" title={`${f.name}, ${nameOf(f.by)}, ${sayAt(f.at)}`}><img src={href(f)} alt={f.name} loading="lazy" /></a>)}</div>}
    {papers.length > 0 && <ul class="papers">{papers.map(f => <li><a href={href(f)} target="_blank" rel="noopener"><Icon name="clip" size={14} /><span>{f.name}</span><small class="dim">{kb(f.size)}, {firstOf(f.by)}, {sayDate(f.at.slice(0, 10), today.value)}</small></a></li>)}</ul>}
    {sending > 0 ? <p class="dim">Sending {sending}…</p> : !d.files.length && <p class="dim small">Drop them anywhere on this claim, or paste a picture.</p>}</section>;
}

function Facts({ d, edit, news, add, sending, letter, take }: { d: FullClaim; edit?: () => void; news: string[]; add?: () => void; sending: number; letter?: () => void; take: (n: FullClaim) => void }) {
  const { claim: c, policy: p, customer: u, cover } = d, t = today.value, codes = boot.value!.codes;
  const hot = (...f: string[]) => f.some(x => news.includes(x)) && 'hot';
  const line = (ok: boolean, text: ComponentChildren) => <li class={ok ? 'yes' : 'no'}><Icon name={ok ? 'check' : 'cross'} size={14} /><span>{text}</span></li>;
  return <div class="col col-facts">
    <section class="card"><header><h2>What happened</h2>{edit && <button type="button" class="link" onClick={edit}>Correct <Kbd k="w" /></button>}</header>
      <p class={cx('what', hot('what'))}>{c.what}</p>
      <dl class="facts"><dt>Day</dt><dd class={cx(hot('lossDate'))}>{sayDate(c.lossDate, t)}</dd><dt>Reported</dt><dd>{sayDate(c.reported, t)}{daysBetween(c.lossDate, c.reported) > 30 && <span class="flag flag-amber">{daysBetween(c.lossDate, c.reported)} days later</span>}</dd><dt>Place</dt><dd class={cx(hot('place'))}>{c.place || <span class="none">Not written down</span>}</dd><dt>Kind</dt><dd class={cx(hot('loss'))}>{codes.losses[c.loss]}</dd></dl></section>
    {letter && <section class="card"><header><h2>{c.decision === 'pay' ? 'We pay' : 'We do not pay'}</h2><button type="button" class="link" onClick={letter}>Letter <Kbd k="t" /></button></header>{c.decisionWhy ? <p>{c.decisionWhy}</p> : <p class="dim">{c.decision === 'deny' ? 'No reason was written down.' : d.money?.owedCents ? `${usd(d.money.owedCents)} after the deductible.` : 'There is no estimate yet.'}</p>}</section>}
    <section class={cx('card', 'cover', cover.covered ? 'cover-yes' : 'cover-no')}><header><h2>{cover.covered ? 'Covered' : 'Not covered'}</h2></header><ul class="checks">
      {line(cover.active, cover.active ? <>The policy was active that day, from {sayDate(p.start)} {p.end ? `to ${sayDate(p.end)}` : 'until now'}.</> : <>The policy was not active that day. It {c.lossDate < p.start ? <>started on <b>{sayDate(p.start)}</b>, {daysBetween(c.lossDate, p.start)} days after the loss</> : <>ended on <b>{sayDate(p.end)}</b>, {daysBetween(p.end!, c.lossDate)} days before the loss{p.endedBecause && ` (${p.endedBecause})`}</>}.</>)}
      {line(cover.kind, <>{cover.kind ? 'It covers' : 'It does not cover'} {LOSS_SHORT[c.loss].toLowerCase()}. <span class="dim">It covers {p.covers.map(x => LOSS_SHORT[x].toLowerCase()).join(', ')}.</span></>)}</ul>
      {d.betterPolicies.map(b => <p class="hint"><Icon name="swap" size={13} />The customer also has {b.id}, {b.insured}, and that one would have covered it. Is the claim on the right policy?</p>)}</section>
    <section class="card"><header><h2>Customer</h2><a class="link" href={`/customers/${u.id}`}>Everything about them</a></header>
      <p class="who-line"><b>{u.name}</b> <span class="dim">{u.id}{u.also.map(a => `, also ${a.id}`)}, born {u.born}</span></p>
      <p class="contact"><a href={`tel:${u.phone.replace(/\D/g, '')}`}><Icon name="phone" size={13} />{u.phone}</a>{u.email ? <a href={`mailto:${u.email}?subject=${encodeURIComponent(`Your claim ${c.id}`)}`}><Icon name="mail" size={13} />{u.email}</a> : <span class="none">No email</span>}</p>
      <p class="dim">{u.address}, {u.town}. With us since {u.since.slice(0, 4)}.</p></section>
    <section class="card"><header><h2>Policy</h2><span class="num dim">{p.id}</span></header>
      <dl class="facts"><dt>Insured</dt><dd>{p.insured}</dd><dt>Limit</dt><dd>{usdShort(p.limitCents)} for one claim</dd><dt>Deductible</dt><dd>{usdShort(p.deductibleCents)}, once for each claim</dd>{me.value!.role !== 'intake' && <><dt>Premium</dt><dd>{usdShort(p.premiumCents)} a year</dd></>}</dl></section>
    <People d={d} may={!!add} take={take} />
    <Files d={d} add={add} sending={sending} />
    {(d.otherClaims.length > 0 || d.sameLoss.length > 0) && <section class="card"><header><h2>Other claims of theirs</h2></header>
      {d.sameLoss.map(x => <p class="hint"><Icon name="warn" size={13} /><span><a class="link num" href={`/claims/${x}`}>{x}</a> is on the same policy, {d.otherClaims.find(o => o.id === x)?.lossDate === c.lossDate ? 'for the same day' : 'within three days'}. It may be the same loss.</span></p>)}
      <ul class="others">{d.otherClaims.slice(0, 8).map(o => <li><a href={`/claims/${o.id}`}><StatusMark s={o.status} label={false} /><b class="num">{o.id}</b> {LOSS_SHORT[o.loss]}<span>{sayDate(o.lossDate, t)}</span></a></li>)}</ul></section>}
  </div>;
}

/** The decision in words for the customer. It can be changed before it is printed or mailed; the claim keeps the reason it was decided with. */
function Letter({ d, close }: { d: FullClaim; close: () => void }) {
  const c = d.claim, u = d.customer, m = d.money!, pay = c.decision === 'pay', owner = nameOf(c.adjusterId ?? me.value!.id);
  const [text, setText] = useState(() => [`Dear ${u.name},`,
    `This is about the ${LOSS_SHORT[c.loss].toLowerCase()} of ${sayDate(c.lossDate)} that you told us about on ${sayDate(c.reported)}. Your claim number is ${c.id}, on policy ${d.policy.id}.`,
    pay ? `We pay for this.${c.estimateCents != null ? ` It comes to ${usd(c.estimateCents)}. Your policy has a deductible of ${usd(d.policy.deductibleCents)}, which is yours to pay once${c.estimateCents - d.policy.deductibleCents > d.policy.limitCents ? `, and it pays ${usd(d.policy.limitCents)} at most for one claim` : ''}. So we pay ${usd(m.owedCents)}.` : ''}${!m.outCents || m.owedCents == null ? '' : m.outCents >= m.owedCents ? ' All of it has gone out.' : ` ${usd(m.outCents)} of that has gone out already.`}`
      : c.decisionWhy || `We cannot pay for this one${d.cover.why ? `: ${d.cover.why}` : ''}.`,
    ...(pay && c.decisionWhy ? [c.decisionWhy] : []),
    pay ? c.loss === 'LIA' ? 'We settle this with the other side. If they or a lawyer write to you, send it on to me and do not answer it yourself.' : 'If anything about the repair changes, call me before the work is done.' : 'If you think we have something wrong, call me or write to me. I will look at it again with you.',
    `${owner}\nHarbor & Pine, ${c.office}`].join('\n\n'));
  return <Dialog title={pay ? 'Letter: we pay' : 'Letter: we do not pay'} onClose={close} width={680}><div class="letter">{m.waitingCents > 0 && <p class="warn-line letter-warn"><span>{usd(m.waitingCents)} is still waiting for a signature. Better to send this once it is signed.</span></p>}<div class="letter-head"><b>Harbor & Pine</b><span>{sayDate(today.value)}</span></div><p class="letter-to">{u.name}<br />{u.address}<br />{u.town}</p>
    <textarea rows={15} value={text} aria-label="Letter" onInput={e => setText(e.currentTarget.value)} /><p class="letter-print">{text}</p>
    <footer><Button kind="main" onClick={() => print()}><Icon name="print" size={14} />Print</Button>{u.email ? <a class="btn btn-plain" href={`mailto:${u.email}?subject=${encodeURIComponent(`Your claim ${c.id}`)}&body=${encodeURIComponent(text)}`}><Icon name="mail" size={14} />Open in mail</a> : <span class="dim">No email address for them.</span>}<Button kind="quiet" onClick={close}>Close</Button></footer></div></Dialog>;
}

const WHO = ['Harmed person', 'Other driver', 'Other insurer', 'Lawyer', 'Witness', 'Contractor', 'Family'];
/** Everybody on the claim who is not the customer: who to call, and who a payment may go to. */
function People({ d, may, take }: { d: FullClaim; may: boolean; take: (n: FullClaim) => void }) {
  const [open, setOpen] = useState<number | 'new' | null>(null), id = d.claim.id;
  useEffect(() => setOpen(null), [id]);
  if (!d.parties.length && !may) return null;
  return <section class="card"><header><h2>Other people on this claim</h2>{may && open == null && <button type="button" class="link" onClick={() => setOpen('new')}>Add</button>}</header>
    {d.parties.map(p => open === p.id ? null : <p class="party"><b>{p.name}</b> <span class="dim">{p.what}</span>{may && <button type="button" class="link" onClick={() => setOpen(p.id)}>Change</button>}<br />{[p.phone, p.email].filter(Boolean).join(', ')}{p.note && <span class="dim"> {p.note}</span>}</p>)}
    {!d.parties.length && open == null && <p class="dim small">{d.claim.loss === 'LIA' ? 'Who was harmed, who treats them, who speaks for them.' : 'The other driver, their insurer, a witness.'}</p>}
    {open != null && <PartyForm key={`${id}${open}`} claim={id} p={d.parties.find(x => x.id === open) ?? null} take={take} close={() => setOpen(null)} />}</section>;
}
function PartyForm({ claim, p, take, close }: { claim: string; p: Party | null; take: (n: FullClaim) => void; close: () => void }) {
  const was = useRef({ name: p?.name ?? '', what: p?.what ?? '', phone: p?.phone ?? '', email: p?.email ?? '', note: p?.note ?? '' }), [f, setF] = useState(was.current), [busy, setBusy] = useState(false), ref = useFocus<HTMLInputElement>();
  const changed = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (was.current as any)[k]));
  const save = async (gone?: boolean) => { if (busy) return; setBusy(true); try { take(await post<FullClaim>(`/api/claims/${claim}/parties`, p ? { id: p.id, ...(gone ? { gone } : { ...changed, was: Object.fromEntries(Object.keys(changed).map(k => [k, (was.current as any)[k]])) }) } : f)); close(); void pulse(); } catch (e) {
    sayError(e);
    // somebody changed the same field: show theirs as what is there now, keep mine on top, and let me send it again
    if (e instanceof ApiError && e.status === 409 && p && !e.body?.signedInAs) { const n = await get<FullClaim>(`/api/claims/${claim}/full`).catch(() => null), now = n?.parties.find(x => x.id === p.id); if (n && now) { take(n); was.current = { name: now.name, what: now.what, phone: now.phone, email: now.email, note: now.note }; setF({ ...was.current, ...changed }); } }
  } finally { setBusy(false); } };
  const on = (k: keyof typeof f) => (e: Event) => setF({ ...f, [k]: (e.currentTarget as HTMLInputElement).value });
  return <form onSubmit={e => { e.preventDefault(); void save(); }} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }}><div class="two"><Field label="Name"><input ref={ref} value={f.name} onInput={on('name')} /></Field><Field label="Who they are"><input list="who-kinds" value={f.what} onInput={on('what')} /></Field><Field label="Phone"><input value={f.phone} onInput={on('phone')} /></Field><Field label="Email"><input value={f.email} onInput={on('email')} /></Field></div><datalist id="who-kinds">{WHO.map(w => <option value={w} />)}</datalist>
    <Field label="Worth knowing"><input value={f.note} onInput={on('note')} placeholder="Their claim number, when to call" /></Field><footer><Button kind="main" type="submit" k="Enter" disabled={busy || !f.name.trim() || !f.what.trim() || p != null && !Object.keys(changed).length}>Save</Button><Button kind="quiet" onClick={close}>Cancel</Button>{p && <Button kind="quiet" onClick={() => save(true)}>Take off the claim</Button>}</footer></form>;
}

type Item = { at: string; order: number; by: string; kind: 'note' | 'money' | 'change'; body: ComponentChildren; note?: boolean; twice?: boolean };
function Timeline({ d, mayNote, note, take, reload }: { d: FullClaim; mayNote: boolean; note: { current: HTMLTextAreaElement | null }; take: (n: FullClaim) => void; reload: () => void }) {
  const [show, setShow] = useState<'all' | 'note' | 'money' | 'change'>('all');
  const items = useMemo(() => {
    const out: Item[] = d.notes.map(n => ({ at: n.at, order: n.id, by: n.by, kind: 'note', note: true, body: n.text }));
    const changes = d.history.filter(h => !h.field.startsWith('payment ') && h.field !== 'refused'); // the refusal stands beside the payment
    const groups = new Map<string, HistoryRow[]>();
    for (const h of changes) { const k = `${h.at}|${h.userId}`; groups.set(k, [...(groups.get(k) ?? []), h]); }
    for (const g of groups.values()) out.push({ at: g[0].at, order: 1e7 + g[0].id, by: g[0].userId, kind: 'change', body: <>{g.map(h => <span class="change"><em>{fieldName(h.field)}</em> {h.from != null && h.from !== '' && <><s>{sayValue(h.field, h.from)}</s> → </>}<b>{sayValue(h.field, h.to)}</b></span>)}{g[0].why && <small>{g[0].why}</small>}</> });
    for (const p of d.payments ?? []) {
      const hs = d.history.filter(h => h.field === `payment ${p.id}` || h.field === `payment ${p.id} signature`);
      const first = hs[0];
      const text = p.amountCents < 0 ? <><b class="neg num">{usd(-p.amountCents)}</b> came back from {p.payee}</> : <><b class="num">{usd(p.amountCents)}</b> to {p.payee} <a class="pay-no num" href={`/payments/${p.id}`}>{p.id}</a></>;
      const was = first?.from == null ? first?.to : p.status === 'paid' && p.signedBy ? 'waiting' : p.status;
      // In the old program people wrote a note for every payment. Where the note is there, the payment shows under Payments and not here a second time.
      const told = !hs.length && d.notes.some(n => n.text.includes(usdShort(Math.abs(p.amountCents)))), twice = told && p.status !== 'waiting';
      out.push({ twice, at: first?.from == null && first ? first.at : `${p.date}T12:00`, order: 2e7, by: p.enteredBy, kind: 'money', body: <>{text}{p.status === 'void' ? <span class="pay pay-void">{p.why || 'Stopped'}</span> : !hs.length && p.signedBy ? <span class="dim"> signed by {nameOf(p.signedBy)}</span> : was === 'waiting' && p.status === 'waiting' ? <span class="pay pay-waiting">Waiting for a signature</span> : null}</> });
      for (const h of hs.filter(h => h !== first || h.from != null)) out.push({ at: h.at, order: 1e7 + h.id, by: h.userId, kind: 'money', body: h.to === 'paid' ? <>Signed for <b class="num">{usd(p.amountCents)}</b> to {p.payee}</> : h.to === 'void' ? <><b class="num">{usd(p.amountCents)}</b> to {p.payee}. {p.why}</> : h.field.endsWith(' signature') ? <>First signature for <b class="num">{usd(p.amountCents)}</b></> : <>Took back the signature for <b class="num">{usd(p.amountCents)}</b> to {p.payee}</> });
    }
    return out.sort((a, b) => b.at.localeCompare(a.at) || b.order - a.order);
  }, [d]);
  const list = items.filter(i => show === 'all' ? !i.twice : i.kind === show);
  let day = '';
  const tab = (k: typeof show, l: string) => { const n = k === 'all' ? items.filter(i => !i.twice).length : items.filter(i => i.kind === k).length; return <button type="button" class={cx(show === k && 'on')} aria-pressed={show === k} disabled={!n} onClick={() => setShow(k)}>{l} <span class="num">{n}</span></button>; };
  return <div class="col col-time">
    {mayNote && <Composer d={d} input={note} take={take} reload={reload} />}
    <div class="time-tabs">{tab('all', 'Everything')}{tab('note', 'Notes')}{d.payments && tab('money', 'Payments')}{tab('change', 'Changes')}</div>
    <ol class="time">{list.map(i => { const dd = i.at.slice(0, 10), head = dd !== day ? (day = dd) : null; return <>{head && <li class="time-day">{sayDate(head, today.value)} <span>{ago(head, today.value)}</span></li>}
      <li class={cx('time-item', `time-${i.kind}`)}><i class="av" aria-hidden="true">{i.by === 'import' ? <Icon name="out" size={12} /> : initials(nameOf(i.by))}</i><div><p class="time-by">{nameOf(i.by)}{!(i.kind === 'money' && i.at.endsWith('T12:00')) && <span class="num">{i.at.slice(11, 16)}</span>}</p><div class="time-body">{i.body}</div></div></li></>; })}</ol>
    {!list.length && <Empty>Nothing here yet.</Empty>}
    {d.hiddenNotes > 0 && <p class="dim pad">{d.hiddenNotes} {d.hiddenNotes === 1 ? 'note is' : 'notes are'} about money and not shown to intake.</p>}
  </div>;
}

const readDraft = (k: string) => { if (inFilm()) return ''; try { return sessionStorage.getItem(k) ?? ''; } catch { return ''; } };
function Composer({ d, input, take, reload }: { d: FullClaim; input: { current: HTMLTextAreaElement | null }; take: (n: FullClaim) => void; reload: () => void }) {
  const draft = draftKey(`note:${d.claim.id}`), key = useRef(newKey());
  const [text, setText] = useState(() => readDraft(draft)), [day, setDay] = useState<string | null>(null), [asks, setAsks] = useState(false), [busy, setBusy] = useState(false), [on, setOn] = useState(false), [spoke, setSpoke] = useState<boolean | null>(null);
  const intake = me.value!.role === 'intake', closed = d.claim.status === 'closed', owner = !d.whyNot && !intake, mine = d.claim.adjusterId === me.value!.id;
  // As long as nobody has reached the customer, the note has to say whether somebody has now. The words give a first guess, and the writer has the last word.
  const first = owner && d.row.step.code === 'call', guess = !text.trim() ? null : onlyTried(text) ? false : /\b(spoke|talked|called|reached|introduced|told|met|explained)\b/i.test(text) ? true : null, said = spoke ?? guess;
  const type = (v: string) => { setText(v); if (inFilm()) return; try { v ? sessionStorage.setItem(draft, v) : sessionStorage.removeItem(draft); } catch { /* not kept, then */ } };
  useEffect(() => { setText(readDraft(draft)); setDay(null); setAsks(false); setSpoke(null); }, [d.claim.id]);
  const save = async () => {
    if (!text.trim() || busy || first && said == null) return;
    setBusy(true);
    try {
      const n = await post<FullClaim>(`/api/claims/${d.claim.id}/notes`, { text, key: key.current, ...(first ? { reached: said } : {}), ...(asks ? { waiting: true } : {}), ...(day ? { followUp: day } : {}) });
      key.current = newKey(); type(''); setDay(null); setAsks(false); setSpoke(null); take(n);
      const f = n.claim.followUp; if (!day && f && f !== d.claim.followUp) say(`In the diary for ${sayDate(f, today.value)}, as the note says.`, { quiet: true }); cue('done'); (document.activeElement as HTMLElement | null)?.blur?.(); setOn(false); void pulse();
    } catch (e) { sayError(e); if (e instanceof ApiError && e.body?.again) { key.current = newKey(); reload(); } } finally { setBusy(false); }
  };
  return <form class={cx('composer', (on || text) && 'on')} onSubmit={e => { e.preventDefault(); void save(); }} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); void save(); } }} onFocusCapture={() => setOn(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOn(false); }}>
    <textarea id="note" ref={e => { input.current = e; }} rows={on || text ? 3 : 1} maxLength={4000} value={text} placeholder="Write a note" aria-label="Write a note" onInput={e => type(e.currentTarget.value)}
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); } }} />
    {(on || text) && first && <div class="composer-foot composer-first"><span class="field-label">Did you reach the customer?</span><div class="segments">{([[true, 'Yes'], [false, 'Not yet']] as const).map(([v, l]) => <button type="button" class={cx(said === v && 'on')} aria-pressed={said === v} onClick={() => setSpoke(v)}>{l}</button>)}</div></div>}
    {(on || text) && <div class="composer-foot">{!closed && <div class="composer-what">{owner && <FollowUp day={day} onDay={setDay} label="Diary" />}{!mine && <label class="tick"><input type="checkbox" checked={asks} onChange={e => setAsks(e.currentTarget.checked)} />The customer is waiting for an answer</label>}</div>}<Button kind="main" type="submit" k="ctrl+Enter" disabled={!text.trim() || busy || first && said == null}>Write it</Button></div>}
  </form>;
}

function MoneyCard({ d, can, open, news, maySign, sign, stop }: { d: FullClaim; can: boolean; open: (j: Job) => void; news: string[]; maySign: (p: Payment) => boolean; sign: (p: Payment) => void; stop: (p: Payment) => void }) {
  const m = d.money!, c = d.claim, p = d.policy, closed = c.status === 'closed', hot = (f: string) => news.includes(f) && 'hot';
  const of = (n: number) => `${Math.max(0, Math.min(100, n / p.limitCents * 100))}%`, over = m.paidCents > p.limitCents;
  const edit = can && !closed, cut = c.estimateCents != null && Math.max(0, c.estimateCents - p.deductibleCents) > p.limitCents;
  const pays = [...(d.payments ?? [])].reverse();
  return <section class="card money"><header><h2>Money</h2></header>
    <table class="sum"><tbody>
      <tr class={cx(hot('estimateCents'))}><th>Estimate</th><td>{c.estimateCents == null ? <span class="none">None yet</span> : usd(c.estimateCents)}</td><td class="act">{edit && <button type="button" class="link" onClick={() => open('estimate')}>{c.estimateCents == null ? 'Enter' : 'Change'} <Kbd k="m" /></button>}</td></tr>
      <tr><th>Deductible, once</th><td>{usd(-p.deductibleCents)}</td><td /></tr>
      {cut && <tr><th>Over the policy limit</th><td>{usd(-(c.estimateCents! - p.deductibleCents - p.limitCents))}</td><td /></tr>}
      <tr class="line"><th>We owe</th><td>{m.owedCents == null ? <span class="none">Not known yet</span> : d.cover.covered ? <b>{usd(m.owedCents)}</b> : <b>Nothing, not covered</b>}</td><td /></tr>
      <tr><th>Paid out</th><td>{m.outCents ? usd(-m.outCents) : <span class="zero">$0.00</span>}</td><td class="act">{edit && d.cover.covered && c.decision !== 'deny' && m.roomCents > 0 && <button type="button" class="link" onClick={() => open('pay')}>Pay <Kbd k="p" /></button>}</td></tr>
      {m.waitingCents > 0 && <tr class="blue"><th>Waiting for a signature</th><td>{usd(-m.waitingCents)}</td><td /></tr>}
      {m.leftCents != null && d.cover.covered && !closed && <tr class="line"><th>Still to pay</th><td><b>{usd(m.leftCents)}</b></td><td /></tr>}
      {!!d.row.tooMuchCents && <tr class="late"><th>More than owed</th><td><b>{usd(d.row.tooMuchCents)}</b></td><td /></tr>}
      {m.backCents > 0 && <tr><th>Came back to us</th><td class="neg">{usd(m.backCents)}</td><td /></tr>}
      <tr class={cx('aside', hot('reserveCents'))}><th>Set aside</th><td>{usd(c.reserveCents)}</td><td class="act">{edit && <button type="button" class="link" onClick={() => open('reserve')}>Change <Kbd k="r" /></button>}</td></tr>
    </tbody></table>
    <div class={cx('limit', over && 'over')}><div class="limit-bar" role="img" aria-label={`${usd(m.paidCents)} of the limit of ${usd(p.limitCents)} used`}><i style={{ width: of(m.paidCents) }} /><i class="w" style={{ width: of(m.waitingCents) }} /></div>
      <p>{over ? <b>{usd(m.paidCents - p.limitCents)} over the limit of {usdShort(p.limitCents)}</b> : <>{usdShort(m.roomCents)} left of the policy’s {usdShort(p.limitCents)}</>}{m.backCents > 0 && <span class="dim">, counting what came back</span>}</p></div>
    {pays.length > 0 && <ul class="pays">{pays.map(x => <li class={cx(`is-${x.status}`)}><div><b class={cx('num', x.amountCents < 0 && 'neg')}>{x.amountCents < 0 ? usd(-x.amountCents) : usd(x.amountCents)}</b><span class={`pay pay-${x.amountCents < 0 ? 'back' : x.status}`}>{x.amountCents < 0 ? 'Came back' : x.status === 'void' ? voidWord(x.why) : x.status === 'paid' ? 'Paid' : 'Waiting'}</span></div>
      <p>{x.payee}<span class="dim"><a class="pay-no num" href={`/payments/${x.id}`}>{x.id}</a> {sayDate(x.paidOn ?? x.date, today.value)}, {firstOf(x.enteredBy)}{x.signedBy && `, signed by ${firstOf(x.signedBy)}`}{x.firstSignedBy && !x.signedBy && `, ${firstOf(x.firstSignedBy)} has signed`}</span></p>
      {(x.memo || x.method) && <p class="dim small">{[x.memo, x.method].filter(Boolean).join(', ')}</p>}{x.status === 'void' && x.why && <p class="small">{x.why}</p>}
      {x.status === 'waiting' && <div class="pay-acts">{maySign(x) && <Button kind="main" k="s" onClick={() => sign(x)}>Sign</Button>}{(can || x.enteredBy === me.value!.id) && <Button kind="quiet" onClick={() => stop(x)}>{me.value!.role === 'supervisor' && x.enteredBy !== me.value!.id ? 'Refuse' : 'Stop it'}</Button>}</div>}</li>)}</ul>}
    {can && <p class="pad-top"><button type="button" class="link" onClick={() => open('back')}>Money came back <Kbd k="b" /></button></p>}
  </section>;
}

/** The forms open beside the claim, never over it: what is needed to fill them in stays in sight. */
function Panel({ title, close, children, always }: { title: string; close: () => void; children: ComponentChildren; always?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, []);
  return <section class="card work" ref={ref} onKeyDown={e => {
    if (e.key === 'Escape' && !always) { e.preventDefault(); e.stopPropagation(); close(); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); ref.current!.querySelector<HTMLButtonElement>('footer .btn-main:not(:disabled), footer .btn-danger:not(:disabled)')?.click(); }
  }}><header><h2>{title}</h2>{!always && <button type="button" class="icon-btn" aria-label="Close" onClick={close}><Icon name="cross" size={14} /></button>}</header>{children}</section>;
}
interface Clash { field: string; theirs: unknown; mine: unknown; by: string; at: string; was: unknown }

function Work({ job, d, close, take, reload, always }: { job: Job; d: FullClaim; close: () => void; take: (n: FullClaim) => void; reload: () => Promise<FullClaim | null>; always?: boolean }) {
  const base = useRef(d), [busy, setBusy] = useState(false), [clash, setClash] = useState<{ list: Clash[]; retry: (drop: boolean) => void } | null>(null);
  const id = d.claim.id;
  const finish = (n: FullClaim, text: string | null) => {
    take(n); base.current = n; void pulse();
    if (text) say(text);
    if (!always) close();
    (document.activeElement as HTMLElement | null)?.blur?.();
  };
  /** Sends the change with the version this person was looking at. If somebody was faster: a change to other fields goes through and says so; a change to the same field stops and asks. */
  const save = async (set: Record<string, unknown>, text: string, version = base.current.claim.version): Promise<void> => {
    setBusy(true);
    try { finish(await api<FullClaim>('PATCH', `/api/claims/${id}/full`, { version, ...set }), text); }
    catch (e) {
      // signed in as somebody else in another tab: this page is about to start again as them, and must not send anything in their name
      if (e instanceof ApiError && e.body?.signedInAs) return;
      if (!(e instanceof ApiError) || e.status !== 409) { sayError(e); return; }
      const now = await reload();
      if (!now) return;
      const was = base.current.claim as any, theirs = now.claim as any;
      const list: Clash[] = Object.keys(set).filter(k => k in theirs && theirs[k] !== was[k] && theirs[k] !== set[k]).map(k => { const h = now.history.filter(x => x.field === k).at(-1); return { field: k, theirs: theirs[k], mine: set[k], was: was[k], by: h?.userId ?? '', at: h?.at ?? '' }; });
      base.current = now;
      if (!list.length) return await save(set, `${text} ${firstOf(now.history.at(-1)?.userId)} changed something else on it a moment before; both are kept.`, now.claim.version);
      cue('no');
      setClash({ list, retry: drop => { setClash(null); if (drop) { const rest = Object.fromEntries(Object.entries(set).filter(([k]) => !list.some(l => l.field === k))); if (Object.keys(rest).length) void save(rest, text, now.claim.version); else { say('Left as it was.'); close(); } } else void save(set, text, now.claim.version); } });
    } finally { setBusy(false); }
  };
  if (clash) return <Panel title={`${firstOf(clash.list[0].by)} changed this first`} close={close}><div class="clash">{clash.list.map(c => <div><p><b>{nameOf(c.by)}</b> changed this at {c.at.slice(11, 16)}, while you were typing.</p><dl class="facts"><dt>{fieldName(c.field)} was</dt><dd>{sayValue(c.field, c.was)}</dd><dt>{firstOf(c.by)} made it</dt><dd><b>{sayValue(c.field, c.theirs)}</b></dd><dt>You want</dt><dd><b>{sayValue(c.field, c.mine)}</b></dd></dl></div>)}
    <p class="dim">Nothing of yours is saved yet.</p><footer><Button kind="main" onClick={() => clash.retry(true)}>Keep {firstOf(clash.list[0].by)}’s</Button><Button onClick={() => clash.retry(false)}>Use mine</Button></footer></div></Panel>;
  const a = { d, busy, save, close, finish, reload, setBusy };
  switch (job) {
    case 'pay': return <Panel title="Pay" close={close}><PayForm {...a} /></Panel>;
    case 'back': return <Panel title="Money came back" close={close}><BackForm {...a} /></Panel>;
    case 'estimate': return <Panel title="Estimate" close={close}><EstimateForm {...a} /></Panel>;
    case 'reserve': return <Panel title="Set aside" close={close}><ReserveForm {...a} /></Panel>;
    case 'decide': return <Panel title="Decide" close={close}><DecideForm {...a} /></Panel>;
    case 'close': return <Panel title="Close the claim" close={close}><CloseForm {...a} /></Panel>;
    case 'again': return <Panel title="Put it in the diary" close={close}><AgainForm {...a} /></Panel>;
    case 'facts': return <Panel title="Correct the facts" close={close}><FactsForm {...a} /></Panel>;
    case 'hand': return <Panel title={d.claim.adjusterId ? 'Hand it to somebody else' : 'Hand it to'} close={close} always={always}><HandForm {...a} /></Panel>;
    default: return null;
  }
}
interface F { d: FullClaim; busy: boolean; setBusy: (b: boolean) => void; save: (set: Record<string, unknown>, text: string) => Promise<void>; close: () => void; finish: (n: FullClaim, text: string | null) => void; reload: () => Promise<FullClaim | null> }
const submit = (f: () => void) => (e: Event) => { e.preventDefault(); f(); };
const Foot = ({ label, busy, off, close, danger, k = 'Enter' }: { label: string; busy: boolean; off?: boolean; close: () => void; danger?: boolean; k?: string }) => <footer><Button kind={danger ? 'danger' : 'main'} type="submit" disabled={busy || off} k={k}>{label}</Button><Button kind="quiet" onClick={close}>Cancel</Button></footer>;

/** The shop that wrote the estimate, if a note names one, then whoever was paid before, then the customer. */
function payees(d: FullClaim): string[] {
  const used = [...(d.payments ?? [])].reverse().filter(p => p.amountCents > 0).map(p => p.payee), out = new Set(used);
  for (const n of [...d.notes].reverse()) { const m = /([A-Z][\w’']*(?:\s(?:&\s)?[A-Z][\w’'.]*){1,4}) (?:says \$|came back with \$)|(?:Estimate from|Figure is in: \$[\d,.]+,) ([^.:]+)/.exec(n.text); if (m) out.add((m[1] ?? m[2]).trim()); }
  for (const p of d.parties) out.add(p.name);
  // For harm to others the money goes to them, not to our customer, so nobody is offered who was not named.
  if (d.claim.loss !== 'LIA') out.add(d.customer.name);
  return [...out];
}
function PayForm({ d, busy, setBusy, finish, close, reload }: F) {
  const m = d.money!, c = d.claim, u = me.value!, key = useRef(newKey()), names = useMemo(() => payees(d), []);
  // which payments were on the claim when this form was opened: if somebody adds one, the server stops this one and says so
  const seen = useRef(d.payments!.map(x => x.id)), [news, setNews] = useState(''), [round, setRound] = useState(0);
  const [amount, setAmount] = useState<number | null>(d.row.leftCents || null), [payee, setPayee] = useState(names[0] ?? ''), [off, setOff] = useState(true), [hold, setHold] = useState(false), [method, setMethod] = useState('Transfer'), [memo, setMemo] = useState(''), [sure, setSure] = useState<Record<string, boolean>>({});
  const ref = useFocus<HTMLSpanElement>();
  useLayoutEffect(() => { const i = ref.current?.querySelector('input'); i?.focus(); i?.select(); }, []);
  const [known, setKnown] = useState<string[] | null>(null);
  useEffect(() => { let on = true; get<string[]>('/api/payees').then(x => { if (on) setKnown(x); }).catch(() => {}); return () => { on = false; }; }, []);
  if (!d.cover.covered || c.decision === 'deny') return <div><p class="warn-line"><span>Nothing can be paid on this claim: {c.decision === 'deny' ? 'the decision is not to pay' : d.cover.why}.</span></p><footer><Button kind="quiet" onClick={close}>Close</Button></footer></div>;
  const limit = u.limitCents ?? 0, signer = boot.value!.people.find(x => x.role === 'supervisor' && x.team === c.office)!, boss = u.role === 'supervisor' ? 'another supervisor' : signer.name;
  const left = d.row.leftCents, room = amount != null && amount > m.roomCents, mine = d.payments!.filter(x => x.status === 'paid' && x.amountCents > 0 && x.enteredBy === u.id && !x.signedBy && daysBetween(x.date, today.value) <= 7).reduce((a, x) => a + x.amountCents, 0);
  // under the limit, and over it together with what went out on this claim this week: that takes a signature too
  const split = amount != null && amount <= limit && mine > 0 && mine + amount > limit, over = amount != null && (amount > limit || hold || split);
  const twin = d.payments!.find(x => x.status !== 'void' && x.amountCents === amount && x.payee.toLowerCase() === payee.trim().toLowerCase() && daysBetween(x.date, today.value) <= 30);
  // Everything that needs a second thought, each with its own tick
  const asks: [string, string][] = amount ? [
    ...(known && payee.trim() && ![...known, d.customer.name, ...d.customer.also.map(x => x.name), ...d.parties.map(x => x.name)].some(x => fold(x) === fold(payee.trim())) ? [['stranger', `Nobody here has ever paid “${payee.trim()}”. The name is right, and they are new.`] as [string, string]] : []),
    ...(twin ? [['twin', `The same amount went to ${payee.trim()} on ${sayDate(twin.date, today.value)}. This is another one.`] as [string, string]] : []),
    ...(left != null && amount > left ? [['more', `This is ${usd(amount - left)} more than is owed by the estimate.`] as [string, string]] : []),
    ...(left == null ? [['blind', 'There is no estimate on this claim. Pay all the same.'] as [string, string]] : []),
    ...(d.row.step.code === 'call' ? [['cold', 'Nobody has reached the customer yet. Pay all the same.'] as [string, string]] : []),
  ] : [];
  const bad = !amount || !payee.trim() || room, open = asks.some(([k]) => !sure[k]);
  const go = async () => {
    if (bad || busy || open) return;
    setBusy(true);
    try {
      const r = await post(`/api/claims/${c.id}/payments`, { amountCents: amount, payee: payee.trim(), key: key.current, fromReserve: off, decide: true, hold, method, memo: memo.trim(), seen: { payments: seen.current }, sure: asks.length > 0 });
      const n = await reload();
      cue('money');
      if (n) { finish(n, r.status === 'paid' ? null : `${usd(amount)} to ${payee.trim()} is waiting for ${boss} to sign.`); if (r.status === 'paid') sayPaid(`${usd(amount)} to ${payee.trim()} has gone out.`, [r.id]); }
    } catch (e) {
      if (e instanceof ApiError && e.body?.signedInAs) return;
      if (e instanceof ApiError && e.status === 409) { // somebody paid first: show the claim as it is now, and start this form from there
        const n = await reload();
        cue('no'); setNews(e.message); key.current = newKey();
        if (n) { seen.current = n.payments!.map(x => x.id); setAmount(n.row.leftCents || null); setSure({}); setRound(x => x + 1); }
      } else sayError(e);
    } finally { setBusy(false); }
  };
  return <form onSubmit={submit(go)}>
    {news && <p class="warn-line"><span>{news}</span></p>}
    <span ref={ref}><Field label="Amount" error={room && amount ? `The policy pays ${usdShort(d.policy.limitCents)} at most. ${usd(Math.max(0, m.roomCents))} can still go out.` : null} hint={left != null ? <>Still to pay: <button type="button" tabIndex={-1} class="link num" onClick={() => setAmount(left)}>{usd(left)}</button>, with the deductible off.</> : 'Enter what goes out, with the deductible already off.'}><MoneyInput key={round} cents={amount} onCents={x => { setAmount(x); setSure({}); }} name="amount" /></Field></span>
    <Field label="To"><input name="payee" list="payees" value={payee} placeholder={c.loss === 'LIA' ? 'Who was harmed, or who treats them' : 'A shop, or the customer'} onInput={e => { setPayee(e.currentTarget.value); setSure({}); }} autocomplete="off" /></Field><datalist id="payees">{[...new Set([...names, ...(payee.trim().length > 1 ? known ?? [] : [])])].map(n => <option value={n} />)}</datalist>
    <div class="two"><Field label="What for"><input value={memo} onInput={e => setMemo(e.currentTarget.value)} placeholder="Invoice number" /></Field><div class="field"><span class="field-label">By</span><div class="segments">{['Transfer', 'Check'].map(x => <button type="button" class={cx(method === x && 'on')} aria-pressed={method === x} onClick={() => setMethod(x)}>{x}</button>)}</div></div></div>
    <label class="tick"><input type="checkbox" checked={off} onChange={e => setOff(e.currentTarget.checked)} />Take it off the money set aside{amount != null && off && <span class="dim"> ({usdShort(c.reserveCents)} → {usdShort(Math.max(0, c.reserveCents - amount))})</span>}</label>
    {amount != null && amount <= limit && !split && <label class="tick"><input type="checkbox" checked={hold} onChange={e => setHold(e.currentTarget.checked)} />Have {boss} sign it first</label>}
    {!room && amount != null && amount > 0 && <p class={cx('says', over && 'says-wait')}><span>{over ? <>{amount > limit ? `Over your limit of ${usdShort(limit)}.` : split ? `With the ${usd(mine)} you paid on this claim in the last week it comes to ${usd(mine + amount)}, over your limit of ${usdShort(limit)}.` : ''} It waits until {boss} signs.</> : <>Within your limit of {usdShort(limit)}. It goes out now.</>}{!c.decision && ' Paying also decides the claim: we pay.'}</span></p>}
    {!room && asks.map(([k, text]) => <label class="tick warn-line"><input type="checkbox" checked={!!sure[k]} onChange={e => setSure({ ...sure, [k]: e.currentTarget.checked })} />{text}</label>)}
    <Foot label={amount ? `${over ? 'Send' : 'Pay'} ${usd(amount)}${over ? ' to be signed' : ''}` : 'Pay'} busy={busy} off={bad || open} close={close} /></form>;
}
function BackForm({ d, busy, setBusy, finish, close, reload }: F) {
  const key = useRef(newKey()), [amount, setAmount] = useState<number | null>(null), [from, setFrom] = useState(''), ref = useFocus<HTMLInputElement>();
  const bad = !amount || !from.trim() || amount >= d.money!.paidCents + 100;
  const go = async () => { if (bad || busy) return; setBusy(true); try { await post(`/api/claims/${d.claim.id}/recoveries`, { amountCents: amount, payee: from, key: key.current }); const n = await reload(); if (n) finish(n, `${usd(amount)} back from ${from.trim()}.`); } catch (e) { sayError(e); } finally { setBusy(false); } };
  return <form onSubmit={submit(go)}><Field label="From"><input ref={ref} value={from} list="backs" onInput={e => setFrom(e.currentTarget.value)} placeholder="The other insurer, a court, a salvage yard" /></Field><datalist id="backs">{['Kestrel Mutual', 'Stonebridge Auto & Home', 'Old Orchard Insurance', 'Redfern Casualty', 'Gristmill Mutual', 'Dunmore Salvage', 'County court, restitution'].map(x => <option value={x} />)}</datalist>
    <Field label="Amount" error={amount && amount >= d.money!.paidCents + 100 ? `Only ${usd(d.money!.paidCents)} has gone out on this claim.` : null}><MoneyInput cents={amount} onCents={setAmount} /></Field><Foot label={amount ? `Enter ${usd(amount)}` : 'Enter'} busy={busy} off={bad} close={close} /></form>;
}
function EstimateForm({ d, busy, save, close }: F) {
  const c = d.claim, p = d.policy, [v, setV] = useState<number | null>(c.estimateCents), [too, setToo] = useState(true), ref = useFocus<HTMLDivElement>();
  useLayoutEffect(() => { const i = ref.current?.querySelector('input'); i?.focus(); i?.select(); }, []);
  const owed = v == null ? null : Math.min(Math.max(0, v - p.deductibleCents), p.limitCents), left = owed == null ? null : Math.max(0, owed - d.money!.outCents - d.money!.waitingCents);
  return <form onSubmit={submit(() => v != null && !busy && void save({ estimateCents: v, ...(too && left != null && left !== c.reserveCents ? { reserveCents: left } : {}) }, `Estimate ${usd(v)}.`))}><div ref={ref}><Field label="What it costs to put right, before the deductible"><MoneyInput cents={v} onCents={setV} /></Field></div>
    {owed != null && <p class="says"><span>{owed === 0 ? <>Below the deductible of {usdShort(p.deductibleCents)}: there is nothing for us to pay.</> : <>Less the deductible of {usdShort(p.deductibleCents)}{owed === p.limitCents ? ' and cut at the policy limit' : ''}, we owe <b>{usd(owed)}</b>.</>}</span></p>}
    {left != null && left !== c.reserveCents && <label class="tick"><input type="checkbox" checked={too} onChange={e => setToo(e.currentTarget.checked)} />Set aside what is still to pay, {usdShort(left)} <span class="dim">(now {usdShort(c.reserveCents)})</span></label>}
    <Foot label="Save the estimate" busy={busy} off={v == null || v === c.estimateCents} close={close} /></form>;
}
function ReserveForm({ d, busy, save, close }: F) {
  const c = d.claim, left = d.money!.leftCents, [v, setV] = useState<number | null>(c.reserveCents), ref = useFocus<HTMLDivElement>();
  useLayoutEffect(() => { const i = ref.current?.querySelector('input'); i?.focus(); i?.select(); }, []);
  return <form onSubmit={submit(() => v != null && !busy && void save({ reserveCents: v }, `${usd(v)} set aside.`))}><div ref={ref}><Field label="Money set aside for what is still to be paid" hint={left != null && left !== v ? <>Still to pay by the estimate: <button type="button" tabIndex={-1} class="link num" onClick={() => setV(left)}>{usd(left)}</button></> : undefined}><MoneyInput cents={v} onCents={setV} name="reserve" /></Field></div>
    {v != null && v > Math.max(0, d.money!.roomCents) + d.money!.waitingCents && <p class="warn-line">That is more than the policy can still pay, {usd(Math.max(0, d.money!.roomCents))}.</p>}<Foot label="Set aside" busy={busy} off={v == null || v === c.reserveCents} close={close} /></form>;
}
function DecideForm({ d, busy, save, close }: F) {
  const c = d.claim, cov = d.cover.covered, m = d.money!;
  const [yes, setYes] = useState<boolean>(cov && c.decision !== 'deny' && m.owedCents !== 0);
  const no = `We cannot pay for this one: ${d.cover.why || 'the damage is below the deductible'}.`;
  const [why, setWhy] = useState(cov ? '' : no), [shut, setShut] = useState(!cov), ref = useFocus<HTMLFormElement>();
  const go = () => { if (busy) return; void save({ decision: yes ? 'pay' : 'deny', decisionWhy: why.trim(), ...(!yes && shut ? { status: 'closed' } : {}) }, yes ? 'Decided: we pay.' : shut ? `Decided: we do not pay. ${c.id} is closed.` : 'Decided: we do not pay.'); };
  // Arrows move the choice and Enter on a choice takes that choice; Enter anywhere else but in the text decides.
  const keys = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement, typing = t.tagName === 'TEXTAREA', choice = !!t.closest('.yesno');
    const choose = (y: boolean) => { e.preventDefault(); e.stopPropagation(); if (y && !cov) return; setYes(y); ref.current!.querySelectorAll<HTMLElement>('.yesno button')[y ? 0 : 1].focus(); };
    if (typing || e.ctrlKey || e.metaKey) return;
    if (e.key === 'y' || (e.key === 'ArrowLeft' && choice) || (e.key === 'ArrowUp' && choice)) choose(true);
    else if (e.key === 'n' || (e.key === 'ArrowRight' && choice) || (e.key === 'ArrowDown' && choice)) choose(false);
    else if (e.key === 'Enter' && t === ref.current) { e.preventDefault(); go(); }
  };
  return <form ref={ref} tabIndex={-1} onSubmit={submit(go)} onKeyDown={keys}>
    <div class="yesno" role="radiogroup" aria-label="Decision"><button type="button" role="radio" aria-checked={yes} tabIndex={yes ? 0 : -1} disabled={!cov} class={cx(yes && 'on')} onClick={() => setYes(true)}><b>We pay <Kbd k="y" /></b><span>{!cov ? 'Not possible: not covered' : m.owedCents != null ? usd(m.owedCents) : 'No estimate yet'}</span></button>
      <button type="button" role="radio" aria-checked={!yes} tabIndex={yes ? -1 : 0} class={cx(!yes && 'on')} onClick={() => setYes(false)}><b>We do not pay <Kbd k="n" /></b><span>{cov ? 'Say why below' : 'Not covered'}</span></button></div>
    <Field label={yes ? 'Anything to add' : 'Reason, as the customer will hear it'}><textarea rows={3} value={why} onInput={e => setWhy(e.currentTarget.value)} /></Field>
    {!yes && <label class="tick"><input type="checkbox" checked={shut} onChange={e => setShut(e.currentTarget.checked)} />Close the claim as well{c.reserveCents > 0 && <span class="dim"> and set {usdShort(c.reserveCents)} free</span>}</label>}
    {yes && m.owedCents == null && <p class="warn-line">There is no estimate yet. It can be decided, but nobody knows how much.</p>}
    <Foot k="ctrl+Enter" label={yes ? 'We pay' : shut ? 'We do not pay, and close' : 'We do not pay'} busy={busy} off={!yes && !why.trim()} close={close} /></form>;
}
function CloseForm({ d, busy, save, close }: F) {
  const c = d.claim, m = d.money!, ref = useFocus<HTMLFormElement>(), reason = useRef<HTMLInputElement>(null), [why, setWhy] = useState('');
  useLayoutEffect(() => reason.current?.focus(), []);
  const block = m.waitingCents > 0, owed = d.row.leftCents ?? 0, cold = d.row.step.code === 'call' || d.row.step.code === 'assign', blind = d.cover.covered && c.decision !== 'deny' && m.owedCents == null;
  const need = owed > 0 || cold || blind, off = block || need && !why.trim();
  return <form ref={ref} tabIndex={-1} onSubmit={submit(() => !busy && !off && void save({ status: 'closed', ...(why.trim() ? { why: why.trim() } : {}) }, `${c.id} is closed.`))} onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); e.currentTarget.requestSubmit(); } }}>
    <ul class="checks"><li class={block ? 'no' : 'yes'}><Icon name={block ? 'cross' : 'check'} size={14} /><span>{block ? `${usd(m.waitingCents)} is waiting for a signature. ${me.value!.role === 'supervisor' ? 'Sign it or refuse it first.' : 'The claim can be closed once it is signed, or stopped.'}` : 'No payment is waiting.'}</span></li>
      {c.decision === 'deny' ? <li class="yes"><Icon name="check" size={14} /><span>Decided: we do not pay.</span></li> : d.cover.covered && m.owedCents != null && !block && <li class={owed ? 'maybe' : 'yes'}><Icon name={owed ? 'warn' : 'check'} size={14} /><span>{owed ? `${usd(owed)} is still owed by the estimate.` : m.owedCents === 0 ? `The damage is below the deductible of ${usdShort(d.policy.deductibleCents)}.` : `Everything owed has been paid: ${usd(m.outCents)}.`}</span></li>}
      {blind && <li class="maybe"><Icon name="warn" size={14} /><span>There was never an estimate.</span></li>}
      {cold && <li class="maybe"><Icon name="warn" size={14} /><span>Nobody has reached the customer yet.</span></li>}
      {c.reserveCents > 0 && <li class="yes"><Icon name="check" size={14} /><span>{usd(c.reserveCents)} set aside goes back to zero.</span></li>}</ul>
    {need && !block && <Field label="Why it is closed all the same"><input ref={reason} value={why} onInput={e => setWhy(e.currentTarget.value)} placeholder="Withdrawn, paid by the other insurer, entered twice" /></Field>}
    <Foot label="Close the claim" busy={busy} off={off} close={close} /></form>;
}
function AgainForm({ d, busy, save, close }: F) {
  const t = today.value, has = d.claim.followUp, ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => ref.current?.querySelector('button')?.focus(), []);
  // choosing a day is all there is to do, so it is done when it is chosen
  const set = (day: string | null) => { if (!busy && day !== has) void save({ followUp: day }, day ? `In the diary for ${sayDate(day, t)}.` : 'Out of the diary.'); };
  return <div ref={ref}>{has && <p>{d.claim.followWhy}: {sayDate(has, t)}.</p>}<FollowUp label="" day={has && has >= t ? has : null} onDay={x => set(x)} numbered /><footer>{has && <Button kind="quiet" onClick={() => set(null)}>Take it out of the diary</Button>}<Button kind="quiet" onClick={close}>Cancel</Button></footer></div>;
}
function FactsForm({ d, busy, save, close }: F) {
  // compared with what this form was opened with: a field somebody else corrects meanwhile is not mine to put back
  const c = d.claim, first = useRef({ loss: c.loss, lossDate: c.lossDate, place: c.place, what: c.what }), [f, setF] = useState(first.current), ref = useFocus<HTMLTextAreaElement>();
  const diff = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (first.current as any)[k]));
  return <form onSubmit={submit(() => !busy && void save(diff, 'Corrected.'))}><Field label="What happened"><textarea ref={ref} rows={4} value={f.what} onInput={e => setF({ ...f, what: e.currentTarget.value })} /></Field>
    <div class="two"><Field label="Kind of loss"><select value={f.loss} onChange={e => setF({ ...f, loss: e.currentTarget.value })}>{Object.entries(LOSS_SHORT).map(([k, v]) => <option value={k}>{v}</option>)}</select></Field><Field label="Day"><input type="date" value={f.lossDate} max={c.reported} onInput={e => setF({ ...f, lossDate: e.currentTarget.value })} /></Field></div>
    <Field label="Place"><input value={f.place} onInput={e => setF({ ...f, place: e.currentTarget.value })} /></Field><p class="dim">The old wording stays in the history. Coverage is worked out again from the new facts.</p><Foot k="ctrl+Enter" label="Save" busy={busy} off={!Object.keys(diff).length || !f.what.trim() || !f.lossDate} close={close} /></form>;
}
function HandForm({ d, busy, save, close }: F) {
  const [who, setWho] = useState<string | null>(null), team = useMemo(() => [...d.team].sort((a, b) => a.open - b.open), [d.team]);
  const known = d.otherClaims.find(o => o.adjusterId && o.status !== 'closed' && team.some(t => t.id === o.adjusterId));
  const go = () => { if (who && !busy) void save({ adjusterId: who }, `${d.claim.id} is with ${nameOf(who)} now.`); };
  return <div><p class="dim">{d.claim.office}, fewest open claims first.{known && <> {nameOf(known.adjusterId)} already has {known.id} for this customer.</>}</p><PickAdjuster team={team} value={who} onPick={setWho} onEnter={go} now={d.claim.adjusterId} />
    <footer><Button kind="main" disabled={!who || who === d.claim.adjusterId || busy} k="Enter" onClick={go}>{who ? `Hand it to ${firstOf(who)}` : 'Choose somebody'}</Button><Button kind="quiet" onClick={close}>Cancel</Button></footer></div>;
}
function StopForm({ payment, close, done, refuse }: { payment: Payment; close: () => void; done: () => void; refuse: boolean }) {
  const [why, setWhy] = useState(''), ref = useFocus<HTMLInputElement>(), [busy, setBusy] = useState(false);
  return <Panel title={refuse ? 'Refuse the payment' : 'Stop the payment'} close={close}><form onSubmit={submit(async () => { if (!why.trim() || busy) return; setBusy(true); try { await post(`/api/payments/${payment.id}/stop`, { why }); say(`${usd(payment.amountCents)} to ${payment.payee} will not go out.`); done(); } catch (e) { sayError(e); } finally { setBusy(false); } })}>
    <p>{usd(payment.amountCents)} to {payment.payee}, entered by {nameOf(payment.enteredBy)}.</p><Field label="Why"><input ref={ref} value={why} onInput={e => setWhy(e.currentTarget.value)} /></Field><Foot label={refuse ? 'Refuse it' : 'Stop it'} danger busy={busy} off={!why.trim()} close={close} /></form></Panel>;
}
/** What the old data had wrong and somebody has put right since, by working on the claim. */
export const settled = (i: Issue, r: ClaimRow | undefined | null): boolean => !!r && (i.kind === 'left' || i.kind === 'nobody' ? r.status === 'closed' || !!r.adjusterId && !boot.value!.people.find(p => p.id === r.adjusterId)?.left : i.kind === 'open-not-covered' ? r.status === 'closed' || r.decision === 'deny' || r.covered : i.kind === 'over-limit' ? !r.overCents : false);
export function Found({ i, may, done }: { i: Issue; may: boolean; done: () => void }) {
  const [open, setOpen] = useState(false), [why, setWhy] = useState('');
  return <section class={cx('card found', i.doneBy && 'found-done')}><header><h2>From the old data</h2></header><p>{i.what}</p><p class="dim">{i.did}</p>
    {i.doneBy ? <p class="ok-text">{nameOf(i.doneBy)}, {sayAt(i.doneAt!)}: {i.doneWhy}</p> : i.needs && may && (open ? <form onSubmit={submit(async () => { try { await post(`/api/issues/${i.id}/settle`, { why }); say('Settled.'); done(); } catch (e) { sayError(e); } })}><Field label="What you did about it"><input autofocus value={why} onInput={e => setWhy(e.currentTarget.value)} /></Field><footer><Button kind="main" type="submit" disabled={!why.trim()}>Settle it</Button><Button kind="quiet" onClick={() => setOpen(false)}>Cancel</Button></footer></form> : <button type="button" class="link" onClick={() => setOpen(true)}>Say what was done about it</button>)}</section>;
}
