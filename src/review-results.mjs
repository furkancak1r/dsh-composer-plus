// Review lock, part 3: the results of the reviews on disk, so that a restart of dsh keeps them. One file has the results of
// each chat, one for each repository. A version and a digest cover all of it: a damaged, missing or changed file has no
// result, and without a result the lock refuses the merge. It has no text of a message, only the names of open files.
// shortcut: the digest has no key. It finds damage and a plain edit, not a program that also writes a new digest or puts an
// older file back. The guard for the security settings files (index.js) stops the tools of the agents.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const VERSION = 1;
const CHATS_MAX = 100;
const SIZE_MAX = 8e6; // characters of all chats. The newest chat stays, also when it alone is larger.
const FIELDS = ['pass', 'status', 'verdict', 'reason', 'unread', 'blockedBy', 'repo', 'cwd'];
const digestOf = (chats) => createHash('sha256').update(JSON.stringify([VERSION, chats])).digest('hex');
const isText = (v) => typeof v === 'string';
const isTexts = (v) => Array.isArray(v) && v.every(isText);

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

/** The store in `file`. `load()`: chat id → its results, oldest chat first. `put(id, results)`: the results of one chat, and no
 * result takes the chat out. Call `put` one at a time. `warn(text)`: what went wrong, because neither one throws. */
export function reviewResults(file, warn = () => {}) {
  const load = async () => {
    try {
      const { version, digest, chats } = JSON.parse(await readFile(file, 'utf8'));
      if (version !== VERSION || digest !== digestOf(chats)) throw new Error('the version or the digest is not correct');
      return new Map(chats.map(([id, records]) => [id, records.map(unpack)]));
    } catch (error) {
      if (error?.code !== 'ENOENT') warn(`the saved results of ${file} do not count: ${String(error?.message ?? error).slice(0, 200)}`);
      return new Map();
    }
  };
  const put = async (id, results) => {
    // Read again before each write: another dsh process can have written the result of another chat.
    const all = await load(); const known = all.delete(id);
    if (results.length > 0) all.set(id, results); else if (!known) return;
    const chats = []; let size = 0;
    for (const [chat, list] of [...all].reverse()) {
      const entry = [chat, list.map(pack)]; size += JSON.stringify(entry).length;
      if (chats.length >= CHATS_MAX || (chats.length > 0 && size > SIZE_MAX)) break; // whole chats only: a chat with a part of its results could be free
      chats.unshift(entry);
    }
    const tmp = `${file}.${process.pid}.tmp`;
    try {
      await mkdir(dirname(file), { recursive: true, mode: 0o700 });
      await writeFile(tmp, JSON.stringify({ version: VERSION, digest: digestOf(chats), chats }), { mode: 0o600 });
      await rename(tmp, file);
    } catch (error) {
      warn(`could not save the review results, so a restart of dsh loses them: ${String(error?.message ?? error).slice(0, 200)}`);
      // The file can have an older pass of this chat: no file is the safe answer.
      await rm(file, { force: true }).catch(() => writeFile(file, '')).catch((e) => warn(`could not remove ${file}: ${String(e?.message ?? e).slice(0, 200)}`));
    }
  };
  return { load, put };
}
