import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Database } from 'bun:sqlite';
import { importSeedIntoDb } from './import-seed';

interface FilmSandbox {
  id: string;
  db: Database;
  lastUsedMs: number;
}

export class DbManager {
  public readonly mainDb: Database;
  private readonly templateBytes: Uint8Array;
  private readonly sandboxes = new Map<string, FilmSandbox>();
  private readonly maxSandboxes = 24;
  private readonly ttlMs = 15 * 60 * 1000;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    const templatePath = path.join(dataDir, 'seed_template.db');
    const mainPath = path.join(dataDir, 'harbor_pine.db');

    if (!fs.existsSync(templatePath)) {
      importSeedIntoDb(templatePath);
    }
    if (!fs.existsSync(mainPath)) {
      fs.copyFileSync(templatePath, mainPath);
    }

    // Load pristine clean morning DB bytes into memory once for instant film sandboxes
    this.templateBytes = new Uint8Array(fs.readFileSync(templatePath));
    this.mainDb = new Database(mainPath);
    this.mainDb.run('PRAGMA foreign_keys = ON;');
    this.mainDb.run('PRAGMA journal_mode = WAL;');
    this.mainDb.run('PRAGMA busy_timeout = 5000;');
  }

  public createFilmSandbox(): { id: string; db: Database } {
    this.cleanupExpiredSandboxes();
    // Enforce cap by evicting least-recently-used sandbox
    if (this.sandboxes.size >= this.maxSandboxes) {
      let oldestId: string | null = null;
      let oldestMs = Infinity;
      for (const [id, sb] of this.sandboxes.entries()) {
        if (sb.lastUsedMs < oldestMs) {
          oldestMs = sb.lastUsedMs;
          oldestId = id;
        }
      }
      if (oldestId) this.destroyFilmSandbox(oldestId);
    }

    const id = crypto.randomBytes(16).toString('hex');
    const db = Database.deserialize(this.templateBytes);
    db.run('PRAGMA foreign_keys = ON;');
    this.sandboxes.set(id, { id, db, lastUsedMs: Date.now() });
    return { id, db };
  }

  public getFilmSandbox(id: string | null | undefined): Database | null {
    if (!id) return null;
    const sb = this.sandboxes.get(id);
    if (!sb) return null;
    sb.lastUsedMs = Date.now();
    return sb.db;
  }

  public destroyFilmSandbox(id: string): void {
    const sb = this.sandboxes.get(id);
    if (sb) {
      try {
        sb.db.close();
      } catch {
        // ignore
      }
      this.sandboxes.delete(id);
    }
  }

  private cleanupExpiredSandboxes(): void {
    const cutoff = Date.now() - this.ttlMs;
    for (const [id, sb] of this.sandboxes.entries()) {
      if (sb.lastUsedMs < cutoff) {
        this.destroyFilmSandbox(id);
      }
    }
  }

  public close(): void {
    for (const id of [...this.sandboxes.keys()]) {
      this.destroyFilmSandbox(id);
    }
    this.mainDb.close();
  }
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}
