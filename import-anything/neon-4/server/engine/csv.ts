import type { RawCsvRecord } from './types.ts';

const CANDIDATE_DELIMITERS = [',', ';', '\t', '|'] as const;

/**
 * Normalizes line endings (\r\n and standalone \r) to \n while preserving exact line counts.
 */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * Parses CSV/TSV text according to RFC-4180 while tracking the exact 1-based physical line number
 * where each record starts (crucial for multi-line quoted addresses & notes!).
 */
export function parseCsvWithLines(rawText: string, delimiter: string): RawCsvRecord[] {
  const text = normalizeLineEndings(rawText);
  const records: RawCsvRecord[] = [];
  const n = text.length;
  let i = 0;
  let line = 1;

  while (i < n) {
    const startLine = line;
    const cells: string[] = [];

    while (true) {
      if (i < n && text[i] === '"') {
        // Quoted field
        i++; // skip opening quote
        let buf = '';
        while (i < n) {
          const ch = text[i];
          if (ch === '"') {
            if (i + 1 < n && text[i + 1] === '"') {
              buf += '"';
              i += 2;
            } else {
              i++; // closing quote
              break;
            }
          } else {
            if (ch === '\n') line++;
            buf += ch;
            i++;
          }
        }
        // Consume any stray characters after closing quote until delimiter or newline
        while (i < n && text[i] !== delimiter && text[i] !== '\n') {
          buf += text[i];
          i++;
        }
        cells.push(buf);
      } else {
        // Unquoted field
        const start = i;
        while (i < n && text[i] !== delimiter && text[i] !== '\n') {
          i++;
        }
        cells.push(text.slice(start, i));
      }

      if (i < n && text[i] === delimiter) {
        i++;
        // If delimiter is right at EOF, push final empty cell and finish
        if (i >= n) {
          cells.push('');
          break;
        }
        continue;
      }

      if (i < n && text[i] === '\n') {
        i++;
        line++;
        break;
      }

      break;
    }

    // Don't emit an extra phantom empty row from a trailing newline at EOF
    if (cells.length === 1 && cells[0] === '' && i >= n && records.length > 0) {
      break;
    }
    records.push({ startLine, cells });
  }

  return records;
}

/**
 * Automatically detects the field delimiter (comma, semicolon, tab, or pipe) by parsing a prefix
 * of the file with each candidate and scoring structural consistency.
 */
export function detectDelimiter(rawText: string): string {
  const text = normalizeLineEndings(rawText);
  // Take up to first 60 lines (or 32KB) for fast, accurate detection even past title banners
  const lines = text.split('\n');
  const prefix = lines.slice(0, Math.min(lines.length, 60)).join('\n');

  let bestDelim = ',';
  let bestScore = -1;

  for (const delim of CANDIDATE_DELIMITERS) {
    const recs = parseCsvWithLines(prefix, delim);
    // Ignore blank lines and 1-cell preamble lines when computing table consistency
    const nonEmpty = recs.filter((r) => r.cells.some((c) => c.trim() !== ''));
    if (nonEmpty.length === 0) continue;

    const multiCol = nonEmpty.filter((r) => r.cells.length >= 2);
    if (multiCol.length === 0) continue;

    // Find mode column count >= 2
    const counts = new Map<number, number>();
    for (const r of multiCol) {
      counts.set(r.cells.length, (counts.get(r.cells.length) ?? 0) + 1);
    }

    let modeLen = 0;
    let modeFreq = 0;
    for (const [len, freq] of counts) {
      if (freq > modeFreq || (freq === modeFreq && len > modeLen)) {
        modeLen = len;
        modeFreq = freq;
      }
    }

    // Consistency: fraction of multi-column rows matching modeLen, weighted by coverage of nonEmpty rows
    const consistency = modeFreq / multiCol.length;
    const coverage = multiCol.length / nonEmpty.length;
    // Reward realistic customer tables (typically 4..20 columns) strongly over 2-column accidents
    const widthBonus = modeLen >= 4 ? Math.min(modeLen, 16) : modeLen * 0.4;
    // Penalize delimiters with lots of variance (e.g., commas inside a semicolon or tab file)
    const distinctLengths = counts.size;
    const variancePenalty = Math.max(0.2, 1 - (distinctLengths - 1) * 0.15);

    const score = consistency * consistency * coverage * widthBonus * variancePenalty * (modeFreq >= 3 ? 1 : 0.3);

    if (score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }

  return bestDelim;
}
