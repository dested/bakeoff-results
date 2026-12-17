import crypto from 'node:crypto';
import {
  parseImportFile, buildParsedImport, simulateImport, outputCustomer,
  cloneCustomer, makeCustomerFromRow, mergeRowIntoCustomer, makeLookups,
  lookupIndex, updateLookupForChange, normNameKey, inferDateContext,
} from './importer.mjs';

function rowSnapshot(row) {
  const v = row.values;
  return {
    line: row.line,
    values: {
      name: v.name, email: v.email, phone: v.phone,
      street: v.street, city: v.city, postcode: v.postcode,
      since: v.since, owesCents: v.owesCents,
      mayEmailKnown: v.mayEmailKnown, mayEmailValue: v.mayEmailValue,
      extra: { ...v.extra },
    },
  };
}

function rowFromSnapshot(snap) {
  return { line: snap.line, values: { ...snap.values, extra: { ...snap.values.extra } } };
}

function identitySeed(row) {
  const v = row.values;
  const nk = normNameKey(v.name);
  if (v.email) return `${nk}|e|${v.email}`;
  if (v.phone) return `${nk}|p|${v.phone}`;
  return `${nk}|n`;
}

export class BookStore {
  constructor() {
    this.book = new Map();
    this.nextId = 1;
    this.idByKey = new Map();
    this.imports = new Map();
    this.importOrder = [];
    this.events = [];
    this.importCounter = 0;
  }

  reset() {
    this.book = new Map();
    this.nextId = 1;
    this.idByKey = new Map();
    this.imports = new Map();
    this.importOrder = [];
    this.events = [];
    this.importCounter = 0;
  }

  allocateIdForRow(row) {
    const seed = identitySeed(row);
    if (this.idByKey.has(seed)) return this.idByKey.get(seed);
    const id = this.nextId++;
    this.idByKey.set(seed, id);
    return id;
  }

  createImport(buffer, filename) {
    const imp = parseImportFile(buffer, filename);
    this.importCounter++;
    const id = `imp_${this.importCounter}_${crypto.randomBytes(3).toString('hex')}`;
    imp.id = id;
    const record = {
      id,
      name: filename || 'customers.csv',
      createdAt: Date.now(),
      imp,
      undone: false,
      committed: false,
      commitCount: 0,
      lastCommit: null,
      totalAdded: 0,
      totalChanged: 0,
      applied: new Map(),
    };
    this.imports.set(id, record);
    this.importOrder.push(id);
    return record;
  }

  getImport(id) { return this.imports.get(id) || null; }

  // Minimal API shape
  importApi(record) {
    const parsed = buildParsedImport(record.imp);
    const waitRows = parsed.filter(r => r.waiting);
    const waiting = waitRows.map(r => {
      const iss = r.issues[0] || { field: 'name', reason: 'Needs attention' };
      return { line: r.line, field: iss.field, reason: iss.reason };
    });
    const columns = record.imp.columns.map(c => ({
      heading: c.heading,
      field: apiField(c.field),
    }));
    return {
      id: record.id,
      rows: parsed.length,
      columns,
      waiting,
    };
  }

