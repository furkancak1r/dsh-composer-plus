// Runs the real client.js apply(): every feature is on by default, a Settings switch removes/reinstalls only that
// feature's slots and services live, the choice survives a reload, and unloading the plugin removes everything.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../client.js',import.meta.url),'utf8');
const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v))};
let mod;globalThis.window={__ModuleLoader__:{load:m=>{mod=m;}}};eval(src);
let q='';const React={createElement:(t,p,...c)=>({t,p,c}),useState:v=>(v===''?[q,x=>{q=x;}]:[v,()=>{}])};
const plugin=mod.factory(n=>n==='react'?React:n==='@deepseek-ai/dsh-client-ui-primitives'?{Switch:'Switch'}:{});
function boot(locale={register:()=>()=>{},bind:()=>(k)=>k}){
  const live=new Map();let next=0;const scopes=new Set();const effects=[];let Settings;
  const slots={inject:(name,f)=>{const off=f();return()=>off();},entries:()=>[],register:(o,Comp)=>{if(o.id==='composer-plus')Settings=Comp;const key=`${o.name}#${o.id??o.key}#${next++}`;live.set(key,o);return()=>live.delete(key);}};
  const ctx={slots,configForms:{get:()=>({})},effect:(f)=>{effects.push(f());},locale,
    inject:(deps,setup)=>{const id=deps.join(',');scopes.add(id);
      setup({effect:()=>{},uiSession:{sessionStatus:{getSnapshot:()=>new Map(),subscribe:()=>()=>{}}},sessions:{list:{getSnapshot:()=>({}),subscribe:()=>()=>{}}},
        uiWorkspace:{},workspaces:{list:{getSnapshot:()=>undefined,subscribe:()=>()=>{}}},sidebarRight:{},sidebarRightTabs:{register:()=>()=>{}}});
      return{dispose:()=>scopes.delete(id)};}}; // real Cordis returns a fiber
  plugin.apply(ctx);
  const ids=()=>[...live.values()].map(o=>o.id??o.key).sort();
  const settings=[...live.values()].find(o=>o.id==='composer-plus');
  return {ids,scopes,settings,Settings,live,unload:()=>effects.forEach(f=>typeof f==='function'&&f())};
}
let app=boot();
const all=['approve-button','assistant-apart','assistant-callouts','assistant-chat-view','assistant-notify-chat','assistant-notify-projects','assistant-replies','assistant-reply-seat','assistant-status','assistant-todos','assistant-welcome','branch-chip','branch-status','card-choices','chat-tool-grants','collapse-projects','composer-continue','composer-history','composer-keep-focus','composer-plan-toggle','composer-plus','composer-plus-assistant','composer-plus-assistant','composer-plus-board','composer-plus-board','copy-deeplink','delete-chat','delete-chat-dialog','export-markdown','export-markdown-dialog','find-in-chat','goal-check','handoff-chat','handoff-dialog','issue-report','issue-report-dialog','memory-chat','memory-chat-chip','memory-suggest-dialog','memory-suggest-watch','message-links','next-prediction','onay-code-blocks','option-picks','preview-quote','project-name','project-path-menu','project-picker-search','project-pins','project-search','project-search-menu','project-status','prompt-improve','queue-edit','queue-reorder','quote-reply','recent-projects','reject-note','request_secret','session-branch','session-context-menu','side-chat','side-chat-bar','status-order','subagent-catalog','turn-duration','turn-redo','turn-rollback','whats-new'];
assert.deepEqual(app.ids(),all,'every feature on by default, plus the settings section');
assert.ok(app.scopes.has('workspaces,uiSession,sessions')&&app.scopes.has('uiSession,uiWorkspace,sessions')&&app.scopes.has('sidebarRight,sidebarRightTabs')&&app.scopes.has('uiWorkspace,workspaces'));
assert.equal(app.settings.name,'settings.section');
const {setFeature,hooks}=app.settings.inject();
setFeature('copyDeeplink',false);
assert.deepEqual(app.ids(),all.filter(i=>i!=='copy-deeplink'&&i!=='session-context-menu'),'copy deeplink removes both of its slots only');
setFeature('activeProjectsFirst',false);setFeature('notifications',false);
assert.ok(!app.scopes.has('workspaces,uiSession,sessions')&&!app.scopes.has('uiSession,uiWorkspace,sessions')&&app.scopes.has('sidebarRight,sidebarRightTabs'),'service features stop');
assert.deepEqual(hooks.composerPlusToggles.getSnapshot(),{copyDeeplink:false,activeProjectsFirst:false,notifications:false,pdos:false,virtualMemory:false});
setFeature('copyDeeplink',true);assert.ok(app.ids().includes('copy-deeplink')&&app.ids().includes('session-context-menu'),'switching back on reinstalls');
// The new features remove exactly their own slots (and come back). A Host that takes each switch change: a Host switch
// saves one change at a time (rule 7: the Assistant switch ignores a click while a save runs), so the next click waits.
{ const realFetch=globalThis.fetch;
  globalThis.fetch=async(url,init)=>({ok:true,status:200,json:async()=>(init?.method==='POST'?JSON.parse(init.body):{})});
  await setFeature('memorySuggest',false);
  assert.ok(!app.ids().includes('memory-suggest-watch')&&!app.ids().includes('memory-suggest-dialog'),'memorySuggest starts off for the approval check');
  for (const [id, slots] of [['assistant',['assistant-welcome','composer-plus-assistant','composer-plus-assistant']],['taskBoard',['composer-plus-board','composer-plus-board']],['assistantApart',['assistant-apart']],['assistantChatView',['assistant-chat-view']],['assistantReplyCards',['assistant-replies','assistant-reply-seat']],['handoffChat',['handoff-chat','handoff-dialog']],['issueReport',['issue-report','issue-report-dialog']],['queueEdit',['queue-edit']],['copyMessageLink',['message-links']],['findInChat',['find-in-chat']],['goalCheck',['goal-check']],['memoryPerChat',['memory-chat','memory-chat-chip']],['quoteReply',['quote','quote-reply']]]) {
    const before=app.ids(); const off=setFeature(id,false); assert.deepEqual(app.ids(),before.filter((x)=>!slots.includes(x)),`${id} removes only its slots`);
    await off; assert.deepEqual(app.ids(),before.filter((x)=>!slots.includes(x)),`${id} stays off after the Host answer`);
    const on=setFeature(id,true); assert.deepEqual(app.ids(),before,`${id} comes back`);
    await on; assert.deepEqual(app.ids(),before,`${id} stays on after the Host answer`);
  }
  const changes=[];
  globalThis.fetch=async(url,init)=>{
    changes.push([url,JSON.parse(init.body)]);
    return {ok:true,status:200,json:async()=>JSON.parse(init.body)};
  };
  const before=app.ids();
  await setFeature('memorySuggest',true);
  assert.deepEqual(app.ids(),[...before,'memory-suggest-watch','memory-suggest-dialog'].sort());
  const {suggest}=[...app.live.values()].find(o=>o.id==='memory-suggest-dialog').inject();
  const switchFetch=globalThis.fetch;
  const requests=[];
  let release;
  globalThis.fetch=async(url,init)=>{
    requests.push([url,init.method??'GET']);
    if(requests.length===1 || init.method==='POST') await new Promise(resolve=>{release=resolve;});
    return {ok:true,status:200,json:async()=>({id:url,suggestions:[{text:'note'}]})};
  };
  const stale=suggest.pending('old','Old');
  suggest.close();
  await suggest.pending('a/b','Current');
  release(); await stale;
  assert.equal(suggest.getSnapshot().request.title,'Current');
  assert.deepEqual(requests[1],['/api/composer-plus.memory-suggest?sessionId=a%2Fb','GET']);
  const saving=suggest.accept(0);
  await suggest.pending('a/b','Current');
  assert.equal(await suggest.accept(0),false);
  assert.equal(requests.length,3);
  release(); await saving;
  assert.equal(suggest.getSnapshot().items[0].state,'saved');
  suggest.close();
  await suggest.pending('a/b','Current');
  assert.equal(suggest.getSnapshot().request,null,'same batch stays closed');
  globalThis.fetch=switchFetch;
  await setFeature('memorySuggest',false);
  assert.deepEqual(app.ids(),before);
  assert.deepEqual(changes,[true,false].map(on=>['/api/composer-plus.memory-suggest-auto',{on}]));
  globalThis.fetch=realFetch; }
{ const stored=JSON.parse(mem.get('dsh-composer-plus.features'));assert.equal(stored.activeProjectsFirst,false);assert.equal(stored.notifications,false);
  assert.equal(stored.copyDeeplink,true,'an on choice is stored too (a NATIVE_FEATURES default can change)');assert.ok(Object.values(stored).every(v=>typeof v==='boolean'),'only explicit choices'); }
