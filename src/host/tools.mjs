// Shared Host tool helpers (modular split, Phase 1): file-tool path resolution and
// argument helpers used by the protected-files, secret-input and audit gates. No imports
// from index.js (the architecture test forbids cycles).
import { lstat, realpath } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';

export const json = (value, status = 200) => Response.json(value, { status, headers: { 'cache-control': 'no-store' } });
export const isText = (v, max = 512) => typeof v === 'string' && v.length > 0 && v.length <= max;
export const plainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const refused = (message, status = 409) => Object.assign(new Error(message), { status });
export const isRootChat = (session) => session?.header?.origin !== 'subagent' && (session?.header?.delegationDepth ?? 0) === 0;

/** `path` relative to `root` ('' for root itself, '/' separators), or undefined when it is outside. Both are real paths. */
export function relativeInside(root, path) {
  if (path === root) return '';
  const prefix = root.endsWith(sep) ? root : root + sep;
  return path.startsWith(prefix) ? path.slice(prefix.length).split(sep).join('/') : undefined;
}

export const argsOf = (raw) => { if (typeof raw !== 'string') return raw; try { return JSON.parse(raw); } catch { return undefined; } };
export const PROTECT_READS = { read: 'file_path', read_image: 'file_path', grep: 'path' }; // `glob` lists names only
export const PROTECT_WRITES = { write: 'file_path', edit: 'file_path' };

/** Unicode White_Space at the ends of `text`, as dsh-fs-patch trims (JavaScript's trim keeps U+0085 and removes U+FEFF).
 * A loop, not a regular expression: a long run of inner spaces cannot make it slow. */
const WHITE = /\p{White_Space}/u;
function patchTrim(text, start = true) {
  let a = 0; let b = text.length;
  while (start && a < b && WHITE.test(text[a])) a += 1;
  while (b > a && WHITE.test(text[b - 1])) b -= 1;
  return text.slice(a, b);
}
const PATCH_HEADS = ['*** Add File: ', '*** Delete File: ', '*** Update File: '];
/** The file paths of an `apply_patch` call (dsh 0.2.3-alpha.3 and later turn the tool on by default): each `*** Add File: `,
 * `*** Delete File: `, `*** Update File: ` path and each `*** Move to: ` path in an Update section, read as dsh-fs-patch
 * `parsePatch` reads them. Undefined when `input` is not text.
 * ponytail: header lines only, no full parse. dsh takes one Move to before the first hunk (also after `*** End of File`
 * lines); this takes every Move to line up to the next file header, and a line that dsh reads as patch content or refuses
 * as malformed can add a path that dsh never opens (a gate then refuses too much, never too little). */
export function patchPaths(input) {
  if (typeof input !== 'string') return undefined;
  const paths = [];
  let update = false;
  for (const raw of input.split(/\r?\n/)) {
    const line = patchTrim(raw);
    const head = PATCH_HEADS.find((h) => line.startsWith(h));
    const move = patchTrim(raw, false);
    if (head !== undefined) { paths.push(line.slice(head.length)); update = head === '*** Update File: '; }
    else if (update && move.startsWith('*** Move to: ')) paths.push(move.slice('*** Move to: '.length));
  }
  return paths.filter((p) => p !== '');
}

/** The real path that dsh's file tools use for `raw` (dsh-fs-local `resolveLocalTarget`; ripgrep gets the same path):
 * the realpath of `<cwd>/<raw>` with no `..` removed first (the system walks `..` after a symlinked folder), and for a
 * missing file the realpath of the nearest existing folder plus the missing names. Undefined when dsh cannot resolve
 * it either (`..` over a missing folder, a dangling link, no permission). */
export async function toolTarget(cwd, raw) {
  const path = process.platform === 'win32' ? resolve(cwd, raw) : isAbsolute(raw) ? raw : `${cwd}${sep}${raw}`;
  try { return await realpath(path); } catch (error) { if (error?.code !== 'ENOENT') return undefined; }
  const missing = [basename(path)];
  for (let p = dirname(path); ; p = dirname(p)) {
    try { const real = await realpath(p); return missing.includes('..') ? undefined : join(real, ...missing); } catch (error) {
      if (error?.code !== 'ENOENT' || dirname(p) === p) return undefined;
      missing.unshift(basename(p));
    }
  }
}

/** The [tool, arguments] pairs that the file checks read for one tool call: `apply_patch` gives one `write` pair for each
 * path of its patch (`[]` when the patch names no path); any other tool gives its own name and arguments, unchanged. */
export function toolFiles(name, args) {
  if (name === 'apply_patch') return (patchPaths(args?.input) ?? []).map((file_path) => ['write', { file_path }]);
  return [[name, args]];
}

export const textOutput = { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: String(value) }] };

export const ASSISTANT_NAME = 'Damon';