  importView(record, limit = 300) {
    const parsed = buildParsedImport(record.imp);
    const sim = simulateImport(record.imp, this.book, { parsedRows: parsed });
    const waitRows = parsed.filter(r => r.waiting);
    const waiting = waitRows.map(r => {
      const iss = r.issues[0] || { field: 'name', reason: 'Needs attention' };
      return {
        line: r.line,
        field: iss.field,
        reason: iss.reason,
        raw: iss.raw,
        name: r.values.name || rawNameGuess(record.imp, r),
        issues: r.issues,
      };
    });
    const columns = record.imp.columns.map(c => ({
      index: c.index,
      heading: c.heading,
      field: apiField(c.field),
      internalField: c.field,
      role: c.role,
      inverted: !!c.inverted,
      samples: c.samples || [],
      mappedToExtra: c.field === 'extra',
    }));
    // Preview customers resulting from this file (touched by good rows)
    const preview = [];
    let shown = 0;
    for (const id of sim.touchedIds) {
      if (shown >= limit) break;
      const c = sim.draft.get(id);
      if (!c) continue;
      const out = outputCustomer(c);
      const existed = this.book.has(id);
      const changed = sim.changedIds.includes(id);
      // find lines that touched this customer
      const lines = parsed.filter(r => !r.waiting && r._matchId === id).map(r => r.line);
      preview.push({
        ...out,
        _state: sim.newIds.has(id) ? 'new' : changed ? 'changed' : existed ? 'same' : 'new',
        _lines: lines,
      });
      shown++;
    }
    // Also provide waiting row previews with parsed partial data
    const waitingDetails = waitRows.map(r => {
      const iss = r.issues[0] || { field: 'name', reason: 'Needs attention' };
      const values = r.values;
      return {
        line: r.line,
        field: iss.field,
        reason: iss.reason,
        raw: iss.raw || '',
        name: values.name || rawNameGuess(record.imp, r),
        email: values.email || rawRawField(record.imp, r, 'email'),
        phone: values.phone || rawRawField(record.imp, r, 'phone'),
        since: values.since || rawRawField(record.imp, r, 'since'),
        issues: r.issues,
      };
    });
    return {
      id: record.id,
      name: record.name,
      rows: parsed.length,
      columns,
      waiting: waiting.map(({ line, field, reason }) => ({ line, field, reason })),
      waitingDetails,
      preview,
      previewTotal: sim.touchedIds.size,
      stats: {
        ...sim.stats,
        bookBefore: this.book.size,
      },
      file: {
        name: record.name,
        encoding: record.imp.encoding,
        encodingLabel: record.imp.encodingLabel,
        delimiter: record.imp.delimiter,
        delimiterLabel: record.imp.delimiterLabel,
        headerless: record.imp.headerless,
      },
      committed: record.committed,
      undone: record.undone,
      lastCommit: record.lastCommit,
      commitCount: record.commitCount,
      sampleRows: parsed.slice(0, Math.min(parsed.length, 60)).map(r => ({
        line: r.line,
        waiting: r.waiting,
        name: r.values.name,
        reason: r.issues[0]?.reason || null,
      })),
    };
  }

  patchRow(record, line, patch) {
    if (!record || record.undone) return false;
    let rowFound = false;
    for (const r of record.imp.records) if (r.line === line) { rowFound = true; break; }
    if (!rowFound) return false;
    let map = record.imp.edits.get(line);
    if (!map) { map = new Map(); record.imp.edits.set(line, map); }
    for (const [k, v] of Object.entries(patch || {})) {
      map.set(k, v == null ? '' : String(v));
    }
    return true;
  }

  patchColumn(record, index, patch) {
    if (!record || record.undone) return false;
    const col = record.imp.columns.find(c => c.index === index);
    if (!col) return false;
    if (patch.field != null) {
      const f = String(patch.field);
      const allowed = ['name','firstName','lastName','email','phone','street','city','postcode','since','owesCents','mayEmail','extra'];
      if (!allowed.includes(f)) return false;
      // If assigning a single-value field already used by another column, free the old one to extra
      if (!['name','firstName','lastName','extra'].includes(f)) {
        for (const other of record.imp.columns) {
          if (other !== col && other.field === f) { other.field = 'extra'; other.role = null; other.inverted = false; }
        }
      }
      col.field = f;
      col.role = f === 'firstName' ? 'first' : f === 'lastName' ? 'last' : null;
      col.inverted = f === 'mayEmail' ? !!patch.inverted || col.inverted : false;
      col.invertedName = false;
    }
    if (patch.inverted != null && col.field === 'mayEmail') col.inverted = !!patch.inverted;
    if (patch.heading != null) {
      const h = String(patch.heading).trim();
      if (h) col.heading = h;
    }
    recomputeColumnMetadata(record.imp);
    // changing mapping invalidates nothing in edits (canonical overrides), keep
    return true;
  }

