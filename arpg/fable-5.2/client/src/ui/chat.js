// Chat box (bottom left) with slash commands.
import { ui, h, sound, classColor, findPlayerByName } from './core.js';
import { CLASSES } from '../../../shared/defs.js';

let G, root, log, input, tab, channel = 'say', lastWhisper = '';
let maxLines = 120;

export function initChat(g) {
  G = g;
  root = h('div', 'lh-chat');
  log = h('div', 'lh-chatlog');
  const row = h('div', 'lh-chatrow');
  tab = h('div', 'lh-chtab say', 'Say');
  tab.addEventListener('click', () => setChannel(channel === 'say' ? 'party' : 'say'));
  input = h('input', 'lh-in lh-chatin');
  input.type = 'text'; input.maxLength = 160; input.placeholder = 'Press Enter to talk  ·  /p party  ·  /w name';
  input.spellcheck = false; input.autocomplete = 'off';
  row.append(tab, input);
  root.append(log, row);
  ui.root.append(root);
  root.style.display = 'none';
  if (G.film) { root.classList.add('film'); maxLines = 4; }   // the film shows a short feed, not a console

  input.addEventListener('focus', () => root.classList.add('active'));
  input.addEventListener('blur', () => { root.classList.remove('active'); log.scrollTop = log.scrollHeight; });
  input.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') { const t = input.value.trim(); input.value = ''; if (t) submit(t); input.blur(); }
    else if (ev.key === 'Escape') { input.value = ''; input.blur(); }
    else if (ev.key === 'Tab') { ev.preventDefault(); setChannel(channel === 'say' ? 'party' : 'say'); }
  });
  input.addEventListener('keyup', (ev) => ev.stopPropagation());
  input.addEventListener('keypress', (ev) => ev.stopPropagation());

  G.on('chat', (m) => addChat(m));
  G.on('sys', (text, kind) => addLine('sys ' + (kind || 'info'), null, null, text));
  G.on('join', () => { root.style.display = ''; });
  for (const m of G.chatLog || []) addChat(m);
  if (G.joined) root.style.display = '';
}

function setChannel(ch) { channel = ch; tab.className = 'lh-chtab ' + ch; tab.textContent = ch === 'party' ? 'Party' : 'Say'; }

export function focusChat(prefix) {
  if (root.style.display === 'none') return;
  if (prefix != null) input.value = prefix;
  input.focus();
  const n = input.value.length; try { input.setSelectionRange(n, n); } catch (e) { /* ignore */ }
}
export function chatFocused() { return document.activeElement === input; }

function addLine(cls, who, whoCls, text, prefix) {
  const atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 30;
  const d = h('div', 'lh-cl ' + cls);
  if (prefix) d.append(prefix);
  if (who) {
    const w = h('span', 'who', who);
    if (whoCls && CLASSES[whoCls]) w.style.color = classColor(whoCls);
    w.addEventListener('click', () => focusChat('/w ' + who + ' '));
    d.append(w, ': ');
  }
  d.append(document.createTextNode(String(text)));
  log.append(d);
  while (log.children.length > maxLines) log.firstChild.remove();
  if (atBottom || !root.classList.contains('active')) log.scrollTop = log.scrollHeight;
}
export function localLine(text, kind = 'info') { addLine('sys ' + kind, null, null, text); }

function addChat(m) {
  if (!m) return;
  const ch = m.ch === 'party' ? 'party' : m.ch === 'w' ? 'w' : 'say';
  const prefix = ch === 'party' ? '[Party] ' : ch === 'w' ? (m.fromId === G.myId ? '[To ' + (m.to || '') + '] ' : '[Whisper] ') : '';
  addLine(ch, m.from, m.cls, m.text, prefix);
  if (ch === 'w' && m.fromId !== G.myId) { lastWhisper = m.from; sound('whisper'); }
}

function idOf(name) { const e = findPlayerByName(name); return e ? e.id : 0; }

function submit(t) {
  if (t[0] !== '/') { G.act.chat && G.act.chat(channel, t); return; }
  const sp = t.indexOf(' '); const cmd = (sp < 0 ? t : t.slice(0, sp)).toLowerCase(); const rest = sp < 0 ? '' : t.slice(sp + 1).trim();
  const need = (name) => { const id = idOf(name); if (!id) { localLine(name ? `No one called "${name}" is nearby.` : 'Whom?', 'warn'); sound('error'); } return id; };
  switch (cmd) {
    case '/p': case '/party': if (rest) G.act.chat('party', rest); else setChannel('party'); break;
    case '/s': case '/say': if (rest) G.act.chat('say', rest); else setChannel('say'); break;
    case '/w': case '/whisper': case '/tell': {
      const s2 = rest.indexOf(' '); if (s2 < 0) { localLine('Usage: /w name message', 'warn'); break; }
      G.act.chat('w', rest.slice(s2 + 1), rest.slice(0, s2)); break;
    }
    case '/r': if (lastWhisper && rest) G.act.chat('w', rest, lastWhisper); break;
    case '/invite': case '/inv': { const id = need(rest); if (id) G.act.party('invite', id); break; }
    case '/kick': { const id = need(rest); if (id) G.act.party('kick', id); break; }
    case '/leave': G.act.party('leave'); break;
    case '/trade': { const id = need(rest); if (id) G.act.trade('req', id); break; }
    case '/who': {
      const names = []; for (const e of G.entities.values()) if (e.k === 'p') names.push(`${e.n} (${e.l} ${CLASSES[e.c] ? CLASSES[e.c].name : ''})`);
      localLine(names.length ? 'Nearby: ' + names.join(', ') : 'No one is nearby.'); break;
    }
    case '/recall': G.act.recall && G.act.recall(); break;
    case '/help': case '/?': localLine('Commands: /p text · /w name text · /r text · /invite name · /kick name · /leave · /trade name · /who'); break;
    default: localLine('Unknown command. Try /help', 'warn');
  }
}
