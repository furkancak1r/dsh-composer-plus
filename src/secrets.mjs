// Secret input (after t3code's request_secret): the agent asks for a secret with the tool
// request_secret; the user types it in a private card and the agent gets only an owner-only
// file path. The value never enters a tool result, model request or chat log. Host switch
// (secrets.json, on by default); profile secretScope 'none' refuses the tool. No imports from index.js.
import { randomBytes, randomUUID } from 'node:crypto';
import { chmod, constants, lstat, mkdir, open, readdir, realpath, unlink } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { desktopRequest } from './desktop-request.mjs';
import { switchStore } from './pdos/store/switch-store.mjs';
import { serviceGetter } from './host/services.mjs';
import { ASSISTANT_NAME, PROTECT_READS, PROTECT_WRITES, argsOf, isRootChat, isText, json, plainObject, relativeInside, textOutput, toolFiles, toolTarget } from './host/tools.mjs';

/* Secret input (after t3code's `request_secret`): the agent asks for a secret with the tool `request_secret`; you type it in a
 * card in the chat (or on the phone); the value goes to an owner-only file and the agent gets only the file's path. The
 * value never goes into a tool result, the model request or the chat log: a `tools/post-execute` listener also puts
 * `[secret]` in place of its exact text in every later tool result of the chat (a `cat` of the file). The agent's own file
 * tools cannot open the secrets folder. Files go when the asking chat's turn ends and at Host start. On by default (the
 * owner's choice): it opens no port and starts no model call; the Host keeps the switch. */
