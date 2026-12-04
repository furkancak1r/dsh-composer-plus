#!/usr/bin/env node
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PrivacyVault, safeSessionKey, unmaskWithPairs } from './privacy.mjs';

function mapStringsDeep(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapStringsDeep(v, fn));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = mapStringsDeep(v, fn);
    }
    return out;
  }
  return value;
}

export function transformMcpInbound(msg, vault) {
  if (!msg || typeof msg !== 'object') return msg;
  if (msg.method !== 'tools/call' || !msg.params || typeof msg.params !== 'object') return msg;
  vault.load();
  const nextParams = { ...msg.params };
  if (nextParams.arguments !== undefined) {
    // ponytail: only whole fakes with a digit or several words (codes, mails, IBANs, full names) go back to real values
    // in arguments; a one-word fake ("Kara", "Ocak") is also an ordinary word, and an SQL write must not get a real
    // surname from it. Limit: a query on a first name alone keeps the fake.
    const pairs = vault.snapshot().reverse.filter(([fake]) => /\d|\s/.test(String(fake).trim()));
    nextParams.arguments = mapStringsDeep(nextParams.arguments, (s) => unmaskWithPairs(s, pairs));
  }
  return { ...msg, params: nextParams };
}

const MAX_MCP_LINE_BYTES = 32 * 1024 * 1024;

function mcpBlockError(msg, message, code = -32099) {
  return {
    jsonrpc: msg?.jsonrpc || '2.0',
    id: msg?.id ?? null,
    error: { code, message },
  };
}

function maskMcpBlock(block, vault, { failClosed, forceBusiness, onMutated }) {
  if (!block || typeof block !== 'object') return { ok: true, block };
  const maskStr = (s) => {
    const m = vault.mask(s, { forceBusiness, noSave: true });
    if (m.mappings.length) onMutated();
    return m.maskedText;
  };
  if (block.type === 'text' && typeof block.text === 'string') {
    return { ok: true, block: { ...block, text: maskStr(block.text) } };
  }
  if (block.type === 'resource' && block.resource && typeof block.resource === 'object') {
    if (typeof block.resource.blob === 'string' && block.resource.blob.length > 0 && failClosed) {
      return { ok: false, error: 'Privacy Shield blocked unmasked binary MCP resource blob (fail-closed)' };
    }
    const nextResource = { ...block.resource };
    if (typeof nextResource.text === 'string') nextResource.text = maskStr(nextResource.text);
    if (typeof nextResource.uri === 'string') nextResource.uri = maskStr(nextResource.uri);
    return { ok: true, block: { ...block, resource: nextResource } };
  }
  if (block.type === 'resource_link') {
    const next = { ...block };
    if (typeof next.name === 'string') next.name = maskStr(next.name);
    if (typeof next.description === 'string') next.description = maskStr(next.description);
    if (typeof next.uri === 'string') next.uri = maskStr(next.uri);
    return { ok: true, block: next };
  }
  if (failClosed) {
    return { ok: false, error: `Privacy Shield blocked unmasked MCP ${String(block.type || 'binary')} block (fail-closed)` };
  }
  return { ok: true, block };
}

export function transformMcpOutbound(msg, vault, { failClosed = true, forceBusiness = true } = {}) {
  if (!msg || typeof msg !== 'object') return msg;
  const res = msg.result && typeof msg.result === 'object' ? msg.result : null;
  const hasErr = msg.error && typeof msg.error === 'object';
  if (!res && !hasErr) return msg;

  try {
    vault.load();
    let mutated = false;
    const onMutated = () => { mutated = true; };
    const maskStr = (s) => {
      const m = vault.mask(s, { forceBusiness, noSave: true });
      if (m.mappings.length) mutated = true;
      return m.maskedText;
    };

    if (hasErr) {
      const nextErr = mapStringsDeep(msg.error, maskStr);
      if (mutated) vault.save();
      return { ...msg, error: nextErr };
    }

    const hasContent = Array.isArray(res.content);
    const hasStructured = res.structuredContent !== undefined;
    const hasContents = Array.isArray(res.contents);
    const hasMessages = Array.isArray(res.messages);
    if (!hasContent && !hasStructured && !hasContents && !hasMessages) return msg;

    const nextRes = { ...res };

    if (hasContent) {
      const nextContent = [];
      for (const block of res.content) {
        const r = maskMcpBlock(block, vault, { failClosed, forceBusiness, onMutated });
        if (!r.ok) return mcpBlockError(msg, r.error);
        nextContent.push(r.block);
      }
      nextRes.content = nextContent;
    }

    if (hasStructured) {
      nextRes.structuredContent = mapStringsDeep(res.structuredContent, maskStr);
    }

    // resources/read responses: result.contents[]
    if (hasContents) {
      const nextContents = [];
      for (const item of res.contents) {
        if (!item || typeof item !== 'object') { nextContents.push(item); continue; }
        if (typeof item.blob === 'string' && item.blob.length > 0 && failClosed) {
          return mcpBlockError(msg, 'Privacy Shield blocked unmasked binary MCP resource contents (fail-closed)');
        }
        const nextItem = { ...item };
        if (typeof nextItem.text === 'string') nextItem.text = maskStr(nextItem.text);
        if (typeof nextItem.uri === 'string') nextItem.uri = maskStr(nextItem.uri);
        nextContents.push(nextItem);
      }
      nextRes.contents = nextContents;
    }

    // prompts/get responses: result.messages[]
    if (hasMessages) {
      const nextMessages = [];
      for (const m of res.messages) {
        if (!m || typeof m !== 'object') { nextMessages.push(m); continue; }
        if (typeof m.content === 'string') {
          nextMessages.push({ ...m, content: maskStr(m.content) });
        } else if (Array.isArray(m.content)) {
          const parts = [];
          for (const p of m.content) {
            const r = maskMcpBlock(p, vault, { failClosed, forceBusiness, onMutated });
            if (!r.ok) return mcpBlockError(msg, r.error);
            parts.push(r.block);
          }
          nextMessages.push({ ...m, content: parts });
        } else if (m.content && typeof m.content === 'object') {
          const r = maskMcpBlock(m.content, vault, { failClosed, forceBusiness, onMutated });
          if (!r.ok) return mcpBlockError(msg, r.error);
          nextMessages.push({ ...m, content: r.block });
        } else {
          nextMessages.push(m);
        }
      }
      nextRes.messages = nextMessages;
    }

    if (mutated) vault.save();
    return { ...msg, result: nextRes };
  } catch (err) {
    if (failClosed) {
      return mcpBlockError(msg, `Privacy Shield failed closed on MCP response: ${err?.message || err}`);
    }
    return msg;
  }
}

