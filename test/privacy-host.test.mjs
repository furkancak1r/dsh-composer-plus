import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PRIVACY_PATH, installPrivacy, predictNext, completeTyping, improvePrompt } from '../index.js';

function makeMockCtx({ attachments, currentAgent } = {}) {
  const routes = new Map();
  const listeners = new Map();
  const effects = [];
  const addListener = (evt, fn) => {
    if (!listeners.has(evt)) listeners.set(evt, []);
    listeners.get(evt).push(fn);
    return () => {
      const arr = listeners.get(evt);
      if (!arr) return;
      const idx = arr.indexOf(fn);
      if (idx >= 0) arr.splice(idx, 1);
    };
  };
  const ctx = {
    connection: {
      fetch: {
        register(def) {
          routes.set(def.path, def);
        },
      },
    },
    on: addListener,
    inject(_deps, setup) {
      const subOffs = [];
      const sub = {
        on(evt, fn) {
          const off = addListener(evt, fn);
          subOffs.push(off);
          return off;
        },
      };
      const res = setup(sub);
      return {
        dispose() {
          res?.dispose?.();
          for (const off of subOffs) off();
        },
      };
    },
    effect(fn) {
      const cleanup = fn();
      if (typeof cleanup === 'function') effects.push(cleanup);
    },
    get(name) {
      if (name === 'attachments') return attachments;
      if (name === 'agents') return { current: () => currentAgent };
      return undefined;
    },
  };

  async function callRoute(method, queryOrBody) {
    const def = routes.get(PRIVACY_PATH);
    assert.ok(def, 'PRIVACY_PATH registered');
    if (method === 'GET') {
      const q = queryOrBody ? `?${queryOrBody}` : '';
      const res = await def.fetch(new Request(`http://local${PRIVACY_PATH}${q}`, { method: 'GET' }));
      return { status: res.status, body: await res.json() };
    }
    const res = await def.fetch(
      new Request(`http://local${PRIVACY_PATH}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(queryOrBody),
      }),
    );
    return { status: res.status, body: await res.json() };
  }

  async function runWaterfall(evt, args, terminal) {
    const fns = [...(listeners.get(evt) || [])];
    let i = 0;
    const next = () => {
      if (i < fns.length) {
        const fn = fns[i++];
        return fn(...args, next);
      }
      return terminal();
    };
    return next();
  }

  return {
    ctx,
    listeners,
    callRoute,
    runWaterfall,
    dispose: () => { for (const f of effects) f(); },
  };
}

function makeFakeSidecar({ configured = true, healthy = true, failDetect = false, failImage = false } = {}) {
  const state = { configured, healthy, failDetect, failImage, disposed: false };
  return {
    state,
    configure() {},
    isConfigured: () => state.configured,
    status: () => ({ configured: state.configured, running: state.healthy, healthy: state.healthy, lastError: state.healthy ? '' : 'offline' }),
    async health() { return { ok: state.healthy, nerReady: state.healthy, ocrReady: state.healthy, error: state.healthy ? '' : 'offline' }; },
    async detect(text) {
      if (state.failDetect) throw new Error('sidecar detect crashed');
      const idx = text.indexOf('Caner Demir');
      return idx >= 0 ? [{ start: idx, end: idx + 11, label: 'PERSON', text: 'Caner Demir', suffix: '', source: 'mock-ner' }] : [];
    },
    async maskImage() {
      if (state.failImage) throw new Error('OCR failed');
      return {
        ok: true,
        maskedBase64: Buffer.from('MASKED_PNG_BYTES').toString('base64'),
        mimeType: 'image/png',
        mappings: [{ label: 'PERSON', original: 'DENİZ KAYA', fake: 'MERVE AYDIN' }],
        redactionCount: 1,
        warnings: [],
        elapsedMs: 15,
      };
    },
    async restart() { state.healthy = true; return this.health(); },
    async install() { state.configured = true; state.healthy = true; const health = await this.health(); return { ok: true, pythonBin: '/tmp/installed-privacy/bin/python3', modelDir: '/tmp/installed-privacy', health }; },
    dispose() { state.disposed = true; },
  };
}

test('installPrivacy: default off, toggle on/off, pre-step text & image masking, and fail-closed reject', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-host-'));
  const stored = new Map([['raw-img-1', { data: Uint8Array.from(Buffer.from('RAW_PNG')), attachment: { id: 'raw-img-1', mediaType: 'image/png', name: 'sap.png' } }]]);
  let savedCount = 0;
  const attachments = {
    async readImage(ref) { return stored.get(ref.id); },
    async saveImage(input) {
      const id = `masked-img-${++savedCount}`;
      const ref = { id, mediaType: input.mediaType, name: input.name };
      stored.set(id, { data: input.data, attachment: ref });
      return ref;
    },
  };
  const sidecar = makeFakeSidecar();
  const host = makeMockCtx({ attachments });
  const privacy = installPrivacy(host.ctx, home, undefined, { sidecar });
  await privacy.ready;

  try {
    // 1. Default OFF
    const init = await host.callRoute('GET');
    assert.equal(init.status, 200);
    assert.equal(init.body.on, false);
    assert.equal(init.body.failClosed, true);
    assert.equal(host.listeners.get('agent/pre-step')?.length ?? 0, 0);

    // 2. Switch ON
    const onRes = await host.callRoute('POST', { on: true });
    assert.equal(onRes.status, 200);
    assert.equal(onRes.body.on, true);
    assert.equal(host.listeners.get('agent/pre-step')?.length, 1);

    // 3. agent/pre-step masks text + image and stores image mapping into vault
    const session = { id: 'chat-a', header: { id: 'chat-a', cwd: home } };
    const step = await host.runWaterfall(
      'agent/pre-step',
      [{ agent: { id: 'chat-a', session }, messages: [], turn: 1, step: 1 }],
      async () => ({
        kind: 'enter',
        messages: [{
          id: 'm1',
          role: 'user',
          content: [
            { type: 'text', text: 'Sayın Ahmet Yılmaz, SAP Ürün Kodu: XX11.9988776655 kontrol et.' },
            { type: 'image', attachment: { id: 'raw-img-1', mediaType: 'image/png', name: 'sap.png' } },
          ],
        }],
      }),
    );
    assert.equal(step.kind, 'enter');
    const maskedText = step.messages[0].content[0].text;
    assert.ok(!maskedText.includes('Ahmet Yılmaz'));
    assert.ok(!maskedText.includes('XX11.9988776655'));
    assert.equal(step.messages[0].content[1].attachment.id, 'masked-img-1');
    // Vault immediately knows DENİZ KAYA -> MERVE AYDIN from the screenshot!
    assert.equal(privacy.unmask('chat-a', 'MERVE AYDIN siparişi onayladı.'), 'DENİZ KAYA siparişi onayladı.');

    // 4. Fail-closed on image when OCR sidecar fails -> { kind: 'reject' }
    sidecar.state.failImage = true;
    const rej = await host.runWaterfall(
      'agent/pre-step',
      [{ agent: { id: 'chat-a', session }, messages: [], turn: 2, step: 1 }],
      async () => ({
        kind: 'enter',
        messages: [{
          id: 'm2',
          role: 'user',
          content: [{ type: 'image', data: Buffer.from('NEW_RAW').toString('base64'), mediaType: 'image/png' }],
        }],
      }),
    );
    assert.deepEqual(rej, { kind: 'reject' });
    const chatState = await host.callRoute('GET', 'sessionId=chat-a');
    assert.ok(chatState.body.lastBlock?.reason.includes('image OCR masking failed'));

    // 5. Switching OFF disposes active hooks and sidecar
    const offRes = await host.callRoute('POST', { on: false });
    assert.equal(offRes.body.on, false);
    assert.equal(host.listeners.get('agent/pre-step')?.length ?? 0, 0);
    assert.equal(sidecar.state.disposed, true);
  } finally {
    host.dispose();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('installPrivacy: MCP/built-in tools/post-execute, PTC value masking, vault lockout, system-prompt, subagents & llm/stream kill-switch', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-host2-'));
  const sidecar = makeFakeSidecar();
  const rootSession = { id: 'root-1', header: { id: 'root-1', cwd: home } };
  const subSession = { id: 'sub-99', header: { id: 'sub-99', cwd: home, parentSession: 'root-1' } };
  const host = makeMockCtx({ currentAgent: { id: 'root-1', session: rootSession } });
  const privacy = installPrivacy(host.ctx, home, undefined, { sidecar });
  await privacy.ready;

  try {
    // Vault file-tool lockout works EVEN WHILE privacyShield is OFF!
    const vaultFile = path.join(privacy.vaultDir, 'root-1.json');
    const denyRes = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'read', arguments: { file_path: vaultFile }, agent: { id: 'root-1', session: rootSession } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(denyRes.kind, 'deny');
    assert.ok(denyRes.reason.includes('Privacy Shield'));

    const denyGrep = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'grep', arguments: { path: privacy.vaultDir }, agent: { id: 'root-1', session: rootSession } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(denyGrep.kind, 'deny');

    // Normal project file and ancestor HOME grep are allowed while Privacy Shield is OFF and no vault exists
    const allowRes = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'read', arguments: { file_path: path.join(home, 'README.md') }, agent: { id: 'root-1', session: rootSession } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(allowRes.kind, 'allow');

    const allowOffAncestorGrep = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'grep', arguments: { path: home }, agent: { id: 'root-1', session: rootSession } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(allowOffAncestorGrep.kind, 'allow');

    // Enable privacyShield
    await host.callRoute('POST', { on: true });

    // 1. MCP tool output (SAP dbhub) masked with forced business rules
    const mcpDecision = await host.runWaterfall(
      'tools/post-execute',
      [
        { name: 'mcp__sap__execute_sql', agent: { id: 'root-1', session: rootSession } },
        { isError: false, content: [{ type: 'text', text: '{"ItemCode":"XX11.9988776655","ItemName":"ATLAS V3 KASA","CardName":"Örnek Makine A.Ş.","E_Mail":"satis@ornekfirma.com.tr"}' }] },
      ],
      async () => ({ kind: 'accept' }),
    );
    assert.equal(mcpDecision.kind, 'accept');
    assert.equal(mcpDecision.value, undefined, 'must not set value when modifying content');
    const mcpOut = mcpDecision.content[0].text;
    assert.ok(!mcpOut.includes('XX11.9988776655'));
    assert.ok(!mcpOut.includes('ATLAS V3 KASA'));
    assert.ok(!mcpOut.includes('Örnek Makine'));
    assert.ok(!mcpOut.includes('satis@ornekfirma.com.tr'));

    // 2. Subagent inherits root vault! Same product code gets exact same fake
    const subDecision = await host.runWaterfall(
      'tools/post-execute',
      [
        { name: 'read', agent: { id: 'sub-99', session: subSession } },
        { isError: false },
      ],
      async () => ({ kind: 'accept', value: { item: 'SAP Ürün Kodu: XX11.9988776655' } }),
    );
    assert.equal(subDecision.kind, 'accept');
    assert.equal(subDecision.content, undefined, 'must not set content when modifying value');
    const expectedFake = privacy.vaults.get('root-1').snapshot().entries.find((e) => e.original === 'XX11.9988776655')?.fake;
    assert.ok(subDecision.value.item.includes(expectedFake));

    // 3. Fail-closed tool block when unmasked image arrives without sidecar
    sidecar.state.configured = false;
    const imgBlock = await host.runWaterfall(
      'tools/post-execute',
      [
        { name: 'read_image', agent: { id: 'root-1', session: rootSession } },
        { isError: false, content: [{ type: 'image', data: 'RAW', mediaType: 'image/png' }] },
      ],
      async () => ({ kind: 'accept' }),
    );
    assert.equal(imgBlock.kind, 'block');
    assert.ok(imgBlock.feedback.includes('fail-closed'));

    // 4. system-prompt/assemble masks AGENTS.md/memory while preserving active cwd and complete sections
    const assembled = await host.runWaterfall(
      'system-prompt/assemble',
      [
        {},
        { session: rootSession },
      ],
      async () => ({
        sections: [
          { name: 'agents-md', order: 100, text: `Workspace is ${home}. Contact ahmet@ornekfirma.com.tr or Sayın Ahmet Yılmaz.` },
          { name: 'complete-sys', order: 1, complete: true, text: 'raw complete stays untouched' },
        ],
        contexts: [{ name: 'mem', text: 'IBAN TR33 0006 1005 1978 6457 8413 26' }],
        variables: { cwd: home, note: 'Yetkili: Mehmet Demir' },
      }),
    );
    assert.ok(assembled.sections[0].text.includes(home), 'cwd preserved');
    assert.ok(!assembled.sections[0].text.includes('ahmet@ornekfirma.com.tr'));
    assert.ok(!assembled.sections[0].text.includes('Ahmet Yılmaz'));
    assert.equal(assembled.sections[1].text, 'raw complete stays untouched');
    assert.ok(!assembled.contexts[0].text.includes('TR33 0006'));
    assert.equal(assembled.variables.cwd, home);
    assert.ok(!assembled.variables.note.includes('Mehmet Demir'));

    // 5. llm/stream universal egress auto-masking + fail-closed kill-switch
    let nextCalled = 0;
    const seenOptions = [];
    const runStream = async (options) => {
      const iter = await host.runWaterfall('llm/stream', [options], () => (async function* () {
        nextCalled++;
        seenOptions.push(structuredClone(options));
        yield { type: 'text-delta', text: 'ok' };
        yield { type: 'finish', reason: { kind: 'stop' } };
      })());
      const chunks = [];
      for await (const c of iter) chunks.push(c);
      return chunks;
    };

    // Unsealed images and non-text binary attachments (document/audio/video) are ALWAYS blocked WITHOUT calling next()
    const imgChunks = await runStream({
      messages: [{ role: 'user', content: [{ type: 'image', data: 'UNSEALED', mediaType: 'image/png' }] }],
    });
    assert.equal(nextCalled, 0, 'next() MUST NOT be called for unsealed image');
    assert.equal(imgChunks[0].reason.failure.code, 'PRIVACY_BLOCKED');

    const imgIdChunks = await runStream({
      messages: [{ role: 'user', content: [{ type: 'image', attachment: { attachmentId: 'raw-att-9', mediaType: 'image/png' } }] }],
    });
    assert.equal(nextCalled, 0, 'next() MUST NOT be called for unsealed attachmentId image');
    assert.equal(imgIdChunks[0].reason.failure.code, 'PRIVACY_BLOCKED');

    const docChunks = await runStream({
      messages: [{ role: 'user', content: [{ type: 'document', data: 'PDF_BYTES', mediaType: 'application/pdf' }] }],
    });
    assert.equal(nextCalled, 0, 'next() MUST NOT be called for unmasked document attachment');
    assert.equal(docChunks[0].reason.failure.code, 'PRIVACY_BLOCKED');

    // Check-only llm/stream kill-switch blocks raw TCKN/secret/email in system, reasoning, tool-call, or tool-result
    const sysLeak = await runStream({
      system: 'Helper context for ali@ornekfirma.com.tr',
      messages: [{ role: 'user', content: [{ type: 'text', text: 'clean' }] }],
    });
    assert.equal(nextCalled, 0, 'raw email in system prompt MUST be blocked');
    assert.equal(sysLeak[0].reason.failure.code, 'PRIVACY_BLOCKED');

    const msgLeak = await runStream({
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Raw TCKN 10000000146 leaked!' }] }],
    });
    assert.equal(nextCalled, 0, 'raw TCKN in user message MUST be blocked');
    assert.equal(msgLeak[0].reason.failure.code, 'PRIVACY_BLOCKED');

    const toolLeak = await runStream({
      messages: [{ role: 'assistant', content: [{ type: 'tool-call', name: 'lookup', arguments: { email: 'ali@ornekfirma.com.tr' } }] }],
    });
    assert.equal(nextCalled, 0, 'raw email in tool-call MUST be blocked');
    assert.equal(toolLeak[0].reason.failure.code, 'PRIVACY_BLOCKED');

    // Properly masked message passes through cleanly (and dsh FileBlock handle passes since bytes are never sent)
    const cleanChunks = await runStream({
      sessionId: 'root-1',
      messages: [{ role: 'user', content: [
        { type: 'text', text: `Check ${expectedFake} please.` },
        { type: 'file', name: 'notes.txt', path: '/tmp/notes.txt', size: 120 },
      ] }],
    });
    assert.equal(nextCalled, 1);
    assert.equal(cleanChunks[0].text, 'ok');

    // 6. engineMode: sidecar fail-closed kill-switch blocks llm/stream when sidecar is offline
    sidecar.state.healthy = false;
    await host.callRoute('POST', { engineMode: 'sidecar' });
    const offlineChunks = await runStream({
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Clean message while sidecar offline' }] }],
    });
    assert.equal(nextCalled, 1, 'next() MUST NOT be called when sidecar is offline in strict sidecar mode');
    assert.equal(offlineChunks[0].reason.failure.code, 'PRIVACY_BLOCKED');

    // Sidecar detect crash in agent/pre-step fails closed with { kind: 'reject' }
    sidecar.state.healthy = true;
    sidecar.state.failDetect = true;
    const crashStep = await host.runWaterfall(
      'agent/pre-step',
      [{ agent: { id: 'root-1', session: rootSession }, messages: [], turn: 5, step: 1 }],
      async () => ({
        kind: 'enter',
        messages: [{ id: 'm-crash', role: 'user', content: [{ type: 'text', text: 'Message while sidecar detect throws' }] }],
      }),
    );
    assert.deepEqual(crashStep, { kind: 'reject' });
    sidecar.state.failDetect = false;
    await host.callRoute('POST', { engineMode: 'builtin' });

    // 7. Preview, exclude, per-chat off, clearVault via PRIVACY_PATH
    const prev = await host.callRoute('POST', { action: 'preview', sessionId: 'root-1', text: 'SAP Ürün Kodu: XX22.77778888 test.' });
    assert.equal(prev.status, 200);
    assert.equal(prev.body.mappings.length, 1);
    assert.equal(prev.body.mappings[0].original, 'XX22.77778888');

    const ex = await host.callRoute('POST', { action: 'exclude', sessionId: 'root-1', term: 'XX22.77778888' });
    assert.equal(ex.status, 200);
    assert.ok(ex.body.vault.excludes.includes('xx22.77778888'));

    const prevAfter = await host.callRoute('POST', { action: 'preview', sessionId: 'root-1', text: 'SAP Ürün Kodu: XX22.77778888 test.' });
    assert.equal(prevAfter.body.mappings.length, 0);

    // Per-chat off disables masking for root-1 AND its subagent sub-99
    await host.callRoute('POST', { sessionId: 'root-1', off: true });
    assert.equal(privacy.isActiveFor('root-1'), false);
    assert.equal(privacy.isActiveFor('sub-99'), false);

    // deleteVault removes vault file from disk
    assert.equal(fs.existsSync(vaultFile), true);
    privacy.deleteVault('root-1');
    assert.equal(fs.existsSync(vaultFile), false);
  } finally {
    host.dispose();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('installPrivacy review hardening: cross-session isolation, prototype safety, vault lockout edge cases, strict route validation, and ephemeral completeTyping', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-priv-host3-'));
  const sidecar = makeFakeSidecar();
  const chatOffSession = { id: 'chat-off', header: { id: 'chat-off', cwd: home } };
  // Active UI chat is chat-off (which we will mark off); other chats MUST stay protected!
  const host = makeMockCtx({ currentAgent: { id: 'chat-off', session: chatOffSession } });
  const privacy = installPrivacy(host.ctx, home, undefined, { sidecar });
  await privacy.ready;

  try {
    await host.callRoute('POST', { on: true });
    await host.callRoute('POST', { sessionId: 'chat-off', off: true });

    // 1. Object.prototype keys ('toString', 'constructor') MUST NOT bypass isActiveFor
    assert.equal(privacy.isActiveFor('toString'), true);
    assert.equal(privacy.isActiveFor('constructor'), true);
    assert.equal(privacy.isActiveFor('chat-off'), false);
    assert.equal(privacy.isActiveFor('chat-on'), true);

    // 2. Cross-session isolation in llm/stream: agents.current() is chat-off, yet chat-on & sessionless helpers stay protected
    const captured = [];
    const runStream = async (options) => {
      const iter = await host.runWaterfall('llm/stream', [options], () => (async function* () {
        captured.push(structuredClone(options));
        yield { type: 'text-delta', text: 'ok' };
        yield { type: 'finish', reason: { kind: 'stop' } };
      })());
      const out = [];
      for await (const c of iter) out.push(c);
      return out;
    };
    const rChatOn = await runStream({
      sessionId: 'chat-on',
      messages: [{ role: 'user', content: [{ type: 'text', text: 'TCKN 10000000146 gizli' }] }],
    });
    assert.equal(rChatOn[0].reason.failure.code, 'PRIVACY_BLOCKED', 'chat-on must NOT inherit chat-off from agents.current()');
    assert.equal(captured.length, 0);

    const rHelper = await runStream({
      messages: [{ role: 'user', content: [{ type: 'text', text: 'TCKN 10000000146 background helper' }] }],
    });
    assert.equal(rHelper[0].reason.failure.code, 'PRIVACY_BLOCKED', 'sessionless helper must NOT inherit chat-off from agents.current()');
    assert.equal(captured.length, 0);

    // 3. Vault lockout: parent-dir grep, bare grep in home cwd, glob, apply_patch, and missing cwd with absolute path
    const parentGrep = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'grep', arguments: { path: home }, agent: { id: 'chat-on', session: { id: 'chat-on', header: { id: 'chat-on', cwd: home } } } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(parentGrep.kind, 'deny');

    const bareGrep = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'grep', arguments: { pattern: 'secret' }, agent: { id: 'chat-on', session: { id: 'chat-on', header: { id: 'chat-on', cwd: home } } } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(bareGrep.kind, 'deny');

    const globVault = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'glob', arguments: { path: privacy.vaultDir, pattern: '*.json' }, agent: { id: 'chat-on', session: { id: 'chat-on', header: { id: 'chat-on', cwd: home } } } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(globVault.kind, 'deny');

    const patchVault = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'apply_patch', arguments: { patch: '*** Update File: storages/dsh-composer-plus/privacy-vault/chat-on.json' }, agent: { id: 'chat-on', session: { id: 'chat-on', header: { id: 'chat-on', cwd: home } } } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(patchVault.kind, 'deny');

    const noCwdRead = await host.runWaterfall(
      'tools/pre-execute',
      [{ name: 'read', arguments: { file_path: path.join(privacy.vaultDir, 'chat-on.json') }, agent: { id: 'chat-on', session: { id: 'chat-on', header: { id: 'chat-on' } } } }],
      async () => ({ kind: 'allow' }),
    );
    assert.equal(noCwdRead.kind, 'deny');

    // 4. Strict PRIVACY_PATH validation rejects NUL bytes and bad types with 400; installSidecar runs installer
    assert.equal((await host.callRoute('POST', { sidecarPython: '/bin/py\0bad' })).status, 400);
    assert.equal((await host.callRoute('POST', { failClosed: 'no' })).status, 400);
    assert.equal((await host.callRoute('POST', { engineMode: 'magic' })).status, 400);
    sidecar.state.configured = false;
    sidecar.state.healthy = false;
    const instRes = await host.callRoute('POST', { action: 'installSidecar' });
    assert.equal(instRes.status, 200);
    assert.equal(instRes.body.ok, true);
    assert.equal(instRes.body.sidecar.configured, true);
    assert.equal(instRes.body.health.ok, true);

    // 5. Helpers (completeTyping, predictNext, improvePrompt) mask via ephemeral vault, unmask reply, pass through
    // llm/stream Strict mode via WeakMap WITHOUT setting opts.sessionId (never collides with AIProxy 409 session_busy),
    // and never pollute the persistent vault.
    const countBefore = privacy.vaults.get('chat-on', { reload: true }).snapshot().count;
    let helperSawPrompt = '';
    let helperSessionId = 'sentinel';
    const wrapStreamThroughHook = (handler) => ({
      config: {},
      stream(opts) {
        return {
          async *[Symbol.asyncIterator]() {
            const iter = await host.runWaterfall('llm/stream', [opts], () => handler(opts));
            for await (const chunk of iter) yield chunk;
          },
        };
      },
    });
    const completionRes = await completeTyping(
      {
        privacy,
        route: { provider: 'mock', model: 'mock-fast' },
        sessionQuery: {
          async observeSession() {
            return {
              header: { origin: 'user' },
              events: [{ type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Sayın Ahmet Yılmaz kaydını aç.' }] } }],
            };
          },
        },
        llm: {
          async prepareCall() {
            return wrapStreamThroughHook(async function* (opts) {
              helperSessionId = opts.sessionId;
              helperSawPrompt = opts.messages[0].content[0].text;
              const fakeMail = helperSawPrompt.match(/[\w.-]+@[\w.-]+\.test/)?.[0] || 'demo@ornek.test';
              yield { type: 'text-delta', text: `${fakeMail} adresine (${fakeMail}) gönder` };
              yield { type: 'finish', reason: { kind: 'stop' } };
            });
          },
        },
      },
      'chat-on',
      'Maili ahmet@ornekfirma.com.tr',
    );
    assert.equal(helperSessionId, undefined, 'completeTyping MUST NOT set sessionId on LLM request (prevents AIProxy 409 session_busy)');
    assert.ok(!helperSawPrompt.includes('Ahmet Yılmaz'), 'helper prompt must not contain raw person name');
    assert.ok(!helperSawPrompt.includes('ahmet@ornekfirma.com.tr'), 'helper prompt must not contain raw email');
    assert.ok(completionRes.completion.includes('ahmet@ornekfirma.com.tr'), 'helper completion must unmask back to real email');
    assert.equal(privacy.vaults.get('chat-on', { reload: true }).snapshot().count, countBefore, 'ephemeral helper must NOT pollute persistent vault');

    // predictNext: passes llm/stream Strict mode for ephemeral fakes without setting sessionId
    let predictSessionId = 'sentinel';
    let predictSawPrompt = '';
    const predictRes = await predictNext(
      {
        privacy,
        route: { provider: 'mock', model: 'mock-fast' },
        sessionQuery: {
          async observeSession() {
            return {
              header: { origin: 'user' },
              events: [
                { seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'IBAN TR33 0006 1005 1978 6457 8413 26 için dekont hazır mı?' }] } },
                { seq: 2, type: 'assistant/message', data: { message: { role: 'assistant', content: [{ type: 'text', text: 'Hazır, gönderebilirsiniz.' }] } } },
                { seq: 3, type: 'turn/end', data: { reason: { kind: 'completed' } } },
              ],
            };
          },
        },
        llm: {
          async prepareCall() {
            return wrapStreamThroughHook(async function* (opts) {
              predictSessionId = opts.sessionId;
              predictSawPrompt = opts.messages[0].content[0].text;
              const fakeIban = predictSawPrompt.match(/TR\d{2}(?:\s?\d{4}){5}\s?\d{2}/)?.[0] || 'TR00';
              yield { type: 'text-delta', text: `${fakeIban} dekontunu kontrol et` };
              yield { type: 'finish', reason: { kind: 'stop' } };
            });
          },
        },
      },
      'chat-on',
      3,
    );
    assert.equal(predictSessionId, undefined, 'predictNext MUST NOT set sessionId on LLM request');
    assert.ok(!predictSawPrompt.includes('1978 6457'), 'predictNext must mask IBAN before sending');
    assert.ok(predictRes.text.includes('TR33 0006 1005 1978 6457 8413 26'), 'predictNext must unmask IBAN in suggestion');

    // improvePrompt: passes llm/stream Strict mode for ephemeral fakes without setting sessionId
    let improveSessionId = 'sentinel';
    let improveSawPrompt = '';
    const improveRes = await improvePrompt(
      {
        privacy,
        pickRoute: async () => ({ provider: 'mock', model: 'mock-fast' }),
        sessionQuery: {
          async observeSession() {
            return { header: { origin: 'user', cwd: home }, events: [] };
          },
        },
        llm: {
          async prepareCall() {
            return wrapStreamThroughHook(async function* (opts) {
              improveSessionId = opts.sessionId;
              improveSawPrompt = opts.messages[0].content[0].text;
              const fakeMail = improveSawPrompt.match(/[\w.-]+@[\w.-]+\.test/)?.[0] || 'demo@ornek.test';
              yield { type: 'text-delta', text: `Send status update to ${fakeMail}` };
              yield { type: 'finish', reason: { kind: 'stop' } };
            });
          },
        },
      },
      'chat-on',
      'ali@ornekfirma.com.tr adresine durum yaz',
    );
    assert.equal(improveSessionId, undefined, 'improvePrompt MUST NOT set sessionId on LLM request');
    assert.ok(!improveSawPrompt.includes('ali@ornekfirma.com.tr'), 'improvePrompt must mask email before sending');
    assert.ok(improveRes.improved.includes('ali@ornekfirma.com.tr'), 'improvePrompt must unmask email in reply');

    // chat-off helper call: bypasses Strict mode via WeakMap markHelper WITHOUT setting sessionId
    let chatOffSessionId = 'sentinel';
    const chatOffRes = await completeTyping(
      {
        privacy,
        route: { provider: 'mock', model: 'mock-fast' },
        sessionQuery: {
          async observeSession() { return { header: { origin: 'user' }, events: [] }; },
        },
        llm: {
          async prepareCall() {
            return wrapStreamThroughHook(async function* (opts) {
              chatOffSessionId = opts.sessionId;
              yield { type: 'text-delta', text: 'ali@ornekfirma.com.tr için gönder' };
              yield { type: 'finish', reason: { kind: 'stop' } };
            });
          },
        },
      },
      'chat-off',
      'Mail ali@ornekfirma.com.tr',
    );
    assert.equal(chatOffSessionId, undefined, 'chat-off helper MUST NOT set sessionId');
    assert.ok(chatOffRes.completion.includes('için gönder'));

    // 6. 16 simultaneous active chats x 40 deeply-frozen messages x 5 rounds: stays fast & zero stale-cache leaks
    const deepFreeze = (obj) => {
      if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
        Object.freeze(obj);
        for (const v of Object.values(obj)) deepFreeze(v);
      }
      return obj;
    };
    const chatHistories = Array.from({ length: 16 }, (_, ci) => {
      const sid = `parallel-chat-${ci}`;
      const msgs = Array.from({ length: 40 }, (_, mi) => deepFreeze({
        role: mi % 2 === 0 ? 'user' : 'assistant',
        content: [{ type: 'text', text: `Sohbet ${ci} adım ${mi}: PRD-100${mi} incelendi, teknik metrikler normal, 240 satır kod okundu.` }],
      }));
      return { sid, msgs };
    });

    const tStart = performance.now();
    let maxStepMs = 0;
    for (let round = 0; round < 5; round++) {
      await Promise.all(chatHistories.map(async ({ sid, msgs }) => {
        const s0 = performance.now();
        const chunks = await runStream({
          sessionId: sid,
          system: `System prompt for ${sid}: workspace active.`,
          messages: msgs,
        });
        const dt = performance.now() - s0;
        if (dt > maxStepMs) maxStepMs = dt;
        assert.equal(chunks[0].text, 'ok');
      }));
    }
    const totalMs = performance.now() - tStart;
    assert.ok(totalMs < 600, `16 concurrent 40-msg chats x 5 rounds took ${totalMs.toFixed(1)}ms (budget 600ms)`);
    assert.ok(maxStepMs < 150, `max single llm/stream step took ${maxStepMs.toFixed(1)}ms (budget 150ms)`);

    // Injecting raw TCKN as turn 41 MUST still be caught immediately (cache never hides new leaks)
    const injected = await runStream({
      sessionId: 'parallel-chat-0',
      messages: [
        ...chatHistories[0].msgs,
        deepFreeze({ role: 'user', content: [{ type: 'text', text: 'Yeni satır TCKN 10000000146 sızıntı!' }] }),
      ],
    });
    assert.equal(injected[0].reason.failure.code, 'PRIVACY_BLOCKED');
  } finally {
    host.dispose();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('privacy selects an installed engine automatically and persists fail-closed protection', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-privacy-auto-'));
  const sidecar = makeFakeSidecar({ configured: false });
  const host = makeMockCtx();
  const privacy = installPrivacy(host.ctx, home, undefined, { sidecar });
  await privacy.ready;
  try {
    await host.callRoute('POST', { on: true });
    assert.equal((await host.callRoute('GET')).body.engineMode, 'builtin');
    assert.equal((await privacy.maskText('auto-chat', 'Contact alex@acme-example.com')).ok, true);
    await host.callRoute('POST', { sidecarPython: '/missing/old-python' });
    const install = await host.callRoute('POST', { action: 'installSidecar' });
    const saved = JSON.parse(fs.readFileSync(path.join(home, 'storages/dsh-composer-plus/privacy.json')));
    assert.equal(saved.sidecarPython, '/tmp/installed-privacy/bin/python3', 'installer replaces and persists obsolete interpreter');
    assert.equal(saved.sidecarDir, '/tmp/installed-privacy');
    assert.equal(install.body.engineMode, 'sidecar', 'install immediately enables the engine');
    assert.equal(JSON.parse(fs.readFileSync(path.join(home, 'storages/dsh-composer-plus/privacy.json'))).engineMode, 'sidecar');
    const text = await privacy.maskText('auto-chat', 'Caner Demir joined the meeting');
    assert.ok(text.ok && !text.maskedText.includes('Caner Demir'), 'automatic mode actually uses NER');
    sidecar.state.configured = false;
    sidecar.state.failDetect = true;
    assert.equal((await privacy.maskText('auto-chat', 'Caner Demir joined again')).blocked, true, 'lost installed engine must not silently downgrade');
  } finally { host.dispose(); fs.rmSync(home, { recursive: true, force: true }); }

  const migratedHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-privacy-auto-existing-'));
  const file = path.join(migratedHome, 'privacy.json');
  fs.writeFileSync(file, JSON.stringify({ on: true, engineMode: 'builtin' }));
  const migratedSidecar = makeFakeSidecar();
  const migratedHost = makeMockCtx();
  const migrated = installPrivacy(migratedHost.ctx, migratedHome, file, { sidecar: migratedSidecar });
  await migrated.ready;
  try {
    assert.equal((await migratedHost.callRoute('GET')).body.engineMode, 'sidecar');
    assert.equal(JSON.parse(fs.readFileSync(file)).engineMode, 'sidecar', 'existing builtin preference upgrades automatically');
    const text = await migrated.maskText('migrated-chat', 'Caner Demir joined the meeting');
    assert.ok(text.ok && !text.maskedText.includes('Caner Demir'));
  } finally { migratedHost.dispose(); fs.rmSync(migratedHome, { recursive: true, force: true }); }
});


test('Send unmasked approves only exact user text in one chat, persists, and retains Strict attachment checks', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-privacy-plain-'));
  const raw = 'Contact alex@acme-example.com about the demo.';
  let host = makeMockCtx();
  let privacy = installPrivacy(host.ctx, home, undefined, { sidecar: makeFakeSidecar({ configured: false }) });
  const step = async (sessionId, text, role = 'user') => host.runWaterfall('agent/pre-step', [{ agent: { session: { id: sessionId } } }], async () => ({ kind: 'enter', messages: [{ role, content: [{ type: 'text', text }] }] }));
  const stream = async (sessionId, content, system = '') => {
    const chunks = [];
    const iter = await host.runWaterfall('llm/stream', [{ sessionId, system, messages: [{ role: 'user', content }] }], () => (async function* () { yield { type: 'text-delta', text: 'OK' }; })());
    for await (const chunk of iter) chunks.push(chunk);
    return chunks;
  };
  try {
    await privacy.ready;
    await host.callRoute('POST', { on: true });
    assert.notEqual((await step('plain-chat', raw)).messages[0].content[0].text, raw);
    for (const text of ['', '   ', 42, 'x'.repeat(200001)]) assert.equal((await host.callRoute('POST', { action: 'sendPlain', sessionId: 'plain-chat', text })).status, 400);
    assert.equal((await host.callRoute('POST', { action: 'sendPlain', sessionId: 'plain-chat', text: raw })).status, 200);
    assert.equal((await step('plain-chat', raw)).messages[0].content[0].text, raw);
    assert.notEqual((await step('other-chat', raw)).messages[0].content[0].text, raw, 'other chat stays protected');
    assert.notEqual((await step('plain-chat', raw + ' Another sentence.')).messages[0].content[0].text, raw + ' Another sentence.', 'approval is not a term-wide exemption');
    assert.notEqual((await step('plain-chat', raw, 'assistant')).messages[0].content[0].text, raw, 'only user text is approved');
    assert.notEqual((await privacy.maskText('plain-chat', raw)).maskedText, raw, 'helper/tool/system paths stay protected');
    const parts = [{ type: 'text', text: raw }];
    assert.equal((await stream('plain-chat', parts))[0].text, 'OK', 'final Strict check permits approved user text');
    assert.equal((await stream('other-chat', parts))[0].reason.failure.code, 'PRIVACY_BLOCKED');
    assert.equal((await stream('plain-chat', parts, raw))[0].reason.failure.code, 'PRIVACY_BLOCKED', 'same raw system text is not approved');
    assert.equal((await stream('plain-chat', [...parts, { type: 'image', data: 'RAW', mimeType: 'image/png' }]))[0].reason.failure.code, 'PRIVACY_BLOCKED', 'text approval never approves attachments');
    host.dispose();
    host = makeMockCtx();
    privacy = installPrivacy(host.ctx, home, undefined, { sidecar: makeFakeSidecar({ configured: false }) });
    await privacy.ready;
    assert.equal((await step('plain-chat', raw)).messages[0].content[0].text, raw, 'approval survives restart for unchanged history');
    assert.equal((await stream('plain-chat', parts))[0].text, 'OK');
  } finally { host.dispose(); fs.rmSync(home, { recursive: true, force: true }); }
});
