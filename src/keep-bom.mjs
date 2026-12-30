// Keeps the UTF-8 mark (BOM, the bytes EF BB BF) of a file that dsh's file tools change. dsh reads a file as text without
// the mark and writes that text back, so `write`, `edit`, `str_replace_editor` and `apply_patch` drop it, and Windows
// PowerShell 5 then reads a .ps1 with Turkish letters wrongly. dsh lets no plugin change the text of the write itself, so
// the Host looks at the first three bytes before the change and puts them back right after the tool ran.
// No switch: it repairs a loss, and it writes only a file that had the mark before the same call.
import { serviceGetter } from './host/services.mjs';
import { argsOf } from './host/tools.mjs';

const MARK = '\uFEFF';
const ASKS_WIDER = new Set(['write', 'edit', 'apply_patch']); // dsh asks the user about `sandbox_permissions` in these tools

export function installKeepBom(ctx) {
  const get = serviceGetter(ctx);
  const log = (text) => ctx.logger?.warn?.(`dsh-composer-plus: BOM: ${text}`);
  const calls = new WeakMap(); // the running call (dsh gives its `exec` to the file events too) → what it did

  const marked = async (fs, target, signal) => {
    const head = await fs.readByteRange(target, { offset: 0, length: 3 }, signal);
    return head.length === 3 && head[0] === 0xEF && head[1] === 0xBB && head[2] === 0xBF;
  };
  /** Before a change. `apply_patch` asks for all its files first and then again at each change: the first look counts, because
   *  the mark is gone at the second change of the same file. `prepend`: dsh's observation policy ends the waterfall. */
  const before = (kind) => async (target, exec, next) => {
    const call = exec === undefined ? undefined : calls.get(exec);
    if (call !== undefined) {
      const key = target.targetKey;
      // A missing file, a folder or an unreadable file has no mark to keep.
      if (!call.had.has(key)) call.had.set(key, await marked(call.fs, target, exec.signal).catch(() => false));
      call.from = kind === 'write' ? call.edit : undefined;
      call.edit = kind === 'edit' ? key : undefined;
      call.to = key;
    }
    return next();
  };
  for (const kind of ['write', 'edit', 'delete']) ctx.on(`fs/${kind}-intent`, before(kind), { prepend: true });

  // dsh tells each finished change here. A listener must be synchronous.
  ctx.on('fs/observed', (target, observation, exec) => {
    const call = exec === undefined ? undefined : calls.get(exec);
    if (call === undefined) return;
    const key = target.targetKey;
    if (observation?.kind === 'present') { call.done.set(key, { target, version: observation.version }); return; }
    call.done.delete(key);
    // A move asks for the edit of the old name, then for the write of the new name, and removes the old name last. The new
    // name takes the mark of the old one.
    // ponytail: a move whose old file cannot be removed is not seen as a move, so its new file stays without the mark.
    if (call.from === key) { call.had.set(call.to, call.had.get(key)); call.from = undefined; }
  });

  /** The permission of the call. An approved wider access holds here too: the write goes only to a file that this call has
   *  just written, at exactly the version that it wrote. */
  const policyOf = (exec) => {
    const session = exec.agent?.session;
    const standing = get('sandboxPolicy')?.resolve({ ...(session === undefined ? {} : { session }), ...(exec.parent === undefined ? {} : { parent: exec.parent.token }) });
    const mode = ASKS_WIDER.has(exec.name) ? argsOf(exec.arguments)?.sandbox_permissions : undefined;
    return standing === undefined || typeof mode !== 'string' ? standing : { ...standing, mode };
  };
  const restore = async (exec, { fs, had, done }) => {
    for (const [key, { target, version }] of done) {
      if (had.get(key) !== true) continue;
      try {
        if (await marked(fs, target)) continue;
        // No signal: a stop after the change must not leave the file without its mark. The version stops the write when
        // another program changed the file in between.
        const written = await fs.writeText(target, MARK + await fs.readText(target), { kind: 'replaceIfVersion', version }, undefined, policyOf(exec));
        ctx.emit('fs/observed', target, { kind: 'present', version: written.version }, exec); // else the next edit is "stale"
      } catch (error) { log(`${target.displayPath} stays without its mark: ${error?.message ?? error}`); }
    }
  };
  ctx.on('tools/execute', async (exec, next) => {
    const fs = exec.host === undefined ? get('fs') : undefined; // `host`: the files are on another computer
    if (['readByteRange', 'readText', 'writeText'].some((name) => typeof fs?.[name] !== 'function')) return next();
    const call = { fs, had: new Map(), done: new Map() };
    calls.set(exec, call);
    // Also after a failed call: a patch that stops in the middle keeps the changes before the stop.
    try { return await next(); } finally { calls.delete(exec); await restore(exec, call); }
  }, { prepend: true });
}
