import { customerKey } from './import.mjs';

const FIELDS = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail'];

export function createBook() {
  return { customers: new Map(), nextId: 1 };
}

function sameShape(a, b) {
  for (const f of FIELDS) {
    if ((a[f] ?? null) !== (b[f] ?? null)) return false;
  }
  const ak = Object.keys(a.extra || {}).sort();
  const bk = Object.keys(b.extra || {}).sort();
  if (ak.length !== bk.length) return false;
  for (let i = 0; i < ak.length; i++) {
    if (ak[i] !== bk[i] || a.extra[ak[i]] !== b.extra[bk[i]]) return false;
  }
  return true;
}

function mergeInto(base, next) {
  const out = { ...base, extra: { ...(base.extra || {}) } };
  for (const f of FIELDS) {
    const v = next[f];
    if (v != null && v !== '') out[f] = v;
  }
  for (const [k, v] of Object.entries(next.extra || {})) {
    if (v != null && v !== '') out.extra[k] = v;
  }
  return out;
}

export function commitImport(imp, book) {
  const journal = [];
  const byKey = new Map();
  for (const [id, c] of book.customers) {
    const k = customerKey(c);
    if (k) byKey.set(k, id);
  }
  let added = 0;
  let changed = 0;
  for (const record of imp.records) {
    if (!record.ready || record.committed) continue;
    const next = record.customer;
    const key = customerKey(next);
    record.committed = true;
    if (!key) continue;
    const existingId = byKey.get(key);
    if (existingId != null) {
      const existing = book.customers.get(existingId);
      if (!existing) continue;
      const merged = mergeInto(existing, next);
      if (!sameShape(existing, merged)) {
        journal.push({ type: 'changed', id: existingId, before: { ...existing, extra: { ...(existing.extra || {}) } } });
        book.customers.set(existingId, merged);
        changed++;
      }
    } else {
      const id = book.nextId++;
      const fresh = { ...next, id, extra: { ...(next.extra || {}) } };
      book.customers.set(id, fresh);
      byKey.set(key, id);
      journal.push({ type: 'added', id });
      added++;
    }
  }
  imp.journal = [...(imp.journal || []), ...journal];
  refreshCounts(imp);
  return { added, changed, waiting: imp.waiting.length };
}

export function previewImport(imp, book) {
  const taken = new Set();
  for (const [id, c] of book.customers) {
    const k = customerKey(c);
    if (k) taken.add(k);
  }
  let added = 0;
  let changed = 0;
  for (const record of imp.records) {
    if (!record.ready || record.committed) continue;
    const key = customerKey(record.customer);
    if (!key) continue;
    if (taken.has(key)) changed++;
    else {
      taken.add(key);
      added++;
    }
  }
  return {
    added,
    changed,
    waiting: imp.waiting.length,
    rows: imp.counts.data,
    ready: imp.counts.ready,
    alreadyIn: imp.counts.committed,
  };
}

export function undoImport(imp, book) {
  const journal = imp.journal || [];
  let removed = 0;
  let restored = 0;
  for (let i = journal.length - 1; i >= 0; i--) {
    const entry = journal[i];
    if (entry.type === 'added') {
      if (book.customers.has(entry.id)) {
        book.customers.delete(entry.id);
        removed++;
      }
    } else if (entry.type === 'changed') {
      book.customers.set(entry.id, entry.before);
      restored++;
    }
  }
  for (const record of imp.records) record.committed = false;
  imp.journal = [];
  refreshCounts(imp);
  return { ok: true, removed, restored, waiting: imp.waiting.length };
}

export function refreshCounts(imp) {
  imp.counts.committed = imp.records.filter((r) => r.committed).length;
  imp.counts.pending = imp.records.filter((r) => r.ready && !r.committed).length;
  return imp;
}

export function publicCustomer(c) {
  return {
    id: c.id,
    name: c.name,
    email: c.email ?? null,
    phone: c.phone ?? null,
    street: c.street ?? null,
    city: c.city ?? null,
    postcode: c.postcode ?? null,
    since: c.since ?? null,
    owesCents: c.owesCents ?? null,
    mayEmail: c.mayEmail ?? null,
    extra: { ...(c.extra || {}) },
  };
}