app.unload();assert.deepEqual(app.ids(),['composer-plus'],'unload removes every feature slot (dsh disposes the settings section with the plugin)');assert.equal(app.scopes.size,0);
app=boot();assert.ok(app.ids().includes('copy-deeplink'));assert.ok(!app.scopes.has('workspaces,uiSession,sessions'),'off switch survives a reload');
// Settings UI: one Switch per feature, reflecting state and writing back.
let renders=[];const row=app.settings;const C=(() => { let comp; const slots={inject:(n,f)=>f(),register:(o,Comp)=>{if(o.id==='composer-plus')comp=Comp;return()=>{};}};
  plugin.apply({slots,effect:()=>{},locale:{register:()=>()=>{},bind:()=>k=>k}});return comp; })();
const calls=[];const tree=C({useComposerPlusToggles:f=>f({planToggle:false}),setFeature:(id,on)=>calls.push([id,on]),t:k=>k});
assert.equal(tree.c[1].p['data-composer-plus-search'],'');assert.equal(tree.c[3],null,'no update row without an updater');assert.equal(tree.c[4],null,'no empty notice');const switches=tree.c.slice(5).map(r=>r.c[2]);assert.equal(tree.c.slice(5).filter(r=>r.c[0].p.id!==undefined).length,103,'every feature row has a screenshot (the auto-update switch shows the update row\'s)');assert.equal(switches.length,103);
assert.equal(switches.find(s=>s.p.label==='feature.watchers').p.checked,true,'Watchers is on by default');
for (const id of ['durableJobs', 'watchers', 'diagnostics']) {
  assert.equal(switches.find(s => s.p.label === 'feature.' + id).p.checked, true, id + ' is on by default');
}
for (const id of ['loginRunner', 'mergedWorktreeCleanup', 'agentProfiles', 'auditLog']) {
  assert.equal(switches.find(s => s.p.label === 'feature.' + id).p.checked, false, id + ' requires separate Host opt-in');
}
{
  // Diagnostics: the Host keeps the switch. An old browser value does not count, and a Host error is not shown as On.
  const id = 'diagnostics', key = 'dsh-composer-plus.features';
  const saved = mem.get(key), original = globalThis.fetch;
  mem.set(key, JSON.stringify({ [id]: false }));
  let answer = new Promise(() => {});
  globalThis.fetch = async (url) => (url === '/api/composer-plus.diagnostics' ? answer : { status: 404 });
  const demo = boot();
  try {
    const props = demo.settings.inject();
    const snapshot = () => props.hooks.composerPlusToggles.getSnapshot();
    const toggle = () => demo.Settings({ ...props, t: k => k, useComposerPlusToggles: f => f(snapshot()) }).c.slice(5).find(row => row.p.key === id).c[2].p;
    assert.equal(Object.hasOwn(snapshot(), id), false, 'an old browser off is ignored before the Host answers');
    assert.equal(toggle().checked, true);
    assert.equal(toggle().disabled, true, 'the switch waits for the Host');
    const reply = (status, body) => { answer = Promise.resolve({ status, ok: status === 200, json: async () => body }); };
    for (const [status, body] of [[503, { error: 'Diagnostics storage unavailable' }], [403, { error: 'Desktop authentication required' }], [404, {}]]) {
      reply(status, body); await props.diagnostics.refresh();
      assert.equal(toggle().checked, false, `HTTP ${status} does not show On`);
      assert.equal(toggle().disabled, true, `HTTP ${status} disables the switch`);
    }
    for (const on of [true, false]) {
      reply(200, { on }); await props.diagnostics.refresh();
      assert.equal(toggle().checked, on); assert.equal(toggle().disabled, false);
    }
    // The last notification of a change already shows an enabled switch: React does not draw the row again after it.
    globalThis.fetch = async (url, init) => ({ status: 200, ok: true, json: async () => ({ on: init?.body ? JSON.parse(init.body).on === true : false }) });
    for (const [store, action] of [['diagnostics'], ['auditLog'], ['agentProfiles'],
      ['auditLog', (s) => s.saveRule({ pattern: 'x', action: 'ask' })], ['agentProfiles', (s) => s.save({ name: 'x' })]]) {
      const target = props[store];
      await target.refresh();
      const seen = [], off = target.subscribe(() => seen.push(target.available()));
      await (action ?? ((s) => s.setOn(true)))(target);
      off();
      assert.deepEqual(seen, [false, true], `${store}: disabled while it saves, enabled with the answer`);
    }
  } finally {
    demo.unload();
    globalThis.fetch = original;
    if (saved === undefined) mem.delete(key); else mem.set(key, saved);
  }
}
{
  const id = 'mergedWorktreeCleanup', key = 'dsh-composer-plus.features';
  const saved = mem.get(key), original = globalThis.fetch, posts = [];
  mem.set(key, JSON.stringify({ [id]: true }));
  let status = 404;
  globalThis.fetch = async (url, init) => {
    if (url !== '/api/composer-plus.merged-worktree-cleanup') return { status: 404 };
    if (init?.method === 'POST') posts.push(JSON.parse(init.body));
    return { status, ok: status === 200, json: async () => init?.body ? JSON.parse(init.body) : { on: false } };
  };
  const demo = boot();
  try {
    const props = demo.settings.inject();
    const toggle = () => demo.Settings({ ...props, t: k => k,
      useComposerPlusToggles: f => f(props.hooks.composerPlusToggles.getSnapshot())
    }).c.slice(5).find(row => row.p.key === id).c[2].p;
    assert.equal(toggle().checked, false, 'stale browser opt-in ignored before Host reply');
    await props.mergedWorktreeCleanup.refresh();
    assert.equal(toggle().disabled, true, 'missing Host disables the control');
    await props.setFeature(id, true);
    assert.deepEqual(posts, [], 'programmatic change also refused');
    status = 200;
    await props.mergedWorktreeCleanup.refresh();
    assert.equal(toggle().checked, false);
    assert.equal(toggle().disabled, false);
    const saving = props.setFeature(id, true);
    assert.equal(toggle().checked, false, 'wait for Host confirmation');
    assert.equal(toggle().disabled, true);
    await Promise.all([saving, props.setFeature(id, true)]);
    assert.equal(toggle().checked, true);
    await props.setFeature(id, false);
    assert.equal(toggle().checked, false);
    assert.deepEqual(posts, [{ on: true }, { on: false }]);
  } finally {
    demo.unload();
    globalThis.fetch = original;
    if (saved === undefined) mem.delete(key); else mem.set(key, saved);
  }
}
const plan=switches.find(s=>s.p.label==='feature.planToggle');assert.equal(plan.p.checked,false);assert.equal(switches.filter(s=>s.p.checked).length,90,'plan mode is off here; Light running spinners is on; Assistant callouts is on; Assistant reply cards is on; Resume after an AIProxy outage is on; Running subagents in the chat header is on; Approve button is on; Assistant apart from chats, Assistant messages only, Assistant always free and Assistant to-do list are on, Assistant news from chats and Automatic queue review are on; Report an issue is on (a model call and gh only on a click); On/off filter and Category filter are on; Reject with note, Secret input, Quote in reply, Quote from file preview, Side chat, Diff notes, Memory version history, Export memory to AGENTS.md, Memory note source link, Copy memory to another project, Find stale memory notes, Do not use memory in this chat and Suggest memory notes from a chat are on; Task board, Assistant, Continue in a new chat, Next waiting chat, Option buttons, Context breakdown, Protected files and Blocked commands are on; Mobile connect, Complete while typing, Branches in the workspace tree, Automatic backup, Advisor model and Codex dark theme are off by default; Resume after restart, Goal continue, Watchers, Durable jobs, Project memory, Damon virtual memory, Today and tasks, Automatic memory suggestions, Planned steps and Diagnostics are on by default; Next message prediction, Improve prompt, Goal check and Open waiting chat when idle are on; Content search, Turn rollback, Delete chat, Project name, Mark all as read, Edit queued message in place, Remember window size, Send after Stop goes first, Copy message link, Branch per chat, Default workspace, Backup, Session log check, Rescue console and Pin projects are on');
for (const id of ['issueReport','handoffChat','contextBreakdown','protectedFiles','blockedCommands','taskBoard','nextWaiting','optionPicks','approveButton','untangleCodebase']) assert.equal(switches.find(s=>s.p.label===`feature.${id}`).p.checked,true,`${id}: on by default (no port, no model call without a click)`);
assert.equal(switches.find(s=>s.p.label==='feature.goalCheck').p.checked,true,'Goal check: on by default (the owner\'s choice)');
assert.equal(switches.find(s=>s.p.label==='feature.contentSearch').p.checked,true);
assert.equal(switches.find(s=>s.p.label==='feature.mobileConnect').p.checked,false);assert.equal(switches.find(s=>s.p.label==='feature.remoteComputers').p.checked,false,'Remote computers: off by default (it opens ports)');assert.equal(switches.find(s=>s.p.label==='feature.resumeAfterRestart').p.checked,true,'Resume after restart: on by default');assert.equal(switches.find(s=>s.p.label==='feature.outageResume').p.checked,true,'Resume after an AIProxy outage: on by default (the owner\'s choice)');assert.equal(switches.find(s=>s.p.label==='feature.nextPrediction').p.checked,true,'on by default');assert.equal(switches.find(s=>s.p.label==='feature.typingCompletion').p.checked,false,'Complete while typing: off by default');assert.equal(switches.find(s=>s.p.label==='feature.projectMemory').p.checked,true,'Project memory: on by default');assert.equal(switches.find(s=>s.p.label==='feature.plannedSteps').p.checked,true,'Planned steps: on by default');assert.equal(switches.find(s=>s.p.label==='feature.advisor').p.checked,false,'Advisor model: off by default (each use is a paid call of another model)');assert.equal(switches.find(s=>s.p.label==='feature.assistant').p.checked,true,'Assistant: on by default (each change to another chat waits for an approval)');
for (const id of ['assistantApart','assistantChatView','assistantFree','assistantTodos','assistantReplyCards']) assert.equal(switches.find(s=>s.p.label===`feature.${id}`).p.checked,true,`${id}: on by default`);assert.equal(switches.find(s=>s.p.label==='feature.assistantNotify').p.checked,true,'Assistant news from chats: on by default');
assert.equal(switches.find(s=>s.p.label==='feature.assistantAutoQueue').p.checked,true,'Automatic queue review: on by default');
const auto=switches.find(s=>s.p.label==='feature.memorySuggest');
assert.equal(auto.p.checked,true,'Automatic memory suggestions: on by default');
const autoOff=C({useComposerPlusToggles:f=>f({planToggle:false,memorySuggest:false}),setFeature:(id,on)=>calls.push([id,on]),t:k=>k}).c.slice(5).find(r=>r.p.key==='memorySuggest').c[2].p;
assert.equal(autoOff.checked,false,'Automatic memory suggestions off before the approval check');
window.confirm=()=>false;
autoOff.onChange(true);
assert.deepEqual(calls,[]);
window.confirm=()=>true;
autoOff.onChange(true);
assert.deepEqual(calls.pop(),['memorySuggest',true]);
delete window.confirm;
plan.p.onChange(true);assert.deepEqual(calls,[['planToggle',true]]);
// Settings search: filters by title, description or id; accent/case/Turkish-ı insensitive; Esc clears; empty notice.
{ q='';let C2;const sl={inject:(n,f)=>f(),register:(o,Comp)=>{if(o.id==='composer-plus')C2=Comp;return()=>{};}};
  plugin.apply({slots:sl,effect:()=>{},locale:{register:()=>()=>{},bind:()=>k=>k}});
  const tr={'feature.notifications':'Arka plan bildirimleri','feature.notifications.description':'Dock rozeti','feature.changesPanel':'Değişiklikler paneli','language.title':'Uygulama dili'};
  const tt=k=>tr[k]??k;
  const render=()=>{return C2({useComposerPlusToggles:f=>f({}),setFeature:()=>{},updater:{subscribe:()=>()=>{},getSnapshot:()=>({status:'current'}),check(){}},t:tt});};
  const ids=(tree)=>tree.c.slice(5).map(r=>r.p.key);
  let tree=render();assert.equal(ids(tree).length,103,'empty query shows all');assert.ok(tree.c[2]&&tree.c[3],'language + update rows');
  const input=tree.c[1].c[0];assert.equal(input.p.type,'search');
  input.p.onChange({target:{value:'BİLDİRİM'}});tree=render();assert.deepEqual(ids(tree),['notifications'],'case + dotted İ');
  input.p.onChange({target:{value:'degisiklik'}});tree=render();assert.deepEqual(ids(tree),['changesPanel'],'accent-insensitive ğ/ş');
  input.p.onChange({target:{value:'dock'}});tree=render();assert.deepEqual(ids(tree),['notifications'],'description match');
  input.p.onChange({target:{value:'dil'}});tree=render();assert.ok(tree.c[2]!==null&&ids(tree).length===0,'language row found');
  input.p.onChange({target:{value:'zzzz'}});tree=render();assert.equal(tree.c[4].p.role,'status');assert.equal(tree.c[2],null);assert.equal(tree.c[3],null);
  let stopped=0;tree.c[1].c[0].p.onKeyDown({key:'Escape',preventDefault(){},stopPropagation(){stopped++;}});assert.equal(q,'');assert.equal(stopped,1,'Esc clears without closing Settings');
  tree=render();tree.c[1].c[0].p.onKeyDown({key:'Escape',preventDefault(){throw Error('must not trap Esc when empty');},stopPropagation(){}});
}
// "How to use it" link on each row: the feature's row in the feature page of dsh's UI language (base language, else English).
{ let C3;const sl={inject:(n,f)=>f(),register:(o,Comp)=>{if(o.id==='composer-plus')C3=Comp;return()=>{};}};
  plugin.apply({slots:sl,effect:()=>{},locale:{register:()=>()=>{},bind:()=>k=>k}});
  const links=(active)=>{const locale=active===null?undefined:{subscribe:()=>()=>{},getSnapshot:()=>({active})};
    const tree=C3({useComposerPlusToggles:f=>f({}),setFeature:()=>{},locale,t:(k,p)=>(p?.feature?`${k}:${p.feature}`:k)});
    return tree.c.slice(5).map(r=>{const title=r.c[1].c[0];assert.equal(r.c[2].t,'Switch','the switch stays the third child');return title.c[1];});};
  let a=links('tr');assert.equal(a.length,103,'one link per feature row');
  const first=a[0];assert.equal(first.t,'a');assert.equal(first.p.href,'https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/tr.md#feature-changespanel');
  assert.equal(first.p.target,'_blank');assert.equal(first.p.rel,'noopener noreferrer');assert.equal(first.p['aria-label'],'settings.help:feature.changesPanel');assert.equal(first.c[0],'?');
  assert.ok(a.every(l=>l.p.href.endsWith(`#feature-${l.p['data-composer-plus-help'].toLowerCase()}`)),'each link opens its own row');
  const url=(active)=>links(active).find(l=>l.p['data-composer-plus-help']==='nextPrediction').p.href.split('/main/')[1];
  assert.equal(url('en'),'docs/features/en.md#feature-nextprediction');assert.equal(url('zh'),'docs/features/zh.md#feature-nextprediction');
  assert.equal(url('pt-BR'),'docs/features/pt-BR.md#feature-nextprediction');assert.equal(url('pt-br'),'docs/features/pt-BR.md#feature-nextprediction','case-insensitive');
  assert.equal(url('de-AT'),'docs/features/de.md#feature-nextprediction','base language');assert.equal(url('pt-PT'),'docs/features/en.md#feature-nextprediction','pt-PT has no page: English');
  assert.equal(url('xx'),'docs/features/en.md#feature-nextprediction');assert.equal(url(null),'docs/features/en.md#feature-nextprediction','no locale service: English');}
