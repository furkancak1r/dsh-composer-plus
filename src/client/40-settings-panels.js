    /** Protected files (`{patterns}`) and Blocked commands (`{rules}`): the Host keeps the switch and the list (`GET/POST
     * {on}` / `{<field>}`). One list save at a time: the store refuses a save, a switch change and a refresh while one save
     * runs (every entry point of the editor goes through `save`: Add, Enter, a mode chip, ✕, Use the defaults), so no
     * other answer can show over the saved list; a refused save keeps the old list with its reason. */
    const PROTECTED_ROUTE = '/api/composer-plus.protected-files';
    const BLOCKED_ROUTE = '/api/composer-plus.blocked-commands';
    function createRules(route, field) {
      const store = createMobile(route);
      let saving = false;
      const refresh = store.refresh; const setOn = store.setOn;
      store.refresh = () => (saving ? Promise.resolve(store.getSnapshot()) : refresh());
      store.setOn = (on) => (saving ? Promise.resolve(store.getSnapshot()) : setOn.call(store, on));
      store.save = async (list) => {
        if (saving) return store.getSnapshot();
        saving = true;
        try { return await store.post({ [field]: list }, { [field]: list, busy: true }); } finally { saving = false; }
      };
      return store;
    }
    const PROTECTED_LIST = { field: 'patterns', item: 'pattern', modes: ['all', 'write'], prefix: 'protected', marker: 'data-composer-plus-protected',
      labels: { all: 'protected.modeAll', write: 'protected.modeWrite' } };
    const BLOCKED_LIST = { field: 'rules', item: 'rule', modes: ['block', 'ask'], prefix: 'blocked', marker: 'data-composer-plus-blocked',
      labels: { block: 'blocked.modeBlock', ask: 'blocked.modeAsk' } };
    /** Settings → the list of a rule store: chips (text, its mode, ✕) and a field to add one. */
    /** Planned steps: the Host does all of it (tool, prompt section, `llm/stream` listener); the client shows its switch. */
    const PLANNED_ROUTE = '/api/composer-plus.planned-steps';
    /** Untangle codebase: the Host gives dsh's skill catalog the `/untangle-codebase` skill; the client shows its switch. */
    const UNTANGLE_ROUTE = '/api/composer-plus.untangle-codebase';
    /** Approve button: the Host adds the prompt rule (`onay` blocks); the client shows the buttons and the Host switch. */
    const APPROVE_ROUTE = '/api/composer-plus.approve-button';
    /** Turkish skill pack: the Host downloads and registers the skill; the client moves its switch and reports dsh's UI
     * language (`POST {lang}`), so the Host installs the pack only while that language is Turkish. */
    const TURKISH_SKILL_ROUTE = '/api/composer-plus.turkish-skill';
    /** The Settings note under the Turkish skill pack switch: installed (with its commit), waiting for Turkish, or why
     * the download failed. */
    function TurkishSkillStatus({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      React.useEffect(() => { store.refresh(); }, []);
      // While the Host downloads the pack, ask again every 2 s, so the row shows the result.
      const busy = state.on === true && state.turkish === true && state.installed !== true && state.failed === undefined && state.error === undefined;
      React.useEffect(() => { if (!busy) return undefined; const timer = setInterval(() => { if (pageShown()) store.refresh(); }, 2000); return () => clearInterval(timer); }, [busy]);
      if (state.restart) return React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 4, fontSize: 12 } }, t('turkishSkill.restart'));
      if (state.error !== undefined) return React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 4, fontSize: 12 } }, t('turkishSkill.down', { error: state.error }));
      if (state.on !== true) return null;
      const text = state.failed !== undefined ? t('turkishSkill.failed', { error: state.failed })
        : !state.turkish ? t('turkishSkill.waiting') : state.installed ? t('turkishSkill.installed', { commit: String(state.commit ?? '').slice(0, 7) }) : t('turkishSkill.downloading');
      return React.createElement('div', { role: state.failed !== undefined ? 'alert' : 'status', 'data-composer-plus-turkish-skill': '',
        style: { color: state.failed !== undefined ? 'var(--dsw-alias-state-warn-label, #b25000)' : 'var(--dsw-alias-label-secondary)', marginTop: 4, fontSize: 12, lineHeight: '18px' } }, text);
    }
    function RuleList({ store, t, field, item, modes, prefix, marker, labels }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [draft, setDraft] = React.useState('');
      const [mode, setMode] = React.useState(modes[0]);
      React.useEffect(() => { store.refresh(); }, []);
      const list = state[field];
      if (state.restart || !Array.isArray(list)) return null;
      const busy = state.busy === true;
      const other = (m) => (m === modes[0] ? modes[1] : modes[0]);
      const add = () => {
        const text = draft.trim();
        if (busy || text === '') return;
        if (!list.some((p) => p[item] === text)) store.save([...list, { [item]: text, mode }]);
        setDraft('');
      };
      const chip = { display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: '0 4px 0 8px', borderRadius: 999, fontSize: 12,
        background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)' };
      const small = { border: 0, background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 12, padding: '0 4px', borderRadius: 4, cursor: 'pointer' };
      const modeLabel = (m) => t(labels[m]);
      return React.createElement('div', { [marker]: '', style: { marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 } },
        React.createElement('div', { role: 'list', 'aria-label': t(`${prefix}.list`), style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
          list.length === 0 ? React.createElement('span', { style: noteStyle }, t(`${prefix}.none`)) : null,
          ...list.map((p) => React.createElement('span', { key: p[item], role: 'listitem', style: chip },
            React.createElement('code', null, p[item]),
            React.createElement('button', { type: 'button', disabled: busy, style: { ...small, color: 'var(--dsw-alias-label-secondary)' }, title: t(`${prefix}.toggleMode`),
              'aria-label': `${p[item]}: ${modeLabel(p.mode)}. ${t(`${prefix}.toggleMode`)}`,
              onClick: () => store.save(list.map((q) => (q[item] === p[item] ? { ...q, mode: other(q.mode) } : q))) }, modeLabel(p.mode)),
            React.createElement('button', { type: 'button', disabled: busy, style: small, 'aria-label': t(`${prefix}.remove`, { [item]: p[item] }),
              onClick: () => store.save(list.filter((q) => q[item] !== p[item])) }, '✕')))),
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
          React.createElement('input', { value: draft, disabled: busy, placeholder: t(`${prefix}.placeholder`), 'aria-label': t(`${prefix}.add`), maxLength: 200,
            style: { font: 'inherit', fontSize: 12, width: 200, color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-l1,transparent)', border: '.5px solid var(--dsw-alias-border-l2)', borderRadius: 6, padding: '2px 6px' },
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => { if (event.key === 'Enter' && !event.nativeEvent?.isComposing) { event.preventDefault(); add(); } } }),
          React.createElement('button', { type: 'button', disabled: busy, style: { ...smallButton }, 'aria-label': `${t(`${prefix}.mode`)}: ${modeLabel(mode)}`,
            onClick: () => setMode(other(mode)) }, modeLabel(mode)),
          React.createElement('button', { type: 'button', disabled: busy || draft.trim() === '', style: { ...smallButton }, onClick: add }, t(`${prefix}.add`)),
          Array.isArray(state.defaults) && JSON.stringify(state.defaults) !== JSON.stringify(list)
            ? React.createElement('button', { type: 'button', disabled: busy, style: { ...smallButton }, onClick: () => store.save(state.defaults) }, t(`${prefix}.reset`)) : null),
        state.error !== undefined ? React.createElement('div', { role: 'alert', style: warnStyle }, t(`${prefix}.failed`, { error: state.error })) : null);
    }
    /** Backup (dsh-backup's work): the Host keeps the archives and runs one action at a time; this store reads its state
     * and polls it while an action runs. One action at a time here too: a click while one runs or while one is being
     * asked for does nothing (the Host also answers 409, also for the rescue console). */
    const BACKUP_ROUTE = '/api/composer-plus.backup';
    const AUTO_BACKUP_ROUTE = '/api/composer-plus.auto-backup';
    const RESCUE_ROUTE = '/api/composer-plus.rescue-console';
    function createBackups({ pollMs = 1000 } = {}) {
      let state = {};
      let sending = false;
      let seq = 0;
      let timer;
      let watchers = 0;
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); };
      const poll = () => {
        clearTimeout(timer); timer = undefined;
        if (watchers > 0 && (state.busy || sending)) timer = setTimeout(() => { store.refresh(); }, pollMs);
      };
      const call = async (init) => {
        const mine = ++seq;
        try {
          const response = await fetch(BACKUP_ROUTE, init);
          if (response.status === 404) { if (mine === seq) set({ restart: true }); return state; }
          const data = await response.json().catch(() => ({}));
          if (!response.ok) {
            const notice = response.status === 409 ? { busy: String(data.error ?? '') } : { failed: String(data.error ?? `HTTP ${response.status}`) };
            if (mine === seq) set({ ...state, notice });
            return state;
          }
          // A newer answer wins; a plain read keeps the notice of the last action.
          if (mine === seq) set({ ...data, notice: init === undefined ? state.notice : undefined });
        } catch (error) { if (mine === seq) set({ ...state, notice: { failed: String(error?.message ?? error) } }); }
        finally { poll(); }
        return state;
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** The panel shows: read now, and poll while an action runs. */
        // Backup and Session log check are Settings panels only: a switch off unmounts the panel, which ends its watch.
        watch() { watchers += 1; store.refresh(); return () => { watchers = Math.max(0, watchers - 1); if (watchers === 0) { clearTimeout(timer); timer = undefined; } }; },
        refresh: () => call(undefined),
        /** True while an action runs on the Host or one is being asked for. */
        busy: () => sending || Boolean(state.busy),
        /** One action (`{action, …}`). Cancel is the one action that may go while another runs. */
        async act(body) {
          if (body?.action !== 'cancel' && store.busy()) return state;
          if (body?.action !== 'cancel') sending = true;
          set({ ...state, notice: undefined });
          try { return await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
          // A new snapshot: React draws again only when it changes, and the buttons read `sending`.
          finally { if (body?.action !== 'cancel') sending = false; poll(); set({ ...state }); }
        },
        stop() { watchers = 0; clearTimeout(timer); timer = undefined; },
      };
      return store;
    }
    const formatSize = (n) => (typeof n !== 'number' ? '' : n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} kB`);
    const formatWhen = (iso) => { try { return new Date(iso).toLocaleString(uiLocale(), { dateStyle: 'medium', timeStyle: 'short' }); } catch { return String(iso ?? ''); } };
    const smallButton = { flexShrink: 0, height: 26, padding: '0 10px', borderRadius: 'var(--dsw-radius-md, 8px)', border: 0, fontFamily: 'inherit', fontSize: 12,
      background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', cursor: 'pointer' };
    const noteStyle = { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: '18px', marginTop: 6 };
    const warnStyle = { color: 'var(--dsw-alias-state-warn-label, #b25000)', fontSize: 12, lineHeight: '18px', marginTop: 6 };
    /** The text of the running action, or of the last one. */
    function backupStatus(state, t) {
      const busy = state.busy;
      if (busy) {
        if (busy.op === 'backup') return t('backup.running.backup', { files: busy.files ?? 0, size: formatSize(busy.bytes ?? 0) });
        if (busy.op === 'check') return t('backup.running.check', { name: busy.name, size: formatSize(busy.read ?? 0) });
        if (busy.op === 'scan') return t('backup.running.scan', { done: busy.done ?? 0, total: busy.total ?? '…' });
        if (busy.op === 'repair') return t('backup.running.repair');
        return t('backup.running.other');
      }
      const last = state.last;
      if (!last) return null;
      if (!last.ok) return last.error === 'cancelled' ? t('backup.cancelled') : t('backup.failed', { error: last.error });
      const r = last.result ?? {};
      if (last.op === 'backup') return t('backup.done.backup', { name: r.name, size: formatSize(r.size), masked: r.masked ?? 0 }) + (r.notRemoved > 0 ? ` ${t('backup.notRemoved', { count: r.notRemoved })}` : '');
      if (last.op === 'check') return r.ok ? t('backup.done.check', { name: last.name, entries: r.entries, size: formatSize(r.bytes) }) : t('backup.failed', { error: r.reason });
      if (last.op === 'transfer') return t('backup.done.transfer', { folder: r.folder });
      if (last.op === 'delete') return t('backup.done.delete');
      return null;
    }
    /** Settings → Backup: Back up now, the folder, the archives (Check, For another computer, Delete) and how to restore. */
    function BackupPanel({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [confirm, setConfirm] = React.useState(null);
      React.useEffect(() => store.watch(), []);
      if (state.restart) return React.createElement('div', { role: 'alert', style: warnStyle }, t('backup.restart'));
      const busy = store.busy();
      const own = state.busy?.op === 'scan' || state.busy?.op === 'repair' || state.last?.op === 'scan' || state.last?.op === 'repair';
      const status = own ? null : backupStatus(state, t);
      const notice = state.notice?.busy !== undefined ? t('backup.busy', { error: state.notice.busy }) : state.notice?.failed !== undefined ? t('backup.failed', { error: state.notice.failed }) : null;
      const archives = state.archives ?? [];
      const row = (a) => React.createElement('li', { key: a.name, 'data-composer-plus-backup-archive': a.name, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: '.5px solid var(--dsw-alias-border-l2)', flexWrap: 'wrap' } },
        React.createElement('div', { style: { flex: 1, minWidth: 180 } },
          React.createElement('div', { style: { fontSize: 13 } }, formatWhen(a.at), a.kind === 'backup' ? null : ` · ${t(`backup.kind.${a.kind}`)}`),
          React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, overflowWrap: 'anywhere' } },
            [formatSize(a.size), a.masked ? t('backup.masked', { count: a.masked }) : null, a.checksum ? null : t('backup.noChecksum'), a.name].filter(Boolean).join(' · '))),
        confirm === a.name
          ? React.createElement(React.Fragment, null,
            React.createElement('span', { role: 'alert', style: { fontSize: 12 } }, t('backup.deleteConfirm', { name: a.name })),
            React.createElement('button', { type: 'button', style: { ...smallButton, color: 'var(--dsw-alias-state-error-label, #d92d20)' }, disabled: busy, 'data-composer-plus-backup-delete-yes': '',
              onClick: () => { setConfirm(null); store.act({ action: 'delete', name: a.name }); } }, t('backup.delete')),
            React.createElement('button', { type: 'button', style: smallButton, onClick: () => setConfirm(null) }, t('backup.cancel')))
          : React.createElement(React.Fragment, null,
            React.createElement('button', { type: 'button', style: smallButton, disabled: busy, 'data-composer-plus-backup-verify': a.name, onClick: () => store.act({ action: 'verify', name: a.name }) }, t('backup.verify')),
            React.createElement('button', { type: 'button', style: smallButton, disabled: busy, 'data-composer-plus-backup-transfer': a.name, onClick: () => store.act({ action: 'transfer', name: a.name }) }, t('backup.transfer')),
            React.createElement('button', { type: 'button', style: smallButton, disabled: busy, 'data-composer-plus-backup-delete': a.name, onClick: () => setConfirm(a.name) }, t('backup.delete'))));
      return React.createElement('div', { 'data-composer-plus-backup': '', style: { marginTop: 8 } },
        React.createElement('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
          React.createElement('button', { type: 'button', style: smallButton, disabled: busy, 'data-composer-plus-backup-now': '', onClick: () => store.act({ action: 'backup' }) }, t('backup.now')),
          state.busy ? React.createElement('button', { type: 'button', style: smallButton, 'data-composer-plus-backup-cancel': '', onClick: () => store.act({ action: 'cancel' }) }, t('backup.cancel')) : null,
          React.createElement('button', { type: 'button', style: smallButton, disabled: archives.length === 0, 'data-composer-plus-backup-reveal': '', onClick: () => store.act({ action: 'reveal' }) }, t('backup.reveal'))),
        state.folder ? React.createElement('div', { style: { ...noteStyle, overflowWrap: 'anywhere' } }, t('backup.folder', { folder: state.folder })) : null,
        status === null ? null : React.createElement('div', { role: 'status', 'aria-live': 'polite', 'data-composer-plus-backup-status': '', style: { ...noteStyle, overflowWrap: 'anywhere' } }, status),
        notice === null ? null : React.createElement('div', { role: 'alert', style: warnStyle }, notice),
        React.createElement('div', { style: noteStyle }, t('backup.restoreHow')),
        archives.length === 0
          ? React.createElement('div', { style: noteStyle }, t('backup.empty'))
          : React.createElement('ul', { 'aria-label': t('backup.list'), style: { listStyle: 'none', margin: '8px 0 0', padding: 0, maxHeight: 260, overflowY: 'auto' } }, archives.map(row)));
    }
    /** Settings → Session log check: check now; repair from the backups (the Host checks again first). */
    function DoctorPanel({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      React.useEffect(() => store.watch(), []);
      if (state.restart) return React.createElement('div', { role: 'alert', style: warnStyle }, t('backup.restart'));
      const busy = store.busy();
      const scan = state.scan;
      const last = state.last;
      const running = state.busy?.op === 'scan' || state.busy?.op === 'repair' ? backupStatus(state, t) : null;
      const repaired = !state.busy && last?.op === 'repair' && last.ok
        ? t('doctor.repaired', { fixed: last.result.fixed.length, missing: last.result.missing.length }) : null;
      const failed = !state.busy && (last?.op === 'scan' || last?.op === 'repair') && !last.ok ? backupStatus(state, t) : null;
      return React.createElement('div', { 'data-composer-plus-doctor': '', style: { marginTop: 8 } },
        React.createElement('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
          React.createElement('button', { type: 'button', style: smallButton, disabled: busy, 'data-composer-plus-doctor-check': '', onClick: () => store.act({ action: 'scan' }) }, t('doctor.check')),
          scan?.bad?.some((b) => !b.open) ? React.createElement('button', { type: 'button', style: smallButton, disabled: busy, 'data-composer-plus-doctor-repair': '', onClick: () => store.act({ action: 'repair' }) }, t('doctor.repair')) : null),
        running === null ? null : React.createElement('div', { role: 'status', style: noteStyle }, running),
        scan && running === null ? React.createElement('div', { role: 'status', 'data-composer-plus-doctor-result': '', style: noteStyle },
          scan.bad.length === 0 ? t('doctor.ok', { scanned: scan.scanned }) : t('doctor.bad', { scanned: scan.scanned, count: scan.bad.length })) : null,
        scan && scan.bad.length > 0 && running === null ? React.createElement('ul', { style: { ...noteStyle, paddingLeft: 18 } },
          scan.bad.slice(0, 20).map((b) => React.createElement('li', { key: b.id, style: { overflowWrap: 'anywhere' } }, `${b.id}: ${b.reason}${b.open ? ` (${t('doctor.open')})` : ''}`))) : null,
        repaired === null ? null : React.createElement('div', { role: 'status', style: noteStyle }, repaired),
        failed === null ? null : React.createElement('div', { role: 'alert', style: warnStyle }, failed),
        state.notice?.busy !== undefined ? React.createElement('div', { role: 'alert', style: warnStyle }, t('backup.busy', { error: state.notice.busy })) : null);
    }
    /** Settings → Automatic backup: interval and keep count (the Host keeps them), the next time, the last failure. */
    const BACKUP_HOURS = [6, 12, 24, 72, 168];
    const BACKUP_KEEPS = [2, 3, 5, 7, 14];
    function AutoBackupSettings({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [open, setOpen] = React.useState(null);
      if (state.restart || typeof state.hours !== 'number') return null;
      const menu = (id, label, items, selected, choose) => React.createElement(React.Fragment, null,
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, label),
        React.createElement(primitives.Menu, { open: open === id, onClose: () => setOpen(null), items, selectedId: String(selected), portal: true, dense: true,
          onSelect: (value) => { setOpen(null); if (value !== String(selected)) choose(Number(value)); },
          anchor: React.createElement('button', { type: 'button', disabled: state.busy === true, 'aria-label': `${t('feature.autoBackup')}: ${label}`, 'aria-haspopup': 'menu', 'aria-expanded': open === id,
            'data-composer-plus-auto-backup': id, onClick: () => setOpen(open === id ? null : id), style: { ...smallButton, display: 'inline-flex', alignItems: 'center', gap: 6 } },
          items.find((i) => i.id === String(selected))?.label ?? String(selected),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }));
      // One setting at a time: a choice while one saves does nothing (the store also takes only the newest answer).
      const save = (body) => { if (store.getSnapshot().busy !== true) store.post(body, { ...body, busy: true }); };
      return React.createElement('div', { style: { marginTop: 8 } },
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          menu('hours', t('autoBackup.every'), BACKUP_HOURS.map((h) => ({ id: String(h), label: formatDuration(h * 60 * 60e3) })), state.hours, (h) => save({ hours: h })),
          menu('keep', t('autoBackup.keep'), BACKUP_KEEPS.map((k) => ({ id: String(k), label: t(k === 2 ? 'autoBackup.keepAll' : 'autoBackup.keepCount', { count: k }) })), state.keep, (k) => save({ keep: k }))),
        state.on && state.next ? React.createElement('div', { 'data-composer-plus-auto-backup-next': '', style: noteStyle }, t('autoBackup.next', { time: formatWhen(state.next) })) : null,
        state.failed ? React.createElement('div', { role: 'alert', style: warnStyle }, t('autoBackup.failedAt', { error: state.failed.message })) : null);
    }
    /** Settings → Advisor model: reasoning effort (the chosen model's own list), uses per chat, answer tokens and subagents.
     * The Host keeps them (`POST {effort}` / `{maxUses}` / `{maxTokens}` / `{subagents}`); one change at a time (a choice
     * while one saves does nothing, and the store takes only the newest answer). The model menu is PredictionModel's, with
     * its own store (`models`): the chosen model is read from that store only, so the two stores never write the same field. */
    const ADVISOR_ROUTE = '/api/composer-plus.advisor';
    const ADVISOR_USES = [1, 2, 3, 5, 10, 20];
    const ADVISOR_TOKENS = [4000, 8000, 16000, 32000, 64000];
    /** The efforts of the model that a model store saved (`chosen`: its modelKey, '' for none), read from `route?efforts=1`
     * once per saved model, when no save runs (`busy`): the Host has that model then and dropped the old effort, so `store`
     * (the store of the effort, `state` its snapshot) reads its settings again. The first run reads only the efforts
     * (MobileStatus reads the settings when Settings opens; re-reading here would hide the reason of a refused switch save),
     * unless the store copy names another model (it saved meanwhile: that copy has a dropped effort). A menu save reads
     * nothing again (its answer is the new state). Advisor and Assistant use it. */
    function useModelEfforts(route, store, state, chosen, busy) {
      const [efforts, setEfforts] = React.useState([]);
      const synced = React.useRef(null); // the model whose efforts were read last
      React.useEffect(() => {
        if (busy || synced.current === chosen) return;
        if (synced.current !== null || (state.model === undefined ? '' : modelKey(state.model)) !== chosen) store.refresh();
        synced.current = chosen;
        setEfforts([]);
        if (chosen !== '') fetch(`${route}?efforts=1`).then((r) => r.json()).then((d) => { if (synced.current === chosen && Array.isArray(d?.efforts)) setEfforts(d.efforts); }, () => {});
      }, [chosen, busy]);
      return efforts;
    }
    function AdvisorSettings({ store, models, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const picked = React.useSyncExternalStore(models.subscribe, models.getSnapshot);
      const model = picked.model;
      const [open, setOpen] = React.useState(null);
      const chosen = model === undefined ? '' : modelKey(model);
      // One change of the advisor's settings at a time: a menu save (and the Settings switch) waits for a model save and for
      // another save of this store (rule 7).
      const busy = state.busy === true || picked.busy === true;
      const efforts = useModelEfforts(ADVISOR_ROUTE, store, state, chosen, busy);
      if (state.restart || typeof state.maxUses !== 'number') return null;
      const save = (body) => { if (store.getSnapshot().busy !== true && models.getSnapshot().busy !== true) store.post(body, { ...body, busy: true }); };
      const menu = (id, label, items, selected, choose) => React.createElement(React.Fragment, null,
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, label),
        React.createElement(primitives.Menu, { open: open === id, onClose: () => setOpen(null), items, selectedId: String(selected), portal: true, dense: true,
          onSelect: (value) => { setOpen(null); if (value !== String(selected)) choose(value); },
          anchor: React.createElement('button', { type: 'button', disabled: busy, 'aria-label': `${t('feature.advisor')}: ${label}`, 'aria-haspopup': 'menu', 'aria-expanded': open === id,
            'data-composer-plus-advisor': id, onClick: () => setOpen(open === id ? null : id), style: { ...smallButton, display: 'inline-flex', alignItems: 'center', gap: 6 } },
          items.find((i) => i.id === String(selected))?.label ?? String(selected),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }));
      const number = (n) => ({ id: String(n), label: n.toLocaleString() });
      return React.createElement('div', { style: { marginTop: 8 } },
        state.on && model === undefined && models.getSnapshot().catalog !== undefined ? React.createElement('div', { role: 'alert', style: warnStyle }, t('advisor.noModel')) : null,
        React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 } },
          efforts.length === 0 ? null : menu('effort', t('advisor.effort'), [{ id: '', label: t('advisor.effortDefault') }, ...efforts.map((e) => ({ id: e.id, label: e.name }))], state.effort ?? '', (v) => save({ effort: v === '' ? null : v })),
          menu('uses', t('advisor.uses'), ADVISOR_USES.map(number), state.maxUses, (v) => save({ maxUses: Number(v) })),
          menu('tokens', t('advisor.tokens'), ADVISOR_TOKENS.map(number), state.maxTokens, (v) => save({ maxTokens: Number(v) })),
          menu('subagents', t('advisor.subagents'), [{ id: 'false', label: t('advisor.subagents.off') }, { id: 'true', label: t('advisor.subagents.on') }], state.subagents === true, (v) => save({ subagents: v === 'true' }))));
    }

    /** Settings → Assistant → Reasoning: the effort of the chats that the assistant starts (the chosen model's own list;
     * no menu without a model or when the model has no efforts). The Host keeps it (`POST {effort}` on the switch route).
     * The model menu is PredictionModel's with its own store (`models`), as in AdvisorSettings: one save at a time across
     * both stores and the switch (rule 7). */
    function AssistantEffort({ store, models, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const picked = React.useSyncExternalStore(models.subscribe, models.getSnapshot);
      const [open, setOpen] = React.useState(false);
      const chosen = picked.model === undefined ? '' : modelKey(picked.model);
      const busy = state.busy === true || picked.busy === true;
      const efforts = useModelEfforts(ASSISTANT_SWITCH_ROUTE, store, state, chosen, busy);
      if (state.restart || efforts.length === 0) return null;
      const items = [{ id: '', label: t('advisor.effortDefault') }, ...efforts.map((e) => ({ id: e.id, label: e.name }))];
      const selected = state.effort ?? '';
      const choose = (value) => {
        setOpen(false);
        if (value === selected || store.getSnapshot().busy === true || models.getSnapshot().busy === true) return;
        store.post({ effort: value === '' ? null : value }, { effort: value === '' ? undefined : value, busy: true });
      };
      return React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('advisor.effort')),
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: selected, onSelect: choose, portal: true, dense: true,
          anchor: React.createElement('button', { type: 'button', disabled: busy, 'aria-label': `${t('feature.assistant')}: ${t('advisor.effort')}`, 'aria-haspopup': 'menu', 'aria-expanded': open,
            'data-composer-plus-assistant-effort': '', onClick: () => setOpen(!open), style: { ...smallButton, display: 'inline-flex', alignItems: 'center', gap: 6 } },
          items.find((i) => i.id === selected)?.label ?? selected,
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }));
    }

    /** Independent local preview. It never mounts a chat hook or applies the advice. */
    function IntentEnginePreview({ t }) {
      const route = '/api/composer-plus.intent-engine';
      const choices = {
        issue: ['test', 'build', 'file', 'dependency', 'parallel', 'model', 'recovery', 'budget', 'approval', 'conflict', 'repeat', 'finish', 'docs', 'unknown'],
        phase: ['start', 'inspected', 'analyzed', 'located', 'changed', 'passed', 'verified', 'resolved', 'blocked'],
        goal: ['fix', 'diagnose', 'locate', 'verify', 'coordinate', 'recover', 'conserve', 'clarify'],
        scenario: ['none', 'approval', 'dependency', 'budget', 'context'],
      };
      const label = (key) => t('intentEngine.' + key);
      const [enabled, setEnabled] = React.useState(false);
      const [value, setValue] = React.useState({ issue: 'test', phase: 'start', goal: 'fix', scenario: 'none' });
      const [result, setResult] = React.useState(null);
      const run = React.useRef(null);
      React.useEffect(() => {
        const check = new AbortController();
        const timer = setTimeout(() => check.abort(), 3000);
        fetch(route + '-status', { credentials: 'same-origin', cache: 'no-store', signal: check.signal })
          .then((r) => r.ok ? r.json() : null)
          .then((body) => { if (!check.signal.aborted && body?.enabled === true) setEnabled(true); })
          .catch(() => {}).finally(() => clearTimeout(timer));
        return () => {
          clearTimeout(timer);
          check.abort();
          run.current?.abort();
          run.current = null;
        };
      }, []);
      if (!enabled) return null;
      const busy = result?.status === 'loading';
      const preview = async () => {
        if (run.current !== null) return;
        const request = new AbortController();
        run.current = request;
        setResult({ status: 'loading' });
        const timer = setTimeout(() => request.abort(), 3500);
        const update = (v) => { if (run.current === request) setResult(v); };
        try {
          const { issue, phase, goal, scenario } = value;
          const input = { issue, phase, goal, ...(scenario === 'none' ? {} : { scenario }) };
          const res = await fetch(route, { method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' }, signal: request.signal,
            cache: 'no-store', body: JSON.stringify(input) });
          const answer = await res.json();
          if (request.signal.aborted) throw new Error('cancelled');
          if (!res.ok) {
            update({ status: ['busy', 'limited', 'incompatible'].includes(answer?.status) ? answer.status : 'unavailable' });
          } else if (answer?.status === 'abstained') {
            const reason = ['unsupported', 'uncertain', 'restricted', 'terminal'].includes(answer.reason) ? answer.reason : null;
            update({ status: 'abstained', reason });
          } else if (answer?.status === 'suggested' &&
              typeof answer.action === 'string' && /^[A-Z_]{1,40}(?![\s\S])/.test(answer.action)) {
            const pct = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
              ? Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(v)
              : null;
            update({ status: 'suggested', action: answer.action, guidance: answer.guidance === true,
              confidence: answer.guidance === true ? null : pct(answer.confidence),
              predictedSuccess: pct(answer.predictedSuccess), requiresApproval: answer.requiresApproval === true });
          } else update({ status: 'unavailable' });
        } catch { update({ status: 'unavailable' }); }
        finally { clearTimeout(timer); if (run.current === request) run.current = null; }
      };
      const change = (key, next) => {
        if (run.current !== null || !choices[key].includes(next)) return;
        setValue((v) => ({ ...v, [key]: next }));
        setResult(null);
      };
      const fields = Object.entries(choices).map(([key, options]) =>
        React.createElement('label', { key, style: { display: 'grid', minWidth: 0, gap: 3, fontSize: 12 } },
          React.createElement('span', null, label(key)),
          React.createElement('select', { value: value[key], disabled: busy, onChange: (e) => change(key, e.currentTarget.value),
            style: { ...smallButton, width: '100%', minWidth: 0, height: 30, padding: '0 6px',
              border: '1px solid var(--dsw-alias-border-primary, rgba(128,128,128,.28))' } },
            ...options.map((v) => React.createElement('option', { key: v, value: v },
              key === 'scenario' ? label(v === 'approval' ? 'pending' : v) : v)))));
      const metric = (key, v) => v === null ? null : React.createElement('span', null, label(key) + ': ' + v);
      return React.createElement('section', { 'data-composer-plus-intent-engine': '', 'aria-label': label('title'),
        style: { marginTop: 14, borderTop: '1px solid var(--dsw-alias-border-primary, rgba(128,128,128,.2))', paddingTop: 12 } },
        React.createElement('strong', null, label('title')),
        React.createElement('div', { style: { ...noteStyle, margin: '4px 0 10px' } }, label('hint')),
        React.createElement('div', { style: { display: 'grid', gap: 8,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 144px), 1fr))' } }, ...fields),
        React.createElement('button', { type: 'button', disabled: busy, onClick: preview,
          style: { ...smallButton, marginTop: 10, fontWeight: 600, height: 30 } }, label('run')),
        result === null ? null : React.createElement('div', { role: 'status', 'aria-live': 'polite',
          style: { marginTop: 10, fontSize: 12, lineHeight: '18px', overflowWrap: 'anywhere' } },
          result.status !== 'suggested'
            ? React.createElement(React.Fragment, null, React.createElement('span', null, label(result.status)),
              result.reason ? ' ' + label(result.reason) : null)
            : React.createElement(React.Fragment, null,
              React.createElement('code', { style: { fontWeight: 600 } }, result.action),
              React.createElement('div', { style: { ...noteStyle, marginTop: 2, display: 'flex',
                flexWrap: 'wrap', columnGap: 12, rowGap: 2 } },
                result.guidance ? React.createElement('span', null, label('guidance')) : null,
                metric('confidence', result.confidence), metric('success', result.predictedSuccess),
                result.requiresApproval ? React.createElement('span', null, label('approval')) : null))));
    }

    /** Advisor model: dsh draws each `advisor` call through this row (`tool.call.toolview`, keyed by the tool name). While it
     * runs: "Advising…"; after it: a fold with the model, the tokens and the use count, and the advice as Markdown. */
    const ADVICE_LINE = /^Advice from (.+) \((\d+) input tokens, (\d+) output tokens; use (\d+) of (\d+) in this chat\):\n\n([\s\S]*)$/;
    const ADVICE_CSS = '.cp-advice{margin:4px 0;padding:6px 10px;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-module-platform,transparent);font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary)}'
      + '.cp-advice>summary{cursor:pointer;color:var(--dsw-alias-label-secondary)}.cp-advice[data-state=error]>summary{color:var(--dsw-alias-state-warn-label,#b25000)}'
      + '.cp-advice>summary strong{font-weight:500;color:var(--dsw-alias-label-primary)}.cp-advice[open]>summary{margin-bottom:6px}';
    function AdviceRow({ phase, block, t }) {
      const style = React.createElement('style', null, ADVICE_CSS);
      if (phase !== 'result') return React.createElement('div', { className: 'cp-advice', role: 'status', 'data-tool': 'advisor', 'data-state': 'running' }, style, '✦ ', t('advisor.card.running'));
      const text = (block?.content ?? []).filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('');
      const m = block?.isError ? null : ADVICE_LINE.exec(text);
      const body = m === null ? text : m[6];
      return React.createElement('details', { className: 'cp-advice', 'data-tool': 'advisor', 'data-state': block?.isError ? 'error' : 'done' }, style,
        React.createElement('summary', null, '✦ ', React.createElement('strong', null, block?.isError ? t('advisor.card.failed') : t('advisor.card.title')),
          m === null ? null : ` · ${t('advisor.card.meta', { model: m[1], input: Number(m[2]).toLocaleString(), output: Number(m[3]).toLocaleString(), use: m[4], max: m[5] })}`),
        primitives.MarkdownText === undefined || block?.isError ? React.createElement('div', { style: { whiteSpace: 'pre-wrap' } }, body)
          : React.createElement(primitives.MarkdownText, { text: body, labels: { code: { copyLabel: t('board.copy'), copiedLabel: t('board.copied') }, footnotes: t('board.footnotes') } }));
    }
    /** Settings → Rescue console: which console files are in the backup folder now. */
    function RescueFiles({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      if (state.on !== true || !Array.isArray(state.files)) return null;
      return React.createElement('div', { 'data-composer-plus-rescue-files': '', style: { ...noteStyle, overflowWrap: 'anywhere' } },
        state.files.length > 0 ? t('rescueConsole.files', { files: state.files.join(', ') }) : t('rescueConsole.none'));
    }
    /** Project memory → Open memory: every saved note by project, and a change in the user's own words (dsh's default model
     * writes it; the user sees it first, and only Apply writes it). The Host also refuses a second preview or apply (409). */
    const MEMORY_EDIT_ROUTE = '/api/composer-plus.memory-edit';
    const MEMORY_HISTORY_ROUTE = '/api/composer-plus.memory-history';
    const MEMORY_EXPORT_ROUTE = '/api/composer-plus.memory-export';
    const MEMORY_COPY_ROUTE = '/api/composer-plus.memory-copy';
    const MEMORY_STALE_ROUTE = '/api/composer-plus.memory-stale';
    const MEMORY_EDIT_INPUT = 2000; // the Host's limit
    /** The store of the Open memory dialog. One memory action at a time (`busy`: preview, apply, restore, export, copy): every
     * entry point (button, key) goes through the store, which refuses a second one; the Host refuses it too (409). Each load
     * (the list, the versions, a version's diff) changes only its own part of the state and drops an older answer. */
    function createMemoryEditor(request = (init, route = MEMORY_EDIT_ROUTE) => fetch(route, init)) {
      let state = { open: false, data: null, loading: false, busy: null, error: null, preview: null, result: null, history: null, exported: null, copy: null, stale: null };
      let seq = 0;
      let historySeq = 0;
      let staleSeq = 0;
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      const call = async (init, route) => {
        const response = await request(init, route);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw Object.assign(new Error(data?.error ?? `HTTP ${response.status}`), { status: response.status });
        return data;
      };
      const post = (body, route) => call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, route);
      /** `history`: `{scope, versions, loading, open: {id, time, actor, patch, truncated, version} | null, opening}` or null. */
      const patchHistory = (patch) => set({ history: state.history === null ? null : { ...state.history, ...patch } });
      const view = (data) => ({ projects: Array.isArray(data?.projects) ? data.projects : [], global: data?.global ?? { count: 0, files: [] } });
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** True while a preview or an apply runs: every entry point (button, ⌘/Ctrl+Enter) checks it. */
        busy: () => state.busy !== null,
        async load() {
          const mine = ++seq;
          set({ loading: true });
          // A good read keeps the error: after a refused Apply it is the reason (open, preview, apply and discard clear it).
          try { const data = await call(undefined); if (mine === seq && state.busy === null) set({ data: view(data), loading: false }); }
          catch (error) { if (mine === seq) set({ loading: false, error: String(error?.message ?? error) }); }
        },
        open() { set({ open: true, error: null, result: null }); store.load(); },
        /** Closing keeps a running call going on the Host; its answer still updates the list. */
        close() { staleSeq++; set({ open: false, preview: state.busy === null ? null : state.preview, error: null, result: null, history: null, exported: state.busy === null ? null : state.exported, copy: state.busy === null ? null : state.copy, stale: null }); },
        /** Export to AGENTS.md: the diff of the project's AGENTS.md (`exported`: `{project, id, patch, truncated, created}`). */
        async exportPreview(project) {
          if (store.busy() || typeof project !== 'string') return false;
          seq++;
          set({ busy: 'export', error: null, result: null, preview: null, history: null, exported: null });
          try {
            const data = await post({ preview: { project } }, MEMORY_EXPORT_ROUTE);
            set({ busy: null, exported: { project, id: data.id ?? null, patch: String(data.patch ?? ''), truncated: data.truncated === true, created: data.created === true } });
            return true;
          } catch (error) { set({ busy: null, error: String(error?.message ?? error) }); return false; }
        },
        async exportApply() {
          const e = state.exported;
          if (store.busy() || typeof e?.id !== 'string') return false;
          seq++;
          set({ busy: 'export', error: null });
          try {
            await post({ apply: e.id }, MEMORY_EXPORT_ROUTE);
            set({ busy: null, exported: null, result: { exported: true } });
            return true;
          } catch (error) {
            // 409/410: AGENTS.md or the notes changed, or the preview is gone: it cannot be written any more.
            set({ busy: null, error: String(error?.message ?? error), ...(error?.status === 409 || error?.status === 410 ? { exported: null } : {}) });
            return false;
          }
        },
        exportDiscard() { if (!store.busy()) set({ exported: null, error: null }); },
        /** Copy notes to another project. `copy`: `{from, picked: [key], targets, loading}`; a note's key is `<topic>\u0000<text>`. */
        startCopy(from) {
          if (store.busy()) return false;
          const mine = ++historySeq;
          set({ copy: { from, picked: [], targets: null, loading: true }, history: null, exported: null, preview: null, result: null, error: null });
          call(undefined, MEMORY_COPY_ROUTE).then((data) => { if (mine === historySeq && state.copy !== null) set({ copy: { ...state.copy, targets: Array.isArray(data.projects) ? data.projects : [], loading: false } }); },
            (error) => { if (mine === historySeq && state.copy !== null) set({ copy: { ...state.copy, loading: false }, error: String(error?.message ?? error) }); });
          return true;
        },
        pickNote(key) {
          const c = state.copy;
          if (c === null || store.busy()) return;
          set({ copy: { ...c, picked: c.picked.includes(key) ? c.picked.filter((k) => k !== key) : [...c.picked, key] } });
        },
        cancelCopy() { if (!store.busy()) { historySeq++; set({ copy: null }); } },
        /** Stale notes of one project memory (read-only: it runs beside any other action and changes only `stale`). The
         * newest check wins; a check for another project or after the list changed is read again by the dialog. */
        async checkStale(project) {
          if (typeof project !== 'string') { set({ stale: null }); return; }
          const mine = ++staleSeq;
          set({ stale: { project, loading: true, notes: [], error: null } });
          try {
            const data = await call(undefined, `${MEMORY_STALE_ROUTE}?${new URLSearchParams({ project })}`);
            if (mine === staleSeq) set({ stale: { project, loading: false, notes: Array.isArray(data.notes) ? data.notes : [], checked: data.checked ?? 0, git: data.git === true, npm: data.npm === true, error: null } });
          } catch (error) { if (mine === staleSeq) set({ stale: { project, loading: false, notes: [], error: String(error?.message ?? error) } }); }
        },
        clearStale() { staleSeq++; set({ stale: null }); },
        /** All the picked notes go to the target project, or none (the Host refuses all of them when one cannot be saved). */
        async copyTo(workspaceId) {
          const c = state.copy;
          if (store.busy() || c === null || c.picked.length === 0 || typeof workspaceId !== 'string') return false;
          seq++;
          set({ busy: 'copy', error: null, result: null });
          try {
            const notes = c.picked.map((key) => { const at = key.indexOf('\u0000'); return { topic: at === 0 ? null : key.slice(0, at), text: key.slice(at + 1) }; });
            const data = await post({ copy: { from: c.from, notes, to: workspaceId } }, MEMORY_COPY_ROUTE);
            const target = c.targets?.find((x) => x.workspaceId === workspaceId);
            set({ busy: null, loading: false, data: view(data), copy: null, result: { copied: data.copied ?? 0, skipped: data.skipped ?? 0, to: target?.title ?? '' } });
            return true;
          } catch (error) { set({ busy: null, error: String(error?.message ?? error) }); if (error?.status === 409 || error?.status === 404) store.load(); return false; }
        },
        /** Memory history: the versions of one memory (`scope`: a project id or 'global'), newest first. */
        async openHistory(scope) {
          if (store.busy()) return false;
          const mine = ++historySeq;
          set({ history: { scope, versions: [], loading: true, open: null, opening: null }, preview: null, result: null, error: null });
          try {
            const data = await call(undefined, `${MEMORY_HISTORY_ROUTE}?${new URLSearchParams({ scope })}`);
            if (mine === historySeq) patchHistory({ versions: Array.isArray(data.versions) ? data.versions : [], loading: false });
          } catch (error) { if (mine === historySeq) { patchHistory({ loading: false }); set({ error: String(error?.message ?? error) }); } }
          return true;
        },
        closeHistory() { if (!store.busy()) { historySeq++; set({ history: null, error: null }); } },
        /** What a restore of one version changes: a diff per file. */
        async openVersion(id) {
          const h = state.history;
          if (h === null || store.busy()) return false;
          const mine = ++historySeq;
          patchHistory({ opening: id, open: null }); set({ error: null, result: null });
          try {
            const data = await call(undefined, `${MEMORY_HISTORY_ROUTE}?${new URLSearchParams({ scope: h.scope, id })}`);
            if (mine === historySeq) patchHistory({ opening: null, open: { id, time: data.time, actor: data.actor, patch: String(data.patch ?? ''), truncated: data.truncated === true, version: data.version } });
          } catch (error) { if (mine === historySeq) { patchHistory({ opening: null }); set({ error: String(error?.message ?? error) }); } }
          return true;
        },
        /** Restore the open version: all or none, only while the memory is as it was when the version opened (else 409). */
        async restore() {
          const h = state.history;
          if (store.busy() || h?.open?.version === undefined) return false;
          seq++; historySeq++;
          set({ busy: 'restore', error: null, result: null });
          try {
            const data = await post({ restore: { scope: h.scope, id: h.open.id, version: h.open.version } }, MEMORY_HISTORY_ROUTE);
            set({ busy: null, loading: false, data: view(data), result: { restored: h.open.time },
              history: state.history === null ? null : { ...state.history, versions: Array.isArray(data.versions) ? data.versions : state.history.versions, open: null } });
            return true;
          } catch (error) {
            set({ busy: null, error: String(error?.message ?? error) });
            if (error?.status === 409 || error?.status === 404) { patchHistory({ open: null }); store.load(); }
            return false;
          }
        },
        /** `project`: a project id, 'global', or null for every project. A second call while one runs does nothing. */
        async preview(project, text) {
          const words = String(text ?? '').trim();
          if (store.busy() || words === '' || words.length > MEMORY_EDIT_INPUT) return false;
          seq++; // an older load must not replace the answer
          set({ busy: 'preview', error: null, preview: null, result: null });
          try {
            const data = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ preview: { project, text: words } }) });
            set({ busy: null, loading: false, data: view(data), preview: { id: data.id ?? null, project, text: words, changes: Array.isArray(data.changes) ? data.changes : [], note: String(data.note ?? ''), skipped: data.skipped ?? 0, hidden: data.hidden ?? 0 } });
            return true;
          } catch (error) { set({ busy: null, error: String(error?.message ?? error) }); return false; }
        },
        async apply() {
          const id = state.preview?.id;
          if (store.busy() || typeof id !== 'string') return false;
          seq++;
          set({ busy: 'apply', error: null });
          try {
            const data = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apply: id }) });
            set({ busy: null, loading: false, data: view(data), preview: null, result: { applied: data.applied ?? 0 } });
            return true;
          } catch (error) {
            // Nothing was saved. A refused or changed memory (409) or a gone preview (410) cannot apply: the list is read
            // again and the preview goes. Another error (500) keeps the preview, so Apply can run again.
            const stale = error?.status === 409 || error?.status === 410;
            set({ busy: null, error: String(error?.message ?? error), ...(stale ? { preview: null } : {}) });
            if (stale) store.load();
            return false;
          }
        },
        discard() { if (!store.busy()) set({ preview: null, result: null, error: null, exported: null }); },
      };
      return store;
    }
    const MEMORY_EDITOR_CSS = `[role=dialog].cp-mem-dialog{width:min(1040px,calc(100vw - 48px));max-width:none;padding:0;gap:0}
