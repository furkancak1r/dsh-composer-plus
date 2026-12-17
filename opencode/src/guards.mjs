// OpenCode permission guards: protected files + blocked commands, evaluated in the
// permission hook ("evaluate") of the server part. The glob matcher, shell text reader and
// blocked-rule matcher below are ported verbatim from the dsh Host implementations in
// index.js (protectedBy/protectGlob/wildMatch/rereads/shellCommands/blockedHit) so both
// platforms judge the same command the same way; the sync realpath helpers are the sync port
// of protectedHit/toolTarget (same candidate and env-template semantics, AGENTS.md rule 12).
// Keep behavior compatible with test/blocked-commands.test.mjs and the protected-files tests.
import { realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';

export const PROTECT_DEFAULTS = Object.freeze([{ pattern: '.env*', mode: 'all' }, { pattern: '*.pem', mode: 'all' }, { pattern: '*.key', mode: 'all' }]);

const BLOCK_DEPTH = 3; // `bash -c`, `eval` and here-document texts are read again, at most this deep
const SHELL_NAMES = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'su', 'pwsh', 'powershell']);
const EVAL_NAMES = new Set(['eval', 'iex', 'invoke-expression']);
// White space as each shell reads it (index.js PS_SPACE). sh: only space and tab are blanks, so \r, \v, \f and NBSP stay in
// the word. pwsh: space, \t, \v, \f, NBSP, U+0085 and each Unicode separator (Zs, Zl, Zp); \r and \n are newlines.
const PS_SPACE = /[\u0085\p{Z}]/u;
// pwsh trims each switch word of its own command line (index.js psTrim): "-Command\r" is -Command.
const psTrim = (w) => {
  const white = (c) => (c >= '\t' && c <= '\r') || PS_SPACE.test(c);
  let a = 0; let b = w.length;
  while (a < b && white(w[a])) a += 1;
  while (b > a && white(w[b - 1])) b -= 1;
  return a === 0 && b === w.length ? w : w.slice(a, b);
};
const commandName = (word) => word.slice(Math.max(word.lastIndexOf('/'), word.lastIndexOf('\\')) + 1).toLowerCase().replace(/\.(exe|cmd|bat|com)$/, '');
export function protectGlob(glob, path) {
  const tokens = [];
  const g = glob.toLowerCase(); const s = path.toLowerCase();
  for (let i = 0; i < g.length;) {
    if (g.startsWith('**/', i)) { tokens.push('**/'); i += 3; } else if (g.startsWith('**', i)) { tokens.push('**'); i += 2; } else { tokens.push(g[i]); i += 1; }
  }
  // can[j]: tokens[k..] match s[j..], built from the last token. `**/` is nothing, or any characters that end with `/`:
  // `ends[j]` is "some s[x] === '/' at x >= j with can[x + 1]".
  let can = new Array(s.length + 1).fill(false); can[s.length] = true;
  for (let k = tokens.length - 1; k >= 0; k--) {
    const t = tokens[k]; const next = new Array(s.length + 1).fill(false);
    let ends = false;
    for (let j = s.length; j >= 0; j--) {
      if (j < s.length && s[j] === '/' && can[j + 1]) ends = true;
      if (t === '**') next[j] = can[j] || (j < s.length && next[j + 1]);
      else if (t === '**/') next[j] = can[j] || ends;
      else if (t === '*') next[j] = can[j] || (j < s.length && s[j] !== '/' && next[j + 1]);
      else if (t === '?') next[j] = j < s.length && s[j] !== '/' && can[j + 1];
      else next[j] = j < s.length && s[j] === t && can[j + 1];
    }
    can = next;
  }
  return can[0];
}
export const ENV_TEMPLATE = /^\.env(?:\.[\w-]+)?\.example$/;
export function protectedBy(patterns, path, write, template = false) {
  const rel = path.replace(/\\/g, '/');
  const name = rel.slice(rel.lastIndexOf('/') + 1);
  const skip = template && ENV_TEMPLATE.test(name);
  return patterns.find((p) => (write || p.mode === 'all') && !(skip && p.pattern.toLowerCase() === '.env*')
    && protectGlob(p.pattern.replace(/\\/g, '/'), p.pattern.includes('/') ? rel : name));
}
function relativeInside(root, path) {
  if (path === root) return '';
  const prefix = root.endsWith(sep) ? root : root + sep;
  return path.startsWith(prefix) ? path.slice(prefix.length).split(sep).join('/') : undefined;
}
export function wildMatch(p, s) {
  let i = 0; let j = 0; let star = -1; let mark = 0;
  while (j < s.length) {
    if (i < p.length && p[i] === '*') { star = i; i += 1; mark = j; }
    else if (i < p.length && (p[i] === '?' || p[i] === s[j])) { i += 1; j += 1; }
    else if (star !== -1) { i = star + 1; mark += 1; j = mark; }
    else return false;
  }
  while (p[i] === '*') i += 1;
  return i === p.length;
}
function rereads(words) {
  const out = [];
  let shell = null; // 'sh' or 'ps' after a shell name, until its script
  let c = false; let skip = 0; // sh: a `-…c…` group was read; option values still to pass
  const take = (script, ps) => { if (script !== undefined && script !== '') out.push([script, ps]); shell = null; };
  for (let k = 0; k < words.length; k++) {
    const word = words[k];
    const w = word.toLowerCase();
    if (shell === 'sh') {
      if (skip > 0) { skip -= 1; continue; }
      if (w === '--' || w === '-') { if (c) { take(words[k + 1], false); k += 1; } continue; }
      if (/^[-+][A-Za-z]+$/.test(word)) { c ||= word.includes('c'); skip = word.replace(/[^oO]/g, '').length; continue; }
      if (w.startsWith('--')) continue;
      if (w.startsWith('<<<')) { take(w === '<<<' ? words[k + 1] : word.slice(3), false); k += 1; continue; }
      if (c) { take(word, false); continue; }
    } else if (shell === 'ps') {
      const sw = psTrim(w); const key = sw.replace(/^(--?|\/)/, ''); // pwsh trims a switch word (psTrim)
      if (key !== sw && key !== '' && 'command'.startsWith(key)) { take(words.slice(k + 1).join(' '), true); break; }
      if (key === 'cwa' || key === 'commandwithargs') { take(words[k + 1], true); k += 1; continue; }
    }
    const name = commandName(w);
    if (EVAL_NAMES.has(name)) { if (k + 1 < words.length) out.push([words.slice(k + 1).join(' '), name !== 'eval']); break; }
    if (SHELL_NAMES.has(name)) { shell = name === 'pwsh' || name === 'powershell' ? 'ps' : 'sh'; c = false; skip = 0; }
  }
  return out;
}
export function shellCommands(text, pwsh = false, depth = 0, hereText = false) {
  const commands = [];
  if (typeof text !== 'string' || depth > BLOCK_DEPTH) return commands;
  const esc = pwsh ? '`' : '\\';
  const blank = (c) => c === ' ' || c === '\t' || (pwsh && (c === '\v' || c === '\f' || (c >= '\u0085' && PS_SPACE.test(c))));
  let words = []; let word = ''; let has = false;
  let quote = hereText ? 'h' : null; // null, "'", '"' or 'h' (the text of a here-document: only substitutions are commands)
  let close = null; let parens = 0; let top = hereText; // `top`: this level is text, not commands
  const stack = []; // the outer command while a $( … ) or ` … ` is read
  const pending = []; // here-documents whose body starts at the next newline
  let lineShell = false; // a command of this line names a shell: its here-document bodies are commands (`bash <<'EOF'`)
  const endWord = () => { if (has) { words.push(word); word = ''; has = false; } };
  const endCommand = () => {
    endWord();
    if (words.length > 0 && !top) {
      if (words.some((w) => SHELL_NAMES.has(commandName(w)))) lineShell = true;
      commands.push(words);
      for (const [script, ps] of rereads(words)) for (const c of shellCommands(script, ps, depth + 1)) commands.push(c);
    }
    words = [];
  };
  const open = (c) => { stack.push({ words, word, quote, close, parens, top }); words = []; word = ''; has = false; quote = null; close = c; parens = 0; top = false; };
  const shut = () => { endCommand(); ({ words, word, quote, close, parens, top } = stack.pop()); has = true; };
  const hereStart = (j) => {
    let dash = false;
    if (text[j] === '-') { dash = true; j += 1; }
    while (text[j] === ' ' || text[j] === '\t') j += 1;
    let delim = ''; let quoted = false; let q = null;
    for (; j < text.length; j++) {
      const d = text[j];
      if (q !== null) { if (d === q) q = null; else delim += d; continue; }
      if (d === "'" || d === '"') { q = d; quoted = true; continue; }
      if (d === '\\') { quoted = true; if (j + 1 < text.length) { j += 1; delim += text[j]; } continue; }
      if (' \t\n;&|()<>'.includes(d)) break;
      delim += d;
    }
    if (delim !== '' || quoted) pending.push({ delim, dash, quoted });
    return j;
  };
  // The start of each line by its text (and by its text without leading tabs, for `<<-`), made once: finding an end line
  // is a binary search, so many here-documents without an end line stay linear.
  let lineIndex;
  const endLine = (delim, dash, pos) => {
    if (lineIndex === undefined) {
      lineIndex = [new Map(), new Map()];
      for (let s = 0; s <= text.length;) {
        const nl = text.indexOf('\n', s); const e = nl === -1 ? text.length : nl;
        const line = text.slice(s, e);
        for (const [k, key] of [[0, line], [1, line.replace(/^\t+/, '')]]) { const at = lineIndex[k].get(key); if (at === undefined) lineIndex[k].set(key, [s]); else at.push(s); }
        if (nl === -1) break;
        s = nl + 1;
      }
    }
    const at = lineIndex[dash ? 1 : 0].get(delim);
    if (at === undefined) return -1;
    let lo = 0; let hi = at.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (at[mid] < pos) lo = mid + 1; else hi = mid; }
    return lo < at.length ? at[lo] : -1;
  };
  // The bodies of the pending here-documents, from `pos` (the line after `<<`); answers the index after the last one. A
  // body with no end line is read as commands (fail safe: `$((1<<2))` is no here-document).
  const hereBodies = (pos) => {
    for (const { delim, dash, quoted } of pending.splice(0)) {
      const begin = pos;
      const end = endLine(delim, dash, pos);
      if (end === -1) break;
      const nl = text.indexOf('\n', end);
      pos = nl === -1 ? text.length : nl + 1;
      if (lineShell || !quoted) for (const c of shellCommands(text.slice(begin, end), false, depth + 1, !lineShell)) commands.push(c);
    }
    lineShell = false;
    return pos;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote === "'") {
      if (c !== "'") word += c;
      else if (pwsh && text[i + 1] === "'") { word += "'"; i += 1; } else quote = null;
      continue;
    }
    if (quote === '"' || quote === 'h') {
      if (c === esc && i + 1 < text.length) {
        i += 1;
        const n = text[i];
        if (n === '\n') continue; // a line goes on
        if (pwsh || n === '$' || n === '`' || n === '\\' || (quote === '"' && n === '"')) word += n; else word += c + n;
        continue;
      }
      if (c === '"' && quote === '"') { if (pwsh && text[i + 1] === '"') { word += '"'; i += 1; } else quote = null; continue; }
      if (c === '$' && text[i + 1] === '(') { open(')'); i += 1; continue; }
      if (c === '`' && !pwsh) { open('`'); continue; }
      word += c;
      continue;
    }
    if (c === esc && i + 1 < text.length) {
      i += 1;
      if (pwsh && text[i] === '\r') { if (text[i + 1] === '\n') i += 1; continue; } // a line goes on (pwsh: also \r and \r\n)
      if (text[i] !== '\n') { word += text[i]; has = true; }
      continue;
    }
    if (c === "'" || c === '"') { quote = c; has = true; continue; }
    if (c === '$' && text[i + 1] === '(') { open(')'); i += 1; continue; }
    if (c === '`' && !pwsh) { if (close === '`') shut(); else open('`'); continue; }
    if (blank(c)) { endWord(); continue; }
    if (c === '\n' || (pwsh && c === '\r') || c === ';' || c === '&' || c === '|') {
      endCommand();
      if (c === '\n' || c === '\r') { if (pending.length > 0) i = hereBodies(i + 1) - 1; lineShell = false; }
      continue;
    }
    if (c === '(') { endCommand(); parens += 1; continue; }
    if (c === ')') { if (parens > 0) { parens -= 1; endCommand(); } else if (close === ')') shut(); else endCommand(); continue; }
    if (!has && (c === '{' || c === '}') && (i + 1 === text.length || '\n;&|)'.includes(text[i + 1]) || blank(text[i + 1]) || (pwsh && text[i + 1] === '\r'))) { endCommand(); continue; }
    // A comment to the end of its line (pwsh: \r ends a line too). One loop: many comments stay linear.
    if (!has && c === '#') { let n = i; while (n < text.length && text[n] !== '\n' && !(pwsh && text[n] === '\r')) n += 1; i = n - 1; continue; }
    if (!pwsh && c === '<' && text[i + 1] === '<') {
      if (text[i + 2] === '<') { word += '<<<'; has = true; i += 2; continue; } // a here-string: its word is text
      endWord(); i = hereStart(i + 2) - 1; continue;
    }
    word += c; has = true;
  }
  for (;;) {
    endCommand();
    if (stack.length === 0) break;
    ({ words, word, quote, close, parens, top } = stack.pop());
    has = true;
  }
  return commands;
}
/** The rule that a shell command breaks: `{rule, mode, command}` (`command`: the simple command, its words joined), else
 * undefined. A rule's first word is a command name: any word of a simple command (so `sudo npm publish`, `env A=1 npm
 * publish` and `/usr/bin/npm publish` match `npm publish`); its other words must follow in the same order, with other
 * words between them allowed. A block rule wins over an ask rule; else the first rule in the list. */
