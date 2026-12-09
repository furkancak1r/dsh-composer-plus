// Where the PDOS data lives and how a backup is taken.
// Backups stay outside the live store (a copy of the store into itself would grow forever).
import fs from 'node:fs';
import path from 'node:path';

/** The store folder under a dsh home, with an optional override for tests. */
export function pdosDir(dshHome, env = process.env) {
  return env.DSH_PDOS_DIR ? path.resolve(env.DSH_PDOS_DIR) : path.join(dshHome, 'storages', 'dsh-composer-plus', 'pdos');
}

/** Copy the store to `<plugin storage>/pdos-backups/<time>/pdos` and return the path. */
export function backupStore(dir, { now = Date.now } = {}) {
  if (!fs.existsSync(dir)) return null;
  const target = path.join(path.dirname(dir), 'pdos-backups', new Date(now()).toISOString().replace(/[:.]/g, '-'), 'pdos');
  fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
  fs.cpSync(dir, target, { recursive: true, preserveTimestamps: true });
  return target;
}
