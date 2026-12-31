import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, createHmac } from 'node:crypto';
import { installMergedWorktreeCleanup } from '../src/merged-worktree-cleanup.mjs';
import { Registry04 } from './fixtures/registry-04.mjs';

async function fixture(t, version) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'cleanup-')));
  const root = join(base, 'repo'), home = join(base, 'home'), common = join(root,'.git');
  const dir = join(home,'storages/dsh-composer-plus/merged-worktree-cleanup');
  const file = join(dir, 'events.jsonl');
  const events = () => readFileSync(file,'utf8').trim().split('\n').map(JSON.parse);
  const git = (...args) => execFileSync('/usr/bin/git', args, { cwd: root, encoding:'utf8',
    env: { PATH:'/usr/bin:/bin', HOME: base, GIT_CONFIG_NOSYSTEM:'1', GIT_AUTHOR_NAME:'Fixture',
      GIT_AUTHOR_EMAIL:'test@example.invalid', GIT_COMMITTER_NAME:'Fixture', GIT_COMMITTER_EMAIL:'test@example.invalid' },
    stdio: ['ignore','pipe','pipe'] }).trim();
  let dispose, route, api, invalidate;
  const peer = {}, agents = new Map(), workspaces = [], headers = [], owners = new Map(), jobs = [], warnings = [];
  const services = {
    agents: { list: () => [...agents.values()], get: id => agents.get(id) },
    sessions: { list: () => [] }, workspaceRegistry: { list: () => workspaces },
    terminalController: { owners, list: () => [] }, subagents: { listDescendants: async () => [] },
    approval: {}, schedule: {catalog:async()=>[]}, jobs: { list: () => jobs, events: { subscribe(_, fn) { invalidate = fn; return () => { invalidate = null; }; } } },
  };
  const ctx = {
    logger: { warn: (message) => warnings.push(message) },
    get: key => services[key], on: () => () => {}, effect(fn) { dispose = fn(); },
    connection: { operator: peer, admit: () => ({peer}), fetch: { register(r) { route = r; } } },
    sessionQuery: { listSessions: async () => headers.map(header => ({header})) }, waterfall: async () => [],
  };
  t.after(() => { dispose?.(); rmSync(base, {recursive:true,force:true}); });
  function restart() { dispose?.(); api = installMergedWorktreeCleanup(ctx, home, {version}); }
  const toggle = (on, site = 'same-origin') => route.fetch(new Request('http://localhost' + route.path, {
    method:'POST', headers:{host:'localhost', origin:'http://localhost', 'sec-fetch-site':site,'content-type':'application/json'},
    body:JSON.stringify({on}),
  }));
  mkdirSync(root);
  git('init','-b','main');
  git('config','branch.feat/another.remote','origin');
  git('config','branch.feat/another.merge','refs/heads/feat/another');
  writeFileSync(join(root,'a'),'initial');
  git('add','a');
  git('commit','-m','initial');
  restart();
  assert.equal((await toggle(true,'cross-site')).status,403);
  assert.equal((await toggle(true)).status,200);
  function add(branch) {
    const tree = join(root,'.worktrees',branch.replaceAll('/', '-'));
    const capture = api.begin(root);
    git('worktree','add','-b',branch,tree,'HEAD');
    const attach = capture(branch,tree);
    const header = { id:branch, cwd:tree };
    headers.push(header);
    agents.set(branch, { id:branch, session:{header, snapshotEvents: () => [{type:'turn/end',data:{reason:{kind:'completed'}}}]},
      status:'idle', phase:{kind:'idle'}, inbox:{nextTurn:[],nextStep:[]}, whenIdle:async () => {} });
    workspaces.push({id:branch,path:tree,sessionIds:[branch]});
    attach(branch,branch);
    writeFileSync(join(tree,'a'),branch);
    git('-C',tree,'commit','-am',branch);
    git('merge','--ff-only',branch);
    const id = events().at(-1).receipt.id;
    return { tree, id, backup:'refs/composer-plus/retired/' + id, tip:git('rev-parse','HEAD') };
  }
  return { root, common, dir, file, events, git, agents, headers, workspaces, owners, jobs, warnings, ctx, services,
    toggle, restart, add, stop:()=>dispose(), tick:()=>api.tick(), invalidate:()=>invalidate?.(), ...add('topic') };
}