// Changes tab chip title: its own seat, so it follows a language switch instead of dsh's title saved when the tab opened.
{ const regs=[];const ctx={slots:{inject:(n,f)=>f(),register:(o,Comp)=>{regs.push([o,Comp]);return()=>{};}},configForms:{get:()=>({})},effect:()=>{},locale:{register:()=>()=>{},bind:()=>k=>k},
    inject:(deps,setup)=>{if(deps.includes('sidebarRightTabs'))setup({effect:f=>f(),sidebarRight:{},sidebarRightTabs:{register:()=>()=>{}}});return{dispose(){}};}};
  plugin.apply(ctx);const title=regs.find(([o])=>o.name==='sidebar.right.pane.tab.title');
  assert.ok(title,'title seat registered');assert.equal(title[0].key,'dsh-composer-plus/changes');assert.equal(title[0].locale,'dsh-composer-plus');
  assert.equal(title[1]({t:k=>({'changes.title':'Değişiklikler'})[k]}),'Değişiklikler'); }
// NATIVE_FEATURES (native-default-off.md): Fit question card to window is built into dsh 0.2.2 (its question dictionary has
// text.expand). Detected → off by default with a note; switched on → stays on after a reload; stored false → off; not
// detected → on, as before, without a note.
{ const native={register:()=>()=>{},bind:(ns)=>(k)=>(ns==='question'&&k==='text.expand'?'Expand':k)};
  const row=(a)=>{const st=a.settings.inject().hooks.composerPlusToggles;return a.Settings({useComposerPlusToggles:f=>f(st.getSnapshot()),setFeature:()=>{},t:k=>k}).c.slice(5).find(r=>r.p.key==='questionFit');};
  const noteOf=(r)=>r.c[1].c.find(c=>c?.p?.role==='note');
  mem.delete('dsh-composer-plus.features');app.unload();
  let a=boot(native);let r=row(a);assert.equal(r.c[2].p.checked,false,'detected: off by default');
  assert.equal(noteOf(r).c[0],'settings.nativeNote');assert.equal(noteOf(r).p['data-composer-plus-native'],'native');
  a.settings.inject().setFeature('questionFit',true);assert.equal(JSON.parse(mem.get('dsh-composer-plus.features')).questionFit,true,'the on choice is stored');
  a.unload();a=boot(native);assert.equal(row(a).c[2].p.checked,true,'switched on: stays on after a reload');
  a.settings.inject().setFeature('questionFit',false);a.unload();a=boot(native);assert.equal(row(a).c[2].p.checked,false,'stored false: stays off');
  a.unload();mem.set('dsh-composer-plus.features','{"questionFit":false}');a=boot();assert.equal(row(a).c[2].p.checked,false,'old data: stored false stays off');
  a.unload();mem.delete('dsh-composer-plus.features');a=boot();r=row(a);assert.equal(r.c[2].p.checked,true,'not detected: on, as before');assert.equal(noteOf(r),undefined,'no note');a.unload();
  // dsh 0.2.1 in Turkish: our tr pack registers dsh's own `question` namespace too, with text.expand. That is our text, not
  // dsh's, so the feature stays on. (A locale that reads dictionaries at lookup time, as dsh's LocaleRuntime does.)
  const reading=(dshHasExpand)=>{const dicts=new Map();if(dshHasExpand)dicts.set('question/en',{'text.expand':'Expand'});
    return{register:(ns,id,d)=>{dicts.set(`${ns}/${id}`,d);return()=>dicts.delete(`${ns}/${id}`);},getLocale:()=>({locales:[{id:'zh'},{id:'en'}]}),addLanguage:()=>()=>{},subscribe:()=>()=>{},
      bind:(ns)=>(k)=>dicts.get(`${ns}/tr`)?.[k]??dicts.get(`${ns}/en`)?.[k]??k};};
  a=boot(reading(false));r=row(a);assert.equal(r.c[2].p.checked,true,'0.2.1 in Turkish: our own pack text is not dsh\'s feature');assert.equal(noteOf(r),undefined,'no note on 0.2.1 in Turkish');a.unload();
  a=boot(reading(true));assert.equal(row(a).c[2].p.checked,false,'0.2.2 in Turkish: dsh\'s own text is found');a.unload(); }
