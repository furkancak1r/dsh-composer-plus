#!/usr/bin/env node
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PrivacyVault, safeSessionKey } from './privacy.mjs';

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
    nextParams.arguments = mapStringsDeep(nextParams.arguments, (s) => vault.unmask(s));
  }
  return { ...msg, params: nextParams };
}

export function transformMcpOutbound(msg, vault, { failClosed = true, forceBusiness = true } = {}) {
  if (!msg || typeof msg !== 'object' || !msg.result || typeof msg.result !== 'object') return msg;
  const res = msg.result;
  const hasContent = Array.isArray(res.content);
  const hasStructured = res.structuredContent !== undefined;
  if (!hasContent && !hasStructured) return msg;

  try {
    vault.load();
    const nextRes = { ...res };
    let mutated = false;

    if (hasContent) {
      const nextContent = [];
      for (const block of res.content) {
        if (!block || typeof block !== 'object') {
          nextContent.push(block);
          continue;
        }
        if (block.type === 'text' && typeof block.text === 'string') {
          const masked = vault.mask(block.text, { forceBusiness, noSave: true });
          if (masked.mappings.length) mutated = true;
          nextContent.push({ ...block, text: masked.maskedText });
        } else if (block.type === 'image') {
          if (failClosed) {
            return {
              jsonrpc: msg.jsonrpc || '2.0',
              id: msg.id ?? null,
              error: {
                code: -32099,
                message: 'Privacy Shield blocked unmasked MCP image response (fail-closed)',
              },
            };
          }
          nextContent.push(block);
        } else {
          nextContent.push(block);
        }
      }
      nextRes.content = nextContent;
    }

    if (hasStructured) {
      nextRes.structuredContent = mapStringsDeep(res.structuredContent, (s) => {
        const m = vault.mask(s, { forceBusiness, noSave: true });
        if (m.mappings.length) mutated = true;
        return m.maskedText;
      });
    }

    if (mutated) vault.save();
    return { ...msg, result: nextRes };
  } catch (err) {
    if (failClosed) {
      return {
        jsonrpc: msg.jsonrpc || '2.0',
        id: msg.id ?? null,
        error: {
          code: -32099,
          message: `Privacy Shield failed closed on MCP response: ${err?.message || err}`,
        },
      };
    }
    return msg;
  }
}

function attachLineReader(stream, onLine) {
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buf += chunk;
    let idx = buf.indexOf('\n');
    while (idx !== -1) {
      const line = buf.slice(0, idx).replace(/\r$/, '');
      buf = buf.slice(idx + 1);
      if (line.trim()) onLine(line);
      idx = buf.indexOf('\n');
    }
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
      serverIn.write(`${line}\n`);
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