test('real prepared retirement, packed recovery and a second checkout after archival', async t => {
  const f = await fixture(t);
  await f.tick();
  assert.equal(f.events().at(-1).receipt.state,'retired');
  assert.equal(f.git('rev-parse',f.backup),f.tip);
  assert.equal(f.git('branch','--list','topic'),'');
  assert.equal(f.git('rev-parse','main'),f.tip);
  assert.equal(readFileSync(join(f.dir,f.id,'tree/a'),'utf8'),'topic');
  assert.ok(!existsSync(join(f.dir,f.id,'admin/HEAD.lock')));
  f.restart();
  assert.equal(f.events().at(-1).receipt.state,'retired');
  f.agents.clear();
  f.workspaces.push({id:'missing',path:join(f.root,'gone')});
  f.git('commit','--allow-empty','-m','advance');
  const second = f.add('feat/another');
  await f.tick();
  assert.equal(f.git('rev-parse',second.backup),second.tip);
});

for (const [name, mutate] of Object.entries({
  'packed lock': f => writeFileSync(join(f.common,'packed-refs.lock'),'other owner'),
  'dangling symbolic backup': f => f.git('symbolic-ref',f.backup,'refs/heads/unrelated'),
  'existing backup': f => f.git('update-ref',f.backup,f.tip),
  'redirected backup parent': f => symlinkSync(f.dir,join(f.common,'refs/composer-plus')),
  'hidden assume-unchanged': f => hide(f,'--assume-unchanged'),
  'hidden skip-worktree': f => hide(f,'--skip-worktree'),
  'private ignored file': f => {
    writeFileSync(join(f.common,'info/exclude'),'private\n');
    writeFileSync(join(f.tree,'private'),'secret');
  },
  staged: f => { writeFileSync(join(f.tree,'a'),'staged'); f.git('-C',f.tree,'add','a'); },
  symlink: f => { renameSync(join(f.tree,'a'),join(f.dir,'outside')); symlinkSync(join(f.dir,'outside'),join(f.tree,'a')); },
  'replacement ref': f => f.git('replace',f.tip,f.git('rev-parse','HEAD^')),
  grafts: f => writeFileSync(join(f.common,'info/grafts'),f.tip+'\n'),
  shallow: f => writeFileSync(join(f.common,'shallow'),f.tip+'\n'),
  'worktree override': f => f.git('config','core.worktree',f.root),
  'branch override': f => f.git('config','branch.topic.rebase','true'),
  'hook': f => writeFileSync(join(f.common,'hooks/reference-transaction'),'#!/bin/sh\nexit 1\n',{mode:0o755}),
  attributes: f => writeFileSync(join(f.common,'info/attributes'),'* filter=x'),
  'invalid reflog': f => writeFileSync(join(f.common,'logs/refs/heads/topic'),'corrupt'),
  'pending browser': f => f.owners.set('topic',{pending:new Map([['id',1]])}),
  'agent PTY': f => { f.services.terminals = {hasOwnerActivity:()=>true}; },
  'archived alias': f => { const path=join(f.root,'alias'); symlinkSync(f.tree,path); f.headers.push({id:'other',cwd:join(path,'missing')}); },
  'maintenance': f => { f.agents.get('topic').phase.kind='maintenance'; },
  'queued input': f => f.agents.get('topic').inbox.nextStep.push({}),
  'diagnostic': f => { f.services.subagents.listDescendants=async()=>[{kind:'diagnostic'}]; },
  'owner job': f => { f.services.jobs.list=id=>id==='topic'?[{status:'stopping'}]:[]; },
  'unowned job': f => f.jobs.push({status:'running'}),
  'state replacement': f => {
    renameSync(f.file,f.file+'.old');
    writeFileSync(f.file,readFileSync(f.file+'.old'),{mode:0o600});
  },
  'directory replacement': f => { renameSync(f.dir,f.dir+'.old'); mkdirSync(f.dir,{mode:0o700}); },
  'unmerged': f => { writeFileSync(join(f.tree,'a'),'more'); f.git('-C',f.tree,'commit','-am','more'); },
})) test('defer on '+name, async t => {
  const f = await fixture(t);
  mutate(f);
  await f.tick();
  assert.ok(existsSync(f.tree));
  assert.ok(existsSync(join(f.common,'refs/heads/topic')));
  assert.ok(!existsSync(join(f.common,'refs/heads/unrelated')));
  assert.ok(!existsSync(join(f.dir,f.id)));
});

