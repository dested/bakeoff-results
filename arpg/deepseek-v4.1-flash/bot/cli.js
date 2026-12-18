import { Bot } from './brain.js';
import { randomBytes } from 'node:crypto';

function parseArgs(argv) {
  const args = { port: 3000, count: 4, seconds: 30, host: '127.0.0.1', verbose: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port' && argv[i + 1]) args.port = Number(argv[++i]);
    else if (a.startsWith('--port=')) args.port = Number(a.slice(7));
    else if (a === '--count' && argv[i + 1]) args.count = Number(argv[++i]);
    else if (a.startsWith('--count=')) args.count = Number(a.slice(8));
    else if (a === '--seconds' && argv[i + 1]) args.seconds = Number(argv[++i]);
    else if (a.startsWith('--seconds=')) args.seconds = Number(a.slice(10));
    else if (a === '--host' && argv[i + 1]) args.host = argv[++i];
    else if (a === '--verbose' || a === '-v') args.verbose = true;
  }
  args.port = Number.isFinite(args.port) && args.port > 0 ? Math.floor(args.port) : 3000;
  args.count = Number.isFinite(args.count) && args.count > 0 ? Math.min(200, Math.floor(args.count)) : 4;
  args.seconds = Number.isFinite(args.seconds) && args.seconds > 0 ? Math.min(3600, args.seconds) : 30;
  return args;
}

const args = parseArgs(process.argv.slice(2));
const startTime = Date.now();
const deadline = startTime + args.seconds * 1000;
const NAMES = ['Bram', 'Sela', 'Orin', 'Mira', 'Tobin', 'Yara', 'Fenn', 'Isolde', 'Corvin', 'Lys', 'Dax', 'Nell', 'Rook', 'Wynn', 'Pip', 'Sable', 'Tarn', 'Ondra', 'Kell', 'Vesper'];
const CLASSES = ['warden', 'embercaller', 'nightblade'];
const bots = [];
const runTag = randomBytes(2).toString('hex');

for (let i = 0; i < args.count; i++) {
  const base = NAMES[i % NAMES.length];
  const name = `${base} ${runTag}${i.toString(36)}`.slice(0, 14);
  const cls = CLASSES[i % CLASSES.length];
  const bot = new Bot({ index: i, name, cls, port: args.port, host: args.host, deadline, startTime, seconds: args.seconds });
  bots.push(bot);
  bot.start();
  // stagger connection waves slightly so we don't open 40 sockets in the same millisecond
  if (i > 0 && i % 10 === 0) {
    const until = Date.now() + 15;
    while (Date.now() < until) {}
  }
}

function finishRun() {
  let joined = 0, kills = 0, loot = 0, deaths = 0, errors = 0;
  for (const b of bots) {
    b.finish();
    if (b.joined) joined++;
    kills += b.kills;
    loot += b.loot;
    deaths += b.deaths;
    errors += b.errors;
  }
  if (args.verbose) {
    console.error(`joined=${joined}/${args.count} kills=${kills} loot=${loot} deaths=${deaths} errors=${errors}`);
  }
  process.stdout.write(JSON.stringify({ joined, kills, loot, deaths, errors }) + '\n');
  setTimeout(() => process.exit(0), 60);
}

setTimeout(finishRun, args.seconds * 1000);

process.on('SIGINT', () => { finishRun(); });
process.on('SIGTERM', () => { finishRun(); });
