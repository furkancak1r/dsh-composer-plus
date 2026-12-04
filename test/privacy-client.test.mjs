// Privacy shield, client half: Turkish-aware atomic unmasking, Settings panel, per-chat header controls,
// pre-send preview sink with 1-click exclude & fail-closed block, and scoped live DOM + clipboard unmasking.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const src = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
let mod;
globalThis.window = {
  __ModuleLoader__: { load: (m) => { mod = m; } },
  addEventListener() {},
  removeEventListener() {},
  getSelection: () => null,
};
globalThis.document = {
  visibilityState: 'visible',
  hasFocus: () => true,
  addEventListener() {},
  removeEventListener() {},
  querySelector: () => null,
};

const ANCHOR = '/** Feature switches, in Settings order.';
assert.ok(src.includes(ANCHOR));
eval(src.replace(
  ANCHOR,
  `globalThis.__priv = { privacyUnmask, compilePrivacyUnmask, createPrivacyChats, installPrivacySink, restorePrivacySink, syncPrivacyFlowDom, PrivacyHeaderControls, PrivacyDock, PrivacyPanel };\n    ${ANCHOR}`,
));

let cur;
const React = {
  Fragment: 'F',
  createElement: (t, p, ...c) => ({ t, p: p ?? {}, c }),
  useState: (v) => {
    const i = cur.si++;
    const s = cur.state;
    if (!(i in s)) s[i] = typeof v === 'function' ? v() : v;
    return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }];
  },
  useRef: (v) => {
    const i = cur.ri++;
    return cur.refs[i] ??= { current: v };
  },
  useMemo: (fn) => fn(),
  useEffect: (f, deps) => { cur.effects.push([f, deps]); },
  useLayoutEffect: (f, deps) => { cur.effects.push([f, deps]); },
  useSyncExternalStore: (_sub, get) => get(),
};

const mount = (Comp, props) => {
  const inst = { state: [], refs: [], deps: [], cleanups: [] };
  const render = (nextProps = props) => {
    cur = inst;
    inst.si = 0;
    inst.ri = 0;
    inst.effects = [];
    const out = Comp(nextProps);
    inst.effects.forEach(([f, deps], i) => {
      if (inst.deps[i] !== undefined && Array.isArray(deps) && deps.every((d, j) => Object.is(d, inst.deps[i][j]))) return;
      inst.cleanups[i]?.();
      inst.cleanups[i] = f();
      inst.deps[i] = deps;
    });
    return out;
  };
  return { render, unmount: () => { for (const c of inst.cleanups) c?.(); } };
};

const findAll = (node, pred, out = []) => {
  if (!node || typeof node !== 'object') return out;
  if (pred(node)) out.push(node);
  for (const ch of node.c ?? []) findAll(ch, pred, out);
  return out;
};
const textOf = (n) => (n == null ? '' : typeof n === 'string' ? n : (n.c ?? []).map(textOf).join(''));

const plugin = mod.factory((n) => (n === 'react' ? React : n === '@deepseek-ai/dsh-client-ui-primitives' ? { Switch: 'Switch', Input: 'Input', Menu: 'Menu' } : {}));
const {
  privacyUnmask,
  compilePrivacyUnmask,
  createPrivacyChats,
  installPrivacySink,
  restorePrivacySink,
  syncPrivacyFlowDom,
  PrivacyHeaderControls,
  PrivacyDock,
  PrivacyPanel,
} = globalThis.__priv;

// Minimal fake DOM node helper for live unmask tests
function makeEl(tag, attrs = {}, kids = []) {
  const listeners = new Map();
  const node = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attrs: { ...attrs },
    kids: [],
    parentElement: null,
    get childNodes() { return node.kids; },
    append(...items) {
      for (const item of items) {
        item.parentElement = node;
        node.kids.push(item);
      }
    },
    matches(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        if (s.startsWith('[') && s.endsWith(']')) return s.slice(1, -1) in node.attrs;
        return node.tagName === s.toUpperCase();
      });
    },
    closest(sel) {
      for (let p = node; p; p = p.parentElement) if (p.matches(sel)) return p;
      return null;
    },
    querySelector(sel) {
      const walk = (n) => {
        for (const c of n.kids) {
          if (c.nodeType !== 1) continue;
          if (c.matches(sel)) return c;
          const found = walk(c);
          if (found) return found;
        }
        return null;
      };
      return walk(node);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, evt) {
      for (const fn of [...(listeners.get(type) ?? [])]) fn(evt);
    },
  };
  node.append(...kids);
  return node;
}
const makeText = (val) => ({ nodeType: 3, nodeValue: val, parentElement: null });