// Project search in a new chat: dsh 0.2.3+ has its own search box in that menu (workspace / picker.search). Detected → off by
// default with the note (only dsh's search shows); switched on → stays on; not detected (older dsh) → on, as before.
{ const pick=(a)=>{const st=a.settings.inject().hooks.composerPlusToggles;return a.Settings({useComposerPlusToggles:f=>f(st.getSnapshot()),setFeature:()=>{},t:k=>k}).c.slice(5).find(r=>r.p.key==='projectPicker');};
  const ws=(has)=>({register:()=>()=>{},bind:(ns)=>(k)=>(has&&ns==='workspace'&&k==='picker.search'?'Search workspaces':k)});
  mem.delete('dsh-composer-plus.features');
  let a=boot(ws(true));let r=pick(a);assert.equal(r.c[2].p.checked,false,'dsh search box: off by default');
  assert.equal(r.c[1].c.find(c=>c?.p?.role==='note')?.p['data-composer-plus-native'],'native','the native note');
  a.settings.inject().setFeature('projectPicker',true);a.unload();a=boot(ws(true));assert.equal(pick(a).c[2].p.checked,true,'switched on: stays on');a.unload();
  mem.delete('dsh-composer-plus.features');a=boot(ws(false));r=pick(a);assert.equal(r.c[2].p.checked,true,'older dsh: on, as before');assert.equal(r.c[1].c.find(c=>c?.p?.role==='note'),undefined);a.unload(); }