export function blockedHit(rules, command, pwsh = false) {
  if (!Array.isArray(rules) || rules.length === 0 || typeof command !== 'string') return undefined;
  // A word with white space at its ends counts as that word and as the word without it: bash gives the last word of a
  // CRLF line a \r ("publish\r"), and a program can trim it. A rule only matches more often.
  const both = (list) => list.map((w) => { const t = w.trim(); return t === w ? [w] : [w, t]; });
  const commands = shellCommands(command, pwsh).map((words) => ({ words, lower: both(words.map((w) => w.toLowerCase())), names: both(words).map((f) => f.map(commandName)) }));
  const fits = (p, forms) => forms.some((w) => wildMatch(p, w));
  let ask;
  for (const r of rules) {
    const want = r.rule.toLowerCase().split(' ');
    const first = commandName(want[0]);
    for (const { words, lower, names } of commands) {
      const start = names.findIndex((n) => fits(first, n));
      if (start === -1) continue;
      let x = 1;
      for (let k = start + 1; k < lower.length && x < want.length; k++) if (fits(want[x], lower[k])) x += 1;
      if (x < want.length) continue;
      const hit = { rule: r.rule, mode: r.mode, command: words.join(' ') };
      if (r.mode === 'block') return hit;
      ask ??= hit;
      break;
    }
  }
  return ask;
}