function attachLineReader(stream, onLine, onOverflow) {
  let buf = '';
  let overflowing = false;
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buf += chunk;
    if (buf.length > MAX_MCP_LINE_BYTES) {
      overflowing = true;
      const nl = buf.lastIndexOf('\n');
      buf = nl >= 0 ? buf.slice(nl + 1) : '';
      onOverflow?.();
      return;
    }
    let idx = buf.indexOf('\n');
    while (idx !== -1) {
      const line = buf.slice(0, idx).replace(/\r$/, '');
      buf = buf.slice(idx + 1);
      if (overflowing) {
        overflowing = false;
      } else if (line.trim()) {
        onLine(line);
      }
      idx = buf.indexOf('\n');
    }
  });
  stream.on('end', () => {
    if (!overflowing && buf.trim()) onLine(buf.replace(/\r$/, ''));
    buf = '';
  });
}

export function wireMcpProxy({
  clientIn,
  clientOut,
  serverIn,
  serverOut,
  vault,
  failClosed = true,
  forceBusiness = true,
}) {
  attachLineReader(clientIn, (line) => {
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      if (failClosed) {
        clientOut.write(`${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Privacy Shield blocked malformed MCP JSON frame (fail-closed)' },
        })}\n`);
      } else {
        serverIn.write(`${line}\n`);
      }
      return;
    }
    try {
      const next = transformMcpInbound(msg, vault);
      serverIn.write(`${JSON.stringify(next)}\n`);
    } catch (err) {
      if (failClosed && msg.id !== undefined) {
        clientOut.write(`${JSON.stringify({
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32098, message: `Privacy Shield blocked MCP call: ${err?.message || err}` },
        })}\n`);
      } else if (!failClosed) {
        serverIn.write(`${line}\n`);
      }
    }
  });

  attachLineReader(serverOut, (line) => {
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      if (!failClosed) clientOut.write(`${line}\n`);
      return;
    }
    const next = transformMcpOutbound(msg, vault, { failClosed, forceBusiness });
    clientOut.write(`${JSON.stringify(next)}\n`);
  });
}

function parseCliArgs(argv) {
  const sep = argv.indexOf('--');
  const own = sep === -1 ? argv : argv.slice(0, sep);
  const cmdArgs = sep === -1 ? [] : argv.slice(sep + 1);
  let vaultPath = process.env.DSH_PRIVACY_VAULT || '';
  let vaultDir = process.env.DSH_PRIVACY_VAULT_DIR || '';
  let sessionId = process.env.DSH_PRIVACY_SESSION || 'default';
  let failClosed = true;
  let forceBusiness = true;

  for (let i = 0; i < own.length; i++) {
    const a = own[i];
    if (a === '--vault' && own[i + 1]) vaultPath = own[++i];
    else if (a === '--vault-dir' && own[i + 1]) vaultDir = own[++i];
    else if (a === '--session' && own[i + 1]) sessionId = own[++i];
    else if (a === '--fail-open') failClosed = false;
    else if (a === '--fail-closed') failClosed = true;
    else if (a === '--no-business') forceBusiness = false;
  }

  if (!vaultPath && vaultDir) {
    vaultPath = path.join(vaultDir, `${safeSessionKey(sessionId)}.json`);
  }
  return { vaultPath, sessionId, failClosed, forceBusiness, cmd: cmdArgs[0] || '', args: cmdArgs.slice(1) };
}

function runCli() {
  const cfg = parseCliArgs(process.argv.slice(2));
  if (!cfg.cmd) {
    process.stderr.write(
      'Usage: node privacy-mcp-wrapper.mjs --vault <vault.json> [--fail-closed] -- <mcp-cmd> [args...]\n',
    );
    process.exit(2);
  }
  const vault = new PrivacyVault(cfg.vaultPath || null, cfg.sessionId);
  const child = spawn(cfg.cmd, cfg.args, {
    stdio: ['pipe', 'pipe', 'inherit'],
    windowsHide: true,
  });

  wireMcpProxy({
    clientIn: process.stdin,
    clientOut: process.stdout,
    serverIn: child.stdin,
    serverOut: child.stdout,
    vault,
    failClosed: cfg.failClosed,
    forceBusiness: cfg.forceBusiness,
  });

  process.stdin.on('end', () => {
    try { child.stdin.end(); } catch {}
  });
  child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    process.exit(code ?? 0);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
