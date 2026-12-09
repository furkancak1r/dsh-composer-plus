// Proves the platform layer: both platform descriptors are explicit and valid, the capability
// resolver prefers native functionality, session references cannot collide across platforms or
// installations, a legacy session id migrates with its context, and no adapter imports another.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { definePlatform, cap, assertAdapter, supports, capabilityOf } from '../src/pdos/adapters/contracts/platform.mjs';
import { resolveFeature, resolveAll, groupByOwner } from '../src/pdos/capabilities/resolve.mjs';
import { makeSessionRef, refKey, normalizeSessionRef, migrateSessionIds } from '../src/pdos/domain/refs.mjs';
import { DSH_PLATFORM } from '../src/pdos/adapters/dsh/platform.mjs';
import { OPENCODE_PLATFORM } from '../src/pdos/adapters/opencode/platform.mjs';

// --- descriptors ---
for (const platform of [DSH_PLATFORM, OPENCODE_PLATFORM]) {
  assert.match(platform.id, /^[a-z][a-z0-9-]+$/);
  for (const [name, capability] of Object.entries(platform.capabilities())) {
    assert.equal(typeof capability.supported, 'boolean', `${platform.id}.${name} is explicit`);
  }
}
assertAdapter(DSH_PLATFORM, ['sessions', 'events', 'tools', 'permissions']);
assertAdapter(OPENCODE_PLATFORM, ['sessions', 'events', 'tools', 'permissions', 'storage']);
assert.equal(supports(DSH_PLATFORM, 'mobileAccess'), true, 'Tether is the dsh mobile access');
assert.equal(capabilityOf(DSH_PLATFORM, 'nonsense').supported, false, 'an undeclared capability is explicitly unsupported');
assert.throws(() => definePlatform({ id: 'Bad Id', name: 'x' }), /bad id/);
assert.throws(() => assertAdapter({ capabilities: () => ({ sessions: { supported: true } }) }, ['sessions']), /bad id/, 'a missing id is not a platform id');
assert.throws(() => definePlatform({ id: 'xx', name: 'x', capabilities: { tools: { supported: true } } }), /cap\(\)/);
assert.throws(() => cap('magic'), /unknown mode/);

// --- capability resolver: native > shared > adapter > experimental > unsupported ---
const caps = {
  platform: 'opencode',
  native: { turnRollback: true },
  shared: { turnRollback: true, projectMemory: true },
  adapter: { sessionEvents: true, projectMemory: true },
  experimental: { guiPanels: true },
  permissions: { remoteAccess: ['network:tailnet'] },
  limitations: { guiPanels: 'the GUI API may change' },
  compatibility: { sessions: 'stable' },
};
assert.equal(resolveFeature('turnRollback', caps).owner, 'native', 'native wins over shared');
assert.equal(resolveFeature('projectMemory', caps).owner, 'shared', 'shared wins over adapter');
assert.equal(resolveFeature('sessionEvents', caps).owner, 'adapter');
assert.equal(resolveFeature('guiPanels', caps).owner, 'experimental');
assert.equal(resolveFeature('guiPanels', caps).limitations, 'the GUI API may change');
assert.deepEqual(resolveFeature('remoteAccess', caps).permissions, ['network:tailnet']);
assert.deepEqual(resolveFeature('missing', caps), {
  featureId: 'missing', available: false, owner: 'unsupported', implementation: null, permissions: [], limitations: null, compatibility: 'unknown',
});
assert.deepEqual(groupByOwner(resolveAll(['turnRollback', 'projectMemory', 'missing'], caps)), {
  native: ['turnRollback'], shared: ['projectMemory'], adapter: [], experimental: [], unsupported: ['missing'],
});

// --- platform-qualified session references ---
const mac1 = makeSessionRef({ platform: 'dsh', instanceId: 'mac-1', sessionId: 'ses_abc' });
const mac2 = makeSessionRef({ platform: 'dsh', instanceId: 'mac-2', sessionId: 'ses_abc' });
assert.notEqual(refKey(mac1), refKey(mac2), 'the same session id on two Macs is two references');
const phone = makeSessionRef({ platform: 'opencode', instanceId: 'mac-1', sessionId: 'ses_abc' });
assert.notEqual(refKey(mac1), refKey(phone), 'the same id on two platforms is two references');
assert.throws(() => makeSessionRef({ platform: 'dsh', instanceId: 'mac 1', sessionId: 'ses_abc' }), /invalid/);
assert.throws(() => makeSessionRef({ platform: 'dsh', instanceId: '..', sessionId: 'ses_abc' }), /invalid/, 'a dot-segment instance id is invalid');
assert.throws(() => makeSessionRef({ platform: 'dsh', instanceId: 'mac-1', sessionId: 'chat1' }), /invalid/);
assert.throws(() => normalizeSessionRef('ses_abc'), /legacy/);
assert.equal(refKey(normalizeSessionRef('ses_abc', { platform: 'dsh', instanceId: 'mac-1' })), refKey(mac1), 'a legacy id migrates with its context');

const task = { sessionIds: ['ses_abc', 'ses_abc', 'ses_def'], sessionRefs: [mac1] };
const refs = migrateSessionIds(task, { platform: 'dsh', instanceId: 'mac-1' });
assert.equal(refs.length, 2, 'the migrated list has no duplicate');
assert.deepEqual(task.sessionIds, ['ses_abc', 'ses_abc', 'ses_def'], 'the legacy field is untouched');

// --- isolation: an adapter never imports another platform's implementation ---
const dshSource = readFileSync(new URL('../src/pdos/adapters/dsh/platform.mjs', import.meta.url), 'utf8');
const opencodeSource = readFileSync(new URL('../src/pdos/adapters/opencode/platform.mjs', import.meta.url), 'utf8');
assert.doesNotMatch(dshSource, /from\s+['"][^'"]*adapters\/opencode/);
assert.doesNotMatch(opencodeSource, /from\s+['"][^'"]*adapters\/dsh/);

console.log('pdos-platform: ok');
