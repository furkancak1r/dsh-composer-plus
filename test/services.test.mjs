// serviceGetter and workspacesWithPath (src/host/services.mjs): dsh 0.4 removed `Workspace.path`, so each workspace that a
// Host module reads gets its folder from its environment. An older registry comes back as it is.
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { foldersOf, removeSole, serviceGetter, soleFolder, workspacesWithPath } from '../src/host/services.mjs';
import { Registry04 } from './fixtures/registry-04.mjs';

// Before dsh 0.4: the same object, and one folder per workspace.
{
  const old = { list: () => [{ id: 'a', path: '/p/a' }], get: () => undefined };
  assert.equal(workspacesWithPath(old), old, 'an older registry is not wrapped');
  assert.equal(workspacesWithPath(undefined), undefined);
  assert.deepEqual(foldersOf(old.list()[0]), ['/p/a']);
  assert.equal(soleFolder(old.list()[0]), true);
}
// dsh 0.4: path and folders come from the environment; the workspace's and the registry's own members still work.
{
  const raw = new Registry04();
  raw.add('/p/acme', 'acme'); const two = raw.add('/p/site', 'site', '/p/shared');
  assert.equal(two.path, undefined, 'the fixture has no path, as dsh 0.4');
  const registry = workspacesWithPath(raw);
  assert.deepEqual(registry.list().map((w) => [w.id, w.path, w.title, soleFolder(w)]), [['w1', '/p/acme', 'acme', true], ['w2', '/p/site', 'site', false]]);
  assert.deepEqual(foldersOf(registry.get('w2')), ['/p/site', '/p/shared']);
  assert.equal(registry.get('nope'), undefined);
  const w = registry.get('w1');
  await w.attachSession('chat-1');
  assert.deepEqual([w.sessionIds, raw.get('w1').sessionIds], [['chat-1'], ['chat-1']], 'a method runs on the real workspace, and a getter reads it live');
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'cp-services-')));
  const made = await registry.create(folder, 'new');
  assert.deepEqual([made.path, made.title, registry.created], [folder, 'new', 3]);
  assert.equal((await registry.create(folder)).id, made.id, 'the same project the next time');
  rmSync(folder, { recursive: true });
  // The folder stays known after the delete (dsh drops the environment with the workspace).
  assert.equal(await registry.delete(made.id), true);
  assert.equal(made.path, folder);
  assert.equal(registry.get(made.id), undefined);
  // A workspace whose environment is gone has no folder, does not hide the others and is never "the only folder".
  raw.loseEnvironment('env-w1');
  assert.deepEqual(registry.list().map((x) => x.path), [undefined, '/p/site']);
  assert.equal(soleFolder(registry.get('w1')), false);
}
// removeSole reads the registry again: a folder that the user adds while the caller waits keeps the project.
{
  const raw = new Registry04(); raw.add('/p/acme'); raw.add('/p/site', 'site', '/p/shared'); raw.add('/p/late');
  const registry = workspacesWithPath(raw); const [acme, site, late] = registry.list();
  assert.equal(soleFolder(late), true); raw.addFolder('w3', '/p/other');
  assert.equal(await removeSole(registry, late), false, 'a second folder that came after the list');
  assert.equal(await removeSole(registry, site), false, 'a second folder from the start');
  assert.equal(await removeSole(registry, { id: 'w1', path: '/p/elsewhere' }), false, 'the project has another main folder now');
  assert.deepEqual(raw.list().map((w) => w.id), ['w1', 'w2', 'w3']);
  assert.equal(await removeSole(registry, acme), true);
  assert.equal(await removeSole(registry, acme), false, 'already gone');
  assert.deepEqual(raw.list().map((w) => w.id), ['w2', 'w3']);
  const old = { items: [{ id: 'a', path: '/p/a' }], list() { return this.items; }, async delete(id) { this.items = this.items.filter((w) => w.id !== id); return true; } };
  assert.equal(await removeSole(old, old.items[0]), true, 'before dsh 0.4'); assert.deepEqual(old.items, []);
}
// serviceGetter: a missing service and a ctx whose get throws are undefined; only the workspace registry is wrapped.
{
  const raw = new Registry04(); raw.add('/p/acme');
  const agents = {};
  const get = serviceGetter({ get: (name) => { if (name === 'broken') throw new Error('not injected'); return { workspaceRegistry: raw, agents }[name]; } });
  assert.equal(get('workspaceRegistry').list()[0].path, '/p/acme');
  assert.equal(get('agents'), agents);
  assert.equal(get('nope'), undefined);
  assert.equal(get('broken'), undefined);
  assert.equal(serviceGetter({})('agents'), undefined);
}
console.log('services checks passed');