/** Sync port of toolTarget: realpath of <cwd>/<raw> without removing `..` first; for a
 * missing file, realpath of the nearest existing folder plus the missing names. */
export function toolTargetSync(cwd, raw) {
  const path = process.platform === 'win32' ? resolve(cwd, raw) : isAbsolute(raw) ? raw : `${cwd}${sep}${raw}`;
  try { return realpathSync(path); } catch (error) { if (error?.code !== 'ENOENT') return undefined; }
  const missing = [basename(path)];
  for (let p = dirname(path); ; p = dirname(p)) {
    try { const real = realpathSync(p); return missing.includes('..') ? undefined : join(real, ...missing); } catch (error) {
      if (error?.code !== 'ENOENT' || dirname(p) === p) return undefined;
      missing.unshift(basename(p));
    }
  }
}

function isTemplateSync(real) {
  if (real === undefined || !ENV_TEMPLATE.test(basename(real))) return false;
  try { const s = statSync(real); return s.isFile() && s.nlink === 1; } catch (error) { return error?.code === 'ENOENT'; }
}

/** First protected hit for one raw path argument, or undefined. Mirrors protectedHit. */
export function protectedHitSync(patterns, raw, cwd, write) {
  if (typeof raw !== 'string' || raw === '' || typeof cwd !== 'string' || !isAbsolute(cwd)) return undefined;
  const full = resolve(cwd, raw);
  const candidates = [relativeInside(cwd, full) ?? basename(full)];
  const home = raw === '~' || raw.startsWith('~/') || (process.platform === 'win32' && raw.startsWith('~\\')) ? `${process.env.HOME ?? ''}${raw.slice(1)}` : undefined;
  const reals = [raw, home].filter((p) => p !== undefined).map((p) => toolTargetSync(cwd, p));
  let root = cwd;
  try { root = realpathSync(cwd); } catch { /* the folder as given */ }
  for (const real of reals) if (real !== undefined) candidates.push(relativeInside(root, real) ?? basename(real));
  const template = reals.every(isTemplateSync);
  for (const path of candidates) {
    const hit = protectedBy(patterns, path, write, template);
    if (hit !== undefined) return { path: raw, pattern: hit.pattern };
  }
  return undefined;
}

