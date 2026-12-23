// Proves the OpenCode server part of PDOS with a mock OpenCode context: the plugin registers its
// three tools through the native tool transform, asks the native permission before each action,
// creates a task linked to the session as a platform-qualified reference, dedupes a repeated
// tool call, refuses an invalid transition, and disposes everything on unload. An older
// OpenCode without the tool API loads and unloads without a tool (nothing is simulated).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import Module, { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import plugin, { PLUGIN_ID, PDOS_RPC, dataDirOf, instanceIdOf } from '../opencode/src/index.mjs';
import { PdosStore } from '../src/pdos/store/pdos-store.mjs';
import { PdosStore as VendoredPdosStore } from '../opencode/src/pdos/store/pdos-store.mjs';

const root = mkdtempSync(join(tmpdir(), 'cp-opencode-'));
const session = { sessionID: 'ses_abc', id: 'call-1', agent: 'build', messageID: 'msg_1' };
const tools = [];
const asked = [];
let disposed = 0;
const editor = (list) => ({
  namespace: () => {},
  add: (tool) => list.push(tool),
  update() {}, remove() {}, list() { return []; }, get() {},
});
const rpcRegistrations = [];
const rpc = Object.assign(
  (token) => new Proxy({}, {
    get: (_target, method) => async (input) => {
      const entry = rpcRegistrations.find((e) => e.token === token);
      if (!entry) throw new Error(`no RPC registration for ${String(token)}`);
      return entry.impl[method](input, {});
    },
  }),
  {
    register: async (token, impl) => {
      const entry = { token, impl, disposed: false };
      rpcRegistrations.push(entry);
      return { dispose: () => { entry.disposed = true; }, events: { emit() {} } };
    },
  },
);
const entryPuts = [];
const promptHooks = [];
const permHooks = [];
const sessionGenCalls = [];
const skills = [];
const ctx = {
  options: { dataDir: root },
  location: { directory: root, project: { id: 'oc-test', canonical: root } },
  skill: {
    transform: async (fn) => {
      fn({
        add: (skill) => skills.push(skill),
        get: (id) => skills.find((skill) => skill.id === id),
        list: () => [...skills],
        update() {}, remove() {},
      });
      return { dispose() {} };
    },
  },
  rpc,
  session: {
    context: async () => [{ role: 'user', parts: [{ type: 'text', text: 'hello ahmet.yilmaz@gmail.com' }] }],
    generate: async (args) => {
      sessionGenCalls.push(args);
      if (args.prompt.includes('Suggest up to 8 features')) {
        return { text: JSON.stringify([
          { title: 'Dark mode', why: 'users ask' },
          { title: 'Dark mode', why: 'duplicate' },
          { title: 'mail a@b.com feature', why: 'secret-ish' },
        ]) };
      }
      if (args.prompt.includes('memory notes worth keeping')) {
        return { text: JSON.stringify([
          { text: 'Use pnpm', why: 'stated twice', global: true },
          { text: 'Via tool', why: 'already saved', global: true },
          { text: 'mail a@b.com', why: 'secret-ish', global: false },
          { text: 'Use pnpm', why: 'duplicate', global: true },
        ]) };
      }
      return { text: args.prompt.includes('handoff note') ? 'HANDOFF-TEXT' : 'IMPROVED-TEXT' };
    },
    hook: async (name, fn) => { promptHooks.push({ name, fn }); return { dispose() {} }; },
    instructions: {
      entry: {
        put: async (entry) => { entryPuts.push(entry); },
        remove: async () => {},
      },
    },
  },
  tool: { transform: async (fn) => { fn(editor(tools)); return { dispose: () => { disposed += 1; } }; } },
  permission: {
    assert: async (input) => { asked.push(input); },
    hook: async (name, fn) => { permHooks.push({ name, fn }); return { dispose() {} }; },
  },
};

const treeOf = (dir, base = dir) => readdirSync(dir, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? treeOf(join(dir, entry.name), base) : [join(dir, entry.name).slice(base.length + 1)]));