.cp-mem{display:flex;flex-direction:column;width:100%;height:min(720px,calc(100vh - 48px));color:var(--dsw-alias-label-primary)}
.cp-mem-head{display:flex;align-items:center;gap:12px;padding:16px 14px 12px 20px;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.cp-mem-head h2{flex:1;margin:0;font-size:16px;line-height:24px;font-weight:500}
.cp-mem-x{display:inline-grid;place-items:center;width:28px;height:28px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:16px}
.cp-mem-x:hover,.cp-mem-nav button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.cp-mem-main{display:flex;flex:1;min-height:0}
.cp-mem-nav{flex:none;width:240px;overflow-y:auto;padding:8px;border-right:.5px solid var(--dsw-alias-border-l2)}
.cp-mem-nav button{display:flex;align-items:center;gap:8px;width:100%;min-height:32px;padding:4px 8px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer}
.cp-mem-nav button[aria-current=true]{background:var(--dsw-alias-interactive-bg-selected,var(--dsw-alias-interactive-bg-hover));font-weight:500}
.cp-mem-nav .cp-mem-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cp-mem-count{flex:none;min-width:20px;padding:0 6px;border-radius:999px;background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.12));color:var(--dsw-alias-label-secondary);font-size:11px;line-height:18px;text-align:center}
.cp-mem-sep{margin:8px 8px 4px;color:var(--dsw-alias-label-tertiary,var(--dsw-alias-label-secondary));font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.cp-mem-body{display:flex;flex-direction:column;flex:1;min-width:0}
.cp-mem-tools{display:flex;gap:8px;align-items:center;padding:10px 20px}
.cp-mem-tools input{flex:1;min-width:0;height:30px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font:inherit;font-size:13px}
.cp-mem-list{flex:1;min-height:0;overflow-y:auto;padding:0 20px 12px}
.cp-mem-group{margin-top:12px}
.cp-mem-group h3{display:flex;align-items:baseline;gap:8px;margin:0 0 6px;font-size:13px;font-weight:500}
.cp-mem-group h3 small{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-weight:400;font-size:11px}
.cp-mem-file{margin:6px 0 2px;color:var(--dsw-alias-label-secondary);font-size:11px}
.cp-mem-list ul{margin:0;padding:0;list-style:none}
.cp-mem-list li{display:flex;gap:12px;align-items:baseline;padding:6px 10px;border-radius:var(--dsw-radius-md,8px);font-size:13px;line-height:19px}
.cp-mem-list li:nth-child(odd){background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.06))}
.cp-mem-list li span:first-child,.cp-mem-list li .cp-mem-pick+span{flex:1;min-width:0;overflow-wrap:anywhere}
.cp-mem-date{flex:none;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums}
.cp-mem-empty{padding:32px 0;color:var(--dsw-alias-label-secondary);font-size:13px;text-align:center}
.cp-mem-ask{flex:none;display:flex;flex-direction:column;gap:8px;padding:12px 20px 16px;border-top:.5px solid var(--dsw-alias-border-l2)}
.cp-mem-ask textarea{box-sizing:border-box;width:100%;min-height:64px;max-height:160px;padding:8px 10px;resize:vertical;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font:inherit;font-size:13px;line-height:19px}
.cp-mem-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cp-mem-row .cp-mem-hint{flex:1;min-width:160px;color:var(--dsw-alias-label-secondary);font-size:12px}
.cp-mem-btn{height:30px;padding:0 14px;border:0;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.12));color:inherit;font:inherit;font-size:13px;cursor:pointer}
.cp-mem-btn.cp-mem-primary{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-layer-2,#fff)}
.cp-mem-btn:disabled{opacity:.5;cursor:default}
.cp-mem-preview{max-height:220px;overflow-y:auto;padding:8px 10px;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.08))}
.cp-mem-preview ul{margin:6px 0 0;padding:0;list-style:none}
.cp-mem-preview li{display:flex;gap:8px;align-items:baseline;padding:4px 0;font-size:13px;line-height:19px}
.cp-mem-op{flex:none;min-width:58px;padding:0 6px;border-radius:999px;font-size:11px;line-height:18px;text-align:center;color:#fff}
.cp-mem-op-add{background:var(--dsw-alias-state-success-primary,#1a7f37)}.cp-mem-op-edit{background:var(--dsw-alias-state-business-primary,#3b6cf6)}.cp-mem-op-remove{background:var(--dsw-alias-state-error-primary,#d92d20)}
.cp-mem-before{color:var(--dsw-alias-label-secondary);text-decoration:line-through}
.cp-mem-where{color:var(--dsw-alias-label-secondary);font-size:11px}
.cp-mem-note{font-size:12px;color:var(--dsw-alias-label-secondary)}
.cp-mem-warn{font-size:12px;color:var(--dsw-alias-state-warn-label,#b25000)}
.cp-mem-tools .cp-mem-btn{flex:none;height:30px;padding:0 10px}
.cp-mem-diff{margin:6px 0 0;max-height:200px;overflow:auto;padding:4px 0;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-2,transparent);font-family:var(--ds-font-family-code);font-size:12px;line-height:18px}
.cp-mem-diff div{padding:0 10px;white-space:pre}
.cp-mem-stale{display:block;margin-top:2px;color:var(--dsw-alias-state-warn-label,#b25000);font-size:11px;line-height:16px}
.cp-mem-pick{flex:none;margin:0;align-self:center}
.cp-mem-targets{max-height:160px;overflow-y:auto;margin:6px 0 0;padding:0;list-style:none}
.cp-mem-targets button{display:flex;gap:8px;width:100%;padding:5px 8px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer}
.cp-mem-targets button:hover,.cp-mem-targets button:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
.cp-mem-targets small{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:55%}
.cp-mem-src{flex:none;padding:0 6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;text-decoration:underline dotted;cursor:pointer}
.cp-mem-src:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.cp-mem-versions{margin:0;padding:0;list-style:none;max-height:120px;overflow-y:auto}
[data-composer-plus-memory-history]{max-height:360px}
.cp-mem-versions li button{display:flex;gap:12px;width:100%;padding:6px 10px;border:0;border-radius:var(--dsw-radius-md,8px);background:transparent;color:inherit;font:inherit;font-size:13px;text-align:left;cursor:pointer}
.cp-mem-versions li button:hover,.cp-mem-versions li button[aria-current=true]{background:var(--dsw-alias-interactive-bg-hover)}`;
    /** A unified diff (Export, History): the patch from its first hunk, colored like the Changes panel. */
    function MemoryDiff({ patch, truncated, t }) {
      const rows = String(patch ?? '').split('\n').filter((l, i, all) => !(i === all.length - 1 && l === '') && !l.startsWith('--- ') && !l.startsWith('+++ '));
      return React.createElement('div', { className: 'cp-mem-diff', 'data-composer-plus-memory-diff': '' },
        rows.length === 0 ? React.createElement('div', null, t('memoryEditor.noDiff')) : rows.map((line, i) => React.createElement('div', { key: i, style: LINE_COLORS[line[0]] ?? {} }, line === '' ? ' ' : line)),
        truncated ? React.createElement('div', { style: { opacity: 0.7 } }, t('changes.truncated')) : null);
    }
    /** Memory history: the versions of the selected memory (date, who saved after it, notes), one version's diff and Restore. */
    function MemoryHistory({ store, state, locale, t }) {
      const h = state.history;
      const busy = state.busy !== null;
      const when = (ms) => { try { return new Date(ms).toLocaleString(locale || undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch { return new Date(ms).toISOString(); } };
      const actor = (a) => t(`memoryHistory.actor.${['agent', 'review', 'editor', 'restore', 'copy', 'suggest'].includes(a) ? a : 'other'}`);
      return React.createElement('div', { className: 'cp-mem-preview', role: 'region', 'aria-label': t('memoryHistory.title'), 'data-composer-plus-memory-history': h.scope },
        React.createElement('div', { className: 'cp-mem-row' },
          React.createElement('span', { className: 'cp-mem-note', style: { flex: 1 } }, h.loading ? t('memoryEditor.loading') : h.versions.length === 0 ? t('memoryHistory.none') : t('memoryHistory.hint')),
          React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'data-composer-plus-memory-history-close': '', onClick: () => store.closeHistory() }, t('memoryEditor.close'))),
        h.versions.length === 0 ? null : React.createElement('ul', { className: 'cp-mem-versions' }, h.versions.map((v) => React.createElement('li', { key: v.id },
          React.createElement('button', { type: 'button', disabled: busy, 'aria-current': h.open?.id === v.id, 'aria-busy': h.opening === v.id, 'data-composer-plus-memory-version': v.id, onClick: () => store.openVersion(v.id) },
            React.createElement('span', { className: 'cp-mem-date', style: { minWidth: 140 } }, when(v.time)),
            React.createElement('span', { style: { flex: 1 } }, t('memoryHistory.before', { actor: actor(v.actor) })),
            React.createElement('span', { className: 'cp-mem-date' }, t('memoryEditor.total', { count: v.notes })))))),
        // Restore sits above the diff, so it shows without scrolling the panel.
        h.open === null ? null : React.createElement(React.Fragment, null,
          React.createElement('div', { className: 'cp-mem-row', style: { marginTop: 6 } },
            React.createElement('span', { className: 'cp-mem-note', style: { flex: 1, minWidth: 160 } }, t('memoryHistory.diff', { time: when(h.open.time) })),
            React.createElement('button', { type: 'button', className: 'cp-mem-btn cp-mem-primary', disabled: busy || h.open.patch === '', 'aria-busy': state.busy === 'restore', 'data-composer-plus-memory-restore': '', onClick: () => store.restore() }, t('memoryHistory.restore'))),
          React.createElement(MemoryDiff, { patch: h.open.patch, truncated: h.open.truncated, t })));
    }
    /** Copy notes: how many are picked, a search box (case and accents ignored, as Project search in a new chat) and dsh's
     * projects A–Z; a click (or Enter on the first match) copies all the picked notes there, or none. */
    function MemoryCopy({ store, state, t }) {
      const [query, setQuery] = React.useState('');
      const c = state.copy;
      const busy = state.busy !== null;
      const targets = (c.targets ?? []).filter((p) => p.memory !== c.from && matchesQuery(query, p.title, p.path));
      const go = (id) => { if (c.picked.length > 0) store.copyTo(id); };
      return React.createElement('div', { className: 'cp-mem-preview', role: 'region', 'aria-label': t('memoryCopy.title'), 'data-composer-plus-memory-copy-panel': '' },
        React.createElement('div', { className: 'cp-mem-row' },
          React.createElement('span', { className: 'cp-mem-note', style: { flex: 1, minWidth: 160 } }, c.picked.length === 0 ? t('memoryCopy.hint') : t('memoryCopy.picked', { count: c.picked.length })),
          React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'data-composer-plus-memory-copy-cancel': '', onClick: () => store.cancelCopy() }, t('memoryEditor.discard'))),
        React.createElement('input', { type: 'search', className: 'cp-mem-copy-search', value: query, placeholder: t('projectPicker.search'), 'aria-label': t('projectPicker.search'), disabled: busy,
          style: { boxSizing: 'border-box', width: '100%', height: 28, marginTop: 6, padding: '0 8px', border: '.5px solid var(--dsw-alias-border-l2)', borderRadius: 'var(--dsw-radius-md,8px)', background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 13 },
          'data-composer-plus-memory-copy-search': '', onChange: (event) => setQuery(event.target.value),
          onKeyDown: (event) => { if (event.key === 'Enter' && !event.nativeEvent?.isComposing) { event.preventDefault(); if (targets[0] !== undefined && query.trim() !== '') go(targets[0].workspaceId); } } }),
        c.loading ? React.createElement('div', { className: 'cp-mem-note', style: { marginTop: 6 } }, t('memoryEditor.loading'))
          : targets.length === 0 ? React.createElement('div', { className: 'cp-mem-note', role: 'status', style: { marginTop: 6 } }, t('projectPicker.empty'))
            : React.createElement('ul', { className: 'cp-mem-targets' }, targets.map((p) => React.createElement('li', { key: p.workspaceId },
              React.createElement('button', { type: 'button', disabled: busy || c.picked.length === 0, title: p.path, 'aria-busy': state.busy === 'copy', 'data-composer-plus-memory-copy-to': p.workspaceId, onClick: () => go(p.workspaceId) },
                React.createElement('span', null, p.title), React.createElement('small', null, p.path))))));
    }
    /** The Settings button and the dialog (dsh's Modal, headless: our own header and layout). */
    function MemoryEditor({ store, t, locale, useComposerPlusToggles, openSource }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      // The memory features: each has its own switch (the Host keeps History's).
      const on = useComposerPlusToggles?.((s) => s) ?? {};
      const historyOn = isOn(on, 'memoryHistory');
      const exportOn = isOn(on, 'memoryExport');
      const sourceOn = isOn(on, 'memorySource') && openSource !== undefined;
      const copyOn = isOn(on, 'memoryCopy');
      const staleOn = isOn(on, 'memoryStale');
      const [selected, setSelected] = React.useState('all'); // 'all' | 'global' | a project id
      const [filter, setFilter] = React.useState('');
      const [text, setText] = React.useState('');
      // Settings closes (or the row goes): the dialog goes with it, and a later Settings opens without it.
      React.useEffect(() => () => store.close(), []);
      const data = state.data ?? { projects: [], global: { count: 0, files: [] } };
      const known = selected === 'all' || selected === 'global' || data.projects.some((p) => p.id === selected);
      const pick = known ? selected : 'all';
      const project = data.projects.find((p) => p.id === pick);
      // Stale notes: checked for the selected project with a folder while the dialog is open, again after its notes change
      // (any save or restore changes the list). The hook runs on every render, also while the dialog is closed.
      const staleKey = state.open && staleOn && project?.path ? `${pick}:${JSON.stringify(project.files)}` : '';
      React.useEffect(() => { if (staleKey === '') store.clearStale(); else store.checkStale(pick); }, [staleKey]);
      const button = React.createElement('button', { type: 'button', style: { ...smallButton, marginTop: 8 }, 'data-composer-plus-memory-open': '', 'aria-haspopup': 'dialog', onClick: () => store.open() }, t('memoryEditor.open'));
      if (!state.open || primitives.Modal === undefined) return button;
      const total = data.projects.reduce((n, p) => n + p.count, 0) + data.global.count;
      const copying = copyOn && state.copy !== null && state.copy.from === pick;
      const stale = staleOn && state.stale?.project === pick ? state.stale : null;
      const staleOf = (topic, text) => stale?.notes.find((n) => n.text === text && (n.topic ?? null) === (topic ?? null));
      const missingText = (m) => m.missing.map((x) => t(`memoryStale.${x.kind}`, { name: x.name })).join(' · ');
      const groups = pick === 'all' ? [...data.projects, { id: 'global', name: t('memoryEditor.global'), ...data.global }]
        : pick === 'global' ? [{ id: 'global', name: t('memoryEditor.global'), ...data.global }] : project === undefined ? [] : [project];
      const words = fold(filter).split(/\s+/).filter(Boolean);
      const shown = (e) => words.every((w) => fold(e.text).includes(w));
      const busy = state.busy !== null;
      const ask = () => { if (!busy && text.trim() !== '') store.preview(pick === 'all' ? null : pick, text); };
      const nameOf = (c) => (c.scope === 'global' ? t('memoryEditor.global') : c.name);
      const navButton = (id, label, count, title) => React.createElement('button', { key: id, type: 'button', 'aria-current': pick === id, title, 'data-composer-plus-memory-project': id,
        onClick: () => { if (pick !== id && !busy) { setSelected(id); store.discard(); store.closeHistory(); } } },
        React.createElement('span', { className: 'cp-mem-name' }, label), React.createElement('span', { className: 'cp-mem-count' }, String(count)));
      const list = groups.map((g) => {
        const files = g.files.map((f) => ({ ...f, entries: f.entries.filter(shown) })).filter((f) => f.entries.length > 0);
        if (files.length === 0 && (words.length > 0 || pick === 'all')) return null;
        return React.createElement('section', { key: g.id, className: 'cp-mem-group', 'data-composer-plus-memory-group': g.id },
          pick === 'all' || g.path ? React.createElement('h3', null, g.name, g.path ? React.createElement('small', { title: g.path }, g.path) : null) : null,
          files.length === 0 ? React.createElement('div', { className: 'cp-mem-empty' }, t('memoryEditor.none')) : null,
          ...files.map((f) => React.createElement(React.Fragment, { key: f.topic ?? '' },
            React.createElement('div', { className: 'cp-mem-file' }, f.topic === null ? f.file ?? 'MEMORY.md' : t('memoryEditor.topic', { topic: f.topic })),
            React.createElement('ul', null, f.entries.map((e, i) => React.createElement('li', { key: i },
              copying ? React.createElement('input', { type: 'checkbox', className: 'cp-mem-pick', disabled: busy, checked: state.copy.picked.includes(`${f.topic ?? ''}\u0000${e.text}`),
                'aria-label': t('memoryCopy.pick', { note: e.text }), 'data-composer-plus-memory-pick': '', onChange: () => store.pickNote(`${f.topic ?? ''}\u0000${e.text}`) }) : null,
              React.createElement('span', null, e.text,
                staleOf(f.topic, e.text) ? React.createElement('span', { className: 'cp-mem-stale', role: 'note', title: missingText(staleOf(f.topic, e.text)), 'data-composer-plus-memory-stale': '' },
                  `⚠ ${missingText(staleOf(f.topic, e.text))}`) : null),
              sourceOn && typeof e.source?.sessionId === 'string' ? React.createElement('button', { type: 'button', className: 'cp-mem-src', 'data-composer-plus-memory-source': e.source.sessionId,
                title: t(e.source.seq === undefined ? 'memorySource.openChat' : 'memorySource.open'), 'aria-label': t(e.source.seq === undefined ? 'memorySource.openChat' : 'memorySource.open'),
                onClick: () => openSource({ sessionId: e.source.sessionId, seq: e.source.seq ?? 0 }) }, t('memorySource.label')) : null,
              e.added ? React.createElement('span', { className: 'cp-mem-date' }, e.added) : null))))));
      }).filter(Boolean);
      const preview = state.preview;
      const opLabel = { add: t('memoryEditor.add'), edit: t('memoryEditor.edit'), remove: t('memoryEditor.remove') };
      const change = (c, i) => React.createElement('li', { key: i, 'data-composer-plus-memory-change': c.op },
        React.createElement('span', { className: `cp-mem-op cp-mem-op-${c.op}` }, opLabel[c.op]),
        React.createElement('span', { style: { flex: 1, minWidth: 0, overflowWrap: 'anywhere' } },
          c.op === 'add' ? c.text : c.op === 'remove' ? React.createElement('span', { className: 'cp-mem-before' }, c.before)
            : React.createElement(React.Fragment, null, React.createElement('span', { className: 'cp-mem-before' }, c.before), ' → ', c.text),
          ' ', React.createElement('span', { className: 'cp-mem-where' }, `· ${nameOf(c)}${c.topic ? ` · ${c.topic}` : ''}`)));
      const status = state.busy === 'preview' ? t('memoryEditor.thinking') : state.busy === 'apply' ? t('memoryEditor.applying')
        : state.busy === 'restore' ? t('memoryHistory.restoring') : state.busy === 'export' ? t('memoryExport.working')
          : state.result?.exported ? t('memoryExport.done') : state.busy === 'copy' ? t('memoryCopy.working')
            : state.result?.copied !== undefined ? t('memoryCopy.done', { count: state.result.copied, skipped: state.result.skipped, project: state.result.to })
          : state.result?.restored !== undefined ? t('memoryHistory.restored')
            : state.result ? t('memoryEditor.applied', { count: state.result.applied }) : null;
      return React.createElement(React.Fragment, null, button, React.createElement(primitives.Modal, { open: true, headless: true, className: 'cp-mem-dialog', title: t('memoryEditor.title'), onClose: () => store.close(), closeLabel: t('memoryEditor.close') },
        React.createElement('style', null, MEMORY_EDITOR_CSS),
        React.createElement('div', { className: 'cp-mem', 'data-composer-plus-memory-editor': '' },
          React.createElement('div', { className: 'cp-mem-head' },
            React.createElement('h2', null, t('memoryEditor.title')),
            React.createElement('span', { className: 'cp-mem-note' }, t('memoryEditor.total', { count: total })),
            React.createElement('button', { type: 'button', className: 'cp-mem-x', 'aria-label': t('memoryEditor.close'), onClick: () => store.close() }, '✕')),
          React.createElement('div', { className: 'cp-mem-main' },
            React.createElement('nav', { className: 'cp-mem-nav', 'aria-label': t('memoryEditor.projects') },
              navButton('all', t('memoryEditor.all'), total),
              navButton('global', t('memoryEditor.global'), data.global.count),
              data.projects.length > 0 ? React.createElement('div', { className: 'cp-mem-sep' }, t('memoryEditor.projects')) : null,
              ...data.projects.map((p) => navButton(p.id, p.name, p.count, p.path ?? undefined))),
            React.createElement('div', { className: 'cp-mem-body' },
              React.createElement('div', { className: 'cp-mem-tools' },
                React.createElement('input', { type: 'search', value: filter, placeholder: t('memoryEditor.filter'), 'aria-label': t('memoryEditor.filter'), onChange: (event) => setFilter(event.target.value) }),
                copyOn && pick !== 'all' && !copying ? React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'data-composer-plus-memory-copy': pick,
                  onClick: () => store.startCopy(pick) }, t('memoryCopy.open')) : null,
                exportOn && project?.path ? React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'aria-busy': state.busy === 'export' && state.exported === null, 'data-composer-plus-memory-export': pick,
                  title: t('memoryExport.hint'), onClick: () => store.exportPreview(pick) }, t('memoryExport.open')) : null,
                historyOn && pick !== 'all' ? React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'aria-pressed': state.history?.scope === pick, 'data-composer-plus-memory-history-open': pick,
                  onClick: () => (state.history?.scope === pick ? store.closeHistory() : store.openHistory(pick)) }, t('memoryHistory.open')) : null),
              stale !== null && !stale.loading && (stale.notes.length > 0 || stale.error) ? React.createElement('div', { className: 'cp-mem-warn', role: 'status', style: { padding: '0 20px 6px' }, 'data-composer-plus-memory-stale-summary': '' },
                stale.error ? t('memoryStale.failed', { error: stale.error }) : t('memoryStale.summary', { count: stale.notes.length })) : null,
              React.createElement('div', { className: 'cp-mem-list', 'data-composer-plus-memory-list': '' },
                state.loading && state.data === null ? React.createElement('div', { className: 'cp-mem-empty' }, t('memoryEditor.loading'))
                  : list.length === 0 ? React.createElement('div', { className: 'cp-mem-empty' }, words.length > 0 ? t('memoryEditor.noMatch') : t('memoryEditor.none'))
                    : list),
              React.createElement('div', { className: 'cp-mem-ask' },
                copying ? React.createElement(MemoryCopy, { store, state, t }) : null,
                historyOn && state.history !== null && state.history.scope === pick ? React.createElement(MemoryHistory, { store, state, locale, t }) : null,
                exportOn && state.exported !== null && state.exported.project === pick ? React.createElement('div', { className: 'cp-mem-preview', role: 'region', 'aria-label': t('memoryExport.title'), 'data-composer-plus-memory-export-preview': '' },
                  React.createElement('div', { className: 'cp-mem-row' },
                    React.createElement('span', { className: 'cp-mem-note', style: { flex: 1, minWidth: 160 } }, state.exported.id === null ? t('memoryExport.same') : t(state.exported.created ? 'memoryExport.create' : 'memoryExport.review')),
                    React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'data-composer-plus-memory-export-discard': '', onClick: () => store.exportDiscard() }, t('memoryEditor.discard')),
                    state.exported.id === null ? null : React.createElement('button', { type: 'button', className: 'cp-mem-btn cp-mem-primary', disabled: busy, 'aria-busy': state.busy === 'export', 'data-composer-plus-memory-export-apply': '', onClick: () => store.exportApply() }, t('memoryExport.apply'))),
                  state.exported.id === null ? null : React.createElement(MemoryDiff, { patch: state.exported.patch, truncated: state.exported.truncated, t })) : null,
                preview === null ? null : React.createElement('div', { className: 'cp-mem-preview', role: 'region', 'aria-label': t('memoryEditor.preview'), 'data-composer-plus-memory-preview': '' },
                  React.createElement('div', { className: 'cp-mem-note' }, preview.note || (preview.changes.length === 0 ? t('memoryEditor.noChanges') : t('memoryEditor.review', { count: preview.changes.length }))),
                  preview.changes.length > 0 ? React.createElement('ul', null, preview.changes.map(change)) : null,
                  preview.skipped > 0 ? React.createElement('div', { className: 'cp-mem-warn' }, t('memoryEditor.skipped', { count: preview.skipped })) : null,
                  preview.hidden > 0 ? React.createElement('div', { className: 'cp-mem-warn' }, t('memoryEditor.hidden', { count: preview.hidden })) : null),
                React.createElement('textarea', { value: text, maxLength: MEMORY_EDIT_INPUT, disabled: busy, 'data-composer-plus-memory-ask': '',
                  placeholder: pick === 'all' ? t('memoryEditor.askAll') : t('memoryEditor.ask', { project: pick === 'global' ? t('memoryEditor.global') : project?.name ?? '' }),
                  'aria-label': t('memoryEditor.askLabel'), onChange: (event) => setText(event.target.value),
                  onKeyDown: (event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); ask(); } } }),
                React.createElement('div', { className: 'cp-mem-row' },
                  React.createElement('span', { className: 'cp-mem-hint', role: 'status', 'aria-live': 'polite' }, status ?? t('memoryEditor.hint')),
                  preview?.id ? React.createElement('button', { type: 'button', className: 'cp-mem-btn', disabled: busy, 'data-composer-plus-memory-discard': '', onClick: () => store.discard() }, t('memoryEditor.discard')) : null,
                  preview?.id ? React.createElement('button', { type: 'button', className: 'cp-mem-btn cp-mem-primary', disabled: busy, 'aria-busy': state.busy === 'apply', 'data-composer-plus-memory-apply': '',
                    onClick: async () => { if (await store.apply()) setText(''); } }, t('memoryEditor.apply'))
                    : React.createElement('button', { type: 'button', className: 'cp-mem-btn cp-mem-primary', disabled: busy || text.trim() === '', 'aria-busy': state.busy === 'preview', 'data-composer-plus-memory-preview-button': '', onClick: ask }, t('memoryEditor.previewButton'))),
                state.error === null ? null : React.createElement('div', { role: 'alert', className: 'cp-mem-warn' }, t('memoryEditor.failed', { error: state.error }))))))));
    }
    /** Do not use the memory in this chat: the Host keeps each chat's choice (`memory-chat.json` switch, `memory-chats.json`
     * list). Per chat: `{off, busy, error}`. One change of a chat at a time: the header button and the New chat chip both go
     * through `set`, which refuses a second one while one runs; an older read never replaces a newer answer. */
    const MEMORY_CHAT_ROUTE = '/api/composer-plus.memory-chat';
    /** Also the Advisor model's per-chat switch: `activeKey` names the Host's field that says the feature works now. */
    function createMemoryChats(request = (init, query = '') => fetch(`${MEMORY_CHAT_ROUTE}${query}`, init), activeKey = 'memory') {
      const chats = new Map();
      const seqs = new Map();
      const listeners = new Set();
      const EMPTY = Object.freeze({ off: false, chatOff: false, projectOff: false, busy: false, error: null, known: false, active: false });
      const of = (id) => chats.get(id) ?? EMPTY;
      const patch = (id, next) => { chats.set(id, { ...of(id), ...next }); for (const fn of [...listeners]) fn(); };
      const ask = async (init, query) => {
        const response = await request(init, query);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
        return data;
      };
      const reads = new Map(); // chat id → the read of this run (the header button and Suggest for memory read together)
      const store = {
        of,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        busy: (id) => of(id).busy,
        read(id) {
          if (typeof id !== 'string' || id === '' || of(id).busy) return Promise.resolve();
          return freshRead(reads, id, async () => {
            const mine = (seqs.get(id) ?? 0) + 1; seqs.set(id, mine);
            try {
              const data = await ask(undefined, `?${new URLSearchParams({ sessionId: id })}`);
              if (seqs.get(id) === mine && !of(id).busy) patch(id, { off: data.off === true, chatOff: data.chatOff === true, projectOff: data.projectOff === true, known: data.on === true, active: data[activeKey] === true, error: null });
            } catch { if (seqs.get(id) === mine) patch(id, { known: false }); }
          });
        },
        /** Switch the memory off (true) or on (false) for this chat. False when one change of this chat still runs. */
        async set(id, off) {
          if (typeof id !== 'string' || id === '' || of(id).busy) return false;
          seqs.set(id, (seqs.get(id) ?? 0) + 1);
          patch(id, { busy: true, error: null });
          try {
            const data = await ask({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: id, off }) });
            // An older Host answers only `off`; keep the project state that this chat already knew.
            patch(id, { busy: false, off: data.off === true, chatOff: typeof data.chatOff === 'boolean' ? data.chatOff : !of(id).projectOff && data.off === true,
              projectOff: typeof data.projectOff === 'boolean' ? data.projectOff : of(id).projectOff, known: true, active: data[activeKey] === true });
            return true;
          } catch (error) { patch(id, { busy: false, error: String(error?.message ?? error) }); return false; }
        },
        forget() { chats.clear(); seqs.clear(); for (const fn of [...listeners]) fn(); },
      };
      return store;
    }
    const MEMORY_CHAT_CSS = '.cp-memchat{display:inline-flex;align-items:center;gap:4px;min-height:28px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm,6px);background:none;'
      + 'color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;white-space:nowrap;cursor:pointer}'
      + '.cp-memchat:hover{background:var(--dsw-alias-interactive-bg-hover)}.cp-memchat:disabled{opacity:.5;cursor:default}'
      + '.cp-memchat[aria-pressed=true]{color:var(--dsw-alias-state-warn-label,#b25000)}'
      + '.cp-memchat:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:-2px}';
    /** Header fit with a memory chip: dsh's utilities (Open in, the branch pill, the grants chip, the two chips, More
     * actions) are wider than a narrow header, so they wrap to the next line (right-aligned) instead of leaving it. */
    const memoryFitCss = (marker) => headerFitCss(marker)
      + `\n[class*="_titleRow"]:has(> [class*="_headerUtilities"] [${marker}]) > [class*="_headerUtilities"] { flex-wrap: wrap; justify-content: flex-end; row-gap: 4px; }`;
    /** The New chat chip (dsh 0.2.1+): "Memory on" / "Memory off". Shown only while Project memory is on and the Host has
     * this feature. The open chat's switch is in the header's switches menu (HeaderSwitches). */
    function MemoryChatToggle({ sessionId, chats, isSubagent, t, prefix = 'memoryPerChat', attr = 'data-composer-plus-memory-chat' }) {
      const state = React.useSyncExternalStore(chats.subscribe, () => chats.of(sessionId));
      React.useEffect(() => { chats.read(sessionId); }, [sessionId]);
      if (!state.known || !state.active || isSubagent?.(sessionId)) return null;
      // A project exclusion holds the chat too: its own switch cannot change that, so it says why and stays read-only.
      const projectOff = state.projectOff === true;
      const label = projectOff ? t(`${prefix}.projectOff`) : state.off ? t(`${prefix}.off`) : t(`${prefix}.on`);
      const title = state.error ? t(`${prefix}.failed`, { error: state.error }) : projectOff ? t(`${prefix}.projectOffHint`) : state.off ? t(`${prefix}.offHint`) : t(`${prefix}.onHint`);
      return React.createElement(React.Fragment, null, React.createElement('style', null, MEMORY_CHAT_CSS),
        React.createElement('button', { type: 'button', className: 'cp-memchat', 'aria-pressed': state.off, 'aria-busy': state.busy, disabled: state.busy || projectOff, title, 'aria-label': `${t(`${prefix}.label`)}: ${label}`,
          [`${attr}-chip`]: state.off ? 'off' : 'on',
          onClick: () => chats.set(sessionId, !state.off) }, state.off ? '◌' : '●', ' ', label));
    }
    /** The chat header's switches (Furkan, 2026-12-15: sağ panel UX önerisi): Project memory, Advisor model and Report to
     * Damon in one dropdown. Each feature adds its item (`add` returns its removal) and keeps its own slot entry; the entry
     * of the first item (the lowest `order`) draws the dropdown, the others draw nothing. `skip(sessionId)`: a chat without
     * that item (Report to Damon in the Damon chat). */
    function createHeaderSwitches() {
      const items = new Map(); const listeners = new Set();
      const list = () => [...items.entries()].sort(([, a], [, b]) => a.order - b.order).map(([id, item]) => ({ id, ...item }));
      const emit = () => { for (const fn of [...listeners]) fn(); };
      return {
        add(id, item) { items.set(id, item); emit(); return () => { if (items.get(id) === item) { items.delete(id); emit(); } }; },
        list,
        /** The registry, the chat store of each item and what its `skip` reads (`watch`: the Damon chat's id). */
        subscribe(fn) {
          let offs = [];
          const watch = () => { for (const off of offs) off(); offs = [...items.values()].flatMap((i) => [i.chats.subscribe(fn), ...(i.watch === undefined ? [] : [i.watch(fn)])]); };
          const onItems = () => { watch(); fn(); };
          listeners.add(onItems); watch();
          return () => { listeners.delete(onItems); for (const off of offs) off(); };
        },
        key: (sessionId) => list().map(({ id, chats, skip }) => { const s = chats.of(sessionId); return [id, skip?.(sessionId) === true, s.known, s.active, s.off, s.projectOff, s.busy, s.error].join(','); }).join('|'),
      };
    }
    const HEADER_SWITCHES_CSS = '.cp-hsw-chip{display:inline-flex;align-items:center;gap:3px}.cp-hsw-chip+.cp-hsw-chip{margin-left:6px}.cp-hsw-chip[data-off]{color:var(--dsw-alias-label-tertiary)}'
      + '.cp-hsw-row{display:flex;align-items:flex-start;gap:8px;width:100%;min-width:220px;padding:6px 10px;border:0;border-radius:var(--dsw-radius-sm,6px);background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:18px;text-align:left;cursor:pointer}'
      + '.cp-hsw-row:hover:not([aria-disabled=true]),.cp-hsw-row:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}.cp-hsw-row:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:-2px}'
      + '.cp-hsw-row[aria-disabled=true]{cursor:default}.cp-hsw-dot{flex:none;width:12px;text-align:center}.cp-hsw-text{display:flex;flex-direction:column;min-width:0}.cp-hsw-state{font-size:12px;color:var(--dsw-alias-label-secondary)}';
    /** The header's switches button: a dot (● on, ◌ off) and a short name per item; its menu has one checkbox row per item
     * with the full name and the state, the hint as its description. A project exclusion is read-only (the reason is the
     * description). Nothing to show (each item off in Settings or not ready): no button; none in a subagent chat. */
    function HeaderSwitches({ sessionId, switches, me, isSubagent, t }) {
      React.useSyncExternalStore(switches.subscribe, () => switches.key(sessionId));
      const [open, setOpen] = React.useState(false);
      const all = switches.list();
      const first = all[0]?.id === me;
      const ids = all.map((i) => i.id).join(' ');
      React.useEffect(() => { if (first) for (const i of switches.list()) i.chats.read(sessionId); }, [sessionId, ids, first]);
      if (!first || isSubagent?.(sessionId)) return null;
      const rows = all.filter((i) => i.skip?.(sessionId) !== true).map((i) => ({ ...i, s: i.chats.of(sessionId) })).filter((i) => i.s.known && i.s.active);
      if (rows.length === 0) return null;
      const stateOf = (i) => t(`${i.prefix}.${i.s.projectOff === true ? 'projectOff' : i.s.off ? 'off' : 'on'}`);
      const summary = rows.map((i) => `${t(`${i.prefix}.label`)}: ${stateOf(i)}`).join(', ');
      const anchor = React.createElement('button', { type: 'button', className: 'cp-memchat', 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': summary, title: summary,
        'data-composer-plus-header-switches': rows.map((i) => `${i.id}:${i.s.off ? 'off' : 'on'}`).join(' '), onClick: () => setOpen((v) => !v) },
        rows.map((i) => React.createElement('span', { key: i.id, className: 'cp-hsw-chip', ...(i.s.off ? { 'data-off': '' } : {}) },
          React.createElement('span', { 'aria-hidden': true }, i.s.off ? '◌' : '●'), t(`${i.prefix}.short`))),
        React.createElement('span', { 'aria-hidden': true }, '⌄'));
      const row = (i) => {
        const locked = i.s.projectOff === true || i.s.busy;
        const hint = i.s.error ? t(`${i.prefix}.failed`, { error: i.s.error }) : t(`${i.prefix}.${i.s.projectOff === true ? 'projectOffHint' : i.s.off ? 'offHint' : 'onHint'}`);
        return React.createElement('button', { key: i.id, type: 'button', role: 'menuitemcheckbox', className: 'cp-hsw-row', 'aria-checked': !i.s.off, 'aria-disabled': locked, 'aria-busy': i.s.busy,
          title: hint, 'aria-description': hint, [i.attr]: i.s.off ? 'off' : 'on', onClick: () => { if (!locked) i.chats.set(sessionId, !i.s.off); } },
          React.createElement('span', { className: 'cp-hsw-dot', 'aria-hidden': true }, i.s.off ? '◌' : '●'),
          React.createElement('span', { className: 'cp-hsw-text' }, React.createElement('span', null, t(`${i.prefix}.label`)), React.createElement('span', { className: 'cp-hsw-state' }, i.s.error ? hint : stateOf(i))));
      };
      const style = React.createElement('style', { 'data-composer-plus-header-fit': 'switches' }, MEMORY_CHAT_CSS + HEADER_SWITCHES_CSS + memoryFitCss('data-composer-plus-header-switches'));
      // ponytail: dsh 0.2.0 and later have Menu (arrows, Home/End, Esc and an outside press close it, the focus goes back);
      // without it (a test double) the rows show after the button while it is open.
      if (primitives.Menu === undefined) return React.createElement(React.Fragment, null, style, anchor, open ? React.createElement('span', { role: 'menu' }, rows.map(row)) : null);
      return React.createElement(React.Fragment, null, style, React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), align: 'end', portal: true, dense: true, anchor }, ...rows.map(row)));
    }
    /** The Host prepares suggestions. Only Accept writes a note. */
    const MEMORY_SUGGEST_ROUTE = '/api/composer-plus.memory-suggest';
    function createMemorySuggest() {
      const shown = new Map();
      let state = { request: null, id: null, items: [], busy: null, error: null, skipped: 0 };
      let seq = 0;
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      const call = async (body) => {
        const response = typeof body === 'string'
          ? await fetch(MEMORY_SUGGEST_ROUTE + '?sessionId=' + encodeURIComponent(body), { cache: 'no-store' })
          : await fetch(MEMORY_SUGGEST_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw Object.assign(new Error(data?.error ?? `HTTP ${response.status}`), { status: response.status });
        return data;
      };
      const store = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        busy: () => state.busy !== null,
        async pending(sessionId, title) {
          if (!sessionId || store.busy() || state.request) return;
          const mine = ++seq;
          set({ busy: 'pending' });
          try {
            const data = await call(sessionId);
            if (mine !== seq || !data.id || shown.get(sessionId) === data.id || !Array.isArray(data.suggestions) || !data.suggestions.length) return;
            shown.set(sessionId, data.id);
            set({ request: { sessionId, title: title || sessionId }, id: data.id, skipped: data.skipped ?? 0,
              items: data.suggestions.map((x) => ({ ...x, state: 'new' })) });
          } catch { /* A later poll retries without interrupting the chat. */ }
          finally { if (mine === seq) set({ busy: null }); }
        },
        async accept(index) {
          const item = state.items[index];
          if (store.busy() || item?.state !== 'new' || typeof state.id !== 'string') return false;
          const mine = seq;
          set({ busy: 'accept', error: null, items: state.items.map((x, i) => (i === index ? { ...x, state: 'saving' } : x)) });
          try {
            await call({ accept: { id: state.id, index } });
            if (mine === seq) set({ busy: null, items: state.items.map((x, i) => (i === index ? { ...x, state: 'saved' } : x)) });
            return true;
          } catch (error) {
            const saved = error?.status === 409 && /already saved/.test(error.message);
            if (mine === seq) set({ busy: null, error: saved ? null : String(error?.message ?? error), items: state.items.map((x, i) => (i === index ? { ...x, state: saved ? 'saved' : 'new' } : x)) });
            return false;
          }
        },
        /** Reject: only on this screen (nothing goes to the Host). Not while a note is being saved. */
        reject(index) { if (state.items[index]?.state === 'new' && state.busy !== 'accept') set({ items: state.items.map((x, i) => (i === index ? { ...x, state: 'rejected' } : x)) }); },
        /** Closing while a call runs keeps it going on the Host; its answer is dropped. */
        close() { seq++; set({ request: null, id: null, items: [], busy: null, error: null, skipped: 0 }); },
      };
      return store;
    }
    function MemorySuggestWatch({ sessionId, useSession, suggest, isSubagent, titleOf }) {
      const running = useSession((s) => s?.running === true);
      React.useEffect(() => () => suggest.close(), [sessionId, suggest]);
      React.useEffect(() => {
        if (!sessionId || running || isSubagent(sessionId)) return;
        // The Host may still be preparing notes when the turn becomes idle.
        const delays = [1000, 2000, 4000, 8000, 15000, 30000];
        let timer, generation = 0;
        const check = async (mine, attempt) => {
          if (document.hidden || suggest.getSnapshot().request) return;
          await suggest.pending(sessionId, titleOf(sessionId));
          if (mine === generation && !suggest.getSnapshot().request && attempt < delays.length)
            timer = setTimeout(() => check(mine, attempt + 1), delays[attempt]);
        };
        const stop = () => {
          generation++;
          clearTimeout(timer);
          if (suggest.getSnapshot().busy === 'pending') suggest.close();
        };
        const start = () => { stop(); check(generation, 0); };
        start();
        document.addEventListener('visibilitychange', start);
        return () => { stop(); document.removeEventListener('visibilitychange', start); };
      }, [sessionId, running, suggest]);
      return null;
    }
    function MemorySuggestDialog({ suggest, t }) {
      const state = React.useSyncExternalStore(suggest.subscribe, suggest.getSnapshot);
      if (state.request === null || primitives.Modal === undefined) return null;
      const busy = state.busy !== null;
      const kept = state.items.filter((x) => x.state === 'saved').length;
      const row = (x, i) => React.createElement('li', { key: i, 'data-composer-plus-memory-suggestion': x.state, style: { display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '.5px solid var(--dsw-alias-border-l2)' } },
        React.createElement('div', { style: { flex: 1, minWidth: 0 } },
          React.createElement('div', { style: { fontSize: 13, lineHeight: '19px', overflowWrap: 'anywhere', textDecoration: x.state === 'rejected' ? 'line-through' : 'none', color: x.state === 'rejected' ? 'var(--dsw-alias-label-secondary)' : 'inherit' } }, x.text),
          React.createElement('div', { style: { fontSize: 11, lineHeight: '16px', color: 'var(--dsw-alias-label-secondary)', marginTop: 2 } },
            [x.global ? t('memoryEditor.global') : null, x.topic ? t('memoryEditor.topic', { topic: x.topic }) : null, x.why || null].filter(Boolean).join(' · '))),
        x.state === 'saved' ? React.createElement('span', { role: 'status', style: { fontSize: 12, color: 'var(--dsw-alias-state-success-primary,#1a7f37)', whiteSpace: 'nowrap' } }, t('memorySuggest.saved'))
          : x.state === 'rejected' ? React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' } }, t('memorySuggest.rejected'))
            : React.createElement('div', { style: { display: 'flex', gap: 6, flex: 'none' } },
              React.createElement(primitives.Button, { variant: 'outline', size: 'small', disabled: busy, 'data-composer-plus-memory-suggestion-reject': String(i), onClick: () => suggest.reject(i) }, t('memorySuggest.reject')),
              React.createElement(primitives.Button, { variant: 'primary', size: 'small', disabled: busy, 'aria-busy': x.state === 'saving', 'data-composer-plus-memory-suggestion-accept': String(i), onClick: () => { suggest.accept(i); } }, t('memorySuggest.accept'))));
      // dsh's Modal is 380 px wide: too narrow for a note next to its two buttons.
      return React.createElement(primitives.Modal, {
        open: true, onClose: suggest.close, closeLabel: t('memoryEditor.close'), className: 'cp-mem-suggest-dialog',
        title: t('memorySuggest.title'), description: t('memorySuggest.description', { title: state.request.title }),
        footer: React.createElement(primitives.Button, { variant: 'outline', 'data-composer-plus-memory-suggest-close': '', onClick: suggest.close }, t('memoryEditor.close')),
      }, React.createElement('style', null, '[role=dialog].cp-mem-suggest-dialog{width:min(760px,calc(100vw - 48px));max-width:none}'),
      React.createElement('div', { 'data-composer-plus-memory-suggest-dialog': '', style: { maxHeight: '60vh', overflowY: 'auto' } },
        state.items.length > 0 ? React.createElement('ul', { style: { margin: 0, padding: 0, listStyle: 'none' } }, state.items.map(row)) : null,
        state.skipped > 0 ? React.createElement('div', { style: { fontSize: 12, marginTop: 6, color: 'var(--dsw-alias-state-warn-label,#b25000)' } }, t('memorySuggest.skipped', { count: state.skipped })) : null,
        kept > 0 ? React.createElement('div', { role: 'status', style: { fontSize: 12, marginTop: 6, color: 'var(--dsw-alias-label-secondary)' } }, t('memorySuggest.kept', { count: kept })) : null,
        state.error === null ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, marginTop: 6, color: 'var(--dsw-alias-state-error-label,#d92d20)' } }, t('memoryEditor.failed', { error: state.error }))));
    }
    /** Settings → a Host switch row: why it does not work, or that dsh must restart first. */
    /** Project memory → Memory folder: where the notes live (for example an Obsidian vault). The Host keeps it
     * (`POST {folder}` on the switch route); it takes effect at the next dsh start, which copies the notes there once. */
    function MemoryFolder({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [draft, setDraft] = React.useState(null);
      if (typeof state.folder !== 'string') return null;
      const value = draft ?? state.folder;
      const busy = state.busy === true;
      // A refused path keeps the text, so the user can correct it (the reason shows under the switch).
      const save = () => { if (busy || value.trim() === state.folder) return; store.post({ folder: value.trim() }, { busy: true }).then((s) => { if (s?.error === undefined) setDraft(null); }); };
      const note = state.folderProblem !== undefined ? t('memoryFolder.problem', { error: state.folderProblem })
        : state.folder !== state.folderActive ? t('memoryFolder.restart') : null;
      return React.createElement('div', { 'data-composer-plus-memory-folder': '', style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('memoryFolder.label')),
        React.createElement('input', { value, disabled: busy, placeholder: t('memoryFolder.placeholder'), 'aria-label': t('memoryFolder.label'), maxLength: 4096, spellCheck: false,
          style: { font: 'inherit', fontSize: 12, width: 260, color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-l1,transparent)', border: '.5px solid var(--dsw-alias-border-l2)', borderRadius: 6, padding: '2px 6px' },
          onChange: (event) => setDraft(event.target.value),
          onKeyDown: (event) => { if (event.key === 'Enter' && !event.nativeEvent?.isComposing) { event.preventDefault(); save(); } } }),
        React.createElement('button', { type: 'button', disabled: busy || value.trim() === state.folder, style: { ...smallButton }, onClick: save }, t('memoryFolder.save')),
        note === null ? null : React.createElement('div', { role: 'status', style: { ...warnStyle, flexBasis: '100%' } }, note));
    }
    function MobileStatus({ mobile, t, prefix = 'mobile', down = `${prefix}.down` }) {
      const state = React.useSyncExternalStore(mobile.subscribe, mobile.getSnapshot);
      React.useEffect(() => { mobile.refresh(); }, []);
      // Content search: dsh reads the switch at start, so a saved choice that differs from the running index waits for a restart.
      const text = state.restart ? t(`${prefix}.restart`) : state.error !== undefined ? t(down, { error: state.error })
        : typeof state.active === 'boolean' && state.on !== state.active ? t(`${prefix}.pending`) : null;
      return text === null ? null : React.createElement('div', { role: 'alert', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 4, fontSize: 12, lineHeight: '18px' } }, text);
    }
    /** Assistant news from chats → Tell me about: only automations (turns that a schedule started) or all chats. The Host
     * keeps it (`POST {scope}` on the switch route); one change at a time, a failed one keeps the saved choice. */
    function AssistantNotifyScope({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [open, setOpen] = React.useState(false);
      if (state.scope !== 'automations' && state.scope !== 'all') return null; // an older Host half: no choice
      const items = ['automations', 'all'].map((id) => ({ id, label: t(`assistantNotify.scope.${id}`) }));
      return React.createElement('div', { 'data-composer-plus-notify-scope': '', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('assistantNotify.scope')),
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: state.scope, portal: true, dense: true,
          onSelect: (id) => { setOpen(false); if (id !== state.scope && state.busy !== true) store.post({ scope: id }, { scope: id, busy: true }); },
          anchor: React.createElement('button', { type: 'button', disabled: state.busy === true, 'aria-label': `${t('feature.assistantNotify')}: ${t('assistantNotify.scope')}`, 'aria-haspopup': 'menu', 'aria-expanded': open,
            onClick: () => setOpen(!open),
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 8px', borderRadius: 'var(--dsw-radius-md, 8px)',
              background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' } },
          React.createElement('span', null, items.find((i) => i.id === state.scope)?.label),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }));
    }
    /** Per-project news opt-outs, shared by the Settings list and the sidebar rows: a project whose chats never send
     * news to Damon, on top of the per-chat header switch. One change at a time (a second toggle is refused); a failure
     * keeps the saved choice and its reason. */
    function createNotifyProjects(request = (init) => fetch(ASSISTANT_NOTIFY_CHAT_ROUTE, init)) {
      let state = { projects: null, busy: false, error: null };
      let loading = null;
      let seq = 0; // the newest read or toggle wins: an older read never overwrites a toggle's answer
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      const call = async (init) => {
        const response = await request(init);
        const data = await response.json().catch(() => ({}));
        if (response.status === 404 && data?.error === undefined) throw new Error('restart dsh to load the new Composer Plus');
        if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
        return data;
      };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** The project list; a read that already runs is shared (Settings and the sidebar start together). A read
         * never starts or lands over a running toggle. */
        load() {
          if (loading !== null) return loading;
          if (state.busy) return Promise.resolve();
          const mine = ++seq;
          loading = (async () => {
            try { const data = await call(); if (seq === mine) set({ projects: Array.isArray(data.projects) ? data.projects : [], error: null }); }
            catch (error) { if (seq === mine) set({ error: String(error?.message ?? error) }); }
            finally { loading = null; }
          })();
          return loading;
        },
        /** Switch one project off (or on). False when one change still runs; the answer merges that one project. */
        async toggle(p) {
          if (typeof p?.project !== 'string' || state.busy) return false;
          const mine = ++seq;
          set({ busy: true, error: null });
          try {
            const data = await call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: p.project, off: !p.off }) });
            if (seq !== mine) return false;
            const known = (state.projects ?? []).some((x) => x.project === p.project);
            const projects = known ? state.projects.map((x) => (x.project === p.project ? { ...x, off: data.off === true } : x))
              : [...(state.projects ?? []), { project: p.project, title: p.project.split(/[\\/]/).filter(Boolean).at(-1) ?? p.project, off: data.off === true }];
            set({ busy: false, projects });
            return true;
          } catch (error) { if (seq === mine) set({ busy: false, error: String(error?.message ?? error) }); return false; }
        },
      };
    }
    /** The Settings list under Assistant news: every workspace folder with its Damon switch. It stays when the
     * Tell me about menu cannot show (an older dsh without Menu), since the choice is the Host's. */
    function AssistantNotifyProjects({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      React.useEffect(() => { store.load(); }, []);
      const projects = state.projects;
      const failed = state.error === null ? null : React.createElement('p', { role: 'alert', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 6, fontSize: 12 } }, t('assistantNotify.projectFailed', { error: state.error }));
      if (projects === null) return failed;
      return React.createElement('div', { 'data-composer-plus-notify-projects': '', style: { marginTop: 10 } },
        React.createElement('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', marginBottom: 4 } }, t('assistantNotify.projects')),
        React.createElement('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary)', marginBottom: 6 } }, t('assistantNotify.projectsHint')),
        projects.map((p) => React.createElement('div', { key: p.project, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' } },
          React.createElement('span', { style: { flex: 1, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, p.title),
          React.createElement('button', { type: 'button', 'aria-pressed': p.off, disabled: state.busy, title: p.off ? t('assistantNotify.project.offHint') : t('assistantNotify.project.onHint'),
            'aria-label': `${p.title}: ${p.off ? t('assistantNotify.project.off') : t('assistantNotify.project.on')}`,
            style: { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 28, padding: '0 8px', border: 0, borderRadius: 'var(--dsw-radius-sm, 6px)', background: 'none', color: p.off ? 'var(--dsw-alias-state-warn-label,#b25000)' : 'var(--dsw-alias-label-secondary)', font: 'inherit', fontSize: 13, lineHeight: '20px', whiteSpace: 'nowrap', cursor: 'pointer' },
            onClick: () => void store.toggle(p) }, p.off ? '◌' : '●', ' ', p.off ? t('assistantNotify.project.off') : t('assistantNotify.project.on')))),
        failed);
    }
    const DAMON_PROJECT = 'data-composer-plus-damon-project';
    // An on project is a quiet dot until its row is hovered; an off project keeps its named pill.
    const DAMON_PROJECT_CSS = '[data-composer-plus-damon-project-row="on"]{opacity:.35}'
      + '[data-row-key^="workspace:"]:hover [data-composer-plus-damon-project-row="on"],[data-composer-plus-damon-project-row="on"]:focus-visible{opacity:1}';
    /** The Damon marker on each project row of the sidebar (dsh has no project-row slot: a portal into
     * `data-row-key="workspace:<id>"`, like Project status). The dot says that the project reports; the named pill says
     * that it does not. A click switches the whole project, which is the same file as the Settings list. */
    function ProjectDamonMarkers({ useWorkspaces, projects, t }) {
      const workspaces = useWorkspaces((state) => state);
      const state = React.useSyncExternalStore(projects.subscribe, projects.getSnapshot);
      React.useEffect(() => { projects.load(); }, []);
      const hosts = useRowHosts('workspace:', DAMON_PROJECT, 'display:inline-flex;align-items:center;flex:none;margin-left:4px');
      if (createPortal === undefined) return null;
      const paths = new Map((workspaces?.items ?? []).map((w) => [w.workspaceId, { path: w.path, title: w.title }]));
      const byPath = new Map((state.projects ?? []).map((p) => [p.project, p]));
      const portals = [];
      for (const [key, host] of hosts) {
        const row = paths.get(key);
        if (typeof row?.path !== 'string' || !host.isConnected) continue;
        const path = row.path.replace(/(.)[\\/]+$/, '$1');
        const p = byPath.get(path) ?? { project: path, title: row.title, off: false };
        const off = p.off === true;
        portals.push(createPortal(React.createElement('button', { type: 'button', title: off ? t('assistantNotify.project.offHint') : t('assistantNotify.project.onHint'),
          'aria-label': `${row.title ?? path}: ${off ? t('assistantNotify.project.off') : t('assistantNotify.project.on')}`, 'aria-pressed': off,
          disabled: state.busy, 'data-composer-plus-damon-project-row': off ? 'off' : 'on',
          style: { display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 22, padding: '0 6px', border: 0, borderRadius: 'var(--dsw-radius-sm, 6px)', background: 'none', color: off ? 'var(--dsw-alias-state-warn-label,#b25000)' : 'var(--dsw-alias-label-tertiary)', font: 'inherit', fontSize: 11, lineHeight: '16px', whiteSpace: 'nowrap', cursor: 'pointer' },
          onPointerDown: (event) => event.stopPropagation(),
          onClick: (event) => { event.preventDefault(); event.stopPropagation(); void projects.toggle(p); } }, off ? `◌ ${t('assistantNotify.project.off')}` : '●'), host, key));
      }
      return React.createElement(React.Fragment, null, React.createElement('style', { 'data-composer-plus-damon-project-css': '' }, DAMON_PROJECT_CSS), ...portals);
    }
    /** Assistant status panel → Morning summary: the Host keeps `{on, time}` and the dsh automation task. One change at a
     * time (the switch and the time field both check `busy`); a failed change keeps the saved state and shows the reason. */
    const MORNING_ROUTE = '/api/composer-plus.assistant-morning';
    const MORNING_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    function AssistantMorning({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [draft, setDraft] = React.useState(null);
      const busy = state.busy === true;
      const save = (body) => { if (store.getSnapshot().busy !== true) store.post(body, { ...body, busy: true }); };
      const time = draft ?? state.time ?? '';
      const commit = () => { setDraft(null); if (MORNING_TIME.test(time) && time !== state.time) save({ time }); };
      const ready = typeof state.on === 'boolean' && typeof state.time === 'string'; // an older Host half has no route
      return React.createElement('div', { 'data-composer-plus-morning': '', style: { marginTop: 8 } },
        ready ? React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('morning.title')),
          React.createElement(primitives.Switch, { checked: state.on, label: t('morning.title'), disabled: busy, onChange: (on) => save({ on }) }),
          React.createElement('input', { type: 'time', step: 60, required: true, value: time, disabled: busy, 'aria-label': t('morning.time'),
            style: { font: 'inherit', fontSize: 12, color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-l1,transparent)', border: '.5px solid var(--dsw-alias-border-l2)', borderRadius: 6, padding: '2px 6px' },
            onChange: (event) => setDraft(event.target.value), onBlur: commit,
            onKeyDown: (event) => { if (event.key === 'Enter') { event.preventDefault(); commit(); } } })) : null,
        ready ? React.createElement('div', { style: noteStyle }, t('morning.help')) : null,
        React.createElement(MobileStatus, { mobile: store, t, prefix: 'morning' }));
    }
    /** Assistant always free: the Host says when its rule is not active (the assistant chat has no subagent tool). */
    function AssistantFreeNote({ store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      return state.on === true && state.active === false ? React.createElement('div', { role: 'status', style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 4, fontSize: 12, lineHeight: '18px' } }, t('assistantFree.inactive')) : null;
    }
    /** The Tether sidebar-foot button: opens the gateway's admin page (pairing QR, devices, Tailscale status) in a popover. */
    const MOBILE_CSS = `
.dshm-layer{flex:none;align-items:center;width:100%;height:42px;margin:8px 0 0;display:flex;position:relative}
.dshm-layer.dshm-rail{width:36px;height:36px;margin:0}
.dshm-badge{width:calc(100% + 4px);height:42px;color:var(--dsw-alias-label-primary);cursor:pointer;background:0 0;border:none;border-radius:12px;align-items:center;gap:8px;margin:0 -2px;padding:0 10px 0 8px;font-family:inherit;font-size:14px;display:inline-flex;overflow:hidden}
.dshm-badge:hover,.dshm-badge[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover)}
.dshm-rail .dshm-badge{border-radius:50%;justify-content:center;gap:0;width:36px;height:36px;padding:0}
.dshm-panel{isolation:isolate;z-index:30;width:400px;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);box-shadow:var(--dsw-elevation-prominent);border-radius:12px;flex-direction:column;display:flex;position:fixed;overflow:hidden}
.dshm-panel:before{z-index:-1;border-radius:inherit;background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);content:"";pointer-events:none;position:absolute;inset:0}
.dshm-head{min-height:36px;padding:8px 12px 4px;display:flex;justify-content:space-between;align-items:center;gap:8px}
.dshm-title{font-size:14px;font-weight:500}
.dshm-head a{font-size:12px;color:var(--dsw-alias-label-tertiary)}
.dshm-frame{flex:none;width:100%;border:0;background:transparent}
.dshm-down{margin:0;padding:0 12px 12px;font-size:13px;color:var(--dsw-alias-state-warn-label)}`;
    const PhoneIcon = ({ size }) => React.createElement('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', 'aria-hidden': true },
      React.createElement('rect', { x: 6.5, y: 2.5, width: 11, height: 19, rx: 2.5 }), React.createElement('path', { d: 'M10.5 18.5h3' }));
    function MobileConnect({ wide, mobile, t }) {
      const state = React.useSyncExternalStore(mobile.subscribe, mobile.getSnapshot);
      const [open, setOpen] = React.useState(false);
      const [anchor, setAnchor] = React.useState();
      const [frameHeight, setFrameHeight] = React.useState(300);
      const rootRef = React.useRef(null);
      const frameRef = React.useRef(null);
      const admin = state.admin;
      // The admin page posts its content height; size the iframe to it so the popover never scrolls.
      React.useEffect(() => {
        if (!open || admin === undefined) return undefined;
        const origin = new URL(admin).origin;
        const onMessage = (event) => {
          if (event.origin === origin && event.source === frameRef.current?.contentWindow && event.data?.type === 'dshm-height') setFrameHeight(Math.min(Number(event.data.h) || 300, 2000));
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
      }, [open, admin]);
      React.useLayoutEffect(() => {
        if (!open) return undefined;
        const place = () => { const r = rootRef.current?.getBoundingClientRect(); if (r) setAnchor({ left: r.left, bottom: window.innerHeight - r.top + 8 }); };
        place(); window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
      }, [open]);
      // Ask the Host once per open: an iframe never reports a refused connection.
      React.useEffect(() => { if (open) mobile.refresh(); }, [open]);
      primitives.useDismissOnOutsidePointer?.(rootRef, open, setOpen);
      const problem = state.restart ? t('mobile.restart') : state.error !== undefined ? t('mobile.down', { error: state.error }) : null;
      return React.createElement('div', { ref: rootRef, className: `dshm-layer${wide ? '' : ' dshm-rail'}`, 'data-composer-plus-mobile': '' },
        React.createElement('style', null, MOBILE_CSS),
        open ? React.createElement('section', { className: 'dshm-panel', role: 'dialog', 'aria-label': t('mobile.title'), style: anchor },
          React.createElement('div', { className: 'dshm-head' },
            React.createElement('span', { className: 'dshm-title' }, t('mobile.title')),
            admin === undefined ? null : React.createElement('a', { href: admin, target: '_blank', rel: 'noopener noreferrer' }, t('mobile.open'))),
          problem === null ? null : React.createElement('p', { className: 'dshm-down', role: 'alert' }, problem),
          admin === undefined ? null : React.createElement('iframe', { ref: frameRef, className: 'dshm-frame', src: `${admin}?embed=1`, title: t('mobile.title'), style: { height: frameHeight } })) : null,
        React.createElement('button', { type: 'button', className: 'dshm-badge', 'aria-label': t('mobile.label'), 'aria-expanded': open, onClick: () => setOpen((v) => !v) },
          React.createElement(PhoneIcon, { size: wide ? 16 : 18 }), wide ? React.createElement('span', null, t('mobile.label')) : null));
    }

    /** Remote computers (client half). The Host (`COMPUTERS_ROUTE`) keeps the switch, the paired computers, their relays and
     * this Mac's front door. The store keeps the Host's last answer and one action per kind at a time (add, open, accept,
     * code, and a change of one computer): a second click of the same kind while one runs does nothing. */
    const COMPUTERS_ROUTE = '/api/composer-plus.computers';
    function createComputers({ fetchJson = hostJson } = {}) {
      let state = { loaded: false };
      const busy = new Set(); // action kinds that run now ('add', 'open', 'accept', 'code', 'item:<id>', 'request:<id>')
      const listeners = new Set();
      let seq = 0;
      const changed = () => { for (const fn of [...listeners]) fn(); };
      const set = (patch) => { state = { ...state, ...patch }; changed(); };
      // The newest Host view wins; a POST's view is newer than a GET that started before it.
      const take = (mine, data) => { if (mine >= seq) { const { url: _u, added: _a, ...view } = data; set({ ...view, loaded: true, error: undefined }); } };
      const post = async (kind, body) => {
        if (busy.has(kind)) return { skipped: true };
        busy.add(kind); changed();
        const mine = ++seq;
        try { const data = await fetchJson(COMPUTERS_ROUTE, body); take(mine, data); return { data }; }
        catch (error) { const reason = String(error?.message ?? error); if (mine >= seq) set({ error: reason }); return { error: reason }; }
        finally { busy.delete(kind); changed(); }
      };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        isBusy: (kind) => busy.has(kind),
        async refresh() {
          const mine = ++seq;
          try { take(mine, await fetchJson(COMPUTERS_ROUTE)); } catch (error) { if (mine >= seq) set({ error: String(error?.message ?? error), loaded: true }); }
          return state;
        },
        /** Pastes the other Mac's link with the name that this Mac gives it, and waits until someone clicks Approve there. */
        add: (link, name) => post('add', { action: 'add', link: String(link ?? '').trim(), name: String(name ?? '').trim() }),
        cancelAdd: () => fetchJson(COMPUTERS_ROUTE, { action: 'cancel-add' }).catch(() => {}),
        /** A one-time URL of the computer's relay. `texts`: its "does not answer" page in dsh's UI language. */
        async open(id, texts) {
          if (busy.has('open')) return { skipped: true };
          busy.add('open'); changed();
          try { const data = await fetchJson(COMPUTERS_ROUTE, { action: 'open', id, ...(texts === undefined ? {} : { texts }) }); return { url: data.url }; }
          catch (error) { const reason = String(error?.message ?? error); if (reason === 'unpaired') this.refresh(); return { error: reason }; }
          finally { busy.delete('open'); changed(); }
        },
        rename: (id, name) => post(`item:${id}`, { action: 'rename', id, name }),
        remove: (id) => post(`item:${id}`, { action: 'remove', id }),
        setAccept: (on) => post('accept', { accept: on }),
        newCode: () => post('code', { action: 'code' }),
        answer: (id, approve) => post(`request:${id}`, { action: approve ? 'approve' : 'deny', id }),
        revoke: (id) => post(`request:${id}`, { action: 'revoke', id }),
        /** The events that the other Mac's page sends through its relay (a long poll; see the Host's `events`). */
        events: (after, signal) => fetch(COMPUTERS_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'events', ...(after === undefined ? {} : { after }) }), signal })
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
      };
    }
    /** The name check of the add dialog and of Rename: the same rule as the Host (1–64 characters, not the name of This Mac
     * or of another computer, in any letter case). `except`: the id of the computer that is renamed. */
    const computerNameProblem = (name, state, except) => {
      const fold = (s) => String(s ?? '').normalize('NFC').trim().toLowerCase();
      const n = fold(name);
      if (n === '') return 'name-missing';
      if (n === fold(state.self?.name) || (state.computers ?? []).some((c) => c.id !== except && fold(c.name) === n)) return 'name-taken';
      return undefined;
    };

    /** The window of this Mac shows this Mac or one paired computer, full size. Each computer that was opened keeps its page
     * (a hidden page keeps its socket and its state); this Mac's own page stays under them and keeps running.
     * - Desktop: a `<webview>` that dsh's desktop app lets a plugin page make (`dshDesktop.browser.acquire`, as dsh's Browser
     *   tab does), so the page is a top-level page in its own storage and gets the relay's cookie. The main window itself
     *   cannot go to the relay: dsh opens each such navigation in the system browser.
     * - dsh web: an iframe (the relay lets dsh's page frame it).
     * One switch at a time from every entry point (the picker, the other Mac's page).
     * `noPicker`: the page on screen shows no picker of its own (it loads, an older Composer Plus there, the relay's own
     * text, a page that shows nothing, or its sidebar in the icon rail): this Mac's picker shows over it
     * (`SidebarComputerPicker`). Desktop reads the page; dsh web (an iframe of another origin) has only the page's hello. */
    const COMPUTER_HELLO_MS = 6000; // a page that does not say hello by then: read the states again (`sync`)
    /** A page on screen that shows nothing this long after its document started or after its pick (it does not load, its
     * dsh does not start, it stays empty): a message with Back to this Mac and Try again covers it (`problem: 'timeout'`).
     * Until then the spinner and this Mac's picker stay over it, also after its hello. */
    const COMPUTER_READY_MS = 15000;
    const COMPUTER_CHECK_MS = 1000; // desktop: how often the views read what the page on screen shows
    const COMPUTER_PROBE_MS = 3000; // desktop: a read with no answer by then (a hung or very busy page): the picker floats
    /** Runs in the other Mac's page (desktop webview): 2 when it shows its own computer picker (Composer Plus there drew
     * it), 1 when it shows another control or text (dsh's app without that picker, the relay's page, an error text), 0
     * when it shows nothing (an empty page, dsh's root without its app).
     * ponytail: the DOM only. A page whose elements are there but are not painted, or a page drawn only in a canvas, reads
     * as shown. dsh web cannot read the page of the relay's origin in its iframe: there only a page that does not load in
     * time gets the message. */
    const COMPUTER_PAGE_SHOWS = "(() => { if (document.body === null) return 0; const shown = (s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false); return shown('[data-composer-plus-computer-picker]') ? 2 : shown('main, h1, h2, p, pre, button, input, textarea') ? 1 : 0; })()";
    /** Runs in the other Mac's page in a macOS webview: `data-platform=darwin` once dsh's page has mounted (its sidebar brand
     * row is there), at most 30 s. Not before: at start dsh's shortcuts read the mark as "desktop" and ask for the desktop
     * keyboard bridge, which a webview page does not have, and the page does not start. The layout reads the mark live.
     * ponytail: only `data-platform`; a full-screen window keeps the page's traffic-light space (no `data-fullscreen`). */
    const COMPUTER_PAGE_MARK = "(() => { const t0 = Date.now(); const t = setInterval(() => { if (document.querySelector('[class*=\"_logoRow\"]')) { clearInterval(t); document.documentElement.dataset.platform = 'darwin'; } else if (Date.now() - t0 > 30000) clearInterval(t); }, 100); })()";
    /** Runs in the other Mac's page at each document, so that its Copy buttons copy. dsh's desktop app gives a webview the
     * session of its Browser tab, which refuses every permission (desktop lib/main.js `DesktopBrowserGuests.configureSession`).
     * `navigator.clipboard.writeText` then fails, and dsh's `writeClipboard` reports a failure and copies nothing (it uses
     * the copy command only when `writeText` is missing). When `writeText` fails, the same text goes through the page's
     * copy command, which needs only the click (Chromium `ClipboardCommands::CanWriteClipboard`). That `copy` event is
     * ours: no other listener sees it, and the selection and the focus stay. `navigator.clipboard.write` with one plain
     * text item (dsh 0.2.2's Copy Session as Markdown) takes the same path after its text is ready.
     * ponytail: text only; an image copy and a paste button still fail in that page, and so does a copy whose text is
     * ready more than 5 s after the click (Chromium's click activation ends; a very long chat's Markdown can take that). */
    const COMPUTER_PAGE_COPY = "(() => { const c = navigator.clipboard; if (c === undefined) return; const viaCommand = (text) => { let done = false; const on = (e) => { e.stopImmediatePropagation(); e.preventDefault(); e.clipboardData.setData('text/plain', text); done = true; }; window.addEventListener('copy', on, true); try { document.execCommand('copy'); } catch {} finally { window.removeEventListener('copy', on, true); } return done; }; const writeText = c.writeText.bind(c); c.writeText = (text) => writeText(text).catch((error) => { if (!viaCommand(String(text))) throw error; }); if (typeof c.write !== 'function') return; const write = c.write.bind(c); c.write = (items) => write(items).catch(async (error) => { const item = items?.length === 1 ? items[0] : undefined; if (item?.types?.length !== 1 || item.types[0] !== 'text/plain') throw error; const text = await (await item.getType('text/plain')).text(); if (!viaCommand(text)) throw error; }); })()";
    /** The right-click menu of the other Mac's page. dsh's desktop app draws its edit menu only for its own page (the
     * `context-menu` handler of its main window, desktop lib/main.js); a webview is another WebContents and showed no
     * menu. The same items in the same order: `[command, enabled]`, `null` for a separator, `[]` for no menu. */
    const COMPUTER_EDIT = ['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll'];
    const computerEditItems = (p) => {
      const f = p?.editFlags ?? {};
      if (p?.isEditable === true) return [['undo', f.canUndo], ['redo', f.canRedo], null, ['cut', f.canCut], ['copy', f.canCopy], ['paste', f.canPaste], null, ['selectAll', f.canSelectAll]].map((x) => (x === null ? x : [x[0], x[1] === true]));
      if (typeof p?.selectionText === 'string' && p.selectionText.length > 0) return [['copy', f.canCopy === true]];
      return [];
    };
    function createComputerViews({ computers, desktop = () => globalThis.dshDesktop?.browser, doc = () => globalThis.document, openAdd = () => {}, now = () => Date.now(), timers = globalThis, texts = () => undefined }) {
      // `loading`: the page on screen loads (its first document, or a new one such as Try again): `ComputerLoading` shows.
      // `problem`: the page on screen did not open ('timeout', 'failed', 'gone'): `ComputerLoading` shows the message.
      // `menu`: the open right-click menu of a page, `{ id, x, y, items, at }` (window coordinates, open time), or null.
      let state = { current: 'self', busy: false, error: undefined, noPicker: false, loading: false, problem: undefined, menu: null };
      const listeners = new Set();
      // id → { el, lease, release, helloAt, pending, level, asked, stale, problem }; `level` (`COMPUTER_PAGE_SHOWS`): 2 its
      // own picker shows, 1 something else shows, 0 nothing shows or not read yet; desktop only, undefined in an iframe.
      // `asked`: the read that runs in the page ({ at }), one at a time; `stale`: it has no answer after `COMPUTER_PROBE_MS`.
      const views = new Map();
      let root = null;
      let cover = null; // the host of `ComputerLoading` in the root, over the pages
      let poll = null; // AbortController of the event loop
      let helloTimer = null; let readyTimer = null; let checkTimer = null; // of the page on screen
      let want = 'self'; // the newest pick: a computer that opens later does not take the window from This Mac
      let stopped = false;
      const set = (patch) => {
        state = { ...state, ...patch };
        // From the page on screen: its message, its spinner, and whether this Mac's picker floats over it: a message, no
        // hello (a document that loads, an older Composer Plus there: before 1.23.0 its picker, if any, lists that Mac's
        // computers and leads nowhere back), a desktop page whose own picker does not show (`level` < 2: other markup
        // there, its sidebar in the icon rail), a desktop page that does not answer the read (`stale`). An iframe has no
        // `level`: there the hello decides.
        const v = state.current === 'self' ? undefined : views.get(state.current);
        state.problem = v?.problem;
        state.loading = v === undefined ? state.current !== 'self' && state.busy : v.problem === undefined && (v.pending || v.level === 0);
        state.noPicker = state.current !== 'self' && (v === undefined || v.problem !== undefined || v.helloAt === undefined || v.level < 2 || v.stale === true);
        for (const fn of [...listeners]) fn();
      };
      // dsh's macOS desktop window (its preload marks only its own page). The other Mac's page in a webview is a plain web
      // page: it gets the same mark at each load, fills the window and draws dsh's own title bar row, as this Mac's page.
      const darwinDesktop = () => desktop()?.acquire !== undefined && doc().documentElement?.dataset?.platform === 'darwin';
      const ensureRoot = () => {
        if (root?.isConnected) return root;
        const d = doc();
        root = d.createElement('div');
        root.setAttribute('data-composer-plus-computer-views', '');
        // Under dsh's own menus and dialogs (they are portaled to <body> after #root), over its page.
        // Hidden with `visibility`, not `display: none`: a desktop webview keeps its page and its size while it is hidden.
        root.style.cssText = 'position:fixed;inset:0;z-index:40;visibility:hidden;background:var(--dsw-alias-bg-base,#fff)';
        // The strip moves the window: a drag area in the page of a webview does not move it. On macOS only the corner of
        // the traffic lights (88 px: dsh keeps that place free in its page, `leadingSeat`), so it covers no control of the
        // page; elsewhere over the whole width above the page.
        const strip = d.createElement('div');
        strip.setAttribute('data-window-drag', '');
        strip.style.cssText = `position:absolute;left:0;top:0;${darwinDesktop() ? 'width:88px' : 'right:0'};height:var(--dsh-frame-top-clearance,0px);-webkit-app-region:drag`;
        root.appendChild(strip);
        // Over the pages (they come later in the root), under the picker's float; clicks and window drags go through.
        cover = d.createElement('div');
        cover.setAttribute('data-composer-plus-computer-cover', '');
        cover.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none';
        root.appendChild(cover);
        d.body.appendChild(root);
        return root;
      };
      /** The document of a view is ready (the computer's dsh or the relay's own page): its spinner goes. */
      // An iframe (dsh web) cannot be read: there its document's load also ends a 'timeout' message.
      const loaded = (id) => { const v = views.get(id); if (v !== undefined && v.pending) { v.pending = false; if (v.level === undefined && v.problem === 'timeout') v.problem = undefined; set({}); } };
      const show = (id) => {
        if (state.menu !== null) set({ menu: null });
        for (const [vid, v] of views) v.el.style.visibility = vid === id ? 'visible' : 'hidden';
        if (root) root.style.visibility = id === 'self' ? 'hidden' : 'visible';
        if (id !== 'self') views.get(id)?.el.focus?.();
        // Back on this Mac: the picker (with two places, its pressed part) gets the focus after React put it back into the
        // sidebar (out of the float).
        else if (views.size > 0) timers.setTimeout(() => { const p = doc().querySelector?.('[data-composer-plus-computer-picker]'); (p?.querySelector?.('[aria-pressed="true"]') ?? p)?.focus?.(); }, 0);
      };
      const armHello = (id) => {
        timers.clearTimeout(helloTimer);
        const v = views.get(id);
        if (v === undefined || id !== state.current || v.helloAt !== undefined) return;
        // No hello yet: the page loads, an older Composer Plus there, or the relay's own text (that Mac removed this one).
        // Read the states again after some seconds: a computer that is no longer paired closes (`sync`).
        helloTimer = timers.setTimeout(() => { if (state.current === id && views.get(id)?.helloAt === undefined) computers.refresh?.(); }, COMPUTER_HELLO_MS);
      };
      /** The page `v` did not open: the message covers it (`problem`), and this Mac's picker floats over it. A page that
       * was dropped (a later event of its webview) changes nothing, also when a new page of the same computer opened. */
      const fail = (id, problem, v = views.get(id)) => { if (v === undefined || views.get(id) !== v) return; v.problem = problem; if (state.current === id) set({}); };
      /** The page on screen must show something within `COMPUTER_READY_MS`. */
      const armReady = (id) => {
        timers.clearTimeout(readyTimer);
        const v = views.get(id);
        if (v === undefined || id !== state.current || v.problem !== undefined || !v.pending && v.level !== 0) return;
        readyTimer = timers.setTimeout(() => { if (views.get(id) === v && state.current === id && v.problem === undefined && (v.pending || v.level === 0)) fail(id, 'timeout'); }, COMPUTER_READY_MS);
      };
      /** What a desktop page shows: the spinner, the picker over it and the message follow. A ready page that shows
       * something after the wait loses its message; a page that stops showing anything gets the wait again. */
      const seen = (id, v, level) => {
        if (views.get(id) !== v) return;
        const problem = level > 0 && !v.pending && v.problem === 'timeout' ? undefined : v.problem;
        if (v.level === level && v.problem === problem) return;
        const lost = v.level > 0 && level === 0;
        v.level = level; v.problem = problem;
        if (state.current !== id) return;
        set({});
        if (lost) armReady(id);
      };
      /** Reads what the desktop page on screen shows, now and every `COMPUTER_CHECK_MS` while it is on screen. Not for a
       * hidden or dropped page (its events must not stop the read of the page on screen), and not while a message of a
       * failed load, an ended process or the relay waits (a new document, a hello or Try again reads it again). */
      function check(id) {
        const v = views.get(id);
        if (v?.ready !== true || id !== state.current || v.problem !== undefined && v.problem !== 'timeout') return;
        timers.clearTimeout(checkTimer);
        checkTimer = timers.setTimeout(() => check(id), COMPUTER_CHECK_MS);
        // One read at a time. A read with no answer in `COMPUTER_PROBE_MS` (a page that is busy, for example with a very
        // long chat, or hung): this Mac's picker floats over it until it answers; the page and its `level` stay, so a busy
        // page that works is not covered. A new document starts a new read, and the answer of the old one is not used.
        if (v.asked !== undefined) { if (!v.stale && now() - v.asked.at > COMPUTER_PROBE_MS) { v.stale = true; set({}); } return; }
        const asked = { at: now() }; v.asked = asked;
        Promise.resolve().then(() => v.el.executeJavaScript(COMPUTER_PAGE_SHOWS)).catch(() => 0).then((n) => {
          if (v.asked !== asked) return;
          v.asked = undefined;
          if (v.stale) { v.stale = false; if (state.current === id && views.get(id) === v) set({}); }
          seen(id, v, n === 1 || n === 2 ? n : 0);
        });
      }
      const watch = (id) => { armHello(id); armReady(id); check(id); };
      const unwatch = () => { timers.clearTimeout(helloTimer); timers.clearTimeout(readyTimer); timers.clearTimeout(checkTimer); };
      /** A new document started in a view: it must say hello again (another page, a reload, the relay's own error text),
       * and the spinner shows until it is ready (Try again on the relay's page waits up to 5 s again). */
      const loading = (id) => { const v = views.get(id); if (v === undefined) return; v.helloAt = undefined; v.pending = true; v.navigated = true; v.problem = undefined; v.asked = undefined; v.stale = false; if (v.level !== undefined) v.level = 0; if (state.current === id) { set({}); armHello(id); armReady(id); } };
      async function makeView(id, url) {
        const r = ensureRoot();
        const d = doc();
        const bridge = desktop();
        const darwin = darwinDesktop();
        const top = darwin ? 'top:0;height:100%' : 'top:var(--dsh-frame-top-clearance,0px);height:calc(100% - var(--dsh-frame-top-clearance,0px))';
        const frameStyle = `position:absolute;left:0;right:0;bottom:0;width:100%;border:0;background:transparent;visibility:hidden;${top}`;
        if (bridge?.acquire !== undefined) {
          const { lease, partition } = await bridge.acquire(`composer-plus-computer:${id}`);
          const el = d.createElement('webview');
          el.setAttribute('data-composer-plus-computer-view', id);
          el.setAttribute('partition', partition);
          // As dsh's Browser tab: a new window of the page reaches `onOpenRequested` (without it, the desktop app drops it).
          el.setAttribute('allowpopups', '');
          el.setAttribute('src', `about:blank#${lease}`);
          el.style.cssText = `${frameStyle};display:flex`;
          // A link that the other Mac's page opens in a new window goes to the system browser, as from dsh's own page.
          const unlink = bridge.onOpenRequested?.(lease, (u) => { globalThis.open?.(u, '_blank', 'noopener'); });
          const v = { el, lease, release: () => { unlink?.(); return bridge.release(lease).catch(() => {}); }, helloAt: undefined, pending: true, level: 0 };
          views.set(id, v);
          el.addEventListener('did-start-navigation', (e) => { if (e.isMainFrame !== false && !e.isInPlace && !String(e.url ?? '').startsWith('about:')) loading(id); });
          // The desktop app lets the guest load only after its lease is attached (dom-ready of `about:blank#<lease>`). Each
          // later document (the page, a reload, the relay's own text) gets this window's platform mark.
          // The page stopped loading (also a failed or cancelled navigation, such as a download link): the spinner goes.
          // Not before the relay's address started (`navigated`), and not while a newer load runs: `about:blank#<lease>`
          // stops loading first.
          el.addEventListener('did-stop-loading', () => { if (v.navigated && el.isLoading?.() !== true) { loaded(id); check(id); } });
          // Its process ended (a crash, or dsh's desktop app closed it), or its document did not load (the relay's port is
          // closed): the message at once. A cancelled navigation (-3: a download link) keeps the page; so does a frame.
          el.addEventListener('render-process-gone', () => fail(id, 'gone', v));
          el.addEventListener('destroyed', () => fail(id, 'gone', v));
          el.addEventListener('did-fail-load', (e) => { if (v.navigated && e?.isMainFrame !== false && e?.errorCode !== -3) fail(id, 'failed', v); });
          // A right-click in the page (Electron's `context-menu` of the webview, never sent to dsh's handler): the menu of
          // dsh's own page. Electron gives x/y in this window already (checked in Electron 44: a webview at 100,48 and a
          // click at 40,30 in its page gives 140,78; test/electron-computer-menu.cjs). A page that draws its own menu
          // (dsh's chat menu) cancels the DOM `contextmenu`, and this event does not come.
          // ponytail: no menu when no item can run (an empty field, an empty clipboard): such a menu takes no focus, so a
          // click in the page could not close it. dsh's native menu shows the off items; this one shows nothing.
          el.addEventListener('context-menu', (e) => {
            const p = e?.params; const items = computerEditItems(p);
            if (!items.some((x) => x?.[1] === true) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { if (state.menu?.id === id) set({ menu: null }); return; }
            set({ menu: { id, x: p.x, y: p.y, items, at: now() } });
          });
          // A click in the page while the menu is open: the focus goes from the menu into the webview, and the menu closes
          // (dsh's Menu sees only clicks in this page). ponytail: not in the first 300 ms, so a late focus event of the
          // same right-click does not close the new menu.
          el.addEventListener('focus', () => { if (state.menu?.id === id && now() - state.menu.at > 300) set({ menu: null }); });
          el.addEventListener('dom-ready', () => {
            if (!v.loaded) { v.loaded = true; el.loadURL(url).catch(() => {}); return; }
            v.ready = true; v.level = 0; v.asked = undefined; v.stale = false; // a new document: the spinner until it shows something
            loaded(id);
            el.executeJavaScript?.(COMPUTER_PAGE_COPY)?.catch?.(() => {});
            if (darwin) el.executeJavaScript?.(COMPUTER_PAGE_MARK)?.catch?.(() => {});
            check(id);
          });
          r.appendChild(el);
          return v;
        }
        const el = d.createElement('iframe');
        el.setAttribute('data-composer-plus-computer-view', id);
        el.setAttribute('title', id);
        el.setAttribute('allow', 'clipboard-read; clipboard-write');
        el.style.cssText = frameStyle;
        const v = { el, lease: undefined, release: () => {}, helloAt: undefined, pending: true };
        views.set(id, v);
        // ponytail: an iframe has no "navigation starts" event; it says hello once, after it is made. A reload inside it
        // keeps the first hello, and Try again inside it shows no spinner (the desktop webview does).
        el.addEventListener('load', () => loaded(id));
        el.src = url;
        r.appendChild(el);
        return v;
      }
      const dropView = (id) => { if (state.menu?.id === id) set({ menu: null }); const v = views.get(id); if (v === undefined) return; views.delete(id); v.el.remove(); v.release(); };
      // `after` undefined: the Host answers where its events are now, so an old switch never runs. A Host that started
      // again answers a smaller `seq`, and the loop goes on from there.
      async function loop(signal, after) {
        while (!signal.aborted) {
          try {
            const data = await computers.events(after, signal);
            if (signal.aborted) return;
            if (after !== undefined) for (const e of data.events ?? []) handle(e);
            after = data.seq;
          } catch { if (signal.aborted) return; await new Promise((ok) => timers.setTimeout(ok, 1000)); }
        }
      }
      /** Starts the loop once, after its first answer: a page's hello that comes later is not lost. */
      async function startLoop() {
        if (poll !== null || stopped) return;
        const c = new AbortController(); poll = c;
        let after;
        try { after = (await computers.events(undefined, c.signal)).seq; } catch { /* the loop asks again */ }
        if (!c.signal.aborted) loop(c.signal, after);
      }
      function handle(e) {
        if (e.hello === true) {
          const v = views.get(e.from);
          // A hello after the relay's error page: its Try again worked. A page that said hello and shows nothing keeps
          // its message.
          if (v !== undefined) { if (v.problem === 'unreachable' || v.problem === 'pin') v.problem = undefined; v.helloAt = now(); loaded(e.from); if (state.current === e.from) { set({}); armHello(e.from); check(e.from); } }
          return;
        }
        // The relay showed its own error page in a view (the computer sleeps, the wrong port, dsh closed there): the message.
        if (e.failed !== undefined) { fail(e.from, e.failed === 'pin' ? 'pin' : 'unreachable'); return; }
        // Only the page on screen switches the window: a hidden page cannot take it.
        if (e.switch === undefined || e.from !== state.current) return;
        if (e.switch === 'add') { api.select('self').then(() => openAdd()); return; }
        api.select(e.switch);
      }
      /** Opens `id` with a new ticket (one at a time). It takes the window only when it is still the newest pick. */
      async function open(id) {
        set({ busy: true, error: undefined });
        // Try again failed: This Mac shows, with the reason under the picker.
        const back = (error) => { if (state.current === id) { unwatch(); show('self'); set({ current: 'self' }); } set({ error }); return { error }; };
        try {
          const { url, error, skipped } = await computers.open(id, texts());
          if (skipped) { if (state.current === id) back(undefined); return { skipped: true }; }
          if (url === undefined) return back(error);
          await startLoop();
          await makeView(id, url);
          if (stopped) { dropView(id); return { skipped: true }; }
          if (want !== id) return { skipped: true }; // This Mac was picked meanwhile: the page stays, hidden
          show(id); set({ current: id }); watch(id);
          return { shown: id };
        } catch (error) { return back(String(error?.message ?? error)); }
        finally { set({ busy: false }); }
      }
      const api = {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Shows `id` ('self' or a computer). The first time, the computer's page loads; later it shows at once. This Mac
         * shows at once also while a computer opens; one computer opens at a time. */
        async select(id) {
          if (stopped) return { skipped: true };
          // This Mac is the newest pick also while it is still on screen (a computer's ticket loads): that page opens hidden.
          if (id === 'self') want = 'self';
          if (id === state.current) return { skipped: true };
          if (id === 'self') { unwatch(); show('self'); set({ current: 'self', error: undefined }); return { shown: 'self' }; }
          if (state.busy) return { skipped: true };
          const c = (computers.getSnapshot().computers ?? []).find((x) => x.id === id);
          if (c === undefined) return { skipped: true };
          // A page with a message (also the relay's error page, hidden) is not kept: a new ticket loads the computer again
          // below, so a computer that is back shows its dsh.
          if (views.get(id)?.problem !== undefined) dropView(id);
          want = id;
          if (views.has(id)) { show(id); set({ current: id, error: undefined }); watch(id); return { shown: id }; }
          return open(id);
        },
        /** Try again in the message: the page on screen goes, and a new ticket loads the computer. */
        retry() {
          const id = state.current;
          if (stopped || state.busy || id === 'self') return Promise.resolve({ skipped: true });
          unwatch(); dropView(id);
          return open(id);
        },
        /** A computer that is gone or no longer paired: its page closes; the window shows this Mac when it showed it. */
        sync() {
          const list = computers.getSnapshot().computers ?? [];
          for (const id of [...views.keys()]) {
            const c = list.find((x) => x.id === id);
            if (c !== undefined && c.state === 'ok') continue;
            if (state.current === id) { unwatch(); want = 'self'; show('self'); set({ current: 'self', error: c?.state }); }
            dropView(id);
          }
        },
        clearError: () => set({ error: undefined }),
        closeMenu: () => { if (state.menu !== null) set({ menu: null }); },
        /** An item of the right-click menu: the page gets the focus back (the menu took it), then the edit command runs
         * in it, as the native menu's role does. Only the six commands of `COMPUTER_EDIT`; the page sends no command. */
        edit(cmd) {
          const m = state.menu; if (m !== null) set({ menu: null });
          const el = m === null ? undefined : views.get(m.id)?.el;
          if (el === undefined || !COMPUTER_EDIT.includes(cmd) || typeof el[cmd] !== 'function') return;
          el.focus?.();
          try { el[cmd](); } catch { /* the page closed meanwhile */ }
        },
        /** Feature off: every page closes (its webview lease goes back), the loop and the timer stop, nothing stays. */
        stop() {
          stopped = true;
          poll?.abort(); poll = null;
          unwatch(); want = 'self';
          for (const id of [...views.keys()]) dropView(id);
          root?.remove(); root = null; cover = null;
          state = { current: 'self', busy: false, error: undefined, noPicker: false, loading: false, problem: undefined, menu: null };
          for (const fn of [...listeners]) fn();
        },
        start() { stopped = false; },
        /** The host of the spinner over the pages (null before the first computer opens). */
        cover: () => (cover?.isConnected ? cover : null),
      };
      return api;
    }
    const ComputerIcon = ({ size = 14 }) => React.createElement('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
      React.createElement('rect', { x: 3, y: 4.5, width: 18, height: 12, rx: 2 }), React.createElement('path', { d: 'M8.5 20h7M12 16.5V20' }));
    const COMPUTER_ERRORS = ['bad-link', 'tether-link', 'busy', 'cancelled', 'pin', 'no-answer', 'unreachable', 'denied', 'expired', 'code', 'rate', 'unpaired', 'name-taken', 'name-missing'];
    const computerError = (t, error) => (COMPUTER_ERRORS.includes(error) ? t(`computers.error.${error}`) : t('computers.error.other', { error: String(error ?? '') }));
    /** The page of another Mac in this Mac's window (`via`): its own relay knows this Mac's computers and switches the window. */
    const RELAY_OWN_PATH = '/__composer-plus/';
    function createOpenerPicker({ fetchJson = (url, body) => hostJson(url, body) } = {}) {
      let state = { loaded: false, available: false };
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        async refresh() {
          try { const data = await fetchJson(`${RELAY_OWN_PATH}opener`); set({ loaded: true, available: true, ...data }); }
          catch { set({ loaded: true, available: false }); } // an older relay (404) or a page outside a relay: no picker
          return state;
        },
        switchTo: (to) => fetchJson(`${RELAY_OWN_PATH}switch`, { to }).catch(() => {}),
      };
    }
    /** The computer picker in dsh's left sidebar, in its own row under the brand and above New session. On this Mac it
     * switches the window (`views`); on another Mac's page in this window (`opener`) it asks this Mac to switch.
     * - Two places (This Mac and one computer): two parts, "This Mac | Studio". The part on screen is pressed; one click on
     *   the other part goes there. The label always names a place, so the click never goes where the label does not say.
     * - Else (no computer yet, or more computers): one button that opens the menu: This Mac, the computers, Add a
     *   computer…. While a computer fills the window, it says "Back to this Mac".
     * A right-click (or the menu key) opens the whole menu in both forms. `floating`: over the other Mac's page. */
    const COMPUTER_SIDE = 'calc(var(--dsh-sidebar-paint-inset, 1px) + 1px)';
    function ComputerPicker({ computers, views, opener, t, floating = false }) {
      const state = React.useSyncExternalStore(computers.subscribe, computers.getSnapshot);
      const viewState = React.useSyncExternalStore(views.subscribe, views.getSnapshot);
      const openerState = React.useSyncExternalStore(opener.subscribe, opener.getSnapshot);
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => { if (!state.loaded) computers.refresh(); }, []);
      const remote = state.via === true;
      React.useEffect(() => { if (remote && !openerState.loaded) opener.refresh(); }, [remote]);
      if (!state.loaded || state.on !== true && !remote) return null;
      if (remote && openerState.available !== true) return null;
      const src = remote ? openerState : state;
      const list = src.computers ?? [];
      const currentId = remote ? openerState.current : viewState.current;
      const current = list.find((c) => c.id === currentId);
      const busy = !remote && viewState.busy;
      const items = [
        { id: 'self', label: t('computers.thisMac', { name: src.self?.name ?? '' }), icon: React.createElement(ComputerIcon, {}) },
        ...list.map((c) => ({ id: c.id, label: c.state === 'ok' ? c.name : t(`computers.state.${c.state === 'pin' ? 'pin' : 'unpaired'}`, { name: c.name }), icon: React.createElement(ComputerIcon, {}), disabled: busy || c.state !== 'ok' && c.id !== currentId })),
        { type: 'separator', id: 'sep' },
        { id: 'add', label: t('computers.add') },
      ];
      const choose = (id) => {
        setOpen(false);
        if (remote) { if (id !== currentId) opener.switchTo(id); return; }
        if (id === 'add') { views.select('self'); computers.openAdd?.(); return; }
        views.select(id);
      };
      const away = remote || viewState.current !== 'self';
      const targets = [...(away ? ['self'] : []), ...list.filter((c) => c.id !== currentId && c.state === 'ok').map((c) => c.id)];
      // Two places: This Mac and the one computer (the one on screen, or the only one to go to).
      const other = targets.length === 1 ? list.find((c) => c.id === (away ? currentId : targets[0])) : undefined;
      const openMenu = () => { if (remote) opener.refresh(); else computers.refresh(); setOpen(true); }; // fresh states at each open
      // The whole menu (Add a computer…, a computer to pair again) stays one right-click (or the menu key) away.
      const onContextMenu = (e) => { e.preventDefault(); openMenu(); };
      const problem = !remote && viewState.error !== undefined ? computerError(t, viewState.error) : null;
      const text = (label, grow = false) => React.createElement('span', { style: { flex: grow ? 1 : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, label);
      const icon = React.createElement('span', { style: { display: 'inline-flex', flex: 'none' } }, React.createElement(ComputerIcon, {}));
      const font = { fontFamily: 'inherit', fontSize: 12, fontWeight: 500 };
      let anchor;
      if (other !== undefined) {
        const onScreen = away ? other.id : 'self';
        // A click on the part on screen, or while a computer opens, is skipped by `choose` and views.select.
        const part = (id, name) => {
          const pressed = id === onScreen;
          return React.createElement('button', { type: 'button', key: id, 'aria-pressed': pressed, 'data-composer-plus-computer-part': id,
            title: pressed ? t('computers.picker', { name }) : t('computers.switchTo', { name }),
            onClick: () => choose(id),
            style: { ...font, flex: '1 1 0', minWidth: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 24, padding: '0 8px', border: 0, borderRadius: 'var(--dsw-radius-sm, 6px)',
              background: pressed ? 'var(--dsw-alias-bg-layer-1, #fff)' : 'transparent', boxShadow: pressed ? 'var(--dsw-elevation-soft, 0 1px 2px rgba(0,0,0,.12))' : 'none',
              color: pressed ? 'var(--dsw-alias-label-primary, inherit)' : 'var(--dsw-alias-label-secondary, inherit)', cursor: pressed ? 'default' : 'pointer', WebkitAppRegion: 'no-drag' } },
            icon, text(name));
        };
        anchor = React.createElement('div', { role: 'group', 'aria-label': t('feature.remoteComputers'), 'aria-busy': busy || undefined, 'data-composer-plus-computer-picker': '', onContextMenu,
          style: { display: 'flex', flex: 1, minWidth: 0, gap: 2, padding: 2, borderRadius: 'var(--dsw-radius-md, 8px)', background: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12))', WebkitAppRegion: 'no-drag' } },
          part('self', t('computers.thisMacShort')), part(other.id, other.name));
      } else {
        const label = away ? t('computers.back') : t('computers.thisMacShort');
        // Away, the visible label is the button's name; the title names the computer on screen.
        anchor = React.createElement('button', { type: 'button', 'aria-label': away ? undefined : t('computers.picker', { name: label }), 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-busy': busy || undefined,
          'data-composer-plus-computer-picker': '', title: away ? t('computers.picker', { name: current?.name ?? '' }) : label,
          onClick: () => { if (open) setOpen(false); else openMenu(); }, onContextMenu,
          style: { ...font, display: 'flex', flex: 1, alignItems: 'center', gap: 6, height: 28, minWidth: 0, padding: '0 8px', borderRadius: 'var(--dsw-radius-md, 8px)', WebkitAppRegion: 'no-drag',
            background: 'var(--dsw-alias-button-elevated-fill, rgba(127,127,127,.12))', border: '.5px solid var(--dsw-alias-border-l3, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', cursor: 'pointer', textAlign: 'left' } },
          icon, text(label, true),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement('span', { style: { display: 'inline-flex', flex: 'none' } }, React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })));
      }
      // In the sidebar: New session's side margins (dsh 0.2.2-rc.1: `--dsh-sidebar-paint-inset` + 1 px; before: 2 px) and a
      // gap above it (an empty host has no height).
      return React.createElement('div', { 'data-composer-plus-computers': '', style: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 4, minWidth: 0, margin: floating ? 0 : `0 ${COMPUTER_SIDE} 10px`, WebkitAppRegion: 'no-drag' } },
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: current?.id ?? 'self', onSelect: (id) => choose(id), portal: true, dense: true, anchor }),
        problem === null ? null : React.createElement('span', { role: 'alert', title: problem, style: { fontSize: 11, color: 'var(--dsw-alias-state-warn-label, #b25000)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, problem));
    }
    /** The sidebar host of the picker: its own row right after dsh's brand row, above New session (dsh 0.2.0-rc.2 –
     * 0.2.2-rc.1 draw that row with the CSS-module class `_logoRow`, the brand first). Two names side by side do not fit
     * next to the brand. The rail (collapsed sidebar) has no brand: no picker.
     * ponytail: dsh has no slot here; when its markup changes, the host is not made and the picker does not show. */
    const COMPUTER_HOST = 'data-composer-plus-computer-host';
    function useBrandRowHost() {
      const [host, setHost] = React.useState(null);
      React.useLayoutEffect(() => {
        if (createPortal === undefined || typeof MutationObserver === 'undefined') return undefined;
        const scan = () => {
          const row = document.querySelector('[class*="_logoRow"]');
          const brand = row?.querySelector(':scope > [class*="_brand"]') ?? null;
          let el = document.querySelector(`[${COMPUTER_HOST}]`);
          if (brand === null) { el?.remove(); setHost(null); return; }
          if (el === null || el.previousElementSibling !== row) {
            el ??= document.createElement('div');
            el.setAttribute(COMPUTER_HOST, '');
            el.setAttribute('data-window-drag-recall', '');
            el.style.cssText = 'flex:none;display:flex;flex-direction:column;min-width:0;-webkit-app-region:no-drag';
            row.after(el);
          }
          setHost((prev) => (prev === el ? prev : el));
        };
        scan();
        const unwatch = watchBody(scan);
        return () => { unwatch(); for (const el of document.querySelectorAll(`[${COMPUTER_HOST}]`)) el.remove(); };
      }, []);
      return host;
    }
    /** While a computer fills the window and its page has no picker of its own (`noPicker`), this Mac's picker floats over
     * it in the same place: the top, left and width of the host (it keeps its place under the page; an empty host has no
     * height), or the top left when the sidebar is closed. */
    const COMPUTER_FLOAT = 'data-composer-plus-computer-float';
    function useComputerFloat(on, host) {
      const [float, setFloat] = React.useState(null);
      React.useLayoutEffect(() => {
        if (!on) return undefined;
        const el = document.createElement('div');
        el.setAttribute(COMPUTER_FLOAT, '');
        const place = () => {
          const h = host?.getBoundingClientRect?.();
          // The picker's side margins in the sidebar (`COMPUTER_SIDE`, from the sidebar's variable) stay.
          const side = (parseFloat(globalThis.getComputedStyle?.(host)?.getPropertyValue('--dsh-sidebar-paint-inset')) || 1) + 1;
          const where = h !== undefined && h.width > 0 ? `top:${h.top}px;left:${h.left + side}px;width:${h.width - 2 * side}px` : 'top:calc(var(--dsh-frame-top-clearance,0px) + 8px);left:8px;max-width:240px';
          // Over the views (z-index 40), under dsh's menus (70); a solid back so the label reads over the other page.
          el.style.cssText = `position:fixed;${where};z-index:41;display:flex;flex-direction:column;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-base,#fff);-webkit-app-region:no-drag`;
        };
        place();
        document.body.appendChild(el);
        window.addEventListener('resize', place);
        setFloat(el);
        return () => { window.removeEventListener('resize', place); el.remove(); setFloat(null); };
      }, [on, host]);
      return on ? float : null;
    }
    function SidebarComputerPicker(props) {
      const host = useBrandRowHost();
      const v = React.useSyncExternalStore(props.views.subscribe, props.views.getSnapshot);
      const state = React.useSyncExternalStore(props.computers.subscribe, props.computers.getSnapshot);
      // A computer that is removed or no longer paired: its page closes.
      React.useEffect(() => { props.views.sync(); }, [state]);
      const float = useComputerFloat(v.current !== 'self' && v.noPicker, host);
      const target = float ?? host;
      return target === null ? null : createPortal(React.createElement(ComputerPicker, { ...props, floating: float !== null }), target);
    }
    /** While the page of the computer on screen loads (or shows nothing yet), a spinner and "Connecting to <name>…" fill
     * the window in place of an empty page (a computer that sleeps answers only after the relay's 5 s wait). The picker
     * floats over it and stays usable. The spinner is dsh's own (`StateDot` "ongoing"; dsh stops its motion for
     * prefers-reduced-motion). A page that did not open (`problem`) gets a message with Back to this Mac and Try again. */
    function ComputerLoading({ views, computers, t }) {
      const v = React.useSyncExternalStore(views.subscribe, views.getSnapshot);
      const state = React.useSyncExternalStore(computers.subscribe, computers.getSnapshot);
      const cover = views.cover();
      if (!v.loading && v.problem === undefined || cover === null || createPortal === undefined) return null;
      const name = (state.computers ?? []).find((c) => c.id === v.current)?.name ?? '';
      const style = { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24,
        background: 'var(--dsw-alias-bg-base, #fff)', color: 'var(--dsw-alias-label-secondary, #61666b)', fontSize: 13, textAlign: 'center' };
      if (v.problem === undefined) {
        return createPortal(React.createElement('div', { role: 'status', 'data-composer-plus-computer-loading': v.current, style },
          primitives.StateDot === undefined ? null : React.createElement(primitives.StateDot, { state: 'ongoing', size: 28 }),
          React.createElement('span', null, t('computers.connecting', { name }))), cover);
      }
      // The relay's own words when it said why; else the computer's name and the wait. The relay says `failed` for each
      // error of that Mac (asleep, Tailscale off, a wrong port, its dsh closed): its hint and the general one. The cover
      // lets clicks through to the page; the message takes them. Back to this Mac gets the focus (from the page).
      const relay = v.problem === 'unreachable';
      const title = relay ? t('computers.relay.unreachable') : t('computers.notOpened', { name });
      const hints = relay ? [t('computers.relay.unreachableHint'), t('computers.notOpenedHint')] : [v.problem === 'pin' ? t('computers.error.pin') : t('computers.notOpenedHint')];
      const button = (attr, variant, onClick, label, autoFocus) => React.createElement(primitives.Button ?? 'button', { type: 'button', variant, [attr]: '', onClick, autoFocus }, label);
      return createPortal(React.createElement('div', { role: 'alert', 'data-composer-plus-computer-problem': v.problem, style: { ...style, pointerEvents: 'auto' } },
        React.createElement('strong', { style: { fontSize: 15, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' } }, title),
        ...hints.map((h) => React.createElement('span', { style: { maxWidth: 440 } }, h)),
        React.createElement('div', { style: { display: 'flex', gap: 8, marginTop: 8 } },
          button('data-composer-plus-computer-return', 'primary', () => views.select('self'), t('computers.back'), true),
          button('data-composer-plus-computer-retry', 'outline', () => views.retry(), t('computers.relay.retry')))), cover);
    }
    /** The right-click menu of the other Mac's page (`views` state `menu`): dsh's own menu at the pointer, over the page.
     * Esc and a click in this page close it (dsh's Menu); a click in the other Mac's page closes it too (`views`). */
    function ComputerEditMenu({ views, t }) {
      const m = React.useSyncExternalStore(views.subscribe, views.getSnapshot).menu;
      if (primitives.Menu === undefined) return null;
      return pointMenu(m, {
        open: m !== null, autoFocus: true, dense: true,
        items: (m?.items ?? []).map((x, i) => (x === null ? { type: 'separator', id: `sep${i}` } : { id: x[0], label: t(`computers.edit.${x[0]}`), disabled: !x[1] })),
        onClose: () => views.closeMenu(),
        onSelect: (id) => views.edit(id),
      });
    }
    /** Add a computer: paste the other Mac's link and give it a name; the dialog waits until someone clicks Approve there. */
    function createAddComputer() {
      let state = { open: false, link: '', name: '', named: false, waiting: false, error: undefined };
      const listeners = new Set();
      const set = (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn(); };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        open: () => { if (!state.open) set({ open: true, link: '', name: '', named: false, error: undefined }); },
        // Until the user types a name, the name follows the link's Mac name.
        setLink: (link) => set({ link, error: undefined, ...(state.named ? {} : { name: linkName(link, true) }) }),
        setName: (name) => set({ name, named: true, error: undefined }),
        async submit(computers) {
          if (state.waiting || state.link.trim() === '' || computerNameProblem(state.name, computers.getSnapshot()) !== undefined) return;
          set({ waiting: true, error: undefined });
          const r = await computers.add(state.link, state.name);
          if (r.skipped) { set({ waiting: false }); return; }
          if (r.error !== undefined) { set({ waiting: false, error: r.error === 'cancelled' ? undefined : r.error }); return; }
          set({ waiting: false, open: false, link: '', name: '', named: false });
        },
        close(computers) { if (state.waiting) computers.cancelAdd(); set({ open: false, link: '', name: '', named: false, error: undefined }); },
      };
    }
    /** The other Mac's name from its pairing link (its `mac`, else its address, or '' with `macOnly`). */
    const linkName = (link, macOnly = false) => { try { const q = new URL(String(link).trim()).searchParams; return q.get('mac') || (macOnly ? '' : q.get('host')) || ''; } catch { return ''; } };
    function AddComputerDialog({ addComputer, computers, t }) {
      const state = React.useSyncExternalStore(addComputer.subscribe, addComputer.getSnapshot);
      const view = React.useSyncExternalStore(computers.subscribe, computers.getSnapshot);
      if (!state.open || primitives.Modal === undefined) return null;
      const submit = () => { addComputer.submit(computers); };
      const nameProblem = computerNameProblem(state.name, view);
      const field = { width: '100%', boxSizing: 'border-box', padding: 8, borderRadius: 8, border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit', fontSize: 13 };
      return React.createElement(primitives.Modal, {
        open: true, title: t('computers.addTitle'), closeLabel: t('computers.close'), description: t('computers.addHelp'),
        onClose: () => addComputer.close(computers),
        footer: React.createElement('div', { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' } },
          React.createElement(primitives.Button, { variant: 'outline', onClick: () => addComputer.close(computers) }, t(state.waiting ? 'computers.cancel' : 'computers.close')),
          React.createElement(primitives.Button, { variant: 'primary', disabled: state.waiting || state.link.trim() === '' || nameProblem !== undefined, 'aria-busy': state.waiting, 'data-composer-plus-computer-connect': '', onClick: submit }, t('computers.connect'))),
      },
      React.createElement('div', { 'data-composer-plus-add-computer': '', style: { display: 'flex', flexDirection: 'column', gap: 8 } },
        React.createElement('textarea', { value: state.link, rows: 3, disabled: state.waiting, 'aria-label': t('computers.linkLabel'), placeholder: 'dsh-computer://pair?…', spellCheck: false,
          onChange: (e) => addComputer.setLink(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } },
          style: { ...field, resize: 'vertical', fontFamily: 'var(--dsw-font-mono, monospace)', fontSize: 12 } }),
        React.createElement('label', { style: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 } }, t('computers.nameLabel'),
          React.createElement('input', { value: state.name, disabled: state.waiting, maxLength: 64, 'aria-label': t('computers.nameLabel'), 'aria-invalid': state.name.trim() !== '' && nameProblem !== undefined || undefined,
            'data-composer-plus-computer-name': '', placeholder: t('computers.namePlaceholder'),
            onChange: (e) => addComputer.setName(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }, style: field })),
        React.createElement('div', { style: { fontSize: 12, color: state.name.trim() !== '' && nameProblem === 'name-taken' ? 'var(--dsw-alias-state-warn-label, #b25000)' : 'var(--dsw-alias-label-secondary)' } },
          state.name.trim() !== '' && nameProblem === 'name-taken' ? t('computers.error.name-taken') : t('computers.nameHelp')),
        state.waiting ? React.createElement('div', { role: 'status', style: { fontSize: 13 } }, t('computers.waiting', { name: state.name.trim() || linkName(state.link) || view.adding?.name || '' })) : null,
        state.error === undefined ? null : React.createElement('div', { role: 'alert', style: { fontSize: 13, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, computerError(t, state.error))));
    }
    /** Settings → Remote computers: the computers that this Mac opens, and "Let other computers open this Mac". */
    function ComputersPanel({ computers, addComputer, t }) {
      const state = React.useSyncExternalStore(computers.subscribe, computers.getSnapshot);
      const [renaming, setRenaming] = React.useState(null); // { id, name }
      const [copied, setCopied] = React.useState(false);
      React.useEffect(() => { computers.refresh(); }, []);
      // A waiting request or a fresh link: ask the Host again every 2 s while this panel shows.
      const watching = state.accept?.code !== null && state.accept?.code !== undefined || (state.accept?.pending?.length ?? 0) > 0;
      React.useEffect(() => { if (!watching) return undefined; const timer = setInterval(() => { if (pageShown()) computers.refresh(); }, 2000); return () => clearInterval(timer); }, [watching]);
      if (state.on !== true) return null;
      const small = { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-secondary)' };
      const btn = (label, onClick, extra = {}) => React.createElement(primitives.Button, { variant: 'outline', size: 'small', onClick, ...extra }, label);
      const list = state.computers ?? [];
      const accept = state.accept ?? {};
      return React.createElement('div', { 'data-composer-plus-computers-panel': '', style: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 } },
        React.createElement('div', null,
          React.createElement('div', { style: { fontSize: 13, fontWeight: 500 } }, t('computers.mine')),
          list.length === 0 ? React.createElement('div', { style: small }, t('computers.none')) : null,
          ...list.map((c) => React.createElement('div', { key: c.id, 'data-composer-plus-computer': c.id, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' } },
            React.createElement(ComputerIcon, {}),
            renaming?.id === c.id
              ? React.createElement('div', { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 } },
                React.createElement('input', { value: renaming.name, autoFocus: true, 'aria-label': t('computers.rename'), maxLength: 64,
                  'aria-invalid': computerNameProblem(renaming.name, state, c.id) !== undefined || undefined,
                  onChange: (e) => setRenaming({ id: c.id, name: e.target.value }),
                  // A computer always has a name of its own: an empty or a taken name is not sent.
                  onKeyDown: (e) => { if (e.key === 'Enter') { if (computerNameProblem(renaming.name, state, c.id) === undefined) { computers.rename(c.id, renaming.name); setRenaming(null); } } else if (e.key === 'Escape') { e.stopPropagation(); setRenaming(null); } },
                  style: { minWidth: 0, fontSize: 13, padding: '2px 6px', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit' } }),
                computerNameProblem(renaming.name, state, c.id) === 'name-taken' ? React.createElement('span', { role: 'alert', style: { ...small, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('computers.error.name-taken')) : null)
              : React.createElement('div', { style: { flex: 1, minWidth: 0 } },
                React.createElement('div', { style: { fontSize: 13 } }, c.name),
                React.createElement('div', { style: small }, [c.label !== null ? c.mac : null, `${c.host}:${c.port}`].filter(Boolean).join(' · '),
                  c.state === 'ok' ? null : React.createElement('span', { style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginLeft: 6 } }, t(c.state === 'pin' ? 'computers.pinHint' : 'computers.unpairedHint'))),
                c.duplicate === true ? React.createElement('div', { 'data-composer-plus-computer-duplicate': '', style: { ...small, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('computers.duplicateHint')) : null),
            btn(t('computers.rename'), () => setRenaming({ id: c.id, name: c.name }), { disabled: computers.isBusy(`item:${c.id}`) }),
            btn(t('computers.remove'), () => { computers.remove(c.id); }, { disabled: computers.isBusy(`item:${c.id}`) }))),
          React.createElement('div', { style: { marginTop: 6 } }, btn(t('computers.add'), () => addComputer.open()))),
        React.createElement('div', { style: { borderTop: '.5px solid var(--dsw-alias-border-l2)', paddingTop: 12 } },
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 } },
            React.createElement('div', null,
              React.createElement('div', { style: { fontSize: 13, fontWeight: 500 } }, t('computers.accept')),
              React.createElement('div', { style: small }, t('computers.acceptHelp'))),
            React.createElement(primitives.Switch, { checked: accept.on === true, label: t('computers.accept'), disabled: computers.isBusy('accept'), onChange: (on) => { computers.setAccept(on); } })),
          accept.on === true && accept.error !== undefined ? React.createElement('div', { role: 'alert', style: { ...small, color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 6 } }, t('computers.acceptDown', { error: accept.error })) : null,
          accept.running === true ? React.createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 } },
            React.createElement('div', { style: small }, t('computers.address', { address: `${accept.address}:${accept.port}` })),
            accept.code === null
              ? React.createElement('div', null, btn(t('computers.makeLink'), () => { computers.newCode(); }, { disabled: computers.isBusy('code') }))
              : React.createElement('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                React.createElement('input', { readOnly: true, value: accept.code.payload, 'aria-label': t('computers.linkLabel'), onFocus: (e) => e.target.select(),
                  style: { flex: 1, minWidth: 0, fontSize: 11, fontFamily: 'var(--dsw-font-mono, monospace)', padding: '4px 6px', borderRadius: 6, border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'inherit' } }),
                btn(t(copied ? 'computers.copied' : 'computers.copy'), async () => { setCopied(await copyText(accept.code.payload)); setTimeout(() => setCopied(false), 1500); }),
                React.createElement('span', { style: small }, t('computers.linkTime'))),
            ...(accept.pending ?? []).map((p) => React.createElement('div', { key: p.id, role: 'alert', 'data-composer-plus-computer-request': p.id, style: { display: 'flex', alignItems: 'center', gap: 8, padding: 8, borderRadius: 8, background: 'var(--dsw-alias-bg-module-platform, transparent)' } },
              React.createElement('div', { style: { flex: 1, fontSize: 13 } }, t('computers.request', { name: p.name })),
              btn(t('computers.deny'), () => { computers.answer(p.id, false); }, { disabled: computers.isBusy(`request:${p.id}`) }),
              React.createElement(primitives.Button, { variant: 'primary', size: 'small', disabled: computers.isBusy(`request:${p.id}`), onClick: () => { computers.answer(p.id, true); } }, t('computers.approve')))),
            accept.last !== null && accept.last !== undefined ? React.createElement('div', { style: small }, t(`computers.last.${['approved', 'denied', 'expired', 'cancelled'].includes(accept.last.result) ? accept.last.result : 'cancelled'}`, { name: accept.last.name })) : null,
            React.createElement('div', { style: { fontSize: 13, fontWeight: 500, marginTop: 4 } }, t('computers.openers')),
            (accept.devices ?? []).length === 0 ? React.createElement('div', { style: small }, t('computers.noOpeners')) : null,
            ...(accept.devices ?? []).map((d) => React.createElement('div', { key: d.id, style: { display: 'flex', alignItems: 'center', gap: 8 } },
              React.createElement('div', { style: { flex: 1, fontSize: 13 } }, d.name, React.createElement('span', { style: { ...small, marginLeft: 6 } }, d.connections > 0 ? t('computers.connected') : d.lastSeenAt ? t('computers.lastSeen', { time: new Date(d.lastSeenAt).toLocaleString() }) : '')),
              btn(t('computers.remove'), () => { computers.revoke(d.id); }, { disabled: computers.isBusy(`request:${d.id}`) })))) : null),
        state.error !== undefined ? React.createElement('div', { role: 'alert', style: { ...small, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, computerError(t, state.error)) : null);
    }

    /** Branch per chat (client half). The Host half (`WORKTREES_ROUTE`) reads the chat's branch and worktrees, and starts a
     * new chat on a new branch in its own worktree. The New chat mode of each chat is kept here, so that the chip and the
     * send hook agree: no entry is 'current', else 'new' (the next send makes a branch) or 'busy' (the Host makes it now). */
    const WORKTREES_ROUTE = '/api/composer-plus.worktrees';
    const branchModes = new Map();
    const branchListeners = new Set();
    const branchModeOf = (sessionId) => branchModes.get(sessionId) ?? 'current';
    const subscribeBranchModes = (fn) => { branchListeners.add(fn); return () => { branchListeners.delete(fn); }; };
    const setBranchMode = (sessionId, mode) => {
      if (mode === 'current') branchModes.delete(sessionId); else branchModes.set(sessionId, mode);
      for (const fn of [...branchListeners]) fn();
    };
    /** The user's choice in the chip menu. While the Host makes this chat's branch, the choice cannot change. */
    const chooseBranchMode = (sessionId, mode) => { if (branchModeOf(sessionId) !== 'busy') setBranchMode(sessionId, mode); };
    /** The Host's own reason (`{ error }`); an older Host half (404) asks for a restart. A network failure or a bare HTTP
     * status (see `hostJson`) gets the short text of `key`. */
    const worktreeError = (error, t, key) => {
      const text = String(error?.message ?? '');
      if (text === 'restart') return t('worktree.restart');
      return error instanceof TypeError || text === '' || /^HTTP \d+$/.test(text) ? t(key) : text;
    };
    /** Per chat: the composer's deps whose `defaultSink` is wrapped, the original sink and the wrapper, and the composer
     * (`shell`) whose `beginSubmit` is wrapped (`own`: it had its own before). */
    const branchSinks = new Map();
    function restoreBranchSink(sessionId) {
      const entry = branchSinks.get(sessionId);
      if (entry === undefined) return;
      branchSinks.delete(sessionId);
      // A sink that another plugin wrapped after us stays: our wrapper then sends through to the original (see below).
      if (entry.deps.defaultSink === entry.sink) entry.deps.defaultSink = entry.original;
      if (entry.submit === undefined || entry.shell.beginSubmit !== entry.submit) return;
      if (entry.own) entry.shell.beginSubmit = entry.begin; else delete entry.shell.beginSubmit;
    }
    /** While "New branch" is chosen, the chat's composer send goes to the Host: it makes the branch and its worktree and
     * starts a new chat there with the text and the attachments, which then opens. While the Host works, the composer is
     * blocked (`block`: dsh's composer block, the input cannot take text). One wrapper per composer; one start per chat.
     * `/plan <message>` (Shift+Tab) is dsh's plan command, which does not go through the sink: its submit is wrapped too, and
     * the new chat starts in plan mode. The Host also starts it in plan mode when this chat is in plan mode.
     * ponytail: `deps.defaultSink` and `beginSubmit` are dsh-internal (SessionInputShell, 0.2.0 and 0.2.1); without the sink
     * "New branch" is not offered, without `beginSubmit` a `/plan` message stays in this chat. */
    function installBranchSink(sessionId, shell, { start, serialize, release, block, open, t }) {
      const deps = shell?.deps;
      if (typeof deps?.defaultSink !== 'function' || branchSinks.get(sessionId)?.deps === deps) return;
      restoreBranchSink(sessionId); // dsh made a new composer for this chat
      const original = deps.defaultSink;
      // One start: `parts()` gives the attachments in dsh's wire form (images as base64, files as this chat's upload
      // receipts); `done()` runs after the start. `plan`: a `/plan` command submit (the new chat starts in plan mode).
      const run = async (text, parts, plan, done) => {
        if (branchModeOf(sessionId) === 'busy') return { kind: 'error', text: t('worktree.busy') };
        setBranchMode(sessionId, 'busy');
        block(sessionId, t('worktree.creating'));
        let data;
        try {
          data = await start(sessionId, text, await parts(), plan);
          if (typeof data?.sessionId !== 'string') throw new Error(''); // no new chat: the short text
        } catch (error) {
          // Only this send set 'busy'. With the wrapper still in place the user can send again; after a switch-off it is gone.
          // dsh puts the text and the attachments back in the composer.
          block(sessionId, undefined);
          setBranchMode(sessionId, branchSinks.get(sessionId)?.sink === sink ? 'new' : 'current');
          return { kind: 'error', text: worktreeError(error, t, 'worktree.failed') };
        }
        block(sessionId, undefined);
        done();
        restoreBranchSink(sessionId);
        setBranchMode(sessionId, 'current'); // only this send set 'busy', and the menu cannot change it meanwhile
        // dsh clears the sent draft only when this answer settles while this composer is open: a `/plan …` submit (every
        // version) and, from dsh 0.2.2, a plain send too. A chat switch before that drops the answer, so the sent text stays
        // as this New chat's draft, and dsh shows it again in the next New chat of the project. Open the new chat after that.
        setTimeout(() => open(data.sessionId), 0);
        return { kind: 'success' };
      };
      // `rest`: dsh 0.2.2 adds `accept` (the Host took the message); a send that is not ours keeps it.
      const sink = async (text, attachmentIds, mode, signal, ...rest) => {
        if (branchSinks.get(sessionId)?.sink !== sink) return original(text, attachmentIds, mode, signal, ...rest); // restored meanwhile
        const ids = attachmentIds ?? [];
        if (text === '' && ids.length === 0) return original(text, ids, mode, signal, ...rest);
        // The new chat has its own copies: the drafts of this composer go (dsh does this itself after its own send).
        return run(text, async () => (ids.length === 0 ? [] : serialize(ids)), false, () => { for (const id of ids) release(id); });
      };
      // dsh's command submit: `/plan` with a message or attachments starts the new chat instead (dsh gives the attachments
      // in wire form and frees them after a success). `/plan off`, a bare `/plan` and other commands act on this chat.
      const begin = shell.beginSubmit;
      const own = Object.hasOwn(shell, 'beginSubmit');
      const submit = typeof begin !== 'function' ? undefined : function (attempt, claim, args) {
        if (branchSinks.get(sessionId)?.submit !== submit || claim?.name !== 'plan' || String(args ?? '').trim() === 'off') return begin.call(this, attempt, claim, args);
        return begin.call(this, attempt, { ...claim, submit: (rest, actx, attachments = []) => {
          const text = String(rest ?? '').trim();
          return text === '' && attachments.length === 0 ? claim.submit(rest, actx, attachments) : run(text, async () => attachments, true, () => {});
        } }, args);
      };
      deps.defaultSink = sink;
      if (submit !== undefined) shell.beginSubmit = submit;
      branchSinks.set(sessionId, { deps, original, sink, shell, begin, own, submit });
    }
    /** "⑂ main · 3 changes · ↑2 ↓1": parts that are zero are left out; "not pushed" when the branch has no upstream. */
    // The Host names a detached HEAD `(abc1234)`; a worktree without a branch has none.
    const isDetached = (branch) => branch == null || branch === 'HEAD' || /^\(.*\)$/.test(branch);
    const branchName = (branch, t) => (branch == null || branch === 'HEAD' ? t('worktree.detached') : branch);
    function branchDetail(info, t) {
      if (typeof info.changes !== 'number') return ''; // the Host could not read this worktree's status
      const parts = [];
      if (info.changes > 0) parts.push(info.changes === 1 ? t('worktree.oneChange') : t('worktree.changes', { count: String(info.changes) }));
      if (!info.upstream) { if (!isDetached(info.branch)) parts.push(t('worktree.notPushed')); } // a detached HEAD is not a branch to push
      else {
        const arrows = [info.ahead > 0 ? `↑${info.ahead}` : '', info.behind > 0 ? `↓${info.behind}` : ''].filter(Boolean).join(' ');
        if (arrows !== '') parts.push(arrows);
      }
      return parts.join(' · ');
    }
    const branchLabel = (info, t) => [`⑂ ${branchName(info.branch, t)}`, branchDetail(info, t)].filter(Boolean).join(' · ');
    /** The Host's branch facts of a chat (`list`: with its worktrees); the newest read wins. Undefined while the first read
     * runs; null outside a repository, after an error and with an older Host half. A new `tick` reads again. */
    function useWorktreeInfo(sessionId, list, tick = 0) {
      const [state, setState] = React.useState(null);
      const seq = React.useRef(0);
      React.useEffect(() => {
        const mine = ++seq.current;
        hostJson(`${WORKTREES_ROUTE}?${new URLSearchParams({ sessionId, ...(list ? { list: '1' } : {}) })}`)
          .then((data) => (data?.repo === true ? data : null), () => null)
          .then((data) => { if (mine === seq.current) setState({ sessionId, data }); });
      }, [sessionId, tick]);
      return state?.sessionId === sessionId ? state.data : undefined;
    }
    /** dsh's sidebar grouping, from its own saved view. */
    const sidebarGroupBy = () => { try { return JSON.parse(localStorage.getItem('dsh.workspace.view.v5'))?.groupBy; } catch { return undefined; } };
    // dsh's hero project chip and header pills: 13/12 px labels, small radius, hover background.
    const WORKTREE_CSS = '.cp-branch{display:inline-flex;align-items:center;min-width:0;max-width:240px;min-height:28px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm,6px);'
      + 'background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;white-space:nowrap;cursor:pointer}'
      + '.cp-branch>span{min-width:0;overflow:hidden;text-overflow:ellipsis}'
      + '.cp-branch:not(:disabled):hover,.cp-branch[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover)}'
      + '.cp-branch:disabled,span.cp-branch{cursor:default}span.cp-branch:hover{background:none}'
      + '.cp-branch:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:-2px}'
      + '.cp-branch-status{min-height:24px;max-width:320px;font-size:12px;color:var(--dsw-alias-label-tertiary)}';
    /** The New chat chip looks like dsh's project and mode buttons next to it (`_workspace`, `_seat`: 13 px, weight 500,
     * primary label, 16 px icon, 12 px caption chevron) and sits between them.
     * ponytail: dsh has no slot between the project and the mode button; `conversation.hero.options` is right-aligned after
     * the mode. This style exists only while the chip shows: CSS `order` on dsh's hashed `_heroWorkspaceRow` row puts the
     * project button (`_workspace`) first and the options box (`_heroOptions`, other plugins' hero options move with it)
     * second, before the mode. If dsh renames these classes, the chip stays at the right end of the row. */
    const BRANCH_CHIP_CSS = '.cp-branch-chip{gap:4px;color:var(--dsw-alias-label-primary);font-weight:500}'
      + '.cp-branch-chip:disabled{color:var(--dsw-alias-label-quaternary)}.cp-branch-chip>svg{flex:none}'
      + '.cp-branch-chip>.cp-branch-chevron{color:var(--dsw-alias-label-caption)}'
      + '[class*="_heroWorkspaceRow"]:has(>[class*="_heroOptions"] [data-composer-plus-new-branch-chip])>button[class*="_workspace"]{order:-2}'
      + '[class*="_heroWorkspaceRow"]>[class*="_heroOptions"]:has([data-composer-plus-new-branch-chip]){order:-1;margin-left:0}'
      // The chip's menu (up to 20 worktrees) stops at 360 px and scrolls; a lower window keeps dsh's own viewport limit.
      // dsh's Menu scrolls its rows (`_scrollable ._viewport{overflow-y:auto}`); `[role=menu]` outranks its `_scrollable` max-height.
      + '[role=menu].cp-branch-menu{max-height:min(360px,calc(100vh - 12px - max(12px,var(--dsh-frame-overlay-top,12px))))}';
    /** "⑂ <branch>" between the project and the mode button on the New chat screen (dsh 0.2.1+): start on the current
     * branch, on a new branch (the AI names it), or open another worktree of the repository. */
    function BranchChip({ sessionId, canBranch, ensureSink, openWorktree, viewT, t }) {
      const mode = React.useSyncExternalStore(subscribeBranchModes, () => branchModeOf(sessionId));
      const info = useWorktreeInfo(sessionId, true);
      const [open, setOpen] = React.useState(false);
      // "New branch" is the default in the main folder of a repository with a commit (the Host refuses a worktree, a
      // submodule and a repository without a commit). Once per chat on this screen: the user can still choose the current
      // branch. A layout effect, so that the chip does not show the branch name first.
      const defaulted = React.useRef(undefined);
      React.useLayoutEffect(() => {
        if (!info || defaulted.current === sessionId) return;
        defaulted.current = sessionId;
        if (info.root != null && !info.worktree && info.hasCommit !== false && canBranch()) chooseBranchMode(sessionId, 'new');
      }, [sessionId, info]);
      // dsh can make a new composer for this chat (for example after it was closed): wrap that one too.
      React.useEffect(() => { if (mode === 'new') ensureSink(); }, [sessionId, mode]);
      // The chip goes when the chat leaves the New chat screen (a slash command started it, another project or chat was
      // opened): its next message must not start a branch that the user no longer sees chosen. A running start stays.
      React.useEffect(() => () => { if (branchModeOf(sessionId) === 'new') chooseBranchMode(sessionId, 'current'); }, [sessionId]);
      if (!info) return null;
      const name = branchName(info.branch, t);
      const label = mode === 'busy' ? t('worktree.creating') : mode === 'new' ? t('worktree.new') : name;
      const others = (info.worktrees ?? []).filter((w) => !w.current);
      const muted = { display: 'block', fontSize: 11, lineHeight: '15px', color: 'var(--dsw-alias-label-tertiary)' };
      // A menu row with a muted second line (dsh's Menu draws any node as the label).
      const row = (attrs, main, hint) => React.createElement('span', attrs, main, hint ? React.createElement('span', { style: muted }, hint) : null);
      const items = [
        { id: 'current', label: t('worktree.current', { branch: name }) },
        ...(canBranch() ? [{ id: 'new', label: row({ 'data-composer-plus-branch-new': '' }, t('worktree.new'), t('worktree.newHint')) }] : []),
        ...(others.length === 0 ? [] : [{ type: 'separator', id: 'worktrees' }, ...others.map((w) => ({ id: `wt:${w.path}`,
          label: row({ 'data-composer-plus-branch-item': w.path, title: w.path }, `⑂ ${branchName(w.branch, t)}`, branchDetail(w, t)) }))]),
        ...(sidebarGroupBy() === 'workspace-tree' ? [] : [{ type: 'separator', id: 'hint' }, { type: 'label', id: 'tree-hint',
          text: React.createElement('span', { 'data-composer-plus-branch-hint': '', style: { whiteSpace: 'normal' } },
            t('worktree.treeHint', { view: viewT('viewOptions.label'), tree: viewT('groupBy.workspaceTree') })) }]),
      ];
      const select = (id) => {
        setOpen(false);
        if (id === 'current' || id === 'new') chooseBranchMode(sessionId, id);
        else if (id.startsWith('wt:')) openWorktree(id.slice(3));
      };
      const trigger = React.createElement('button', { type: 'button', className: 'cp-branch cp-branch-chip', 'data-composer-plus-new-branch-chip': mode, disabled: mode === 'busy',
        'aria-busy': mode === 'busy', 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': `${t('worktree.chip')}: ${label}`, title: info.top ?? info.root ?? undefined,
        onClick: () => setOpen((v) => !v) },
        primitives.IconBranchOutlineRegular === undefined ? '⑂' : React.createElement(primitives.IconBranchOutlineRegular, { size: 16 }),
        React.createElement('span', null, label),
        primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, className: 'cp-branch-chevron' }));
      return React.createElement(React.Fragment, null, React.createElement('style', null, WORKTREE_CSS + BRANCH_CHIP_CSS),
        primitives.Menu === undefined ? trigger : React.createElement(primitives.Menu, { open, anchor: trigger, items, selectedId: mode === 'current' ? 'current' : 'new',
          portal: true, align: 'start', listClassName: 'cp-branch-menu', onClose: () => setOpen(false), onSelect: select }));
    }
    /** The open chat's branch in its header. Read on open, 500 ms after a turn ends and when the window gets the focus.
     * A click opens the Changes page while that feature is on. */
    function BranchStatus({ sessionId, useSessionStatus, useComposerPlusToggles, openChanges, t }) {
      const running = useSessionStatus((snapshot) => snapshot.get(sessionId)?.running === true);
      const changesOn = useComposerPlusToggles((state) => isOn(state, 'changesPanel'));
      const [tick, setTick] = React.useState(0);
      const info = useWorktreeInfo(sessionId, false, tick);
      const wasRunning = React.useRef(running);
      React.useEffect(() => {
        const ended = wasRunning.current && !running;
        wasRunning.current = running;
        if (!ended) return undefined;
        const timer = setTimeout(() => setTick((n) => n + 1), 500);
        return () => clearTimeout(timer);
      }, [running]);
      React.useEffect(() => {
        const onFocus = () => setTick((n) => n + 1);
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
      }, []);
      if (!info) return null;
      const text = branchLabel(info, t);
      const props = { className: 'cp-branch cp-branch-status', 'data-composer-plus-branch-status': info.branch ?? 'HEAD', title: text, 'aria-label': text };
      const body = React.createElement('span', null, text);
      return React.createElement(React.Fragment, null, React.createElement('style', null, WORKTREE_CSS),
        changesOn ? React.createElement('button', { ...props, type: 'button', onClick: openChanges }, body) : React.createElement('span', props, body));
    }

    /** Branches in the workspace tree: the Host makes each branch worktree a project and moves a chat whose agent made a
     * branch. The client asks for a sync when the window gets the focus (at most every 5 s), and when the open chat is
     * archived it asks the Host whether that chat moved; then it opens the copy. */
    const BRANCH_TREE_ROUTE = '/api/composer-plus.branch-tree';
    function watchBranchTree(uiWorkspace, workspaces) {
      let last = 0;
      const sync = () => {
        if (Date.now() - last < 5000) return;
        last = Date.now();
        hostJson(BRANCH_TREE_ROUTE, { sync: true }).catch(() => {});
      };
      window.addEventListener('focus', sync);
      // A newly archived chat that the sidebar shows as the open one may have moved. The store calls this before React
      // draws the list again, so the archived row is still in the page.
      // ponytail: reads dsh's sidebar row (`aria-selected`, 0.2.0-rc.2 and 0.2.1-rc.2); without it the copy is in the branch
      // project but does not open by itself.
      const archivedNow = () => new Set(workspaces.list.getSnapshot()?.archivedSessionIds ?? []);
      let archived = archivedNow();
      const offOpen = workspaces.list.subscribe(() => {
        const now = archivedNow();
        const open = openChatId();
        const moved = open !== undefined && now.has(open) && !archived.has(open) ? open : undefined;
        archived = now;
        if (moved === undefined) return;
        hostJson(`${BRANCH_TREE_ROUTE}?${new URLSearchParams({ moved })}`)
          .then((data) => { if (typeof data?.moved === 'string') uiWorkspace.openSession(data.moved); }, () => {});
      });
      return () => { window.removeEventListener('focus', sync); offOpen(); };
    }
    /** The open chat, from dsh's sidebar: its row has `aria-selected="true"`. */
    const openChatId = () => document.querySelector('[data-row-key^="session:"][aria-selected="true"]')?.getAttribute('data-row-key')?.slice(8);