// The commit match of Changes → Tree is information only: cleanup still wants the tip in main's history.
test('an equal cherry-pick in main does not retire the worktree, a merge does', async t => {
  const f = await fixture(t);
  writeFileSync(join(f.tree,'a'),'more');
  f.git('-C',f.tree,'commit','-am','more');
  f.git('commit','--allow-empty','-m','advance'); // the picked commit gets another parent, so another id
  f.git('cherry-pick','topic');
  assert.equal(f.git('cherry','main','topic'),'- '+f.git('rev-parse','topic'));
  await f.tick();
  assert.ok(existsSync(f.tree));
  assert.ok(existsSync(join(f.common,'refs/heads/topic')));
  assert.ok(!existsSync(join(f.dir,f.id)));
  f.git('merge','-m','merge','topic');
  await f.tick();
  assert.equal(f.events().at(-1).receipt.state,'retired');
});

function hide(f, flag) {
  f.git('-C',f.tree,'update-index',flag,'a');
  writeFileSync(join(f.tree,'a'),'private');
  assert.equal(f.git('-C',f.tree,'status','--porcelain','--ignored'),'');
}

// dsh 0.4: a workspace has no path, its environment has the folders.
for (const [name, retired, own, other] of [
  ['retires the worktree', true, [], []],
  ['defers: the project has another folder', false, ['/p/shared'], []],
  ['defers: another project has a folder in the worktree', false, [], ['sub']],
]) test('dsh 0.4 registry '+name, async t => {
  const f = await fixture(t);
  const registry = new Registry04();
  const w = registry.add(f.tree,'topic',...own);
  await w.attachSession('topic');
  w.id = 'topic'; // the id that the receipt has
  registry.add('/p/acme','acme',...other.map(name => join(f.tree,name)));
  f.services.workspaceRegistry = registry;
  await f.tick();
  assert.equal(existsSync(f.tree),!retired);
  assert.equal(f.events().at(-1).receipt.state === 'retired',retired);
});

test('tracked FIFO cannot hang the host', async t => {
  const f = await fixture(t);
  const path = join(f.tree,'a');
  renameSync(path,path+'.old');
  execFileSync('/usr/bin/mkfifo',[path]);
  const writer = spawn('/bin/sh',['-c','sleep 2; echo unblock > "$1"','fixture',path]);
  try { await f.tick(); assert.ok(existsSync(path)); } finally { writer.kill(); }
});

test('blocking job during final activity waterfall restores both directories', async t => {
  const f = await fixture(t);
  f.ctx.waterfall = async () => {
    if (!existsSync(f.tree)) { f.jobs.push({status:'running'}); f.invalidate(); }
    return [];
  };
  await f.tick();
  assert.equal(f.events().at(-1).receipt.state,'restored');
  assert.equal(f.git('-C',f.tree,'rev-parse','HEAD'),f.tip);
  assert.equal(f.git('for-each-ref',f.backup),'');
  assert.ok(!existsSync(join(f.common,'packed-refs.lock')));
});

