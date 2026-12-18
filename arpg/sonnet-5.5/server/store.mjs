// Persistence: one JSON file per character (atomic writes) + a small world file for the Hall of Heroes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.cdir = path.join(dir, 'chars');
    fs.mkdirSync(this.cdir, { recursive: true });
    this.dirty = new Map();   // key -> char object (live reference)
    this.known = new Set();   // keys of all existing characters
    for (const f of fs.readdirSync(this.cdir)) if (f.endsWith('.json')) this.known.add(f.slice(0, -5));
    this.worldFile = path.join(dir, 'world.json');
    this.world = { hall: [], boss: { kills: 0 }, version: 1 };
    try { this.world = { ...this.world, ...JSON.parse(fs.readFileSync(this.worldFile, 'utf8')) }; } catch {}
    this.worldDirty = false;
    this.timer = setInterval(() => this.flush(false), 400);
    this.timer.unref?.();
  }
  static key(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32); }
  static hashToken(token) { return crypto.createHash('sha256').update('candlewick:' + token).digest('hex'); }
  exists(key) { return this.known.has(key); }
  load(key) {
    try { return JSON.parse(fs.readFileSync(path.join(this.cdir, key + '.json'), 'utf8')); } catch { return null; }
  }
  mark(key, ch) { this.dirty.set(key, ch); }
  writeAtomic(file, data) {
    const tmp = file + '.tmp' + process.pid;
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, file);
  }
  saveNow(key, ch) {
    try { this.writeAtomic(path.join(this.cdir, key + '.json'), JSON.stringify(ch)); this.known.add(key); } catch (e) { console.error('save failed', key, e.message); }
    this.dirty.delete(key);
  }
  flush(all = false) {
    for (const [key, ch] of this.dirty) { this.saveNow(key, ch); }
    if (this.worldDirty) { try { this.writeAtomic(this.worldFile, JSON.stringify(this.world)); } catch {} this.worldDirty = false; }
  }
  updateTop(ch) {
    const top = (this.world.top ||= []);
    const i = top.findIndex((t) => t.n.toLowerCase() === ch.name.toLowerCase());
    const e = { n: ch.name, c: ch.cls, l: ch.level, bk: ch.bossKills || 0 };
    if (i >= 0) top[i] = e; else top.push(e);
    top.sort((a, b) => b.l - a.l || b.bk - a.bk); top.length = Math.min(top.length, 12); this.worldDirty = true;
  }
  addHall(entry) { this.world.hall.unshift(entry); this.world.hall.length = Math.min(this.world.hall.length, 30); this.worldDirty = true; }
}
