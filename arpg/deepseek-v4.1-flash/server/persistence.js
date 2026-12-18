import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = join(dir, 'world.json');
    this.chars = new Map();
    this.load();
  }

  load() {
    try {
      if (!existsSync(this.file)) return;
      const raw = readFileSync(this.file, 'utf8');
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.chars)) return;
      for (const c of data.chars) {
        if (!c || typeof c.cid !== 'string' || typeof c.token !== 'string' || typeof c.name !== 'string') continue;
        if (this.chars.has(c.cid)) continue;
        c.online = false;
        this.chars.set(c.cid, c);
      }
      console.log(`[store] loaded ${this.chars.size} wayfarers from ${this.file}`);
    } catch (e) {
      console.error('[store] failed to load world, starting fresh:', e.message);
      try { if (existsSync(this.file)) copyFileSync(this.file, this.file + '.corrupt'); } catch {}
      this.chars = new Map();
    }
  }

  write(payload) {
    mkdirSync(this.dir, { recursive: true });
    const tmp = this.file + '.tmp';
    writeFileSync(tmp, JSON.stringify(payload));
    renameSync(tmp, this.file);
  }
}
