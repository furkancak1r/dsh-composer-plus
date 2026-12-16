import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const text = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const dom = (t, p, ...c) => ({ t, p: p ?? {}, c });
const elements = function* (node) {
  if (!node || typeof node !== 'object') return;
  yield node;
  for (const c of node.c) yield* elements(c);
};
const resultText = function (elem) {
  if (typeof elem === 'string') return elem;
  if (!elem || typeof elem !== 'object') return '';
  return elem.c.map(resultText).join(' ');
};
const tick = () => new Promise((r) => setImmediate(r));

const mount = (fetch) => {
  const state = [], refs = [], clean = [];
  let cursor = 0, refCursor = 0, effectCursor = 0;
  const React = { createElement: dom, Fragment: 'Fragment',
    useState: (value) => {
      const i = cursor++;
      if (!(i in state)) state[i] = value;
      return [state[i], (x) => { state[i] = typeof x === 'function' ? x(state[i]) : x; }];
    },
    useRef: (value) => { const i = refCursor++; return refs[i] ??= { current: value }; },
    useEffect: (cb) => { const i = effectCursor++; if (!(i in clean)) clean[i] = cb(); },
  };
  let module;
  // Run the real client loader, instrumenting only the private component for unit testing.
  const context = { window: { __ModuleLoader__: { load: (value) => { module = value; } } },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout, clearTimeout, fetch, AbortController, Intl };
  vm.createContext(context);
  vm.runInContext(text.replace('    function IntentEnginePreview({ t }) {', '    globalThis.__preview = IntentEnginePreview;\n    function IntentEnginePreview({ t }) {'), context);
  module.factory((name) => name === 'react' ? React : {});
  return {
    render: () => { cursor = refCursor = effectCursor = 0; return context.__preview({ t: (x) => x }); },
    unmount: () => clean.forEach((fn) => fn?.()),
  };
};

test('unconfigured hosts keep the Advisor row unchanged and make no prediction', async () => {
  let requests = 0;
  const view = mount(async (route, init) => {
    requests++;
    assert.equal(route, '/api/composer-plus.intent-engine-status');
    assert.equal(init.method, undefined);
    return { ok: true, json: async () => ({ enabled: false }) };
  });
  assert.equal(view.render(), null);
  await tick();
  assert.equal(view.render(), null);
  assert.equal(requests, 1);
  view.unmount();
});

test('explicit click posts only enums; concurrent clicks do not resend', async () => {
  let requests = 0, answer;
  const view = mount(async (_route, init) => {
    if (!init.method) return { ok: true, json: async () => ({ enabled: true }) };
    requests++;
    assert.deepEqual(JSON.parse(init.body), { issue: 'test', phase: 'changed', goal: 'fix' });
    return await new Promise((r) => { answer = r; });
  });
  view.render();
  await tick();
  let panel = view.render();
  const selects = [...elements(panel)].filter((n) => n.t === 'select');
  assert.equal(selects.length, 4);
  selects[1].p.onChange({ currentTarget: { value: 'changed' } });
  panel = view.render();
  const button = [...elements(panel)].find((n) => n.t === 'button');
  assert.equal(requests, 0);
  const first = button.p.onClick();
  await button.p.onClick();
  assert.equal(requests, 1);
  assert.ok([...elements(view.render())].filter((n) => n.t === 'select').every((n) => n.p.disabled));
  answer({ ok: true, json: async () => ({ status: 'suggested', action: 'RUN_TEST',
    predictedSuccess: .90, confidence: .83, requiresApproval: true, note: '<unsafe-external-content>' }) });
  await first;
  const shown = resultText(view.render());
  assert.match(shown, /RUN_TEST/);
  assert.match(shown, /intentEngine\.approval/);
  assert.doesNotMatch(shown, /unsafe-external/);
  view.unmount();
});

test('unavailable and abstention remain preview-only; unmount aborts a pending call', async () => {
  let stage = 'invalid', signal;
  const view = mount(async (_route, init) => {
    if (!init.method) return { ok: true, json: async () => ({ enabled: true }) };
    signal = init.signal;
    if (stage === 'hold') return await new Promise((_,reject) => signal.addEventListener('abort', () => reject(new Error('cancelled'))));
    return { ok: true, json: async () => stage === 'invalid' ? { status: 'suggested', action: '<tag>' } : { status: 'abstained' } };
  });
  view.render(); await tick();
  const click = () => [...elements(view.render())].find((n) => n.t === 'button').p.onClick();
  await click();
  assert.match(resultText(view.render()), /intentEngine\.unavailable/);
  stage = 'abstain';
  await click();
  assert.match(resultText(view.render()), /intentEngine\.abstained/);
  stage = 'hold';
  const pending = click();
  view.unmount();
  assert.equal(signal.aborted, true);
  await pending;
});

test('explicit sample constraints clear stale results and render closed reasons without fake confidence', async () => {
  const inputs = [];
  let result = { ok: true, status: 'suggested', action: 'REQUEST_USER_INPUT', confidence: null,
    guidance: true, predictedSuccess: 0.5, requiresApproval: true };
  const view = mount(async (_route, init) => {
    if (!init.method) return { ok: true, json: async () => ({ enabled: true }) };
    inputs.push(JSON.parse(init.body));
    return { ok: result.ok, json: async () => result };
  });
  view.render(); await tick();
  const scenario = () => [...elements(view.render())].filter((n) => n.t === 'select')[3];
  const choose = (value) => scenario().p.onChange({ currentTarget: { value } });
  const click = () => [...elements(view.render())].find((n) => n.t === 'button').p.onClick();
  choose('approval');
  assert.equal(inputs.length, 0);
  await click();
  assert.deepEqual(inputs[0], { issue: 'test', phase: 'start', goal: 'fix', scenario: 'approval' });
  assert.match(resultText(view.render()), /intentEngine\.guidance/);
  assert.match(resultText(view.render()), /intentEngine\.approval/);
  assert.doesNotMatch(resultText(view.render()), /intentEngine\.confidence/);
  choose('dependency');
  assert.doesNotMatch(resultText(view.render()), /REQUEST_USER_INPUT/);
  for (const reason of ['unsupported', 'restricted', 'uncertain', 'terminal', 'private-field']) {
    result = { ok: true, status: 'abstained', reason };
    await click();
    const shown = resultText(view.render());
    assert.ok(shown.includes('intentEngine.abstained'));
    if (reason === 'private-field') assert.ok(!shown.includes(reason));
    else assert.ok(shown.includes('intentEngine.' + reason));
  }
  for (const status of ['limited', 'busy', 'incompatible', 'private-field']) {
    result = { ok: false, status };
    await click();
    const shown = resultText(view.render());
    assert.ok(shown.includes('intentEngine.' + (status === 'private-field' ? 'unavailable' : status)));
    assert.ok(!shown.includes('private-field'));
  }
  view.unmount();
});