try {
  // The vendored core in opencode/src/pdos must stay byte-identical to src/pdos: npm pack ships
  // only this package, and a drifted copy would run different code on OpenCode than on dsh.
  const here = dirname(fileURLToPath(import.meta.url));
  const coreA = join(here, '..', 'src', 'pdos');
  const coreB = join(here, '..', 'opencode', 'src', 'pdos');
  const filesA = treeOf(coreA).sort();
  assert.deepEqual(treeOf(coreB).sort(), filesA, 'the vendored PDOS core has the same files as src/pdos');
  // Goal/spec records live only on the OpenCode side now (the dsh core dropped them): the vendored
  // copy carries that one delta, so drift is checked after stripping exactly those additions.
  const stripGoalSpec = (file, text) => {
    let out = text;
    if (file === 'domain/ids.mjs') out = out.replace("  goal: 'gol',\n  spec: 'spc',\n", '');
    if (file === 'domain/records.mjs') {
      out = out.replace("export const GOAL_STATUSES = ['OPEN', 'ACHIEVED', 'DROPPED'];\n", '');
      const start = out.indexOf('/** A goal:');
      const end = out.indexOf('/** A deployment tracking record');
      if (start >= 0 && end > start) out = out.slice(0, start) + out.slice(end);
      out = out.replace("['projectId', 'goalId', 'parentId']", "['projectId', 'parentId']");
      out = out.replace("field === 'projectId' ? 'project' : field === 'goalId' ? 'goal' : 'task'", "field === 'projectId' ? 'project' : 'task'");
      out = out.replace('    goalId: input.goalId ?? null,\n', '');
    }
    if (file === 'engine/commands.mjs') {
      for (const line of ['  normalizeGoal,\n', '  normalizeSpec,\n', '  validateGoal,\n', '  validateSpec,\n']) out = out.replace(line, '');
      out = out.replace("'projectId', 'goalId', 'parentId',", "'projectId', 'parentId',");
      out = out.replace("    case 'goal.upsert': return { goalId: p.goal.id, revision: p.goal.revision };\n", '');
      out = out.replace("    case 'spec.upsert': return { specId: p.spec.id, version: p.spec.version };\n", '');
      out = out.replace('      goalId: payload.goalId,\n', '');
      out = out.replace("    checkRefExists(state.goals, task.goalId, 'goal');\n", '');
      out = out.replace("    if (patch.goalId !== undefined) checkRefExists(state.goals, patch.goalId, 'goal');\n", '');
      const start = out.indexOf("  'goal.upsert'(state, payload, { ids, now }) {");
      const end = out.indexOf("  'deployment.upsert'(state, payload, { ids, now }) {");
      if (start >= 0 && end > start) out = out.slice(0, start) + out.slice(end);
    }
    if (file === 'store/snapshot.mjs') {
      out = out.replace('    goals: {},\n    specs: {},\n', '');
      out = out.replace('  if (!state.goals) state.goals = {}; // additive: same for goals\n', '');
      out = out.replace('  if (!state.specs) state.specs = {}; // additive: same for specs\n', '');
      const start = out.indexOf("    case 'goal.upsert':");
      const end = out.indexOf("    case 'deployment.upsert':");
      if (start >= 0 && end > start) out = out.slice(0, start) + out.slice(end);
    }
    return out;
  };
  for (const file of filesA) {
    assert.equal(stripGoalSpec(file, readFileSync(join(coreB, file), 'utf8')), readFileSync(join(coreA, file), 'utf8'), `vendored core drifted: ${file}`);
  }
  // The untangle-codebase skill ships byte-identical with its LICENSE (MIT, © 2026 Maze).
  assert.equal(
    readFileSync(join(here, '..', 'opencode', 'src', 'skills', 'untangle-codebase', 'SKILL.md'), 'utf8'),
    readFileSync(join(here, '..', 'assets', 'skills', 'untangle-codebase', 'SKILL.md'), 'utf8'),
    'vendored untangle-codebase SKILL.md drifted',
  );
  assert.ok(readFileSync(join(here, '..', 'opencode', 'src', 'skills', 'untangle-codebase', 'LICENSE'), 'utf8').includes('MIT'));

  const dispose = await plugin.setup(ctx);
  assert.equal(plugin.id, PLUGIN_ID);
  assert.deepEqual(tools.map((t) => t.name).sort(), ['assistant_notify', 'backup_create', 'ci_status', 'context_breakdown', 'deployment_run', 'deployment_upsert', 'goal_upsert', 'handoff', 'idea_capture', 'issue_report', 'maintenance_scan', 'memory_export', 'memory_history', 'memory_put', 'memory_suggest', 'merge_readiness', 'model_route', 'plan_next_steps', 'project_upsert', 'prompt_improve', 'rescue_console', 'session_doctor', 'spec_upsert', 'task_create', 'task_list', 'task_transition', 'task_verify', 'usage_report']);
  assert.equal(dataDirOf(ctx), root);
  assert.equal(instanceIdOf(root), instanceIdOf(root), 'the instance id is stable');

  const tool = (name) => tools.find((t) => t.name === name);
  const created = JSON.parse((await tool('task_create').execute({ title: 'First task', acceptance: ['a test passes'] }, session)).content);
  assert.match(created.taskId, /^tsk_/);
  assert.deepEqual(asked.at(-1), {
    sessionID: 'ses_abc', agent: 'build', source: { type: 'tool', messageID: 'msg_1', id: 'call-1' }, action: 'pdos.task.create', resources: ['First task'],
  });

  // The same call id twice: one task (operation id).
  const again = JSON.parse((await tool('task_create').execute({ title: 'Other' }, session)).content);
  assert.equal(again.taskId, created.taskId);

  // Linked to the session as a platform-qualified reference.
  const list = JSON.parse((await tool('task_list').execute({}, session)).content);
  assert.equal(list.tasks.length, 1);
  assert.equal(list.tasks[0].sessions[0], `opencode:${instanceIdOf(root)}:ses_abc`);

  // The GUI reads the same tasks over the registered RPC (same listing as the tool).
  assert.equal(rpcRegistrations.length, 1);
  assert.deepEqual(rpcRegistrations[0].token, PDOS_RPC);
  const rpcList = await rpcRegistrations[0].impl.list({}, {});
  assert.equal(rpcList.rev, list.rev);
  assert.deepEqual(rpcList.tasks, list.tasks);

  // RPC writes run the same typed commands: create, transition, guarded verify, ideas.
  const rpcImpl = rpcRegistrations[0].impl;
  const askedBeforeRpc = asked.length;
  const rpcCreated = await rpcImpl.create({ title: 'Via RPC' }, {});
  assert.equal(asked.length, askedBeforeRpc, 'RPC calls without a session context skip permission.assert');
  assert.match(rpcCreated.taskId, /^tsk_/);
  const rpcDetail = await rpcImpl.get({ taskId: rpcCreated.taskId }, {});
  assert.equal(rpcDetail.task.title, 'Via RPC');
  assert.equal(rpcDetail.task.status, 'BACKLOG');
  assert.equal(rpcDetail.task.priority, 'P2');
  await assert.rejects(() => rpcImpl.verify({ taskId: rpcCreated.taskId, result: 'PASS', checks: [{ name: 'c', result: 'PASS' }] }, {}), /verification is recorded only/);
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'READY' }, {})).to, 'READY');
  // RUNNING attaches a fresh lease automatically; the full lifecycle then passes.
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'RUNNING' }, {})).to, 'RUNNING');
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'PAUSED' }, {})).to, 'PAUSED');
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'RUNNING' }, {})).to, 'RUNNING');
  assert.deepEqual(await rpcImpl.verify({ taskId: rpcCreated.taskId, result: 'PASS', checks: [{ name: 'rpc check', result: 'PASS' }] }, {}), { taskId: rpcCreated.taskId, result: 'PASS' });
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'VERIFYING' }, {})).to, 'VERIFYING');
  assert.equal((await rpcImpl.transition({ taskId: rpcCreated.taskId, to: 'COMPLETED' }, {})).to, 'COMPLETED');
  const rpcIdea = await rpcImpl.ideaCapture({ text: 'An idea from the panel' }, {});
  assert.match(rpcIdea.ideaId, /^ida_/);
  assert.deepEqual((await rpcImpl.ideas({}, {})).ideas.map((idea) => [idea.text, idea.triage]), [['An idea from the panel', 'NEW']]);
  assert.deepEqual(await rpcImpl.ideaTriage({ ideaId: rpcIdea.ideaId, triage: 'ACCEPTED' }, {}), { ideaId: rpcIdea.ideaId, triage: 'ACCEPTED' });
  const rpcStatus = await rpcImpl.status({}, {});
  assert.equal(rpcStatus.platform, 'opencode');
  assert.ok(rpcStatus.tasks >= 2 && rpcStatus.ideas >= 1, `status counts: ${JSON.stringify(rpcStatus)}`);
  const rpcToday = await rpcImpl.today({}, {});
  assert.ok(Array.isArray(rpcToday.attention) && Array.isArray(rpcToday.ready));
  const rpcDoctor = await rpcImpl.doctor({}, {});
  assert.equal(rpcDoctor.platform, 'opencode');
  assert.equal(rpcDoctor.snapshotOk, true);
  assert.ok(rpcDoctor.tasks >= 2 && rpcDoctor.executions >= 2, `doctor counts: ${JSON.stringify(rpcDoctor)}`);
  assert.equal(JSON.parse((await tool('session_doctor').execute({}, { ...session, id: 'call-doctor' })).content).snapshotOk, true);
  const rpcIssue = await rpcImpl.issueReport({ type: 'bug', description: 'Broken panel' }, {});
  assert.match(rpcIssue.text, /# Composer Plus issue \(bug\)/);
  assert.match(rpcIssue.text, /Broken panel/);
  assert.match(rpcIssue.text, /Snapshot checksum: ok/);
  assert.match((await tool('issue_report').execute({ type: 'question', description: 'How?' }, { ...session, id: 'call-issue' })).content, /# Composer Plus issue \(question\)/);
  const todayTask = await rpcImpl.create({ title: 'Today task' }, {});
  await rpcImpl.transition({ taskId: todayTask.taskId, to: 'READY' }, {});
  assert.ok((await rpcImpl.today({}, {})).ready.some((item) => item.taskId === todayTask.taskId), 'today lists the READY task');
  const rpcMemory = await rpcImpl.memoryPut({ scope: 'global', text: 'Prefer short answers' }, {});
  assert.match(rpcMemory.memoryId, /^mem_/);
  assert.deepEqual((await rpcImpl.memoryList({}, {})).memories.map((m) => [m.scope, m.text]), [['global', 'Prefer short answers']]);
  assert.deepEqual(await rpcImpl.memoryRemove({ memoryId: rpcMemory.memoryId }, {}), { memoryId: rpcMemory.memoryId });
  assert.deepEqual((await rpcImpl.memoryList({}, {})).memories, []);

  // The chat tools expose the same writes: verify is refused on a READY task, ideas capture.
  assert.match((await tool('task_verify').execute({ taskId: rpcCreated.taskId, result: 'PASS', checks: [{ name: 'c', result: 'PASS' }] }, { ...session, id: 'call-verify' })).content, /Refused/);
  assert.match(JSON.parse((await tool('idea_capture').execute({ text: 'An idea from chat' }, { ...session, id: 'call-idea' })).content).ideaId, /^ida_/);
  assert.match(JSON.parse((await tool('memory_put').execute({ scope: 'global', text: 'Via tool' }, { ...session, id: 'call-memory' })).content).memoryId, /^mem_/);
  const rpcProject = await rpcImpl.projectUpsert({ name: 'Portfolio Proj', roots: [root], autonomy: 3 }, {});
  assert.match(rpcProject.projectId, /^prj_/);
  assert.ok((await rpcImpl.projectsList({}, {})).projects.some((p) => p.name === 'Portfolio Proj' && p.autonomy === 3));
  assert.match(JSON.parse((await tool('project_upsert').execute({ name: 'Tool Proj', roots: [root] }, { ...session, id: 'call-proj' })).content).projectId, /^prj_/);
  assert.ok((await rpcImpl.doctor({}, {})).projects >= 2, 'doctor counts projects');
  const rpcDeployment = await rpcImpl.deploymentUpsert({ projectId: rpcProject.projectId, environment: 'staging', ref: 'abc123' }, {});
  assert.match(rpcDeployment.deploymentId, /^dep_/);
  assert.ok((await rpcImpl.deploymentsList({ projectId: rpcProject.projectId }, {})).deployments.some((d) => d.environment === 'staging' && d.status === 'PENDING'));
  assert.match(JSON.parse((await tool('deployment_upsert').execute({ projectId: rpcProject.projectId, environment: 'production', ref: 'v1', status: 'ACTIVE' }, { ...session, id: 'call-dep' })).content).deploymentId, /^dep_/);

  // Deploy execution: only operator-configured argv runs; the outcome lands on the record.
  const deployDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'deployplace'), deployCommands: { staging: ['true'], broken: ['false'] } },
  });
  const deployImpl = rpcRegistrations.at(-1).impl;
  const deployProject = await deployImpl.projectUpsert({ name: 'Deploy Proj', roots: [root] }, {});
  const runOk = await deployImpl.deploymentRun({ projectId: deployProject.projectId, environment: 'staging', ref: 'v1' }, {});
  assert.equal(runOk.ok, true);
  const runBad = await deployImpl.deploymentRun({ projectId: deployProject.projectId, environment: 'broken' }, {});
  assert.equal(runBad.ok, false);
  await assert.rejects(() => deployImpl.deploymentRun({ projectId: deployProject.projectId, environment: 'qa' }, {}), /no deploy command configured/);
  const depList = await deployImpl.deploymentsList({ projectId: deployProject.projectId }, {});
  assert.deepEqual(depList.deployments.map((d) => d.status).sort(), ['FAILED', 'SUCCEEDED']);
  const deployTool = tools.filter((t) => t.name === 'deployment_run').at(-1);
  assert.equal(JSON.parse((await deployTool.execute({ projectId: deployProject.projectId, environment: 'staging' }, { ...session, id: 'call-deprun' })).content).ok, true);
  await deployDispose();
  const rpcGoal = await rpcImpl.goalUpsert({ title: 'Spec goal', projectId: rpcProject.projectId }, {});
  assert.match(rpcGoal.goalId, /^gol_/);
  assert.equal(rpcGoal.revision, 1);
  const rpcSpec = await rpcImpl.specUpsert({ goalId: rpcGoal.goalId, requirements: [{ id: 'R1', ears: 'When done, tests pass', priority: 'P0' }] }, {});
  assert.equal(rpcSpec.version, 1);
  const rpcSpec2 = await rpcImpl.specUpsert({ specId: rpcSpec.specId, goalId: rpcGoal.goalId, requirements: [{ id: 'R1', ears: 'Updated requirement', priority: 'P1' }] }, {});
  assert.equal(rpcSpec2.version, 2);
  assert.equal((await rpcImpl.specGet({ specId: rpcSpec.specId }, {})).spec.requirements[0].ears, 'Updated requirement');
  assert.equal((await rpcImpl.goalGet({ goalId: rpcGoal.goalId }, {})).goal.title, 'Spec goal');
  assert.match(JSON.parse((await tool('spec_upsert').execute({ goalId: rpcGoal.goalId, requirements: [{ id: 'R2', ears: 'Tool spec', priority: 'P2' }] }, { ...session, id: 'call-spec' })).content).specId, /^spc_/);
  assert.deepEqual(await rpcImpl.routing({ taskId: created.taskId }, {}), { taskId: created.taskId, model: null, source: 'none', refused: null });
  assert.deepEqual(JSON.parse((await tool('model_route').execute({ taskId: created.taskId }, { ...session, id: 'call-route' })).content), { taskId: created.taskId, model: null, source: 'none', refused: null });

  // Merge readiness against a real temporary git repository (clean, then dirty).
  const repoDir = join(root, 'repo-fixture');
  mkdirSync(repoDir);
  const git = (...args) => execFileSync('git', ['-C', repoDir, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 'T');
  writeFileSync(join(repoDir, 'a.txt'), 'one\n');
  git('add', '.');
  git('commit', '-q', '-m', 'init');
  const mr1 = await rpcImpl.mergeReadiness({ directory: repoDir }, {});
  assert.equal(mr1.available, true);
  assert.equal(mr1.changedFiles, 0);
  assert.equal(typeof mr1.branch, 'string');
  assert.equal(typeof mr1.ci.available, 'boolean');
  writeFileSync(join(repoDir, 'b.txt'), 'two\n');
  const mr2 = await rpcImpl.mergeReadiness({ directory: repoDir }, {});
  assert.equal(mr2.changedFiles, 1);
  assert.deepEqual(mr2.files, ['b.txt']);
  assert.equal(JSON.parse((await tool('merge_readiness').execute({ directory: repoDir }, { ...session, id: 'call-merge' })).content).available, true);

  // Maintenance scan over the same fixture; opt-in tasks dedupe on the second run.
  writeFileSync(join(repoDir, 'code.js'), '// TODO one\n// FIXME two\n'.repeat(12));
  writeFileSync(join(repoDir, 'package.json'), '{"name":"fix","version":"1.0.0"}\n');
  const scan = await rpcImpl.maintenanceScan({ directory: repoDir }, {});
  const scanKinds = scan.findings.map((finding) => finding.kind);
  assert.ok(scanKinds.includes('git-dirty'));
  assert.ok(scanKinds.includes('todo-debt'));
  assert.ok(scanKinds.includes('no-readme'));
  const maint1 = await rpcImpl.maintenanceTasks({ directory: repoDir }, {});
  assert.ok(maint1.created.length >= 2, `maintenance tasks created: ${JSON.stringify(maint1)}`);
  const maint2 = await rpcImpl.maintenanceTasks({ directory: repoDir }, {});
  assert.equal(maint2.created.length, 0);
  assert.ok(maint2.skipped.length >= 2);
  assert.ok(JSON.parse((await tool('maintenance_scan').execute({ directory: repoDir }, { ...session, id: 'call-maint' })).content).findings.some((f) => f.kind === 'todo-debt'));

  // CI status parses gh run list output (fake gh on PATH keeps this hermetic).
  const fakeBin = join(root, 'fakebin');
  mkdirSync(fakeBin);
  writeFileSync(join(fakeBin, 'gh'), "#!/bin/sh\ncat <<'JSON'\n[{\"name\":\"CI\",\"status\":\"completed\",\"conclusion\":\"success\",\"url\":\"https://example.invalid/runs/1\",\"createdAt\":\"2026-12-09T00:00:00Z\"},{\"name\":\"Deploy\",\"status\":\"in_progress\",\"conclusion\":\"\",\"url\":\"https://example.invalid/runs/2\",\"createdAt\":\"2026-12-09T01:00:00Z\"}]\nJSON\n");
  chmodSync(join(fakeBin, 'gh'), 0o755);
  const previousPath = process.env.PATH;
  process.env.PATH = `${fakeBin}${delimiter}${previousPath ?? ''}`;
  try {
    const ci = await rpcImpl.ciStatus({ directory: repoDir }, {});
    assert.equal(ci.available, true);
    assert.equal(ci.runs.length, 2);
    assert.equal(ci.runs[0].conclusion, 'success');
    assert.equal(ci.runs[1].status, 'in_progress');
    assert.equal(JSON.parse((await tool('ci_status').execute({ directory: repoDir }, { ...session, id: 'call-ci' })).content).available, true);
  } finally {
    process.env.PATH = previousPath;
  }
  const suggestResult = JSON.parse((await tool('memory_suggest').execute({}, { ...session, id: 'call-suggest' })).content);
  assert.deepEqual(suggestResult.suggestions, [{ text: 'Use pnpm', why: 'stated twice', global: true }]);
  assert.deepEqual((await rpcImpl.memorySuggest({ sessionId: 'ses_abc' }, {})).suggestions.length, 1);
  const histMemory = await rpcImpl.memoryPut({ scope: 'global', text: 'History note', staleAt: 1 }, {});
  const hist = await rpcImpl.memoryHistory({ memoryId: histMemory.memoryId }, {});
  assert.equal(hist.entries.length, 1);
  assert.equal(hist.entries[0].text, 'History note');
  assert.match((await rpcImpl.memoryExport({}, {})).text, /History note/);
  assert.ok((await rpcImpl.doctor({}, {})).staleMemories >= 1, 'doctor counts stale memories');
  assert.match(JSON.parse((await tool('memory_history').execute({ memoryId: histMemory.memoryId }, { ...session, id: 'call-hist' })).content).entries[0].type, /memory\.put/);
  assert.match((await tool('memory_export').execute({}, { ...session, id: 'call-exp' })).content, /PDOS memories/);

  // Feature ideas: summary-driven suggestions, history excludes repeats, later list works.
  writeFileSync(join(root, 'README.md'), '# Proj\nA test project.');
  writeFileSync(join(root, 'package.json'), '{"name":"proj"}');
  const ideas1 = await rpcImpl.featureIdeas({ sessionId: 'ses_abc', directory: root }, {});
  assert.deepEqual(ideas1.features, [{ title: 'Dark mode', why: 'users ask' }]);
  assert.deepEqual((await rpcImpl.featureIdeas({ sessionId: 'ses_abc', directory: root }, {})).features, []);
  assert.deepEqual(await rpcImpl.featureLaterSave({ directory: root, title: 'Dark mode', why: 'users ask' }, {}), { ok: true });
  assert.deepEqual((await rpcImpl.featureLaterGet({ directory: root }, {})).ideas, [{ title: 'Dark mode', why: 'users ask' }]);
  assert.deepEqual(await rpcImpl.featureLaterRemove({ directory: root, title: 'Dark mode' }, {}), { ok: true });
  assert.deepEqual((await rpcImpl.featureLaterGet({ directory: root }, {})).ideas, []);

  // Planned steps: validated, stored per session, synced into the pdos-plan entry, clearable.
  const planTool = tool('plan_next_steps');
  const planResult = JSON.parse((await planTool.execute({ steps: [
    { id: 'build', after: 'root', when: 'always', tool: 'bash', arguments: { command: 'npm run build' } },
    { id: 'test', after: 'build', when: 'ok', tool: 'bash', arguments: { command: 'npm test' } },
  ] }, { ...session, id: 'call-plan' })).content);
  assert.deepEqual(planResult.saved, ['build', 'test']);
  assert.equal(entryPuts.at(-1).key, 'pdos-plan');
  assert.match(entryPuts.at(-1).value, /build/);
  assert.match((await planTool.execute({ steps: [{ id: 'x', after: 'nope', when: 'ok', tool: 'bash', arguments: {} }] }, { ...session, id: 'call-plan-bad' })).content, /Refused/);
  assert.deepEqual((await rpcImpl.planGet({ sessionId: 'ses_abc' }, {})).steps.map((s) => s.id), ['build', 'test']);
  assert.deepEqual(await rpcImpl.planClear({ sessionId: 'ses_abc' }, {}), { ok: true });
  assert.deepEqual((await rpcImpl.planGet({ sessionId: 'ses_abc' }, {})).steps, []);

  // Backup copies the live store outside itself (sync copy: no append can interleave).
  const backupResult = JSON.parse((await tool('backup_create').execute({}, { ...session, id: 'call-backup' })).content);
  assert.match(backupResult.path, /pdos-backups/);
  assert.ok(existsSync(join(backupResult.path, 'events.jsonl')) || existsSync(join(backupResult.path, 'snapshot.json')));
  assert.match((await rpcImpl.backup({}, {})).path, /pdos-backups/);

  // The prompt hook keeps the session's pdos-memory instructions entry current (idempotent put).
  assert.ok(promptHooks.some((hook) => hook.name === 'prompt'));
  assert.equal(entryPuts.filter((entry) => entry.key === 'pdos-memory').at(-1).key, 'pdos-memory');
  assert.match(entryPuts.filter((entry) => entry.key === 'pdos-memory').at(-1).value, /Via tool/);
  await promptHooks.find((hook) => hook.name === 'prompt').fn({ sessionID: 'ses_abc' });
  assert.match(entryPuts.filter((entry) => entry.key === 'pdos-memory').at(-1).value, /Via tool/);

  // The same hook leaves prompt text untouched (no masking layer on OpenCode).
  const maskEvent = { sessionID: 'ses_abc', prompt: { text: 'Mail ahmet.yilmaz@gmail.com kart 4111 1111 1111 1111' } };
  await promptHooks.find((hook) => hook.name === 'prompt').fn(maskEvent);
  assert.equal(maskEvent.prompt.text, 'Mail ahmet.yilmaz@gmail.com kart 4111 1111 1111 1111', 'prompt text is not masked');
  assert.ok(!existsSync(join(root, 'privacy', 'ses_abc.json')), 'no privacy vault is written');

  // Handoff + prompt improve go through session.generate with the raw transcript.
  const handoffResult = await tool('handoff').execute({}, { ...session, id: 'call-handoff' });
  assert.match(handoffResult.content, /HANDOFF-TEXT/);
  assert.match(sessionGenCalls.at(-1).prompt, /Open issues/);
  assert.ok(sessionGenCalls.at(-1).prompt.includes('ahmet.yilmaz@gmail.com'), 'handoff transcript is raw');
  const improveResult = await tool('prompt_improve').execute({ text: 'draft fix mail a@b.com please' }, { ...session, id: 'call-improve' });
  assert.match(improveResult.content, /IMPROVED-TEXT/);
  assert.ok(sessionGenCalls.at(-1).prompt.includes('a@b.com'), 'improve draft is raw');

  // The untangle-codebase skill registered once (later setups see it via editor.get and skip).
  const untangleSkills = skills.filter((skill) => skill.id === 'untangle-codebase');
  assert.equal(untangleSkills.length, 1);
  assert.equal(untangleSkills[0].autoinvoke, false);
  assert.match(untangleSkills[0].content, /Treat this as a goal/);
  assert.ok(existsSync(untangleSkills[0].path));

  // The Turkish skill registers model-invocable with its references beside it.
  const turkishSkill = skills.find((skill) => skill.id === 'turkish-anti-ai-skill');
  assert.ok(turkishSkill, 'turkish skill registered');
  assert.equal(turkishSkill.autoinvoke, true);
  assert.match(turkishSkill.content, /Türkçe/);
  assert.ok(existsSync(turkishSkill.path));
  assert.ok(existsSync(join(dirname(turkishSkill.path), 'references', 'tdk-ve-noktalama.md')));

  // Permission guards: default protected patterns deny secrets, templates pass, blocked
  // rules come from plugin options (separate setup so the main default stays untouched).
  const evaluate = permHooks.find((hook) => hook.name === 'evaluate')?.fn;
  assert.equal(typeof evaluate, 'function');
  writeFileSync(join(root, '.env'), 'SECRET=1');
  writeFileSync(join(root, 'server.pem'), 'KEY');
  const envEvent = { action: 'edit', resources: [join(root, '.env')], effect: 'allow' };
  await evaluate(envEvent);
  assert.equal(envEvent.effect, 'deny');
  assert.match(envEvent.message, /Protected file/);
  const pemEvent = { action: 'read', resources: [join(root, 'server.pem')], effect: 'allow' };
  await evaluate(pemEvent);
  assert.equal(pemEvent.effect, 'deny');
  const templateEvent = { action: 'edit', resources: [join(root, '.env.example')], effect: 'allow' };
  await evaluate(templateEvent);
  assert.equal(templateEvent.effect, 'allow', 'a new .env.example is a template, not a secret');
  const guardHooksBefore = permHooks.length;
  const disposedBeforeGuard = disposed;
  const guardDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'guardplace'), blockedRules: ['rm *', { rule: 'npm publish', mode: 'ask' }] },
  });
  const guardEvaluate = permHooks.slice(guardHooksBefore).find((hook) => hook.name === 'evaluate')?.fn;
  const rmEvent = { action: 'bash', resources: ['rm -rf build'], effect: 'allow' };
  await guardEvaluate(rmEvent);
  assert.equal(rmEvent.effect, 'deny');
  const nestedEvent = { action: 'bash', resources: ['bash -c -x "rm x"'], effect: 'allow' };
  await guardEvaluate(nestedEvent);
  assert.equal(nestedEvent.effect, 'deny', 'nested bash -c text is read again');
  // 2026-12-17: bash reads "ls\r#" as one word (no comment); pwsh reads \r as a newline and NBSP as white space.
  // Merge review (P2): pwsh trims a switch word of its command line, so "-Command\r" (from bash) runs its text.
  for (const [action, command] of [['bash', 'ls\r# ; rm x'], ['pwsh', 'ls # x\rrm x'], ['pwsh', 'rm\u00a0x'], ['bash', 'pwsh -Command\r "rm x"'], ['bash', 'pwsh -c\r "rm x"']]) {
    const crEvent = { action, resources: [command], effect: 'allow' };
    await guardEvaluate(crEvent);
    assert.equal(crEvent.effect, 'deny', `${action}: ${JSON.stringify(command)}`);
  }
  const crlfEvent = { action: 'bash', resources: ['npm publish\r\n'], effect: 'allow' };
  await guardEvaluate(crlfEvent);
  assert.equal(crlfEvent.effect, 'ask', 'a CRLF line: "publish\\r" matches publish');
  const askEvent = { action: 'bash', resources: ['npm publish --tag next'], effect: 'allow' };
  await guardEvaluate(askEvent);
  assert.equal(askEvent.effect, 'ask');
  const okEvent = { action: 'bash', resources: ['echo ok'], effect: 'allow' };
  await guardEvaluate(okEvent);
  assert.equal(okEvent.effect, 'allow');
  await guardDispose();
  assert.equal(disposed, disposedBeforeGuard + 1, 'the guard setup disposed its own registration');

  // assistantFree: the registered assistant session is denied long-work actions only.
  await rpcImpl.assistantRegister({ sessionId: 'ses_assistant' }, {});
  const freeShell = { sessionID: 'ses_assistant', action: 'shell', resources: ['ls'], effect: 'allow' };
  await evaluate(freeShell);
  assert.equal(freeShell.effect, 'deny');
  assert.match(freeShell.message, /subagent tool in the background/);
  const freeSub = { sessionID: 'ses_assistant', action: 'subagent', resources: ['general'], effect: 'allow' };
  await evaluate(freeSub);
  assert.equal(freeSub.effect, 'allow');
  const freePdos = { sessionID: 'ses_assistant', action: 'pdos.task.create', resources: ['x'], effect: 'allow' };
  await evaluate(freePdos);
  assert.equal(freePdos.effect, 'allow');
  const contextHook = promptHooks.find((hook) => hook.name === 'context')?.fn;
  assert.equal(typeof contextHook, 'function');
  const ctxEvent = { sessionID: 'ses_assistant', system: [] };
  await contextHook(ctxEvent);
  assert.match(ctxEvent.system[0].text, /assistantFree/);
  const otherCtxEvent = { sessionID: 'ses_other', system: [] };
  await contextHook(otherCtxEvent);
  assert.equal(otherCtxEvent.system.length, 0);

  // Advisor: registered only with a configured model; masked transcript, limited uses,
  // and no subagent sessions.
  const genCalls = [];
  const pushSends = [];
  const advisorDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'advisorplace'), advisor: { model: { providerID: 'test', id: 'advisor-model' } } },
    experimental: {
      generate: { text: async (args) => { genCalls.push(args); return { text: 'Use approach B' }; } },
      push: { send: async (args) => { pushSends.push(args); } },
    },
    session: {
      ...ctx.session,
      context: async () => [{ role: 'user', parts: [{ type: 'text', text: 'hello ahmet.yilmaz@gmail.com' }] }],
      get: async ({ sessionID }) => (sessionID === 'ses_child' ? { id: sessionID, parentID: 'ses_parent' } : { id: sessionID }),
    },
  });
  const advisorTool = tools.filter((t) => t.name === 'advisor').at(-1);
  assert.ok(advisorTool, 'advisor registered when a model is configured');
  const adv1 = await advisorTool.execute({}, { sessionID: 'ses_adv', id: 'call-adv-1' });
  assert.match(adv1.content, /Advice from test\/advisor-model \(use 1 of 3/);
  assert.match(adv1.content, /Use approach B/);
  assert.ok(genCalls[0].prompt.includes('ahmet.yilmaz@gmail.com'), 'transcript raw before the advisor call');
  assert.match(JSON.parse((await advisorTool.execute({}, { sessionID: 'ses_child', id: 'call-adv-child' })).content).error, /subagent/);
  await advisorTool.execute({}, { sessionID: 'ses_adv', id: 'call-adv-2' });
  await advisorTool.execute({}, { sessionID: 'ses_adv', id: 'call-adv-3' });
  const adv4 = JSON.parse((await advisorTool.execute({}, { sessionID: 'ses_adv', id: 'call-adv-4' })).content);
  assert.match(adv4.error, /use limit/);
  assert.equal(genCalls.length, 3);
  const notifyTool = tools.filter((t) => t.name === 'assistant_notify').at(-1);
  assert.deepEqual(JSON.parse((await notifyTool.execute({ body: 'Task done' }, { sessionID: 'ses_adv', id: 'call-notify' })).content), { ok: true });
  assert.equal(pushSends.length, 1);
  assert.equal(pushSends[0].id, 'pdos-ses_adv');
  assert.equal(pushSends[0].sessionID, 'ses_adv');
  assert.equal(pushSends[0].body, 'Task done');
  await advisorDispose();

  // Usage aggregation sums host step records and ignores everything else.
  const usageDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'usageplace') },
    session: {
      ...ctx.session,
      context: async () => [
        { type: 'assistant', tokens: { input: 100, output: 20 }, cost: 0.5 },
        { type: 'assistant', tokens: { input: 50, output: 5, reasoning: 3 }, cost: 0.25 },
        { type: 'user', text: 'ignore me' },
      ],
    },
  });
  assert.deepEqual(await rpcRegistrations.at(-1).impl.usage({ sessionId: 'ses_u' }, {}), { sessionId: 'ses_u', steps: 2, inputTokens: 150, outputTokens: 25, cost: 0.75 });
  const usageTool = tools.filter((t) => t.name === 'usage_report').at(-1);
  assert.deepEqual(JSON.parse((await usageTool.execute({}, { sessionID: 'ses_u', id: 'call-usage' })).content), { sessionId: 'ses_u', steps: 2, inputTokens: 150, outputTokens: 25, cost: 0.75 });
  await usageDispose();

  // Context breakdown buckets the same records by item type.
  const breakdownDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'ctxplace') },
    session: {
      ...ctx.session,
      context: async () => [
        { type: 'assistant', tokens: { input: 100, output: 20 }, cost: 0.5 },
        { type: 'assistant', tokens: { input: 50, output: 5 }, cost: 0.25 },
        { type: 'compaction', tokens: { input: 10, output: 2 }, cost: 0.1 },
        { type: 'user', text: 'hi' },
        { type: 'system', text: 'sys' },
      ],
    },
  });
  const breakdown = await rpcRegistrations.at(-1).impl.contextBreakdown({ sessionId: 'ses_ctx' }, {});
  assert.equal(breakdown.totalItems, 5);
  assert.equal(breakdown.compactions, 1);
  assert.equal(breakdown.inputTokens, 160);
  assert.equal(breakdown.outputTokens, 27);
  assert.ok(Math.abs(breakdown.cost - 0.85) < 1e-9);
  assert.deepEqual(breakdown.byType[0], { type: 'assistant', count: 2, inputTokens: 150, outputTokens: 25, cost: 0.75 });
  const breakdownTool = tools.filter((t) => t.name === 'context_breakdown').at(-1);
  assert.equal(JSON.parse((await breakdownTool.execute({}, { sessionID: 'ses_ctx', id: 'call-ctx' })).content).totalItems, 5);
  await breakdownDispose();

  // Auto-backup on the immediate tick (opt-in) + a masked rescue bundle file.
  const autoDir = join(root, 'autobackup-place');
  const autoDispose = await plugin.setup({ ...ctx, options: { dataDir: autoDir, autoBackup: { intervalHours: 1 } } });
  await new Promise((resolve) => setTimeout(resolve, 80));
  await autoDispose();
  assert.ok(readdirSync(join(autoDir, 'pdos-backups')).length >= 1, 'auto-backup wrote a timestamped copy');
  const rescue = await rpcImpl.rescueBundle({ directory: repoDir }, {});
  assert.ok(existsSync(rescue.path));
  assert.match(readFileSync(rescue.path, 'utf8'), /PDOS rescue bundle/);
  assert.match(JSON.parse((await tool('rescue_console').execute({ directory: repoDir }, { ...session, id: 'call-rescue' })).content).path, /rescue-/);

  // The shared state machine: READY works, COMPLETED needs evidence.
  assert.match((await tool('task_transition').execute({ taskId: created.taskId, to: 'READY' }, { ...session, id: 'call-2' })).content, /READY/);
  assert.match((await tool('task_transition').execute({ taskId: created.taskId, to: 'COMPLETED' }, { ...session, id: 'call-3' })).content, /Refused: INVALID_TRANSITION/);

  await dispose();
  assert.ok(disposed > disposedBeforeGuard + 1, 'the tool registration is disposed');
  assert.equal(rpcRegistrations[0].disposed, true, 'the RPC registration is disposed on unload');

  // Execution records: the RPC lifecycle opened two attempts (RUNNING x2) and closed both.
  const execReader = new PdosStore(join(root, 'pdos'));
  execReader.open();
  const rpcExecutions = Object.values(execReader.state.executions ?? {}).filter((entry) => entry.taskId === rpcCreated.taskId);
  assert.equal(rpcExecutions.length, 2, 'two execution attempts for the RPC task');
  assert.deepEqual(rpcExecutions.map((entry) => entry.lease.generation).sort(), [1, 2], 'lease generations fence attempts');
  assert.ok(rpcExecutions.every((entry) => entry.endedAt), 'both attempts ended');
  execReader.close();

  // An older OpenCode without the tool API: no tool, a clean unload.
  const oldDispose = await plugin.setup({ options: { dataDir: join(root, 'old') } });
  await oldDispose();

  // A store locked by someone outside the plugin: the tools report the reason instead of throwing.
  const holderDir = join(root, 'locked');
  const holder = new PdosStore(join(holderDir, 'pdos'));
  holder.open();
  const lockedCtx = { ...ctx, options: { dataDir: holderDir }, tool: { transform: async (fn) => { tools.length = 0; fn(editor(tools)); return { dispose() {} }; } } };
  const lockedDispose = await plugin.setup(lockedCtx);
  const locked = JSON.parse((await tool('task_list').execute({}, session)).content);
  assert.equal(locked.error, 'the PDOS store is unavailable');
  assert.match(String(locked.reason), /locked/);
  holder.close();
  await lockedDispose();

  // Two setups on one dir share the store (OpenCode may set up a plugin more than once),
  // and the lock is released only when the last one unloads.
  const sharedCtx = { ...ctx, options: { dataDir: join(root, 'shared') }, tool: { transform: async (fn) => { tools.length = 0; fn(editor(tools)); return { dispose() {} }; } } };
  const firstSetup = await plugin.setup(sharedCtx);
  const secondSetup = await plugin.setup(sharedCtx);
  assert.equal(JSON.parse((await tool('task_list').execute({}, session)).content).error, undefined, 'the second setup reuses the open store');
  await firstSetup();
  assert.equal(JSON.parse((await tool('task_list').execute({}, session)).content).error, undefined, 'the store stays open while one setup holds it');
  await secondSetup();

  // The host loads a fresh module copy per setup (seen live in the OpenCode log): a second copy
  // must reuse the same store through the globalThis registry instead of failing on the writer lock.
  const freshTools = [];
  const freshCtx = { ...ctx, options: { dataDir: join(root, 'freshcopy') }, tool: { transform: async (fn) => { fn(editor(freshTools)); return { dispose() {} }; } } };
  const freshDispose = await plugin.setup(freshCtx);
  freshTools.length = 0;
  const freshCopy = await import('../opencode/src/index.mjs?fresh-copy=1');
  const freshDispose2 = await freshCopy.default.setup(freshCtx);
  const freshList = () => freshTools.find((t) => t.name === 'task_list');
  assert.equal(JSON.parse((await freshList().execute({}, session)).content).error, undefined, 'a fresh module copy reuses the open store');
  await freshDispose();
  assert.equal(JSON.parse((await freshList().execute({}, session)).content).error, undefined, 'the store stays open for the fresh copy after the first unload');
  await freshDispose2();
  const reopened = new PdosStore(join(root, 'freshcopy', 'pdos'));
  reopened.open();
  reopened.close();

  // The store persisted: a second load sees the same task.
  const second = await plugin.setup({ ...ctx, tool: { transform: async (fn) => { tools.length = 0; fn(editor(tools)); return { dispose() {} }; } } });
  const persisted = JSON.parse((await tool('task_list').execute({}, session)).content);
  assert.equal(persisted.tasks.length, 6, 'the tasks survived the unload');
  await second();

  // Project-scope memories join the packet only in a location belonging to that project.
  const seed = new PdosStore(join(root, 'projplace', 'pdos'));
  seed.open();
  const seededProject = seed.execute({ operationId: 'seed-proj', type: 'project.upsert', payload: { project: { name: 'Proj', roots: ['/work/x'] } } });
  seed.execute({ operationId: 'seed-mem', type: 'memory.put', payload: { memory: { scope: 'project', projectId: seededProject.projectId, text: 'Project secret note' } } });
  seed.close();
  const projDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: join(root, 'projplace') },
    location: { directory: '/work/x/sub', project: { id: 'oc-proj', canonical: '/work/x' } },
  });
  entryPuts.length = 0;
  await promptHooks.filter((hook) => hook.name === 'prompt').at(-1).fn({ sessionID: 'ses_proj' });
  assert.match(entryPuts.at(-1).value, /Project secret note/);
  await projDispose();

  // Executor tick: an expired lease recovers (retry -> NEEDS_REVISION) and an autonomy>=3
  // READY task starts in a fresh native session with a lease and an execution record.
  const tickDir = join(root, 'tickplace');
  const tickSeed = new VendoredPdosStore(join(tickDir, 'pdos'));
  tickSeed.open();
  const tickProj = tickSeed.execute({ operationId: 'tick-proj', type: 'project.upsert', payload: { project: { name: 'TickProj', roots: ['/work/tick'], autonomy: 3, routing: { model: { providerID: 'testprov', id: 'routed-model' } } } } });
  const stuck = tickSeed.execute({ operationId: 'tick-stuck', type: 'task.create', payload: { title: 'Stuck', projectId: tickProj.projectId } });
  tickSeed.execute({ operationId: 'tick-stuck-ready', type: 'task.transition', payload: { taskId: stuck.taskId, to: 'READY' } });
  const expiredLease = { ownerId: 'opencode:old', generation: 1, expiresAt: Date.now() - 1000 };
  tickSeed.execute({ operationId: 'tick-stuck-running', type: 'task.transition', payload: { taskId: stuck.taskId, to: 'RUNNING', evidence: { lease: { ownerId: 'opencode:old', generation: 1, expiresAt: Date.now() + 60000 } } } });
  tickSeed.appendEvent({
    type: 'execution.started',
    payload: { execution: { id: tickSeed.ids('execution'), taskId: stuck.taskId, root: '/work/tick', workerId: 'opencode:old', attempt: 1, lease: expiredLease, startedAt: Date.now() - 10000 } },
  });
  const tickGoal = tickSeed.execute({ operationId: 'tick-goal', type: 'goal.upsert', payload: { goal: { title: 'Tick goal', projectId: tickProj.projectId } } });
  tickSeed.execute({ operationId: 'tick-spec', type: 'spec.upsert', payload: { spec: { goalId: tickGoal.goalId, requirements: [{ id: 'R1', ears: 'Tick requirement text', priority: 'P0' }] } } });
  const startable = tickSeed.execute({ operationId: 'tick-ready', type: 'task.create', payload: { title: 'Startable', projectId: tickProj.projectId, goalId: tickGoal.goalId } });
  tickSeed.execute({ operationId: 'edit', type: 'task.update', payload: { taskId: startable.taskId, patch: { acceptance: ['new contract'] } } });
  tickSeed.execute({ operationId: 'tick-ready-go', type: 'task.transition', payload: { taskId: startable.taskId, to: 'READY' } });
  tickSeed.close();
  const tickPrompts = [];
  const tickSwitches = [];
  const tickDispose = await plugin.setup({
    ...ctx,
    options: { dataDir: tickDir },
    location: { directory: '/work/tick', project: { id: 'oc-tick', canonical: '/work/tick' } },
    session: {
      ...ctx.session,
      create: async () => ({ id: 'ses_tick' }),
      switchModel: async (args) => { tickSwitches.push(args); },
      prompt: async (args) => { tickPrompts.push(args); },
      get: async () => { throw new Error('no such session'); },
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.match(tickPrompts[0].text, /acceptanceRevision: 1/);
  const tickApi = rpcRegistrations.at(-1).impl;
  const check = { taskId: startable.taskId, result: 'PASS', checks: [{ name: 'contract', result: 'PASS' }] };
  await assert.rejects(tickApi.verify(check, {}), /stale acceptance revision/);
  const revised = { ...check, acceptanceRevision: 1 };
  await assert.rejects(tickApi.verify({ ...revised, executionId: 'old' }, {}), /stale verification execution/);
  await tickDispose();
  const tickReader = new VendoredPdosStore(join(tickDir, 'pdos'));
  tickReader.open();
  assert.equal(tickReader.state.tasks[stuck.taskId].status, 'NEEDS_REVISION', 'expired lease recovered to NEEDS_REVISION');
  assert.equal(tickReader.state.tasks[startable.taskId].status, 'RUNNING', 'autonomy>=3 task started');
  const started = Object.values(tickReader.state.executions ?? {}).find((entry) => entry.taskId === startable.taskId);
  assert.equal(started?.sessionId, 'ses_tick');
  assert.ok(!started?.endedAt, 'the started execution is open');
  assert.equal(tickPrompts.length, 1);
  assert.match(tickPrompts[0].text, /Startable/);
  assert.match(tickPrompts[0].text, /Tick requirement text/);
  assert.deepEqual(tickSwitches, [{ sessionID: 'ses_tick', model: { providerID: 'testprov', id: 'routed-model' } }]);
  tickReader.close();

  const disposeResume = await plugin.setup({ ...ctx, options: { dataDir: tickDir } });
  const resumeApi = rpcRegistrations.at(-1).impl;
  await resumeApi.transition({ taskId: startable.taskId, to: 'PAUSED' }, {});
  await resumeApi.transition({ taskId: startable.taskId, to: 'RUNNING' }, {});
  await assert.rejects(resumeApi.verify(revised, { sessionID: 'ses_other' }), /stale verification session/);
  await assert.rejects(resumeApi.verify(revised, { sessionId: 'ses_other' }), /stale verification session/);
  await resumeApi.verify(revised, { sessionID: 'ses_tick' });
  await disposeResume();

  const resumedReader = new VendoredPdosStore(join(tickDir, 'pdos'));
  resumedReader.open();
  const resumedRun = Object.values(resumedReader.state.executions).find(entry => entry.taskId === startable.taskId && !entry.endedAt);
  assert.equal(resumedRun.sessionId, started.sessionId);
  assert.ok(resumedRun.lease.generation > started.lease.generation);
  // Named manual acceptance remains a core operation, never an automatic PASS.
  const manualId = startable.taskId;
  resumedReader.execute({ operationId: 'manual', type: 'task.verify', payload: { taskId: manualId,
    verification: { executionId: resumedRun.id, acceptanceRevision: 1, result: 'MANUAL', checks: [{ name: 'inspection', result: 'SKIP' }] } } });
  resumedReader.execute({ operationId: 'inspect', type: 'task.transition', payload: { taskId: manualId, to: 'VERIFYING' } });
  const complete = { taskId: manualId, to: 'COMPLETED' };
  assert.throws(() => resumedReader.execute({ operationId: 'anonymous', type: 'task.transition', payload: complete }), /manual acceptance/);
  resumedReader.execute({ operationId: 'signed', type: 'task.transition', payload: { ...complete, evidence: { acceptedBy: 'Demo reviewer' } } });
  resumedReader.close();

  // The TUI part registers palette/slash commands over a keymap layer; commands call the
  // server RPC through the TUI client and show host dialogs/toasts (no JSX of our own).
  const tuiModule = await import('../opencode/src/tui.ts');
  assert.equal(tuiModule.default.id, 'composer-plus.pdos.tui');
  const tuiDialogs = [];
  const tuiToasts = [];
  const tuiCreated = [];
  let tuiLayer = null;
  const tuiCleanup = tuiModule.default.setup({
    client: {
      rpc: () => ({
        today: async () => ({ rev: 1, attention: [{ taskId: 'tsk_1', title: 'Tui task', status: 'BLOCKED', reason: 'blocked', since: 1 }], ready: [] }),
        list: async () => ({ rev: 1, tasks: [{ id: 'tsk_1', title: 'Tui task', status: 'BLOCKED', sessions: [] }] }),
        create: async ({ title }) => { tuiCreated.push(title); return { taskId: 'tsk_new' }; },
      }),
    },
    keymap: { layer: (factory) => { tuiLayer = factory(); return () => {}; } },
    ui: {
      toast: { show: (toast) => tuiToasts.push(toast) },
      dialog: {
        select: async (args) => { tuiDialogs.push(args); return args.options[0]?.value; },
        prompt: async () => 'Dialog task',
      },
    },
  });
  assert.equal(typeof tuiCleanup, 'function');
  const tuiCommand = (id) => tuiLayer.commands.find((command) => command.id === id);
  assert.deepEqual(tuiLayer.bindings, ['pdos.tasks', 'pdos.create', 'pdos.today']);
  await tuiCommand('pdos.tasks').run();
  assert.equal(tuiDialogs.at(-1).title, 'PDOS tasks');
  assert.deepEqual(tuiDialogs.at(-1).options, [{ title: 'Tui task', value: 'tsk_1', description: 'BLOCKED' }]);
  await tuiCommand('pdos.create').run('');
  assert.deepEqual(tuiCreated, ['Dialog task']);
  await tuiCommand('pdos.today').run();
  assert.match(tuiToasts.at(-1).message, /Tui task — BLOCKED/);
  tuiCleanup();

  // The GUI bundle is plain CommonJS the host evaluates itself: shape, token parity with the
  // server part, and a window setup against a fake GUI ctx (Panel + MenuItem contributions).
  const guiBundle = createRequire(import.meta.url)('../opencode/src/gui.cjs');
  assert.equal(typeof guiBundle.default.setup, 'function');
  assert.equal(typeof guiBundle.default.main, 'function');
  assert.deepEqual(guiBundle.PDOS_RPC, PDOS_RPC, 'GUI and server RPC tokens must not drift');
  guiBundle.default.main({ log: { write() {} } });
  const contributions = [];
  const originalLoad = Module._load;
  Module._load = function (request, ...rest) {
    return request === '@opencode/plugin/gui' ? { Panel: 'PanelToken', MenuItem: 'MenuItemToken', SettingsPage: 'SettingsPageToken' } : originalLoad.call(this, request, ...rest);
  };
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement: (tag = 'div') => ({
      tag,
      style: {},
      children: [],
      listeners: {},
      textContent: '',
      value: '',
      placeholder: '',
      onclick: null,
      appendChild(child) { this.children.push(child); },
      replaceChildren(...nodes) { this.children = [...nodes]; },
      addEventListener(type, fn) { this.listeners[type] = fn; },
    }),
  };
  try {
    const layoutOpened = [];
    const prompted = [];
    const tabOpens = [];
    const assistantRegistered = [];
    const guiTasks = [
      { id: 'tsk_1', title: 'Gui task', status: 'BACKLOG', sessions: [], verificationResult: null },
      { id: 'tsk_2', title: 'Blocked task', status: 'BLOCKED', sessions: [], verificationResult: null },
    ];
    const guiIdeas = [];
    const guiMemories = [];
    const guiLater = [];
    const guiProjects = [];
    const guiDeployments = [{ id: 'dep_1', projectId: 'prj_1', environment: 'staging', ref: 'abc123', status: 'ACTIVE', url: null, createdAt: 1, updatedAt: 1 }];
    let mergeShouldFail = false;
    guiBundle.default.setup({
      id: PLUGIN_ID,
      t: (key) => key,
      add: (token, item) => contributions.push({ token, item }),
      sessions: { current: () => ({ id: 'ses_abc', server: { id: 'srv1' } }), list: () => [{ id: 'ses_abc', server: { id: 'srv1' } }] },
      tabs: { open: (args, opts) => tabOpens.push({ args, opts }), list: () => [], focus() {}, move() {}, close() {} },
      layout: { open: (key, session) => layoutOpened.push([key, session.id]), state: () => 'open' },
      client: {
        session: {
          create: async () => ({ id: 'ses_assistant' }),
          prompt: async (args) => { prompted.push(args); },
        },
        rpc: () => ({
          today: async () => ({
            rev: 1,
            attention: [{ taskId: 'tsk_2', title: 'Blocked task', status: 'BLOCKED', reason: 'blocked', since: 1, createdAt: 1 }],
            ready: [{ taskId: 'tsk_1', title: 'Gui task', status: 'READY', reason: 'ready to start', since: 1, createdAt: 1 }],
            running: [{ taskId: 'tsk_run', title: 'Running task', status: 'RUNNING', reason: 'running', since: 1, createdAt: 1 }],
            doneToday: [{ taskId: 'tsk_done', title: 'Done today', status: 'COMPLETED', reason: 'completed', since: 2, createdAt: 1 }],
          }),
          mergeReadiness: async () => { if (mergeShouldFail) throw new Error('boom'); return { directory: '/work/x', available: true, reason: null, branch: 'main', changedFiles: 1, files: ['src/x.js'], ahead: 0, behind: 0, lastCommit: 'abc1234 init', ci: { available: false, reason: 'gh unavailable', title: null, url: null, total: 0, passed: 0, failed: 0, pending: 0 } }; },
          assistantRegister: async ({ sessionId }) => { assistantRegistered.push(sessionId); return { ok: true }; },
          list: async () => ({ rev: 1, tasks: guiTasks.map((t) => ({ id: t.id, title: t.title, status: t.status, sessions: t.sessions })) }),
          get: async ({ taskId }) => ({ task: { ...guiTasks.find((t) => t.id === taskId), description: '', priority: 'P2', projectId: null, acceptance: [], createdAt: 1, updatedAt: 1 } }),
          create: async ({ title }) => { const t = { id: `tsk_${guiTasks.length + 1}`, title, status: 'BACKLOG', sessions: [], verificationResult: null }; guiTasks.push(t); return { taskId: t.id }; },
          transition: async ({ taskId, to }) => { const t = guiTasks.find((task) => task.id === taskId); const from = t.status; t.status = to; return { taskId, from, to }; },
          verify: async ({ taskId }) => ({ taskId, result: 'PASS' }),
          ideas: async () => ({ rev: 1, ideas: [...guiIdeas] }),
          ideaCapture: async ({ text }) => { guiIdeas.push({ id: 'idea_1', text, source: 'other', triage: 'NEW', createdAt: 1 }); return { ideaId: 'idea_1' }; },
          ideaTriage: async ({ ideaId, triage }) => { guiIdeas.find((idea) => idea.id === ideaId).triage = triage; return { ideaId, triage }; },
          memoryList: async () => ({ rev: 1, memories: [...guiMemories] }),
          memoryPut: async ({ scope, text }) => { const m = { id: `mem_${guiMemories.length + 1}`, scope, text, source: 'manual', projectId: null, sessionId: null, staleAt: null, createdAt: 1, updatedAt: 1 }; guiMemories.push(m); return { memoryId: m.id }; },
          memoryRemove: async ({ memoryId }) => { const i = guiMemories.findIndex((m) => m.id === memoryId); if (i >= 0) guiMemories.splice(i, 1); return { memoryId }; },
          memorySuggest: async () => ({ suggestions: [{ text: 'Use pnpm', why: 'stated twice', global: true }] }),
          projectsList: async () => ({ rev: 1, projects: [...guiProjects] }),
          deploymentsList: async () => ({ rev: 1, deployments: [...guiDeployments] }),
          deploymentUpsert: async ({ projectId, environment, ref, status }) => { const d = { id: `dep_${guiDeployments.length + 1}`, projectId, environment, ref: ref ?? null, status: status ?? 'PENDING', url: null, createdAt: 1, updatedAt: 1 }; guiDeployments.push(d); return { deploymentId: d.id }; },
          projectUpsert: async ({ name, roots }) => { const p = { id: `prj_${guiProjects.length + 1}`, name, status: 'IDEA', autonomy: 2, roots: roots ?? [] }; guiProjects.push(p); return { projectId: p.id }; },
          planGet: async () => ({ sessionId: 'ses_abc', steps: [{ id: 'build', after: 'root', when: 'always', tool: 'bash', arguments: { command: 'npm run build' } }] }),
          featureIdeas: async () => ({ directory: '/work/x', features: [{ title: 'Dark mode', why: 'users ask' }] }),
          featureLaterGet: async () => ({ directory: '/work/x', ideas: [...guiLater] }),
          featureLaterSave: async ({ title, why }) => { guiLater.push({ title, why }); return { ok: true }; },
          featureLaterRemove: async ({ title }) => { const i = guiLater.findIndex((idea) => idea.title === title); if (i >= 0) guiLater.splice(i, 1); return { ok: true }; },
          status: async () => ({ rev: 1, tasks: guiTasks.length, ideas: guiIdeas.length, memories: 0, instanceId: 'test-instance', platform: 'opencode' }),
          issueReport: async () => ({ text: '# Composer Plus issue (bug)\n\n## Diagnostics' }),
        }),
      },
    });
    assert.deepEqual(contributions.map((entry) => entry.token), ['PanelToken', 'MenuItemToken', 'MenuItemToken', 'SettingsPageToken']);
    const panel = contributions[0].item;
    assert.deepEqual(panel.list({ open: ['main'] }).map((tab) => tab.id), ['main']);
    assert.deepEqual(panel.list({ open: ['main', 'assistant'] }).map((tab) => tab.id), ['main'], 'the assistant is a chat session, not a panel tab');
    assert.deepEqual(panel.list({ open: [] }), []);
    const element = panel.render({});
    const flush = async () => { await new Promise((resolve) => setImmediate(resolve)); await new Promise((resolve) => setImmediate(resolve)); };
    const collect = (node, out = []) => { out.push(node); for (const child of node.children ?? []) collect(child, out); return out; };
    const texts = () => collect(element).map((node) => node.textContent).filter(Boolean);
    const findButton = (label) => collect(element).find((node) => node.tag === 'button' && node.textContent === label);
    await flush();
    assert.ok(texts().includes('Gui task') && texts().some((text) => text.includes('Bekliyor')), `the panel lists the RPC task: ${texts().join(' | ')}`);
    assert.equal(element.style.overflowY, 'auto', 'the panel root scrolls');

    // Create from the panel input, then transition the first task with its READY button.
    const titleInput = collect(element).find((node) => node.tag === 'input' && node.placeholder === 'Yeni görev başlığı');
    titleInput.value = 'Panel task';
    findButton('Görev ekle').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('Panel task')), `the created task appears: ${texts().join(' | ')}`);
    findButton('Hazır').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('— Hazır')), `the transition is shown: ${texts().join(' | ')}`);
    assert.ok(findButton('Çalışıyor'), 'READY tasks offer RUNNING (the server attaches a lease)');

    // Detail toggle loads the task over RPC.
    findButton('Gui task').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('Öncelik P2')), `the detail is shown: ${texts().join(' | ')}`);

    // Today surfaces the blocked task; the settings page renders the RPC status.
    assert.ok(
      texts().some((text) => text.includes('Bugün'))
        && texts().some((text) => text.includes('1 sizi bekliyor · 1 çalışıyor'))
        && texts().some((text) => text === 'Blocked task')
        && texts().some((text) => text === 'Tıkandı')
        && texts().some((text) => text === 'Running task')
        && texts().some((text) => text === 'Done today'),
      `today is shown: ${texts().join(' | ')}`,
    );

    // Internal tabs: Bugün starts visible, the nav switches panels, and a Today row jumps
    // to Görevler while opening that task's detail there.
    const panelOf = (tabId) => collect(element).find((node) => node.tabId === tabId);
    assert.equal(panelOf('today').style.display, '', 'Bugün tab starts visible');
    assert.equal(panelOf('tasks').style.display, 'none', 'Görevler tab starts hidden');
    findButton('☑ Görevler').onclick();
    assert.equal(panelOf('tasks').style.display, '', 'nav opens Görevler');
    assert.equal(panelOf('today').style.display, 'none', 'nav hides Bugün');
    findButton('◉ Bugün').onclick();
    assert.equal(panelOf('today').style.display, '', 'nav returns to Bugün');
    const todayRow = collect(element).find((node) => node.tag === 'button' && node.children?.some((child) => child.textContent === 'Blocked task'));
    todayRow.onclick();
    await flush();
    assert.equal(panelOf('tasks').style.display, '', 'today row switches to Görevler');
    assert.ok(texts().some((text) => text.includes('tsk_2')), 'today row opens the blocked task detail');

    // Memory section: add a global note from the panel, then delete it again.
    const memoryInputEl = collect(element).find((node) => node.tag === 'input' && node.placeholder === 'Yeni bellek (genel)');
    memoryInputEl.value = 'Panel memory note';
    findButton('Bellek ekle').onclick();
    await flush();
    assert.ok(texts().some((text) => text.includes('Panel memory note — genel')), `memory is shown: ${texts().join(' | ')}`);
    collect(element).find((node) => node.tag === 'button' && node.title === 'Sil').onclick();
    await flush();
    assert.ok(!texts().some((text) => text.includes('Panel memory note')), `memory removed: ${texts().join(' | ')}`);
    const sessionPanel = panel.render({ session: { id: 'ses_abc', directory: '/work/x' } });
    await flush();
    const sessionTexts = collect(sessionPanel).map((node) => node.textContent).filter(Boolean);
    assert.ok(sessionTexts.some((text) => text.includes('build') && text.includes('npm run build')), `planned steps shown: ${sessionTexts.join(' | ')}`);
    assert.ok(sessionTexts.some((text) => text.includes('src/x.js')), `changes section shown: ${sessionTexts.join(' | ')}`);
    mergeShouldFail = true;
    const repainted = panel.render({ session: { id: 'ses_abc', directory: '/work/x' } });
    await flush();
    const repaintedTexts = collect(repainted).map((node) => node.textContent).filter(Boolean);
    assert.ok(repaintedTexts.some((text) => text.includes('Gui task')), `tasks still render when mergeReadiness fails: ${repaintedTexts.join(' | ')}`);
    assert.ok(repaintedTexts.some((text) => text.includes('Kullanılamıyor')), 'the failure is shown, not a blank panel');
    collect(sessionPanel).find((node) => node.tag === 'button' && node.textContent === 'Bu sohbetten öner').onclick();
    await flush();
    assert.ok(collect(sessionPanel).some((node) => node.textContent?.includes('Use pnpm')), 'suggestion shown in panel');
    collect(sessionPanel).find((node) => node.tag === 'button' && node.title === 'Kabul et').onclick();
    await flush();
    assert.ok(guiMemories.some((memory) => memory.text === 'Use pnpm' && memory.scope === 'global'), 'accepting saves the suggestion');
    // Enter in the feature-focus input runs Öneri al (not the memory suggestion button).
    const focusEl = collect(sessionPanel).find((node) => node.tag === 'input' && node.placeholder === 'Odak konusu (isteğe bağlı)');
    focusEl.listeners.keydown({ key: 'Enter', preventDefault() {} });
    await flush();
    assert.ok(collect(sessionPanel).some((node) => node.textContent?.includes('Dark mode')), 'Enter in the focus input runs Öneri al');
    collect(sessionPanel).find((node) => node.tag === 'button' && node.textContent === 'Öneri al').onclick();
    await flush();
    assert.ok(collect(sessionPanel).some((node) => node.textContent?.includes('Dark mode')), 'feature suggestion shown');
    collect(sessionPanel).find((node) => node.tag === 'button' && node.title === 'Kaydet').onclick();
    await flush();
    assert.ok(guiLater.some((idea) => idea.title === 'Dark mode'), 'saving moves the idea to Later');
    const projectInputEl = collect(sessionPanel).find((node) => node.tag === 'input' && node.placeholder === 'Yeni proje adı');
    projectInputEl.value = 'Panel Proj';
    collect(sessionPanel).find((node) => node.tag === 'button' && node.textContent === 'Proje ekle').onclick();
    await flush();
    assert.ok(guiProjects.some((p) => p.name === 'Panel Proj'), 'panel adds a project');
    assert.ok(collect(sessionPanel).some((node) => node.textContent?.includes('Panel Proj')), 'project listed in panel');
    const envInputEl = collect(sessionPanel).find((node) => node.tag === 'input' && node.placeholder === 'Ortam');
    envInputEl.value = 'production';
    collect(sessionPanel).find((node) => node.tag === 'input' && node.placeholder === 'Dal, sürüm ya da etiket (isteğe bağlı)').value = 'v9';
    collect(sessionPanel).find((node) => node.tag === 'button' && node.textContent === 'Dağıtım kaydet').onclick();
    await flush();
    assert.ok(guiDeployments.some((d) => d.environment === 'production' && d.ref === 'v9'), 'panel records a deployment');
    assert.ok(collect(sessionPanel).some((node) => node.textContent?.includes('staging')), 'deployments listed for the matched project');
    const settingsElement = contributions[3].item.render({});
    await flush();
    const settingsTexts = collect(settingsElement).map((node) => node.textContent).filter(Boolean);
    assert.ok(settingsTexts.some((text) => text.includes(`Görevler: ${guiTasks.length}`)), `settings status is shown: ${settingsTexts.join(' | ')}`);
    collect(settingsElement).find((node) => node.tag === 'button' && node.textContent === 'Sorun bildirimi hazırla').onclick();
    await flush();
    assert.ok(collect(settingsElement).some((node) => node.textContent?.includes('# Composer Plus issue (bug)')), 'issue report is prepared in settings');
    const menuItem = contributions[1].item();
    assert.equal(menuItem.menu, 'session.panel');
    menuItem.run();
    assert.deepEqual(layoutOpened, [[`${PLUGIN_ID}:main`, 'ses_abc']]);

    // The panel header's assistant icon opens the same native assistant chat as the menu entry.
    collect(element).find((node) => node.tag === 'button' && node.title === 'Asistanım').onclick();
    await flush();
    assert.deepEqual(assistantRegistered, ['ses_assistant']);
    assert.deepEqual(tabOpens, [{ args: { server: 'srv1', id: 'ses_assistant' }, opts: { focus: true } }]);

    // Assistant menu entry: reuses the native assistant session and opens it focused again.
    const assistantMenuItem = contributions[2].item();
    assistantMenuItem.run();
    await flush();
    assert.deepEqual(assistantRegistered, ['ses_assistant']);
    assert.deepEqual(tabOpens, [
      { args: { server: 'srv1', id: 'ses_assistant' }, opts: { focus: true } },
      { args: { server: 'srv1', id: 'ses_assistant' }, opts: { focus: true } },
    ]);
  } finally {
    Module._load = originalLoad;
    globalThis.document = previousDocument;
  }

  // Vendored Host routes (OpenCode copy): PDOS is on when pdos-switch.json is missing, the default alone
  // writes no setting file, and a saved {"on": false} stays off with the store closed.
  {
    const { installPdos: installVendoredPdos, PDOS_PATH: VENDORED_PATH, PDOS_TASKS_PATH: VENDORED_TASKS, PDOS_ENGINE_PATH: VENDORED_ENGINE } = await import('../opencode/src/pdos/routes/host-routes.mjs');
    const { switchStore } = await import('../opencode/src/pdos/store/switch-store.mjs');
    const routesOf = () => {
      const routes = new Map(); const effects = [];
      const ctx = { logger: { warn() {} }, effect: (fn) => { effects.push(fn()); return () => {}; }, connection: { fetch: { register: (x) => { routes.set(x.path, x); return () => routes.delete(x.path); } } } };
      const call = async (path, body) => { const res = await routes.get(path).fetch(new Request(`http://h${path}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) })); return { status: res.status, body: await res.json() }; };
      return { ctx, effects, call };
    };
    const onHome = join(root, 'vendored-on');
    const on = routesOf();
    installVendoredPdos(on.ctx, onHome);
    assert.deepEqual((await on.call(VENDORED_PATH)).body, { on: true }, 'OpenCode vendored routes: no file means on');
    assert.equal(existsSync(join(onHome, 'storages', 'dsh-composer-plus', 'pdos-switch.json')), false, 'the default alone writes no switch file');
    const empty = await on.call(VENDORED_TASKS);
    assert.equal(empty.status, 200, 'on: the task list answers');
    assert.deepEqual(empty.body.tasks, []);
    on.effects.forEach((off) => off?.());

    const offHome = join(root, 'vendored-off');
    const offDir = join(offHome, 'storages', 'dsh-composer-plus');
    mkdirSync(offDir, { recursive: true });
    writeFileSync(join(offDir, 'pdos-switch.json'), JSON.stringify({ on: false }));
    const off = routesOf();
    installVendoredPdos(off.ctx, offHome);
    assert.deepEqual((await off.call(VENDORED_PATH)).body, { on: false }, 'saved off stays off');
    assert.equal((await off.call(VENDORED_TASKS)).status, 409, 'saved off: the task list is refused');
    assert.equal((await off.call(VENDORED_ENGINE)).body.available, false, 'saved off: the store stays closed');
    assert.equal(existsSync(join(offDir, 'pdos')), false, 'saved off: no store folder created');
    off.effects.forEach((fn) => fn?.());

    // The vendored switch store reads a missing file as the fallback and only an explicit false as off.
    const sw = switchStore(join(root, 'vendored-store', 'missing.json'), true);
    assert.equal(await sw.read(), true, 'missing file: on');
    const file = join(root, 'vendored-store', 'saved.json');
    mkdirSync(join(root, 'vendored-store'), { recursive: true });
    writeFileSync(file, JSON.stringify({ on: false }));
    assert.equal(await switchStore(file, true).read(), false, 'saved false: off');

    // Both copies: the third argument answers for a file that is there but gives no choice. Without it, `fallback` does.
    const { switchStore: ownSwitchStore } = await import('../src/pdos/store/switch-store.mjs');
    for (const make of [switchStore, ownSwitchStore]) {
      for (const damaged of ['{broken', '', 'null', '{}', '{"on":"yes"}']) {
        writeFileSync(file, damaged);
        assert.equal(await make(file, true, false).read(), false, `damaged file with broken=false: off (${damaged})`);
        assert.equal(await make(file, true).read(), true, `damaged file without broken: the fallback (${damaged})`);
        assert.equal(await make(file).read(), false, `damaged file, off by default (${damaged})`);
      }
      assert.equal(await make(join(root, 'vendored-store'), true, false).read(), false, 'a path that is not a file: off');
      assert.equal(await make(join(root, 'vendored-store', 'missing.json'), true, false).read(), true, 'no file: on');
      writeFileSync(file, '{"on":true}'); assert.equal(await make(file, true, false).read(), true, 'saved true: on');
    }

    // A damaged pdos-switch.json keeps the vendored PDOS off and the file as it is.
    writeFileSync(join(offDir, 'pdos-switch.json'), '{broken');
    const damagedPdos = routesOf();
    installVendoredPdos(damagedPdos.ctx, offHome);
    assert.deepEqual((await damagedPdos.call(VENDORED_PATH)).body, { on: false }, 'damaged switch file: off');
    assert.equal(existsSync(join(offDir, 'pdos')), false, 'damaged switch file: no store folder created');
    assert.equal(readFileSync(join(offDir, 'pdos-switch.json'), 'utf8'), '{broken', 'damaged switch file: not replaced');
    damagedPdos.effects.forEach((fn) => fn?.());
  }

  console.log('opencode-pdos: ok');
} finally {
  rmSync(root, { recursive: true, force: true });
}
