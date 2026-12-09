// A Host switch: `{ on }` in an owner-only JSON file, written atomically.
// Shared by index.js (Mobile connect, Content search, ...) and the PDOS routes.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** A missing or unreadable file, or any value other than the opposite of `fallback`, reads as `fallback`. */
export function switchStore(file, fallback = false) {
  return {
    read: async () => {
      try {
        const on = JSON.parse(await readFile(file, 'utf8'))?.on;
        return fallback ? on !== false : on === true;
      } catch {
        return fallback;
      }
    },
    write: async (on) => {
      await mkdir(dirname(file), { recursive: true, mode: 0o700 });
      const tmp = `${file}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify({ on }), { mode: 0o600 });
      await rename(tmp, file);
    },
  };
}