/** Plugin options -> patterns. Strings become { pattern, mode: 'all' }; objects pass through
 * the same normalization as the dsh settings parser. undefined (option absent) -> defaults. */
export function parseProtectOptions(value) {
  if (!Array.isArray(value)) return undefined;
  const out = [];
  for (const entry of value.slice(0, 50)) {
    const raw = typeof entry === 'string' ? { pattern: entry, mode: 'all' } : entry;
    if (!raw || typeof raw !== 'object') continue;
    const pattern = (typeof raw.pattern === 'string' ? raw.pattern.trim() : '').replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/\/+$/, (m, at, s) => (at > 0 ? '/**' : m));
    const mode = raw.mode === 'write' ? 'write' : 'all';
    if (!pattern || pattern.length > 200 || pattern.includes('\0') || isAbsolute(pattern) || /^[a-z]:/i.test(pattern) || pattern.split('/').includes('..')) continue;
    if (!out.some((o) => o.pattern === pattern)) out.push({ pattern, mode });
  }
  return out;
}

/** Plugin options -> blocked rules. Strings are block rules; objects keep their mode. */
export function parseBlockedOptions(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const entry of value.slice(0, 50)) {
    const raw = typeof entry === 'string' ? { rule: entry, mode: 'block' } : entry;
    if (!raw || typeof raw !== 'object' || typeof raw.rule !== 'string') continue;
    const rule = raw.rule.trim().split(/\s+/).join(' ');
    if (!rule || rule.length > 200 || /[\0\r\n]/.test(rule)) continue;
    if (!out.some((o) => o.rule.toLowerCase() === rule.toLowerCase())) out.push({ rule, mode: raw.mode === 'ask' ? 'ask' : 'block' });
  }
  return out;
}

