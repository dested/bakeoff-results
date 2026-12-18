import { Client, sleep, report, summary } from './lib.mjs';
import fs from 'node:fs';
const { names, tokens } = JSON.parse(fs.readFileSync('/tmp/t/cheat/persist_names.json', 'utf8'));
for (let i = 0; i < names.length; i++) {
  const c = await new Client(names[i], 'warden', tokens[i]).connect();
  await sleep(200);
  report(`character ${names[i]} reloads cleanly after kill -9`, !!c.welcome && c.welcome.ch.name === names[i], `welcomed=${!!c.welcome} name=${c.welcome?.ch?.name}`);
  c.close();
  await sleep(50);
}
summary();
