    /** Agent profiles (8B.3): the Host keeps the profiles and the switch; the Settings panel edits the records. */
    const AGENT_PROFILES_ROUTE = '/api/composer-plus.agent-profiles';
    function createAgentProfiles() {
      const store = createMobile(AGENT_PROFILES_ROUTE);
      const baseRefresh = store.refresh;
      store.refresh = () => (store.getSnapshot().busy ? Promise.resolve(store.getSnapshot()) : baseRefresh());
      store.available = () => typeof store.getSnapshot().on === 'boolean' && !store.getSnapshot().busy;
      // One switch/save/remove at a time (AGENTS rule 7): a click while one runs is ignored. `busy` is part of the state,
      // so the answer clears it in the same notification and the Settings switch is enabled again.
      const change = (body, pending = {}) => (store.available() ? store.post(body, { ...pending, busy: true }) : Promise.resolve(store.getSnapshot()));
      store.setOn = (on) => change({ on }, { on });
      store.save = (profile) => change({ action: 'save', profile });
      store.remove = (id) => change({ action: 'remove', id });
      return store;
    }
    /** Weekdays from the Settings field: 1..7, sorted and unique; blank or invalid input uses Monday to Friday. */
    function profileScheduleDays(value) {
      const days = [...new Set(String(value ?? '').split(',').map((x) => x.trim()).filter((x) => x !== '').map(Number)
        .filter((x) => Number.isInteger(x) && x >= 1 && x <= 7))].sort((a, b) => a - b);
      return days.length > 0 ? days : [1, 2, 3, 4, 5];
    }
    function AgentProfilesPanel({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [editing, setEditing] = React.useState(null);
      const [draft, setDraft] = React.useState(null);
      React.useEffect(() => { store.refresh(); }, []);
      if (state.on !== true) return null;
      const profiles = Array.isArray(state.profiles) ? state.profiles : [];
      const templates = [
        { key: 'ci', name: 'ci-doctor', displayName: t('agentProfiles.template.ci'), instructions: t('agentProfiles.template.ciPrompt'), avatar: '', model: '', tools: 'read, grep, glob, bash', memoryScope: 'profile', approvalPolicy: 'ask', defaultProjectId: '', watchers: '', secretScope: 'session', scheduleTime: '', scheduleDays: '', schedulePrompt: '' },
        { key: 'reviewer', name: 'pr-reviewer', displayName: t('agentProfiles.template.reviewer'), instructions: t('agentProfiles.template.reviewerPrompt'), avatar: '', model: '', tools: 'read, grep, glob', memoryScope: 'profile', approvalPolicy: 'read-only', defaultProjectId: '', watchers: '', secretScope: 'session', scheduleTime: '', scheduleDays: '', schedulePrompt: '' },
        { key: 'deps', name: 'dependency-updater', displayName: t('agentProfiles.template.deps'), instructions: t('agentProfiles.template.depsPrompt'), avatar: '', model: '', tools: 'read, grep, glob, bash', memoryScope: 'profile', approvalPolicy: 'ask', defaultProjectId: '', watchers: '', secretScope: 'session', scheduleTime: '', scheduleDays: '', schedulePrompt: '' },
        { key: 'release', name: 'release-manager', displayName: t('agentProfiles.template.release'), instructions: t('agentProfiles.template.releasePrompt'), avatar: '', model: '', tools: 'read, grep, glob, bash', memoryScope: 'project', approvalPolicy: 'ask', defaultProjectId: '', watchers: '', secretScope: 'session', scheduleTime: '', scheduleDays: '', schedulePrompt: '' },
      ];
      const start = (p) => {
        setEditing(p?.id ?? 'new');
        setDraft({ id: p?.id, name: p?.name ?? '', displayName: p?.displayName ?? '', avatar: p?.avatar ?? '', instructions: p?.instructions ?? '', model: p?.model ?? '',
          tools: (p?.tools ?? ['read', 'grep', 'glob']).join(', '), memoryScope: p?.memoryScope ?? 'profile', approvalPolicy: p?.approvalPolicy ?? 'ask',
          defaultProjectId: p?.defaultProjectId ?? '', watchers: (p?.watchers ?? []).join(', '), secretScope: p?.secretScope ?? 'session',
          scheduleTime: p?.schedule?.time ?? '', scheduleDays: (p?.schedule?.weekdays ?? []).join(', '), schedulePrompt: p?.schedule?.prompt ?? '' });
      };
      const field = (label, node) => React.createElement('label', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, label, node);
      const input = (key, extra = {}) => React.createElement('input', { value: draft?.[key] ?? '', ...extra,
        onChange: (ev) => setDraft((d) => ({ ...d, [key]: ev.target.value })),
        style: { boxSizing: 'border-box', width: '100%', padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } });
      const save = async () => {
        if (!draft) return;
        const tools = draft.tools.split(',').map((x) => x.trim()).filter(Boolean);
        const watchers = draft.watchers.split(',').map((x) => x.trim()).filter(Boolean);
        const time = draft.scheduleTime.trim();
        const prompt = draft.schedulePrompt.trim();
        const schedule = time === '' && prompt === '' ? null : { time, weekdays: profileScheduleDays(draft.scheduleDays), prompt };
        const profile = { ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), displayName: draft.displayName.trim(), avatar: draft.avatar.trim(), instructions: draft.instructions.trim(),
          model: draft.model.trim() === '' ? null : draft.model.trim(), tools, memoryScope: draft.memoryScope, approvalPolicy: draft.approvalPolicy,
          defaultProjectId: draft.defaultProjectId.trim() === '' ? null : draft.defaultProjectId.trim(), watchers, secretScope: draft.secretScope, schedule };
        const next = await store.save(profile);
        if (!next.error) { setEditing(null); setDraft(null); }
      };
      const button = (label, onClick, extra = {}) => React.createElement('button', { type: 'button', onClick, ...extra,
        style: { padding: '4px 10px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'none', color: 'inherit', font: 'inherit', fontSize: 12, cursor: 'pointer', ...(extra.style ?? {}) } }, label);
      return React.createElement('div', { 'data-composer-plus-agent-profiles': '', style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 } },
        React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('agentProfiles.hint')),
        state.error ? React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-error-label, #b91c1c)' } }, t('agentProfiles.error', { error: state.error })) : null,
        profiles.length === 0 ? React.createElement('div', { 'data-agent-profiles-empty': '', style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('agentProfiles.empty')) : null,
        ...profiles.map((p) => React.createElement('div', { key: p.id, 'data-agent-profile': p.name, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8 } },
          React.createElement('span', { 'aria-hidden': true }, p.avatar || '🤖'),
          React.createElement('div', { style: { flex: 1, minWidth: 0 } },
            React.createElement('div', { style: { fontWeight: 600 } }, p.displayName, ' ', React.createElement('span', { style: { color: 'var(--dsw-alias-label-tertiary)', fontWeight: 400 } }, '@' + p.name)),
            React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' } }, `${p.approvalPolicy} · ${p.memoryScope} · ${p.tools.includes('*') ? t('agentProfiles.allTools') : p.tools.join(', ') || t('agentProfiles.noTools')}`)),
          button(t('agentProfiles.edit'), () => start(p)),
          button(t('agentProfiles.remove'), async () => { await store.remove(p.id); }))),
        editing === null ? React.createElement('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
          button('+ ' + t('agentProfiles.add'), () => start(null)),
          ...templates.map((tpl) => button(tpl.displayName, () => { setEditing('new'); setDraft(tpl); }))) : null,
        editing !== null && draft !== null ? React.createElement('div', { 'data-agent-profile-form': '', style: { display: 'flex', flexDirection: 'column', gap: 8, padding: 10, border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8 } },
          field(t('agentProfiles.field.name'), input('name', { placeholder: 'ci-doctor', maxLength: 32 })),
          field(t('agentProfiles.field.displayName'), input('displayName', { placeholder: t('agentProfiles.field.displayName'), maxLength: 48 })),
          field(t('agentProfiles.field.avatar'), input('avatar', { placeholder: '🤖', maxLength: 8 })),
          field(t('agentProfiles.field.instructions'), React.createElement('textarea', { value: draft.instructions, rows: 3, maxLength: 4000, onChange: (ev) => setDraft((d) => ({ ...d, instructions: ev.target.value })),
            style: { boxSizing: 'border-box', width: '100%', padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit', resize: 'vertical' } })),
          field(t('agentProfiles.field.model'), input('model', { placeholder: 'provider/model' })),
          field(t('agentProfiles.field.tools'), input('tools', { placeholder: 'read, grep, glob' })),
          field(t('agentProfiles.field.memoryScope'), React.createElement('select', { value: draft.memoryScope, onChange: (ev) => setDraft((d) => ({ ...d, memoryScope: ev.target.value })),
            style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } },
            ...['none', 'profile', 'project'].map((v) => React.createElement('option', { key: v, value: v }, t('agentProfiles.scope.' + v))))),
          field(t('agentProfiles.field.approvalPolicy'), React.createElement('select', { value: draft.approvalPolicy, onChange: (ev) => setDraft((d) => ({ ...d, approvalPolicy: ev.target.value })),
            style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } },
            ...['default', 'ask', 'read-only'].map((v) => React.createElement('option', { key: v, value: v }, t('agentProfiles.policy.' + v))))),
          field(t('agentProfiles.field.defaultProject'), input('defaultProjectId', { placeholder: 'workspace-id' })),
          field(t('agentProfiles.field.watchers'), input('watchers', { placeholder: 'rule-id, ...' })),
          field(t('agentProfiles.field.secretScope'), React.createElement('select', { value: draft.secretScope, 'data-agent-profile-secret-scope': '', onChange: (ev) => setDraft((d) => ({ ...d, secretScope: ev.target.value })),
            style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } },
            ...['session', 'none'].map((v) => React.createElement('option', { key: v, value: v }, t('agentProfiles.secretScope.' + v))))),
          field(t('agentProfiles.field.scheduleTime'), input('scheduleTime', { placeholder: '07:50', 'data-agent-profile-schedule-time': '', maxLength: 5 })),
          field(t('agentProfiles.field.scheduleDays'), input('scheduleDays', { placeholder: '1, 2, 3, 4, 5', 'data-agent-profile-schedule-days': '' })),
          field(t('agentProfiles.field.schedulePrompt'), input('schedulePrompt', { placeholder: t('agentProfiles.field.schedulePrompt'), 'data-agent-profile-schedule-prompt': '', maxLength: 1000 })),
          React.createElement('div', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('agentProfiles.scheduleHint')),
          React.createElement('div', { style: { display: 'flex', gap: 6 } },
            button(t('agentProfiles.save'), save, { disabled: state.busy === true || draft.name.trim() === '' || draft.displayName.trim() === '' || draft.instructions.trim() === '' }),
            button(t('agentProfiles.cancel'), () => { setEditing(null); setDraft(null); }))) : null);
    }

    /** Unified diagnostics (Phase 11): the Host keeps the switch; the Settings panel shows metadata-only
     * storage health, Host switch states, audit integrity and watcher/job counts, and exports JSON. */
    const DIAGNOSTICS_ROUTE = '/api/composer-plus.diagnostics';
    function createDiagnostics() {
      let state = {};
      let seq = 0;
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); return state; };
      const call = async (init, fallback) => {
        const mine = ++seq;
        try {
          const response = await fetch(DIAGNOSTICS_ROUTE, init);
          if (response.status === 404) { if (mine === seq) set({ ...fallback, restart: true }); return state; }
          const data = await response.json();
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (mine === seq) set(data);
        } catch (error) { if (mine === seq) set({ ...fallback, error: String(error?.message ?? error) }); }
        return state;
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        refresh: () => (state.busy ? Promise.resolve(state) : call(undefined, state)),
        available: () => typeof state.on === 'boolean' && !state.busy,
        setOn: (on) => {
          if (!store.available()) return Promise.resolve(state);
          const before = state;
          // The answer replaces `busy` in the same notification, so the Settings switch is enabled again.
          set({ ...state, on, busy: true, error: undefined, restart: undefined });
          return call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }) }, before);
        },
        exportJson: async (features = {}) => {
          const response = await fetch(DIAGNOSTICS_ROUTE + '?action=export');
          if (!response.ok) { let data; try { data = await response.json(); } catch { /* not JSON */ } throw new Error(data?.error ?? `HTTP ${response.status}`); }
          const data = await response.json();
          return JSON.stringify({ ...data, features }, null, 2) + '\n';
        },
      };
      return store;
    }
    function DiagnosticsPanel({ store, t, useComposerPlusToggles }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const featureSnapshot = typeof useComposerPlusToggles === 'function' ? useComposerPlusToggles((s) => s) : {};
      const [exported, setExported] = React.useState('');
      React.useEffect(() => { store.refresh(); }, []);
      if (state.on !== true) return null;
      const exportDiag = async () => {
        try {
          const text = await store.exportJson(featureSnapshot);
          if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof document !== 'undefined') {
            const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
            const a = document.createElement('a'); a.href = url; a.download = 'composer-plus-diagnostics.json'; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
          setExported(t('diagnostics.exported'));
        } catch (error) { setExported(t('diagnostics.error', { error: String(error?.message ?? error) })); }
      };
      const button = (label, onClick, extra = {}) => React.createElement('button', { type: 'button', onClick, ...extra,
        style: { padding: '4px 10px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'none', color: 'inherit', font: 'inherit', fontSize: 12, cursor: 'pointer', ...(extra.style ?? {}) } }, label);
      const section = (key, title, children) => React.createElement('section', { 'data-diagnostics-section': key, style: { padding: 10, border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 4 } },
        React.createElement('div', { style: { fontWeight: 600 } }, title), ...children);
      const line = (key, text, extra = {}) => React.createElement('div', { key, 'data-diagnostics-line': key, style: { color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' } }, text, extra.warn ? ' ' + t('diagnostics.problem') : '');
      const switches = state.switches && typeof state.switches === 'object' ? state.switches : {};
      const storage = Array.isArray(state.storage) ? state.storage : [];
      const audit = state.audit && typeof state.audit === 'object' ? state.audit : {};
      const watchers = state.watchers && typeof state.watchers === 'object' ? state.watchers : {};
      const jobs = watchers.jobs && typeof watchers.jobs === 'object' ? watchers.jobs : {};
      const enabledFeatures = Object.entries(featureSnapshot).filter(([, v]) => v === true).map(([k]) => k).sort();
      return React.createElement('div', { 'data-composer-plus-diagnostics': '', style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 } },
        React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('diagnostics.hint')),
        state.error ? React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-error-label, #b91c1c)' } }, t('diagnostics.error', { error: state.error })) : null,
        state.restart ? React.createElement('div', { role: 'status', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('diagnostics.restart')) : null,
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          button(t('diagnostics.refresh'), () => store.refresh(), { 'data-diagnostics-refresh': '' }),
          button(t('diagnostics.export'), exportDiag, { 'data-diagnostics-export': '' }),
          React.createElement('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('diagnostics.redacted')),
          exported ? React.createElement('span', { role: 'status', style: { color: 'var(--dsw-alias-label-secondary)' } }, exported) : null),
        section('switches', t('diagnostics.switches'), Object.keys(switches).map((k) => line('sw-' + k, `${k}: ${String(switches[k])}`))),
        section('storage', t('diagnostics.storage'), storage.map((e, i) => line('st-' + i,
          `${e.name} · ${e.kind}${e.size !== undefined ? ' · ' + e.size + ' B' : ''}${e.private === false ? ' · ' + t('diagnostics.notPrivate') : ''}${e.checksumOk === false ? ' · ' + t('diagnostics.checksumBad') : ''}`,
          { warn: !!e.problem }))),
        section('audit', t('diagnostics.audit'), [
          line('audit-on', `${t('diagnostics.on')}: ${String(audit.on === true)}`),
          line('audit-integrity', `${t('diagnostics.auditIntegrity')}: ${String(audit.integrity !== false)}`, { warn: audit.integrity === false }),
          line('audit-full', `${t('diagnostics.auditFull')}: ${String(audit.full === true)}`, { warn: audit.full === true }),
          line('audit-archives', `${t('diagnostics.auditArchives')}: ${String(audit.archives ?? 0)}`),
          line('audit-rules', `${t('diagnostics.auditRules')}: ${String(audit.rules ?? 0)}`),
        ]),
        section('watchers', t('diagnostics.watchers'), [
          line('watch-on', `${t('diagnostics.on')}: ${String(watchers.on === true)}`),
          line('watch-durable', `${t('diagnostics.durableJobs')}: ${String(watchers.durableJobs === true)}`),
          line('watch-rules', `${t('diagnostics.rules')}: ${String(watchers.rules ?? 0)}`),
          line('watch-running', `${t('diagnostics.running')}: ${String(watchers.running ?? 0)}`),
          line('watch-notices', `${t('diagnostics.notices')}: ${String(watchers.notices ?? 0)}`),
          line('watch-errors', `${t('diagnostics.errors')}: ${String(watchers.errors ?? 0)}`, { warn: (watchers.errors ?? 0) > 0 }),
          line('jobs-total', `${t('diagnostics.jobsTotal')}: ${String(jobs.total ?? 0)}${jobs.truncated ? ' · ' + t('diagnostics.truncated') : ''}`),
          line('jobs-states', Object.entries(jobs.byState ?? {}).map(([k, v]) => `${k} ${v}`).join(' · ') || '—'),
        ]),
        section('features', t('diagnostics.features'), [
          line('features-enabled', `${t('diagnostics.featuresEnabled')}: ${String(enabledFeatures.length)}`),
          line('features-list', enabledFeatures.join(', ') || '—'),
        ]));
    }

    /** Instruction file check and lost rule warning: the Host keeps both switches; the Settings panels only read. */
    const INSTRUCTION_CHECK_ROUTE = '/api/composer-plus.instruction-check';
    const LOST_RULE_ROUTE = '/api/composer-plus.lost-rule-warning';
    const REVIEW_LOCK_ROUTE = '/api/composer-plus.review-lock';
    const TEST_GATE_ROUTE = '/api/composer-plus.test-gate';
    function createInstructionCheck(route) {
      let state = {};
      let seq = 0;
      let project = '';
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); return state; };
      const call = async (url, init, fallback) => {
        const mine = ++seq;
        try {
          const response = await fetch(url, init);
          if (response.status === 404) {
            let missing;
            try { missing = await response.json(); } catch { missing = undefined; }
            if (mine === seq) set(missing?.error === undefined ? { ...fallback, restart: true } : { ...fallback, error: String(missing.error) });
            return state;
          }
          const data = await response.json();
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (mine === seq) set(data);
        } catch (error) { if (mine === seq) set({ ...fallback, error: String(error?.message ?? error) }); }
        return state;
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        refresh: () => (state.busy ? Promise.resolve(state) : call(route + (project ? '?' + new URLSearchParams({ project }) : ''), undefined, state)),
        available: () => typeof state.on === 'boolean' && !state.busy,
        setOn: (on) => {
          if (!store.available()) return Promise.resolve(state);
          const before = state;
          set({ ...state, on, busy: true, error: undefined, restart: undefined });
          return call(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }) }, before).then((next) => (next.on && !next.error ? store.refresh() : next));
        },
        choose: (id) => { project = id; return store.refresh(); },
        current: () => project,
      };
      return store;
    }
    function InstructionCheckPanel({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      React.useEffect(() => { store.refresh(); }, []);
      if (state.on !== true) return null;
      const projects = Array.isArray(state.projects) ? state.projects : [];
      const report = state.report && typeof state.report === 'object' ? state.report : null;
      const box = { padding: 10, border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 };
      const line = (text, key, color) => React.createElement('div', { key, 'data-instruction-finding': key, style: { color: color ?? 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' } }, text);
      const kindText = (f) => {
        if (f.kind === 'missingScript') return t('instructionCheck.missingScript', { name: f.name });
        if (f.kind === 'missingPath') return t('instructionCheck.missingPath', { name: f.name });
        if (f.kind === 'deadImport') return t('instructionCheck.deadImport', { name: f.name });
        if (f.kind === 'longFile') return t('instructionCheck.longFile', { lines: String(f.lines), max: String(f.max) });
        if (f.kind === 'ignoredAt') return t('instructionCheck.ignoredAt', { name: f.name });
        return f.kind;
      };
      return React.createElement('div', { 'data-composer-plus-instruction-check': '', style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 } },
        React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('instructionCheck.hint')),
        state.error ? React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-error-label, #b91c1c)' } }, t('instructionCheck.error', { error: state.error })) : null,
        state.restart ? React.createElement('div', { role: 'status' }, t('instructionCheck.restart')) : null,
        projects.length === 0 ? React.createElement('div', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('instructionCheck.noProjects'))
        : React.createElement('select', { 'data-instruction-project': '', value: state.project ?? '', onChange: (ev) => store.choose(ev.target.value),
          style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit', fontSize: 12, maxWidth: 320 } },
          React.createElement('option', { value: '' }, t('instructionCheck.pickProject')),
          ...projects.map((p) => React.createElement('option', { key: p.id, value: p.id }, p.title))),
        !state.project ? null : !report ? React.createElement('div', { role: 'status' }, t('instructionCheck.loading'))
          : React.createElement('div', { style: box, 'data-instruction-report': '' },
            React.createElement('div', { 'data-instruction-total': String(report.totalBytes) }, t('instructionCheck.total', { bytes: String(report.totalBytes), limit: String(report.limit) })),
            report.overLimit ? line(t('instructionCheck.overLimit', { bytes: String(report.totalBytes), limit: String(report.limit) }), 'over-limit', 'var(--dsw-alias-state-warn-label, #b25000)') : line(t('instructionCheck.underLimit', { limit: String(report.limit) }), 'under-limit'),
            report.files.length === 0 ? line(t('instructionCheck.noFiles'), 'no-files') : null,
            ...report.files.flatMap((f) => [
              React.createElement('div', { key: 'f-' + f.file, style: { fontWeight: 600, marginTop: 4 } }, `${f.file} · ${t('instructionCheck.fileMeta', { bytes: String(f.bytes), lines: String(f.lines) })}`),
              ...f.findings.map((x, i) => line(`${x.line ? ':' + x.line + ' ' : ''}${kindText(x)}`, `${f.file}-${i}`, 'var(--dsw-alias-state-warn-label, #b25000)')),
            ]),
            report.files.length > 0 && report.files.every((f) => f.findings.length === 0) ? line(t('instructionCheck.allGood'), 'all-good') : null));
    }
    function LostRulePanel({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      React.useEffect(() => { store.refresh(); }, []);
      if (state.on !== true) return null;
      const projects = Array.isArray(state.projects) ? state.projects : [];
      const report = state.report && typeof state.report === 'object' ? state.report : null;
      const lost = Array.isArray(report?.lost) ? report.lost : [];
      const line = (f, i) => {
        const text = f.kind === 'lostInstruction' ? t('lostRuleWarning.lostInstruction', { file: f.file })
          : t('lostRuleWarning.lostRule', { file: f.file, rule: f.rule, was: t('lostRuleWarning.level.' + f.was), now: f.now ? t('lostRuleWarning.level.' + f.now) : t('lostRuleWarning.removed') });
        return React.createElement('div', { key: i, 'data-lost-rule-finding': f.kind, style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', overflowWrap: 'anywhere' } }, text);
      };
      return React.createElement('div', { 'data-composer-plus-lost-rule': '', style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 } },
        React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('lostRuleWarning.hint')),
        state.error ? React.createElement('div', { role: 'alert' }, t('lostRuleWarning.error', { error: state.error })) : null,
        state.restart ? React.createElement('div', { role: 'status' }, t('lostRuleWarning.restart')) : null,
        projects.length === 0 ? React.createElement('div', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('instructionCheck.noProjects'))
        : React.createElement('select', { 'data-lost-rule-project': '', value: state.project ?? '', onChange: (ev) => store.choose(ev.target.value),
          style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit', fontSize: 12, maxWidth: 320 } },
          React.createElement('option', { value: '' }, t('instructionCheck.pickProject')),
          ...projects.map((p) => React.createElement('option', { key: p.id, value: p.id }, p.title))),
        !state.project ? null : !report ? React.createElement('div', { role: 'status' }, t('instructionCheck.loading'))
          : React.createElement('div', { style: { padding: 10, border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 4 }, 'data-lost-rule-report': '' },
            report.git === false ? React.createElement('div', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('lostRuleWarning.noGit'))
            : lost.length === 0 ? React.createElement('div', { 'data-lost-rule-none': '' }, t('lostRuleWarning.none'))
            : React.createElement('div', { 'data-lost-rule-count': String(lost.length) }, t('lostRuleWarning.summary', { count: String(lost.length) })),
            ...lost.map(line)));
    }

    /** Action audit log and policy editor (8B.5): the Host keeps the switch, the append-only log and the rules. */
    const AUDIT_LOG_ROUTE = '/api/composer-plus.audit-log';
    function createAuditLog() {
      let state = {};
      let seq = 0;
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); return state; };
      const call = async (url, init, fallback) => {
        const mine = ++seq;
        try {
          const response = await fetch(url, init);
          if (response.status === 404) { if (mine === seq) set({ ...fallback, restart: true }); return state; }
          const data = await response.json();
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (mine === seq) set(data);
        } catch (error) { if (mine === seq) set({ ...fallback, error: String(error?.message ?? error) }); }
        return state;
      };
      const query = (filters = {}) => {
        const params = new URLSearchParams();
        for (const key of ['project', 'chat', 'tool', 'decision']) if (typeof filters[key] === 'string' && filters[key] !== '') params.set(key, filters[key]);
        const text = params.toString();
        return text === '' ? AUDIT_LOG_ROUTE : `${AUDIT_LOG_ROUTE}?${text}`;
      };
      // The answer replaces `busy` in the same notification, so the Settings switch is enabled again.
      const post = async (body, pending = {}) => {
        if (state.busy) return state;
        const before = state;
        set({ ...state, ...pending, busy: true, error: undefined, restart: undefined });
        return call(AUDIT_LOG_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, before);
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        refresh: (filters) => (state.busy ? Promise.resolve(state) : call(query(filters), undefined, state)),
        available: () => typeof state.on === 'boolean' && !state.busy,
        setOn: (on) => (store.available() ? post({ on }, { on }) : Promise.resolve(state)),
        saveRule: (rule) => post({ action: 'add-rule', rule }),
        removeRule: (id) => post({ action: 'remove-rule', id }),
        moveRule: (id, direction) => post({ action: 'move-rule', id, direction }),
        exportLog: async () => {
          const response = await fetch(AUDIT_LOG_ROUTE + '?action=export');
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.text();
        },
      };
      return store;
    }
    function AuditLogPanel({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [filters, setFilters] = React.useState({ project: '', chat: '', tool: '', decision: '' });
      const [pattern, setPattern] = React.useState('');
      const [action, setAction] = React.useState('ask');
      const [exported, setExported] = React.useState('');
      React.useEffect(() => { store.refresh(filters); }, []);
      if (state.on !== true) return null;
      const rules = Array.isArray(state.rules) ? state.rules : [];
      const events = Array.isArray(state.events) ? state.events : [];
      const builtIn = Array.isArray(state.builtIn) ? state.builtIn : [];
      const change = (key, value) => { const next = { ...filters, [key]: value }; setFilters(next); store.refresh(next); };
      const exportLog = async () => {
        try {
          const text = await store.exportLog();
          if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof document !== 'undefined') {
            const url = URL.createObjectURL(new Blob([text], { type: 'application/x-ndjson' }));
            const a = document.createElement('a'); a.href = url; a.download = 'composer-plus-audit.jsonl'; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
          setExported(t('auditLog.exported', { count: text.trim() === '' ? 0 : text.trim().split('\n').length }));
        } catch (error) { setExported(t('auditLog.error', { error: String(error?.message ?? error) })); }
      };
      const field = (label, node) => React.createElement('label', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, label, node);
      const input = (value, onChange, placeholder = '', extra = {}) => React.createElement('input', { value, placeholder, ...extra, onChange: (ev) => onChange(ev.target.value),
        style: { boxSizing: 'border-box', width: '100%', padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } });
      const button = (label, onClick, extra = {}) => React.createElement('button', { type: 'button', onClick, ...extra,
        style: { padding: '4px 10px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'none', color: 'inherit', font: 'inherit', fontSize: 12, cursor: 'pointer', ...(extra.style ?? {}) } }, label);
      const chip = (kind, value) => React.createElement('span', { 'data-audit-decision': kind, style: { padding: '1px 6px', borderRadius: 999, fontSize: 11,
        border: '.5px solid var(--dsw-alias-border-l1)', color: kind === 'block' ? 'var(--dsw-alias-state-error-label, #b91c1c)' : kind === 'ask' ? 'var(--dsw-alias-state-warn-label, #b25000)' : 'var(--dsw-alias-label-secondary)' } }, value);
      return React.createElement('div', { 'data-composer-plus-audit-log': '', style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 } },
        React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('auditLog.hint')),
        state.error ? React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-error-label, #b91c1c)' } }, t('auditLog.error', { error: state.error })) : null,
        state.integrity === false ? React.createElement('div', { role: 'alert', 'data-audit-integrity': 'false', style: { color: 'var(--dsw-alias-state-error-label, #b91c1c)' } }, t('auditLog.integrity')) : null,
        state.full === true ? React.createElement('div', { role: 'alert', 'data-audit-full': '', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('auditLog.full')) : null,
        React.createElement('div', { 'data-audit-filters': '', style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 } },
          field(t('auditLog.filter.project'), input(filters.project, (v) => change('project', v), t('auditLog.filter.project'))),
          field(t('auditLog.filter.chat'), input(filters.chat, (v) => change('chat', v), t('auditLog.filter.chat'))),
          field(t('auditLog.filter.tool'), input(filters.tool, (v) => change('tool', v), t('auditLog.filter.tool'))),
          field(t('auditLog.filter.decision'), React.createElement('select', { value: filters.decision, 'aria-label': t('auditLog.filter.decision'), onChange: (ev) => change('decision', ev.target.value),
            style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } },
            React.createElement('option', { value: '' }, t('auditLog.filter.all')),
            ...['allow', 'ask', 'block'].map((v) => React.createElement('option', { key: v, value: v }, t('auditLog.decision.' + v)))))),
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
          button(t('auditLog.export'), exportLog, { 'data-audit-export': '' }),
          exported ? React.createElement('span', { role: 'status', style: { color: 'var(--dsw-alias-label-secondary)' } }, exported) : null),
        React.createElement('div', { 'data-audit-events': '', style: { display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' } },
          events.length === 0 ? React.createElement('div', { 'data-audit-empty': '', style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('auditLog.empty'))
          : events.map((e, i) => React.createElement('div', { key: `${e.seq ?? i}`, 'data-audit-event': e.decision ?? '', style: { padding: '6px 8px', border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 2 } },
            React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              chip(e.decision, t('auditLog.decision.' + e.decision)),
              React.createElement('span', { style: { fontWeight: 600 } }, e.tool),
              React.createElement('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, [e.project, e.chat, e.profile ? '@' + e.profile : '', e.source ? e.source + (e.sourceId ? ':' + e.sourceId : '') : '', e.approver ? `${t('auditLog.approver')} ${e.approver}` : ''].filter(Boolean).join(' · '))),
            e.reason ? React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', overflowWrap: 'anywhere' } }, e.reason) : null))),
        React.createElement('div', { 'data-audit-policy': '', style: { display: 'flex', flexDirection: 'column', gap: 6, padding: 10, border: '.5px solid var(--dsw-alias-border-l1)', borderRadius: 8 } },
          React.createElement('div', { style: { fontWeight: 600 } }, t('auditLog.rules')),
          React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('auditLog.builtIn.note'), ' ', ...builtIn.map((id) => t('auditLog.builtIn.' + id) + ' ')),
          React.createElement('div', { 'data-audit-rule-order': '', style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('auditLog.rule.firstMatch')),
          rules.length === 0 ? React.createElement('div', { 'data-audit-rules-empty': '', style: { color: 'var(--dsw-alias-label-tertiary)' } }, t('auditLog.rule.empty')) : null,
          ...rules.map((r, i) => React.createElement('div', { key: r.id, 'data-audit-rule': r.pattern, 'data-audit-rule-index': String(i + 1), style: { display: 'flex', alignItems: 'center', gap: 6 } },
            React.createElement('span', { 'aria-hidden': true, style: { minWidth: 18, color: 'var(--dsw-alias-label-tertiary)' } }, String(i + 1)),
            React.createElement('code', { style: { flex: 1 } }, r.pattern),
            chip(r.action === 'block' ? 'block' : r.action === 'ask' ? 'ask' : 'allow', t('auditLog.action.' + r.action)),
            button('↑', async () => { const next = await store.moveRule(r.id, 'up'); if (!next.error) store.refresh(filters); }, { 'data-audit-rule-move': 'up', 'aria-label': t('auditLog.rule.moveUp', { pattern: r.pattern }), disabled: state.busy === true || i === 0 }),
            button('↓', async () => { const next = await store.moveRule(r.id, 'down'); if (!next.error) store.refresh(filters); }, { 'data-audit-rule-move': 'down', 'aria-label': t('auditLog.rule.moveDown', { pattern: r.pattern }), disabled: state.busy === true || i === rules.length - 1 }),
            button(t('auditLog.rule.remove'), async () => { const next = await store.removeRule(r.id); if (!next.error) store.refresh(filters); }))),
          React.createElement('div', { style: { display: 'flex', alignItems: 'flex-end', gap: 6 } },
            field(t('auditLog.rule.pattern'), input(pattern, setPattern, 'bash', { 'data-audit-rule-pattern': '', maxLength: 64 })),
            field(t('auditLog.rule.action'), React.createElement('select', { value: action, 'data-audit-rule-action': '', onChange: (ev) => setAction(ev.target.value),
              style: { padding: '5px 8px', borderRadius: 6, border: '.5px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'inherit', font: 'inherit' } },
              ...['allow', 'ask', 'block'].map((v) => React.createElement('option', { key: v, value: v }, t('auditLog.action.' + v))))),
            button(t('auditLog.rule.add'), async () => { const next = await store.saveRule({ pattern: pattern.trim(), action }); if (!next.error) { setPattern(''); store.refresh(filters); } },
              { disabled: state.busy === true || pattern.trim() === '' }))));
    }