const SHELL_ACTION = /bash|shell|powershell|pwsh|exec/i;

/** Evaluate one permission event against both guards. Returns { effect, message } to apply,
 * or undefined to leave the host decision untouched. Protected denies win; a blocked ask only
 * escalates an allow. Never downgrades a deny. */
export function evaluateGuards(event, { patterns, rules, cwd }) {
  const resources = Array.isArray(event?.resources) ? event.resources.filter((r) => typeof r === 'string') : [];
  const action = String(event?.action ?? '');
  const write = action !== 'read';
  if (patterns?.length && typeof cwd === 'string' && cwd) {
    for (const resource of resources) {
      const hit = protectedHitSync(patterns, resource, cwd, write);
      if (hit) {
        return {
          effect: 'deny',
          message: `Protected file: ${hit.path} matches "${hit.pattern}" in Composer Plus (OpenCode). Do not read or change this file with another tool or command. If the task needs it, ask the user.`,
        };
      }
    }
  }
  if (rules?.length && SHELL_ACTION.test(action)) {
    const pwsh = /pwsh|powershell/i.test(action);
    for (const resource of resources) {
      const hit = blockedHit(rules, resource, pwsh);
      if (!hit) continue;
      if (hit.mode === 'block') return { effect: 'deny', message: `Blocked command: ${hit.command} matches "${hit.rule}" in Composer Plus (OpenCode).` };
      return { effect: 'ask', message: `Composer Plus asks first: ${hit.command} matches "${hit.rule}".` };
    }
  }
  return undefined;
}
