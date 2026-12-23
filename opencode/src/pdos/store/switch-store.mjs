// A Host switch: `{ on }` in an owner-only JSON file, written atomically.
// Shared by index.js (Mobile connect, Content search, ...) and the PDOS routes.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** No file reads as `fallback`. A file that cannot be read, or that has no boolean `on`, reads as `broken`: a switch that
 * is on by default and starts work by itself gives `false` there, because the lost choice can be an "off". */
export function switchStore(file, fallback = false, broken = fallback) {
  return {
    read: async () => {
      try {
        const on = JSON.parse(await readFile(file, 'utf8'))?.on;
        return typeof on === 'boolean' ? on : broken;
      } catch (error) {
        return error.code === 'ENOENT' ? fallback : broken;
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