  commit(id) {
    const record = this.getImport(id);
    if (!record) return null;
    if (record.undone) { record.totalAdded = 0; record.totalChanged = 0; record.commitCount = 0; }
    const parsed = buildParsedImport(record.imp);
    const goodRows = parsed.filter(r => !r.waiting);
    const waitingCount = parsed.length - goodRows.length;
    const signature = (row) => JSON.stringify(row.values);
    // A later commit only applies rows that are newly good or that changed since
    // they were applied. Re-applying old rows would overwrite later rows in the
    // same file (and newer imports) with stale values.
    const pendingRows = goodRows.filter(r => record.applied.get(r.line) !== signature(r));
    if (pendingRows.length === 0) {
      if (record.commitCount === 0) {
        this.events.push({ importId: id, at: Date.now(), rows: [] });
        record.committed = true;
        record.undone = false;
        record.commitCount = 1;
        record.lastCommit = { added: 0, changed: 0, waiting: waitingCount };
      }
      return { added: 0, changed: 0, waiting: waitingCount };
    }
    const sim = simulateImport(record.imp, this.book, { parsedRows: pendingRows });
    // Apply directly to book (new event)
    const lookups = makeLookups(this.book);
    for (const row of pendingRows) {
      const matchId = lookupIndex(this.book, lookups, row);
      if (matchId != null) {
        const before = cloneCustomer(this.book.get(matchId));
        mergeRowIntoCustomer(this.book.get(matchId), row);
        updateLookupForChange(this.book, lookups, before, this.book.get(matchId));
      } else {
        const newId = this.allocateIdForRow(row);
        const cust = makeCustomerFromRow(row, newId);
        this.book.set(newId, cust);
        updateLookupForChange(this.book, lookups, null, cust);
      }
      record.applied.set(row.line, signature(row));
    }
    const event = {
      importId: id,
      at: Date.now(),
      rows: pendingRows.map(rowSnapshot),
    };
    this.events.push(event);
    record.committed = true;
    record.undone = false;
    record.commitCount++;
    const result = { added: sim.stats.added, changed: sim.stats.changed, waiting: waitingCount };
    record.lastCommit = result;
    record.totalAdded += result.added;
    record.totalChanged += result.changed;
    return result;
  }

  undo(id) {
    const record = this.getImport(id);
    if (!record) return null;
    const hadEvents = this.events.some(e => e.importId === id);
    if (!hadEvents) {
      record.undone = true;
      return { ok: true, removed: 0, restored: 0 };
    }
    this.events = this.events.filter(e => e.importId !== id);
    record.undone = true;
    record.committed = false;
    record.applied.clear();
    this.replay();
    return { ok: true };
  }

  replay() {
    this.book = new Map();
    const lookups = makeLookups(this.book);
    for (const event of this.events) {
      for (const snap of event.rows) {
        const row = rowFromSnapshot(snap);
        const matchId = lookupIndex(this.book, lookups, row);
        if (matchId != null) {
          const before = cloneCustomer(this.book.get(matchId));
          mergeRowIntoCustomer(this.book.get(matchId), row);
          updateLookupForChange(this.book, lookups, before, this.book.get(matchId));
        } else {
          const newId = this.allocateIdForRow(row);
          const cust = makeCustomerFromRow(row, newId);
          this.book.set(newId, cust);
          updateLookupForChange(this.book, lookups, null, cust);
        }
      }
    }
  }

  customers() {
    return [...this.book.values()]
      .sort((a, b) => a.id - b.id)
      .map(outputCustomer);
  }

  history() {
    return this.importOrder.map(id => {
      const r = this.imports.get(id);
      const parsed = buildParsedImport(r.imp);
      const wait = parsed.filter(x => x.waiting).length;
      return {
        id: r.id,
        name: r.name,
        createdAt: r.createdAt,
        committed: r.committed,
        undone: r.undone,
        rows: parsed.length,
        waiting: wait,
        commitCount: r.commitCount,
        lastCommit: r.lastCommit,
        totalAdded: r.totalAdded,
        totalChanged: r.totalChanged,
      };
    }).reverse();
  }
}

function apiField(f) {
  if (f === 'firstName' || f === 'lastName') return 'name';
  return f;
}

function rawRawField(imp, row, field) {
  // best effort show raw source value for a canonical field
  for (const col of imp.columns) {
    let cf = col.field;
    if (cf === 'firstName' || cf === 'lastName') cf = 'name';
    if (cf !== field) continue;
    const aligned = row.rawFields;
    const v = aligned[col.index];
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

function rawNameGuess(imp, row) {
  for (const col of imp.columns) {
    if (col.field === 'firstName' || col.field === 'lastName' || col.field === 'name') {
      const v = row.rawFields[col.index];
      if (v != null && String(v).trim() !== '') return String(v).trim();
    }
  }
  return '';
}

function recomputeColumnMetadata(imp) {
  for (const col of imp.columns) {
    if (col.field === 'name') {
      let commaCount = 0, checked = 0;
      for (const r of imp.records) {
        const v = String(r.fields[col.index] ?? '').trim();
        if (!v) continue;
        checked++;
        if (v.includes(',')) commaCount++;
        if (checked >= 80) break;
      }
      col.invertedName = checked > 0 && commaCount / checked >= 0.5;
      col.dateCtx = null;
    } else if (col.field === 'since') {
      const vals = imp.records.slice(0, 300).map(r => r.fields[col.index]);
      col.dateCtx = inferDateContext(vals);
    }
  }
}