describe('Privacy shield client half', () => {
  it('unmasks Turkish names, suffixes, codes and preserves casing atomically', () => {
    const pairs = [
      ['kemal aydın', 'Ahmet Yılmaz'],
      ['kemal', 'Ahmet'],
      ['PR-882104', 'XX11.9988776655'],
      ['demo@ornek.test', 'ali@sirket.com.tr'],
    ];
    assert.equal(
      privacyUnmask("Kemal Aydın'ın siparişi PR-882104 için demo@ornek.test adresine KEMAL tarafından iletildi.", pairs),
      "Ahmet Yılmaz'ın siparişi XX11.9988776655 için ali@sirket.com.tr adresine AHMET tarafından iletildi.",
    );
    // Apostrophe-less Turkish suffixes match privacy.mjs UNMASK_SUFFIX_TAIL verbatim
    assert.equal(
      privacyUnmask('Kemalden, Kemalle ve Kemallerden haber var.', [['kemal', 'Ahmet']]),
      'Ahmetden, Ahmetle ve Ahmetlerden haber var.',
    );
    // Atomic single-pass: swapping A->B and B->C must not chain A->C.
    assert.equal(privacyUnmask('Alpha ve Beta', [['alpha', 'Beta'], ['beta', 'Gamma']]), 'Beta ve Gamma');
  });

  it('PrivacyPanel keeps protection toggles and one installer without manual engine or path choices', async () => {
    const posts = [];
    let snap = {
      on: true,
      failClosed: true,
      maskTools: true,
      maskSystemPrompt: true,
      previewBeforeSend: true,
      engineMode: 'builtin',
      sidecarPython: '',
      sidecarDir: '',
      sidecar: { configured: false, healthy: false },
    };
    const store = {
      subscribe: () => () => {},
      getSnapshot: () => snap,
      post: async (body) => {
        posts.push(body);
        if (body.action === 'installSidecar') {
          snap = { ...snap, sidecar: { configured: true, healthy: true }, health: { ok: true, nerReady: false, ocrReady: true } };
          return { ...snap, ok: true };
        }
        if (body.action === 'restartSidecar') {
          snap = { ...snap, sidecar: { configured: true, healthy: true }, health: { ok: true, nerReady: true, ocrReady: true } };
          return snap;
        }
        snap = { ...snap, ...body };
        return snap;
      },
    };
    const t = (k, p = {}) => (p.error ? `${k}:${p.error}` : k);
    const m = mount(PrivacyPanel, { store, t });
    let tree = m.render();

    // Unconfigured builtin mode shows calm notInstalled hint (never raw Python error) + 1-click Install button
    assert.ok(textOf(tree).includes('privacy.panel.notInstalled'));
    const installBtn = findAll(tree, (n) => n.p?.['data-composer-plus-privacy-install'] === '')[0];
    assert.ok(installBtn, 'Install OCR sidecar button is rendered');
    installBtn.p.onClick();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(posts.at(-1), { action: 'installSidecar' });
    tree = m.render();
    assert.ok(textOf(tree).includes('privacy.panel.sidecarReadyOcr'));

    const failCb = findAll(tree, (n) => n.p?.['data-composer-plus-privacy-failclosed'] === '')[0];
    assert.equal(failCb.p.checked, true);
    failCb.p.onChange();
    assert.deepEqual(posts.at(-1), { failClosed: false });

    for (const attr of ['engine', 'python', 'dir', 'save', 'check']) {
      assert.equal(findAll(tree, (n) => n.p?.[`data-composer-plus-privacy-${attr}`] !== undefined).length, 0, `${attr} is automatic, not a user choice`);
    }
    assert.equal(findAll(tree, (n) => n.p?.['data-composer-plus-privacy-install'] !== undefined).length, 0, 'healthy installed protection needs no setup button');
    m.unmount();
  });

  it('PrivacyHeaderControls shows per-chat toggle and What AI saw button, hidden for subagents', async () => {
    const calls = [];
    const chats = createPrivacyChats(async (init, query = '') => {
      const body = init?.body ? JSON.parse(init.body) : undefined;
      calls.push([query, body]);
      const chatOff = body?.off === true;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          on: true,
          chatOff,
          active: !chatOff,
          failClosed: true,
          count: 2,
          vault: { reverse: [['kemal', 'Ahmet'], ['PR-100', 'MM22.100']], entries: [] },
        }),
      };
    });
    const t = (k) => k;
    await chats.read('s1');

    // Hidden in subagent chat
    const sub = mount(PrivacyHeaderControls, { sessionId: 's1', chats, isSubagent: () => true, t });
    assert.equal(sub.render(), null);
    sub.unmount();

    // Visible in root chat
    const m = mount(PrivacyHeaderControls, { sessionId: 's1', chats, isSubagent: () => false, t });
    let tree = m.render();
    const toggleBtn = findAll(tree, (n) => n.p?.['data-composer-plus-privacy-toggle'] !== undefined)[0];
    const rawBtn = findAll(tree, (n) => n.p?.['data-composer-plus-privacy-raw'] !== undefined)[0];
    assert.ok(textOf(toggleBtn).includes('privacy.chat.on · 2'));
    assert.equal(textOf(rawBtn), 'privacy.raw.show');

    rawBtn.p.onClick();
    tree = m.render();
    assert.equal(chats.of('s1').rawView, true);
    assert.equal(textOf(findAll(tree, (n) => n.p?.['data-composer-plus-privacy-raw'] !== undefined)[0]), 'privacy.raw.hide');

    await toggleBtn.p.onClick();
    assert.equal(chats.of('s1').off, true);
    m.unmount();
  });

  it('pre-send preview sink passes clean text, pauses with 1-click exclude, blocks on fail-closed, and restores cleanly', async () => {
    const excludes = new Set();
    const authorized = [];
    let plainFailure = false;
    let onPlain = () => {};
    let failNext = false;
    const chats = createPrivacyChats(async (init, query = '') => {
      const body = init?.body ? JSON.parse(init.body) : undefined;
      if (failNext) return { ok: true, status: 200, json: async () => ({ ok: false, blocked: true, failClosed: true, error: 'sidecar down' }) };
      if (body?.action === 'sendPlain') {
        onPlain();
        if (plainFailure) return { ok: false, status: 500, json: async () => ({ error: 'authorization failed' }) };
        authorized.push(body);
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      if (body?.action === 'exclude') {
        excludes.add(body.term.toLowerCase());
        return { ok: true, status: 200, json: async () => ({ on: true, chatOff: false, active: true, failClosed: true, count: 0, vault: { reverse: [], excludes: [...excludes] } }) };
      }
      if (body?.action === 'preview') {
        const hasFen = body.text.includes('LED El Feneri') && !excludes.has('led el feneri');
        const hasMail = body.text.includes('ali@firma.com') && !excludes.has('ali@firma.com');
        const mappings = [];
        if (hasFen) mappings.push({ label: 'PRODUCT_DESC', original: 'LED El Feneri', fake: 'Ürün-1' });
        if (hasMail) mappings.push({ label: 'EMAIL', original: 'ali@firma.com', fake: 'demo@ornek.test' });
        return { ok: true, status: 200, json: async () => ({ ok: true, maskedText: body.text, mappings, usedBusiness: hasFen }) };
      }
      return { ok: true, status: 200, json: async () => ({ on: true, chatOff: false, active: true, failClosed: true, previewBeforeSend: true, count: 0, vault: { reverse: [] } }) };
    });
    const privacySwitch = { getSnapshot: () => ({ on: true, failClosed: true, previewBeforeSend: true }), subscribe: () => () => {} };
    const sent = [];
    const original = async (text, ...rest) => { sent.push([text, ...rest]); return { kind: 'success' }; };
    const shell = { deps: { defaultSink: original } };
    const t = (k) => k;

    installPrivacySink('chat-1', shell, { chats, privacySwitch, t });
    assert.notEqual(shell.deps.defaultSink, original);

    // 1. Clean text passes immediately without preview bar
    const rClean = await shell.deps.defaultSink('Merhaba nasılsın?', [], 'prompt');
    assert.equal(rClean.kind, 'success');
    assert.equal(sent.length, 1);

    // 2. Sensitive text pauses for preview, user clicks Exclude on "LED El Feneri", then Send
    const pendingSend = shell.deps.defaultSink('LED El Feneri ve ali@firma.com', [], 'prompt');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(chats.of('chat-1').preview.mappings.length, 2);
    await chats.exclude('chat-1', 'LED El Feneri');
    assert.equal(chats.of('chat-1').preview.mappings.length, 1, 'excluded item disappears live from preview');
    assert.equal(chats.of('chat-1').preview.mappings[0].original, 'ali@firma.com');
    chats.of('chat-1').preview.proceed();
    const rSent = await pendingSend;
    assert.equal(rSent.kind, 'success');
    assert.equal(sent.length, 2);

    // 3. Cancel returns error so dsh keeps draft and does NOT call original sink
    const pendingCancel = shell.deps.defaultSink('ali@firma.com test', [], 'prompt');
    await new Promise((r) => setTimeout(r, 10));
    chats.of('chat-1').preview.cancel();
    const rCancel = await pendingCancel;
    assert.equal(rCancel.kind, 'error');
    assert.equal(sent.length, 2);

    // 4. Fail-closed blocks sending when preview fails
    failNext = true;
    const rBlocked = await shell.deps.defaultSink('ali@firma.com test', [], 'prompt');
    assert.equal(rBlocked.kind, 'error');
    assert.equal(rBlocked.text, 'sidecar down');
    assert.equal(sent.length, 2);
    failNext = false;

    // 4b. AbortSignal cancels pending preview cleanly
    const ac = new AbortController();
    const pendingAbort = shell.deps.defaultSink('ali@firma.com abort', [], 'prompt', ac.signal);
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(chats.of('chat-1').preview !== null);
    ac.abort();
    const rAborted = await pendingAbort;
    assert.equal(rAborted.kind, 'error');
    assert.equal(chats.of('chat-1').preview, null);

    // 4c. Double-submit cancels the earlier pending preview Promise instead of hanging it
    const firstPending = shell.deps.defaultSink('ali@firma.com first', [], 'prompt');
    await new Promise((r) => setTimeout(r, 10));
    const secondPending = shell.deps.defaultSink('ali@firma.com second', [], 'prompt');
    const rFirst = await firstPending;
    assert.equal(rFirst.kind, 'error');
    await new Promise((r) => setTimeout(r, 10));
    chats.of('chat-1').preview.proceed();
    const rSecond = await secondPending;
    assert.equal(rSecond.kind, 'success');
    assert.equal(sent.length, 3);

    // The explicit raw action authorizes before dispatch and preserves all original sink arguments.
    const pendingPlain = shell.deps.defaultSink('ali@firma.com raw', ['attachment-1'], 'prompt');
    await new Promise((r) => setTimeout(r, 10));
    chats.of('chat-1').preview.sendPlain();
    assert.equal((await pendingPlain).kind, 'success');
    assert.deepEqual(authorized.at(-1), { action: 'sendPlain', sessionId: 'chat-1', text: 'ali@firma.com raw' });
    assert.deepEqual(sent.at(-1).slice(0, 3), ['ali@firma.com raw', ['attachment-1'], 'prompt']);
    assert.equal(sent.length, 4);

    plainFailure = true;
    const pendingFailure = shell.deps.defaultSink('ali@firma.com failed', [], 'prompt');
    await new Promise((r) => setTimeout(r, 10));
    chats.of('chat-1').preview.sendPlain();
    assert.equal((await pendingFailure).kind, 'error');
    assert.equal(sent.length, 4, 'failed authorization never dispatches');
    plainFailure = false;

    const duringApproval = new AbortController();
    onPlain = () => duringApproval.abort();
    const pendingLateAbort = shell.deps.defaultSink('ali@firma.com late abort', [], 'prompt', duringApproval.signal);
    await new Promise((r) => setTimeout(r, 10));
    chats.of('chat-1').preview.sendPlain();
    assert.equal((await pendingLateAbort).kind, 'error');
    assert.equal(sent.length, 4, 'abort while authorizing never dispatches');

    // 5. Restore puts exact original sink back
    restorePrivacySink('chat-1');
    assert.equal(shell.deps.defaultSink, original);
  });

  it('PrivacyDock displays lastBlock.reason and lazily attaches to [data-chat-flow] with clean unmount revert', async () => {
    const chats = createPrivacyChats(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        on: true,
        chatOff: false,
        active: true,
        failClosed: true,
        previewBeforeSend: true,
        count: 1,
        lastBlock: { at: Date.now(), stage: 'llm/stream', reason: 'OCR sidecar offline; blocked' },
        vault: { reverse: [['kemal', 'Ahmet']], entries: [] },
      }),
    }));
    await chats.read('s-dock');
    const privacySwitch = { getSnapshot: () => ({ on: true, failClosed: true, previewBeforeSend: true }), subscribe: () => () => {} };
    const t = (k) => k;

    // Start with NO [data-chat-flow] mounted yet, then mount it after initial render
    let mountedFlow = null;
    const prevQuery = globalThis.document.querySelector;
    globalThis.document.querySelector = (sel) => (sel === '[data-chat-flow]' ? mountedFlow : null);
    let sinkInstalls = 0;
    const m = mount(PrivacyDock, {
      sessionId: 's-dock',
      chats,
      privacySwitch,
      ensureSink: () => { sinkInstalls++; },
      restoreSink: () => {},
      isSubagent: () => false,
      sessionStatus: null,
      t,
    });
    try {
      const tree = m.render();
      const alertNode = findAll(tree, (n) => n.p?.['data-composer-plus-privacy-block'] === '')[0];
      assert.ok(alertNode, 'block alert is rendered');
      assert.ok(textOf(alertNode).includes('OCR sidecar offline; blocked'), 'renders Host lastBlock.reason');
      assert.equal(sinkInstalls, 1);

      // Re-rendering with previewBeforeSend changed MUST NOT re-install/stack the sink
      m.render();
      assert.equal(sinkInstalls, 1);

      let rawClicks = 0;
      chats.openPreview('s-dock', { text: 'alex@acme-example.com', mappings: [{ label: 'EMAIL', original: 'alex@acme-example.com', fake: 'demo@ornek.test' }], sendPlain: () => rawClicks++ });
      const previewTree = m.render();
      const rawButton = findAll(previewTree, (n) => n.p?.['data-composer-plus-privacy-send-plain'] === '')[0];
      assert.equal(textOf(rawButton), 'privacy.preview.sendPlain');
      assert.equal(findAll(previewTree, (n) => n.p?.['data-composer-plus-privacy-cancel'] !== undefined).length, 0);
      rawButton.p.onClick();
      assert.equal(rawClicks, 1);
      chats.closePreview('s-dock');

      // Lazily mount [data-chat-flow] after render; interval watch attaches and unmasks it
      const msgNode = makeText('Kemalden mesaj var');
      mountedFlow = makeEl('div', { 'data-chat-flow': '' }, [makeEl('p', {}, [msgNode])]);
      await new Promise((r) => setTimeout(r, 560));
      assert.equal(msgNode.nodeValue, 'Ahmetden mesaj var');

      // Unmount reverts DOM back to masked text
      m.unmount();
      assert.equal(msgNode.nodeValue, 'Kemalden mesaj var');
    } finally {
      globalThis.document.querySelector = prevQuery;
    }
  });

  it('syncPrivacyFlowDom skips unchanged nodes in O(1) and handles 500-message streaming without full-chat rescans', () => {
    const kids = [];
    for (let i = 0; i < 500; i++) {
      kids.push(makeEl('p', {}, [
        makeText(`Mesaj #${i}: normal teknik metin satırı.`),
        makeText(i % 5 === 0 ? `Kemal Aydın siparişi PR-${1000 + (i % 10)}` : `Sade satır ${i}`),
      ]));
    }
    const flow = makeEl('div', { 'data-chat-flow': '' }, kids);
    const originals = new WeakMap();
    const cleanState = new WeakMap();
    const baseMatcher = compilePrivacyUnmask([
      ['kemal aydın', 'Ahmet Yılmaz'],
      ...Array.from({ length: 10 }, (_, k) => [`PR-${1000 + k}`, `XX11.99000${k}`]),
    ]);
    let replaceCalls = 0;
    const countedMatcher = {
      replace(txt) {
        replaceCalls++;
        return baseMatcher.replace(txt);
      },
    };

    // 1. Initial mount sweeps all 1,000 text nodes once
    syncPrivacyFlowDom(flow, originals, countedMatcher, true, cleanState);
    assert.equal(replaceCalls, 1000);
    assert.equal(kids[0].kids[1].nodeValue, 'Ahmet Yılmaz siparişi XX11.990000');

    // 2. Repeated full sweep on unchanged chat runs ZERO regex replacements (O(1) WeakMap skip)
    replaceCalls = 0;
    syncPrivacyFlowDom(flow, originals, countedMatcher, true, cleanState);
    assert.equal(replaceCalls, 0, 'unchanged nodes must skip regex in O(1)');

    // 3. Streaming 200 token updates into ONLY the last text node touches ONLY that 1 node
    const lastText = kids[499].kids[0];
    const t0 = performance.now();
    for (let tok = 0; tok < 200; tok++) {
      lastText.nodeValue = `Akış cevabı token ${tok}: Kemal Aydın ve PR-1003 hazır.`;
      syncPrivacyFlowDom(lastText, originals, countedMatcher, true, cleanState);
    }
    const streamMs = performance.now() - t0;
    assert.equal(replaceCalls, 200, 'incremental dirty-node sync touches only the 1 streaming node');
    assert.equal(lastText.nodeValue, 'Akış cevabı token 199: Ahmet Yılmaz ve XX11.990003 hazır.');
    assert.ok(streamMs < 150, `200 streaming token unmasks took ${streamMs.toFixed(1)}ms (budget 150ms)`);
  });

  it('syncPrivacyFlowDom unmasks chat flow, skips composer/privacy-bar, and reverts cleanly on rawView or disable', () => {
    const msgText = makeText("Kemal Aydın'ın siparişi PR-882104");
    const composerText = makeText('Kemal Aydın taslak');
    const barText = makeText('Ahmet -> Kemal');
    const flow = makeEl('div', { 'data-chat-flow': '' }, [
      makeEl('p', {}, [msgText]),
      makeEl('div', { 'data-composer-input': '' }, [composerText]),
      makeEl('div', { 'data-composer-plus-privacy-bar': '' }, [barText]),
    ]);
    const originals = new WeakMap();
    const matcher = compilePrivacyUnmask([
      ['kemal aydın', 'Ahmet Yılmaz'],
      ['PR-882104', 'XX11.9988776655'],
    ]);

    // Show real values
    syncPrivacyFlowDom(flow, originals, matcher, true);
    assert.equal(msgText.nodeValue, "Ahmet Yılmaz'ın siparişi XX11.9988776655");
    assert.equal(composerText.nodeValue, 'Kemal Aydın taslak', 'composer input is never touched');
    assert.equal(barText.nodeValue, 'Ahmet -> Kemal', 'privacy bar is never touched');

    // Toggle "What AI saw" (showReal = false) -> exact original restored
    syncPrivacyFlowDom(flow, originals, matcher, false);
    assert.equal(msgText.nodeValue, "Kemal Aydın'ın siparişi PR-882104");

    // Re-apply and test streaming overwrite by dsh
    syncPrivacyFlowDom(flow, originals, matcher, true);
    assert.equal(msgText.nodeValue, "Ahmet Yılmaz'ın siparişi XX11.9988776655");
    msgText.nodeValue = 'Yeni cevap: PR-882104 hazır.';
    syncPrivacyFlowDom(flow, originals, matcher, true);
    assert.equal(msgText.nodeValue, 'Yeni cevap: XX11.9988776655 hazır.');
    syncPrivacyFlowDom(flow, originals, null, false);
    assert.equal(msgText.nodeValue, 'Yeni cevap: PR-882104 hazır.');
  });

  it('registers privacyShield in plugin.apply only when switched on and unregisters cleanly when off', async () => {
    const live = new Map();
    let next = 0;
    let hostOn = false;
    globalThis.fetch = async (url, init) => {
      if (url.startsWith('/api/composer-plus.privacy')) {
        const body = init?.body ? JSON.parse(init.body) : undefined;
        if (typeof body?.on === 'boolean') hostOn = body.on;
        return { ok: true, status: 200, json: async () => ({ on: hostOn, failClosed: true, engineMode: 'builtin', maskTools: true, maskSystemPrompt: true, previewBeforeSend: true, sidecar: { configured: false, healthy: false } }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };
    const slots = {
      inject: (_n, f) => { const off = f(); return () => off(); },
      register: (o) => { const k = `${o.name}#${o.id ?? o.key}#${next++}`; live.set(k, o); return () => live.delete(k); },
    };
    const effects = [];
    plugin.apply({
      slots,
      configForms: { get: () => ({}) },
      effect: (f) => { effects.push(f()); },
      locale: { register: () => () => {}, bind: () => (k) => k, getLocale: () => ({ active: 'en', locales: [] }) },
      sessions: { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} } },
      inject: () => ({ dispose: () => {} }),
    });
    const ids = () => [...live.values()].map((o) => o.id ?? o.key);
    assert.ok(!ids().includes('privacy-chat') && !ids().includes('privacy-bar'), 'off by default');
    const settings = [...live.values()].find((o) => o.id === 'composer-plus');
    const { setFeature } = settings.inject();
    await setFeature('privacyShield', true);
    assert.ok(ids().includes('privacy-chat') && ids().includes('privacy-bar'), 'turning on mounts header and dock slots');
    await setFeature('privacyShield', false);
    assert.ok(!ids().includes('privacy-chat') && !ids().includes('privacy-bar'), 'turning off removes both slots');
    for (const off of effects) if (typeof off === 'function') off();
  });
});