// Running subagents in the chat header: dsh 0.2.3+ shows its subagents in its own Session panel (Furkan, 2026-11-30: B).
// The version is dsh's boot manifest `release.version`; a prerelease of 0.2.3 counts as 0.2.3. There: off by default with
// the Session panel note and no header entry. 0.2.2, a dsh without a version (0.2.0) or with an unknown text: on, as before.
// A stored choice wins over each default.
{ const sub=(version)=>{if(version===undefined)delete globalThis.__DSH_BOOT__;else globalThis.__DSH_BOOT__={rev:'x',release:{version}};
    const a=boot();const st=a.settings.inject().hooks.composerPlusToggles;
    const r=a.Settings({useComposerPlusToggles:f=>f(st.getSnapshot()),setFeature:()=>{},t:k=>k}).c.slice(5).find(x=>x.p.key==='subagentRunning');
    const out={on:r.c[2].p.checked,note:r.c[1].c.find(c=>c?.p?.role==='note'),slot:a.ids().includes('subagent-catalog'),a};return out;};
  mem.delete('dsh-composer-plus.features');
  for (const v of ['0.2.3','0.2.3-alpha.1','0.2.3-alpha.2','0.2.3-rc.1','0.2.3+build.5','0.2.10','0.3.0','1.0.0-beta.1']) {
    const r=sub(v);assert.equal(r.on,false,`${v}: off by default`);assert.equal(r.slot,false,`${v}: no header entry`);
    assert.equal(r.note?.p['data-composer-plus-native'],'sessionPanel',`${v}: the Session panel note`);assert.equal(r.note?.c[0],'settings.sessionPanelNote');r.a.unload(); }
  for (const v of ['0.2.2','0.2.2-rc.5','0.2.1-rc.2','0.2.0',undefined,'','dev']) {
    const r=sub(v);assert.equal(r.on,true,`${String(v)}: on, as before`);assert.equal(r.slot,true,`${String(v)}: header entry`);assert.equal(r.note,undefined,`${String(v)}: no note`);r.a.unload(); }
  mem.set('dsh-composer-plus.features','{"subagentRunning":true}');let r=sub('0.2.3-alpha.2');assert.equal(r.on,true,'stored on: stays on in 0.2.3');assert.equal(r.slot,true);r.a.unload();
  mem.set('dsh-composer-plus.features','{"subagentRunning":false}');r=sub('0.2.2-rc.5');assert.equal(r.on,false,'stored off: stays off in 0.2.2');assert.equal(r.slot,false);r.a.unload();
  mem.delete('dsh-composer-plus.features');r=sub('0.2.3-alpha.2');r.a.settings.inject().setFeature('subagentRunning',true);
  assert.equal(JSON.parse(mem.get('dsh-composer-plus.features')).subagentRunning,true,'the switch stores the on choice');assert.ok(r.a.ids().includes('subagent-catalog'),'switched on: the entry comes');r.a.unload();
  r=sub('0.2.3-alpha.2');assert.equal(r.on,true,'switched on in 0.2.3: stays on after a reload');r.a.unload();
  delete globalThis.__DSH_BOOT__;mem.delete('dsh-composer-plus.features'); }
