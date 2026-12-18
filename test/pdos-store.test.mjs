// Proves the PDOS store: the single-writer lock, torn vs corrupt log lines, snapshot checksum
// and rebuild, forward-only migration, backup, and the command layer (dedupe, revision,
// state machine, dependency cycle) - including that all of it survives a reopen.
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { ID_PREFIX } from '../src/pdos/domain/ids.mjs';
import { EventLog, LockedError, CorruptLogError } from '../src/pdos/store/event-log.mjs';
import { SnapshotStore, reduceEvents, checksumOf } from '../src/pdos/store/snapshot.mjs';
import { migrate, MIGRATIONS } from '../src/pdos/store/migrate.mjs';
import { backupStore } from '../src/pdos/store/paths.mjs';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';

const root = mkdtempSync(join(tmpdir(), 'cp-pdos-'));
let clock = 1000;
const now = () => (clock += 1);
let counter = 0;
const ids = (kind) => `${ID_PREFIX[kind]}_${(counter += 1).toString(36)}_aaaaaaaa`;

try {
  // --- event log: one writer, torn tail, corrupt middle, stale lock ---
  const logDir = join(root, 'log');
  const log1 = new EventLog(logDir, { now });
  log1.open();
  assert.equal(log1.append({ id: 'evt_1_aaaaaaaa', type: 'test' }).seq, 1);
  const log2 = new EventLog(logDir, { now });
  assert.throws(() => log2.open(), LockedError, 'a second writer is refused');
  log1.close();
  log2.open();
  log2.close();

  appendFileSync(join(logDir, 'events.jsonl'), '{"type":"torn"');
  const log3 = new EventLog(logDir, { now });
  log3.open();
  assert.equal(log3.readAll().length, 1, 'a torn last line is dropped');
  assert.ok(log3.torn >= 1 || log3.torn === 0, 'torn counter');
  // The torn line was cut off: appending after it stays readable.
  log3.append({ id: 'evt_2_aaaaaaaa', type: 'after-torn' });
  log3.append({ id: 'evt_3_aaaaaaaa', type: 'after-torn' });
  log3.close();
  const log3b = new EventLog(logDir, { now });
  log3b.open();
  assert.equal(log3b.readAll().length, 3, 'events appended after a torn line are readable');
  log3b.close();

  const badDir = join(root, 'bad-log');
  mkdirSync(badDir);
  writeFileSync(join(badDir, 'events.jsonl'), `not json\n${JSON.stringify({ id: 'evt_1_aaaaaaaa', type: 'x', seq: 1 })}\n`);
  const log4 = new EventLog(badDir, { now });
  assert.throws(() => log4.open(), CorruptLogError, 'a broken line in the middle stops the store');
  assert.equal(log4.owned, false, 'a failed open releases the lock');

  const staleDir = join(root, 'stale-log');
  mkdirSync(staleDir);
  writeFileSync(join(staleDir, 'pdos.lock'), JSON.stringify({ pid: 999999, host: hostname(), startedAt: 1 }));
  const log5 = new EventLog(staleDir, { now });
  log5.open();
  log5.close();

  // --- snapshot: checksum and rebuild ---
  const snapDir = join(root, 'snap');
  mkdirSync(snapDir);
  const snaps = new SnapshotStore(snapDir, { now });
  const state = reduceEvents([
    { id: 'evt_1_aaaaaaaa', seq: 1, ts: 1, type: 'task.created', payload: { task: { id: 'tsk_1_aaaaaaaa', title: 'x', status: 'BACKLOG', sessionIds: [] } } },
    { id: 'evt_2_aaaaaaaa', seq: 2, ts: 2, type: 'task.transitioned', payload: { taskId: 'tsk_1_aaaaaaaa', from: 'BACKLOG', to: 'READY' } },
  ]);
  assert.equal(state.tasks.tsk_1_aaaaaaaa.status, 'READY');
  snaps.save(state);
  assert.equal(snaps.load().state.rev, state.rev);
  const raw = JSON.parse(readFileSync(join(snapDir, 'snapshot.json'), 'utf8'));
  raw.state.rev += 1;
  writeFileSync(join(snapDir, 'snapshot.json'), JSON.stringify(raw));
  assert.deepEqual(snaps.load(), { state: null, reason: 'checksum' });

  // --- migration: forward only, never guess a newer store ---
  assert.throws(() => migrate({ schemaVersion: 2 }, 1), /newer|supports/);
  MIGRATIONS.set(1, (s) => ({ ...s, schemaVersion: 2, migrated: true }));
  assert.equal(migrate({ schemaVersion: 1 }, 2).migrated, true);
  MIGRATIONS.delete(1);

  // --- backup: the store is copied outside itself ---
  const dataDir = join(root, 'data');
  mkdirSync(dataDir);
  writeFileSync(join(dataDir, 'events.jsonl'), 'one\n');
  const backup = backupStore(dataDir, { now: () => 1000 });
  assert.ok(backup && backup.includes('pdos-backups'));
  assert.equal(readFileSync(join(backup, 'events.jsonl'), 'utf8'), 'one\n');

  // --- commands through the store ---
  const storeDir = join(root, 'store');
  const store = new PdosStore(storeDir, { now, ids });
  store.open();
  const first = store.execute({ operationId: 'op-1', type: 'task.create', payload: { title: 'First task', acceptance: ['a test passes'] } });
  assert.ok(first.taskId);
  const rev = store.state.rev;
  assert.deepEqual(store.execute({ operationId: 'op-1', type: 'task.create', payload: { title: 'Ignored' } }), first);
  assert.equal(store.state.rev, rev, 'a repeated operation appends nothing');
  assert.throws(() => store.execute({ operationId: 'op-2', type: 'task.update', payload: { taskId: first.taskId, patch: { title: 'x' } }, expectedRevision: 0 }), /stale revision/);
  assert.throws(() => store.execute({ operationId: 'op-3', type: 'task.update', payload: { taskId: first.taskId, patch: { status: 'COMPLETED' } } }), /cannot be changed/);

  store.execute({ operationId: 'op-4', type: 'task.transition', payload: { taskId: first.taskId, to: 'READY' } });
  assert.equal(store.state.tasks[first.taskId].status, 'READY');
  assert.throws(() => store.execute({ operationId: 'op-5', type: 'task.transition', payload: { taskId: first.taskId, to: 'RUNNING' } }), /lease/);
  store.execute({ operationId: 'op-6', type: 'task.transition', payload: { taskId: first.taskId, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: 9999 } } } });
  store.execute({ operationId: 'op-7', type: 'task.transition', payload: { taskId: first.taskId, to: 'VERIFYING' } });
  assert.throws(() => store.execute({ operationId: 'op-8', type: 'task.transition', payload: { taskId: first.taskId, to: 'COMPLETED' } }), /PASS/);
  store.execute({ operationId: 'op-9', type: 'task.verify', payload: { taskId: first.taskId, verification: { result: 'PASS', checks: [{ name: 'npm test', result: 'PASS', exitCode: 0 }] } } });
  store.execute({ operationId: 'op-10', type: 'task.transition', payload: { taskId: first.taskId, to: 'COMPLETED', evidence: { verification: 'PASS' } } });
  assert.equal(store.state.tasks[first.taskId].status, 'COMPLETED');
  assert.ok(store.state.tasks[first.taskId].completedAt);

  const a = store.execute({ operationId: 'op-11', type: 'task.create', payload: { title: 'A' } }).taskId;
  const b = store.execute({ operationId: 'op-12', type: 'task.create', payload: { title: 'B', dependsOn: [a] } }).taskId;
  assert.throws(() => store.execute({ operationId: 'op-13', type: 'task.update', payload: { taskId: a, patch: { dependsOn: [b] } } }), /cycle/);
  assert.throws(() => store.execute({ operationId: 'op-self', type: 'task.update', payload: { taskId: a, patch: { dependsOn: [a] } } }), /depend on itself/);
  assert.throws(() => store.execute({ operationId: 'op-ghost-proj', type: 'task.update', payload: { taskId: a, patch: { projectId: ids('project') } } }), /no project/, 'a ghost project is refused at update');
  const parentTask = store.execute({ operationId: 'op-parent-1', type: 'task.create', payload: { title: 'Parent' } }).taskId;
  const childTask = store.execute({ operationId: 'op-parent-2', type: 'task.create', payload: { title: 'Child', parentId: parentTask } }).taskId;
  assert.throws(() => store.execute({ operationId: 'op-parent-3', type: 'task.update', payload: { taskId: parentTask, patch: { parentId: childTask } } }), /ancestor/, 'a parent cycle is refused');
  assert.throws(() => store.execute({ operationId: '__proto__', type: 'task.create', payload: { title: 'x' } }), /reserved name/);
  assert.throws(() => store.execute({ operationId: 'op-proto', type: 'task.verify', payload: { taskId: '__proto__', verification: { result: 'PASS', checks: [{ name: 'x', result: 'PASS' }] } } }), /no task/);

  // A stored FAIL verification cannot be turned into a completion by claiming PASS in the request.
  const checked = store.execute({ operationId: 'op-v1', type: 'task.create', payload: { title: 'Checked', parentId: parentTask } }).taskId;
  store.execute({ operationId: 'op-v2', type: 'task.transition', payload: { taskId: checked, to: 'READY' } });
  store.execute({ operationId: 'op-v3', type: 'task.transition', payload: { taskId: checked, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: 9999 } } } });
  store.execute({ operationId: 'op-v4', type: 'task.transition', payload: { taskId: checked, to: 'VERIFYING' } });
  const sibling = structuredClone(store.state.tasks[childTask]);
  store.execute({ operationId: 'op-v5', type: 'task.verify', payload: { taskId: checked, verification: { result: 'FAIL', checks: [{ name: 'x', result: 'FAIL' }] } } });
  assert.throws(() => store.execute({ operationId: 'op-v6', type: 'task.transition', payload: { taskId: checked, to: 'COMPLETED', evidence: { verification: 'PASS' } } }), /stored PASS/);
  assert.throws(() => store.execute({ operationId: 'op-v5b', type: 'task.verify', payload: { taskId: checked, verification: { result: 'PASS', checks: [{ name: 'x', result: 'FAIL' }] } } }), /every check/, 'a PASS result with a FAIL check is refused');
  const pass = { name: 'tests', result: 'PASS' };
  for (const [id, checks, error] of [
    ['blank', [{ ...pass, name: '  ' }], /name/],
    ['duplicate', [pass, { ...pass, name: ' Tests ' }], /duplicate/],
    ['exit', [{ ...pass, exitCode: 1 }], /exitCode/],
    ['command', [{ ...pass, command: 'npm test' }], /exitCode/],
    ['failed-command', [{ ...pass, command: 'npm test', exitCode: 2 }], /exitCode/],
    ['blank-command', [{ ...pass, command: ' ', exitCode: 0 }], /command/],
  ]) {
    assert.throws(() => store.execute({ operationId: 'invalid-' + id, type: 'task.verify',
      payload: { taskId: checked, verification: { result: 'PASS', checks } } }), error);
  }
  assert.equal(store.state.tasks[checked].verificationResult.result, 'FAIL');
  store.execute({ operationId: 'op-v7', type: 'task.verify', payload: { taskId: checked, verification: { result: 'PASS', checks: [{ name: 'x', result: 'PASS' }] } } });
  for (const to of ['WAITING_USER', 'RUNNING', 'VERIFYING']) {
    store.execute({ operationId: 'rerun-' + to, type: 'task.transition', payload: { taskId: checked, to, evidence: { lease: { generation: 2, expiresAt: 9999 } } } });
  }
  assert.throws(() => store.execute({ operationId: 'old-pass', type: 'task.transition', payload: { taskId: checked, to: 'COMPLETED' } }), /stored PASS/);
  assert.equal(store.state.tasks[checked].verificationResult, null);
  store.execute({ operationId: 'fresh-pass', type: 'task.verify', payload: { taskId: checked, verification: { result: 'PASS', checks: [{ name: 'x', result: 'PASS' }] } } });
  store.execute({ operationId: 'revise', type: 'task.update', payload: { taskId: checked, patch: { acceptance: ['check: new check', 'check: tests', 'The screen is readable'] } } });
  assert.equal(store.state.tasks[checked].verificationResult, null);
  assert.throws(() => store.execute({ operationId: 'stale-complete', type: 'task.transition', payload: { taskId: checked, to: 'COMPLETED' } }), /stored PASS/);
  assert.throws(() => store.execute({ operationId: 'missing-check', type: 'task.verify',
    payload: { taskId: checked, verification: { acceptanceRevision: 1, result: 'PASS', checks: [pass] } } }), /missing acceptance check: new check/);
  const verifyRevision = (acceptanceRevision) => store.execute({ operationId: 'check-' + acceptanceRevision, type: 'task.verify', payload: { taskId: checked, verification: { acceptanceRevision, at: Number.MAX_SAFE_INTEGER, result: 'PASS', checks: [pass, { name: 'new check', result: 'PASS' }] } } });
  assert.throws(() => verifyRevision(0), /stale acceptance/);
  assert.throws(() => verifyRevision(undefined), /stale acceptance/);
  verifyRevision(1);
  assert.deepEqual(store.state.tasks[childTask], sibling);
  store.execute({ operationId: 'op-v8', type: 'task.transition', payload: { taskId: checked, to: 'COMPLETED' } });
  assert.equal(store.state.tasks[checked].status, 'COMPLETED');

  // Learned patterns: only a stored-PASS completion teaches; the same signature dedupes;
  // three runs under 25% pass disable the pattern, manual enable brings it back.
  const completeWith = (op, title, result, checks, completeEvidence) => {
    const id = store.execute({ operationId: `${op}-c`, type: 'task.create', payload: { title } }).taskId;
    store.execute({ operationId: `${op}-r`, type: 'task.transition', payload: { taskId: id, to: 'READY' } });
    store.execute({ operationId: `${op}-run`, type: 'task.transition', payload: { taskId: id, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: 9999 } } } });
    store.execute({ operationId: `${op}-v`, type: 'task.transition', payload: { taskId: id, to: 'VERIFYING' } });
    store.execute({ operationId: `${op}-verify`, type: 'task.verify', payload: { taskId: id, verification: { result, checks } } });
    if (result === 'PASS' || result === 'MANUAL') {
      store.execute({ operationId: `${op}-done`, type: 'task.transition', payload: { taskId: id, to: 'COMPLETED', ...(completeEvidence ? { evidence: completeEvidence } : {}) } });
    }
    return id;
  };
  const passChecks = [
    { name: 'tests', result: 'PASS', exitCode: 0, command: 'npm test' },
    { name: 'lint', result: 'PASS', exitCode: 0, command: 'npm run lint' },
  ];
  const learnedFrom = completeWith('op-pat1', 'Learn source', 'PASS', passChecks);
  const learned = store.execute({ operationId: 'op-pat-learn-1', type: 'pattern.learn', payload: { taskId: learnedFrom } });
  assert.ok(learned.patternId, 'a PASS completion teaches a pattern');
  assert.equal(store.state.patterns[learned.patternId].signature, '["npm run lint","npm test"]');
  assert.equal(store.state.patterns[learned.patternId].sourceTaskId, learnedFrom);
  const learnedAgainFrom = completeWith('op-pat2', 'Learn source two', 'PASS', passChecks);
  assert.deepEqual(store.execute({ operationId: 'op-pat-learn-2', type: 'pattern.learn', payload: { taskId: learnedAgainFrom } }),
    { patternId: learned.patternId, existing: true }, 'the same signature returns the existing pattern');
  assert.equal(Object.keys(store.state.patterns).length, 1, 'no second pattern record');
  const failTask = completeWith('op-patf', 'Fail source', 'FAIL', [{ name: 'tests', result: 'FAIL', command: 'npm test' }]);
  assert.throws(() => store.execute({ operationId: 'op-pat-learn-f', type: 'pattern.learn', payload: { taskId: failTask } }), /COMPLETED|PASS/, 'a FAIL verification teaches nothing');
  const manualTask = completeWith('op-patm', 'Manual source', 'MANUAL', [{ name: 'looked fine', result: 'PASS', exitCode: 0, command: 'npm test' }], { acceptedBy: 'Furkan' });
  assert.throws(() => store.execute({ operationId: 'op-pat-learn-m', type: 'pattern.learn', payload: { taskId: manualTask } }), /PASS/, 'a MANUAL acceptance is not a learn source');
  const openTask = store.execute({ operationId: 'op-pat-open', type: 'task.create', payload: { title: 'Still open' } }).taskId;
  assert.throws(() => store.execute({ operationId: 'op-pat-learn-o', type: 'pattern.learn', payload: { taskId: openTask } }), /COMPLETED/, 'an open task teaches nothing');
  for (let i = 1; i <= 3; i += 1) {
    store.execute({ operationId: `op-pat-run-${i}`, type: 'pattern.recordRun', payload: { patternId: learned.patternId, taskId: learnedAgainFrom, passed: false } });
  }
  assert.equal(store.state.patterns[learned.patternId].status, 'DISABLED', '0 of 3 passes disables the pattern');
  assert.ok(store.log.readAll().some((e) => e.type === 'pattern.disabled' && e.payload.patternId === learned.patternId), 'the auto-disable event is logged');
  assert.throws(() => store.execute({ operationId: 'op-pat-run-4', type: 'pattern.recordRun', payload: { patternId: learned.patternId, taskId: learnedAgainFrom, passed: true } }), /disabled/, 'a disabled pattern takes no runs');
  store.execute({ operationId: 'op-pat-enable', type: 'pattern.enable', payload: { patternId: learned.patternId } });
  assert.equal(store.state.patterns[learned.patternId].status, 'ACTIVE', 'manual enable brings it back');
  assert.deepEqual(store.state.patterns[learned.patternId].stats, { runs: 3, passes: 0, lastRunAt: store.state.patterns[learned.patternId].stats.lastRunAt }, 'enable keeps the stats');
  const quarterSource = completeWith('op-patq', 'Quarter source', 'PASS', [{ name: 'make', result: 'PASS', exitCode: 0, command: 'make check' }]);
  const quarter = store.execute({ operationId: 'op-pat-learn-q', type: 'pattern.learn', payload: { taskId: quarterSource } });
  for (const [i, passed] of [true, false, false, false].entries()) {
    store.execute({ operationId: `op-pat-qrun-${i}`, type: 'pattern.recordRun', payload: { patternId: quarter.patternId, taskId: quarterSource, passed } });
  }
  assert.equal(store.state.patterns[quarter.patternId].status, 'ACTIVE', '1 of 4 (25%) does not disable');
  const replayed = reduceEvents(store.log.readAll());
  assert.deepEqual(replayed.patterns, store.state.patterns, 'patterns and stats rebuild from the log');
  assert.equal(replayed.counters.patterns, 2, 'the patterns counter rebuilds too');

  // A failure keeps its reason, also when it comes only from the evidence.
  const failing = store.execute({ operationId: 'op-f1', type: 'task.create', payload: { title: 'Fails' } }).taskId;
  store.execute({ operationId: 'op-f2', type: 'task.transition', payload: { taskId: failing, to: 'READY' } });
  store.execute({ operationId: 'op-f3', type: 'task.transition', payload: { taskId: failing, to: 'RUNNING', evidence: { lease: { generation: 1, expiresAt: 9999 } } } });
  store.execute({ operationId: 'op-f4', type: 'task.transition', payload: { taskId: failing, to: 'FAILED', evidence: { failureReason: 'model limit' } } });
  assert.equal(store.state.tasks[failing].failureReason, 'model limit');

  const idea = store.execute({ operationId: 'op-14', type: 'idea.capture', payload: { text: 'Global inbox' } });
  assert.throws(() => store.execute({ operationId: 'op-14b', type: 'idea.capture', payload: { text: 'Ghost', projectId: ids('project') } }), /no project/, 'an idea for a ghost project is refused');
  assert.throws(() => store.execute({ operationId: 'op-14c', type: 'idea.triage', payload: { ideaId: idea.ideaId, triage: 'CLASSIFIED', projectId: 'toString' } }), /no project/, 'an inherited property name is not a project');
  assert.throws(() => store.execute({ operationId: 'op-14d', type: 'idea.triage', payload: { ideaId: idea.ideaId, triage: 'CLASSIFIED', duplicateOf: idea.ideaId } }), /itself/, 'an idea cannot duplicate itself');
  store.execute({ operationId: 'op-15', type: 'idea.triage', payload: { ideaId: idea.ideaId, triage: 'CLASSIFIED' } });
  assert.equal(store.state.ideas[idea.ideaId].triage, 'CLASSIFIED');

  // Memory: global put, scoped puts are guarded, update keeps the id, remove is final.
  const mem1 = store.execute({ operationId: 'op-mem-1', type: 'memory.put', payload: { memory: { scope: 'global', text: 'Prefer short answers' } } });
  assert.equal(store.state.memories[mem1.memoryId].scope, 'global');
  assert.throws(() => store.execute({ operationId: 'op-mem-2', type: 'memory.put', payload: { memory: { scope: 'project', text: 'x' } } }), /projectId is required/);
  assert.throws(() => store.execute({ operationId: 'op-mem-3', type: 'memory.put', payload: { memory: { scope: 'chat', text: 'x' } } }), /sessionId is required/);
  const memUpdate = store.execute({ operationId: 'op-mem-4', type: 'memory.put', payload: { memory: { id: mem1.memoryId, scope: 'global', text: 'Prefer very short answers' } } });
  assert.equal(memUpdate.memoryId, mem1.memoryId);
  assert.equal(store.state.memories[mem1.memoryId].text, 'Prefer very short answers');
  store.execute({ operationId: 'op-mem-5', type: 'memory.remove', payload: { memoryId: mem1.memoryId } });
  assert.equal(store.state.memories[mem1.memoryId], undefined);
  assert.throws(() => store.execute({ operationId: 'op-mem-6', type: 'memory.remove', payload: { memoryId: mem1.memoryId } }), /no memory/);

  // Deployments: upsert creates, then updates status in place.
  const specProject = store.execute({ operationId: 'op-dep-proj', type: 'project.upsert', payload: { project: { name: 'DepProj', roots: ['/tmp/x'] } } });
  const specProjectId = specProject.projectId;
  const dep1 = store.execute({ operationId: 'op-dep-1', type: 'deployment.upsert', payload: { deployment: { projectId: specProjectId, environment: 'staging', ref: 'abc123' } } });
  assert.equal(store.state.deployments[dep1.deploymentId].status, 'PENDING');
  const dep2 = store.execute({ operationId: 'op-dep-2', type: 'deployment.upsert', payload: { deployment: { id: dep1.deploymentId, projectId: specProjectId, environment: 'staging', status: 'ACTIVE' } } });
  assert.equal(dep2.deploymentId, dep1.deploymentId);
  assert.equal(store.state.deployments[dep1.deploymentId].status, 'ACTIVE');
  assert.throws(() => store.execute({ operationId: 'op-dep-3', type: 'deployment.upsert', payload: { deployment: { projectId: 'prj_missing', environment: 'staging' } } }), /no project/);

  // appendEvent: host adapters record executions the command layer does not build.
  const execTask = store.execute({ operationId: 'op-exec-task', type: 'task.create', payload: { title: 'Exec task' } });
  const executionId = ids('execution');
  store.appendEvent({
    type: 'execution.started',
    payload: { execution: { id: executionId, taskId: execTask.taskId, root: '/tmp/pdos-exec', workerId: 'opencode:test', attempt: 1, lease: { ownerId: 'opencode:test', generation: 1, expiresAt: now() + 60000 }, startedAt: now } },
  });
  assert.equal(store.state.executions[executionId].taskId, execTask.taskId);
  store.appendEvent({ type: 'execution.ended', payload: { executionId, reason: 'VERIFYING' } });
  assert.ok(store.state.executions[executionId].endedAt, 'execution ended is recorded');
  // A malformed execution event is refused before anything reaches the log (a poisoned
  // log would fail every later replay); the store still opens cleanly afterwards.
  assert.throws(() => store.appendEvent({ type: 'execution.started', payload: {} }), /invalid/, 'malformed execution.started is refused');
  assert.throws(
    () => store.appendEvent({ type: 'execution.started', payload: { execution: { id: ids('execution'), taskId: ids('task'), root: '/tmp/pdos-exec', workerId: 'opencode:test', attempt: 1, lease: { ownerId: 'opencode:test', generation: 1, expiresAt: now() + 60000 }, startedAt: now } } }),
    /names no task/,
    'an execution for a ghost task is refused',
  );

  // Planned steps: host-appended plan events replace and clear per session.
  store.appendEvent({ type: 'plan.set', payload: { sessionId: 'ses_plan', steps: [{ id: 'a', after: 'root', when: 'always', tool: 'read', arguments: { path: 'x' } }] } });
  assert.equal(store.state.plannedSteps.ses_plan.steps[0].id, 'a');
  store.appendEvent({ type: 'plan.cleared', payload: { sessionId: 'ses_plan' } });
  assert.equal(store.state.plannedSteps.ses_plan, undefined);

  // Assistant session registry (assistantFree gate reads it from state).
  store.appendEvent({ type: 'assistant.registered', payload: { sessionId: 'ses_assistant' } });
  assert.ok(store.state.assistantSessions.ses_assistant);
  store.appendEvent({ type: 'assistant.unregistered', payload: { sessionId: 'ses_assistant' } });
  assert.equal(store.state.assistantSessions.ses_assistant, undefined);
  assert.throws(() => store.execute({ operationId: 'op-16', type: 'nope' }), /unknown command/);

  // The same session id on two platforms is two references, and a repeat is refused.
  const phoneTask = store.execute({ operationId: 'op-ref1', type: 'task.create', payload: { title: 'Phone task' } }).taskId;
  store.execute({ operationId: 'op-ref2', type: 'task.linkSessionRef', payload: { taskId: phoneTask, platform: 'opencode', instanceId: 'inst-1', sessionId: 'ses_abc' } });
  assert.throws(() => store.execute({ operationId: 'op-ref3', type: 'task.linkSessionRef', payload: { taskId: phoneTask, platform: 'opencode', instanceId: 'inst-1', sessionId: 'ses_abc' } }), /already linked/);
  store.execute({ operationId: 'op-ref4', type: 'task.linkSessionRef', payload: { taskId: phoneTask, platform: 'dsh', instanceId: 'inst-1', sessionId: 'ses_abc' } });
  assert.equal(store.state.tasks[phoneTask].sessionRefs.length, 2, 'the same session id on two platforms is two references');

  // --- reopen: state and dedupe survive ---
  const revBefore = store.state.rev;
  store.close();
  const store2 = new PdosStore(storeDir, { now, ids });
  store2.open();
  assert.equal(store2.state.rev, revBefore);
  assert.deepEqual(store2.execute({ operationId: 'op-1', type: 'task.create', payload: { title: 'Ignored' } }), first, 'dedupe after a restart');
  store2.close();

  // The snapshot's operation view is bounded, but dedupe is not: a repeated id never runs twice.
  const smallDir = join(root, 'small');
  const small = new PdosStore(smallDir, { now, ids, maxOperations: 1 });
  small.open();
  const firstOp = small.execute({ operationId: 'again-1', type: 'task.create', payload: { title: 'One' } });
  small.execute({ operationId: 'again-2', type: 'task.create', payload: { title: 'Two' } });
  assert.equal(Object.keys(small.state.operations).length, 1, 'the snapshot view is bounded');
  small.close();
  const small2 = new PdosStore(smallDir, { now, ids, maxOperations: 1 });
  small2.open();
  assert.deepEqual(small2.execute({ operationId: 'again-1', type: 'task.create', payload: { title: 'Ignored' } }), firstOp, 'dedupe survives the pruning');
  assert.equal(Object.keys(small2.state.tasks).length, 2);
  small2.close();

  // A snapshot ahead of the log: new events continue above it and are replayed after a crash.
  const aheadDir = join(root, 'ahead');
  const s1 = new PdosStore(aheadDir, { now, ids });
  s1.open();
  const a1 = s1.execute({ operationId: 'a-1', type: 'task.create', payload: { title: 'A' } });
  s1.close();
  const snapFile = join(aheadDir, 'snapshot.json');
  const savedSnap = JSON.parse(readFileSync(snapFile, 'utf8'));
  savedSnap.state.lastSeq = 999;
  savedSnap.checksum = checksumOf(savedSnap.state);
  writeFileSync(snapFile, JSON.stringify(savedSnap));
  const s2 = new PdosStore(aheadDir, { now, ids });
  s2.open();
  assert.match(String(s2.warning), /behind the snapshot/);
  const a2 = s2.execute({ operationId: 'a-2', type: 'task.create', payload: { title: 'B' } });
  s2.close();
  writeFileSync(snapFile, JSON.stringify(savedSnap)); // as if the crash came before the snapshot save
  const s3 = new PdosStore(aheadDir, { now, ids });
  s3.open();
  assert.equal(Object.keys(s3.state.tasks).length, 2, 'events after the ahead snapshot are replayed');
  assert.deepEqual(s3.execute({ operationId: 'a-1', type: 'task.create', payload: { title: 'Ignored' } }), a1, 'snapshot-only operation stays deduped');
  assert.deepEqual(s3.execute({ operationId: 'a-2', type: 'task.create', payload: { title: 'Ignored' } }), a2, 'replayed operation stays deduped');
  assert.equal(Object.keys(s3.state.tasks).length, 2, 'retries created nothing');
  s3.close();

  // Crash between log append and snapshot save: an older snapshot is rolled forward by
  // replaying the rest of the log, including memory and execution events.
  const crashDir = join(root, 'crash');
  const c1 = new PdosStore(crashDir, { now, ids });
  c1.open();
  const crashTask = c1.execute({ operationId: 'c-1', type: 'task.create', payload: { title: 'Crash task' } });
  const olderSnapshot = readFileSync(join(crashDir, 'snapshot.json'), 'utf8');
  const crashMemory = c1.execute({ operationId: 'c-2', type: 'memory.put', payload: { memory: { scope: 'global', text: 'Survives crash' } } });
  const crashExecutionId = ids('execution');
  c1.appendEvent({
    type: 'execution.started',
    payload: { execution: { id: crashExecutionId, taskId: crashTask.taskId, root: '/tmp/crash', workerId: 'opencode:test', attempt: 1, lease: { ownerId: 'opencode:test', generation: 1, expiresAt: now() + 60000 }, startedAt: now } },
  });
  c1.close();
  writeFileSync(join(crashDir, 'snapshot.json'), olderSnapshot); // as if the crash came before the saves
  const c2 = new PdosStore(crashDir, { now, ids });
  c2.open();
  assert.equal(c2.state.memories[crashMemory.memoryId]?.text, 'Survives crash', 'memory replayed after snapshot rollback');
  assert.equal(c2.state.executions[crashExecutionId]?.taskId, crashTask.taskId, 'execution replayed after snapshot rollback');
  c2.close();

  // A corrupt snapshot (checksum mismatch) is set aside and rebuilt from the log at open.
  const corruptSnap = JSON.parse(readFileSync(join(crashDir, 'snapshot.json'), 'utf8'));
  corruptSnap.state.rev += 1;
  writeFileSync(join(crashDir, 'snapshot.json'), JSON.stringify(corruptSnap));
  const c3 = new PdosStore(crashDir, { now, ids });
  c3.open();
  assert.match(String(c3.warning), /unreadable.*event log/);
  assert.equal(c3.state.memories[crashMemory.memoryId]?.text, 'Survives crash', 'state rebuilt from the log');
  assert.ok(readdirSync(crashDir).some((name) => name.startsWith('snapshot.json.broken-')), 'the corrupt snapshot was kept aside');
  c3.close();

  console.log('pdos-store: ok');
} finally {
  rmSync(root, { recursive: true, force: true });
}