test('switch off cancels a hung idle check and late resume cannot move files', async t => {
  const f = await fixture(t);
  const entered = Promise.withResolvers(), resume = Promise.withResolvers();
  f.agents.get('topic').whenIdle=()=>{entered.resolve(); return resume.promise;};
  const scan = f.tick();
  await entered.promise;
  assert.equal((await f.toggle(false)).status,200);
  resume.resolve();
  await scan;
  f.restart();
  await f.tick();
  assert.ok(existsSync(f.tree));
});

for (const orphan of [false,true]) test(orphan?'signed orphan move':'forged managed digest', async t => {
  const f = await fixture(t);
  f.stop();
  const [first,event] = f.events();
  if (orphan) {
    event.receipt.state='moving';
    delete event.mac;
    event.mac=createHmac('sha256',readFileSync(f.dir+'.key')).update(first.mac).update(JSON.stringify(event)).digest('hex');
  } else {
    event.receipt.sessionId='other';
    event.digest=createHash('sha256').update(JSON.stringify(event.receipt)).digest('hex');
  }
  writeFileSync(f.file,[first,event].map(e=>JSON.stringify(e)+'\n').join(''));
  f.restart();
  assert.equal((await f.toggle(true)).status,503);
  assert.ok(existsSync(f.tree));
});

test('unpublished terminal during suspended commit vetoes retirement', async t => {
  const f = await fixture(t);
  const entered = Promise.withResolvers(), resume = Promise.withResolvers();
  f.ctx.waterfall = async () => {
    if (!existsSync(f.tree)) { entered.resolve(); await resume.promise; }
    return [];
  };
  const scan = f.tick();
  await Promise.race([entered.promise, scan.then(()=>assert.fail('did not reach quarantine'))]);
  f.owners.set('topic',{pending:new Map([['pending',{}]])});
  resume.resolve();
  await scan;
  assert.equal(f.events().at(-1).receipt.state,'restored');
});

test('partial lifecycle does not start workers', () => {
  assert.equal(installMergedWorktreeCleanup({on:()=>assert.fail()},undefined),undefined);
});

test('no extra writer or automatic dispatch after switch off', async t => {
  const f = await fixture(t);
  let route;
  installMergedWorktreeCleanup({...f.ctx,effect:fn=>t.after(fn()),connection:{
    ...f.ctx.connection,fetch:{register:r=>{route=r;}},
  }},join(f.dir,'../../..'));
  const request = new Request('http://localhost'+route.path,{headers:{host:'localhost','sec-fetch-site':'same-origin'}});
  assert.equal((await route.fetch(request)).status,503);
  await f.toggle(false);
  f.restart();
  await f.tick();
  assert.equal(f.events().at(-1).on,false);
  assert.ok(existsSync(f.tree));
});

test('a valid signed prefix cannot restore revoked authority', async t => {
  const f = await fixture(t);
  const prefix = readFileSync(f.file);
  assert.equal((await f.toggle(false)).status,200);
  f.stop();
  writeFileSync(f.file,prefix);
  f.restart();
  await f.tick();
  assert.equal((await f.toggle(true)).status,503);
  assert.ok(existsSync(f.tree));
  assert.equal(f.git('rev-parse','topic'),f.tip);
});