// Input history: dsh 0.2.3 and later recall the sent prompts on ↑/↓ themselves (dsh-client-ui-conversation
// input/editor/keymap.ts `recallHistory`; Furkan, 2026-12-15: only dsh's recall there). Version from the boot manifest, as
// for subagentRunning. There: off by default with the native note and no ↑ handler of ours. Older dsh or no version: on, as
// before. A stored choice wins over each default, and the default writes no stored choice.
{ const hist=(version)=>{if(version===undefined)delete globalThis.__DSH_BOOT__;else globalThis.__DSH_BOOT__={rev:'x',release:{version}};
    const a=boot();const st=a.settings.inject().hooks.composerPlusToggles;
    const r=a.Settings({useComposerPlusToggles:f=>f(st.getSnapshot()),setFeature:()=>{},t:k=>k}).c.slice(5).find(x=>x.p.key==='inputHistory');
    return {on:r.c[2].p.checked,note:r.c[1].c.find(c=>c?.p?.role==='note'),slot:a.ids().includes('composer-history'),a};};
  mem.delete('dsh-composer-plus.features');
  for (const v of ['0.2.3-alpha.1','0.2.3-alpha.4','0.3.0-rc.1','0.3.0-rc.2','0.3.0']) {
    const r=hist(v);assert.equal(r.on,false,`${v}: Input history off by default`);assert.equal(r.slot,false,`${v}: no ↑ handler of ours`);
    assert.equal(r.note?.p['data-composer-plus-native'],'native',`${v}: the native note`);assert.equal(r.note?.c[0],'settings.nativeNote');r.a.unload(); }
  assert.equal(mem.get('dsh-composer-plus.features'),undefined,'the new default writes no stored choice');
  for (const v of ['0.2.2','0.2.2-rc.5','0.2.1-rc.2',undefined]) {
    const r=hist(v);assert.equal(r.on,true,`${String(v)}: Input history on, as before`);assert.equal(r.slot,true,`${String(v)}: our ↑ handler`);assert.equal(r.note,undefined,`${String(v)}: no note`);r.a.unload(); }
  mem.set('dsh-composer-plus.features','{"inputHistory":true}');let r=hist('0.3.0-rc.2');assert.equal(r.on,true,'stored on: stays on in 0.3.0');assert.equal(r.slot,true);r.a.unload();
  assert.equal(mem.get('dsh-composer-plus.features'),'{"inputHistory":true}','the stored choice is not changed');
  mem.set('dsh-composer-plus.features','{"inputHistory":false}');r=hist('0.2.2-rc.5');assert.equal(r.on,false,'stored off: stays off in 0.2.2');assert.equal(r.slot,false);r.a.unload();
  delete globalThis.__DSH_BOOT__;mem.delete('dsh-composer-plus.features'); }
