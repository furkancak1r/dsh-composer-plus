// Review lock, part 3: the results of the reviews on disk, so that a restart of dsh keeps them. A folder has one file for each
// chat, with one result for each repository. So two dsh processes never write the results of another chat, and a file that the
// store cannot read takes no other chat with it. A version and a digest cover the chat id and its results: a damaged, missing
// or changed file has no result, and without a result the lock refuses the merge. A file has no text of a message, only the
// names of open files.
// shortcut: the digest has no key. It finds damage and a plain edit, not a program that also writes a new digest or puts an
// older file back. The guard for the security settings files (index.js) stops the tools of the agents.
import { createHash } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const VERSION = 1;
const CHATS_MAX = 100;
const SIZE_MAX = 8e6; // bytes of all chats. The newest chat stays, also when it alone is larger.
const FIELDS = ['pass', 'status', 'verdict', 'reason', 'unread', 'blockedBy', 'repo', 'cwd'];
const hash = (text) => createHash('sha256').update(text).digest('hex');
const nameOf = (id) => `${hash(id).slice(0, 32)}.json`;
const digestOf = (id, results) => hash(JSON.stringify([VERSION, id, results]));
const isText = (v) => typeof v === 'string';
const isTexts = (v) => Array.isArray(v) && v.every(isText);
const why = (error) => String(error?.message ?? error).slice(0, 200);

const pack = ({ state, ...result }) => ({ ...Object.fromEntries(FIELDS.filter((name) => result[name] !== undefined).map((name) => [name, result[name]])),
  ...(state === undefined ? {} : { state: { repo: state.repo, tips: state.tips, trees: [...state.trees], open: [...state.open] } }) });
/** The result of a saved record. It throws on a record that the lock did not write. */
function unpack(record) {
  const { pass, status, repo, state } = record;
  if (typeof pass !== 'boolean' || pass !== (status === 'pass') || !isText(status) || !isText(repo)) throw new Error('a result is not valid');
  if (state === undefined) return record;
  if (pass || !isText(state.repo) || ![state.tips, state.trees, state.open].every(isTexts)) throw new Error('a repository state is not valid');
  return { ...record, state: { ...state, trees: new Set(state.trees), open: new Set(state.open) } };
}

/** The store in the folder `dir`. `load()`: chat id → its results. `put(id, results)`: the results of one chat, and no result
 * takes the chat out. Call `put` one at a time. `warn(text)`: what went wrong, because neither one throws. */
export function reviewResults(dir, warn = () => {}) {
  /** The files of the folder, newest first, in two lists: those that stay and those over the limit. */
  const files = async () => {
    const all = (await Promise.all((await readdir(dir)).map(async (name) => {
      const path = join(dir, name); const s = await lstat(path).catch(() => undefined);
      return s?.isFile() ? [{ path, time: s.mtimeMs, size: s.size }] : [];
    }))).flat().sort((a, b) => b.time - a.time);
    let size = 0;
    const end = all.findIndex((file, i) => { size += file.size; return i >= CHATS_MAX || (i > 0 && size > SIZE_MAX); });
    return end < 0 ? [all, []] : [all.slice(0, end), all.slice(end)];
  };
  const load = async () => {
    const chats = new Map(); let kept = [];
    try { [kept] = await files(); } catch (error) { if (error?.code !== 'ENOENT') warn(`the saved results in ${dir} do not count: ${why(error)}`); }
    for (const { path } of kept) {
      if (!path.endsWith('.json')) continue; // a file that a stop of dsh left in the middle of a write
      try {
        const { version, digest, id, results } = JSON.parse(await readFile(path, 'utf8'));
        if (version !== VERSION || digest !== digestOf(id, results) || basename(path) !== nameOf(id)) throw new Error('the version, the digest or the name is not correct');
        chats.set(id, results.map(unpack));
      } catch (error) { if (error?.code !== 'ENOENT') warn(`the saved results of ${path} do not count: ${why(error)}`); }
    }
    return chats;
  };
  const put = async (id, results) => {
    const path = join(dir, nameOf(id)); const tmp = `${path}.${process.pid}.tmp`;
    // The file can have an older pass of this chat: no file is the safe answer.
    const drop = () => rm(path, { force: true }).catch(() => writeFile(path, '')).catch((error) => warn(`could not remove ${path}: ${why(error)}`));
    if (results.length === 0) return drop();
    try {
      const records = results.map(pack);
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(tmp, JSON.stringify({ version: VERSION, digest: digestOf(id, records), id, results: records }), { mode: 0o600 });
      await rename(tmp, path);
    } catch (error) {
      warn(`could not save the review results, so a restart of dsh loses them: ${why(error)}`);
      await drop(); await rm(tmp, { force: true }).catch(() => {});
      return;
    }
    const [, old] = await files().catch(() => [[], []]); // whole chats only: a chat with a part of its results could be free
    for (const file of old) if (file.path !== path) await rm(file.path, { force: true }).catch(() => {});
  };
  return { load, put };
}
