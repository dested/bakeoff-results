import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import { normalizeTable } from '../game/normalize';
import { BUILT_IN_TABLES, tableToJson } from '../game/tables';
import type { TableConfig } from '../game/types';

interface TableLabProps {
  open: boolean;
  tables: TableConfig[];
  currentId: string;
  onClose: () => void;
  onPlay: (table: TableConfig) => void;
  onSave: (table: TableConfig) => void;
  onDelete: (id: string) => void;
  onToast: (msg: string) => void;
}

function buildAIPrompt(currentJson: string): string {
  return `You are a pinball table designer for the game "Neon Arcade Pinball" (HTML canvas, 600 x 1000 logical table).

Design ONE new, original table and return ONLY valid JSON: no markdown fences, no commentary, no trailing commas.

SCHEMA
{
  "schema": 1,
  "id": "unique-kebab-case-id",
  "name": "Table Name",
  "tagline": "One short punchy line",
  "description": "One or two sentences about the table's identity and scoring toys.",
  "theme": {
    "art": "synthwave" | "abyss" | "solar" | "custom",
    "emblem": "star",
    "music": { "bpm": 110, "root": 33, "mode": "minor" | "major" },
    "colors": {
      "bgTop": "#070412", "bgBottom": "#190a31", "surface": "#130a2c", "surfaceAlt": "#281050",
      "primary": "#ff2bd6", "secondary": "#20e7ff", "accent": "#ffe45c", "danger": "#ff4d6d",
      "wall": "#7df9ff", "wallGlow": "#1bbcff", "text": "#f8f2ff", "muted": "#a995ce",
      "panel": "#0d0720", "panelBorder": "#40237a", "ball": "#eef3ff"
    }
  },
  "physics": { "gravity": 1480, "drag": 0.16, "launchSpeed": 2760, "launchJitter": 34, "nextBallDelay": 1.35 },
  "elements": [ ... ]
}
- "art": "synthwave" (magenta/cyan sunset), "abyss" (deep-sea teal) or "solar" (orange/gold sun) paint a full procedural background; "custom" relies purely on your "colors".
- Pick a fresh, cohesive palette. "primary", "secondary" and "accent" are the feature colors; keep "text" near-white and "panel", "bgTop", "bgBottom" dark.
- "physics" is optional. Fun ranges: gravity 1300-1650, drag 0.12-0.2, launchSpeed 2600-2950.
- "music" is optional: bpm 92-128, root 28-45 (MIDI note, 33 = A1), mode "minor" or "major".
- "emblem" is an optional flavour string ("star", "wave", "sun", "moon", "bolt", ...).

ELEMENT TYPES (x grows right, y grows down; the table is 600 wide and 1000 tall)
- lane        { "type": "lane", "x": 206, "y": 142, "r": 18, "label": "N", "color": "primary", "points": 300 }
              Roll-over lane. Use exactly 3 lanes in a row at x = 206, 268, 330 and y = 142, with labels that spell a 3-letter word. Lighting all 3 pays a bonus.
- bumper      { "type": "bumper", "id": "pop-1", "x": 268, "y": 356, "r": 26, "label": "POP", "color": "primary", "points": 150, "kick": 620 }
              Pop bumper. r 14-42, kick 100-1400. Use 2-5 bumpers, at least 72px between centres.
- post        { "type": "post", "x": 122, "y": 390, "r": 8, "color": "secondary", "bounce": 0.88 }
              Small rubber post. r 4-16, bounce 0-1.2.
- slingshot   { "type": "slingshot", "face": [[98, 706], [158, 786]], "back": [92, 784], "kick": 780, "points": 75, "color": "accent" }
              Kicker above each flipper. IMPORTANT: if you use slingshots, copy the exact corner shapes from the template JSON at the bottom (left and right) without moving them.
- dropTarget  { "type": "dropTarget", "x": 72, "y": 486, "angle": 90, "length": 38, "thickness": 8, "bank": "left", "label": "DROP", "color": "secondary", "points": 500 }
              Drops when hit. All targets sharing a "bank" name complete the bank for 1,500 points and an extra bonus multiplier. Put left-bank targets in a vertical column near x = 72 and right-bank targets near x = 464, y between 380 and 600, angle 90. Keep 4-6px clearance from the outer wall.
- standup     { "type": "standup", "x": 268, "y": 654, "angle": 0, "length": 42, "thickness": 9, "label": "CORE", "color": "primary", "points": 600 }
              Always-on target. angle is in degrees: 0 = horizontal, 90 = vertical.
- spinner     { "type": "spinner", "x": 118, "y": 628, "angle": 0, "width": 52, "label": "SPIN", "color": "accent", "points": 200 }
              Spins when the ball crosses its gate. Best on the left/right return lanes around x 110-130 or 410-430, y 560-660, angle 0.
- saucer      { "type": "saucer", "id": "vortex", "x": 268, "y": 236, "r": 23, "hold": 0.8, "points": 2500, "ejectAngle": 140, "ejectSpeed": 540, "jackpotEvery": 2, "jackpot": 25000, "color": "primary", "label": "VORTEX" }
              Captures the ball, holds it for "hold" seconds (0.3-1.2), then ejects it. ejectAngle is in degrees: 0 = right, 90 = down, 180 = left, 270 = up. Always point the eject into open space back toward the flippers: 140 for a saucer left of centre, 200 for one right of centre, 168 when it sits on the centre line. Set jackpotEvery to 2-4 to award "jackpot" points every Nth capture (omit it or use 0 for no jackpot).
- wall        { "type": "wall", "points": [[96, 640], [150, 600], [204, 640]], "color": "wall", "style": "neon", "thickness": 6, "bounce": 1 }
              Extra polyline wall or rubber (2-8 points, thickness 3-16, style "neon" | "rubber" | "metal"). Optional.

COLORS: every element "color" must be one of "primary", "secondary", "accent", "danger", "white", "wall".

SAFE PLAYFIELD ZONES (the cabinet is fixed; never block or move it)
- Shooter lane: x 522-576, y 200-1000. The ball launches from (546, 938) straight up, then loops over the top. Keep all elements left of x = 480.
- Outer shell: playfield interior is roughly x 20-520 above y = 780, narrowing to x 160-378 near the flippers. Keep elements inside x 60-480, y 110-700.
- Flippers: pivots at (164, 878) and (372, 878); the drain gap is x 158-378 below y = 972. Below y = 700 only place slingshots (using the exact template shapes); never put posts, walls or targets in the drain or between the flippers.
- Top roll-over lanes live at x = 206, 268, 330, y = 142.
- A bumper cluster around x 130-420, y 270-470 is the classic core. A centre saucer fits at (268, 236) with ejectAngle 140.
- Keep elements at least 64px apart edge to edge and clear of walls so the ball can flow.
- Do not place anything inside the shooter lane, over the flipper pivots, or directly above the drain.

DESIGN RULES
- 8-16 elements total. Include at least 2 bumpers plus at least 2 dropTargets or standups.
- "id" must be unique and must NOT be "neon-nights", "atlantis-deep", "solar-flare" or any id already present in the template.
- Sensible scoring: bumpers 100-250, targets 300-700, spinners 100-300, lanes 200-400, saucers 1500-3500, jackpots 15000-40000.
- Layouts can be symmetric or deliberately asymmetric, but must be playable: every saucer eject and loop should return the ball toward the flippers.

TEMPLATE (the current table, as a starting point; redesign it into something new):
\`\`\`json
${currentJson}
\`\`\`

Return only the JSON object.`;
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall back to the selection-based copy below.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const SELECT_CLASS = 'lab-textarea';

export default function TableLab({ open, tables, currentId, onClose, onPlay, onSave, onDelete, onToast }: TableLabProps) {
  const [text, setText] = useState('');
  const [loadedId, setLoadedId] = useState(currentId);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const tablesRef = useRef(tables);
  tablesRef.current = tables;
  const currentIdRef = useRef(currentId);
  currentIdRef.current = currentId;

  useEffect(() => {
    if (!open) return;
    const list = tablesRef.current;
    const t = list.find((x) => x.id === currentIdRef.current) ?? list[0];
    if (t) {
      setText(tableToJson(t));
      setLoadedId(t.id);
    }
    setError(null);
    setNote(null);
    setConfirmDelete(false);
  }, [open]);

  const loadedTable = tables.find((t) => t.id === loadedId) ?? null;
  const loadedIsBuiltIn = BUILT_IN_TABLES.some((b) => b.id === loadedId);

  const loadTable = (id: string) => {
    const t = tables.find((x) => x.id === id);
    if (!t) return;
    setText(tableToJson(t));
    setLoadedId(t.id);
    setError(null);
    setNote(null);
    setConfirmDelete(false);
  };

  const validate = useCallback((opts: { customId?: boolean; quiet?: boolean } = {}): TableConfig | null => {
    const requireCustomId = opts.customId !== false;
    const quiet = opts.quiet === true;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (e) {
      setError(`Invalid JSON: ${e instanceof Error ? e.message : 'parse error'}`);
      setNote(null);
      return null;
    }
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      setError('Table JSON must be an object with "name", "theme" and "elements".');
      setNote(null);
      return null;
    }
    const rec = raw as Record<string, unknown>;
    if (typeof rec.id !== 'string' || !rec.id.trim()) {
      setError('Add a unique "id" in kebab-case, for example "crystal-cavern".');
      setNote(null);
      return null;
    }
    if (typeof rec.name !== 'string' || !rec.name.trim()) {
      setError('Add a "name" for the table.');
      setNote(null);
      return null;
    }
    let table: TableConfig;
    try {
      table = normalizeTable(raw, 'custom');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That table could not be loaded.');
      setNote(null);
      return null;
    }
    if (requireCustomId && BUILT_IN_TABLES.some((b) => b.id === table.id)) {
      setError(
        `"${table.id}" is a built-in table id. Change "id" to something new (for example "${table.id}-remix") so the original stays untouched.`
      );
      setNote(null);
      return null;
    }
    setError(null);
    if (quiet) return table;
    const rawCount = Array.isArray(rec.elements) ? rec.elements.length : 0;
    const dropped = Math.max(0, rawCount - table.elements.length);
    if (dropped > 0) {
      setNote(
        `Valid table with ${table.elements.length} element${table.elements.length === 1 ? '' : 's'}. ${dropped} element${
          dropped === 1 ? ' was' : 's were'
        } ignored (unknown type or missing fields).`
      );
    } else {
      setNote(null);
    }
    return table;
  }, [text]);

  const apply = useCallback(() => {
    const table = validate();
    if (!table) return;
    onPlay(table);
  }, [validate, onPlay]);

  const save = () => {
    const table = validate();
    if (!table) return;
    onSave(table);
    setLoadedId(table.id);
    setConfirmDelete(false);
    setNote(`Saved "${table.name}" to My Tables. It is now in the top bar.`);
  };

  const format = () => {
    try {
      const parsed: unknown = JSON.parse(text);
      setText(JSON.stringify(parsed, null, 2));
      setError(null);
      setNote('JSON formatted.');
    } catch (e) {
      setError(`Invalid JSON: ${e instanceof Error ? e.message : 'parse error'}`);
      setNote(null);
    }
  };

  const reset = () => {
    const t =
      tables.find((x) => x.id === loadedId) ?? tables.find((x) => x.id === currentId) ?? tables[0];
    if (!t) return;
    setText(tableToJson(t));
    setLoadedId(t.id);
    setError(null);
    setNote('Editor reset to the saved version.');
    setConfirmDelete(false);
  };

  const copyPrompt = async () => {
    let base = text;
    try {
      JSON.parse(text);
    } catch {
      const t = tables.find((x) => x.id === loadedId) ?? tables[0];
      if (t) base = tableToJson(t);
    }
    const ok = await copyText(buildAIPrompt(base));
    if (ok) {
      setError(null);
      setNote('AI prompt copied. Paste it into your favorite AI, then paste its JSON reply back here and press Apply & Play.');
      onToast('AI prompt copied to clipboard');
    } else {
      setNote(null);
      setError('Clipboard is not available in this browser. Copy the JSON manually, or download it and edit with your own AI.');
    }
  };

  const download = () => {
    const table = validate({ customId: false, quiet: true });
    if (!table) return;
    try {
      const blob = new Blob([tableToJson(table) + '\n'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${table.id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNote(`Downloaded ${table.id}.json.`);
    } catch {
      setError('Could not download the file in this browser.');
    }
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      setText(content);
      setError(null);
      setNote(`Loaded ${file.name}. Press Apply & Play or Save to add it.`);
      setConfirmDelete(false);
    } catch {
      setError('Could not read that file.');
    }
  };

  const remove = () => {
    if (loadedIsBuiltIn) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setNote('Press "Delete custom" again to remove this table from My Tables.');
      return;
    }
    const name = loadedTable?.name ?? loadedId;
    onDelete(loadedId);
    setConfirmDelete(false);
    const fallback = tables.find((t) => t.id !== loadedId && BUILT_IN_TABLES.some((b) => b.id === t.id)) ?? BUILT_IN_TABLES[0];
    if (fallback) {
      setText(tableToJson(fallback));
      setLoadedId(fallback.id);
    }
    setError(null);
    setNote(`Deleted "${name}" from My Tables.`);
  };

  const actionsRef = useRef({ apply, onClose });
  actionsRef.current = { apply, onClose };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        actionsRef.current.onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        actionsRef.current.apply();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const onTextareaKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next = `${text.slice(0, start)}  ${text.slice(end)}`;
      setText(next);
      window.requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div
      className="lab-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Table Lab"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lab-panel">
        <div className="lab-header">
          <div>
            <div className="lab-title">Table Lab</div>
            <div className="lab-tip">Design with AI or by hand &mdash; validate, save and play instantly.</div>
          </div>
          <div style={{ flex: '1 1 auto' }} />
          <button className="btn btn-ghost btn-sm" onClick={onClose} title="Close (Esc)">
            Close <span className="keycap">Esc</span>
          </button>
        </div>

        <div className="lab-body">
          <div className="lab-left">
            <div className="lab-tip">
              <b>Fastest way to build a table:</b> press <b>Copy AI prompt</b>, paste it into any AI chat, then paste the JSON it
              returns into the editor and press <b>Apply &amp; Play</b>. You can also edit the JSON directly.
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="btn btn-primary btn-sm" onClick={() => void copyPrompt()}>
                Copy AI prompt
              </button>
              <button className="btn btn-ghost btn-sm" onClick={format}>
                Format
              </button>
              <button className="btn btn-ghost btn-sm" onClick={reset}>
                Reset
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                Import file
              </button>
              <button className="btn btn-ghost btn-sm" onClick={download}>
                Download
              </button>
              <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => void onImport(e)} />
            </div>

            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>
                Load from library
              </div>
              <select
                className={SELECT_CLASS}
                style={{ height: 38, padding: '0 10px', appearance: 'auto' }}
                value={loadedTable ? loadedId : ''}
                onChange={(e) => loadTable(e.target.value)}
                aria-label="Load table JSON from library"
              >
                {!loadedTable ? <option value="">Edited JSON ({loadedId})</option> : null}
                <optgroup label="Built-in tables">
                  {tables
                    .filter((t) => BUILT_IN_TABLES.some((b) => b.id === t.id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
                {tables.some((t) => !BUILT_IN_TABLES.some((b) => b.id === t.id)) ? (
                  <optgroup label="My tables">
                    {tables
                      .filter((t) => !BUILT_IN_TABLES.some((b) => b.id === t.id))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </optgroup>
                ) : null}
              </select>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button className="btn btn-primary btn-sm" onClick={apply} title="Validate, save to My Tables and play (Ctrl/Cmd + Enter)">
                Apply &amp; Play
              </button>
              <button className="btn btn-live btn-sm" onClick={save} title="Save to My Tables without leaving the lab">
                Save to My Tables
              </button>
              <button className="btn btn-danger btn-sm" onClick={remove} disabled={loadedIsBuiltIn} title={loadedIsBuiltIn ? 'Built-in tables cannot be deleted' : 'Delete this custom table'}>
                {confirmDelete ? 'Delete custom \u2014 confirm?' : 'Delete custom'}
              </button>
            </div>

            {error ? (
              <div className="lab-error" role="alert">
                {error}
              </div>
            ) : null}
            {note ? (
              <div className="lab-success" role="status">
                {note}
              </div>
            ) : null}

            <div>
              <div className="section-label" style={{ marginBottom: 6 }}>
                Element cheat sheet
              </div>
              <table className="schema-table">
                <tbody>
                  <tr>
                    <td>lane</td>
                    <td>x, y, r, label, color, points &mdash; 3 lit lanes pay a bonus</td>
                  </tr>
                  <tr>
                    <td>bumper</td>
                    <td>x, y, r, label, color, points, kick</td>
                  </tr>
                  <tr>
                    <td>dropTarget</td>
                    <td>x, y, angle, length, bank, label, color, points</td>
                  </tr>
                  <tr>
                    <td>standup</td>
                    <td>x, y, angle, length, thickness, label, color, points</td>
                  </tr>
                  <tr>
                    <td>spinner</td>
                    <td>x, y, angle, width, label, color, points</td>
                  </tr>
                  <tr>
                    <td>saucer</td>
                    <td>x, y, r, hold, points, ejectAngle, ejectSpeed, jackpotEvery, jackpot</td>
                  </tr>
                  <tr>
                    <td>post</td>
                    <td>x, y, r, color, bounce</td>
                  </tr>
                  <tr>
                    <td>slingshot</td>
                    <td>face [[x,y],[x,y]], back [x,y], kick, points, color</td>
                  </tr>
                  <tr>
                    <td>wall</td>
                    <td>points [[x,y],...], style neon|rubber|metal, thickness, bounce</td>
                  </tr>
                  <tr>
                    <td>colors</td>
                    <td>primary, secondary, accent, danger, white, wall</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="lab-right">
            <div className="section-head" style={{ marginBottom: 0 }}>
              <span className="title">Table JSON</span>
              <span className="meta">
                {text.length.toLocaleString('en-US')} chars &middot; Ctrl/Cmd + Enter to apply
              </span>
            </div>
            <div className="lab-code-wrap">
              <textarea
                className="lab-textarea lab-code"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onTextareaKey}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                wrap="off"
                autoFocus
                aria-label="Table JSON editor"
              />
            </div>
            <div className="lab-tip">
              Table space is <b>600 &times; 1000</b>. Keep gameplay elements inside <b>x 60&ndash;480</b> and <b>y 110&ndash;700</b>, away
              from the shooter lane (x 522&ndash;576) and the flippers at the bottom. Invalid elements are normalised or skipped, and
              your table must keep at least one bumper, drop target or standup. Custom tables are stored in your browser.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