for (const cut of ['before','after']) test('SIGKILL '+cut+' Git commit, pack refs and recover', async t => {
  const f = await fixture(t);
  f.stop();
  const child = spawnSync(process.execPath,['--input-type=module','-e',`
    import { installMergedWorktreeCleanup } from './src/merged-worktree-cleanup.mjs';
    import { EventLog } from './src/pdos/store/event-log.mjs';
    import { existsSync } from 'node:fs';
    const [home, tree, cut] = process.argv.slice(1);
    const crash = () => process.kill(process.pid,'SIGKILL');
    const append = EventLog.prototype.append;
    EventLog.prototype.append = function(e) {
      if (cut === 'after' && e.receipt?.state === 'retired') crash();
      return append.call(this,e);
    };
    const header = { id:'topic', cwd:tree };
    const a = { id:'topic', session:{header,snapshotEvents:()=>[{type:'turn/end',data:{reason:{kind:'completed'}}}]},
      status:'idle',phase:{kind:'idle'},inbox:{nextStep:[],nextTurn:[]},whenIdle:async()=>{} };
    const services = {
      agents:{list:()=>[a],get:()=>a},sessions:{list:()=>[]},approval:{},schedule:{catalog:async()=>[]},
      workspaceRegistry:{list:()=>[{id:'topic',path:tree,sessionIds:['topic']}]},
      jobs:{list:()=>[],events:{subscribe:()=>()=>{}}},terminalController:{owners:new Map(),list:()=>[]},
      subagents:{listDescendants:async()=>[]},
    };
    const api = installMergedWorktreeCleanup({
      effect:fn=>fn(),on:()=>()=>{},get:k=>services[k],connection:{fetch:{register(){}}},
      sessionQuery:{listSessions:async()=>[{header}]},
      waterfall:async()=>{ if(cut==='before' && !existsSync(tree)) crash(); return []; },
    }, home);
    await api.tick();
  `,join(f.dir,'../../..'),f.tree,cut],{timeout:10000});
  assert.equal(child.signal,'SIGKILL');
  assert.equal(f.events().at(-1).receipt.state,'moving');
  assert.ok(!existsSync(f.tree));
  f.git('pack-refs','--all');
  f.restart();
  await f.tick();
  assert.equal(f.events().at(-1).receipt.state,cut==='before'?'restored':'retired');
  assert.equal(f.git('rev-parse',cut==='before'?'topic':f.backup),f.tip);
  assert.equal(existsSync(f.tree),cut==='before');
});

for (const mode of ['stock','file','directory','redirect','opening','late service','unknown version']) {
  test('missing schedule provider: '+mode,async t => {
    const f = await fixture(t,mode==='unknown version'?'0.2.1-rc.2':'0.2.0-rc.2');
    const root = join(f.dir,'../..');
    const backend = {root,closed:false,open:new Map(),opening:new Map()};
    delete f.services.schedule;
    f.services.storage = {backend:{get:()=>backend}};
    f.services.storageDomain = {config:{backend:'json'},reserved:new Set(),domains:new Map()};
    if (mode==='file') writeFileSync(join(root,'schedule.json'),'{}');
    if (mode==='directory') mkdirSync(join(root,'schedule'));
    if (mode==='redirect') backend.root = f.dir;
    if (mode==='opening') backend.opening.set('schedule',{});
    if (mode==='late service') f.ctx.waterfall = async () => {
      f.services.schedule = {catalog:async()=>[]};
      return [];
    };
    await f.tick();
    assert.equal(existsSync(f.tree),mode!=='stock');
    assert.equal(f.events().at(-1).receipt.state,mode==='stock'?'retired':'managed');
  });
}

for (const mode of ['traced','active','replaced']) test('native schedule '+mode, async t => {
  const f = await fixture(t);
  const service = {ready:Promise.resolve(),catalog:async()=>mode==='active'?[{status:'active',sessionId:'topic'}]:[]};
  const get = f.ctx.get;
  f.ctx.get = key => key==='schedule' ? new Proxy(service,{}) : get(key);
  if (mode==='replaced') f.ctx.waterfall = async () => {
    f.services.schedule = {ready:Promise.resolve(),catalog:async()=>[]};
    f.ctx.get = get;
    return [];
  };
  await f.tick();
  assert.equal(existsSync(f.tree),mode!=='traced');
});