// A feature that reads uiSession gets two Cordis scopes: with 'uiSession.sessionStatus' (dsh 0.2.3+ starts it only when that
// service is there) and without it (older dsh, where sessionStatus is a plain field). Setup runs once on each dsh and never
// on a scope whose getter throws (dsh 0.2.3+ without the name); switching the feature off disposes both scopes.
{ mem.delete('dsh-composer-plus.features');
  const calls=[];const disposed=[];let settings;
  plugin.apply({slots:{inject:(name,f)=>{const off=f();return()=>off();},entries:()=>[],register:(o)=>{if(o.id==='composer-plus')settings=o;return()=>{};}},
    configForms:{get:()=>({})},effect:()=>{},locale:{register:()=>()=>{},bind:()=>(k)=>k},
    inject:(deps,cb)=>{const id=deps.join();calls.push({id,cb});return{dispose:()=>disposed.push(id)};}});
  const A='workspaces,uiSession,sessions,uiSession.sessionStatus',B='workspaces,uiSession,sessions';
  const [a,b]=[A,B].map((id)=>calls.filter((c)=>c.id===id));
  assert.equal(a.length,1,'activeProjectsFirst: one scope with the status service');assert.equal(b.length,1,'and one without it');
  const runs=(scope,uiSession)=>{let n=0;scope.cb({uiSession,workspaces:{},sessions:{list:{}},effect:()=>{n+=1;}});return n;};
  const service={getSnapshot:()=>new Map(),subscribe:()=>()=>{},mark:async()=>{}};
  const field={getSnapshot:()=>new Map(),subscribe:()=>()=>{}};
  const throwing={get sessionStatus(){throw Error('cannot get property "uiSession.sessionStatus" without inject');}};
  assert.equal(runs(a[0],{sessionStatus:service})+runs(b[0],throwing),1,'(a) dsh 0.2.3+: setup once, in the scope with the service');
  assert.equal(runs(b[0],{sessionStatus:field}),1,'(b) older dsh: setup once, in the scope without it');
  assert.equal(runs(b[0],{sessionStatus:service}),0,'the scope without the name leaves a 0.2.3 service to the other scope');
  assert.equal(runs(b[0],throwing),0,'(c) the getter throws: no setup');
  assert.equal(runs(a[0],{sessionStatus:field}),1,'a later status service without mark(): the scope with the name still runs');
  settings.inject().setFeature('activeProjectsFirst',false);
  assert.deepEqual(disposed.filter((id)=>id===A||id===B).sort(),[A,B].sort(),'switched off: both scopes are disposed'); }
