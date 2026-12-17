const CANDIDATES = ['\t', ';', ',', '|'];

export function scan(text, delimiter, quote) {
  const records = [];
  let record = [];
  let field = '';
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;
  let fieldWasQuoted = false;
  let sawQuote = false;
  const pushField = () => {
    record.push({ value: field, quoted: fieldWasQuoted });
    field = '';
    fieldWasQuoted = false;
  };
  const pushRecord = (atEnd) => {
    pushField();
    const isEmpty = record.length === 1 && record[0].value === '' && !record[0].quoted;
    if (isEmpty && atEnd) {
      record = [];
      return;
    }
    records.push({ line: recordLine, cells: record });
    record = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === quote) {
        if (text[i + 1] === quote) {
          field += quote;
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
        if (ch === '\n') line++;
      }
      continue;
    }
    if (ch === quote && field === '' && !fieldWasQuoted) {
      inQuotes = true;
      fieldWasQuoted = true;
      sawQuote = true;
      continue;
    }
    if (ch === delimiter) {
      pushField();
      continue;
    }
    if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i++;
      }
      pushRecord(false);
      recordLine = line + 1;
      line++;
      continue;
    }
    if (ch === '\n') {
      pushRecord(false);
      recordLine = line + 1;
      line++;
      continue;
    }
    field += ch;
  }
  pushRecord(true);
  return { records, sawQuote };
}

function scoreScan(records) {
  if (!records.length) return { score: -1, mode: 0, modeCount: 0 };
  const counts = new Map();
  for (const r of records) counts.set(r.cells.length, (counts.get(r.cells.length) || 0) + 1);
  let mode = 0;
  let modeCount = 0;
  for (const [k, v] of counts) {
    if (v > modeCount || (v === modeCount && k > mode)) {
      mode = k;
      modeCount = v;
    }
  }
  const consistency = modeCount / records.length;
  const width = Math.min(mode, 14);
  return { score: consistency * 100 + width * 3, mode, modeCount, consistency };
}

export function detectStructure(text) {
  const head = text.slice(0, 200000);
  let best = null;
  for (const delimiter of CANDIDATES) {
    for (const quote of ['"', "'"]) {
      const { records, sawQuote } = scan(head, delimiter, quote);
      if (!records.length) continue;
      const info = scoreScan(records);
      if (info.mode < 2) continue;
      if (quote === "'" && !sawQuote) continue;
      const candidate = { delimiter, quote, ...info };
      if (!best || candidate.score > best.score + 0.001) best = candidate;
    }
  }
  if (!best) {
    const { records } = scan(head, '\n', '"');
    return { delimiter: null, quote: '"', records, mode: 1, modeCount: records.length, consistency: 1 };
  }
  return { ...best, quote: best.quote };
}

export function parseAll(text, delimiter, quote) {
  const { records } = scan(text, delimiter, quote);
  return records.map((r) => ({
    line: r.line,
    cells: r.cells.map((c) => c.value),
    quoted: r.cells.map((c) => c.quoted),
  }));
}

export function rowText(cells) {
  return cells.map((c) => (c || '').trim());
}

export function isBlank(cells) {
  return cells.every((c) => (c || '').trim() === '');
}