// dsh 0.2.2 and later: list() answers one page object, and a task names its target.
for (const [name, retired, task] of [
  ['another chat', true, f => ({status:'active',target:{kind:'session',sessionId:'other'}})],
  ['another folder', true, f => ({status:'active',target:{kind:'new',create:{cwd:f.root}}})],
  ['an ended task of the chat', true, f => ({status:'ended',target:{kind:'session',sessionId:'topic'}})],
  ['a new chat in the Host folder', true, f => ({status:'active',target:{kind:'new',create:{}}})],
  ['the chat', false, f => ({status:'active',target:{kind:'session',sessionId:'topic'}})],
  ['an ended task of the chat, as dsh stores it', true, f => ({status:'inactive',target:{kind:'session',sessionId:'topic'}})],
  ['the chat, a status of a later dsh', false, f => ({status:'waiting',target:{kind:'session',sessionId:'topic'}})],
  ['the chat, paused', false, f => ({status:'paused',target:{kind:'session',sessionId:'topic'}})],
  ['a new chat in the worktree', false, f => ({status:'active',target:{kind:'new',create:{cwd:join(f.tree,'sub')}}})],
  ['a new chat in the project', false, f => ({status:'active',target:{kind:'new_once',sessionId:'later',create:{workspaceId:'topic'}}})],
]) test((retired?'retires':'defers')+' with a scheduled task for '+name, async t => {
  const f = await fixture(t);
  const items = [task(f)];
  f.services.schedule = {list:async()=>({items,shown:1,total:1,limit:100,offset:0}),catalog:async()=>items};
  await f.tick();
  assert.equal(existsSync(f.tree),!retired);
  assert.equal(f.events().at(-1).receipt.state,retired?'retired':'managed');
});

for (const mode of ['storage rollback','cache purge','cache symlink','head symlink']) {
  test('independent checkpoint: '+mode,async t => {
    const f = await fixture(t);
    const home = join(f.dir,'../../..'), storage = join(home,'storages');
    const cache = join(home,'cache/dsh-composer-plus');
    const head = join(cache,'merged-worktree-cleanup.head');
    const prior = join(home,'prior');
    f.stop();
    const old = readFileSync(f.file);
    // Include a legacy in-storage head, the old switch, key and all receipts.
    cpSync(head,f.dir+'.head');
    cpSync(storage,prior,{recursive:true});
    // Node 22's cpSync does not keep directory modes: restore the private 0700/0600 shape the store requires.
    for (const name of ['.',...readdirSync(prior,{recursive:true})]) {
      const path=join(prior,name);
      chmodSync(path,lstatSync(path).isDirectory()?0o700:0o600);
    }
    f.restart();
    assert.equal((await f.toggle(false)).status,200);
    f.stop();
    if (mode==='storage rollback') {
      renameSync(storage,storage+'.saved');
      renameSync(prior,storage);
    } else if (mode==='cache purge') {
      renameSync(cache,cache+'.saved');
    } else {
      const target = mode==='cache symlink'?cache:head;
      renameSync(target,target+'.saved');
      symlinkSync(target+'.saved',target);
    }
    f.restart();
    await f.tick();
    assert.equal((await f.toggle(true)).status,503);
    assert.ok(existsSync(f.tree));
    assert.equal(f.git('rev-parse','topic'),f.tip);
    if (mode.endsWith('symlink')) {
      assert.equal((await f.toggle(false)).status,503);
      return;
    }
    assert.equal((await f.toggle(false)).status,200);
    assert.equal(f.events().at(-1).type,'revoke');
    assert.ok(readFileSync(f.file).subarray(0,old.length).equals(old));
    assert.equal((await f.toggle(true)).status,200);
    f.restart();
    await f.tick();
    assert.ok(existsSync(f.tree));
    const next = f.add('new');
    await f.tick();
    assert.equal(f.git('rev-parse',next.backup),next.tip);
    assert.equal(f.git('rev-parse','topic'),f.tip);
  });
}

test('purging cache while enabled preserves old quarantine and revokes pending receipts', async t => {
  const f = await fixture(t);
  await f.tick();
  f.agents.clear();
  const pending = f.add('pending');
  f.stop();
  const cache = join(f.dir,'../../../cache');
  renameSync(cache,cache+'.old');
  f.restart();
  await f.tick();
  assert.equal((await f.toggle(true)).status,503);
  assert.equal((await f.toggle(false)).status,200);
  assert.equal((await f.toggle(true)).status,200);
  await f.tick();
  assert.ok(existsSync(pending.tree));
  assert.equal(f.git('rev-parse','pending'),pending.tip);
  assert.equal(f.git('rev-parse',f.backup),f.tip);
  assert.equal(readFileSync(join(f.dir,f.id,'tree/a'),'utf8'),'topic');
});