export const SECRETS_PATH = '/api/composer-plus.secrets';
export const SECRET_ANSWER_PATH = '/api/composer-plus.secret-answer';
export const SECRET_TOOL = 'request_secret';
export const SECRET_MAX = 8192; // characters of one value
const SECRET_LABEL_MAX = 80;
const SECRET_PURPOSE_MAX = 300;
const SECRET_FILE_RE = /^[0-9a-f]{32}$/;
const SECRET_MARK = '[secret]';
const SECRET_DESCRIPTION = `Ask the user for one secret (a password, a token, an API key) in a private card, and wait. You never see the value: you get the path of an owner-only file that holds it. Use the file only as input in a shell command, for example "$(cat <path>)" or "< <path>"; never print, echo, log or copy its content, and never write it into a project file. The file is deleted when this turn ends. When the user asks how to give you a secret, call this tool instead of asking for it in the chat.`;
/** `{label, purpose}` from the model, or a reason when the arguments are not valid. */
export function parseSecretAsk(args) {
  const label = typeof args?.label === 'string' ? args.label.trim() : '';
  const purpose = typeof args?.purpose === 'string' ? args.purpose.trim() : '';
  if (label === '' || label.length > SECRET_LABEL_MAX || /[\0\r\n]/.test(label)) return { error: `label must be 1 to ${SECRET_LABEL_MAX} characters on one line` };
  if (purpose.length > SECRET_PURPOSE_MAX || purpose.includes('\0')) return { error: `purpose must be at most ${SECRET_PURPOSE_MAX} characters` };
  return { label, purpose };
}
/** Put SECRET_MARK in place of each value (longest first, so a value inside another goes with it) in one string. */
function maskText(text, sorted) {
  if (typeof text !== 'string' || sorted.length === 0) return undefined;
  let out = text;
  for (const v of sorted) if (out.includes(v)) out = out.split(v).join(SECRET_MARK);
  return out === text ? undefined : out;
}
/** Recursively replace secret values inside structured tool `value` payloads (keys, Errors, Maps, Sets, Buffers; preserves Date/RegExp). */
export function maskSecretValue(value, values) {
  if (value === undefined || value === null || values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => b.length - a.length);
  let changed = false;
  const seen = new WeakMap();
  const walk = (v) => {
    if (typeof v === 'string') {
      const m = maskText(v, sorted);
      if (m !== undefined) { changed = true; return m; }
      return v;
    }
    if (v === null || typeof v !== 'object') return v;
    if (v instanceof Date || v instanceof RegExp) return v;
    if (Buffer.isBuffer(v)) {
      const s = v.toString('utf8');
      const m = maskText(s, sorted);
      if (m !== undefined) { changed = true; return Buffer.from(m, 'utf8'); }
      return v;
    }
    if (v instanceof Uint8Array) {
      const s = Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('utf8');
      const m = maskText(s, sorted);
      if (m !== undefined) { changed = true; return new TextEncoder().encode(m); }
      return v;
    }
    if (seen.has(v)) return seen.get(v);
    if (v instanceof Error) {
      const msg = maskText(v.message, sorted);
      const stack = typeof v.stack === 'string' ? maskText(v.stack, sorted) : undefined;
      if (msg === undefined && stack === undefined && Object.keys(v).length === 0) return v;
      const err = new Error(msg ?? v.message);
      err.name = v.name;
      if (msg !== undefined || stack !== undefined) changed = true;
      if (stack !== undefined) err.stack = stack;
      seen.set(v, err);
      for (const [k, val] of Object.entries(v)) {
        const mk = maskText(k, sorted);
        if (mk !== undefined) changed = true;
        err[mk ?? k] = walk(val);
      }
      return err;
    }
    if (v instanceof Map) {
      const out = new Map(); seen.set(v, out);
      for (const [k, val] of v.entries()) out.set(walk(k), walk(val));
      return out;
    }
    if (v instanceof Set) {
      const out = new Set(); seen.set(v, out);
      for (const item of v.values()) out.add(walk(item));
      return out;
    }
    if (Array.isArray(v)) {
      const out = []; seen.set(v, out);
      for (const item of v) out.push(walk(item));
      return out;
    }
    const out = {}; seen.set(v, out);
    for (const [k, val] of Object.entries(v)) {
      const mk = maskText(k, sorted);
      if (mk !== undefined) changed = true;
      out[mk ?? k] = walk(val);
    }
    return out;
  };
  const masked = walk(value);
  return changed ? masked : undefined;
}
/** Put SECRET_MARK in place of each value (longest first, so a value inside another goes with it) in the text blocks. */
export function maskSecrets(blocks, values) {
  if (!Array.isArray(blocks) || values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => b.length - a.length);
  let changed = false;
  const out = blocks.map((b) => {
    if (b?.type !== 'text' || typeof b.text !== 'string') return b;
    const text = maskText(b.text, sorted);
    if (text === undefined) return b;
    changed = true;
    return { ...b, text };
  });
  return changed ? out : undefined;
}
/** `delegated(session)`: true while the chat's turn runs a task that the assistant gave it (chat_new, chat_send). */
export function installSecrets(ctx, home, dir = join(home, 'storages', 'dsh-composer-plus'), delegated = () => false, profileOf = () => undefined) {
  const get = serviceGetter(ctx);
  const sw = switchStore(join(dir, 'secrets.json'), true);
  const folder = join(dir, 'secrets');
  let on = false;
  let fiber;
  const asks = new Map(); // askId → { sessionId, callId, label, purpose, resolve }
  const values = new Map(); // sessionId → Map(file name → value)
  /** Collect secret values of this chat AND its ancestor chain (so subagents also mask root chat secrets). */
  const valuesOf = (session) => {
    const collected = [];
    const seen = new Set();
    let cur = typeof session === 'string' ? { id: session } : session;
    for (let depth = 0; cur && depth < 12; depth++) {
      const id = cur.id ?? cur.header?.id;
      if (typeof id !== 'string' || id === '' || seen.has(id)) break;
      seen.add(id);
      const map = values.get(id);
      if (map !== undefined) for (const v of map.values()) collected.push(v);
      const parentId = cur.header?.parentSession;
      if (typeof parentId !== 'string' || parentId === '') break;
      let parentSession;
      try { parentSession = get('agents')?.get?.(parentId)?.session ?? get('sessions')?.get?.(parentId); } catch { parentSession = undefined; }
      cur = parentSession ?? { id: parentId };
    }
    return collected;
  };
  /** Remove one chat's files (or all files, at start) and forget their values unless a child subagent still runs. */
  const sweep = async (sessionId, keepValues = false) => {
    const names = sessionId === undefined ? [] : [...(values.get(sessionId)?.keys() ?? [])];
    if (sessionId === undefined) values.clear(); else if (!keepValues) values.delete(sessionId);
    // A swapped-in symlink must not make us list or delete files in another folder.
    const info = await lstat(folder).catch(() => undefined);
    if (!info?.isDirectory()) return;
    const all = sessionId === undefined ? await readdir(folder).catch(() => []) : names;
    for (const name of all) if (SECRET_FILE_RE.test(name)) await unlink(join(folder, name)).catch(() => {});
  };
  const hasRunningChild = (parentId) => {
    try {
      const list = get('agents')?.list?.() ?? [];
      return list.some((a) => a?.status === 'running' && a?.session?.header?.parentSession === parentId);
    } catch { return false; }
  };
  /** Write one value to a new owner-only file; the folder is a real folder of ours (0700), never a link. */
  const save = async (sessionId, value) => {
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const info = await lstat(folder);
    if (!info.isDirectory()) throw new Error('the secrets folder is not a folder');
    if ((info.mode & 0o077) !== 0) await chmod(folder, 0o700);
    const name = randomBytes(16).toString('hex');
    const path = join(folder, name);
    const handle = await open(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try { await handle.writeFile(value); } finally { await handle.close(); }
    if (!values.has(sessionId)) values.set(sessionId, new Map());
    values.get(sessionId).set(name, value);
    return path;
  };
  const end = (askId, answer) => { const ask = asks.get(askId); if (ask === undefined) return false; asks.delete(askId); ask.resolve(answer); return true; };
  const tool = {
    name: SECRET_TOOL,
    description: SECRET_DESCRIPTION,
    parameters: { type: 'object', properties: {
      label: { type: 'string', description: `What the value is, shown to the user, at most ${SECRET_LABEL_MAX} characters (for example "GitHub token")` },
      purpose: { type: 'string', description: 'Why you need it and what you will do with it, in one or two sentences' },
    }, required: ['label'] },
    output: textOutput,
    async execute(args, exec) {
      const ask = parseSecretAsk(args);
      if (ask.error !== undefined) throw new Error(ask.error);
      const sessionId = exec?.agent?.session?.id;
      if (typeof sessionId !== 'string') throw new Error('request_secret needs a chat');
      // Only the root chat that the user looks at asks (2026-11-20: a chat that the assistant started asked, nobody saw
      // the card, and it waited 70 minutes). A subagent reports the need to its parent, a delegated chat to the assistant.
      if (!isRootChat(exec.agent.session)) throw new Error('request_secret is not available in a subagent. Do not wait for the user. Stop this step and report to your parent agent the exact secret that the step needs (system, account, and how the step reads it).');
      if (delegated(exec.agent.session)) throw new Error(`request_secret is not available in a chat that ${ASSISTANT_NAME} started or gave a task to. Do not wait for the user. Stop this step and report to ${ASSISTANT_NAME} the exact secret that the step needs (system, account, and how the step reads it). ${ASSISTANT_NAME} asks the user.`);
      const profile = profileOf(exec.agent);
      if (profile?.secretScope === 'none') throw new Error(`Agent profile @${profile.name} does not allow secret input. Do not ask the user for a secret; continue without it or report what is missing.`);
      if ([...asks.values()].some((a) => a.sessionId === sessionId)) throw new Error('one secret request at a time: wait for the open one');
      const askId = randomUUID();
      const answer = await new Promise((resolve) => {
        asks.set(askId, { sessionId, callId: exec?.callId, label: ask.label, purpose: ask.purpose, resolve });
        const stop = () => end(askId, { decline: true, reason: 'stopped' });
        if (exec?.signal?.aborted) stop(); else exec?.signal?.addEventListener?.('abort', stop, { once: true });
      });
      if (answer.path === undefined) return answer.reason === 'stopped' ? 'The request was stopped before the user answered.' : 'The user did not give this secret. Go on without it, or ask the user what to do.';
      return `The user saved "${ask.label}" to ${answer.path} (owner-only). Use it only as input in a shell command, for example "$(cat ${answer.path})" or "< ${answer.path}". Do not print, echo, log or copy its content. The file is deleted when this turn ends.`;
    },
  };
  const apply = (next) => {
    on = next;
    if (on && fiber === undefined && typeof ctx.inject === 'function') {
      fiber = ctx.inject(['tools'], (sub) => {
        sub.tools.register(tool);
        sub.on('tools/post-execute', async (exec, result, next) => {
          const decision = await next();
          const list = valuesOf(exec.agent?.session ?? exec.agent?.id);
          if (list.length === 0 || !decision || typeof decision !== 'object') return decision;
          const sorted = [...list].sort((a, b) => b.length - a.length);
          let nextDecision = decision;
          if (decision.kind === 'accept') {
            const hasValue = Object.hasOwn(decision, 'value') && decision.value !== undefined;
            const content = decision.content !== undefined || !hasValue ? maskSecrets(decision.content ?? result?.content, list) : undefined;
            const maskedValue = hasValue ? maskSecretValue(decision.value, list) : undefined;
            const errMsg = result?.isError === true ? (maskText(result?.error?.message, sorted) ?? maskText(result?.error?.info?.reason, sorted)) : undefined;
            if (errMsg !== undefined) {
              // Error text leaked a secret: convert to a scrubbed block even when result.content also matched.
              nextDecision = { kind: 'block', feedback: content ?? [{ type: 'text', text: errMsg }] };
            } else if (content !== undefined || maskedValue !== undefined) {
              nextDecision = {
                ...decision,
                ...(content !== undefined ? { content } : {}),
                ...(maskedValue !== undefined ? { value: maskedValue } : {}),
              };
            }
          } else if (decision.kind === 'block') {
            const feedback = maskSecrets(decision.feedback, list);
            const reason = typeof decision.info?.reason === 'string' ? maskText(decision.info.reason, sorted) : undefined;
            if (feedback !== undefined || reason !== undefined) {
              nextDecision = {
                ...decision,
                ...(feedback !== undefined ? { feedback } : {}),
                ...(reason !== undefined ? { info: { ...decision.info, reason } } : {}),
              };
            }
          }
          return nextDecision;
        });
      });
    } else if (!on) {
      fiber?.dispose?.(); fiber = undefined;
      for (const askId of [...asks.keys()]) end(askId, { decline: true });
    }
  };
  // The agent's own file tools never open the secrets folder (the real path that dsh's file tools use, rule 12).
  ctx.on('tools/pre-execute', async (exec, next) => {
    const decision = await next();
    if (decision?.kind !== 'allow' && decision?.kind !== 'ask') return decision;
    const raws = toolFiles(exec.name, argsOf(exec.arguments)).map(([name, args]) => {
      const key = name === 'str_replace_editor' ? 'path' : PROTECT_READS[name] ?? PROTECT_WRITES[name];
      return key === undefined ? undefined : args?.[key];
    }).filter((raw) => typeof raw === 'string' && raw !== '');
    if (raws.length === 0) return decision;
    const session = exec.agent?.session;
    let cwd;
    try { cwd = get('workingDirectory')?.get?.(session); } catch { cwd = undefined; }
    cwd ??= session?.header?.cwd;
    if (typeof cwd !== 'string' || !isAbsolute(cwd)) return decision;
    let root = folder;
    try { root = await realpath(folder); } catch { /* not made yet: nothing to read */ }
    const inside = (p) => p !== undefined && relativeInside(root, p) !== undefined;
    let hit = false;
    for (const raw of raws) if ((hit = inside(resolve(cwd, raw)) || inside(await toolTarget(cwd, raw)))) break;
    if (!hit) return decision;
    return { kind: 'deny', reason: 'This file holds a secret from Composer Plus → Secret input. Use it only as input in a shell command; do not open it with a file tool.' };
  });
  // A chat's files go when its turn ends (any end: done, stopped, failed); keep RAM values until running children end.
  ctx.on('agent/status', ({ agent, status }) => {
    if (status === 'running' || agent?.id === undefined) return;
    if (values.has(agent.id)) sweep(agent.id, hasRunningChild(agent.id)).catch(() => {});
    const parentId = agent?.session?.header?.parentSession;
    if (typeof parentId === 'string' && values.has(parentId) && !hasRunningChild(parentId)) {
      const parent = get('agents')?.get?.(parentId);
      if (parent && parent.status !== 'running') sweep(parentId, false).catch(() => {});
    }
  });
  const ready = sweep().then(() => sw.read()).then(apply, () => apply(true));
  ctx.effect?.(() => () => { on = false; fiber?.dispose?.(); fiber = undefined; for (const askId of [...asks.keys()]) end(askId, { decline: true }); sweep().catch(() => {}); }, 'dsh-composer-plus: secret input');
  let switching = ready;
  ctx.connection.fetch.register({
    path: SECRETS_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: async (request) => {
      await ready;
      if (!desktopRequest(ctx, request)) return json({ error: 'Desktop authentication required' }, 403);
      if (request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
        if (!plainObject(body) || Object.keys(body).join() !== 'on' || typeof body.on !== 'boolean') return json({ error: 'bad request' }, 400);
        const change = switching.then(async () => { await sw.write(body.on); apply(body.on); });
        switching = change.catch(() => {});
        try { await change; } catch (error) { return json({ error: String(error?.message ?? error) }, 500); }
      }
      return json({ on });
    },
  });
  ctx.connection.fetch.register({
    path: SECRET_ANSWER_PATH, methods: ['GET', 'POST'], requestBody: 'buffered',
    fetch: async (request) => {
      await ready;
      if (request.method === 'GET') {
        const sessionId = new URL(request.url).searchParams.get('sessionId');
        if (!isText(sessionId)) return json({ error: 'bad request' }, 400);
        return json({ on, asks: [...asks].filter(([, a]) => a.sessionId === sessionId).map(([askId, a]) => ({ askId, callId: a.callId, label: a.label, purpose: a.purpose })) });
      }
      let body;
      try { body = await request.json(); } catch { return json({ error: 'bad request' }, 400); }
      const keys = plainObject(body) ? Object.keys(body).sort().join(',') : '';
      const decline = keys === 'askId,decline,sessionId' && body.decline === true;
      const value = keys === 'askId,sessionId,value' && typeof body.value === 'string' ? body.value : undefined;
      if (!isText(body?.sessionId) || !isText(body?.askId) || (!decline && (value === undefined || value === '' || value.length > SECRET_MAX || value.includes('\0')))) return json({ error: 'bad request' }, 400);
      const ask = asks.get(body.askId);
      if (ask === undefined || ask.sessionId !== body.sessionId) return json({ error: 'no such request' }, 404);
      if (decline) { end(body.askId, { decline: true }); return json({ declined: true }); }
      asks.delete(body.askId); // one answer: a second answer while the file is written finds no request
      try { const path = await save(ask.sessionId, value); ask.resolve({ path }); return json({ saved: true }); }
      catch (error) { asks.set(body.askId, ask); return json({ error: `could not save the secret: ${error?.code ?? error?.message ?? error}` }, 500); }
    },
  });
  return { asks, values, folder, ready };
}