// dsh 0.2.3+ loads the plugin after the status service's package (upgrade guide v0.2.2-rc.2/session-status-package): its
// name is in package.json dsh.client.inject. An older dsh skips a name that it does not have.
assert.ok(JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-session-status'),'package.json: the session status package is in dsh.client.inject');
// 2026-12-10 regression: virtualMemory and goalContinue were missing from the setFeature chain, so a click only
// updated the local choice, createToggles merged the Host state over it again, and that state won: the switch
// snapped back and nothing was sent. These switches are on by default now, so turn each off and on again.
{ const fetches=[];
  globalThis.fetch=async(url,init)=>{fetches.push([String(url),init]);return{ok:true,status:200,json:async()=>init?.method==='POST'?JSON.parse(init.body):{on:true}};};
  mem.delete('dsh-composer-plus.features');
  const a=boot();const settings=a.settings.inject();const st=settings.hooks.composerPlusToggles;
  for (const [id, route] of [['virtualMemory','/api/composer-plus.corvid-memory'],['goalContinue','/api/composer-plus.goal-continue'],['assistantAutoQueue','/api/composer-plus.assistant-auto-queue']]) {
    await settings.setFeature(id,false);
    assert.ok(fetches.some(([u,i])=>u===route&&i?.method==='POST'&&JSON.parse(i.body).on===false),`${id}: click posts {on:false} to the Host route`);
    assert.equal(st.getSnapshot()[id],false,`${id}: switch stays off`);
    fetches.length=0;
    await settings.setFeature(id,true);
    assert.ok(fetches.some(([u,i])=>u===route&&i?.method==='POST'&&JSON.parse(i.body).on===true),`${id}: click posts {on:true} to the Host route`);
    assert.equal(st.getSnapshot()[id],true,`${id}: switch stays on`);
    fetches.length=0;
  }
  a.unload(); }
console.log('toggle checks passed');
