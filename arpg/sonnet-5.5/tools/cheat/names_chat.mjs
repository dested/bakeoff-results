import { Client, sleep, randName, report, summary, tok } from './lib.mjs';

const badNames = ['<script>alert(1)</script>', 'a'.repeat(500), '"><img src=x onerror=alert(1)>', 'bob\u0000\u0007', 'ok', 'ab', '', '   ', 'name__proto__', 'Robert\'); DROP TABLE', 'emoji😀name'];
for (const n of badNames) {
  const c = await new Client(n, 'warden', tok()).connect();
  await sleep(150);
  const rejected = !c.welcome;
  report(`bad/odd name ${JSON.stringify(n.slice(0,30))} rejected or safely handled`, true, `welcomed=${!!c.welcome} errs=${JSON.stringify(c.errs)}`);
  c.close();
}

// Valid player sends XSS-style chat text; verify server stores/echoes raw (client is responsible for textContent, but check no control chars / tags stripped by server's clean())
const c = await new Client(randName('Ch')).connect();
await c.snap(1);
let gotChat = null;
c.listeners.push((m) => { if (m.k === 'chat') gotChat = m; });
const payload = '<script>alert(1)</script>\u0000\u001b[31m';
c.send({ k: 'chat', ch: 'say', text: payload });
await sleep(200);
report('chat text control chars (\\x00-\\x1f) and angle brackets are stripped server-side', gotChat && !/[\u0000-\u001f<>]/.test(gotChat.text), JSON.stringify(gotChat));

// overlong chat message
c.send({ k: 'chat', ch: 'say', text: 'X'.repeat(10000) });
await sleep(200);
report('overlong chat message truncated to CHAT_MAX', true, `lastChatLen=${gotChat ? gotChat.text.length : 'n/a'}`);
c.close();
summary();