test('a queued durable plan blocks retirement', async t => {
  const f = await fixture(t);
  const path = join(f.dir,'../jobs');
  mkdirSync(path);
  const job = { id:'job',workspaceId:'topic',state:'queued' };
  const hash = createHash('sha256').update(JSON.stringify(job)).digest('hex');
  writeFileSync(join(path,'events.jsonl'),JSON.stringify({type:'job',seq:1,job,hash})+'\n',{mode:0o600});
  await f.tick();
  assert.ok(existsSync(f.tree));
});

test('win32: the switch is unsupported and cleanup touches no storage', async t => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'cleanup-win-')));
  const home = join(base, 'home');
  const peer = {};
  let dispose, route;
  const ctx = {
    get: () => undefined, on: () => () => {}, effect(fn) { dispose = fn(); },
    connection: { operator: peer, admit: () => ({ peer }), fetch: { register(r) { route = r; } } },
  };
  t.after(() => { dispose?.(); rmSync(base, { recursive: true, force: true }); });
  const api = installMergedWorktreeCleanup(ctx, home, { platform: 'win32' });
  assert.ok(route, 'the route stays registered so the Settings row gets an answer');
  const call = (method, body, site = 'same-origin') => route.fetch(new Request('http://localhost' + route.path, {
    method, headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': site, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
  for (const [method, body] of [['GET', undefined], ['POST', { on: true }], ['POST', { on: false }], ['GET', undefined]]) {
    const response = await call(method, body);
    assert.equal(response.status, 200, `${method} ${JSON.stringify(body)}`);
    assert.deepEqual(await response.json(), { on: false, supported: false }, `${method} ${JSON.stringify(body)}`);
  }
  assert.equal((await call('POST', { on: true }, 'cross-site')).status, 403, 'desktop authentication is kept');
  assert.equal(existsSync(home), false, 'no folder, journal, key or cache is created on Windows');
  assert.equal(api.begin(base), undefined, 'a Windows Host captures no worktree');
  assert.equal(api.moving(base), false);
  await api.tick();
});

test('storage failures are logged and keep the switch closed', async t => {
  const f = await fixture(t);
  await f.tick();
  f.stop();
  writeFileSync(f.file, '{"not":"a signed event"}\n', { mode: 0o600 });
  f.restart();
  const closed = await f.toggle(true);
  assert.equal(closed.status, 503);
  assert.match(f.warnings.join('\n'), /merged worktree cleanup unavailable: .*deferred|could not|deferred/);
  assert.equal(await f.toggle(true).then((r) => r.status), 503, 'a broken journal keeps the safety gate closed');
});

test('a failed first enable logs the original error', async t => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'cleanup-log-')));
  const home = join(base, 'home');
  writeFileSync(home, 'not a folder');
  const peer = {}, warnings = [];
  let dispose, route;
  const ctx = { logger: { warn: (message) => warnings.push(message) }, get: () => undefined, on: () => () => {}, effect(fn) { dispose = fn(); },
    connection: { operator: peer, admit: () => ({ peer }), fetch: { register(r) { route = r; } } } };
  t.after(() => { dispose?.(); rmSync(base, { recursive: true, force: true }); });
  installMergedWorktreeCleanup(ctx, home);
  const response = await route.fetch(new Request('http://localhost' + route.path, {
    method: 'POST', headers: { host: 'localhost', origin: 'http://localhost', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
    body: JSON.stringify({ on: true }),
  }));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Cleanup unavailable' });
  assert.match(warnings.join('\n'), /merged worktree cleanup unavailable: .*ENOTDIR|not a directory/);
});
