
    /** Use the native catalog/fallback chain; another Turkish pack keeps ownership if already installed. */
    // shortcut: native desktop menus and raw provider labels bypass this registry; expand when dsh exposes locale hooks.
    /** Add each language through dsh's native catalog. Our own texts always register; a language another
     * pack already provides keeps that pack's app dictionaries. A failing language is skipped, not fatal. */
    function installLanguages(locale) {
      const offs = [];
      for (const { id, label } of LANGUAGES) {
        const pack = LANGUAGE_PACKS[id];
        const mine = [];
        try {
          if (pack[LOCALE_NS] !== undefined) mine.push(locale.register(LOCALE_NS, id, pack[LOCALE_NS]));
          if (!locale.getLocale().locales.some((l) => l.id.toLowerCase() === id.toLowerCase())) {
            // dsh reads a dictionary at lookup time: while detectNative() runs, our copies answer nothing (probingNative).
            for (const [ns, dict] of Object.entries(pack)) if (ns !== LOCALE_NS) mine.push(locale.register(ns, id, new Proxy(dict, { get: (d, key) => (probingNative ? undefined : d[key]) })));
            mine.push(locale.addLanguage({ id, label, fallback: 'en' }));
          }
          offs.push(...mine);
        } catch (error) {
          for (const off of mine.reverse()) off();
          console.warn('dsh-composer-plus: language %s skipped', id, error);
        }
      }
      return () => { for (const off of offs.reverse()) off(); };
    }

    /** Settings screenshot ids per row (activeProjectsFirst shares the sidebar shot). Served by the Host half from the package. */
    const SHOT_OF = { auditLog: 'auditLog', agentProfiles: 'agentProfiles', diagnostics: 'diagnostics', turnDuration: 'turnDuration', durableJobs: 'durableJobs', loginRunner: 'loginRunner', watchers: 'watchers', pdos: 'pdos', virtualMemory: 'virtualMemory', changesPanel: 'changesPanel', issueReport: 'issueReport', featureIdeas: 'featureIdeas', contentSearch: 'contentSearch', turnRollback: 'turnRollback', deleteChat: 'deleteChat', projectName: 'projectName', projectStatus: 'projectStatus', sessionBranch: 'sessionBranch', markProjectRead: 'markProjectRead', activeProjectsFirst: 'projectStatus', recentProjects: 'recentProjects', collapseProjects: 'collapseProjects', statusOrder: 'statusOrder', notifications: 'notifications', idleSwitch: 'idleSwitch', nextWaiting: 'nextWaiting', optionPicks: 'optionPicks', approveButton: 'approveButton',
      allowForChat: 'allowForChat', rejectNote: 'rejectNote', secretInput: 'secretInput', quoteReply: 'quoteReply', previewQuote: 'previewQuote', sideChat: 'sideChat', diffComments: 'diffComments', continueButton: 'continueButton', resumeAfterRestart: 'resumeAfterRestart', outageResume: 'outageResume', inputHistory: 'inputHistory', planToggle: 'planToggle', keepFocus: 'keepFocus', longPaste: 'longPaste', questionFit: 'questionFit', headerFit: 'headerFit', subagentRunning: 'subagentRunning', windowSize: 'windowSize', codexTheme: 'codexTheme', lightSpinners: 'lightSpinners', uiMotion: 'uiMotion',
      queueReorder: 'queueReorder', queueEdit: 'queueEdit', stopSendFirst: 'stopSendFirst', copyDeeplink: 'copyDeeplink', copyMessageLink: 'copyMessageLink', exportMarkdown: 'exportMarkdown', copyProjectPath: 'copyProjectPath', projectPin: 'projectPin', projectPicker: 'projectPicker', findInChat: 'findInChat', nextPrediction: 'nextPrediction', typingCompletion: 'typingCompletion', promptImprove: 'promptImprove', goalCheck: 'goalCheck', goalContinue: 'goalContinue', projectMemory: 'projectMemory', memoryHistory: 'memoryHistory', memoryExport: 'memoryExport', memorySource: 'memorySource', memoryCopy: 'memoryCopy', memoryStale: 'memoryStale', memoryPerChat: 'memoryPerChat', memorySuggest: 'memorySource', mobileConnect: 'mobileConnect', remoteComputers: 'remoteComputers', autoUpdate: 'autoUpdate', featureFilter: 'featureFilter', categoryFilter: 'categoryFilter', worktreeChats: 'worktreeChats', mergedWorktreeCleanup: 'mergedWorktreeCleanup', branchTree: 'branchTree', defaultWorkspace: 'defaultWorkspace',
      backup: 'backup', autoBackup: 'autoBackup', sessionDoctor: 'sessionDoctor', rescueConsole: 'rescueConsole', protectedFiles: 'protectedFiles', blockedCommands: 'blockedCommands', handoffChat: 'handoffChat', contextBreakdown: 'contextBreakdown', taskBoard: 'taskBoard', assistant: 'assistant', assistantApart: 'assistantApart', assistantChatView: 'assistantChatView', assistantCallouts: 'assistantCallouts', assistantFree: 'assistantFree', assistantNotify: 'assistantNotify', assistantTodos: 'assistantTodos', assistantAutoQueue: 'assistantTodos', assistantReplyCards: 'assistantReplyCards', plannedSteps: 'plannedSteps', advisor: 'advisor', turkishSkill: 'turkishSkill', untangleCodebase: 'untangleCodebase', instructionCheck: 'instructionCheck', lostRuleWarning: 'lostRuleWarning', reviewLock: 'reviewLock', testGate: 'testGate' };
    // Rule: every feature row shows a screenshot. test/shots.test.mjs fails when a FEATURES id has no SHOT_OF entry or shipped image.
    const shotUrl = (id) => `/api/composer-plus.shot?id=${encodeURIComponent(id)}`;
    /** A 64×40 thumbnail. Hover or keyboard focus shows a larger preview; click or Enter opens it full size; Esc, a click
     * outside or the close button closes it without closing Settings. Portaled to <body> so the Settings dialog's
     * overflow and stacking never clip it. */
    function FeatureShot({ id, title, t }) {
      const [mode, setMode] = React.useState('closed'); // closed | peek | open
      const [broken, setBroken] = React.useState(false);
      const [rect, setRect] = React.useState(null);
      const button = React.useRef(null);
      const timer = React.useRef(0);
      React.useEffect(() => () => clearTimeout(timer.current), []);
      React.useEffect(() => {
        if (mode !== 'open') return undefined;
        const onKey = (event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setMode('closed'); button.current?.focus(); } };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
      }, [mode]);
      if (id === undefined || broken) return null;
      const src = shotUrl(id);
      const alt = t('shot.alt', { feature: title });
      const peek = () => { clearTimeout(timer.current); timer.current = setTimeout(() => { if (button.current) { setRect(button.current.getBoundingClientRect()); setMode((m) => (m === 'open' ? m : 'peek')); } }, 120); };
      const unpeek = () => { clearTimeout(timer.current); setMode((m) => (m === 'peek' ? 'closed' : m)); };
      const thumb = React.createElement('button', {
        ref: button, type: 'button', 'data-composer-plus-shot': id, 'aria-label': t('shot.openFeature', { feature: title }), title: t('shot.open'),
        'aria-haspopup': 'dialog', 'aria-expanded': mode === 'open',
        onClick: () => { clearTimeout(timer.current); setMode('open'); },
        onMouseEnter: peek, onMouseLeave: unpeek, onFocus: peek, onBlur: unpeek,
        style: { flexShrink: 0, width: 64, height: 40, padding: 0, borderRadius: 8, overflow: 'hidden', cursor: 'zoom-in',
          border: '.5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.3))', background: 'var(--dsw-alias-bg-module-platform, transparent)' },
      }, React.createElement('img', { src, alt: '', loading: 'lazy', draggable: false, onError: () => setBroken(true),
        style: { display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'left top' } }));
      let layer = null;
      if (mode === 'peek' && rect !== null) {
        const width = Math.min(440, window.innerWidth - 32);
        const left = Math.min(Math.max(16, rect.left), window.innerWidth - width - 16);
        const below = rect.bottom + 8 + 300 < window.innerHeight;
        layer = React.createElement('div', { 'data-composer-plus-shot-preview': id, 'aria-hidden': true, style: {
          position: 'fixed', left, width, zIndex: 2147483000, pointerEvents: 'none', padding: 6, borderRadius: 12,
          ...(below ? { top: rect.bottom + 8 } : { bottom: window.innerHeight - rect.top + 8 }),
          background: 'var(--dsw-specific-input-major, #fff)', boxShadow: 'var(--dsw-shadow-lv2, 0 8px 28px rgba(0,0,0,.18))',
          border: '.5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.3))' } },
          React.createElement('img', { src, alt: '', style: { display: 'block', width: '100%', maxHeight: 300, objectFit: 'contain', borderRadius: 8 } }));
      } else if (mode === 'open') {
        const close = () => { setMode('closed'); button.current?.focus(); };
        layer = React.createElement('div', { role: 'dialog', 'aria-modal': true, 'aria-label': alt, 'data-composer-plus-shot-dialog': id,
          onMouseDown: (event) => { if (event.target === event.currentTarget) close(); },
          style: { position: 'fixed', inset: 0, zIndex: 2147483000, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: 12, padding: 32, background: 'rgba(0,0,0,.62)', cursor: 'zoom-out' } },
          React.createElement('img', { src, alt, onClick: close, style: { maxWidth: 'min(1200px, 100%)', maxHeight: 'calc(100% - 64px)', objectFit: 'contain', borderRadius: 10,
            boxShadow: '0 12px 40px rgba(0,0,0,.35)', background: '#fff' } }),
          React.createElement('div', { style: { display: 'flex', gap: 12, alignItems: 'center', color: '#fff', fontSize: 13 } },
            React.createElement('span', null, title),
            React.createElement('button', { type: 'button', autoFocus: true, onClick: close, style: { cursor: 'pointer', border: 0, borderRadius: 8, padding: '6px 12px',
              background: 'rgba(255,255,255,.9)', color: '#111', font: 'inherit' } }, t('shot.close'))));
      }
      return React.createElement(React.Fragment, null, thumb, layer === null ? null : createPortal === undefined ? layer : createPortal(layer, document.body));
    }
    function LanguageSettings({ form, locale, t }) {
      const preference = React.useSyncExternalStore((fn) => form.subscribe(fn), () => form.getSnapshot());
      const catalog = React.useSyncExternalStore((fn) => locale.subscribe(fn), () => locale.getSnapshot());
      const [open, setOpen] = React.useState(false);
      const [busy, setBusy] = React.useState(false);
      const [failed, setFailed] = React.useState(false);
      const pending = React.useRef(false);
      const selected = preference.value?.preference ?? 'system';
      const items = [{ id: 'system', label: t('language.system') }, ...catalog.locales.map(({ id, label }) => ({ id, label }))];
      const select = async (id) => {
        if (pending.current || !items.some((item) => item.id === id)) return;
        pending.current = true;
        setOpen(false); setBusy(true); setFailed(false);
        try {
          // Native adoption updates the whole app; never persist the automatically resolved system language.
          const ok = await (id === 'system' ? form.unset('preference') : form.set('preference', id));
          setFailed(!ok);
        } catch { setFailed(true); }
        finally { pending.current = false; setBusy(false); }
      };
      return React.createElement('div', { 'data-composer-plus-language': '', style: { padding: '16px 0', borderBottom: '.5px solid var(--dsw-alias-border-l2)' } },
        React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 } },
          React.createElement(FeatureShot, { id: 'language', title: t('language.title'), t }),
          React.createElement('div', { style: { flex: 1, minWidth: 0 } },
            React.createElement('div', { style: { fontSize: 14 } }, t('language.title'), helpLink('language', t('language.title'), catalog.active, t)),
            React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, marginTop: 4 } }, t('language.description'))),
          React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: selected, onSelect: select, align: 'end', portal: true,
            anchor: React.createElement('button', { type: 'button', disabled: busy || preference.status === 'loading', 'aria-label': t('language.title'), 'aria-haspopup': 'menu', 'aria-expanded': open,
              onClick: () => setOpen((value) => !value), style: { display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, height: 30, padding: '0 10px', borderRadius: 'var(--dsw-radius-md, 8px)',
                background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 13, lineHeight: '20px', cursor: 'pointer' } },
              items.find((item) => item.id === selected)?.label ?? selected,
              React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) })),
        failed ? React.createElement('div', { role: 'alert', style: { marginTop: 8 } }, t('language.failed')) : null);
    }
    /** Settings → Allow for this chat → Time limit: how long a grant runs (the Host keeps it; it also ends older grants). */
    function GrantTtl({ t }) {
      const state = React.useSyncExternalStore(subscribeGrants, () => grantTtl);
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => { loadGrants(); }, []);
      const label = (ms) => (ms === null ? t('grantTtl.forever') : formatDuration(ms));
      const items = GRANT_TTLS.map((ms) => ({ id: String(ms), label: label(ms) }));
      const note = state.restart ? t('grantTtl.restart') : state.error !== undefined ? t('grantTtl.failed', { error: state.error }) : null;
      return React.createElement('div', { 'data-composer-plus-grant-ttl': '', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('grantTtl.label')),
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: String(state.ttlMs), portal: true, dense: true,
          onSelect: (id) => { setOpen(false); const ms = id === 'null' ? null : Number(id); if (ms !== state.ttlMs) changeGrantTtl(ms); },
          anchor: React.createElement('button', { type: 'button', disabled: state.busy === true || state.restart === true, 'aria-label': `${t('feature.allowForChat')}: ${t('grantTtl.label')}`, 'aria-haspopup': 'menu', 'aria-expanded': open,
            onClick: () => setOpen(!open),
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 8px', borderRadius: 'var(--dsw-radius-md, 8px)',
              background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' } },
          React.createElement('span', null, label(state.ttlMs)),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }),
        note === null ? null : React.createElement('span', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, note));
    }
    /** Settings → Next message prediction → Model (and Complete while typing → Model): dsh's own model list, read live from
     * the Host each time the row shows and when the menu opens (a provider added in dsh shows at once). The first entry is
     * "dsh default" (dsh's default model); with `followPrediction` it is "Same as Next message prediction" instead, and with
     * `improve` (Improve prompt → Model) it is "Same as the chat's model". */
    const DEFAULT_MODEL = '::dsh-default';
    const modelKey = (m) => JSON.stringify([m.provider, m.model]);
    function PredictionModel({ store, t, followPrediction = false, improve = false, goal = false, advisor = false, assistant = false }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => { store.load(); }, []);
      const catalog = state.catalog;
      const name = (m) => catalog?.groups.find((g) => g.id === m.provider)?.models.find((x) => x.id === m.model)?.name ?? m.model;
      // The entry without an own model: the prediction's model (when dsh still lists it), else dsh's default.
      const inherited = followPrediction && state.fallback && catalog?.groups.some((g) => g.id === state.fallback.provider && g.models.some((m) => m.id === state.fallback.model)) ? state.fallback : catalog?.default;
      const first = advisor ? t('advisor.modelNone') : improve ? t('improve.modelChat') : goal ? t('goalCheck.modelChat')
        : followPrediction
        ? (inherited === undefined ? t('completion.modelSame') : t('completion.modelSameNamed', { model: name(inherited) }))
        : catalog?.default === undefined ? t('prediction.modelDefault') : t('prediction.modelDefaultNamed', { model: name(catalog.default) });
      const items = [{ id: DEFAULT_MODEL, label: first },
        ...(catalog?.groups ?? []).flatMap((g) => [{ type: 'label', id: `label:${g.id}`, text: g.name },
          ...g.models.map((m) => ({ id: modelKey({ provider: g.id, model: m.id }), label: m.name }))])];
      const listed = state.model !== undefined && items.some((i) => i.id === modelKey(state.model));
      const selected = listed ? modelKey(state.model) : DEFAULT_MODEL;
      const label = items.find((i) => i.id === selected)?.label ?? first;
      const choose = (id) => {
        setOpen(false);
        if (id === selected) return;
        if (id === DEFAULT_MODEL) { store.setModel(null); return; }
        const [provider, model] = JSON.parse(id);
        store.setModel({ provider, model });
      };
      return React.createElement('div', { 'data-composer-plus-prediction-model': '', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t(assistant ? 'assistant.model' : 'prediction.model')),
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items, selectedId: selected, onSelect: choose, portal: true, dense: true,
          // Two Model menus on one page: the completion's says whose it is.
          anchor: React.createElement('button', { type: 'button', disabled: state.busy === true, 'aria-label': assistant ? `${t('feature.assistant')}: ${t('assistant.model')}` : advisor ? `${t('feature.advisor')}: ${t('prediction.model')}` : improve ? `${t('feature.promptImprove')}: ${t('prediction.model')}` : goal ? `${t('feature.goalCheck')}: ${t('prediction.model')}` : followPrediction ? `${t('feature.typingCompletion')}: ${t('prediction.model')}` : t('prediction.model'), 'aria-haspopup': 'menu', 'aria-expanded': open,
            onClick: () => { if (!open) store.load(); setOpen(!open); },
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: 320, height: 26, padding: '0 8px', borderRadius: 'var(--dsw-radius-md, 8px)',
              background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' } },
          React.createElement('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }),
        state.model !== undefined && catalog !== undefined && !listed
          ? React.createElement('span', { role: 'status', style: { fontSize: 12, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t(assistant ? 'assistant.modelGone' : advisor ? 'advisor.modelGone' : improve ? 'improve.modelGone' : goal ? 'goalCheck.modelGone' : followPrediction ? 'completion.modelGone' : 'prediction.modelGone', { model: state.model.model })) : null,
        state.error !== undefined ? React.createElement('span', { role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('prediction.modelFailed', { error: state.error })) : null);
    }
    /** The Host's model setting of one feature (the prediction route or the completion route): `{model?, catalog?,
     * fallback?, busy?, error?}`. One model change at a time; a failed change keeps the saved choice and shows the reason.
     * The switch itself goes through `createMobile` (Host switch). `blocked()` true: another store of the same Host
     * settings saves now, so a model change does nothing (rule 7). */
    function createPredictionModel(route = PREDICT_ROUTE_SETTINGS, onSaved = () => {}, blocked = () => false) {
      let state = {};
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); };
      let loading = 0;
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        async load() {
          const mine = ++loading;
          try {
            const response = await fetch(`${route}?catalog=1`);
            const data = await response.json();
            if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
            if (mine === loading && state.busy !== true) set({ model: data.model, catalog: data.catalog, ...(data.fallback ? { fallback: data.fallback } : {}) });
          } catch (error) { if (mine === loading && state.busy !== true) set({ ...state, error: String(error?.message ?? error) }); }
        },
        async setModel(model) {
          if (state.busy === true || blocked()) return; // one change at a time
          const before = state;
          loading += 1; // a load that started earlier must not overwrite this choice
          set({ ...state, model: model ?? undefined, busy: true, error: undefined });
          try {
            const response = await fetch(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model }) });
            const data = await response.json();
            if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
            set({ ...state, model: data.model, busy: false });
            onSaved();
          } catch (error) { set({ ...before, busy: false, error: String(error?.message ?? error) }); }
        },
      };
    }
    const PREDICT_ROUTE_SETTINGS = '/api/composer-plus.predict';
    let createPortal;
    try { createPortal = require('react-dom').createPortal; } catch { createPortal = undefined; }
    /** The composer's Send button (class `<hash>_primary`); the stop button shares it but only while running. */
    function findSend(anchor) {
      const seat = anchor.closest('[data-composer-seat]');
      if (seat === null) return null;
      const buttons = [...seat.querySelectorAll('button')].filter((b) => /(^|\s)\w+_primary(\s|$)/.test(b.className));
      return buttons.length === 0 ? null : buttons[buttons.length - 1];
    }
    /** Latest turn event to resume; a completed turn needs no continuation. */
    function resumeAfter(entries) {
      for (let i = entries.length - 1; i >= 0; i--) {
        const event = entries[i].event;
        if (event.type === 'turn/end') return event.data?.reason?.kind === 'completed' ? null : event.seq;
        if (event.type === 'turn/start') return event.seq;
      }
      return null;
    }
    /** Codex-style resume: when the last turn was stopped or failed, the composer is empty and the chat has
     * history, Send turns into a play button that resumes without a chat message. A normally completed turn keeps dsh's
     * own Send. Send is not a slot, so the play button is portaled into Send's row with Send's own class and
     * Send is hidden meanwhile. Hidden on a blank chat, while running, in subagent views, or as soon as the
     * user types or attaches. With queued messages, dsh 0.4's Send is its own Resume queue button (`resumesQueue`): it stays. */
    function ContinueButton({ useSession, useInput, useTurnEnd, resume, resumesQueue, notify, t }) {
      const afterSeq = typeof useTurnEnd === 'function' ? useTurnEnd((window) => window === undefined ? null : resumeAfter(window.entries)) : null;
      const show = useSession((s) => s !== undefined && !s.blank && !s.running && s.subagent === null && !s.removed) && afterSeq !== null;
      const idle = useInput((s) => s !== undefined && s.phase === 'plain' && s.draft.trim() === '' && s.attachmentIds.length === 0 && !(resumesQueue && s.queue?.length > 0));
      const visible = show && idle && resume !== undefined;
      const anchorRef = React.useRef(null);
      const inFlight = React.useRef(false);
      const [submitting, setSubmitting] = React.useState(false);
      const [host, setHost] = React.useState(null);
      React.useLayoutEffect(() => {
        const send = !visible || anchorRef.current === null || createPortal === undefined ? null : findSend(anchorRef.current);
        if (send === null) { setHost(null); return undefined; }
        send.style.display = 'none';
        setHost({ parent: send.parentElement, className: send.className });
        return () => { send.style.display = ''; };
      }, [visible]);
      const anchor = React.createElement('span', { ref: anchorRef, hidden: true, 'aria-hidden': true });
      if (!visible || host === null) return anchor;
      const onClick = async () => {
        if (inFlight.current) return;
        inFlight.current = true;
        setSubmitting(true);
        try { await resume(afterSeq); }
        catch { notify?.('error', t('continue.failed')); }
        finally { inFlight.current = false; setSubmitting(false); }
      };
      const button = React.createElement('button', {
        type: 'button',
        className: host.className,
        title: t('continue.label'),
        'aria-label': t('continue.label'),
        disabled: submitting,
        'aria-busy': submitting,
        onMouseDown: (event) => event.preventDefault(),
        onClick,
      }, React.createElement('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true },
        React.createElement('path', { d: 'M4.5 2.6v10.8c0 .8.9 1.3 1.6.8l8-5.4c.6-.4.6-1.2 0-1.6l-8-5.4c-.7-.5-1.6 0-1.6.8Z', fill: 'currentColor' })));
      return React.createElement(React.Fragment, null, anchor, createPortal(button, host.parent));
    }

    /** Next message prediction: the newest turn/end when it is the chat's last turn event and finished normally. */
    function finishedAfter(entries) {
      for (let i = entries.length - 1; i >= 0; i--) {
        const event = entries[i].event;
        if (event.type === 'turn/end') return event.data?.reason?.kind === 'completed' ? event.seq : null;
        if (event.type === 'turn/start') return null;
      }
      return null;
    }
    const PREDICT_ROUTE = '/api/composer-plus.predict';
    const PREDICT_HOST = 'data-composer-plus-prediction';
    /** Codex-style "composer prediction": when a turn finishes, the empty composer shows a guess of your next message in
     * this chat (grey, like dsh's placeholder) with "Tab to accept". Tab puts it in the composer; typing, Esc or a new turn
     * hides it. The Host asks the model chosen in Settings (dsh's default model unless you pick one), once per turn.
     * ponytail: the text sits over dsh's own placeholder (`[data-composer-placeholder]`), which it hides meanwhile; if dsh
     * changes that markup, the prediction is not shown. Upgrade when dsh adds a composer hint slot. */
    function NextPrediction({ sessionId, useSession, useInput, useChat, useTurnEnd, inputActions, predict, optionsGate, t }) {
      const afterSeq = typeof useTurnEnd === 'function' ? useTurnEnd((window) => window === undefined ? null : finishedAfter(window.entries)) : null;
      const root = useSession((s) => s !== undefined && !s.blank && !s.running && s.subagent === null && !s.removed);
      const empty = useInput((s) => s !== undefined && s.phase === 'plain' && s.draft === '' && s.attachmentIds.length === 0);
      // Option picks offers buttons under the answer: no guess (and no model call) then. The version re-reads the chat after
      // a pick, a rollback or the switch.
      React.useSyncExternalStore(optionsGate?.subscribe ?? noSubscribe, () => optionsGate?.version() ?? 0);
      const options = typeof useChat === 'function' && optionsGate !== undefined ? useChat((chat) => optionsGate.offers(sessionId, chat)) : false;
      const [guess, setGuess] = React.useState(null); // { afterSeq, text }
      const [dismissed, setDismissed] = React.useState(null); // afterSeq the user waved away with Esc
      const [host, setHost] = React.useState(null);
      const anchorRef = React.useRef(null);
      const asked = React.useRef(null); // `${sessionId}:${afterSeq}` asked already: one call per finished turn
      const wanted = root && afterSeq !== null && predict !== undefined && !options;
      React.useEffect(() => {
        if (!wanted) return undefined;
        const key = `${sessionId}:${afterSeq}`;
        if (asked.current === key) return undefined;
        asked.current = key;
        // A late answer for an older turn never shows: `text` below checks its afterSeq.
        predict(afterSeq).then((text) => { if (typeof text === 'string' && text !== '') setGuess({ afterSeq, text }); }, () => {});
        return undefined;
      }, [wanted, sessionId, afterSeq]);
      const text = wanted && empty && guess !== null && guess.afterSeq === afterSeq && dismissed !== afterSeq ? guess.text : null;
      const accept = React.useRef(null);
      accept.current = text === null || inputActions === undefined ? null : () => { inputActions.setDraft(text); };
      // The prediction goes where dsh shows its placeholder; dsh's placeholder hides while it shows.
      React.useLayoutEffect(() => {
        const seat = text === null || anchorRef.current === null || createPortal === undefined ? null : anchorRef.current.closest('[data-composer-seat]');
        const placeholder = seat?.querySelector('[data-composer-placeholder]') ?? null;
        if (placeholder === null) { setHost(null); return undefined; }
        const box = document.createElement('div');
        box.setAttribute(PREDICT_HOST, '');
        box.setAttribute('aria-hidden', 'true');
        box.className = placeholder.className;
        box.style.whiteSpace = 'normal';
        placeholder.style.visibility = 'hidden';
        placeholder.after(box);
        setHost(box);
        return () => { box.remove(); placeholder.style.visibility = ''; };
      }, [text !== null]);
      // Tab accepts, Esc hides: on the composer only, before dsh's own keys; an open / or @ menu keeps them.
      React.useEffect(() => {
        if (text === null) return undefined;
        const seat = anchorRef.current?.closest('[data-composer-seat]') ?? null;
        if (seat === null) return undefined;
        const onKeyDown = (event) => {
          if (event.key !== 'Tab' && event.key !== 'Escape') return;
          if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.keyCode === 229) return;
          const input = event.target instanceof Element ? event.target.closest('[data-composer-input]') : null;
          if (input === null || input.closest('[data-composer-seat]') !== seat || seat.querySelector('[data-trigger-menu]') !== null) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.key === 'Escape') { setDismissed(afterSeq); return; }
          accept.current?.();
        };
        seat.addEventListener('keydown', onKeyDown, true);
        return () => seat.removeEventListener('keydown', onKeyDown, true);
      }, [text, afterSeq]);
      const anchor = React.createElement('span', { ref: anchorRef, hidden: true, 'aria-hidden': true });
      if (text === null || host === null) return anchor;
      // Screen readers hear it once through the status line below; the grey text itself is hidden from them (aria-hidden host).
      return React.createElement(React.Fragment, null, anchor, createPortal(React.createElement(React.Fragment, null,
        // While an IME composes, the draft is still empty: hide the guess, as dsh hides its own placeholder then.
        React.createElement('style', null, `[data-composer-composing] ~ [${PREDICT_HOST}] { visibility: hidden; }`),
        React.createElement('span', null, text),
        React.createElement('span', { style: { marginLeft: 8, padding: '0 6px', borderRadius: 4, fontSize: 11, lineHeight: '16px', border: '.5px solid var(--dsw-alias-border-l3)', color: 'var(--dsw-alias-label-tertiary)', whiteSpace: 'nowrap' } },
          t('prediction.accept'))), host),
        React.createElement('span', { role: 'status', style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } },
          t('prediction.announce', { text })));
    }

    /** Complete while typing: grey text right after the caret shows how the message may go on; Tab adds it, Esc hides it.
     * The Host asks the model of Next message prediction, at each pause while the user types (a newer keystroke cancels the
     * older ask). ponytail: the text goes through dsh's own composer hint (`--dsh-composer-hint`, drawn after the last
     * line), which dsh uses only for a slash command's argument hint; a slash command, a chip or a caret that is not at
     * the end gets no completion. If dsh changes that CSS, nothing shows. Upgrade when dsh adds an inline suggestion API. */
    const COMPLETE_ROUTE = '/api/composer-plus.complete';
    const HINT_VAR = '--dsh-composer-hint';
    const COMPLETE_DELAY = 350; // ms after the last change
    const COMPLETE_MIN = 3; // characters before the first ask
    const COMPLETE_INPUT = 4000; // the Host's limit
    /** The caret is at the very end of the composer and nothing is selected. */
    function caretAtEnd(input) {
      const sel = typeof window.getSelection === 'function' ? window.getSelection() : null;
      if (sel === null || sel.rangeCount === 0 || !sel.isCollapsed || !input.contains(sel.focusNode)) return false;
      const range = document.createRange();
      range.selectNodeContents(input);
      range.setStart(sel.focusNode, sel.focusOffset);
      return range.toString() === '';
    }
    function TypingCompletion({ sessionId, useSession, useInput, inputActions, complete, t }) {
      const usable = useSession((s) => s !== undefined && s.subagent === null && !s.removed);
      const draft = useInput((s) => (s !== undefined && s.phase === 'plain' && (s.occurrences?.length ?? 0) === 0 ? s.draft : null));
      const [guess, setGuess] = React.useState(null); // { sessionId, text, completion }: the answer for the draft `text`
      const [dismissed, setDismissed] = React.useState(null); // `${sessionId}\n${draft}` that Esc or Tab closed
      const [atEnd, setAtEnd] = React.useState(false);
      const anchorRef = React.useRef(null);
      const seatOf = () => anchorRef.current?.closest('[data-composer-seat]') ?? null;
      const inputOf = () => seatOf()?.querySelector('[data-composer-input]') ?? null;
      // The caret also moves without a text change (arrow keys, a click): follow it.
      React.useEffect(() => {
        const check = () => { const input = inputOf(); setAtEnd(input !== null && caretAtEnd(input)); };
        check();
        document.addEventListener('selectionchange', check);
        return () => document.removeEventListener('selectionchange', check);
      }, []);
      const closed = `${sessionId}\n${draft}`;
      const wanted = usable && atEnd && complete !== undefined && typeof draft === 'string' && draft.trim().length >= COMPLETE_MIN
        && draft.length <= COMPLETE_INPUT && !draft.trimStart().startsWith('/') && dismissed !== closed;
      const full = guess === null || guess.sessionId !== sessionId ? null : guess.text + guess.completion;
      // The guess still fits while you type its next characters: the rest shows, no new call.
      const rest = wanted && full !== null && draft.length >= guess.text.length && full.length > draft.length && full.startsWith(draft) ? full.slice(draft.length) : null;
      React.useEffect(() => {
        if (!wanted || rest !== null) return undefined;
        const ask = new AbortController();
        const timer = setTimeout(() => {
          if (seatOf()?.querySelector('[data-trigger-menu]')) return; // a / or @ menu is open
          complete(draft, ask.signal).then((completion) => {
            const clean = typeof completion === 'string' ? completion.replace(/[\u0000-\u001f\u007f]/g, '') : '';
            if (!ask.signal.aborted && clean.trim() !== '') setGuess({ sessionId, text: draft, completion: clean });
          }, () => {});
        }, COMPLETE_DELAY);
        return () => { clearTimeout(timer); ask.abort(); };
      }, [wanted, sessionId, draft, rest !== null]);
      // dsh draws the hint after the last line, in its caption colour; IME composing hides it (dsh's own CSS).
      React.useLayoutEffect(() => {
        const input = rest === null ? null : inputOf();
        if (input === null) return undefined;
        const value = JSON.stringify(rest);
        input.style.setProperty(HINT_VAR, value);
        return () => { if (input.style.getPropertyValue(HINT_VAR) === value) input.style.removeProperty(HINT_VAR); };
      }, [rest]);
      const accept = React.useRef(null);
      accept.current = rest === null || inputActions === undefined ? null : () => {
        const next = draft + rest;
        setDismissed(`${sessionId}\n${next}`); // the added text gets no new ask until you type on
        inputActions.setDraft(next);
      };
      // Tab adds it, Esc hides it: on the composer only, before dsh's own keys; an open / or @ menu keeps them.
      React.useEffect(() => {
        if (rest === null) return undefined;
        const seat = seatOf();
        if (seat === null) return undefined;
        const onKeyDown = (event) => {
          if (event.key !== 'Tab' && event.key !== 'Escape') return;
          if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.keyCode === 229) return;
          const input = event.target instanceof Element ? event.target.closest('[data-composer-input]') : null;
          if (input === null || input.closest('[data-composer-seat]') !== seat || seat.querySelector('[data-trigger-menu]') !== null) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.key === 'Escape') { setDismissed(closed); return; }
          accept.current?.();
        };
        seat.addEventListener('keydown', onKeyDown, true);
        return () => seat.removeEventListener('keydown', onKeyDown, true);
      }, [rest, closed]);
      const anchor = React.createElement('span', { ref: anchorRef, hidden: true, 'aria-hidden': true });
      if (rest === null) return anchor;
      // Screen readers hear each new guess once (not each keystroke along it).
      return React.createElement(React.Fragment, null, anchor,
        React.createElement('span', { role: 'status', style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } },
          t('completion.announce', { text: guess.completion.trim() })));
    }

    /** Improve prompt (magic wand): a button in the composer's tool row. A click sends the draft to the Host, which rewrites it
     * with the chat and the project as context (one model call); the answer replaces the draft through dsh's
     * `insertText` (one undo step: Cmd/Ctrl+Z brings the old text back, and so does the button while it shows "Undo
     * improvement"). dsh refuses the edit when the draft changed meanwhile, so a late answer never overwrites new typing.
     * Esc or a second click cancels. Nothing is sent. Disabled for an empty or too long draft, a slash command and a file
     * chip (the rewrite is plain text, so it would drop the chip). Images stay: they are not part of the text. */
    const IMPROVE_ROUTE = '/api/composer-plus.improve';
    const IMPROVE_INPUT = 8000; // the Host's limit
    const IMPROVE_ATTR = 'data-composer-plus-improve';
    const NOTICE_MS = 4000; // as the task board's toast, and dsh's own Toast (3 s hold + 1 s fade)
    /** `/goal <objective>` or `/goal edit <objective>` (the Host's `goalDraft`): the length of the command part as typed;
     * undefined for another draft, an empty objective or a control word. The wand then rewrites only the objective. */
    const goalLead = (draft) => {
      const m = /^(\s*\/goal(?:\s+edit)?\s+)(\S[\s\S]*)$/i.exec(draft);
      return m === null || /^(clear|pause|resume|edit)\s*$/i.test(m[2]) ? undefined : m[1].length;
    };
    /** The span from `lead` to the end of the draft in dsh's editor offsets. dsh 0.2.1 shows `/goal` as a command chip
     * (`[data-composer-command]` in the editor), one character there but its whole token in `draft`; dsh 0.2.0 keeps the
     * claimed command as text. */
    const improveSpan = (s, live, lead, chip) => {
      const shift = chip && s.phase === 'claimed' && typeof s.claim?.token === 'string' ? Math.max(0, s.claim.token.trimEnd().length - 1) : 0;
      return { ...live, start: Math.max(0, lead - shift), end: s.draft.length - shift };
    };
    /** dsh 0.2.2 and later keep a quote (Quote in reply, dsh's Quote text) as one chip: `draft` holds it as `> ` lines,
     * dsh's editor offsets as one character, so a span over `draft.length` ends past the editor's text and dsh refuses it.
     * From the editor's own nodes: `{end, text}`, the draft's end in editor offsets and the text as dsh sends it (each
     * quote a `> ` block, an empty line between the parts). undefined: no quote (the plain spans apply); null: a quote
     * draft that cannot be read. ponytail: reads Lexical's link on the root element (`__lexicalEditor`) and dsh's node
     * types (`quote`, `linebreak`, text); if dsh changes them, a quote draft gets no rewrite (improve.unsupported). */
    function quoteLayout(el, draft) {
      if (el?.querySelector?.('[data-composer-quote]') == null) return undefined;
      let root;
      try { root = el.__lexicalEditor?.getEditorState?.().toJSON?.().root; } catch { root = undefined; }
      if (root === undefined) return null;
      let clip = ''; let end = 0; let quotes = 0; let odd = false;
      const parts = [{ text: '' }];
      const add = (t) => { clip += t; end += t.length; const last = parts.at(-1); if (last.quote === undefined) last.text += t; else parts.push({ text: t }); };
      (root.children ?? []).forEach((block, i) => {
        if (i > 0) add('\n');
        for (const node of block.children ?? []) {
          if (node.type === 'quote' && typeof node.text === 'string') {
            const q = node.text.replace(/\r\n?/g, '\n').split('\n').map((line) => `> ${line}`).join('\n'); // dsh's formatQuoteText
            clip += q; end += 1; quotes += 1; parts.push({ quote: q });
          } else if (node.type === 'linebreak') add('\n');
          else if (['text', 'tab', 'composer-text-ref'].includes(node.type) && typeof node.text === 'string') add(node.text);
          else odd = true;
        }
      });
      if (quotes === 0 || odd || clip !== draft) return null;
      return { end, text: parts.map((p) => p.quote ?? p.text.trim()).filter((p) => p !== '').join('\n\n') };
    }
    /** Why the wand cannot run for this input state, or null. A `/goal` command chip is the one command it takes. */
    function improveBlock(s) {
      if (s === undefined) return 'improve.unsupported';
      const goal = goalLead(s.draft) !== undefined;
      if (s.phase !== 'plain' && !(s.phase === 'claimed' && s.claim?.name === 'goal' && goal)) return 'improve.unsupported';
      if (!goal && /^\s*\/goal(\s|$)/i.test(s.draft)) return 'improve.unsupported';
      if ((s.occurrences?.length ?? 0) > 0) return 'improve.unsupported';
      if (s.draft.trim() === '') return 'improve.empty';
      if (s.draft.length > IMPROVE_INPUT) return 'improve.tooLong';
      return null;
    }
    const WandIcon = ({ spin }) => React.createElement('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, className: spin ? 'cp-improve-spin' : undefined },
      React.createElement('path', { d: 'M2.4 13.6l7.2-7.2M8.6 5.4l2 2', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', fill: 'none' }),
      React.createElement('path', { d: 'M11.6 1.4l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5zM13.9 7.2l.3.8.8.3-.8.3-.3.8-.3-.8-.8-.3.8-.3zM5.2 1.8l.3.8.8.3-.8.3-.3.8-.3-.8-.8-.3.8-.3z', fill: 'currentColor' }));
    const UndoIcon = () => React.createElement('svg', { viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
      React.createElement('path', { d: 'M5.5 3.5L2.5 6.5l3 3M2.8 6.5h6.7a3.5 3.5 0 010 7H7', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' }));
    const IMPROVE_CSS = `[${IMPROVE_ATTR}]{display:grid;place-items:center;flex:none;width:28px;height:28px;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0}`
      + `[${IMPROVE_ATTR}]:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,var(--dsw-alias-interactive-bg-hover));color:var(--dsw-alias-label-primary)}`
      + `[${IMPROVE_ATTR}]:disabled{opacity:.4;cursor:default}[${IMPROVE_ATTR}][aria-busy="true"]{opacity:1;cursor:progress;color:var(--dsw-alias-label-primary)}`
      + `.cp-improve-spin{animation:cp-improve-spin 1s linear infinite}@keyframes cp-improve-spin{to{transform:rotate(360deg)}}`
      + '@media (prefers-reduced-motion: reduce){.cp-improve-spin{animation:none}}';
    /** The running asks and their outcomes, per chat, outside the composer. dsh mounts a new composer entry when the user
     * opens another chat, so an ask that the entry kept was cancelled by leaving the chat and its answer was lost. Here it
     * runs on: back in the chat the wand shows it running, and the outcome waits for that chat's composer. One ask per
     * chat: every entry point (click, Esc) and `start` check `of(id).running`. Entry: `{running?: AbortController,
     * outcome?: {before, sent, improved} | {before, error}}` (`sent`: the text the Host got). Each change is merged, and a cancelled ask's late answer is dropped. */
    function createImproveAsks() {
      const IDLE = Object.freeze({});
      let asks = new Map();
      const listeners = new Set();
      const merge = (id, patch) => {
        const next = { ...(asks.get(id) ?? IDLE), ...patch };
        if (next.running === undefined && next.outcome === undefined) asks.delete(id); else asks.set(id, next);
        for (const fn of [...listeners]) fn();
      };
      return {
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        of: (id) => asks.get(id) ?? IDLE,
        /** `sent`: the text that goes to the Host when it is not `before` (a draft with a quote chip). */
        async start(id, before, improve, sent = before) {
          if (asks.get(id)?.running !== undefined) return;
          const mine = new AbortController();
          merge(id, { running: mine, outcome: undefined });
          let outcome;
          try { outcome = { before, sent, improved: await improve(sent, mine.signal) }; } catch (error) { outcome = { before, error: String(error?.message ?? error) }; }
          if (asks.get(id)?.running === mine) merge(id, { running: undefined, outcome });
        },
        cancel(id) { const mine = asks.get(id)?.running; if (mine !== undefined) { mine.abort(); merge(id, { running: undefined }); } },
        /** The outcome, once: the composer that shows it removes it. */
        take(id) { const { outcome } = asks.get(id) ?? IDLE; if (outcome !== undefined) merge(id, { outcome: undefined }); return outcome; },
        stop() { for (const ask of asks.values()) ask.running?.abort(); asks = new Map(); },
      };
    }
    function PromptImprove({ sessionId, useSession, useInput, inputActions, improve, notify, asks, t }) {
      const usable = useSession((s) => s !== undefined && s.subagent === null && !s.removed);
      const input = useInput((s) => s);
      const ask = React.useSyncExternalStore(asks.subscribe, () => asks.of(sessionId));
      const running = ask.running !== undefined;
      const [undo, setUndo] = React.useState(null); // { sessionId, before, after }: the last applied improvement
      const anchorRef = React.useRef(null);
      React.useEffect(() => { setUndo(null); }, [sessionId]);
      const draft = input?.draft ?? '';
      // A `/goal` draft keeps its command (chip or text): only the objective after it is replaced.
      const editable = (s, lead) => s?.phase === 'plain' || (lead !== undefined && s?.phase === 'claimed' && s.claim?.name === 'goal');
      // dsh 0.2.1+ draws the claimed command as a chip in this composer; dsh 0.2.0 keeps it as text.
      const hasChip = () => anchorRef.current?.closest('[data-composer-seat]')?.querySelector('[data-composer-command]') != null;
      // A quote chip (dsh 0.2.2+): its span ends at the editor's own end, and the Host gets the text as dsh sends it.
      const quoted = () => quoteLayout(anchorRef.current?.closest('[data-composer-seat]')?.querySelector('[data-composer-input]'), draft);
      const spanOf = (live, lead, q = quoted()) => (lead === undefined ? { ...live, start: 0, end: q?.end ?? draft.length } : improveSpan(input, live, lead, hasChip()));
      const undoable = undo !== null && undo.sessionId === sessionId && draft === undo.after && editable(input, undo.lead);
      const quoteBlock = (q) => (q === undefined ? null : q === null || goalLead(draft) !== undefined ? 'improve.unsupported' : q.text.length > IMPROVE_INPUT ? 'improve.tooLong' : null);
      const block = undoable ? null : improveBlock(input) ?? quoteBlock(quoted());
      const cancel = () => { asks.cancel(sessionId); };
      // An info notice of the wand stays in dsh's composer until the next notice: it goes when the draft changes (typing,
      // sending), when a new ask starts, or after NOTICE_MS (as the task board's toast).
      const shown = React.useRef(null); // { clear, rev }
      const say = (key) => {
        shown.current?.clear?.();
        const clear = notify?.('info', t(key));
        shown.current = { clear, rev: input?.draftRev };
        if (typeof clear === 'function') setTimeout(clear, NOTICE_MS); // clear() removes only this notice
      };
      React.useEffect(() => {
        if (shown.current === null || (!running && input?.draftRev === shown.current.rev)) return;
        shown.current.clear?.(); shown.current = null;
      }, [running, input?.draftRev]);
      // This chat's outcome (also one that came while another chat was open) goes into this chat's composer only.
      React.useEffect(() => {
        if (ask.outcome === undefined || input === undefined || inputActions === undefined) return;
        // Back in the chat, dsh 0.2.0-rc.2 first shows the composer before its saved draft is in the published state: wait
        // until that state has the editor's revision (the next state renders again).
        const live = inputActions.captureInsertion();
        if (live.draftRev !== input.draftRev) return;
        const outcome = asks.take(sessionId);
        if (outcome === undefined) return;
        const { before, sent = before, improved, error } = outcome;
        if (error !== undefined) { notify?.('error', t('improve.failed', { error })); return; }
        if (typeof improved !== 'string' || improved.trim() === '' || improved === sent) { say('improve.same'); return; }
        // Compare the text, not the click's draft revision: back in the chat, dsh can give it a new composer with new
        // revisions. Typing, sending or another draft since the click keeps the user's text.
        const lead = goalLead(before);
        if (lead !== undefined && improved.slice(0, lead) !== before.slice(0, lead)) { say('improve.same'); return; }
        if (draft !== before || !editable(input, lead) || !inputActions.insertText(lead === undefined ? improved : improved.slice(lead), spanOf(live, lead))) { say('improve.changed'); return; }
        // Undo puts back plain text: a quote chip comes back as its `> ` lines (Cmd/Ctrl+Z brings the chip back).
        setUndo({ sessionId, before: sent, after: improved, lead });
      }, [ask.outcome, input, inputActions]);
      const run = () => {
        if (asks.of(sessionId).running !== undefined) { cancel(); return; } // a second click cancels
        if (inputActions === undefined || improve === undefined) return;
        if (undoable) {
          // The whole improved text back to the user's own, as one more undo step.
          const span = spanOf(inputActions.captureInsertion(), undo.lead);
          if (inputActions.insertText(undo.lead === undefined ? undo.before : undo.before.slice(undo.lead), span)) setUndo(null);
          return;
        }
        // The editor now (the first render had no composer to read).
        const q = quoted();
        if (block !== null || quoteBlock(q) !== null) return;
        asks.start(sessionId, draft, improve, q?.text);
      };
      // Esc in the composer cancels a running improvement (before dsh's own keys).
      React.useEffect(() => {
        if (!running) return undefined;
        const seat = anchorRef.current?.closest('[data-composer-seat]') ?? null;
        if (seat === null) return undefined;
        const onKeyDown = (event) => {
          if (event.key !== 'Escape' || event.isComposing || seat.querySelector('[data-trigger-menu]') !== null) return;
          event.preventDefault(); event.stopPropagation(); cancel();
        };
        seat.addEventListener('keydown', onKeyDown, true);
        return () => seat.removeEventListener('keydown', onKeyDown, true);
      }, [running]);
      const anchor = React.createElement('span', { ref: anchorRef, hidden: true, 'aria-hidden': true });
      if (!usable || improve === undefined) return anchor;
      // While it runs, the button cancels: its name says so (the status line says that it works).
      const label = running ? t('improve.cancel') : undoable ? t('improve.undo') : t('improve.label');
      const tip = running ? t('improve.cancel') : block !== null ? `${t('improve.label')}: ${t(block)}` : label;
      const button = React.createElement('button', {
        type: 'button', [IMPROVE_ATTR]: '', 'aria-label': label, 'aria-busy': running, disabled: !running && block !== null,
        onMouseDown: (event) => event.preventDefault(), // keep the composer's caret and focus
        onClick: () => { run(); },
      }, running ? React.createElement(WandIcon, { spin: true }) : undoable ? React.createElement(UndoIcon) : React.createElement(WandIcon, { spin: false }));
      return React.createElement(React.Fragment, null, anchor,
        React.createElement('style', null, IMPROVE_CSS),
        primitives.Tooltip === undefined ? React.createElement('span', { title: tip, style: { display: 'inline-flex' } }, button)
          : React.createElement(primitives.Tooltip, { label: tip, side: 'top', delayMs: 500 }, button),
        React.createElement('span', { role: 'status', style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } },
          running ? t('improve.working') : undoable ? t('improve.done') : ''));
    }

    /** Goal check: the Host checks a goal before the agent can mark it complete (test command + independent verifier). This
     * row under dsh's goal bar shows the test that will run, the last result and the budget, and edits the chat's own test
     * command and limits. One store per plugin, per chat `{view?, busy?, error?}`; each change merges into the newest entry,
     * and one action per chat runs at a time (Save, Run now and Clear check `busy` themselves, not only the buttons). */
    const GOAL_CHECK_ROUTE = '/api/composer-plus.goal-check';
    const GOAL_CONTINUE_ROUTE = '/api/composer-plus.goal-continue';
    function createGoalChecks(request = (url, init) => fetch(url, init)) {
      const IDLE = Object.freeze({});
      let checks = new Map();
      let stopped = false;
      const listeners = new Set();
      const seqs = new Map(); // chat → newest load: an older answer never replaces a newer one
      const merge = (id, patch) => {
        if (stopped) return;
        checks = new Map(checks).set(id, { ...(checks.get(id) ?? IDLE), ...patch });
        for (const fn of [...listeners]) fn();
      };
      const call = async (body) => {
        const response = await request(GOAL_CHECK_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
        return data;
      };
      // A load that started before the action ended may answer the state from before it: the action's end makes it stale.
      const stale = (id) => { seqs.set(id, (seqs.get(id) ?? 0) + 1); };
      const act = async (id, body) => {
        if (checks.get(id)?.busy !== undefined) return false;
        stale(id);
        merge(id, { busy: body.run === true ? 'run' : 'save', error: undefined });
        try { const view = await call({ sessionId: id, ...body }); stale(id); merge(id, { view, busy: undefined }); return true; }
        catch (error) { stale(id); merge(id, { busy: undefined, error: String(error?.message ?? error) }); return false; }
      };
      return {
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        of: (id) => checks.get(id) ?? IDLE,
        async load(id) {
          const mine = (seqs.get(id) ?? 0) + 1;
          seqs.set(id, mine);
          try {
            const response = await request(`${GOAL_CHECK_ROUTE}?sessionId=${encodeURIComponent(id)}`);
            const view = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(view?.error ?? `HTTP ${response.status}`);
            if (seqs.get(id) === mine && checks.get(id)?.busy === undefined) merge(id, { view, error: undefined });
          } catch (error) { if (seqs.get(id) === mine && checks.get(id)?.busy === undefined) merge(id, { error: String(error?.message ?? error) }); }
        },
        save: (id, check) => act(id, { check }),
        run: (id) => act(id, { run: true }),
        stop() { stopped = true; checks = new Map(); listeners.clear(); },
      };
    }
    /** "12 s ago" style time of the last check. */
    const agoText = (at, locale) => {
      if (!Number.isFinite(at)) return '';
      const s = Math.round((Date.now() - at) / 1000);
      try {
        const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
        return s < 60 ? rtf.format(-s, 'second') : s < 3600 ? rtf.format(-Math.round(s / 60), 'minute') : rtf.format(-Math.round(s / 3600), 'hour');
      } catch { return ''; }
    };
    /** Whole number from 1 to `max` from a text field, `null` for an empty field, undefined when it is not valid. */
    const limitOf = (text, max) => {
      const v = String(text ?? '').trim();
      if (v === '') return null;
      return /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max ? Number(v) : undefined;
    };
    const GOAL_CHECK_ATTR = 'data-composer-plus-goal-check';
    // The same width and place as dsh's goal bar (its dock and bar rules use these composer variables).
    const GOAL_CHECK_CSS = `[${GOAL_CHECK_ATTR}]{box-sizing:border-box;display:flex;flex-direction:column;gap:6px;width:calc(100% - 2 * var(--dsh-composer-side-clearance,0px) - 4 * var(--dsh-composer-dock-inset,0px));max-width:calc(var(--dsh-composer-card-max-width,100%) - 4 * var(--dsh-composer-dock-inset,0px));margin:4px auto 0;padding:6px 12px;border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-module-platform,transparent);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}`
      // The status line stays one row: its texts shrink with an ellipsis (the full text is in their title), the buttons do not.
      + `[${GOAL_CHECK_ATTR}] .cp-gc-line{display:flex;align-items:center;gap:8px;min-width:0}`
      + `[${GOAL_CHECK_ATTR}] .cp-gc-line>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}`
      + `[${GOAL_CHECK_ATTR}] .cp-gc-line>strong,[${GOAL_CHECK_ATTR}] .cp-gc-line>button{flex:none;white-space:nowrap}`
      + `[${GOAL_CHECK_ATTR}] .cp-gc-form{flex-wrap:wrap}`
      + `[${GOAL_CHECK_ATTR}] button{border:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;padding:0 4px;border-radius:4px;cursor:pointer}`
      + `[${GOAL_CHECK_ATTR}] button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid,var(--dsw-alias-interactive-bg-hover))}`
      + `[${GOAL_CHECK_ATTR}] button:disabled{opacity:.5;cursor:default}`
      + `[${GOAL_CHECK_ATTR}] input{font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-l1,transparent);border:.5px solid var(--dsw-alias-border-l2);border-radius:6px;padding:2px 6px;min-width:0}`
      + `[${GOAL_CHECK_ATTR}] .cp-gc-ok{color:var(--dsw-alias-state-success-label,#1a7f37)}[${GOAL_CHECK_ATTR}] .cp-gc-bad{color:var(--dsw-alias-state-warn-label,#b25000)}`;
    function GoalCheck({ sessionId, useSession, useProjection, useTurnEnd, checks, locale, t }) {
      const projection = typeof useProjection === 'function' ? useProjection('goal') : undefined;
      const goal = projection === undefined || projection === null ? undefined : projection.goal;
      const root = useSession((s) => s !== undefined && s.subagent === null && !s.removed);
      const turnSeq = typeof useTurnEnd === 'function' ? useTurnEnd((window) => window?.entries?.at(-1)?.event?.seq ?? null) : null;
      const entry = React.useSyncExternalStore(checks.subscribe, () => checks.of(sessionId));
      const [form, setForm] = React.useState(null); // {command, minutes, tokens} while editing
      const [invalid, setInvalid] = React.useState(false);
      const shown = root && goal !== undefined && goal.phase !== 'complete';
      // Read again on open, on a goal change and after each turn edge (a check runs inside the agent's turn).
      React.useEffect(() => { if (shown) checks.load(sessionId); }, [shown, sessionId, goal?.id, goal?.revision, goal?.phase, turnSeq]);
      React.useEffect(() => { setForm(null); setInvalid(false); }, [sessionId]);
      if (!shown) return null;
      const view = entry.view;
      const busy = entry.busy !== undefined;
      const own = view?.check ?? null;
      const command = own?.command ?? view?.detected ?? null;
      const last = view?.last ?? null;
      const time = last === null ? '' : agoText(last.at, locale);
      const mark = { verified: '✓', incorrect: '✗', unresolved: '?' };
      const table = (Array.isArray(last?.items) ? last.items : []).map((i) => `${mark[i?.verdict] ?? '?'} ${i?.item ?? ''}${i?.evidence ? ` — ${i.evidence}` : ''}${i?.fix ? ` → ${i.fix}` : ''}`);
      const status = entry.busy === 'run' || view?.running === true ? React.createElement('span', { role: 'status' }, t('goalCheck.running'))
        : last === null ? null
        : last.ok ? React.createElement('span', { className: 'cp-gc-ok', title: last.reused ? t('goalCheck.reused') : undefined }, `✓ ${t('goalCheck.passed', { time })}`)
        : React.createElement('span', { className: 'cp-gc-bad', title: [last.reason, ...(table.length > 0 ? table : last.missing ?? []), last.tail].filter(Boolean).join('\n') },
          `✗ ${last.stage === 'test' ? t('goalCheck.failedTest', { code: last.code ?? '?', time }) : last.stage === 'verifier' ? t('goalCheck.failedVerifier', { time }) : t('goalCheck.failedError', { time })}`);
      // The verifier's evidence table: "N of M verified" next to the result, each part with its evidence in the tooltip.
      const items = Array.isArray(last?.items) ? last.items : [];
      // The Host counts the whole table (it keeps 20 rows); an older saved result has only the rows.
      const counted = Number.isSafeInteger(last?.total) && Number.isSafeInteger(last?.verified) && last.verified >= 0 && last.verified <= last.total && last.total >= items.length;
      const verifiedCount = counted ? last.verified : items.filter((i) => i?.verdict === 'verified').length;
      const tally = items.length === 0 || entry.busy === 'run' || view?.running === true ? null
        : React.createElement('span', { title: table.join('\n') }, t('goalCheck.verified', { count: verifiedCount, total: counted ? last.total : items.length }));
      const budget = [];
      if (own?.minutes !== undefined) budget.push(t('goalCheck.budgetMinutes', { used: Math.round((view?.goal?.elapsedMs ?? 0) / 60000), limit: own.minutes }));
      if (own?.tokens !== undefined) budget.push(t('goalCheck.budgetTokens', { used: (view?.goal?.tokens ?? 0).toLocaleString(locale), limit: own.tokens.toLocaleString(locale) }));
      const save = async () => {
        if (busy || form === null) return; // one action at a time, also from the Enter key
        const minutes = limitOf(form.minutes, 10080); const tokens = limitOf(form.tokens, 1e9);
        if (minutes === undefined || tokens === undefined) { setInvalid(true); return; }
        const check = { ...(form.command.trim() === '' ? {} : { command: form.command.trim() }), ...(minutes === null ? {} : { minutes }), ...(tokens === null ? {} : { tokens }) };
        if (await checks.save(sessionId, Object.keys(check).length === 0 ? null : check)) { setForm(null); setInvalid(false); }
      };
      const cancel = () => { setForm(null); setInvalid(false); };
      const onKeyDown = (event) => {
        if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
        if (event.key === 'Enter') { event.preventDefault(); save(); }
        else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel(); }
      };
      const field = (key, label, hint, width) => React.createElement('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 4 } }, label,
        React.createElement('input', { value: form[key], placeholder: hint, disabled: busy, 'aria-label': label, style: { width }, onKeyDown,
          onChange: (event) => { const value = event.target.value; setForm((f) => ({ ...f, [key]: value })); } }));
      const button = (label, onClick, disabled = busy) => React.createElement('button', { type: 'button', disabled, onClick }, label);
      return React.createElement('div', { [GOAL_CHECK_ATTR]: '', role: 'group', 'aria-label': t('goalCheck.label') },
        React.createElement('style', null, GOAL_CHECK_CSS),
        React.createElement('div', { className: 'cp-gc-line' },
          React.createElement('strong', { style: { fontWeight: 500, color: 'var(--dsw-alias-label-primary)' } }, t('goalCheck.label')),
          React.createElement('span', { title: command ?? undefined }, command === null ? t('goalCheck.noTest') : own?.command !== undefined ? t('goalCheck.test', { command }) : t('goalCheck.testDetected', { command })),
          status,
          tally,
          budget.length === 0 ? null : React.createElement('span', { title: t('goalCheck.budget', { used: budget.join(' · ') }) }, t('goalCheck.budget', { used: budget.join(' · ') })),
          React.createElement('span', { style: { flex: '1 1 0' } }),
          form === null ? button(t('goalCheck.edit'), () => setForm({ command: own?.command ?? '', minutes: own?.minutes === undefined ? '' : String(own.minutes), tokens: own?.tokens === undefined ? '' : String(own.tokens) })) : null,
          button(t('goalCheck.run'), () => { checks.run(sessionId); }),
          own === null ? null : button(t('goalCheck.clear'), () => { checks.save(sessionId, null); })),
        form === null ? null : React.createElement('div', { className: 'cp-gc-line cp-gc-form' },
          field('command', t('goalCheck.command'), view?.detected ? t('goalCheck.commandHint', { command: view.detected }) : t('goalCheck.commandHintNone'), 220),
          field('minutes', t('goalCheck.minutes'), t('goalCheck.limitHint'), 80),
          field('tokens', t('goalCheck.tokens'), t('goalCheck.limitHint'), 100),
          button(t('goalCheck.save'), save), button(t('goalCheck.cancel'), cancel, false)),
        invalid ? React.createElement('div', { role: 'alert', className: 'cp-gc-bad' }, t('goalCheck.invalid')) : null,
        entry.error === undefined ? null : React.createElement('div', { role: 'alert', className: 'cp-gc-bad' }, t('goalCheck.failed', { error: entry.error })));
    }

    /** Text of an all-text queue row, or null when it carries images/files (queue edits are text-only). */
    const textOf = (content) => (content.every((block) => block.type === 'text') ? content.map((block) => block.text).join('') : null);
    const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
    const GRIP = 'data-queue-grip';
    const DROP_LINE = 'var(--dsw-alias-state-business-primary)';
    /** Drag looks: the picked row is lifted as a raised card that follows the pointer (in <body>, so the dock's scroll box
     * does not clip it). The other rows slide apart, and an empty dashed slot shows where the message lands. */
    const DRAG_SLOT = 'data-queue-drag-slot';
    const DRAG_CSS = `[${DRAG_SLOT}]{background:color-mix(in srgb,${DROP_LINE} 8%,transparent);outline:1px dashed ${DROP_LINE};outline-offset:-3px;box-shadow:none!important}[${DRAG_SLOT}]>*{visibility:hidden}body *{cursor:inherit!important}`;
    const LIFTED = 'scale(1.03) rotate(-1deg)';
    const LIFT_SHADOW = '0 0 0 .5px var(--dsw-alias-border-l2), 0 16px 32px rgba(0,0,0,.24), 0 4px 10px rgba(0,0,0,.14)';
    const REST_SHADOW = '0 0 0 .5px var(--dsw-alias-border-l2), 0 1px 2px rgba(0,0,0,.08)';
    const EASE = 'cubic-bezier(.2,.8,.2,1)';
    /** The drag that runs now (one pointer drags one row): `{ seat, clean }`. */
    let queueDrag = null;
    /** Queued rows as dsh's QueueDock shows them: rows already echoed in the transcript are not in the dock. */
    function queueRowsOf(inbox, pending) {
      const all = (inbox && inbox['next-turn']) || [];
      const inChat = new Set((pending || []).filter((p) => p.placement === 'transcript').map((p) => p.requestId));
      return all.filter(({ source }) => source.kind !== 'user' || !('rpcId' in source) || !inChat.has(source.rpcId));
    }
    /** One queue change per chat at a time: an open or saving editor (`edit`), a drag or a move. Each entry point (grip
     * pointer, grip ↑/↓, Edit button, double-click, Save) takes or checks this lock, so an edit and a move never change the
     * same message at once. `sessionId -> { kind, itemId? }`. */
    const queueLocks = new Map();
    const queueLockListeners = new Set();
    const subscribeQueueLocks = (listener) => { queueLockListeners.add(listener); return () => { queueLockListeners.delete(listener); }; };
    const queueLocksChanged = () => { for (const listener of [...queueLockListeners]) listener(); };
    /** Take the chat's queue lock; false when another change holds it. */
    const lockQueue = (sessionId, lock) => {
      if (queueLocks.has(sessionId)) return false;
      queueLocks.set(sessionId, lock);
      queueLocksChanged();
      return true;
    };
    const unlockQueue = (sessionId, lock) => {
      if (queueLocks.get(sessionId) !== lock) return;
      queueLocks.delete(sessionId);
      queueLocksChanged();
    };
    /** Queue reorder by drag and drop: a grip at the left of each queued row. Keyboard: ↑/↓ on a focused grip.
     * The plugin's Host route moves the message itself (`/api/composer-plus.queue-move`), so a message with an image or a
     * file moves too. An older Host without the route (404): the move rotates row texts through dsh's `edit` action,
     * from the tail toward the head (the agent only claims the head), which works for text rows only; any failure
     * reverts the edits already applied, so nothing is lost or duplicated.
     * shortcut: grips are portaled into QueueDock rows found in the DOM; if a dsh update changes that markup the
     * grips just stop appearing — upgrade when dsh exposes a queue row slot or a native move action. */
    const QUEUE_MOVE_ROUTE = '/api/composer-plus.queue-move';
    const QUEUE_EDIT_ROUTE = '/api/composer-plus.queue-edit';
    /** POST one queue change to the Host. true: done; false: the Host has no such route (older plugin); throws on a refusal. */
    const hostQueuePost = (route) => async (body, post = (b) => fetch(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })) => {
      const response = await post(body);
      if (response.status === 404) return false;
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error !== undefined) throw new Error(data.error ?? `HTTP ${response.status}`);
      return true;
    };
    const hostQueueMove = hostQueuePost(QUEUE_MOVE_ROUTE);
    const hostQueueEdit = hostQueuePost(QUEUE_EDIT_ROUTE);
    function QueueReorder({ useSession, useProjection, updateQueue, notify, t, sessionId = '', moveQueued = hostQueueMove }) {
      const inbox = useProjection('inbox');
      const pending = useSession((s) => (s === undefined ? undefined : s.pendingSubmissions));
      const mutable = useSession((s) => s !== undefined && (s.subagent === null || s.subagent.address.mode === 'continuable'));
      const rows = React.useMemo(() => queueRowsOf(inbox, pending), [inbox, pending]);
      // An open editor (Edit queued message) or another move holds the chat's queue: no grip moves meanwhile.
      const lock = React.useSyncExternalStore(subscribeQueueLocks, () => queueLocks.get(sessionId));
      const anchorRef = React.useRef(null);
      // Rows plus each row's grip host (null while the row is being edited); re-scanned on every dock mutation.
      const [dom, setDom] = React.useState({ items: [], hosts: [] });
      const items = dom.items;
      const [busy, setBusy] = React.useState(false);
      // With the Host route any of your own messages moves; without it (older Host), only text rows can.
      const [hostMoves, setHostMoves] = React.useState(true);
      const active = createPortal !== undefined && updateQueue !== undefined && mutable && rows.length >= 2;
      React.useLayoutEffect(() => {
        const anchor = anchorRef.current;
        const seat = anchor === null ? null : anchor.closest('[data-composer-seat]');
        if (seat === null || !active) { setDom({ items: [], hosts: [] }); return undefined; }
        const scan = () => {
          const dock = seat.querySelector('[data-queue-dock]');
          const lis = dock === null ? [] : [...dock.querySelectorAll('li:not([data-submission-echo])')];
          for (const li of lis) {
            if (li.firstElementChild !== null && li.firstElementChild.hasAttribute(GRIP)) continue;
            const host = document.createElement('span');
            host.setAttribute(GRIP, '');
            host.style.display = 'contents';
            li.insertBefore(host, li.firstChild);
          }
          // Editing swaps the row body; when it ends the grip must be portaled again, so hosts are part of the state.
          const hosts = lis.map((li) => (li.querySelector('textarea') === null ? li.firstElementChild : null));
          setDom((prev) => (sameList(prev.items, lis) && sameList(prev.hosts, hosts) ? prev : { items: lis, hosts }));
        };
        scan();
        const observer = new MutationObserver(scan);
        observer.observe(seat, { childList: true, subtree: true });
        return () => {
          observer.disconnect();
          if (queueDrag !== null && queueDrag.seat === seat) queueDrag.clean(); // switched off or closed while dragging
          for (const host of seat.querySelectorAll(`[${GRIP}]`)) host.remove();
        };
      }, [active]);
      const anchor = React.createElement('span', { ref: anchorRef, hidden: true, 'aria-hidden': true });
      if (!active || items.length !== rows.length) return anchor;
      const texts = rows.map((row) => textOf(row.content));
      const own = (row) => row.source?.kind === 'user';
      const movable = (from, to) => from !== to && to >= 0 && to < rows.length
        && rows.slice(Math.min(from, to), Math.max(from, to) + 1).every((row, i) => (hostMoves ? own(row) : texts[Math.min(from, to) + i] !== null));
      /** One move. Result: 'moved' (the Host moved the message), 'edited' (texts rotated), 'failed' or 'skipped'.
       * `settle` runs before the text edits: those change the texts in place, so a drag must show the real rows first. */
      /** `held`: the drag's queue lock (a drag takes it at pointer down); a key move takes its own. */
      const move = async (from, to, settle = () => {}, held = undefined) => {
        if (busy || !movable(from, to)) return 'skipped';
        const lock = held ?? { kind: 'move' };
        if (held === undefined && !lockQueue(sessionId, lock)) return 'skipped'; // an open editor or another move
        try {
          if (hostMoves && sessionId !== '') {
            setBusy(true);
            try {
              if (await moveQueued({ sessionId, itemId: rows[from].id, to, before: rows.map((row) => row.id) })) return 'moved';
              setHostMoves(false); // older Host: fall back to text edits below
            } catch { notify('error', t('queue.failed')); return 'failed'; } finally { setBusy(false); }
            if (!texts.slice(Math.min(from, to), Math.max(from, to) + 1).every((text) => text !== null)) { notify('error', t('queue.locked')); return 'failed'; }
          }
          const order = texts.map((_, index) => index);
          order.splice(to, 0, order.splice(from, 1)[0]);
          const changes = [];
          for (let index = rows.length - 1; index >= 0; index -= 1) {
            if (order[index] !== index) changes.push({ row: rows[index], next: texts[order[index]], prev: texts[index] });
          }
          const edit = (row, text) => updateQueue(row.id, { kind: 'edit', content: [{ type: 'text', text }] });
          settle();
          // The drag's clean gave its lock back: take it again in the same tick, so no editor opens during the text edits.
          if (held !== undefined && !lockQueue(sessionId, lock)) return 'skipped';
          setBusy(true);
          const done = [];
          try {
            for (const change of changes) {
              await edit(change.row, change.next);
              done.push(change);
            }
            return 'edited';
          } catch {
            for (const change of done.reverse()) await edit(change.row, change.prev).catch(() => undefined);
            notify('error', t('queue.failed'));
            return 'failed';
          } finally {
            setBusy(false);
          }
        } finally { unlockQueue(sessionId, lock); }
      };
      const startDrag = (from, event) => {
        if (busy || queueDrag !== null || event.button !== 0 || queueLocks.has(sessionId)) return;
        const dragLock = { kind: 'drag' };
        lockQueue(sessionId, dragLock);
        event.preventDefault();
        const li = items[from];
        const list = li.parentElement;
        // Places before the drag: the rows move with transforms only, so these stay the real layout.
        const rects = items.map((item) => item.getBoundingClientRect());
        const scroll0 = list.scrollTop;
        const startY = event.clientY;
        const gap = rects[from].height;
        let to = from;
        const css = document.createElement('style');
        css.textContent = DRAG_CSS;
        document.head.appendChild(css);
        // The lifted card: a copy of the row at the pointer; the row itself becomes the empty slot.
        const ghost = li.cloneNode(true);
        ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, { position: 'fixed', left: `${rects[from].left}px`, top: `${rects[from].top}px`, width: `${rects[from].width}px`,
          height: `${gap}px`, margin: '0', zIndex: '2147483000', pointerEvents: 'none', listStyle: 'none',
          background: 'var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2))', backdropFilter: 'var(--dsw-menu-backdrop-filter)',
          boxShadow: REST_SHADOW, transition: `transform 150ms ${EASE}, box-shadow 150ms ${EASE}, opacity 150ms ${EASE}`, willChange: 'transform' });
        document.body.appendChild(ghost);
        ghost.getBoundingClientRect(); // lay it out flat first, so the lift animates
        ghost.style.transform = LIFTED;
        ghost.style.boxShadow = LIFT_SHADOW;
        li.setAttribute(DRAG_SLOT, '');
        document.body.style.cursor = 'grabbing';
        /** Rows part for the landing index: the rows in between slide by the row's height, the slot moves to the gap.
         * Result: the slot's offset from its own place. */
        const part = (target) => {
          items.forEach((item, i) => {
            if (i === from) return;
            const shift = from < i && i <= target ? -gap : target <= i && i < from ? gap : 0;
            item.style.transition = `transform 160ms ${EASE}`;
            item.style.transform = shift === 0 ? '' : `translateY(${shift}px)`;
          });
          const offset = target > from ? rects[target].bottom - rects[from].bottom : target < from ? rects[target].top - rects[from].top : 0;
          li.style.transition = `transform 160ms ${EASE}`;
          li.style.transform = offset === 0 ? '' : `translateY(${offset}px)`;
          return offset;
        };
        const slot = (y) => {
          // Insertion index among the other rows, by the row midpoints before the drag (a scrolled list shifts them).
          const at = y + list.scrollTop - scroll0;
          let index = 0;
          rects.forEach((rect, i) => { if (i !== from && at > rect.top + rect.height / 2) index += 1; });
          return index;
        };
        // dsh redraws the list: before the drop a row came or went (the places are stale, so the drag stops); after the
        // drop the DOM now has the order on screen.
        const observer = new MutationObserver(() => { clean(); });
        observer.observe(list, { childList: true });
        let timer = 0;
        let ended = false;
        const clean = () => {
          if (ended) return;
          ended = true;
          unlisten();
          observer.disconnect();
          clearTimeout(timer);
          // No transition here: when it runs the rows are in their final DOM order, so they must not slide.
          for (const item of items) { item.style.transition = ''; item.style.transform = ''; item.removeAttribute(DRAG_SLOT); }
          ghost.remove();
          css.remove();
          document.body.style.cursor = '';
          if (queueDrag?.clean === clean) queueDrag = null;
          unlockQueue(sessionId, dragLock);
        };
        const back = () => {
          part(from);
          ghost.style.transition = `transform 160ms ${EASE}, box-shadow 160ms ${EASE}, opacity 160ms ${EASE}`;
          ghost.style.transform = '';
          ghost.style.boxShadow = REST_SHADOW;
          ghost.style.opacity = '';
          timer = setTimeout(clean, 170);
        };
        const onMove = (e) => {
          const next = slot(e.clientY);
          const allowed = next === from || movable(from, next);
          to = allowed ? next : from;
          ghost.style.transition = `box-shadow 150ms ${EASE}, opacity 150ms ${EASE}`; // the card follows the pointer at once
          ghost.style.transform = `translateY(${e.clientY - startY}px) ${LIFTED}`;
          // A place it cannot go: the card fades and the cursor says no; the rows stay where they are.
          ghost.style.opacity = allowed ? '' : '0.6';
          document.body.style.cursor = allowed ? 'grabbing' : 'not-allowed';
          part(to);
        };
        const finish = async (commit) => {
          unlisten();
          document.body.style.cursor = '';
          if (!commit || to === from) { back(); return; }
          // Drop: the card settles into the slot, and the new order stays on screen until dsh draws the list again.
          const offset = part(to);
          ghost.style.transition = `transform 180ms ${EASE}, box-shadow 180ms ${EASE}, opacity 180ms ${EASE}`;
          ghost.style.transform = `translateY(${offset - (list.scrollTop - scroll0)}px)`;
          ghost.style.boxShadow = REST_SHADOW;
          ghost.style.opacity = '';
          const result = await move(from, to, clean, dragLock);
          if (ended) return;
          if (result === 'moved') timer = setTimeout(clean, 1500); // ponytail: no redraw by then, show dsh's list as it is
          else back();
        };
        const onUp = () => { finish(true); };
        const onCancel = () => { finish(false); };
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); finish(false); } };
        const unlisten = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('keydown', onKey, true);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        window.addEventListener('keydown', onKey, true);
        queueDrag = { seat: list.closest('[data-composer-seat]'), clean };
      };
      const portals = rows.map((row, index) => {
        const host = dom.hosts[index];
        if (host === null || !host.hasAttribute(GRIP) || !host.isConnected) return null;
        const editing = lock?.kind === 'edit';
        const draggable = (hostMoves ? own(row) : texts[index] !== null) && !busy && !editing;
        const grip = React.createElement('button', {
          type: 'button',
          title: editing ? t('queue.editing') : draggable ? t('queue.drag') : t('queue.locked'),
          'aria-label': t('queue.grip'),
          disabled: !draggable,
          onPointerDown: (event) => startDrag(index, event),
          onKeyDown: (event) => {
            const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
            if (delta === 0 || queueDrag !== null) return;
            event.preventDefault();
            move(index, index + delta);
          },
          style: { flex: 'none', display: 'grid', placeItems: 'center', width: 16, height: 24, padding: 0, marginLeft: -6,
            border: 'none', background: 'none', color: 'var(--dsw-alias-label-tertiary)', cursor: draggable ? 'grab' : 'default',
            opacity: draggable ? 1 : 0.35, touchAction: 'none' },
        }, React.createElement('svg', { viewBox: '0 0 10 16', width: 10, height: 16, 'aria-hidden': true },
          ...[3, 8, 13].flatMap((y) => [2.5, 7.5].map((x) => React.createElement('circle', { key: `${x}-${y}`, cx: x, cy: y, r: 1.3, fill: 'currentColor' })))));
        return createPortal(grip, host, row.id);
      });
      return React.createElement(React.Fragment, null, anchor, ...portals.filter((portal) => portal !== null));
    }

    /** Edit queued message in place: a double-click on a queued message, or its Edit button, opens an editor in the row.
     * The text, the images and the files can change (✕ removes one, the paperclip or a paste adds new ones); Enter or ✓
     * saves, Esc or ✕ cancels, Shift+Enter adds a line. The plugin's Host route gives the message its new content with the
     * same id (`/api/composer-plus.queue-edit`), so the message keeps its place in the queue. dsh's own queue edit takes
     * text only (and its Edit button is off for a message with images or files), so dsh's Edit button is hidden while this
     * feature is on and the plugin's button takes its place. New attachments go through dsh's own composer drafts: an
     * image is sent as bytes, a file is uploaded for this chat first. While the editor is open or saves, the chat's queue
     * lock (`queueLocks`) stops every move of the queue (grip drag, grip ↑/↓) and a second editor.
     * ponytail: dsh's Edit button is the first button of the row's last child when that child is dsh's action group (a
     * `div` with Edit, Remove and Steer: 0.2.0-rc.2 and 0.2.1-rc.2). A queue that dsh does not let you change has no
     * action group: then there is no Edit and a double-click only selects a word. If dsh changes that markup, dsh's own
     * Edit stays (text only). Upgrade when dsh's queue edit takes attachments. */
    const QE_BUTTON = 'data-composer-plus-queue-edit-button';
    const QE_NATIVE = 'data-composer-plus-native-edit';
    const QE_EDITOR = 'data-composer-plus-queue-editor';
    const QE_EDITING = 'data-composer-plus-queue-editing';
    const QE_CSS = `[${QE_EDITING}]>:not([${QE_EDITOR}]){display:none!important}[${QE_NATIVE}]{display:none!important}`
      + `[${QE_EDITOR}]{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:6px;padding:2px 0}`
      + '.cp-qe-line{display:flex;align-items:flex-end;gap:6px}.cp-qe-chips{display:flex;flex-wrap:wrap;gap:4px}'
      + '.cp-qe-text{flex:1 1 auto;min-width:0;box-sizing:border-box;resize:none;border:none;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);font-family:inherit;line-height:20px;padding:4px 0;max-height:120px;overflow-y:auto}'
      + '.cp-qe-chip{position:relative;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;height:28px;max-width:200px;padding:0 22px 0 3px;border:.5px solid var(--dsw-alias-border-l1);border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-base);font:var(--dsw-font-xs-13);color:var(--dsw-alias-label-primary-dimmed)}'
      + '.cp-qe-chip img,.cp-qe-chip i{flex:none;width:22px;height:22px;object-fit:cover;border-radius:var(--dsw-radius-xs)}.cp-qe-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.cp-qe-chip small{flex:none;color:var(--dsw-alias-label-tertiary);font-size:10px}.cp-qe-chip[data-failed] small{color:var(--dsw-alias-state-error-primary,#d33)}'
      + '.cp-qe-x{position:absolute;right:2px;top:50%;transform:translateY(-50%);width:18px;height:18px;border:none;border-radius:999px;background:none;color:var(--dsw-alias-label-tertiary);cursor:pointer;display:grid;place-items:center;padding:0}'
      + '.cp-qe-x:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.cp-qe-x:disabled{cursor:default;opacity:.45}';
    /** What the user sees of a queued message: its text and attachment ids, in order. The Host refuses an edit when the
     * message changed since then (`seen`), so an edit from another device is not overwritten. Same as index.js `seenOf`. */
    const seenOf = (content) => content.map((b) => (b?.type === 'text' ? ['text', b.text] : [b?.type ?? null, b?.attachment?.attachmentId ?? null]));
    /** Each block is text, or an image or a file with its stored id: the editor can show and keep all of it. */
    const queueEditable = (row) => Array.isArray(row?.content) && row.content.every((b) => b?.type === 'text'
      || ((b?.type === 'image' || b?.type === 'file') && typeof b.attachment?.attachmentId === 'string'));
    /** The edited message as the Host route takes it, in the message's own layout: the text stays before or after the
     * attachments as it was (a message without attachments gets dsh's composer order: attachments, then the text). Kept
     * attachments are named by id; `wire` holds the new ones as dsh serialized them, in the editor's order. */
    function queueEditContent(edit, wire) {
      let next = 0;
      const parts = edit.items.map((item) => (item.draft === undefined ? { type: item.block.type, attachmentId: item.block.attachment.attachmentId } : wire[next++]));
      const text = edit.text.trim() === '' ? [] : [{ type: 'text', text: edit.text }];
      return edit.textFirst ? [...text, ...parts] : [...parts, ...text];
    }
    /** dsh's Edit button of a queued row (also when this feature hid it), or null when the row has no action group. */
    function nativeEditOf(li) {
      const actions = [...li.children].filter((child) => !child.hasAttribute(QE_EDITOR)).at(-1);
      if (actions === undefined || actions.tagName !== 'DIV') return null;
      const buttons = [...actions.querySelectorAll('button')].filter((b) => b.closest(`[${GRIP}], [${QE_BUTTON}]`) === null);
      return buttons.length >= 2 ? buttons[0] : null;
    }
    /** The queued row that a double-click edits, or null: not while the queue is held (`blocked`: a drag, a move or an open
     * editor), not with another mouse button, on a control, in an editor, on a "sending" echo row or in a queue that dsh
     * does not let you change. */
    function queueEditRow(event, blocked) {
      if (blocked || event.button !== 0) return null;
      const target = event.target;
      if (!(target instanceof Element) || target.closest(`button, textarea, input, a, [contenteditable="true"], [${QE_EDITOR}]`) !== null) return null;
      const li = target.closest('[data-queue-dock] li');
      if (li === null || li.hasAttribute('data-submission-echo') || li.querySelector('textarea') !== null || nativeEditOf(li) === null) return null;
      return li;
    }
    const NO_UPLOADS = Object.freeze({});
    const noSubscribe = () => () => {};
    /** One kept image (dsh's stored image) or new image (its draft preview) as a small thumbnail. */
    function QueueEditThumb({ attachment, previewUrl, loadImage, label }) {
      const [url, setUrl] = React.useState(previewUrl ?? null);
      React.useEffect(() => {
        if (previewUrl !== undefined || attachment === undefined || loadImage === undefined) return undefined;
        let alive = true;
        Promise.resolve().then(() => loadImage(attachment)).then((resolved) => { if (alive) setUrl(resolved); }, () => {});
        return () => { alive = false; };
      }, [attachment, previewUrl, loadImage]);
      return url === null ? React.createElement('i', { 'aria-hidden': true }) : React.createElement('img', { src: url, alt: label });
    }
    const qeIcon = (name, fallback) => (typeof primitives[name] === 'function' || typeof primitives[name] === 'object' ? React.createElement(primitives[name], { size: 14 }) : fallback);
    function QueueEdit({ useSession, useProjection, updateQueue, notify, loadImage, conversation, t, sessionId = '', editQueued = hostQueueEdit }) {
      const inbox = useProjection('inbox');
      const pending = useSession((s) => (s === undefined ? undefined : s.pendingSubmissions));
      const mutable = useSession((s) => s !== undefined && (s.subagent === null || s.subagent.address.mode === 'continuable'));
      const rows = React.useMemo(() => queueRowsOf(inbox, pending), [inbox, pending]);
      const lock = React.useSyncExternalStore(subscribeQueueLocks, () => queueLocks.get(sessionId));
      const uploadStore = conversation?.fileUploads;
      const uploads = React.useSyncExternalStore(uploadStore?.subscribe ?? noSubscribe, () => uploadStore?.getSnapshot?.() ?? NO_UPLOADS);
      const anchorRef = React.useRef(null);
      const fileRef = React.useRef(null);
      const textRef = React.useRef(null);
      // Rows of the dock, each row's host for the Edit button (null: no action group), dsh's Edit look and state, and the
      // host of the open editor; scanned again on each change of the dock.
      const [dom, setDom] = React.useState({ lis: [], buttons: [], classes: [], busy: [], editor: null });
      // The open editor: { itemId, lock, seen, textFirst, text, items: [{ key, block } | { key, draft }], original }.
      const [edit, setEdit] = React.useState(null);
      const live = React.useRef({});
      Object.assign(live.current, { rows, edit, dom, mutable });
      const release = (items) => { for (const item of items) if (item.draft !== undefined) { try { conversation?.releaseDraftAttachment?.(item.draft.id); } catch { /* dsh frees it later */ } } };
      const close = (current) => {
        release(current.items);
        unlockQueue(sessionId, current.lock);
        live.current.edit = live.current.edit?.lock === current.lock ? null : live.current.edit;
        setEdit((prev) => (prev?.lock === current.lock ? null : prev));
      };
      const change = (current, next) => {
        const merged = { ...current, ...next };
        if (live.current.edit?.lock === current.lock) live.current.edit = merged;
        setEdit((prev) => (prev?.lock === current.lock ? { ...prev, ...next } : prev));
      };
      /** Open the editor on a row; false when the chat's queue is held (a drag, a move, another editor) or the row is not
       * editable. The lock is taken in the same tick, so two quick entries open one editor. */
      const open = (row) => {
        if (!live.current.mutable || queueDrag !== null || live.current.edit !== null || !queueEditable(row)) return false;
        const held = { kind: 'edit', itemId: row.id, saving: false };
        if (!lockQueue(sessionId, held)) return false;
        const firstText = row.content.findIndex((b) => b.type === 'text');
        const firstAttachment = row.content.findIndex((b) => b.type !== 'text');
        const text = row.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
        const items = row.content.filter((b) => b.type !== 'text').map((block, index) => ({ key: `keep-${index}`, block }));
        const next = { itemId: row.id, lock: held, seen: seenOf(row.content), textFirst: firstText !== -1 && firstAttachment !== -1 && firstText < firstAttachment, text, items, original: { text, count: items.length } };
        live.current.edit = next;
        setEdit(next);
        return true;
      };
      const add = (files) => {
        const current = live.current.edit;
        if (current === null || current.lock.saving || files.length === 0 || conversation?.createDrafts === undefined) return;
        let drafts;
        try { drafts = conversation.createDrafts(sessionId, files); } catch (error) { notify('error', t('queue.editFailed', { error: String(error?.message ?? error) })); return; }
        change(current, { items: [...current.items, ...drafts.map((draft) => ({ key: draft.id, draft }))] });
      };
      const remove = (key) => {
        const current = live.current.edit;
        if (current === null || current.lock.saving) return;
        release(current.items.filter((item) => item.key === key));
        change(current, { items: current.items.filter((item) => item.key !== key) });
      };
      const ready = (current) => current.items.every((item) => item.draft === undefined || item.draft.kind === 'image'
        || (uploadStore?.getSnapshot?.() ?? NO_UPLOADS)[item.draft.id]?.status === 'ready');
      const save = async () => {
        const current = live.current.edit;
        // One save at a time (also from Enter), and only while this editor holds the chat's queue.
        if (current === null || current.lock.saving || queueLocks.get(sessionId) !== current.lock) return;
        if ((current.text.trim() === '' && current.items.length === 0) || !ready(current)) return;
        if (current.items.every((item, index) => item.draft === undefined && item.key === `keep-${index}`) && current.items.length === current.original.count
          && current.text === current.original.text) { close(current); return; } // nothing changed
        current.lock.saving = true;
        change(current, {});
        try {
          const drafts = current.items.filter((item) => item.draft !== undefined).map((item) => item.draft.id);
          const wire = drafts.length === 0 ? [] : (await conversation.serializeDraftAttachments(drafts)).attachments;
          const content = queueEditContent(current, wire);
          if (!(await editQueued({ sessionId, itemId: current.itemId, seen: current.seen, content }))) {
            // An older Host half (no route until dsh restarts): dsh's own queue edit takes a text-only message.
            if (content.some((part) => part.type !== 'text') || updateQueue === undefined) throw new Error(t('queue.editRestart'));
            await updateQueue(current.itemId, { kind: 'edit', content });
          }
          current.lock.saving = false;
          close(current);
        } catch (error) {
          current.lock.saving = false;
          notify('error', t('queue.editFailed', { error: String(error?.message ?? error) }));
          change(current, {});
        }
      };
      const cancel = () => { const current = live.current.edit; if (current !== null && !current.lock.saving) close(current); };
      const actions = { open, save, cancel };
      live.current.actions = actions;
      const active = createPortal !== undefined && mutable;
      React.useLayoutEffect(() => {
        const seat = anchorRef.current?.closest('[data-composer-seat]');
        if (seat == null || !active) return undefined;
        const scan = () => {
          const dock = seat.querySelector('[data-queue-dock]');
          const lis = dock === null ? [] : [...dock.querySelectorAll('li:not([data-submission-echo])')];
          const buttons = [], classes = [], busy = [];
          for (const li of lis) {
            const native = nativeEditOf(li);
            if (native === null) { buttons.push(null); classes.push(''); busy.push(true); continue; }
            let host = native.previousElementSibling;
            if (host === null || !host.hasAttribute(QE_BUTTON)) {
              host = document.createElement('span');
              host.setAttribute(QE_BUTTON, '');
              host.style.display = 'contents';
              native.parentElement.insertBefore(host, native);
            }
            native.setAttribute(QE_NATIVE, '');
            buttons.push(host); classes.push(native.className); busy.push(native.disabled === true);
          }
          // The open editor's row: its host in the row, the rest of the row hidden while it is open.
          const { edit: current, rows: shown } = live.current;
          const at = current === null || lis.length !== shown.length ? -1 : shown.findIndex((row) => row.id === current.itemId);
          let editor = null;
          lis.forEach((li, index) => {
            const old = [...li.children].find((child) => child.hasAttribute(QE_EDITOR));
            if (index !== at) { old?.remove(); li.removeAttribute(QE_EDITING); return; }
            editor = old ?? document.createElement('div');
            if (old === undefined) { editor.setAttribute(QE_EDITOR, ''); li.appendChild(editor); }
            li.setAttribute(QE_EDITING, '');
          });
          const prev = live.current.dom;
          if (sameList(prev.lis, lis) && sameList(prev.buttons, buttons) && sameList(prev.classes, classes) && sameList(prev.busy, busy) && prev.editor === editor) return;
          setDom({ lis, buttons, classes, busy, editor });
        };
        live.current.scan = scan;
        scan();
        const observer = new MutationObserver(scan);
        observer.observe(seat, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
        const onDoubleClick = (event) => {
          const li = queueEditRow(event, queueDrag !== null || queueLocks.has(sessionId));
          if (li === null) return;
          const { dom: now, rows: shown } = live.current;
          const index = now.lis.indexOf(li);
          // dsh is changing a text message (its Remove or Steer runs): leave it.
          if (index === -1 || now.lis.length !== shown.length || (now.busy[index] && textOf(shown[index].content) !== null)) return;
          event.preventDefault();
          window.getSelection?.()?.removeAllRanges(); // the double-click selected a word of the preview
          live.current.actions.open(shown[index]);
        };
        seat.addEventListener('dblclick', onDoubleClick);
        return () => {
          observer.disconnect();
          seat.removeEventListener('dblclick', onDoubleClick);
          live.current.scan = undefined;
          for (const host of seat.querySelectorAll(`[${QE_BUTTON}], [${QE_EDITOR}]`)) host.remove();
          for (const el of seat.querySelectorAll(`[${QE_NATIVE}]`)) el.removeAttribute(QE_NATIVE);
          for (const el of seat.querySelectorAll(`[${QE_EDITING}]`)) el.removeAttribute(QE_EDITING);
          setDom({ lis: [], buttons: [], classes: [], busy: [], editor: null });
        };
      }, [active]);
      // The editor follows its row: placed when it opens, moved when rows come or go.
      React.useLayoutEffect(() => { live.current.scan?.(); }, [edit?.lock, rows]);
      // The message left the queue (it started to send) or the queue cannot change now: the editor closes, nothing changes.
      React.useEffect(() => {
        if (edit === null || edit.lock.saving) return;
        if (!mutable || !rows.some((row) => row.id === edit.itemId)) { close(edit); notify('error', t('queue.editGone')); }
      }, [rows, mutable, edit]);
      // Closed chat or feature switched off: give the queue and the new drafts back.
      React.useEffect(() => () => { const current = live.current.edit; if (current !== null) { release(current.items); unlockQueue(sessionId, current.lock); } }, []);
      React.useLayoutEffect(() => {
        const area = textRef.current;
        if (area === null) return;
        area.style.height = 'auto';
        area.style.height = `${area.scrollHeight}px`;
      }, [edit?.text, dom.editor]);
      const anchor = React.createElement('span', { ref: anchorRef, hidden: true, 'aria-hidden': true, 'data-composer-plus-queue-edit': '' });
      if (!active) return anchor;
      const mapped = dom.lis.length === rows.length;
      const buttons = mapped ? dom.buttons.map((host, index) => {
        if (host === null || !host.isConnected) return null;
        const row = rows[index];
        const ok = queueEditable(row);
        const held = lock !== undefined;
        const busyText = dom.busy[index] && textOf(row.content) !== null;
        return createPortal(React.createElement('button', {
          type: 'button', className: dom.classes[index], 'aria-label': t('queue.edit'),
          title: !ok ? t('queue.editUnsupported') : held ? t('queue.editing') : t('queue.edit'),
          disabled: !ok || held || busyText, onClick: () => { open(row); },
        }, qeIcon('IconEditOutlineRegular', '✎')), host, `edit-${row.id}`);
      }) : [];
      let editor = null;
      if (edit !== null && dom.editor !== null && dom.editor.isConnected) {
        const saving = edit.lock.saving;
        const actionClass = dom.classes.find((c) => c !== '') ?? '';
        const chip = (item) => {
          const block = item.block;
          const isImage = item.draft === undefined ? block.type === 'image' : item.draft.kind === 'image';
          const name = item.draft === undefined ? block.attachment.name : item.draft.file?.name;
          const upload = item.draft === undefined || isImage ? undefined : uploads[item.draft.id];
          const failed = upload?.status === 'error';
          const label = name || t('queue.editImage');
          return React.createElement('span', { key: item.key, className: 'cp-qe-chip', title: failed ? `${label}: ${upload.message ?? ''}` : label, ...(failed ? { 'data-failed': '' } : {}) },
            isImage ? React.createElement(QueueEditThumb, { attachment: block?.attachment, previewUrl: item.draft?.previewUrl, loadImage, label }) : qeIcon('IconPaperclipOutlineRegular', '📎'),
            isImage && !name ? null : React.createElement('span', null, label),
            upload === undefined || upload.status === 'ready' ? null : React.createElement('small', null, failed ? t('queue.editUploadFailed') : t('queue.editUploading')),
            React.createElement('button', { type: 'button', className: 'cp-qe-x', disabled: saving, 'aria-label': t('queue.editRemoveAttachment', { name: label }), title: t('queue.editRemoveAttachment', { name: label }), onClick: () => { remove(item.key); } },
              qeIcon('IconCloseOutlineRegular', '×')));
        };
        const canSave = !saving && (edit.text.trim() !== '' || edit.items.length > 0) && edit.items.every((item) => item.draft === undefined || item.draft.kind === 'image' || uploads[item.draft.id]?.status === 'ready');
        const tool = (label, onClick, disabled, icon) => React.createElement('button', { type: 'button', className: actionClass, 'aria-label': label, title: label, disabled, onClick }, icon);
        editor = createPortal(React.createElement(React.Fragment, null,
          edit.items.length === 0 ? null : React.createElement('div', { className: 'cp-qe-chips' }, ...edit.items.map(chip)),
          React.createElement('div', { className: 'cp-qe-line' },
            React.createElement('textarea', {
              ref: textRef, className: 'cp-qe-text', rows: 1, autoFocus: true, value: edit.text, readOnly: saving, 'aria-label': t('queue.edit'),
              onChange: (event) => { const current = live.current.edit; if (current !== null) change(current, { text: event.currentTarget.value }); },
              onPaste: (event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length > 0) { event.preventDefault(); add(files); } },
              onKeyDown: (event) => {
                if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel(); } else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); save(); }
              },
            }),
            React.createElement('input', { ref: fileRef, type: 'file', multiple: true, hidden: true, tabIndex: -1,
              onChange: (event) => { const files = [...(event.currentTarget.files ?? [])]; event.currentTarget.value = ''; add(files); } }),
            conversation?.createDrafts === undefined ? null : tool(t('queue.editAdd'), () => { fileRef.current?.click(); }, saving, qeIcon('IconPaperclipOutlineRegular', '+')),
            tool(t('queue.editSave'), () => { save(); }, !canSave, qeIcon('IconCheckOutlineRegular', '✓')),
            tool(t('queue.editCancel'), cancel, saving, qeIcon('IconCloseOutlineRegular', '×')))), dom.editor, `editor-${edit.itemId}`);
      }
      return React.createElement(React.Fragment, null, anchor, React.createElement('style', null, QE_CSS), ...buttons.filter((portal) => portal !== null), editor);
    }

    /** Auto Review per-chat tool grants: session id -> Map(exact tool name -> end time in ms, or null = until revoked); a
     * fresh Map per change, so React sees it. Saved by the Host half so they survive a restart; revoking deletes them there
     * too. A grant ends after the Settings time limit (1 hour by default): then the agent asks again. Only Auto Review
     * denials that reached the user are answered, through the approval card's own `answer('allowed-once')`; review
     * failures never get that far. */
    const grants = new Map();
    const grantListeners = new Set();
    const subscribeGrants = (listener) => { grantListeners.add(listener); return () => { grantListeners.delete(listener); }; };
    const grantsChanged = () => { for (const listener of [...grantListeners]) listener(); };
    /** The end time is read at each check: a Mac that wakes from sleep never uses an ended grant, even before its timer runs. */
    const isGranted = (sessionId, toolName) => { const end = grants.get(sessionId)?.get(toolName); return end === null || (end !== undefined && end > Date.now()); };
    /** "Allow for this chat" time limits (ms; null = until revoked), the same list as the Host's `GRANT_TTLS`. */
    const GRANT_TTLS = [15 * 60e3, 60 * 60e3, 4 * 60 * 60e3, 8 * 60 * 60e3, null];
    /** Settings → Allow for this chat → Time limit. `restart`: the Host half is older (no time limits until dsh restarts). */
    let grantTtl = Object.freeze({ ttlMs: 60 * 60e3, busy: false });
    const setGrantTtl = (next) => { grantTtl = Object.freeze({ ...grantTtl, ...next }); };
    /** dsh's UI language, for durations and times (set in apply). */
    let uiLocale = () => undefined;
    const formatDuration = (ms) => {
      const [n, unit] = ms >= 24 * 60 * 60e3 && ms % (24 * 60 * 60e3) === 0 ? [ms / (24 * 60 * 60e3), 'day'] : ms >= 60 * 60e3 ? [ms / (60 * 60e3), 'hour'] : [ms / 60e3, 'minute'];
      for (const locale of [uiLocale(), undefined]) { try { return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(n); } catch { /* a locale id the browser does not know */ } }
      return `${n} ${unit}`;
    };
    const formatTime = (ms) => { try { return new Date(ms).toLocaleTimeString(uiLocale(), { hour: '2-digit', minute: '2-digit' }); } catch { return new Date(ms).toLocaleTimeString(); } };
    /** One timer, at the nearest end time: an ended grant leaves the chip and the next ask shows the card again. It runs
     * only while the feature is on (`grantsOn`): a Host answer that comes after a switch off or an unload starts no timer. */
    let expiryTimer;
    let grantsOn = false;
    function scheduleExpiry() {
      clearTimeout(expiryTimer);
      if (!grantsOn) return;
      const now = Date.now();
      let next = Infinity, dropped = false;
      for (const [sessionId, tools] of [...grants]) {
        const kept = new Map([...tools].filter(([, end]) => end === null || end > now));
        if (kept.size !== tools.size) { dropped = true; if (kept.size === 0) grants.delete(sessionId); else grants.set(sessionId, kept); }
        for (const end of kept.values()) if (end !== null && end < next) next = end;
      }
      if (dropped) grantsChanged();
      if (next !== Infinity) { expiryTimer = setTimeout(scheduleExpiry, Math.min(next - now + 50, 2 ** 31 - 1)); expiryTimer.unref?.(); }
    }
    /** The Host's answer: `{ttlMs, grants: {sessionId: {tool: msLeft | null}}}` (time left, so a browser clock that is off
     * changes nothing), or `{sessionId: [tool]}` from an older Host half (no time limit until dsh restarts). */
    function applyGrants(data) {
      if (data === null || typeof data !== 'object' || Array.isArray(data)) return;
      const now = Date.now();
      grants.clear();
      if (data.grants !== null && typeof data.grants === 'object' && (data.ttlMs === null || Number.isFinite(data.ttlMs))) {
        for (const [sessionId, tools] of Object.entries(data.grants)) {
          const kept = new Map(Object.entries(tools ?? {}).filter(([, left]) => left === null || Number.isFinite(left)).map(([tool, left]) => [tool, left === null ? null : now + left]));
          if (kept.size > 0) grants.set(sessionId, kept);
        }
        setGrantTtl({ ttlMs: data.ttlMs, restart: false });
      } else {
        for (const [sessionId, tools] of Object.entries(data)) if (Array.isArray(tools)) grants.set(sessionId, new Map(tools.filter((x) => typeof x === 'string').map((x) => [x, null])));
        setGrantTtl({ ttlMs: null, restart: true });
      }
      grantsChanged();
      scheduleExpiry();
    }
    /** Host-side copy of the grants (`/api/composer-plus.grants`) so they survive a restart. Absent host half: memory only.
     * Every Host call runs in one queue. A change shows at once; the Host's answer (the whole state) replaces the screen only
     * when no newer change is queued, and a read answer only when no change came after it: two clicks never undo each other. */
    const GRANTS_ROUTE = '/api/composer-plus.grants?detail=1';
    let grantsQueue = Promise.resolve();
    let grantWrites = 0;
    let grantsBusy = false;
    function grantsCall(body) {
      const mine = body === undefined ? grantWrites : ++grantWrites;
      const send = async () => {
        grantsBusy = true;
        try {
          const response = await fetch(GRANTS_ROUTE, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
          const data = await response.json().catch(() => null);
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (mine === grantWrites) applyGrants(data);
          return data;
        } finally { grantsBusy = false; }
      };
      // An empty queue sends at once (the first read at start goes out in the same tick as before).
      const run = grantsBusy ? grantsQueue.then(send) : send();
      grantsQueue = run.catch(() => {});
      return run;
    }
    function loadGrants() { try { grantsCall().catch(() => {}); } catch { /* no fetch: grants stay in memory */ } }
    function grant(sessionId, toolName) {
      grants.set(sessionId, new Map([...(grants.get(sessionId) ?? []), [toolName, grantTtl.ttlMs === null ? null : Date.now() + grantTtl.ttlMs]]));
      grantsChanged();
      scheduleExpiry();
      try { grantsCall({ action: 'grant', sessionId, tool: toolName }).catch(() => {}); } catch { /* best-effort */ }
    }
    function revoke(sessionId) {
      if (grants.delete(sessionId)) grantsChanged();
      try { grantsCall({ action: 'revoke', sessionId }).catch(() => {}); } catch { /* best-effort */ }
    }
    /** Settings: one time change at a time; a refused change puts the old value back and keeps the reason. */
    async function changeGrantTtl(ttlMs) {
      if (grantTtl.busy || !GRANT_TTLS.includes(ttlMs)) return;
      const before = grantTtl.ttlMs;
      setGrantTtl({ ttlMs, busy: true, error: undefined });
      grantsChanged();
      try { await grantsCall({ ttlMs }); setGrantTtl({ busy: false }); }
      catch (error) { setGrantTtl({ ttlMs: before, busy: false, error: String(error?.message ?? error) }); }
      grantsChanged();
    }
    const AUTO_REVIEW_ASK = 'Auto review denied tool ';
    const isAutoReviewAsk = (p) => p !== undefined && p !== null && p.kind === 'approval' && typeof p.reason === 'string' && p.reason.startsWith(AUTO_REVIEW_ASK);
    /** Requests this plugin already answered (or is answering), so concurrent updates never answer twice. */
    const claimed = new WeakSet();
    /** Allow every pending Auto Review ask whose exact tool is granted in its own chat. */
    function answerGranted(snapshot) {
      for (const [sessionId, status] of snapshot) {
        const p = status === undefined ? undefined : status.pendingInteraction;
        if (!isAutoReviewAsk(p) || p.sessionId !== sessionId || !p.answerable || claimed.has(p) || !isGranted(sessionId, p.toolName)) continue;
        claimed.add(p);
        p.answer('allowed-once').catch(() => {}); // already settled elsewhere: nothing to do
      }
    }

    /** "Allow for this chat" on the Auto Review approval card, plus a header chip that lists and revokes the grants.
     * shortcut: the button is portaled into the card's button row found in the DOM (`data-approval-key`); if a dsh
     * update changes that markup the button just stops appearing. Upgrade when dsh adds an approval action slot. */
    function ChatToolGrants({ sessionId, useSessionStatus, t }) {
      const pending = useSessionStatus((snapshot) => snapshot.get(sessionId)?.pendingInteraction);
      const granted = React.useSyncExternalStore(subscribeGrants, () => grants.get(sessionId));
      const ask = isAutoReviewAsk(pending) && pending.sessionId === sessionId && !isGranted(sessionId, pending.toolName) ? pending : null;
      const [host, setHost] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      React.useEffect(() => {
        setHost(null);
        setBusy(false);
        if (ask === null || createPortal === undefined) return undefined;
        let frame = 0;
        const find = () => {
          const card = document.querySelector(`[data-approval-key="${CSS.escape(ask.key)}"]`);
          const buttons = card === null ? [] : card.querySelectorAll('button');
          if (buttons.length > 0) setHost(buttons[buttons.length - 1].parentElement); // Reject / Allow once row
          else frame = requestAnimationFrame(find);
        };
        find();
        return () => { cancelAnimationFrame(frame); };
      }, [ask]);
      const allow = () => {
        if (busy || claimed.has(ask) || !ask.answerable) return;
        setBusy(true);
        claimed.add(ask);
        // Grant only after this click really answered the request; a cancelled or already answered one throws.
        ask.answer('allowed-once').then(() => { grant(sessionId, ask.toolName); }, () => { setBusy(false); });
      };
      const tools = [...(granted ?? [])].filter(([tool]) => isGranted(sessionId, tool));
      const chip = tools.length === 0 ? null : React.createElement(primitives.Button, {
        variant: 'toolbar',
        size: 'sm',
        'data-composer-plus-grants': '',
        title: t('grantsTitle', { tools: tools.map(([tool, end]) => (end === null ? tool : t('grantsUntil', { tool, time: formatTime(end) }))).join('\n') }),
        onClick: () => { revoke(sessionId); },
      }, t('grants', { count: String(tools.length) }));
      const button = ask === null || host === null ? null : createPortal(React.createElement(primitives.Button, {
        variant: 'outline',
        disabled: busy,
        title: grantTtl.ttlMs === null ? t('allowChatTitle', { toolName: ask.toolName }) : t('allowChatTitleFor', { toolName: ask.toolName, duration: formatDuration(grantTtl.ttlMs) }),
        style: { order: -2, marginRight: 'auto' }, // first in the row; Reject with note (order -1) stays next to Reject
        'data-composer-plus-approval-action': '',
        onClick: allow,
      }, t('allowChat')), host, ask.key);
      return chip === null && button === null ? null : React.createElement(React.Fragment, null, chip, button);
    }

    /** Reject with note (client store), per approval request (its `key`): `open` while the note field shows, `busy` while
     * a rejection runs, the last `error`. Every entry point (the button, Enter in the field, a second click) goes through
     * `reject` (rule 7): one rejection per request at a time. The note goes first, as a steer into the waiting turn (dsh
     * keeps it until the next model request); then the request gets `rejected`. A failed steer rejects nothing and keeps
     * the field. A failed reject after a sent note shows the reason: the note waits in the chat. `steer(sessionId, text)`
     * sends one text with mode `steer`. */
    const REJECT_NOTE_MAX = 4000;
    function createRejectNote(steer) {
      const asks = new Map();
      const listeners = new Set();
      const EMPTY = Object.freeze({ open: false, busy: false, error: null, noteSent: false });
      const of = (key) => asks.get(key) ?? EMPTY;
      const patch = (key, next) => { asks.set(key, Object.freeze({ ...of(key), ...next })); for (const fn of [...listeners]) fn(); };
      return {
        of,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        open: (key) => { if (!of(key).busy) patch(key, { open: true, error: null }); },
        close: (key) => { if (!of(key).busy) { asks.delete(key); for (const fn of [...listeners]) fn(); } },
        /** true when the request was rejected with the note. An empty note does nothing (dsh's own Reject is for that). */
        async reject(ask, text) {
          const note = String(text ?? '').trim().slice(0, REJECT_NOTE_MAX);
          if (note === '' || ask === null || ask === undefined || !ask.answerable || of(ask.key).busy) return false;
          patch(ask.key, { busy: true, error: null });
          if (!of(ask.key).noteSent) {
            try { await steer(ask.sessionId, note); } catch (error) { patch(ask.key, { busy: false, error: String(error?.message ?? error) }); return false; }
            patch(ask.key, { noteSent: true });
          }
          try { await ask.answer('rejected'); } catch (error) { patch(ask.key, { busy: false, error: String(error?.message ?? error) }); return false; }
          asks.delete(ask.key); for (const fn of [...listeners]) fn();
          return true;
        },
      };
    }
    // While you write a note, the card row shows only the note, Cancel and Reject: no second Reject, no Allow once to hit by
    // mistake. Cancel, Esc or a switch off (the style goes with the field) bring dsh's buttons back.
    // Inside the card only: a bare `:has()` is checked on every element at each change, and made typing slow on dsh 0.2.2
    // (test/has-selectors.test.mjs).
    const REJECT_NOTE_CSS = `[data-approval-key] :has(>[data-composer-plus-reject-note]){flex-wrap:wrap}
[data-approval-key] :has(>[data-composer-plus-reject-note])>:not([data-composer-plus-reject-note]){display:none!important}
.cp-rn{flex-basis:100%;order:-3;display:flex;flex-direction:column;gap:6px;margin-bottom:2px}
.cp-rn textarea{width:100%;box-sizing:border-box;min-height:56px;max-height:160px;resize:vertical;padding:6px 8px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:18px}
.cp-rn-row{display:flex;justify-content:flex-end;gap:6px}
.cp-rn-err{margin:0;font-size:12px;color:var(--dsw-alias-state-error-label,#d92d20)}`;
    /** Reject with note: a button in dsh's approval card (next to Reject) opens a note field; **Reject** sends the note to
     * the agent and rejects the request, so the agent reads why and what to do instead.
     * ponytail: portaled into the card's button row found in the DOM (`data-approval-key`), as Allow for this chat; dsh
     * hides the composer while the card shows. If a dsh update changes that markup the button stops appearing. Upgrade
     * when dsh adds an approval action slot. */
    function RejectNote({ sessionId, useSessionStatus, store, t }) {
      const pending = useSessionStatus((snapshot) => snapshot.get(sessionId)?.pendingInteraction);
      const ask = pending !== undefined && pending !== null && pending.kind === 'approval' && pending.sessionId === sessionId && pending.answerable ? pending : null;
      const state = React.useSyncExternalStore(store.subscribe, () => (ask === null ? null : store.of(ask.key)));
      const [host, setHost] = React.useState(null);
      const [text, setText] = React.useState('');
      React.useEffect(() => {
        setHost(null);
        setText('');
        if (ask === null || createPortal === undefined) return undefined;
        let frame = 0;
        const find = () => {
          const card = document.querySelector(`[data-approval-key="${CSS.escape(ask.key)}"]`);
          const buttons = card === null ? [] : card.querySelectorAll('button');
          if (buttons.length > 0) setHost(buttons[buttons.length - 1].parentElement); // Reject / Allow once row
          else frame = requestAnimationFrame(find);
        };
        find();
        return () => { cancelAnimationFrame(frame); store.close(ask.key); };
      }, [ask?.key ?? null]); // dsh may rebuild the request object; the key stays, and so does the note that you type
      if (ask === null || host === null || state === null) return null;
      const send = () => { store.reject(ask, text); };
      const view = state.open
        ? React.createElement('div', { className: 'cp-rn', 'data-composer-plus-reject-note': '' },
          React.createElement('style', null, REJECT_NOTE_CSS),
          // No `value`: with it, React also writes the text into the element's child node on each key (`defaultValue`), and
          // that child change made the browser check the chat's `:has()` rules again (6 to 8 ms of style work per key at
          // CPU ×4 on dsh 0.3.0-rc.5, about 1 ms without). Each path that clears `text` also removes the field.
          React.createElement('textarea', {
            autoFocus: true, maxLength: REJECT_NOTE_MAX, readOnly: state.busy, placeholder: t('rejectNote.placeholder'), 'aria-label': t('rejectNote.placeholder'),
            onChange: (event) => setText(event.currentTarget.value),
            onKeyDown: (event) => {
              if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
              // While the note goes out, Esc keeps it: the field stays, and a retry after a failure needs the text.
              if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (!state.busy) { store.close(ask.key); setText(''); } }
              else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.stopPropagation(); send(); }
            },
          }),
          state.error === null ? null : React.createElement('p', { className: 'cp-rn-err', role: 'alert' }, t(state.noteSent ? 'rejectNote.rejectFailed' : 'rejectNote.failed', { error: state.error })),
          React.createElement('div', { className: 'cp-rn-row' },
            React.createElement(primitives.Button, { variant: 'outline', disabled: state.busy, onClick: () => { store.close(ask.key); setText(''); } }, t('rejectNote.cancel')),
            React.createElement(primitives.Button, { variant: 'primary', disabled: state.busy || text.trim() === '', onClick: send }, t('rejectNote.send'))))
        // The new field is empty, so `text` must be too: the store can close the field from outside (the same chat in a second
        // view), and then the old note is still in `text`.
        : React.createElement(primitives.Button, { variant: 'outline', title: t('rejectNote.title'), style: { order: -1 }, 'data-composer-plus-approval-action': '', onClick: () => { setText(''); store.open(ask.key); } }, t('rejectNote.button'));
      return createPortal(view, host, `reject-note-${ask.key}`);
    }

    /** Secret input (client store): the open `request_secret` asks of a chat from the Host (`GET ?sessionId`), and one answer
     * per ask at a time (rule 7: the Save button, Enter and Decline all go through `answer`). The value goes only into the
     * POST body; the store keeps no copy. `done` keeps "saved" / "declined" for the row after the ask closes. */
    const SECRET_ANSWER_ROUTE = '/api/composer-plus.secret-answer';
    const SECRETS_ROUTE = '/api/composer-plus.secrets';
    function createSecrets(request = (url, init) => fetch(url, init)) {
      const chats = new Map(); // sessionId → { asks, busy: Set(askId), error: Map(askId → text), done: Map(callId → 'saved'|'declined') }
      const listeners = new Set();
      const of = (id) => chats.get(id) ?? EMPTY_SECRETS;
      const patch = (id, next) => { chats.set(id, Object.freeze({ ...of(id), ...next })); for (const fn of [...listeners]) fn(); };
      const loads = new Map(); // sessionId → number of its last load: an older answer does not overwrite a newer one
      return {
        of,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        async load(sessionId) {
          const mine = (loads.get(sessionId) ?? 0) + 1;
          loads.set(sessionId, mine);
          try {
            const response = await request(`${SECRET_ANSWER_ROUTE}?sessionId=${encodeURIComponent(sessionId)}`);
            const data = await response.json();
            if (mine === loads.get(sessionId) && response.ok && Array.isArray(data?.asks)) patch(sessionId, { asks: Object.freeze(data.asks) });
          } catch { /* the card shows when the Host answers */ }
        },
        /** `{value}` saves, `{decline: true}` declines; true when the Host took it. */
        async answer(sessionId, ask, reply) {
          const state = of(sessionId);
          const value = typeof reply?.value === 'string' ? reply.value : undefined;
          if (ask === undefined || state.busy.has(ask.askId) || (reply?.decline !== true && (value === undefined || value === ''))) return false;
          patch(sessionId, { busy: new Set([...state.busy, ask.askId]), error: new Map([...state.error].filter(([k]) => k !== ask.askId)) });
          let ok = false; let reason;
          try {
            const response = await request(SECRET_ANSWER_ROUTE, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(reply?.decline === true ? { sessionId, askId: ask.askId, decline: true } : { sessionId, askId: ask.askId, value }) });
            const data = await response.json().catch(() => null);
            ok = response.ok; if (!ok) reason = data?.error ?? `HTTP ${response.status}`;
          } catch (error) { reason = String(error?.message ?? error); }
          const now = of(sessionId);
          if (ok) loads.set(sessionId, (loads.get(sessionId) ?? 0) + 1); // a load sent before this answer must not bring the ask back
          patch(sessionId, {
            busy: new Set([...now.busy].filter((k) => k !== ask.askId)),
            ...(ok ? { asks: Object.freeze(now.asks.filter((a) => a.askId !== ask.askId)), done: new Map([...now.done, [ask.callId, reply?.decline === true ? 'declined' : 'saved']]) } : { error: new Map([...now.error, [ask.askId, reason]]) }),
          });
          return ok;
        },
      };
    }
    const EMPTY_SECRETS = Object.freeze({ asks: Object.freeze([]), busy: new Set(), error: new Map(), done: new Map() });
    const SECRET_CSS = `.cp-sec{display:flex;flex-direction:column;gap:8px;margin:4px 0 8px;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-lg,10px);background:var(--dsw-alias-bg-l2,transparent)}
.cp-sec-h{display:flex;align-items:center;gap:6px;font-weight:500;color:var(--dsw-alias-label-primary)}
.cp-sec-p{margin:0;font-size:var(--dsh-content-font-size-secondary,13px);color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.cp-sec input{width:100%;box-sizing:border-box;padding:6px 8px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit}
.cp-sec-row{display:flex;justify-content:flex-end;gap:6px}
.cp-sec-note{margin:0;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.cp-sec-err{margin:0;font-size:12px;color:var(--dsw-alias-state-error-label,#d92d20)}
.cp-sec-done{font-size:var(--dsh-content-font-size-secondary,13px);color:var(--dsw-alias-label-secondary);padding:2px 0}`;
    /** One string argument of a tool call block: dsh 0.2.1 gives a lazy reader (`args.text(key)`), dsh 0.2.0 the raw JSON
     * (`argsRaw` while it runs, `call.argsRaw` in the result). */
    function secretArg(block, key) {
      try { const v = block?.args?.text?.(key); if (typeof v === 'string') return v; } catch { /* partial arguments */ }
      try { const v = JSON.parse(block?.argsRaw ?? block?.call?.argsRaw ?? '')?.[key]; return typeof v === 'string' ? v : undefined; } catch { return undefined; }
    }
    /** dsh folds the steps of a turn into a closed group (`hidden="until-found"`) even while the turn runs (the desktop
     * default "standard" view). The card waits for the user, so open each fold above it through dsh's own way: the
     * `beforematch` event that browser find sends (dsh's listener opens the group). After dsh's commit; no focus. */
    function revealSecretCard(card) {
      setTimeout(() => {
        if (!card.isConnected) return;
        for (let el = card.parentElement; el !== null; el = el.parentElement) {
          if (el.getAttribute('hidden') === 'until-found') el.dispatchEvent(new Event('beforematch'));
        }
        card.scrollIntoView?.({ block: 'nearest' });
      }, 0);
    }
    /** Secret input: dsh draws each `request_secret` call through this view (dsh's `tool.call.toolview` slot, keyed by the
     * tool name). While the call waits: the label, the purpose, a password field, **Save** and **Decline**. After it: one
     * line ("Saved" / "Declined" / the tool's own result line). The value is in the field and in the POST only. */
    function SecretRow({ sessionId, phase, block, callId, store, t }) {
      const state = React.useSyncExternalStore(store.subscribe, () => store.of(sessionId));
      const [value, setValue] = React.useState('');
      const revealed = React.useRef(null); // the ask whose folds this row opened: once per ask, a fold you close stays closed
      const running = phase === 'start';
      const ask = state.asks.find((a) => a.callId === callId);
      const found = ask !== undefined || state.done.has(callId);
      React.useEffect(() => {
        if (!running || found) return undefined;
        store.load(sessionId);
        // dsh can draw the row a moment before the Host keeps the request: ask again until it shows.
        const timer = setInterval(() => { store.load(sessionId); }, 1000);
        return () => clearInterval(timer);
      }, [running, found, sessionId, callId]);
      const label = secretArg(block, 'label') ?? ask?.label;
      const head = React.createElement('div', { className: 'cp-sec-h' }, React.createElement('span', { 'aria-hidden': true }, '🔒'), t('secret.title', { label: String(label ?? ask?.label ?? '') }));
      if (!running || ask === undefined) {
        const done = state.done.get(callId);
        const text = phase === 'preparing' ? t('secret.preparing') : done !== undefined ? t(`secret.${done}`) : phase === 'result' ? t(block?.isError ? 'secret.failed' : 'secret.answered') : t('secret.waiting');
        return React.createElement('div', { className: 'cp-sec-done', 'data-tool': 'request_secret', 'data-state': phase }, '🔒 ', String(label ?? ''), ' · ', text);
      }
      const busy = state.busy.has(ask.askId);
      const save = () => { if (value !== '') store.answer(sessionId, ask, { value }).then((ok) => { if (ok) setValue(''); }); };
      const error = state.error.get(ask.askId);
      const reveal = (node) => { if (node !== null && revealed.current !== ask.askId) { revealed.current = ask.askId; revealSecretCard(node); } };
      return React.createElement('div', { ref: reveal, className: 'cp-sec', 'data-tool': 'request_secret', 'data-state': 'running', 'data-composer-plus-secret': ask.askId },
        React.createElement('style', null, SECRET_CSS),
        head,
        ask.purpose ? React.createElement('p', { className: 'cp-sec-p' }, ask.purpose) : null,
        React.createElement('input', {
          type: 'password', autoComplete: 'off', spellCheck: false, value, readOnly: busy, maxLength: 8192, 'aria-label': t('secret.field', { label: ask.label }), placeholder: t('secret.field', { label: ask.label }),
          onChange: (event) => setValue(event.currentTarget.value),
          onKeyDown: (event) => {
            if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
            if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); save(); }
          },
        }),
        React.createElement('p', { className: 'cp-sec-note' }, t('secret.note')),
        error === undefined ? null : React.createElement('p', { className: 'cp-sec-err', role: 'alert' }, t('secret.error', { error })),
        React.createElement('div', { className: 'cp-sec-row' },
          React.createElement(primitives.Button, { variant: 'outline', disabled: busy, onClick: () => { store.answer(sessionId, ask, { decline: true }); } }, t('secret.decline')),
          React.createElement(primitives.Button, { variant: 'primary', disabled: busy || value === '', onClick: save }, t('secret.save'))));
    }

    /** macOS/OS notifications while dsh is in the background: a turn finished, or a chat waits for an approval,
     * a question or a plan review. Built on dsh's own Session status (`running`, `pendingInteraction`);
     * clicking a notification focuses dsh and opens that chat. Uses the web Notification API, which the desktop
     * app permits. Nothing is shown while the dsh window is focused. */
    /** Same request across snapshots: dsh may rebuild the object, but the key stays. */
    const sameAsk = (a, b) => a === b || (a != null && b != null && a.key !== undefined && a.key === b.key);
    /** Still waiting for the user: present, unchanged and not answered yet. */
    const stillWaiting = (pending, current) => pending != null && sameAsk(pending, current?.pendingInteraction) && pending.answerable !== false;
    function attentionKind(previous, status) {
      const pending = status === undefined ? undefined : status.pendingInteraction;
      if (pending !== undefined && pending !== null && (previous === undefined || !sameAsk(previous.pendingInteraction, pending))) {
        return pending.kind === 'approval' ? 'approval' : pending.kind === 'plan-review' ? 'planReview' : 'question';
      }
      // dsh sets `completionUnread` only for chats that are not open, so the open chat's finish is its running → idle edge.
      if (status !== undefined && previous !== undefined && previous.running === true && status.running === false && pending == null) return 'done';
      return null;
    }
    /** First non-empty line of a text, trimmed to a notification-friendly length. */
    const firstLine = (text, max = 140) => {
      const line = String(text ?? '').split('\n').map((l) => l.trim()).find((l) => l !== '') ?? '';
      return line.length > max ? `${line.slice(0, max - 1)}…` : line;
    };
    /** Notification body: the tool an approval is for, a question's first line, or the reply's opening line. */
    function attentionBody(kind, pending, reply, t) {
      if (kind === 'approval' && pending?.toolName) return t('notify.approvalTool', { tool: pending.toolName });
      if (kind === 'question') {
        const q = pending?.questions?.[0];
        const text = firstLine(q?.question ?? q?.header);
        if (text !== '') return t('notify.questionText', { text });
      }
      if (kind === 'done') {
        const text = firstLine(reply);
        if (text !== '' && !quietText(text)) return text; // a `[quiet]` reply is never shown: the plain "Finished."
      }
      return t(`notify.${kind}`);
    }
    /** Latest reply preview from dsh's `turnOutline` projection, when the session list carries it. */
    const replyOf = (sessionsList, sessionId) => {
      const outline = sessionsList.getSnapshot().projectionsBySession?.[sessionId]?.values?.turnOutline;
      return Array.isArray(outline) && outline.length > 0 ? outline[outline.length - 1]?.response : undefined;
    };
    /** Requests answered within this grace period never notify: "Allow for this chat" grants, Rewind and other
     * plugins answer an approval in milliseconds, and a notification for a request that is already gone is noise. */
    const ATTENTION_GRACE_MS = 1500;
    /** `ending(sessionId)` (optional): a promise of `{quiet, reply}` for the assistant chat's finished run (assistantEnd), or
     * undefined for another chat. A quiet run gives no notification and no badge; a run that is news says its `reply`. */
    function watchAttention(status, sessionsList, t, open, ending) {
      let last = status.getSnapshot();
      /** Per chat: the delivered notification and the request it was for (undefined for "finished"). */
      const shown = new Map();
      /** Per chat: a request waiting out the grace period before it may notify. */
      const waiting = new Map();
      const unread = new Set();
      // Dock / taskbar badge: chats that notified while dsh was in the background. Cleared when dsh is focused.
      const badge = () => {
        try {
          if (unread.size === 0) navigator.clearAppBadge?.()?.catch?.(() => {});
          else navigator.setAppBadge?.(unread.size)?.catch?.(() => {});
        } catch { /* badges are best-effort */ }
      };
      const deliver = (sessionId, kind, pending, current, reply) => {
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || document.hasFocus()) return;
        const row = sessionsList.getSnapshot().byId[sessionId];
        if (row !== undefined && row.origin === 'subagent') return; // the parent chat reports for its children
        const title = row === undefined ? 'DeepSeek Harness' : row.displayTitle;
        shown.get(sessionId)?.notification.close();
        const body = attentionBody(kind, current.pendingInteraction, kind === 'done' ? reply || replyOf(sessionsList, sessionId) : undefined, t);
        const notification = new Notification(title, { body, tag: `dsh:${sessionId}`, silent: false });
        notification.onclick = () => { window.focus(); open(sessionId); notification.close(); shown.delete(sessionId); unread.delete(sessionId); badge(); };
        shown.set(sessionId, { notification, pending });
        unread.add(sessionId);
        badge();
      };
      const notify = () => {
        const next = status.getSnapshot();
        const before = last;
        last = next;
        for (const [sessionId, entry] of [...waiting]) {
          if (stillWaiting(entry.pending, next.get(sessionId))) continue;
          clearTimeout(entry.timer); waiting.delete(sessionId);
        }
        // A request answered after its notification went out (here, elsewhere, or by a plugin): withdraw it.
        for (const [sessionId, entry] of [...shown]) {
          if (entry.pending === undefined || stillWaiting(entry.pending, next.get(sessionId))) continue;
          entry.notification.close(); shown.delete(sessionId);
          if (unread.delete(sessionId)) badge();
        }
        for (const [sessionId, current] of next) {
          const kind = attentionKind(before.get(sessionId), current);
          if (kind === null) continue;
          if (kind === 'done') {
            const check = ending?.(sessionId);
            if (check === undefined) deliver(sessionId, kind, undefined, current);
            else check.then((end) => { if (end?.quiet !== true && !stopped) deliver(sessionId, kind, undefined, current, end?.reply); }, () => { if (!stopped) deliver(sessionId, kind, undefined, current); });
            continue;
          }
          const pending = current.pendingInteraction;
          clearTimeout(waiting.get(sessionId)?.timer);
          const timer = setTimeout(() => {
            waiting.delete(sessionId);
            const latest = status.getSnapshot().get(sessionId);
            if (stillWaiting(pending, latest)) deliver(sessionId, kind, pending, latest);
          }, ATTENTION_GRACE_MS);
          waiting.set(sessionId, { pending, timer });
        }
      };
      const onFocus = () => { if (unread.size > 0) { unread.clear(); badge(); } };
      window.addEventListener('focus', onFocus);
      // Delivered notifications stay in Notification Center until clicked, answered, or replaced by a newer one.
      const off = status.subscribe(notify);
      let stopped = false;
      return () => {
        stopped = true; off(); window.removeEventListener('focus', onFocus);
        for (const entry of waiting.values()) clearTimeout(entry.timer);
        waiting.clear(); unread.clear(); badge();
      };
    }

    /** The assistant chat's newest finished run, from the Host (`assistant-status`, kept at the run's end): `{quiet: true}`
     * when it had only `[quiet]` texts (quietRun), else `{reply}`, its newest real text (runReply; '' when unknown). A chat
     * that is not the assistant chat any more, an older Host and a failed read: `{}`, so that run notifies as before. */
    const assistantEnd = async (sessionId) => {
      try {
        const response = await fetch(ASSISTANT_STATUS_ROUTE);
        const data = response.ok ? await response.json() : null;
        return data?.sessionId === sessionId ? { quiet: data.quiet === true, reply: typeof data.reply === 'string' ? data.reply : '' } : {};
      } catch { return {}; }
    };
    /** dsh gives the assistant chat a green dot (`completionUnread`) at each turn end that you did not see. A `[quiet]`
     * turn is no news (2026-11-19), so after it the chat gets back the dot state that it had before the turn: no dot when
     * you had read it. `api`: markReadApi (undefined: dsh's dots stay); `assistantId()`: the chat id or null.
     * ponytail: dsh paints the dot first and this takes it away after one Host read (a short blink while the window is
     * open); upgrade when dsh lets a plugin veto a completion dot. */
    function watchQuietDot(status, assistantId, api, ending = assistantEnd) {
      if (api === undefined) return () => {};
      let last = status.getSnapshot(); let stopped = false;
      const read = new Map(); // assistant chat → it had no dot when its turn started
      const off = status.subscribe(() => {
        const next = status.getSnapshot(); const before = last; last = next;
        const id = assistantId();
        if (typeof id !== 'string') return;
        const was = before.get(id); const now = next.get(id);
        if (now?.running === true && was?.running !== true) read.set(id, was?.completionUnread !== true);
        if (was?.running === true && now?.running === false && now.completionUnread === true && read.get(id) === true) {
          ending(id).then((end) => { if (end?.quiet === true && !stopped && status.getSnapshot().get(id)?.completionUnread === true) api.markRead([id]); }, () => {});
        }
        if (now?.running !== true) read.delete(id);
      });
      return () => { stopped = true; off(); };
    }
    /** Open waiting chat when idle: a chat that waits for you opens after nobody used dsh for IDLE_SWITCH_MS. Orange dot
     * (`pendingInteraction` of kind question, approval or plan review) chats come first, then green dot ones
     * (`completionUnread`: the turn finished while the chat was not on screen, not opened since); in each, the
     * longest-waiting one first. Nothing opens while a waiting chat is on screen, so the next one opens only after you
     * answer or leave that one. Opening a green chat clears its dot (dsh does that for the main view), so no other green
     * chat opens before your next key, pointer, wheel or touch input; otherwise all green chats would open one by one
     * while you are away, and you would come back to the last one with every other dot gone. Keys,
     * pointer moves and presses, wheel and touch, a focus change, a text selection, an open menu or dialog, and text in
     * the focused field count as work. No `scroll` listener: dsh scrolls a streaming reply by itself. It also runs while
     * dsh is in the background, and it never brings the window to the front. Nothing opens while the Assistant chat
     * (`assistantId()`, null without one) is dsh's open chat: its dots and notifications stay. */
    const IDLE_SWITCH_MS = 30000;
    const IDLE_ACTIVITY = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart', 'input', 'focus'];
    function busyNow() {
      const active = document.activeElement;
      const field = active != null && (active.isContentEditable === true || active.matches?.('textarea, input:not([type]), input[type="text"], input[type="search"]') === true);
      if (field && String(active.value ?? active.textContent ?? '').trim() !== '') return true;
      if (window.getSelection?.()?.isCollapsed === false) return true;
      return document.querySelector('[aria-modal="true"], dialog[open]:not([data-peek]), [role="menu"]') !== null;
    }
    /** The chats that wait for you, next first: orange dot (a question, an approval or a plan review that you can answer)
     * before green dot (`completionUnread`); in each group, the one that waits longest first (a tie keeps dsh's order).
     * dsh's status carries no time, so `waits` (wait key → `{ sessionId, since, done }`; the key is the request's key, or
     * `done:<id>` for a green chat) keeps when this caller first saw each wait: a new key starts at `now`, an ended one is
     * removed. dsh paints its dots only on top-level rows (a subagent's request shows in its parent chat), so subagent
     * rows and chats that are not in the list are left out. `onScreen`: a waiting chat is in dsh's main view.
     * Open waiting chat when idle and Next waiting chat both order by this, so they agree on "next". */
    function waitingOrder(statusSnapshot, byId, waits, now) {
      const live = new Set();
      const order = [];
      let onScreen = false;
      for (const [sessionId, current] of statusSnapshot) {
        const ask = current?.pendingInteraction;
        const row = byId[sessionId];
        if (row === undefined || row.origin === 'subagent') continue;
        // Orange wins over green in one chat.
        const key = ask != null ? (ask.answerable === false ? undefined : ask.key) : current?.completionUnread === true ? `done:${sessionId}` : undefined;
        if (key === undefined) continue;
        live.add(key);
        let wait = waits.get(key);
        if (wait === undefined) waits.set(key, wait = { sessionId, since: now, done: ask == null });
        if ((row.retainedBy?.mainView ?? 0) > 0) onScreen = true;
        order.push(wait);
      }
      for (const key of [...waits.keys()]) if (!live.has(key)) waits.delete(key);
      order.sort((a, b) => (a.done === b.done ? a.since - b.since : a.done ? 1 : -1)); // stable: a tie keeps dsh's order
      return { order, onScreen };
    }
    function watchIdleSwitch(status, sessionsList, open, assistantId) {
      let lastActive = Date.now();
      let timer;
      /** True after this opened a green chat: no other green chat opens until your next input (an orange one still can). */
      let held = false;
      const waits = new Map(); // see waitingOrder
      const check = () => {
        clearTimeout(timer); timer = undefined;
        const now = Date.now();
        const byId = sessionsList.getSnapshot()?.byId ?? {};
        const { order: [next], onScreen } = waitingOrder(status.getSnapshot(), byId, waits, now);
        const assistant = assistantId();
        if (next === undefined || onScreen || (held && next.done) || (typeof assistant === 'string' && (byId[assistant]?.retainedBy?.mainView ?? 0) > 0)) return;
        // The grace period keeps a request that a grant or a plugin answers at once from opening its chat.
        let at = Math.max(lastActive + IDLE_SWITCH_MS, next.since + ATTENTION_GRACE_MS);
        if (at <= now && busyNow()) { lastActive = now; at = now + IDLE_SWITCH_MS; }
        if (at > now) { timer = setTimeout(check, at - now); return; }
        lastActive = now; // a chat that cannot open (archived meanwhile) is tried again after the next idle time
        try { open(next.sessionId); held = next.done; } catch { /* the chat went away meanwhile */ }
      };
      // A pending timer reads `lastActive` when it fires; leaving a waiting chat changes its row's `retainedBy`, so the
      // session list wakes `check` then. An opened green chat waits for your input, which starts the next 30 s; a focus
      // change does not end that wait, because dsh can move the focus by itself when it opens the chat.
      const mark = (event) => { lastActive = Date.now(); if (held && event?.type !== 'focus') { held = false; check(); } };
      for (const type of IDLE_ACTIVITY) window.addEventListener(type, mark, { capture: true, passive: true });
      const offs = [status.subscribe(check), sessionsList.subscribe(check)];
      check();
      return () => {
        for (const off of offs) off();
        for (const type of IDLE_ACTIVITY) window.removeEventListener(type, mark, { capture: true });
        clearTimeout(timer); waits.clear();
      };
    }

    /** Next waiting chat: the chats that wait for you (waitingOrder), next first, without the chat on screen, as
     * `[{ sessionId, done }]`. It watches from the start, so each wait keeps the time it was first seen. A snapshot keeps
     * its identity until the list changes (useSyncExternalStore, dsh slot hooks). */
    function watchNextWaiting(status, sessionsList) {
      const waits = new Map();
      const listeners = new Set();
      let snapshot = [];
      const update = () => {
        const byId = sessionsList.getSnapshot()?.byId ?? {};
        const next = waitingOrder(status.getSnapshot(), byId, waits, Date.now()).order
          .filter((wait) => !((byId[wait.sessionId]?.retainedBy?.mainView ?? 0) > 0))
          .map(({ sessionId, done }) => ({ sessionId, done }));
        if (next.length === snapshot.length && next.every((wait, i) => wait.sessionId === snapshot[i].sessionId && wait.done === snapshot[i].done)) return;
        snapshot = next;
        for (const fn of [...listeners]) fn();
      };
      const offs = [status.subscribe(update), sessionsList.subscribe(update)];
      update();
      return {
        getSnapshot: () => snapshot,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        dispose: () => { for (const off of offs) off(); listeners.clear(); waits.clear(); },
      };
    }
    /** The Next waiting chat command on dsh's Keyboard shortcuts page, where the user can change its key. Default
     * Cmd+Shift+E (Ctrl+Shift+E): no dsh command and no Chrome shortcut uses it. No web Linux default, as in dsh's own
     * commands (the browser keeps Ctrl+Shift+key there). Returns the disposer. */
    const NEXT_WAITING_KEY = { code: 'KeyE', modifiers: ['primary', 'shift'] };
    function registerNextWaitingKey(shortcuts, t, count, open) {
      return registerCommand(shortcuts, {
        id: 'composerPlus.nextWaiting',
        label: () => t('nextWaiting.command'),
        aliases: ['next waiting chat', 'waiting chats', 'inbox'],
        regions: ['page', 'editable'],
        modals: [],
        resolve: () => (count() === 0 ? { status: 'blocked', reason: t('nextWaiting.none') } : { status: 'handled', run: open }),
      }, NEXT_WAITING_KEY, 'Next waiting chat');
    }
    /** A command on dsh's Keyboard shortcuts page with `key` as its default (no web Linux default, as in dsh's own
     * commands). dsh refuses a default that another command already has: then the command comes without a key, and the
     * user can set one. A second copy of the plugin (same id) gets no command. Returns the disposer. */
    function registerCommand(shortcuts, command, key, name) {
      for (const defaults of [Object.fromEntries(['desktop:macos', 'desktop:windows', 'desktop:linux', 'web:macos', 'web:windows'].map((p) => [p, key])), {}]) {
        try { return shortcuts.register({ ...command, defaults }); } catch (error) { console.warn('dsh-composer-plus: %s key:', name, error?.message ?? error); }
      }
      return () => {};
    }
    /** Task board: Cmd+Shift+K (Ctrl+Shift+K; K for kanban) opens the board from anywhere in dsh, also while the composer
     * has the focus. No dsh command uses it (dsh has Cmd+K for its session search), and no Chrome shortcut. */
    const BOARD_KEY = { code: 'KeyK', modifiers: ['primary', 'shift'] };
    function registerBoardKey(shortcuts, t, open) {
      return registerCommand(shortcuts, {
        id: 'composerPlus.taskBoard',
        label: () => t('board.title'),
        aliases: ['task board', 'kanban', 'board', 'tasks'],
        regions: ['page', 'editable'],
        modals: [],
        resolve: () => ({ status: 'handled', run: open }),
      }, BOARD_KEY, 'Task board');
    }

    /** Tether's green dots and dsh's own (`completionUnread`, which lives only in this window's memory) stay the same, both
     * ways. The Host keeps Tether's list (index.js UNREAD_PATH) and tells the phones. Each chat that dsh shows as read here
     * goes to the Host: when its dot goes away (opened here), when it finishes while it is open, and at each check when the
     * Host has it but dsh shows it idle without a dot in two checks in a row (so a status that is still on its way is not
     * a read). The first check (and the first after the Host kept no list) gives the Host each dsh dot that it does not
     * have (`add`), e.g. dots from before Mobile connect was on. After that, a dsh dot that the Host does not have was read
     * on a phone or in another window: the Host adds each finished turn before dsh's status tells this window, so it never
     * lacks a dot that it did not lose. This window then clears it (`api`: markReadApi; undefined: dsh's dots stay). A
     * check is dropped when dsh's status changed while it waited for the Host, or when the Host keeps no list (Mobile
     * connect off). `call(init)` is a fetch of the Host route that answers JSON or undefined.
     * ponytail: a chat that a phone reads in the moment before the first check gets its dot back (the first check cannot
     * tell it from an old dsh dot); it is rare (a page load or Mobile connect switched on) and the next read clears it. */
    const UNREAD_ROUTE = '/api/composer-plus.unread';
    const UNREAD_POLL_MS = 3000;
    function watchRead(status, sessionsList, call, api) {
      let last = status.getSnapshot();
      let host; // the Host's list at the last check; undefined before the first one
      let checking = false; let stopped = false;
      const post = (body) => call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const read = (ids) => { if (ids.length > 0) post({ sessionIds: ids }); };
      const check = async () => {
        if (checking || stopped || sessionsList.getSnapshot().phase !== 'ready') return;
        checking = true;
        try {
          const before = status.getSnapshot();
          const data = await call({ signal: AbortSignal.timeout(10000) });
          if (stopped || !Array.isArray(data?.unread)) return;
          if (data.on !== true) { host = undefined; return; } // no list kept now: the next one is compared with nothing
          if (status.getSnapshot() !== before) return;
          const now = new Set(data.unread);
          const add = []; const clear = []; const seen = [];
          for (const [id, row] of Object.entries(sessionsList.getSnapshot().byId)) {
            if (row?.origin === 'subagent') continue; // dsh paints dots only on top-level chats
            const current = before.get(id);
            if (current?.completionUnread === true) { if (!now.has(id)) (host === undefined ? add : clear).push(id); }
            else if (current?.running !== true && now.has(id) && host?.has(id)) seen.push(id);
          }
          if (clear.length > 0) api?.markRead(clear);
          read(seen);
          if (add.length === 0) { host = now; return; }
          // The first check ends when the Host has the dots: a failed `add` leaves it first, so the next check sends it again.
          const answer = await post({ add });
          if (!stopped && Array.isArray(answer?.unread)) host = new Set(answer.unread);
        } finally { checking = false; }
      };
      const onStatus = () => {
        const next = status.getSnapshot();
        const before = last;
        last = next;
        const ids = [];
        for (const [id, current] of next) {
          const previous = before.get(id);
          if (previous === undefined || current.completionUnread === true || current.running === true) continue;
          // dsh adds the dot in the same update as running → idle, so no dot then means the chat is open here.
          if (previous.completionUnread === true || (previous.running === true && current.running === false)) ids.push(id);
        }
        read(ids);
      };
      const offStatus = status.subscribe(onStatus);
      const offList = sessionsList.subscribe(() => { if (host === undefined) check(); });
      const timer = setInterval(check, UNREAD_POLL_MS);
      check();
      return () => { offStatus(); offList(); clearInterval(timer); stopped = true; };
    }

    /** Codex-style "Changes" page in the right sidebar: Uncommitted / Unstaged / Staged / Branch (vs upstream) with
     * per-file diffs from the Host half, plus "Last turn", which opens dsh's own turn review tab. */
    const CHANGES_KIND = 'composer-plus-changes';
    const CHANGES_ID = 'dsh-composer-plus/changes';
    const CHANGE_MODES = ['uncommitted', 'unstaged', 'staged', 'branch'];
    // `pending` (pending mode): `{ ref, target }`, the files that a branch brings into its target.
    const changesUrl = (sessionId, mode, commit, ws, pending) => `/api/composer-plus.changes?${new URLSearchParams({ sessionId, mode, ...(commit ? { commit } : {}), ...(pending ? { ref: pending.ref, target: pending.target } : {}), ...(ws ? { ws: '1' } : {}) })}`;
    const diffUrl = (sessionId, mode, path, commit, ws, pending) => `/api/composer-plus.diff?${new URLSearchParams({ sessionId, mode, path, ...(commit ? { commit } : {}), ...(pending ? { ref: pending.ref, target: pending.target } : {}), ...(ws ? { ws: '1' } : {}) })}`;
    /** Hide whitespace (`git diff -w`): one choice per device, kept in the app's browser storage. */
    const WS_KEY = 'dsh-composer-plus.changes.hideWhitespace';
    const readWs = () => { try { return localStorage.getItem(WS_KEY) === '1'; } catch { return false; } };
    const saveWs = (on) => { try { if (on) localStorage.setItem(WS_KEY, '1'); else localStorage.removeItem(WS_KEY); } catch { /* this page only */ } };
    /** The branch list of the chat's repository; with `ref`, that branch's commits; with `match` too, only how many of them
     * have a match in the main branch. */
    const graphUrl = (sessionId, ref, match) => `/api/composer-plus.graph?${new URLSearchParams({ sessionId, ...(ref ? { ref } : {}), ...(match ? { match: '1' } : {}) })}`;
    /** Ref tags of the branch list and the commit rows: local branches, remote branches, tags, a detached HEAD. */
    const REF_STYLE = {
      local: { background: 'var(--dsw-alias-state-success-tertiary, rgba(46,160,67,.15))', color: 'var(--dsw-alias-state-success-primary, #1a7f37)' },
      remote: { border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.4))' },
      tag: { background: 'rgba(210,153,34,.18)' },
      head: { background: 'var(--dsw-alias-state-error-tertiary, rgba(248,81,73,.15))', color: 'var(--dsw-alias-state-error-primary, #cf222e)' },
    };
    const REF_ORDER = { local: 0, head: 1, remote: 2, tag: 3 };
    const LINE_COLORS = {
      '+': { background: 'var(--dsw-alias-state-success-tertiary, rgba(46,160,67,.15))' },
      '-': { background: 'var(--dsw-alias-state-error-tertiary, rgba(248,81,73,.15))' },
      '@': { color: 'var(--dsw-alias-label-tertiary)' },
    };
    /** Unified patch body (from the first hunk on) as rows; headers are dropped. */
    function patchRows(patch) {
      const lines = String(patch ?? '').split('\n');
      const start = lines.findIndex((l) => l.startsWith('@@'));
      return start === -1 ? [] : lines.slice(start).filter((l, i, all) => !(i === all.length - 1 && l === ''));
    }
    /** One project's status from its visible chats: a pending question/approval/plan review wins, then an unread
     * completion (dsh's green dot: a finished chat you did not open yet must not hide behind a running one), then running
     * (a chat or its subagents). `running` always counts the running chats. Archived and blank chats never show status in
     * dsh, so they don't count here either. */
    function projectStatus(sessionIds, list, statuses, archived) {
      let pending; let running = 0; let done = 0;
      for (const id of sessionIds) {
        const summary = list.byId[id];
        if (summary === undefined || summary.blank || summary.origin === 'subagent' || archived.has(id)) continue;
        const status = statuses.get(id);
        const kind = status?.pendingInteraction?.kind;
        if (pending === undefined && (kind === 'approval' || kind === 'plan-review' || kind === 'question')) pending = kind;
        const children = list.projectionsBySession?.[id]?.values?.subagentCatalog ?? [];
        if ((status?.running ?? summary.running) === true
          || children.some((child) => (statuses.get(child.id)?.running ?? list.byId[child.id]?.running) === true)) running += 1;
        if (status?.completionUnread === true) done += 1;
      }
      if (pending !== undefined) return { state: 'warning', pending, running };
      if (done > 0) return { state: 'done', running };
      if (running > 0) return { state: 'ongoing', running };
      return null;
    }
    /** Moves that bring active projects (running or waiting for the user) to the top, keeping their relative order:
     * each active project that sits below an idle one goes before the first idle project. */
    function activeFirstMoves(items, active) {
      const firstIdle = items.findIndex((item) => !active.has(item.workspaceId));
      if (firstIdle === -1) return [];
      const anchor = items[firstIdle].workspaceId;
      return items.slice(firstIdle + 1).filter((item) => active.has(item.workspaceId)).map((item) => [item.workspaceId, anchor]);
    }
    /** Keeps active projects at the top of the sidebar with dsh's own reorder (the same move as dragging a project,
     * so dsh animates the rows). Projects are only ever moved up; finished ones stay where they are. */
    function watchActiveProjects(workspaces, sessionsList, status) {
      let moving = false; let again = false;
      const run = async () => {
        if (moving) { again = true; return; }
        moving = true;
        try {
          do {
            again = false;
            const snapshot = workspaces.list.getSnapshot();
            const list = sessionsList.getSnapshot();
            const statuses = status.getSnapshot();
            if (snapshot?.items === undefined || list === undefined || statuses === undefined) break;
            const archived = new Set(snapshot.archivedSessionIds ?? []);
            const active = new Set(snapshot.items.filter((item) => {
              const state = projectStatus(item.sessionIds, list, statuses, archived);
              return state !== null && (state.state === 'warning' || state.running > 0);
            }).map((item) => item.workspaceId));
            for (const [id, before] of activeFirstMoves(snapshot.items, active)) await workspaces.insertBefore(id, before);
          } while (again);
        } catch (error) {
          console.warn('dsh-composer-plus: project reorder rejected', error);
        } finally {
          moving = false;
        }
      };
      const schedule = () => { queueMicrotask(run); };
      const stops = [workspaces.list.subscribe(schedule), sessionsList.subscribe(schedule), status.subscribe(schedule)];
      schedule();
      return () => { for (const stop of stops) stop(); };
    }
    const PROJECT_STATUS = 'data-composer-plus-project-status';
    /** Shows the session status (spinner / waiting / done dot) on each project row, so a collapsed project still says
     * that one of its chats is working. dsh has no project-row slot.
     * shortcut: portals into rows found by `data-row-key="workspace:<id>"`; if dsh changes that markup the marker just
     * stops appearing. Upgrade when dsh adds a project-row slot. */
    /** A host span (attribute `attr`, inline style `css`) in each sidebar row whose `data-row-key` starts with `prefix`,
     * placed before the row's hover actions; a map row key (without the prefix) → host, kept up to date while dsh redraws
     * the rows. The hosts are removed on unmount. Shared by Project status and the branch badge.
     * shortcut: dsh has no always-visible row slot (its row action shows on hover only); if dsh changes this markup the
     * hosts are not made and nothing shows. */
    /** One MutationObserver on the page body for every feature that watches sidebar or composer markup (row hosts, project
     * and header buttons, option keys, Status order, Computers). It skips the changes inside dsh's chat rows
     * (`[data-chat-flow]`: a streamed reply changes them many times a second, and no subscriber reads them) and runs the
     * subscribers at most once per frame. `watchBody(fn, doc)` returns the unsubscriber; the last one stops the observer.
     * Without requestAnimationFrame (unit tests) the subscribers run at once. */
    const bodyWatchers = new WeakMap();
    const BODY_WATCH_ATTRS = ['aria-expanded', 'aria-labelledby'];
    const inChatFlow = (record) => { const el = record.target?.nodeType === 1 ? record.target : record.target?.parentElement; return el?.closest?.('[data-chat-flow]') != null; };
    function watchBody(fn, doc = document) {
      if (typeof MutationObserver === 'undefined' || doc?.body == null) return () => {};
      let w = bodyWatchers.get(doc);
      if (w === undefined) {
        const subs = new Set(); let queued = false;
        const run = () => { queued = false; for (const sub of [...subs]) sub(); };
        const observer = new MutationObserver((records) => {
          if (Array.isArray(records) && records.length > 0 && records.every(inChatFlow)) return;
          if (typeof requestAnimationFrame !== 'function') { run(); return; }
          if (!queued) { queued = true; requestAnimationFrame(run); }
        });
        observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: BODY_WATCH_ATTRS });
        w = { subs, observer };
        bodyWatchers.set(doc, w);
      }
      const mine = w;
      mine.subs.add(fn);
      return () => {
        mine.subs.delete(fn);
        if (mine.subs.size === 0 && bodyWatchers.get(doc) === mine) { mine.observer.disconnect(); bodyWatchers.delete(doc); }
      };
    }
    function useRowHosts(prefix, attr, css, rowAttr = 'data-row-key') {
      const [hosts, setHosts] = React.useState(new Map());
      React.useLayoutEffect(() => {
        if (createPortal === undefined) return undefined;
        let current = new Map();
        const scan = () => {
          const next = new Map();
          for (const row of document.querySelectorAll(prefix ? `[${rowAttr}^="${prefix}"]` : `[${rowAttr}]`)) {
            const key = row.getAttribute(rowAttr).slice(prefix.length);
            let host = row.querySelector(`:scope > [${attr}]`);
            if (host === null) {
              host = document.createElement('span');
              host.setAttribute(attr, '');
              host.style.cssText = css;
              // Before the hover actions, so the marker sits where a session row shows its status.
              const actions = [...row.children].find((child) => child.querySelector('button') !== null);
              row.insertBefore(host, actions ?? null);
            }
            next.set(key, host);
          }
          if (current.size === next.size && [...next].every(([k, h]) => current.get(k) === h)) return;
          current = next;
          setHosts(next);
        };
        scan();
        const unwatch = watchBody(scan);
        return () => {
          unwatch();
          for (const host of document.querySelectorAll(`[${attr}]`)) host.remove();
        };
      }, []);
      return hosts;
    }
    /** Branch badge: the git branch of each chat's folder at its newest turn (the Host records it at each turn start and
     * end), as a small pill on the chat row in the sidebar's "In one list" view (under a project row the folder is known). The Host switch store (`createMobile(BRANCH_ROUTE)`) holds the
     * list: its GET and POST both answer `{on, branches}`, and its newest answer wins. It is read at start, by the switch,
     * and again shortly after a chat stops running (its turn ended); not when the badge mounts, so a read never passes the
     * switch's own POST. Rows with no recorded branch (not a repository, a turn before the plugin came) show none. */
    const BRANCH_ROUTE = '/api/composer-plus.branches';
    const SESSION_BRANCH = 'data-composer-plus-branch-badge';
    /** The project row that dsh draws above a chat row (its project and project tree views; "In one list" has none): the
     * nearest group that holds both. ponytail: reads dsh's sidebar markup (`data-row-key`); without it the pill shows. */
    const projectRowOf = (row) => {
      for (let group = row?.parentElement; group != null && group !== document.body; group = group.parentElement) {
        const head = [...group.children].find((child) => child.getAttribute?.('data-row-key')?.startsWith('workspace:')
          || child.querySelector?.(':scope > [data-row-key^="workspace:"]'));
        if (head === undefined) continue;
        const key = head.getAttribute('data-row-key') ?? head.querySelector(':scope > [data-row-key^="workspace:"]').getAttribute('data-row-key');
        return key.slice('workspace:'.length);
      }
      return undefined;
    };
    /** Narrow store selectors: one text per derived value, so React renders again only when that value changes. */
    const runningIdsKey = (statuses) => (statuses instanceof Map ? [...statuses].filter(([, s]) => s?.running === true || s?.state === 'running' || s?.state === 'ongoing').map(([id]) => id).sort().join('\n') : '');
    const unreadIdsKey = (statuses) => (statuses instanceof Map ? [...statuses].filter(([, s]) => s?.completionUnread === true).map(([id]) => id).sort().join('\n') : '');
    function SessionBranchBadges({ branchSwitch, useSessionStatus, t }) {
      const state = React.useSyncExternalStore(branchSwitch.subscribe, branchSwitch.getSnapshot);
      const map = state.on === true && state.branches !== null && typeof state.branches === 'object' ? state.branches : {};
      // Only the running chats (as one text, so an unrelated status change renders nothing).
      const runningKey = useSessionStatus?.(runningIdsKey) ?? '';
      const running = React.useRef(new Set());
      // A chat that stops running ended a turn: the Host has just recorded its branch (read once more after 500 ms).
      React.useEffect(() => {
        const now = new Set(runningKey === '' ? [] : runningKey.split('\n'));
        const stopped = [...running.current].some((id) => !now.has(id));
        running.current = now;
        if (!stopped) return undefined;
        const timer = setTimeout(() => branchSwitch.refresh(), 500);
        return () => clearTimeout(timer);
      }, [runningKey]);
      const hosts = useRowHosts('session:', SESSION_BRANCH, 'display:inline-flex;align-items:center;flex:none;min-width:0;max-width:96px;margin-left:4px');
      if (createPortal === undefined) return null;
      const portals = [];
      for (const [id, host] of hosts) {
        const branch = map[id];
        if (typeof branch !== 'string' || branch === '' || !host.isConnected) continue;
        // A chat under a project row (dsh's Workspaces views, Ungrouped too) shows no pill: its folder is the row above.
        if (projectRowOf(host.parentElement) !== undefined) continue;
        const label = t('branch.badge', { branch });
        portals.push(createPortal(React.createElement('span', { title: label, 'aria-label': label, 'data-composer-plus-branch-name': branch,
          style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11, lineHeight: '16px', padding: '0 5px', borderRadius: 4,
            color: 'var(--dsw-alias-label-secondary)', background: 'var(--dsw-alias-bg-module-platform, rgba(127,127,127,.14))' } }, branch), host, id));
      }
      return React.createElement(React.Fragment, null, ...portals);
    }
    /** The chats whose status a project row shows, by project id: its own chats and, in "Workspace tree" (`tree`), also
     * the chats of every project inside its folder at any depth (dsh draws those inside it, so a collapsed parent still
     * says that a branch folder below it works). */
    function treeSessionIds(items, tree) {
      const out = new Map(items.map((item) => [item.workspaceId, [...item.sessionIds]]));
      if (!tree) return out;
      const parents = parentProjects(items);
      for (const item of items) for (let up = parents.get(item.workspaceId); up !== undefined; up = parents.get(up)) out.get(up).push(...item.sessionIds);
      return out;
    }
    /** dsh's Ungrouped chats: each chat in the list that no project holds (dsh's `groupByWorkspace` rule). */
    function ungroupedIds(items, list) {
      const grouped = new Set(items.flatMap((item) => item.sessionIds));
      return (list.ids ?? []).filter((id) => !grouped.has(id));
    }
    function ProjectStatusMarkers({ useWorkspaces, useSessions, useSessionStatus, t }) {
      const workspaces = useWorkspaces((state) => state);
      const list = useSessions((state) => state);
      const statuses = useSessionStatus((state) => state);
      // Read at each render: a view change moves the nested project rows, and the row scan below renders this again.
      const tree = groupByOf() === 'workspace-tree';
      const byKey = React.useMemo(() => {
        const out = new Map();
        const items = workspaces?.items;
        if (items === undefined || list === undefined || statuses === undefined) return out;
        const archived = new Set(workspaces.archivedSessionIds ?? []);
        // dsh's Ungrouped row has the key `workspace:` (no project id) and holds the chats that no project holds.
        for (const [key, ids] of treeSessionIds(items, tree).set('', ungroupedIds(items, list))) {
          const status = projectStatus(ids, list, statuses, archived);
          if (status !== null) out.set(key, status);
        }
        return out;
      }, [workspaces, list, statuses, tree]);
      const hosts = useRowHosts('workspace:', PROJECT_STATUS, 'display:inline-flex;align-items:center;gap:4px;flex:none;margin-left:4px');
      if (createPortal === undefined || primitives.StateDot === undefined) return null;
      const portals = [];
      for (const [key, host] of hosts) {
        const status = byKey.get(key);
        if (status === undefined || !host.isConnected) continue;
        const label = status.state === 'warning' ? t(`project.${status.pending}`)
          : status.state === 'ongoing' ? t('project.running', { count: String(status.running) })
          : status.running > 0 ? `${t('project.done')} · ${t('project.running', { count: String(status.running) })}` : t('project.done');
        portals.push(createPortal(React.createElement('span', { title: label, style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
          React.createElement(primitives.StateDot, { state: status.state }),
          React.createElement('span', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } }, label)),
        host, key));
      }
      return React.createElement(React.Fragment, null, ...portals);
    }

    /** Sidebar → view options → "Active in the last 2 hours": while it is selected, projects without chat activity in
     * that time are hidden. The choice is kept on this device. */
    const RECENT_MS = 2 * 60 * 60 * 1000;
    const RECENT_KEY = 'dsh-composer-plus.recentProjects';
    const RECENT_HOST = 'data-composer-plus-recent-projects';
    /** dsh's "Workspace tree" nesting: the nearest other project whose folder holds this one (the same rule as dsh's
     * `owningParentFolder`: Host spelling, case-sensitive, trailing slashes ignored, Windows separators as `/`). */
    const folderOf = (path) => (/^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\') ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '');
    function parentProjects(items) {
      const folders = items.map((item) => [item.workspaceId, folderOf(String(item.path ?? ''))]);
      return new Map(folders.map(([id, child]) => {
        let owner; let length = -1;
        for (const [other, root] of folders) if (other !== id && root.length > length && child !== root && child.startsWith(`${root}/`)) { owner = other; length = root.length; }
        return [id, owner];
      }));
    }
    /** What "Active in the last 2 hours" hides: `projects` (row keys; '' = chats outside any project) and, in "Workspace
     * tree" (`tree`), `sessions` (chat ids). A chat is active when it is open, running, waiting for you, finished but not
     * opened yet (dsh's done dot) or updated after `cutoff`. A project stays when one of its chats is active; in the tree,
     * also when a project inside its folder stays (dsh draws a child project inside its parent, so hiding the parent hid
     * the active child). In the tree, the other chats of a project that stays are hidden too. Archived, blank and subagent
     * chats are never active, as in dsh's own row status. "In one list" has no project rows, so nothing is hidden there. */
    function staleRows(workspaces, list, statuses, cutoff, tree = false) {
      const archived = new Set(workspaces.archivedSessionIds ?? []);
      const groups = [...workspaces.items.map((item) => ({ key: item.workspaceId, sessionIds: item.sessionIds })),
        { key: '', sessionIds: ungroupedIds(workspaces.items, list) }];
      const recent = (id) => {
        const summary = list.byId[id];
        if (summary === undefined || summary.origin === 'subagent') return false;
        return (summary.retainedBy?.mainView ?? 0) > 0 || (!summary.blank && !archived.has(id) && summary.updatedAt >= cutoff)
          || projectStatus([id], list, statuses, archived) !== null;
      };
      const kept = new Set(groups.filter((group) => group.sessionIds.some(recent)).map((group) => group.key));
      if (tree) {
        const parents = parentProjects(workspaces.items);
        for (const key of [...kept]) for (let up = parents.get(key); up !== undefined && !kept.has(up); up = parents.get(up)) kept.add(up);
      }
      const sessions = tree ? groups.filter((group) => kept.has(group.key)).flatMap((group) => group.sessionIds.filter((id) => !recent(id))) : [];
      return { projects: groups.filter((group) => !kept.has(group.key)).map((group) => group.key), sessions };
    }
    /** dsh's sidebar grouping, from its own saved view store (`dsh.workspace.view.v5`, 0.2.0-rc.2 to 0.2.1-rc.3).
     * ponytail: dsh does not give plugins this store. If dsh renames it, the tree is treated as "WorkSpace" (no chat
     * rows hidden, parents not kept). Upgrade when dsh shares its view store. */
    const VIEW_KEY = 'dsh.workspace.view.v5';
    const groupByOf = () => { try { return JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null')?.groupBy; } catch { return undefined; } };
    /** Adds the option to dsh's view options menu and hides the other projects with one style rule, so rows that dsh
     * draws again stay hidden. A project row sits in its section directly or in dsh's hover card; hiding the section
     * hides its chats too.
     * ponytail: dsh has no slot in that menu. The rows go into its list (found by the `viewOptionsMenu` class while dsh
     * portals it to <body>), and sections are found by dsh's `--dsh-workspace-indent` style. If dsh changes either, the
     * option is not shown or every project stays shown. Upgrade when dsh adds a menu slot. */
    function RecentProjectsFilter({ useWorkspaces, useSessions, useSessionStatus, t }) {
      const workspaces = useWorkspaces((state) => state);
      const list = useSessions((state) => state);
      const statuses = useSessionStatus((state) => state);
      const [on, setOn] = React.useState(() => { try { return localStorage.getItem(RECENT_KEY) === '1'; } catch { return false; } });
      const [now, setNow] = React.useState(() => Date.now());
      const [host, setHost] = React.useState(null);
      React.useEffect(() => {
        if (!on) return undefined;
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), 60000); // a project goes quiet while nothing else changes
        return () => clearInterval(timer);
      }, [on]);
      React.useEffect(() => {
        const scan = () => {
          const menu = [...document.body.children].find((el) => el.matches('[role="menu"][class*="viewOptionsMenu"]'));
          const rows = menu?.querySelector(':scope > [role="presentation"]') ?? null;
          let next = rows?.querySelector(`:scope > [${RECENT_HOST}]`) ?? null;
          if (rows !== null && next === null) {
            next = document.createElement('div');
            next.setAttribute(RECENT_HOST, '');
            rows.append(next);
          }
          setHost(next);
        };
        scan();
        const observer = new MutationObserver(scan);
        observer.observe(document.body, { childList: true }); // the open menu is a direct child of <body>
        return () => { observer.disconnect(); document.querySelector(`[${RECENT_HOST}]`)?.remove(); };
      }, []);
      // Unlike dsh's own rows, this one keeps the menu open (and the focus on the row), so the result shows at once.
      const toggle = () => {
        try { if (on) localStorage.removeItem(RECENT_KEY); else localStorage.setItem(RECENT_KEY, '1'); } catch { /* storage blocked: this page only */ }
        setOn(!on);
      };
      // Read at each render: a group change in dsh's menu closes the menu, which renders this again (see the scan above).
      const hidden = on && workspaces?.items !== undefined && list !== undefined && statuses !== undefined
        ? staleRows(workspaces, list, statuses, now - RECENT_MS, groupByOf() === 'workspace-tree') : { projects: [], sessions: [] };
      // A project row and its chats sit in one section (a pinned project's top copy too); a chat row sits in the section
      // directly or in dsh's hover card.
      const rule = [...hidden.projects.map((key) => {
        const row = `[data-row-key=${JSON.stringify(`workspace:${key}`)}]`;
        return `[style*="--dsh-workspace-indent"]:has(> ${row}, > * > ${row}),\n[${PIN_COPY}=${JSON.stringify(key)}]`;
      }), ...hidden.sessions.map((id) => {
        const row = `[data-row-key=${JSON.stringify(`session:${id}`)}]`;
        return `[style*="--dsh-workspace-indent"] > ${row},\n[style*="--dsh-workspace-indent"] > :has(> ${row})`;
      })].join(',\n');
      const { MenuItemButton, IconAlarmClockOutlineRegular: Clock, IconCheckOutlineRegular: Check } = primitives;
      const option = host === null || MenuItemButton === undefined || createPortal === undefined ? null : createPortal(React.createElement(React.Fragment, null,
        React.createElement('div', { role: 'separator', style: { height: 0.5, margin: '3px 2px', background: 'var(--dsw-alias-border-l2)' } }),
        React.createElement('div', { role: 'presentation', style: { padding: '3px 8px', fontSize: 11, lineHeight: '15px', color: 'var(--dsw-alias-label-tertiary)' } }, t('recentProjects.label')),
        React.createElement(MenuItemButton, { icon: Clock === undefined ? undefined : React.createElement(Clock, {}), onSelect: toggle },
          React.createElement('span', { 'data-composer-plus-recent-option': '', style: { display: 'flex', alignItems: 'center', gap: 6 } },
            React.createElement('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } }, t('recentProjects.option')),
            on ? React.createElement('span', { 'aria-hidden': true, style: { display: 'inline-flex', flex: 'none', color: 'var(--dsw-alias-label-primary)' } },
              Check === undefined ? '✓' : React.createElement(Check, { size: 14 })) : null,
            on ? React.createElement('span', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } }, t('recentProjects.selected')) : null))),
      host);
      return React.createElement(React.Fragment, null, rule === '' ? null : React.createElement('style', null, `${rule} { display: none !important; }`), option);
    }

    /** Number of mounted legacy project menus (ProjectPathMenu) that can handle right-clicks on dsh < 0.2.2. The
     * assistantTodos fallback menu stays silent while one of them is mounted. */
    let legacyProjectMenus = 0;
    /** Right-click on a project row opens a small menu at the pointer with "Copy path" (the project's full folder path).
     * ponytail: dsh has no project-row menu slot, so the row is found by dsh's `data-row-key="workspace:<id>"`; if dsh
     * changes it, right-click keeps the browser's own menu. Upgrade when dsh adds a project-row menu slot. */
    function ProjectPathMenu({ useWorkspaces, t, pins, copyEnabled, scopeOf }) {
      const items = useWorkspaces((state) => state?.items);
      const live = React.useRef(items); live.current = items;
      const [menu, setMenu] = React.useState(null);
      React.useEffect(() => {
        const usable = primitives.Menu !== undefined && (!!pins || primitives.writeClipboard !== undefined);
        if (usable) legacyProjectMenus += 1;
        const open = (event) => {
          if (event.defaultPrevented || scopeOf?.()?.contextMenus?.register) return;
          const row = event.target?.closest?.('[data-row-key^="workspace:"]');
          const id = row?.getAttribute('data-row-key').slice('workspace:'.length) ?? event.target?.closest?.(`[${PIN_COPY}]`)?.getAttribute(PIN_COPY);
          const path = id ? live.current?.find((item) => item.workspaceId === id)?.path : undefined;
          if (!path) return;
          const rect = event.type === 'keydown' ? event.target.getBoundingClientRect() : null;
          event.preventDefault();
          setMenu({ x: rect?.left ?? event.clientX, y: rect?.bottom ?? event.clientY, path, id, keyboard: !!rect });
        };
        const key = (e) => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) open(e); };
        document.addEventListener('contextmenu', open, !!pins);
        if (pins) document.addEventListener('keydown', key, true);
        return () => {
          if (usable) legacyProjectMenus -= 1;
          document.removeEventListener('contextmenu', open, !!pins); if (pins) document.removeEventListener('keydown', key, true);
        };
      }, []);
      const { Menu, writeClipboard, IconCopyOutlineRegular: Copy } = primitives;
      if (Menu === undefined || (!pins && writeClipboard === undefined)) return null;
      const actions = [];
      const pinned = menu && pins?.has(menu.id);
      if (projectSearchRequest.isEnabled()) actions.push({ id: 'project-search', label: t('status.projectSearchMenu'),
        icon: React.createElement('span', { ref: (el) => { if (el && menu?.keyboard) requestAnimationFrame(() => el.closest('[role="menuitem"]')?.focus()); } },
          lineIcon('M7 2.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zm3.6 8.4 3 3')) });
      if (pins) actions.push({ id: 'project-pin', label: t(pinned ? 'projectPin.unpin' : 'projectPin.pin'),
        icon: React.createElement('span', { ref: (el) => { if (el && menu?.keyboard) requestAnimationFrame(() => el.closest('[role="menuitem"]')?.focus()); } },
          lineIcon('M6 2h6l-1 5 2 2H9l-4 5 2-5H3l3-2z')) });
      if (writeClipboard && (!pins || copyEnabled())) actions.push({ id: 'copy-path', label: t('projectMenu.copyPath'), ...(Copy === undefined ? {} : { icon: React.createElement(Copy, {}) }) });
      return pointMenu(menu, { open: menu !== null, autoFocus: true, dense: true, items: actions,
        onClose: () => setMenu(null),
        onSelect: (action) => {
          setMenu(null);
          if (!menu || !live.current?.some((w) => w.workspaceId === menu.id && w.path === menu.path)) return;
          if (action === 'project-search') projectSearchRequest.open(menu.id);
          else if (action === 'project-pin') pins.set(menu.id, !pinned, new Set(live.current.map((w) => w.workspaceId)));
          else if (!pins || copyEnabled()) writeClipboard(menu.path);
        },
      });
    }
    /** Fallback project menu for dsh 0.2.0/0.2.1 (no native contextMenus): when neither copyProjectPath nor projectPin
     * mounts ProjectPathMenu, assistantTodos still needs a right-click entry for Search in this project. It stays silent
     * while a legacy ProjectPathMenu is mounted or the native context menu is available. */
    function ProjectSearchMenu({ useWorkspaces, t }) {
      const items = useWorkspaces((state) => state?.items);
      const live = React.useRef(items); live.current = items;
      const [menu, setMenu] = React.useState(null);
      React.useEffect(() => {
        const open = (event) => {
          if (event.defaultPrevented || projectSearchRequest.hasNative?.() || legacyProjectMenus > 0 || !projectSearchRequest.isEnabled()) return;
          const row = event.target?.closest?.('[data-row-key^="workspace:"]');
          const id = row?.getAttribute('data-row-key').slice('workspace:'.length) ?? event.target?.closest?.(`[${PIN_COPY}]`)?.getAttribute(PIN_COPY);
          if (!id || !live.current?.some((w) => w.workspaceId === id)) return;
          const rect = event.type === 'keydown' ? event.target.getBoundingClientRect() : null;
          event.preventDefault();
          setMenu({ x: rect?.left ?? event.clientX, y: rect?.bottom ?? event.clientY, id, keyboard: !!rect });
        };
        const key = (e) => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) open(e); };
        document.addEventListener('contextmenu', open);
        document.addEventListener('keydown', key, true);
        return () => { document.removeEventListener('contextmenu', open); document.removeEventListener('keydown', key, true); };
      }, []);
      const { Menu } = primitives;
      if (Menu === undefined) return null;
      return pointMenu(menu, { open: menu !== null, autoFocus: true, dense: true,
        items: [{ id: 'project-search', label: t('status.projectSearchMenu'),
          icon: React.createElement('span', { ref: (el) => { if (el && menu?.keyboard) requestAnimationFrame(() => el.closest('[role="menuitem"]')?.focus()); } },
            lineIcon('M7 2.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zm3.6 8.4 3 3')) }],
        onClose: () => setMenu(null),
        onSelect: (action) => {
          setMenu(null);
          if (!menu || !live.current?.some((w) => w.workspaceId === menu.id)) return;
          if (action === 'project-search') projectSearchRequest.open(menu.id);
        },
      });
    }
    /** Pin project: an item in dsh's project menu (right-click or the row's "…" button) pins a project. Every pinned
     * project shows above every unpinned project and group, in pin order, with a pin mark. A pinned project that sits
     * inside a group in "Workspace tree" also keeps its place inside the group, and its top copy carries the group
     * name as a small label. The pins are project ids in this browser's storage (like dsh's own view store
     * `dsh.workspace.view.v5`), so a rename keeps the pin, and dsh's saved order never changes: unpin gives dsh's
     * order back.
     * ponytail: dsh has no project order slot. The order is an inline CSS `order` on the project's section (the element
     * with dsh's `--dsh-workspace-indent` style that holds the row `data-row-key="workspace:<id>"`) and a flex column on
     * its parent. A nested pinned project gets a second section at the top of the root list: a clone of its section
     * subtree (`data-composer-plus-pinned-copy`), made again only when the original row changes, without ids, row
     * keys, Tab stops and buttons, and with the root `aria-hidden`, so the Tab key and a screen reader keep dsh's order
     * and a drag cannot put a project above a pinned one. In a collapsed group dsh draws no row of the project, so its
     * copy is made from the collapsed group row with the project's title. A click on the copy clicks the original row
     * (or the collapsed group's row, which expands the group); a right-click opens dsh's project menu for the project.
     * If dsh changes this markup, the pins change no order (the mark and the menu item stay). Upgrade when dsh adds a
     * project pin or an order slot. */
    const PIN_KEY = 'dsh-composer-plus.projectPins';
    const PIN_MARK = 'data-composer-plus-project-pin';
    const PIN_COPY = 'data-composer-plus-pinned-copy';
    const PIN_COPY_ROW = 'data-composer-plus-pinned-copy-row';
    const PIN_TEMPLATE = 'data-composer-plus-pin-template';
    const PIN_SECTION = '[style*="--dsh-workspace-indent"]';
    const PIN_PROPS = ['order', 'display', 'flexDirection', 'marginTop'];
    /** The stored pins (unique ids, in pin order); null when this browser's storage cannot be read. */
    const readPins = () => {
      let raw; try { raw = localStorage.getItem(PIN_KEY); } catch { return null; }
      try { const ids = JSON.parse(raw ?? '[]'); return Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string' && id !== ''))] : []; } catch { return []; }
    };
    /** The project ids of a workspaces list snapshot; undefined while it loads (only a loaded list says which projects
     * are gone). */
    const pinKnown = (now) => (now?.phase === 'ready' && Array.isArray(now.items) && now.items.length > 0 ? new Set(now.items.map((item) => item.workspaceId)) : undefined);
    function createProjectPins() {
      let pins = readPins() ?? [];
      const listeners = new Set();
      const emit = (next) => { if (next.join('\n') === pins.join('\n')) return; pins = next; for (const fn of [...listeners]) fn(); };
      const onStorage = (event) => { if (event.key === null || event.key === PIN_KEY) emit(readPins() ?? pins); }; // another window
      return {
        getSnapshot: () => pins,
        subscribe: (fn) => {
          if (listeners.size === 0) { window.addEventListener?.('storage', onStorage); emit(readPins() ?? pins); }
          listeners.add(fn);
          return () => { listeners.delete(fn); if (listeners.size === 0) window.removeEventListener?.('storage', onStorage); };
        },
        has: (id) => (readPins() ?? pins).includes(id),
        /** Pins (`on`) or unpins one project on the newest stored list, so the change of another window stays. A new pin goes
         * first, as dsh's own chat pins do. `known`: the ids of the loaded project list (undefined while it loads); the pins
         * of other ids (removed projects) go. */
        set: (id, on, known) => {
          const next = (readPins() ?? pins).filter((other) => other !== id && (known === undefined || known.has(other)));
          if (on) next.unshift(id);
          try { localStorage.setItem(PIN_KEY, JSON.stringify(next)); } catch { /* storage blocked: this page only */ }
          emit(next);
        },
      };
    }
    /** The section of a project row and its roots: `section` (the row's own project section), `root` (the `[role="tree"]`
     * list that holds it, when dsh draws it in one) and `parent` (the nearest section above it, its group in the tree
     * view; undefined at the top level). */
    function pinSectionOf(row) {
      let section;
      for (let el = row?.parentElement; el !== null && el !== undefined && el !== document.body; el = el.parentElement) {
        if (el.matches?.(PIN_SECTION)) { section = el; break; }
      }
      if (section === undefined || section.hasAttribute?.(PIN_COPY)) return {};
      let root; let parent;
      for (let el = section.parentElement; el !== null && el !== document.body && (root === undefined || parent === undefined); el = el.parentElement) {
        if (parent === undefined && el.matches?.(PIN_SECTION)) parent = el;
        if (root === undefined && el.getAttribute?.('role') === 'tree') root = el;
      }
      return { section, root, parent };
    }
    /** The inline styles that show the pinned projects (`pins`: ids in pin order) above every unpinned project and
     * group: element → props. A pinned project at the top level keeps its section there; a pinned project inside a
     * group keeps its place in the group and gets a second section (`PIN_COPY`) in the root list. The copies are
     * elements of the returned map too (also while their group is collapsed), so the caller styles them like the
     * originals. */
    function pinStyles(pins) {
      const want = new Map();
      if (pins.length === 0) return want;
      const rank = new Map(pins.map((id, i) => [id, i - pins.length]));
      for (const row of document.querySelectorAll('[data-row-key^="workspace:"]')) {
        const order = rank.get(row.getAttribute('data-row-key').slice('workspace:'.length));
        if (order === undefined) continue;
        const { section } = pinSectionOf(row);
        if (section?.parentElement == null) continue;
        // Inside its own parent the pinned projects come first (the group list and the root list alike).
        want.set(section, { order: String(order) });
        want.set(section.parentElement, { display: 'flex', flexDirection: 'column' });
      }
      // Nested in a group: the pinned project also stands at the top of the root list, in pin order. The copy itself is
      // kept by syncPinCopies; here only its order joins the root list's flex order.
      for (const [id, { copy }] of pinCopies) {
        const order = rank.get(id);
        if (order === undefined || copy.parentElement == null) continue;
        want.set(copy, { order: String(order) });
        want.set(copy.parentElement, { display: 'flex', flexDirection: 'column' });
      }
      for (const [parent, props] of [...want]) {
        if (props.display === undefined) continue;
        // ponytail: a section that Recent projects hides still counts here, so its first visible neighbour can get a 4px gap
        // (cosmetic, both features on). Upgrade path: skip sections with a computed `display: none`.
        const sections = [...parent.children].filter((el) => el.matches?.(PIN_SECTION));
        const rankOf = (el) => Number(want.get(el)?.order ?? 0);
        const first = sections.reduce((a, b) => (rankOf(b) < rankOf(a) ? b : a), sections[0]);
        // dsh's gap rule (`.groupSection + .groupSection { margin-top: 4px }`) follows the DOM order, also in the
        // flex column: the DOM-first section gets no gap from the stylesheet. When another section is shown first,
        // the shown-first section needs an inline 0 and the DOM-first section an inline 4px. A top copy stands last
        // in the DOM, so the stylesheet already gives it the gap unless it is shown first.
        if (first !== sections[0]) {
          want.set(first, { ...want.get(first), marginTop: '0px' });
          want.set(sections[0], { ...(want.get(sections[0]) ?? {}), marginTop: '4px' });
        }
      }
      return want;
    }
    /** The project row inside a section (the row itself, or the row in dsh's hover card). */
    function pinRowOf(section) {
      return section?.querySelector?.(':scope > [data-row-key^="workspace:"], :scope > * > [data-row-key^="workspace:"]') ?? null;
    }
    /** The top copy of a nested pinned project's section: a clone of the section subtree at the top level (indent 0),
     * cut down to the project row, with its pin mark and the group name (`group`; '' for none) as a small label before
     * the mark. The copy is visual only: `aria-hidden`, no ids, no row keys, no Tab stops, no buttons, no drag. Returns
     * null without a project row. `stand` ({ id, title, mark }) is for a project in a collapsed group (it has no row on
     * the page): `section` is the group's section, and the copy gets the project's title (null without dsh's title
     * element), the pin mark (a clone of `mark`) and none of the parts that other features add to the group row (dsh's
     * own row parts have a class). */
    function pinCopyOf(section, label, group, stand) {
      const row = pinRowOf(section);
      if (row === null) return null;
      const id = stand?.id ?? row.getAttribute('data-row-key').slice('workspace:'.length);
      const copy = section.cloneNode(true);
      const copyRow = pinRowOf(copy);
      copy.setAttribute(PIN_COPY, id);
      copy.setAttribute('aria-hidden', 'true');
      copy.style.cssText = '--dsh-workspace-indent: 0px';
      // Only the project row stays, with the wrappers that hold it: no child sections, no session rows. A session row
      // can sit beside the row inside the same wrapper, so the cut follows the row's own path up to the section.
      for (let el = copyRow; el !== copy; el = el.parentElement) {
        for (const sibling of [...el.parentElement.children]) if (sibling !== el) sibling.remove();
      }
      const actions = () => [...copyRow.children].find((child) => child.querySelector?.('button') !== null) ?? null;
      if (stand !== undefined) {
        const title = copyRow.querySelector('[class*="_title"]');
        if (title === null) return null;
        title.textContent = stand.title;
        for (const child of [...copyRow.children]) if (!child.hasAttribute('class')) child.remove();
        // The group row's own state (dsh's blue "holds the open chat" folder, its open-menu background) is not the
        // project's.
        for (const el of [copyRow, ...copyRow.querySelectorAll('[class]')]) {
          const names = el.getAttribute('class') ?? '';
          const kept = names.split(/\s+/).filter((name) => !/_(folderActive|menuOpen)$/.test(name)).join(' ');
          if (kept !== names) el.setAttribute('class', kept);
        }
        if (stand.mark !== null) {
          const host = document.createElement('span');
          host.setAttribute(PIN_MARK, '');
          host.append(stand.mark.cloneNode(true));
          copyRow.insertBefore(host, actions());
        }
      }
      const mark = copyRow.querySelector(`:scope > [${PIN_MARK}]`);
      if (group !== '' && label !== '') {
        const note = document.createElement('span');
        note.style.cssText = 'margin-left:6px;font-size:11px;line-height:15px;color:var(--dsw-alias-label-tertiary);white-space:nowrap';
        note.textContent = label.replace('{name}', () => group); // a function: `$&` in a group name stays text
        copyRow.insertBefore(note, mark ?? actions());
      }
      // The copy keeps the pin mark span, but the host is the original row's: its attribute goes (an empty host goes).
      if (mark !== null) { if (mark.children.length === 0) mark.remove(); else mark.removeAttribute(PIN_MARK); }
      for (const el of [copy, ...copy.querySelectorAll('*')]) {
        if (/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.getAttribute('role') === 'button') { el.remove(); continue; }
        for (const name of ['id', 'data-row-key', 'tabindex', 'draggable']) el.removeAttribute(name);
        el.style?.removeProperty?.('anchor-name'); // dsh's open hover card anchors to the original row, never to the copy
      }
      copyRow.setAttribute(PIN_COPY_ROW, id);
      return copy;
    }
    /** Keeps the top copies in step with the page (`copies`: the pinned ids; `now`: dsh's workspaces list snapshot,
     * for the group names and the tree). A copy is made again only when its original row (or its collapsed group row),
     * the label or a title changed, or when it left the root list: an apply that changes nothing changes no node, so
     * the body watcher does not run again. A copy goes when its project is not pinned, is not in the loaded list,
     * stands at the top level (the WorkSpace view) or its list shows no project row (In one list). A project without a
     * row keeps a copy only when the nearest group row above it on the page is collapsed (after a reload too); a project
     * that dsh does not draw for another reason (the archived-only filter) gets none. */
    const pinCopies = new Map(); // project id → { copy, group, sig } (group: the group project id that a copy click clicks)
    function syncPinCopies(copies, label, now) {
      const known = pinKnown(now);
      const titles = new Map(known === undefined ? [] : now.items.map((item) => [item.workspaceId, item.title]));
      const nameOf = (id) => { const title = titles.get(id); return typeof title === 'string' ? title.trim() : ''; };
      const seen = new Set(); const nested = new Set();
      for (const row of document.querySelectorAll('[data-row-key^="workspace:"]')) {
        const id = row.getAttribute('data-row-key').slice('workspace:'.length);
        if (!copies.has(id) || seen.has(id)) continue;
        seen.add(id);
        const { section, root, parent } = pinSectionOf(row);
        if (section === undefined || root === undefined || parent === undefined) continue;
        const group = pinRowOf(parent)?.getAttribute('data-row-key').slice('workspace:'.length);
        const name = nameOf(group);
        const sig = `${row.outerHTML}\n${label}\n${name}`;
        const held = pinCopies.get(id);
        if (held?.copy.parentElement === root && held.sig === sig) { nested.add(id); continue; }
        const copy = pinCopyOf(section, label, name);
        if (copy === null) continue;
        held?.copy.remove();
        pinCopies.set(id, { copy, group, sig });
        root.append(copy);
        nested.add(id);
      }
      // dsh draws the rows inside a group only while the group is expanded. A pinned project without a row gets its
      // copy from the nearest group row above it on the page (dsh nests a group under the nearest drawn one), only when
      // that row is collapsed; the copy click then expands that group.
      const missing = known === undefined ? [] : [...copies].filter((id) => !seen.has(id) && known.has(id));
      if (missing.length > 0) {
        let view; try { view = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null'); } catch { /* no view store: no tree */ }
        const parents = view?.groupBy === 'workspace-tree' ? parentProjects(now.items) : new Map();
        const archived = new Set(now.archivedSessionIds ?? []);
        // ponytail: dsh's archived-only view draws a project only with a shown archived chat; this checks the archived
        // ids only (an archived blank or subagent chat still counts). Upgrade when dsh shares its drawn groups.
        const drawn = (wid) => view?.archivedFilter !== 'only'
          || (now.items.find((item) => item.workspaceId === wid)?.sessionIds?.some((sid) => archived.has(sid)) ?? false);
        const rowOf = (id) => document.querySelector(`[data-row-key=${JSON.stringify(`workspace:${id}`)}]`);
        const mark = document.querySelector(`[${PIN_TEMPLATE}]`)?.querySelector('[data-composer-plus-pinned]') ?? null;
        for (const id of missing) {
          if (!drawn(id)) continue;
          let up = parents.get(id);
          while (up !== undefined && rowOf(up) === null) up = parents.get(up);
          const groupRow = up === undefined ? null : rowOf(up);
          if (groupRow?.getAttribute('aria-expanded') !== 'false') continue;
          const { section, root } = pinSectionOf(groupRow);
          const title = titles.get(id);
          if (section === undefined || root === undefined || typeof title !== 'string') continue;
          // The label names the group that dsh draws the project in when the group is expanded (it skips a parent
          // that the archived-only view does not draw), as the copy of a drawn row does.
          let named = parents.get(id);
          while (named !== undefined && named !== up && !drawn(named)) named = parents.get(named);
          const name = nameOf(named);
          const sig = `${groupRow.outerHTML}\n${label}\n${name}\n${title}\n${mark?.outerHTML ?? ''}`;
          const held = pinCopies.get(id);
          if (held?.copy.parentElement === root && held.sig === sig) { nested.add(id); continue; }
          const copy = pinCopyOf(section, label, name, { id, title, mark });
          if (copy === null) continue;
          held?.copy.remove();
          pinCopies.set(id, { copy, group: up, sig });
          root.append(copy);
          nested.add(id);
        }
      }
      for (const [id, held] of [...pinCopies]) {
        const keep = copies.has(id) && held.copy.isConnected && (known === undefined || known.has(id)) && nested.has(id);
        if (!keep) { held.copy.remove(); pinCopies.delete(id); }
      }
    }
    function ProjectPins({ pins, t, scopeOf, useWorkspaces, copyEnabled }) {
      const native = useWorkspaces?.((s) => s);
      const current = React.useRef(native); current.current = native;
      const list = React.useSyncExternalStore(pins.subscribe, pins.getSnapshot);
      const want = React.useRef(list); const styled = React.useRef(new Map());
      const listWatch = React.useRef({}); // { list, off }: dsh's workspaces list, watched for titles and archives
      const workspacesNow = () => { try { return scopeOf?.()?.workspaces?.list?.getSnapshot?.() ?? current.current; } catch { return current.current; } };
      // Writes only what changed (dsh draws its rows again often) and clears the styles that no element needs any more.
      // The top copies are synced first, so pinStyles can order them with the root list. dsh's workspaces list is
      // watched too (the scope can come after the mount): a rename or an archive of a project in a collapsed group
      // changes no sidebar node, but it changes that project's top copy.
      const apply = () => {
        let source; try { source = scopeOf?.()?.workspaces?.list; } catch { /* no scope */ }
        if (source !== listWatch.current.list) {
          listWatch.current.off?.();
          listWatch.current = { list: source, off: typeof source?.subscribe === 'function' ? source.subscribe(apply) : undefined };
        }
        syncPinCopies(new Set(want.current), t('projectPin.inGroup'), workspacesNow());
        const next = pinStyles(want.current);
        for (const [el] of styled.current) if (!next.has(el)) for (const prop of PIN_PROPS) el.style[prop] = '';
        for (const [el, props] of next) for (const prop of PIN_PROPS) { const value = props[prop] ?? ''; if (el.style[prop] !== value) el.style[prop] = value; }
        styled.current = next;
      };
      // A click on a top copy clicks the original row: it acts like a click on the row in place. With the group
      // collapsed the original row is not on the page, so the click goes to the collapsed group row and expands it (the
      // copy remembers that group id). The copy rows carry no row key, so the original is found by the pin id.
      const onCopyClick = (event) => {
        const copySection = event.target instanceof Element ? event.target.closest(`[${PIN_COPY}]`) : null;
        if (copySection === null || copySection === undefined) return;
        const id = copySection.getAttribute(PIN_COPY);
        const original = [...document.querySelectorAll(`[data-row-key="workspace:${id}"]`)].find((row) => !row.closest(`[${PIN_COPY}]`));
        let row = original;
        if (row === undefined) {
          const group = pinCopies.get(id)?.group;
          if (group !== undefined && group !== '') row = [...document.querySelectorAll(`[data-row-key="workspace:${group}"]`)].find((candidate) => !candidate.closest(`[${PIN_COPY}]`));
        }
        if (row === null || row === undefined) return;
        row.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: event.clientX, clientY: event.clientY }));
      };
      // A right-click on a top copy opens dsh's project menu for the project (the copy has no menu of its own).
      const onCopyMenu = (event) => {
        const id = event.target instanceof Element ? event.target.closest(`[${PIN_COPY}]`)?.getAttribute(PIN_COPY) : undefined;
        const menus = scopeOf?.()?.contextMenus;
        const item = id === undefined ? undefined : workspacesNow()?.items?.find?.((candidate) => candidate.workspaceId === id);
        if (typeof menus?.open !== 'function' || typeof item?.path !== 'string') return;
        event.preventDefault();
        menus.open({ kind: 'workspace', value: { workspaceId: id, path: item.path, displayTitle: item.title ?? '' } }, { x: event.clientX, y: event.clientY });
      };
      React.useLayoutEffect(() => {
        const unwatch = watchBody(apply);
        document.addEventListener('click', onCopyClick, true);
        document.addEventListener('contextmenu', onCopyMenu, true);
        return () => {
          unwatch(); document.removeEventListener('click', onCopyClick, true); document.removeEventListener('contextmenu', onCopyMenu, true);
          want.current = []; apply();
          listWatch.current.off?.(); listWatch.current = {};
        };
      }, []);
      React.useLayoutEffect(() => { want.current = list; apply(); }, [list, native]);
      const hosts = useRowHosts('workspace:', PIN_MARK, 'display:inline-flex;align-items:center;flex:none');
      React.useLayoutEffect(() => {
        const rows = [];
        for (const [id, host] of hosts) {
          const row = host.parentElement;
          if (!id || !row || row.hasAttribute('tabindex')) continue;
          row.setAttribute('tabindex', '0');
          rows.push(row);
        }
        return () => { for (const row of rows) if (row.getAttribute('tabindex') === '0') row.removeAttribute('tabindex'); };
      }, [hosts]);
      if (createPortal === undefined) return null;
      const label = t('projectPin.pinned');
      // Older dsh builds lack the pin glyph.
      const Pin = primitives.IconPinFillRegular;
      const markOf = () => React.createElement('span', { role: 'img', 'aria-label': label, title: label, 'data-composer-plus-pinned': '',
        style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 20, marginLeft: 6, color: 'var(--dsw-alias-label-caption)' } }, Pin ? React.createElement(Pin, { size: 14 }) : lineIcon('M6 2h6l-1 5 2 2H9l-4 5 2-5H3l3-2z'));
      const portals = [];
      for (const [id, host] of hosts) {
        if (!list.includes(id) || !host.isConnected) continue;
        portals.push(createPortal(markOf(), host, id));
      }
      // A hidden mark: the top copy of a project in a collapsed group clones it (that project has no row to draw into).
      if (list.length > 0) portals.push(React.createElement('span', { key: 'template', hidden: true, [PIN_TEMPLATE]: '' }, markOf()));
      if (useWorkspaces && !scopeOf?.()?.contextMenus?.register) portals.push(React.createElement(ProjectPathMenu, { key: 'legacy', useWorkspaces, pins, t, copyEnabled, scopeOf }));
      // A row without a pin keeps dsh's spacing: its empty host takes no room (and no flex gap). `!important` beats the host's
      // inline `display`.
      return React.createElement(React.Fragment, null, React.createElement('style', null, `[${PIN_MARK}]:empty { display: none !important; }`), ...portals);
    }
    /** Mark all as read: clears dsh's green "finished, not opened" dot of every chat in one project.
     * ponytail: dsh keeps that dot in `UiSession.completionUnread`, a private Set with no API (cleared only when the chat
     * becomes the main view or runs again). This deletes the project's ids from that Set and calls its own
     * `publishStatus()`, so every view (sidebar, Tether through `watchRead`) updates as after a normal read. Both seen
     * in dsh 0.2.0-rc.2 and 0.2.1-rc.2; if a dsh update renames them, `markReadApi` answers undefined and no item shows.
     * dsh 0.2.3 keeps the dot in Host reading records instead: its status service has `mark(sessionId, unread)`. */
    function markReadApi(uiSession) {
      const unread = uiSession?.completionUnread;
      if (!(unread instanceof Set) || typeof uiSession?.publishStatus !== 'function') {
        let status; try { status = uiSession?.sessionStatus; } catch { return undefined; }
        if (typeof status?.mark !== 'function' || typeof status.getSnapshot !== 'function') return undefined;
        const has = (id) => status.getSnapshot()?.get?.(id)?.completionUnread === true;
        return {
          unreadOf: (sessionIds) => sessionIds.filter(has),
          /** Ask dsh to clear the dot of these chats; true when a clear was requested. dsh confirms later, and refuses a
           * mark until it has the Host's records (readingReady): the dot then stays, as if not clicked. */
          markRead(sessionIds) { const ids = sessionIds.filter(has); for (const id of ids) status.mark(id, false).catch(() => {}); return ids.length > 0; },
        };
      }
      return {
        /** The ids of `sessionIds` that have a dot now. */
        unreadOf: (sessionIds) => sessionIds.filter((id) => unread.has(id)),
        /** Clear the dot of these chats; true when one was cleared. */
        markRead(sessionIds) {
          let changed = false;
          for (const id of sessionIds) changed = unread.delete(id) || changed;
          if (changed) uiSession.publishStatus();
          return changed;
        },
      };
    }
    /** "Mark all as read" in a project row's "…" menu of dsh 0.2.0/0.2.1 (`native()` false). Later dsh has a project menu
     * that takes items: `composer-plus.mark-read` in 60-apply.js. The older menu has no slot (fixed Rename / Delete
     * project), so the row is remembered when its "…" button is pressed, and the item goes into the menu that dsh opens in
     * <body> right after. A click (or Enter) clears the dots and closes the menu with Esc, like dsh's own items.
     * ponytail: the "…" button is the button with dsh's `iconButton` class inside the project row
     * (`data-row-key="workspace:<id>"`); the menu is the `role="menu"` portal that appears within a second. If dsh changes
     * either, the item does not show. Upgrade when dsh adds a project-menu slot. */
    const MARK_READ_HOST = 'data-composer-plus-mark-read';
    function MarkProjectRead({ useWorkspaces, useSessionStatus, api, native, t }) {
      const items = useWorkspaces((state) => state?.items);
      useSessionStatus(unreadIdsKey); // a dot that comes or goes changes the item's state; other status changes do not
      const [target, setTarget] = React.useState(null); // { workspaceId, host }
      React.useEffect(() => {
        let pending = null; // { workspaceId, until }
        const onPress = (event) => {
          pending = null; // any other press ends a wait for the project menu
          if (native?.() === true) return; // dsh's own menu has the item
          const button = event.target instanceof Element ? event.target.closest('button') : null;
          const row = button?.closest('[data-row-key^="workspace:"]');
          if (row == null || !String(button.className).includes('iconButton') || button.getAttribute('aria-label') === null) return;
          // The row's "…" (actions) button. dsh's "+" new-session button has the same class, opens no menu and is the last.
          const icons = [...row.querySelectorAll('button')].filter((b) => String(b.className).includes('iconButton'));
          if (icons.length < 2 || button === icons.at(-1)) return;
          pending = { workspaceId: row.getAttribute('data-row-key').slice('workspace:'.length), until: Date.now() + 1000 };
        };
        const onKey = (event) => { if (event.key === 'Enter' || event.key === ' ') onPress(event); };
        const observer = new MutationObserver(() => {
          const menu = [...document.body.children].find((el) => el.matches?.('[role="menu"]') && !el.querySelector(`[${MARK_READ_HOST}]`));
          if (menu === undefined || pending === null || Date.now() > pending.until) return;
          const viewport = menu.querySelector(':scope > [role="presentation"]') ?? menu;
          const host = document.createElement('div');
          host.setAttribute(MARK_READ_HOST, '');
          viewport.append(host);
          const { workspaceId } = pending; pending = null;
          setTarget({ workspaceId, host });
        });
        observer.observe(document.body, { childList: true });
        document.addEventListener('pointerdown', onPress, true);
        document.addEventListener('keydown', onKey, true);
        return () => {
          observer.disconnect();
          document.removeEventListener('pointerdown', onPress, true);
          document.removeEventListener('keydown', onKey, true);
          for (const el of document.querySelectorAll(`[${MARK_READ_HOST}]`)) el.remove();
        };
      }, []);
      // The menu closed: its node left the page.
      React.useEffect(() => {
        if (target === null) return undefined;
        const timer = setInterval(() => { if (!target.host.isConnected) setTarget(null); }, 500);
        return () => clearInterval(timer);
      }, [target]);
      const { MenuItemButton, IconCheckOutlineRegular: Check } = primitives;
      if (target === null || !target.host.isConnected || MenuItemButton === undefined || createPortal === undefined) return null;
      const ids = items?.find((w) => w.workspaceId === target.workspaceId)?.sessionIds ?? [];
      const unread = api.unreadOf(ids);
      const select = () => {
        if (unread.length === 0) return;
        api.markRead(ids);
        // Close dsh's menu the way its own Esc does.
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      };
      return createPortal(React.createElement(React.Fragment, null,
        React.createElement('div', { role: 'separator', style: { height: 0.5, margin: '3px 2px', background: 'var(--dsw-alias-border-l2)' } }),
        React.createElement('span', { 'data-composer-plus-mark-read-item': String(unread.length), style: { display: 'contents' } },
          React.createElement(MenuItemButton, { icon: Check === undefined ? undefined : React.createElement(Check, {}), disabled: unread.length === 0, onSelect: select },
            unread.length === 0 ? t('markRead.none') : t('markRead.menu')))), target.host);
    }

    const COLLAPSE_HOST = 'data-composer-plus-collapse-projects';
    const OPEN_PROJECT = '[data-row-key^="workspace:"][aria-expanded="true"]';
    /** The host shows only while it holds the button, that is while a project is open. dsh caps its header action group at
     * 60px for its own two buttons, so the cap grows while this host is in the group.
     * No `:has()` on <body>: with it, the browser computed the style of the whole page again at each DOM change, such as
     * each key press in a text field (test/has-selectors.test.mjs). */
    const COLLAPSE_CSS = `[${COLLAPSE_HOST}] { display: inline-flex; }
[${COLLAPSE_HOST}]:empty { display: none; }
[class*="_headerActions"]:has(> [${COLLAPSE_HOST}]):not([class*="_headerActionsHidden"]) { max-width: 92px; }
[${COLLAPSE_HOST}] > button { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 28px; height: 28px;
  padding: 0; border: none; border-radius: var(--dsw-radius-sm); background: none; color: var(--dsw-alias-label-secondary); cursor: pointer; }
[${COLLAPSE_HOST}] > button:hover { background: var(--dsw-alias-interactive-bg-hover); }
[${COLLAPSE_HOST}] > button:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: -2px; }`;
    /** "Collapse all projects" button in the sidebar's Workspaces header. It closes every open project, the same as a click
     * on each project row.
     * ponytail: dsh has no header slot. The button goes first into the header's action group, found from a project row
     * through dsh's `_listArea`, `_sectionHeader` and `_headerActions` classes. If dsh changes them, the button is not
     * shown. Upgrade when dsh adds a header slot. */
    function CollapseProjectsButton({ t }) {
      const [host, setHost] = React.useState(null);
      const [open, setOpen] = React.useState(false); // a project row is open
      React.useEffect(() => {
        const scan = () => {
          setOpen(document.querySelector(OPEN_PROJECT) !== null);
          let next = document.querySelector(`[${COLLAPSE_HOST}]`);
          if (next === null) {
            const list = document.querySelector('[data-row-key^="workspace:"]')?.closest('[class*="_listArea"]');
            const actions = list?.parentElement?.querySelector(':scope > [class*="_sectionHeader"] > [class*="_headerActions"]') ?? null;
            if (actions !== null) {
              next = document.createElement('span');
              next.setAttribute(COLLAPSE_HOST, '');
              actions.prepend(next); // first, so dsh's own buttons keep their places
            }
          }
          setHost(next);
        };
        scan();
        // A project opens or closes with dsh's `aria-expanded` on its row (watchBody watches it); an empty project adds no rows.
        const unwatch = watchBody(scan);
        return () => { unwatch(); document.querySelector(`[${COLLAPSE_HOST}]`)?.remove(); };
      }, []);
      const collapse = (event) => {
        const button = event.currentTarget;
        // Innermost first: the "Workspace tree" grouping draws a child project inside its parent.
        for (const row of [...document.querySelectorAll(OPEN_PROJECT)].reverse()) row.click();
        // The button hides itself now. After a key press, keep the focus in the header (the next header button).
        if (event.detail === 0 && document.activeElement === button) button.parentElement?.nextElementSibling?.querySelector('button')?.focus();
      };
      const label = t('collapseProjects.button');
      const button = React.createElement('button', { type: 'button', 'aria-label': label, onClick: collapse },
        React.createElement('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1,
          strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        React.createElement('path', { d: 'm5.1 3.1 2.9 2.9 2.9-2.9' }), React.createElement('path', { d: 'm5.1 12.9 2.9-2.9 2.9 2.9' })));
      const trigger = primitives.Tooltip === undefined ? button : React.createElement(primitives.Tooltip, { label, side: 'bottom', delayMs: 500 }, button);
      return React.createElement(React.Fragment, null, React.createElement('style', null, COLLAPSE_CSS),
        host === null || createPortal === undefined || !open ? null : createPortal(trigger, host));
    }

    const NEXT_WAITING_HOST = 'data-composer-plus-next-waiting';
    /** The host takes no room while it is empty. Not in the narrow sidebar (rail). dsh caps its header action group for its
     * own buttons, so the cap grows while this button is in the group. The doubled attribute selector wins over the cap of
     * Collapse all projects, whatever the order of the two style tags. dsh's search slot gets only the room that is left
     * (`flex: 1`, no minimum), so with this button its icon was cut: while the button shows, the slot keeps 28 px and the
     * header label gets shorter (…) instead. */
    const NEXT_WAITING_HEADER = `[class*="_sectionHeader"]:has(> [class*="_headerActions"] > [${NEXT_WAITING_HOST}] > button)`;
    const NEXT_WAITING_CSS = `[${NEXT_WAITING_HOST}] { display: contents; }
[class*="_rail"] > [class*="_sectionHeader"] [${NEXT_WAITING_HOST}] { display: none; }
[class*="_headerActions"][class*="_headerActions"]:has(> [${NEXT_WAITING_HOST}] > button):not([class*="_headerActionsHidden"]) { max-width: 200px; }
${NEXT_WAITING_HEADER} > [class*="_searchSlot"] { min-width: 28px; }
${NEXT_WAITING_HEADER} > [class*="_sectionLabel"] { flex-shrink: 1; text-overflow: ellipsis; }
[${NEXT_WAITING_HOST}] > button { display: inline-flex; flex: none; align-items: center; gap: 5px; height: 28px; padding: 0 7px; border: none;
  border-radius: var(--dsw-radius-sm); background: none; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px;
  font-variant-numeric: tabular-nums; cursor: pointer; }
[${NEXT_WAITING_HOST}] > button > span { width: 7px; height: 7px; border-radius: 50%; }
[${NEXT_WAITING_HOST}] > button:hover { background: var(--dsw-alias-interactive-bg-hover); }
[${NEXT_WAITING_HOST}] > button:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: -2px; }`;
    /** "Next waiting chat (N)" in the sidebar's header: a dot in the color of the next chat (orange: it asks you something;
     * green: a finished turn that you did not read) and the number of chats that wait, without the chat on screen. A click
     * opens the next one and finds its row in the sidebar (`locateChat`: a closed project opens, the row blinks 5 s).
     * Hidden while no other chat waits.
     * ponytail: dsh has no header slot. The button goes first into the header's action group, found through dsh's
     * `_listArea`, `_sectionHeader` and `_headerActions` classes (also in the "In one list" view, which has no project
     * rows). If dsh changes them, the button is not shown; the shortcut still works. Upgrade when dsh adds a header slot. */
    function NextWaitingButton({ t, useNextWaiting, useWorkspaces, open }) {
      const waiting = useNextWaiting((list) => list);
      const workspaces = useWorkspaces?.((state) => state);
      const [host, setHost] = React.useState(null);
      const located = React.useRef(() => {});
      React.useEffect(() => () => located.current(), []); // switched off: the search and the blink stop
      React.useEffect(() => {
        const scan = () => {
          let next = document.querySelector(`[${NEXT_WAITING_HOST}]`);
          const actions = next?.parentElement ?? document.querySelector('[class*="_listArea"]')?.parentElement
            ?.querySelector(':scope > [class*="_sectionHeader"] > [class*="_headerActions"]') ?? null;
          if (actions !== null && next === null) { next = document.createElement('span'); next.setAttribute(NEXT_WAITING_HOST, ''); }
          // First in the group, also after Collapse all projects adds its button: dsh's buttons keep their places.
          if (actions !== null && actions.firstElementChild !== next) actions.prepend(next);
          setHost(next);
        };
        scan();
        const unwatch = watchBody(scan);
        return () => { unwatch(); document.querySelector(`[${NEXT_WAITING_HOST}]`)?.remove(); };
      }, []);
      const label = t('nextWaiting.button', { count: String(waiting.length) });
      const click = () => {
        const opened = open();
        if (opened !== undefined) located.current = locateChat(opened, workspaces);
      };
      const button = React.createElement('button', { type: 'button', 'aria-label': label, onClick: click },
        React.createElement('span', { 'aria-hidden': true, style: { background: waiting[0]?.done ? 'var(--dsw-alias-state-success-primary, #2ea043)' : 'var(--dsw-alias-state-warn-primary, #e8912d)' } }),
        String(waiting.length));
      const trigger = primitives.Tooltip === undefined ? button : React.createElement(primitives.Tooltip, { label, side: 'bottom', delayMs: 500 }, button);
      return React.createElement(React.Fragment, null, React.createElement('style', null, NEXT_WAITING_CSS + LOCATE_CSS),
        host === null || createPortal === undefined || waiting.length === 0 ? null : createPortal(trigger, host));
    }

    /** Option picks: an answer can end with choices for you. They count only as the last block of the answer: a numbered
     * list (`1.` or `1)`, 1 to 9 items, numbered from 1) right under a heading (`#` to `####`) or a bold line whose text
     * is one of OPTION_HEADINGS, with or without a colon. An item with "(recommended)" in one of the languages of
     * Composer Plus is marked. Words are compared case- and accent-insensitive. Anything else gives no buttons: the rule
     * is strict on purpose, because a wrong button is worse than none. Widen it only with a test case. */
    const OPTION_HEADINGS = ['Options', 'Choices', 'Next steps', 'Seçenekler', 'Sonraki adımlar', '选项', '下一步', 'Opciones', 'Próximos pasos',
      'Opções', 'Próximos passos', 'Choix', 'Prochaines étapes', 'Optionen', 'Nächste Schritte', 'Варианты', 'Следующие шаги', '選択肢',
      '次のステップ', '선택지', '다음 단계', 'Opsi', 'Pilihan', 'Langkah selanjutnya', 'Lựa chọn', 'Các bước tiếp theo', 'विकल्प', 'अगले कदम'];
    const OPTION_RECOMMENDED = ['recommended', 'önerilen', '推荐', 'recomendado', 'recomendada', 'recommandé', 'recommandée', 'empfohlen',
      'рекомендуется', 'рекомендуемый', '推奨', 'おすすめ', '권장', '추천', 'disarankan', 'direkomendasikan', 'khuyên dùng', 'đề xuất',
      'अनुशंसित', 'सुझाया गया'];
    let optionWords;
    const optionWordsOf = () => (optionWords ??= { headings: new Set(OPTION_HEADINGS.map(fold)), recommended: new Set(OPTION_RECOMMENDED.map(fold)) });
    const OPTION_ITEM = /^(\d{1,2})([.)])(?:[ \t]+(.*))?$/;
    const isOptionHeading = (line) => {
      const text = /^#{1,4}[ \t]+(.+?)[ \t#]*$/.exec(line)?.[1] ?? /^(?:\*\*|__)(.+?)(?:\*\*|__)[ \t]*[:：]?[ \t]*$/.exec(line)?.[1];
      return text !== undefined && optionWordsOf().headings.has(fold(text.replace(/[*_]/g, '').replace(/[ \t]*[:：]$/u, '').trim()));
    };
    /** The options at the end of `text`: `[{ n, label, text, recommended }]`, or [] when it does not end with an option
     * list. `label` is the item's first line without Markdown marks (at most 200 characters, for the button); `text` is
     * the whole item, its later lines too (for the message). The recommended mark is removed from both. */
    function parseOptions(text, context) {
      const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
      while (lines.length > 0 && lines.at(-1).trim() === '') lines.pop();
      // From the end: the list (items, indented lines, blank lines); the line above it must be the heading.
      let at = lines.length - 1;
      while (at >= 0 && (lines[at].trim() === '' || /^[ \t]/.test(lines[at]) || OPTION_ITEM.test(lines[at]))) at--;
      if (at < 0 || !isOptionHeading(lines[at])) return [];
      // A heading inside a code block is code. A fence inside the list is indented: it is part of an item.
      let fenced = false;
      for (let i = 0; i < at; i++) if (/^ {0,3}(```|~~~)/.test(lines[i])) fenced = !fenced;
      if (fenced) return [];
      // Below the heading there are only list lines (the scan above): items, and blank or indented lines of an item. An
      // indented line before the first item is not part of a list.
      const items = [];
      for (const line of lines.slice(at + 1)) {
        const item = OPTION_ITEM.exec(line);
        if (item !== null) items.push({ n: Number(item[1]), delimiter: item[2], first: item[3] ?? '', rest: [] });
        else if (items.length > 0) items.at(-1).rest.push(line);
        else if (line.trim() !== '') return [];
      }
      if (items.length === 0 || items.length > 9) return [];
      const recommended = optionWordsOf().recommended;
      const out = [];
      for (const [i, item] of items.entries()) {
        if (item.n !== i + 1 || item.delimiter !== items[0].delimiter) return [];
        let marked = false;
        const first = item.first.replace(/[ \t]*(\*\*|__)?[(（][ \t]*([^()（）\n]{1,40}?)[ \t]*[)）](\*\*|__)?/gu,
          (whole, open, word) => (recommended.has(fold(word)) ? ((marked = true), '') : whole)).trim();
        const label = first.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__|`/g, '').trim();
        if (label === '') return [];
        // The later lines lose their common indent.
        const rest = item.rest; while (rest.length > 0 && rest.at(-1).trim() === '') rest.pop();
        const indent = Math.min(...rest.filter((l) => l.trim() !== '').map((l) => /^[ \t]*/.exec(l)[0].length));
        out.push({ n: item.n, label: label.length > 200 ? `${label.slice(0, 199)}…` : label,
          text: [first, ...rest.map((l) => l.slice(Math.min(indent, /^[ \t]*/.exec(l)[0].length)).trimEnd())].join('\n'), recommended: marked });
      }
      if (context) {
        const topic = lines.slice(0, at).findLast((line) => line.trim())?.trim().replace(/^\*\*(.+)\*\*$/, '$1');
        if (topic && (/[?？]$/u.test(topic) || /^(?:karar ver|decide)\s*:/iu.test(topic))) context.topic = topic;
      }
      return out;
    }
    /** Approve button: the agent writes a sentence that it needs from you (Auto review accepts an approval only from your
     * own message) in a fenced code block with the info string `onay` (the Host's prompt rule). Each such block of the
     * newest answer gets a button that sends the exact sentence as your message. Strict on purpose, because a wrong button
     * is worse than none: no button for an unclosed or empty block, an indented block (in a list), a block inside another
     * fence, a sentence of more than APPROVAL_MAX characters, or a character outside APPROVAL_CHARS (an invisible or
     * combining character, a letter outside the English and Turkish alphabets, a non-ASCII digit or separator: such a
     * character can make the sentence read as other words than it says). You send what you see. A sentence that names a
     * live or public target (production, a deploy, a release) gets its button too (owner, 2026-11-11). */
    const APPROVAL_MAX = 500; // the Host's APPROVAL_MAX (index.js) has the same value: test/approve-button.test.mjs checks it
    /** Printable ASCII, the Turkish letters, new lines and a few typographic marks (after NFC). */
    const APPROVAL_CHARS = /^[\x20-\x7E\n\tçğıöşüâîûÇĞİÖŞÜÂÎÛ‘’“”–—…→«»]*$/;
    /* Auto review's deploy gate refuses an approval with a hold or stop word, and a live deploy approval that is not its
     * strict line (2026-11-16: two clicked sentences with "deploy'u yok" held a later deploy; "... ŞİMDİ: 2.19'a ..."
     * approved none). Such a block gets no button; the Host tells the agent why (approveRuleNote). The same expressions as
     * the Host's APPROVAL_HOLD, APPROVAL_STOP, APPROVAL_SCOPE_OFF, APPROVAL_LIVE_WORD, DEPLOY_ASK and DEPLOY_LINE
     * (index.js; the HOLD and STOP lists and the line are from the Auto review plugin): test/approve-button.test.mjs
     * compares them, and test/tether-approve.test.mjs compares Tether's copy. */
    const HOLD_NEGATED = String.raw`(?:etme|etmeyin|etmeyelim|etmesin|edilmesin|edilmeyecek|yapma|yapmayın|yapmayalım|yapılmasın|yapılmayacak)`;
    const HOLD_DEPLOY_NOUN = String.raw`(?:deploy|yayın|canlı|başlat|güncelle)\p{L}{0,8}(?:['’]\p{L}{1,4})?`;
    const APPROVAL_HOLD = new RegExp(String.raw`(?<![\p{L}\p{N}])(?:(?<!\p{L}{2,20}(?:(?<!l)[ae]r|[ıiuü]r|m[ae]z)s[ae]n?\s{1,3})(?:dur|durdur|durdurun|durun)|bekle|bekleyin|bekleyelim|beklesin|iptal\p{L}*|ertele\p{L}*|vazgeç\p{L}*|hayır|stop|cancel|do not|don't|onay\p{L}*\s{1,3}geri\s{1,3}(?:al|çek)\p{L}*|onay\p{L}*\s{1,3}kald[ıi]r\p{L}*|onaylam[ıi]yorum|onaylamad[ıi]m|onay\s{1,3}verm(?:edim|iyorum)|(?:şimdi|hemen|simdi)\s{1,3}(?:yapma|yapmayın|olmaz)|deploy\p{L}{0,4}(?:['’]\p{L}{1,4})?(?:\s{1,3}\p{L}{1,15}){0,2}\s{1,3}${HOLD_NEGATED}|(?:yayınla|(?<!yeniden\s{1,3})başlat|kur)(?:ma|mayın|mayalım|masın)|(?:yayınlan|başlatıl|kurul|alın)masın|canlıya\s{1,3}(?:alma|almayın|çıkma|çıkmayın)|${HOLD_DEPLOY_NOUN}(?:\s{1,3}\p{L}{1,15}){0,2}\s{1,3}(?:olmaz|dokunma|dokunmayın|askıya\s{1,3}al\p{L}*|yok|edilmeyecek))(?![\p{L}\p{N}])`, 'u');
    // The HOLD list only in a deploy or live block (without its not-live scope phrases); a deploy ask only as the strict
    // line. Auto review's whole approval stop list in every block, at any place (APPROVAL_STOP, 25-approval-kinds.js: a
    // literal copy of the Auto review plugin's `const STOP`, 2026-11-28), read as that plugin reads a message (a relayed
    // approval with one of its words is "NOT VERIFIED, POSSIBLE REVOKE").
    const APPROVAL_SCOPE_OFF = /canli\p{L}* +değil|(?:canli\p{L}* +)?deploy\p{L}*(?:['’]\p{L}+)? +ayri +onay\p{L}*|yalniz +yerel/gu;
    const APPROVAL_LIVE_WORD = /deploy|canli|yayin/;
    const DEPLOY_ASK = /^(?:onayliyorum:? *)?canli +deploy +[a-z][a-z0-9-]{1,30} +(?:[0-9a-f]{4,40}|simdi|saat)(?![\p{L}\p{N}])|^(?=[^]*canli)(?=[^]*deploy)[^]*(?<![\p{L}\p{N}])(?=[0-9]*[a-f])[0-9a-f]{7,40}(?![\p{L}\p{N}])/u;
    const DEPLOY_LINE = /^(?:onayliyorum:? {1,3})?canli {1,3}deploy {1,3}([a-z][a-z0-9-]{1,30}) {1,3}(?=[0-9]*[a-f])[0-9a-f]{7,40} {1,3}(?:saat {1,3}(?:[01]\d|2[0-3])[:.][0-5]\d|simdi) {0,20}\.?$/;
    /** The products of the Host's `deployProducts` setting (the Approve button route's `products`; the Host's
     * isDeployLine): the strict line holds only one of them, or any product word when the list is empty. */
    let deployProducts = [];
    /** A rule of `approvable` that the Host's answers change: the answers on screen are read again (useAnswerOffer). */
    const approvalRules = { version: 0, listeners: new Set(), subscribe: (fn) => { approvalRules.listeners.add(fn); return () => { approvalRules.listeners.delete(fn); }; },
      changed: () => {
        onaySentences = new WeakMap(); for (const parse of offerMemos.keys()) offerMemos.set(parse, new WeakMap());
        approvalRules.version += 1; for (const fn of [...approvalRules.listeners]) fn();
      } };
    const setDeployProducts = (products) => {
      deployProducts = Array.isArray(products) ? products.filter((p) => typeof p === 'string' && /^[a-z][a-z0-9-]{1,30}$/.test(p)) : [];
      approvalRules.changed();
    };
    /** Whether the Host's removal guard judges removals now (its removalGuardOn): Assistant is on and there is a Damon chat
     * (createAssistantStatus `has`). A guard that is off refuses nothing, so no block loses its button for it. On until the
     * Host answers. */
    let removalGuard = true;
    const setRemovalGuard = (on) => { if (on !== removalGuard) { removalGuard = on; approvalRules.changed(); } };
    const isDeployLine = (folded) => { const m = DEPLOY_LINE.exec(folded); return m !== null && (deployProducts.length === 0 || deployProducts.includes(m[1])); };
    const gateFold = (text) => text.normalize('NFC').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/[^\S\n]/g, ' ').trim();
    const passesGate = (text) => {
      const held = (re) => re.test(text.toLocaleLowerCase('tr')) || re.test(text.toLowerCase());
      const flat = text.normalize('NFC').trim().replace(/\s+/g, ' ');
      if (APPROVAL_STOP.test(flat.toLocaleLowerCase('tr')) || APPROVAL_STOP.test(flat.toLowerCase())) return false;
      const folded = gateFold(text);
      const scope = folded.replace(APPROVAL_SCOPE_OFF, ' ');
      if (APPROVAL_LIVE_WORD.test(scope) && held(APPROVAL_HOLD)) return false;
      return !DEPLOY_ASK.test(scope) || isDeployLine(folded);
    };
    // approvalGap (25-approval-kinds.js) is the parser of the Host's removal guard: a block that asks for a branch or
    // worktree removal that the guard would refuse gets no button (owner, 2026-12-29).
    // A block with a code fence line in it is two blocks with a lost end: no button sends a fence line.
    const FENCE_LINE = /^[ \t]*(?:`{3,}|~{3,})/mu;
    const approvable = (text) => text !== '' && text.length <= APPROVAL_MAX && !FENCE_LINE.test(text) && APPROVAL_CHARS.test(text.normalize('NFC')) && passesGate(text) && (!removalGuard || approvalGap(text) === undefined);
    /** The bodies of the closed, top-level `onay` blocks of `text`, also the ones that get no button. */
    function onayBlocks(text) {
      const out = [];
      let fence = null; // the open fence: { mark, approval, body }
      for (const line of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
        const mark = /^( {0,3})(?:(`{3,})([^`]*)|(~{3,})(.*))$/.exec(line);
        if (fence === null) {
          if (mark !== null) fence = { mark: mark[2] ?? mark[4], approval: mark[1] === '' && (mark[3] ?? mark[5]).trim().toLowerCase() === 'onay', body: [] };
        } else if (mark !== null && (mark[2] ?? mark[4])[0] === fence.mark[0] && (mark[2] ?? mark[4]).length >= fence.mark.length && (mark[3] ?? mark[5]).trim() === '') {
          if (fence.approval) out.push(fence.body.join('\n').trim());
          fence = null;
        } else fence.body.push(line);
      }
      return out;
    }
    /** A block's sentence and its optional last `onay-jetonu: <id>` line. null: a malformed token line (then the block
     * stays a single approval and is never joined). */
    const approvalTokenOf = (body) => {
      const text = String(body ?? '').replace(/\r\n?/g, '\n').trim();
      if (text === '') return { sentence: '', tokenLine: null };
      const lines = text.split('\n'); const last = lines[lines.length - 1];
      if (!/^[ \t]*onay-jetonu:/u.test(last)) return { sentence: text, tokenLine: null };
      if (!/^[ \t]*onay-jetonu:[ \t]*[A-Za-z0-9-]+\.?[ \t]*$/u.test(last)) return null;
      const sentence = lines.slice(0, -1).join('\n').trim();
      return sentence === '' ? null : { sentence, tokenLine: last.trim() };
    };
    const approvalHash = (text, seed) => {
      let h = seed >>> 0;
      for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return h.toString(16).padStart(8, '0');
    };
    /** A stable id in the Auto review jeton format (a date and lower-case words): the same sentence and day give the same
     * line on a redraw or a reload. Generated only when the block has no token line. */
    const approvalTokenFor = (sentence, n, day) => `onay-jetonu: ${day ?? new Date().toISOString().slice(0, 10)}-cp-${approvalHash(sentence, 2166136261)}${approvalHash(sentence, 2246822519)}-${n}`;
    /** Work that must stay in its own block and keep its own button: a live deploy, a live database or SAP write, a
     * release or publish, a removal, or a message to a person. Words only, on purpose over-inclusive: a doubtful block
     * is never joined and keeps the old single button. */
    const approvalNeverJoined = (text) => {
      const raw = String(text ?? '');
      if (namesLive(raw)) return true;
      const f = foldLive(raw);
      return /(?<![\p{L}\p{N}])(?:sürüm\p{L}*|release|publish|dagit\p{L}*|production|prod|sap|sql|sqlite|mysql|postgres(?:ql)?|mssql|veritaban\p{L}*|database|db|tablo\p{L}*|kayit\p{L}*|satir\p{L}*|sorgu\p{L}*|insert|update|delete|truncate|drop|select|sil\p{L}*|kaldir\p{L}*|temizle\p{L}*|arsivle\p{L}*|iptal\p{L}*|ertele\p{L}*|vazgec\p{L}*|remove\p{L}*|erase\p{L}*|clean\p{L}*|rm|uninstall\p{L}*|mesaj\p{L}*|mail\p{L}*|e-?posta\p{L}*|email\p{L}*|sms|whatsapp|telegram|slack|discord|bildirim\p{L}*|bildir\p{L}*|gönder\p{L}*|send|notify|message\p{L}*|kisi\p{L}*|kullanici\p{L}*|müsteri\p{L}*|person\p{L}*|reply|comment\p{L}*|yorum\p{L}*|paylas\p{L}*)(?![\p{L}\p{N}])/u.test(f);
    };
    const approvalCanJoin = (option) => {
      const body = option?.message; const parsed = approvalTokenOf(body);
      const tokenOk = parsed?.tokenLine == null || /^onay-jetonu:[ \t]*\d{4}-\d{2}-\d{2}(?:-[a-z0-9]+)+\.?$/u.test(parsed.tokenLine);
      return typeof body === 'string' && parsed !== null && tokenOk && !/onay-jetonu\s*:/iu.test(parsed.sentence)
        && approvable(body) && !approvalNeverJoined(parsed.sentence);
    };
    /** The ticked blocks as ONE message: each sentence as it is, then its own token line (the block's existing line, or a
     * stable generated one: `at` is the block's place in its answer, so a send of another approval does not change it).
     * The joined text passes the same approvable check and the 500-character limit with tokens. */
    const approvalJoin = (options, ns, day) => {
      if (!Array.isArray(options) || !Array.isArray(ns) || ns.length === 0 || ns.some((n) => !Number.isSafeInteger(n)) || new Set(ns).size !== ns.length) return { ok: false, reason: ns?.length === 0 ? 'none' : 'invalid' };
      const chosen = ns.map((n) => options.find((o) => o?.n === n));
      if (chosen.some((o) => o === undefined)) return { ok: false, reason: 'invalid' };
      const parts = [];
      for (const option of chosen) {
        if (!approvalCanJoin(option)) return { ok: false, reason: 'invalid' };
        const parsed = approvalTokenOf(option.message);
        parts.push(`${parsed.sentence}\n${parsed.tokenLine ?? approvalTokenFor(parsed.sentence, option.at ?? option.n, day)}`);
      }
      const message = parts.join('\n');
      if (message.length > APPROVAL_MAX) return { ok: false, reason: 'long', length: message.length };
      return approvable(message) ? { ok: true, message } : { ok: false, reason: 'invalid' };
    };
    /** Two or more safe blocks of one answer are tick boxes (`groups`: one list per answer, `group`: all of them); a single
     * safe block of an answer and every sensitive block keep their own button (`singles`). */
    const approvalChoices = (options) => {
      const byAnswer = new Map();
      for (const o of options) if (approvalCanJoin(o)) byAnswer.set(o.from, [...(byAnswer.get(o.from) ?? []), o]);
      const groups = [...byAnswer.values()].filter((g) => g.length >= 2); const group = groups.flat();
      return { groups, group, singles: options.filter((o) => !group.includes(o)) };
    };
    /** The approval sentences of `text`, in the shape of parseOptions: `[{ n, label, text, message }]`. The whole
     * sentence, never cut: the user approves only what they can read. Up to five; more get no card at all. */
    const approvalsOf = (bodies) => {
      const out = [];
      for (const body of bodies) {
        if (!approvable(body)) continue;
        const parsed = approvalTokenOf(body); const sentence = parsed === null ? body : parsed.sentence;
        const option = { n: out.length + 1, label: sentence.replace(/\s+/g, ' '), text: body, message: body };
        if (parsed?.tokenLine !== null && parsed?.tokenLine !== undefined) option.sentence = sentence;
        out.push(option);
      }
      return out.length > 5 ? [] : out;
    };
    function parseApprovals(text) { return approvalsOf(onayBlocks(text)); }
    /** The option list that a chat offers now (`chat`: dsh's chat view snapshot, node key → node): the list at the end of
     * the closing answer of the chat's newest turn, as `{ seq, turn, latest, options }`, or undefined. A turn that a
     * rollback withdrew (`spans`: Turn rollback's and dsh-rewind-plugin's, rule 9) does not count: the newest turn still
     * in the chat does. A turn without an answer (it runs, or it ended with tools only) and a stopped answer offer no
     * Option buttons. The text is the answer's text blocks joined as dsh joins them (reasoning and tools left out). `latest` is the newest
     * turn number, withdrawn ones too: a pick waits for a turn newer than it (createOptionPicks). `from` is a fork's
     * inherited event count (rule 10): an answer before it is the parent's and offers nothing, so a fork shows no buttons
     * until its own first answer. Approve button: all approvals that still wait (turnApprovals), under the newest finished
     * turn; a turn that runs or that you stopped does not take them away. A turn without a text answer (tools only, dsh's
     * `closing` is null) is finished too: dsh gives the slot the turn end's seq. The assistant does not write an unchanged
     * block again in a reply to news (2026-11-15: 38 news turns repeated one block). `moved`: turnApprovals. */
    function chatOffer(chat, spans, from = 0, parse = parseOptions, quiet = false, moved = 0) {
      const tails = [];
      for (const node of chat?.nodes?.values?.() ?? []) if (node?.kind === 'turn-tail' && Number.isSafeInteger(node.data?.turn)) tails.push(node);
      if (tails.length === 0) return undefined;
      tails.sort((a, b) => b.data.turn - a.data.turn);
      const kept = tails.filter((node) => !inSpans(spans ?? [], node.data.closing?.finalNode?.seq ?? node.data.seq));
      if (parse === parseApprovals) {
        const options = turnApprovals(chat, spans ?? [], from, moved);
        if (options.length === 0) return undefined;
        const endOf = ({ data }) => (data.closing === null ? data.seq : Array.isArray(data.closing?.blocks) && data.closing.status !== 'running' && data.closing.status !== 'interrupted' ? data.closing.finalNode?.seq : undefined);
        const under = kept.find((node) => endOf(node) >= from);
        return { seq: under === undefined ? options[0].from : endOf(under), turn: (under ?? kept[0] ?? tails[0]).data.turn, latest: tails[0].data.turn, options };
      }
      let tail = kept[0];
      // Option picks: a hidden news turn after the answer (its reply is only `[quiet]`, so the chat does not show it) keeps
      // the answer's options (review 1 of the decision queue: a news turn took the
      // choice away). Your message after the answer (a pick, or you went on) ends them. A turn with tools only still ends them.
      // Only in the assistant chat (`quiet`), and only a turn whose every text is quiet (quietTurnSet's rule, review 2): a
      // text sent with a tool call is news too.
      if (quiet) {
        const loud = new Set();
        for (const n of chat.nodes.values()) if (n?.kind === 'assistant-step' && Array.isArray(n.data?.blocks) && hasText(n) && !quietStep(n)) loud.add(String(n.data.turn));
        const hidden = (node) => node.data.closing?.status !== 'running' && node.data.closing?.status !== 'interrupted'
          && Array.isArray(node.data.closing?.blocks) && quietText(answerText(node.data.closing.blocks)) && !loud.has(String(node.data.turn));
        let i = 0;
        while (i < kept.length - 1 && hidden(kept[i])) i++;
        if (i > 0) {
          tail = kept[i];
          const answerSeq = tail.data.closing?.finalNode?.seq ?? Infinity;
          for (const node of chat.nodes.values()) {
            if ((node?.kind === 'user' || node?.kind === 'steering') && typeof node.data?.seq === 'number' && node.data.seq > answerSeq && !inSpans(spans ?? [], node.data.seq)) return undefined;
          }
        }
      }
      const closing = tail?.data.closing;
      const seq = closing?.finalNode?.seq;
      if (!Number.isSafeInteger(seq) || seq < from || closing.status === 'running' || closing.status === 'interrupted' || !Array.isArray(closing.blocks)) return undefined;
      const context = {};
      const options = parse(answerText(closing.blocks), context);
      return options.length === 0 ? undefined : { seq, turn: tail.data.turn, latest: tails[0].data.turn, options, ...context };
    }
    /** The text of an answer's blocks. A text block that is the same (after trim) as the text block before it is left out:
     * one assistant message with two byte-identical text blocks showed its answer twice (2026-11-16, 2026-11-23,
     * 2026-11-27; the cause, the model, AIProxy or dsh, is not known). Tether's dropRepeatedText.
     * ponytail: only the reply cards and the checks that read this text; dsh's own chat rows ("Show the chat") still draw
     * each block. Upgrade: a dsh fix, when the cause is known. */
    const answerText = (blocks) => {
      let last;
      return blocks.flatMap((block) => {
        if (block?.kind !== 'text' || typeof block.text !== 'string') return [];
        const key = block.text.trim();
        if (key !== '' && key === last) return [];
        if (key !== '') last = key;
        return [block.text];
      }).join('');
    };
    const APPROVAL_TTL_MS = 24 * 3_600_000; // an approval waits for one day after its answer
    const approvalFold = (text) => String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
    /** A line that is only a fence of an `onay` block. A line with other words after the fence is text. */
    const FENCE_ONLY = /^\s*(?:`{3,}|~{3,})\s*(?:onay\s*)?$/iu;
    /** A text as lines to compare, each between new lines: NFC, white space folded, one form for a token line, no empty
     * line and no fence line of an `onay` block (a copy of the answer's Markdown has them). */
    const approvalLines = (text) => `\n${String(text ?? '').replace(/\r\n?/g, '\n').split('\n').filter((line) => !FENCE_ONLY.test(line))
      .map((line) => approvalFold(line).replace(/^onay-jetonu: ?([A-Za-z0-9-]+)\.?$/u, 'onay-jetonu: $1')).filter((line) => line !== '').join('\n')}\n`;
    const onayLists = new WeakMap(); // a settled answer's blocks → its `onay` blocks (each chat change reads all answers again)
    /** The token of a strict live deploy line (DEPLOY_LINE): it has no token line, so its product is its token. */
    const deployTokenOf = (sentence) => { const product = DEPLOY_LINE.exec(gateFold(sentence))?.[1]; return product === undefined ? undefined : `canli-deploy-${product}`; };
    /** The `onay` blocks of an answer as `{ body, sentence, lines, token, deploy, replaces }`, also the ones that get no
     * button. `deploy`: a strict live deploy line; a newer line for its product replaces it. `replaces`: the tokens of the
     * older deploy lines that the block replaces when it speaks of a live deploy in any form (deployTokensOf). */
    const onayListOf = (blocks) => {
      let list = onayLists.get(blocks);
      if (list === undefined) {
        onayLists.set(blocks, list = onayBlocks(answerText(blocks)).filter((body) => body !== '').map((body) => {
          const parsed = approvalTokenOf(body); const text = parsed === null ? body : parsed.sentence; const sentence = approvalFold(text);
          const live = deployTokenOf(sentence); const folded = gateFold(sentence);
          return { body, sentence, lines: approvalLines(text), deploy: live !== undefined, token: live ?? /^onay-jetonu:[ \t]*([A-Za-z0-9-]+)/u.exec(parsed?.tokenLine ?? '')?.[1],
            replaces: deployTokensOf(folded, folded.replace(APPROVAL_SCOPE_OFF, ' ')) };
        }));
      }
      return list;
    };
    const saidReads = new WeakMap(); // a message's data → { count, rules, lines, typed, deploys, read }
    /** Your message for the approvals before it: `lines` (approvalLines) and `read` (revokeRead, the Host's rule for a
     * message that takes an approval back; null when nothing is left to read). The sentences that the message sends
     * (the `onay` blocks with a button of the `answers` before it) and their token lines are left out first, so one
     * approval does not take another one back ("onaylama kartını güncelle"). A block without a button is never a click:
     * its words are yours. "Sorun yok" is no stop here; the Host's guards read it as before.
     * `typed`: the message is more than a click on approvals (other words, no text, or an image). `deploys`: the tokens of
     * the live deploy lines that a click sent. The message is read again when the chat has more answers with blocks
     * (`count`) or a rule of `approvable` changed (`rules`). */
    const readSaid = (data, answers) => {
      let said = saidReads.get(data);
      if (said?.count !== answers.length || said.rules !== approvalRules.version) {
        const content = Array.isArray(data.content) ? data.content : [];
        const lines = approvalLines(typeof data.text === 'string' ? data.text : content.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join(''));
        let rest = lines;
        for (const block of answers.filter((a) => a.seq < data.seq).flatMap((a) => a.list).sort((a, b) => b.lines.length - a.lines.length)) {
          if (rest.includes(block.lines) && approvable(block.body)) while (rest.includes(block.lines)) rest = rest.replace(block.lines, '\n');
        }
        rest = rest.replace(/^onay-jetonu: [A-Za-z0-9-]+$/gmu, '').trim();
        const typed = rest !== '' || lines.trim() === '' || content.some((b) => b?.type !== 'text');
        rest = rest.replace(/(?<![\p{L}\p{N}])sorun yok(?![\p{L}\p{N}])/giu, ' ').trim();
        saidReads.set(data, said = { count: answers.length, rules: approvalRules.version, lines, typed, deploys: typed ? [] : lines.split('\n').map(deployTokenOf), read: rest === '' ? null : revokeRead(rest) });
      }
      return said;
    };
    /** Whether the move of the chat's work ended an approval from `time`. A move that is still to come (the clock went back
     * after it) ends none, as in the Host's movedStore: it would also end the approvals after the move. */
    const endedByMove = (time, moved) => time <= moved && moved <= Date.now();
    /** The approvals of a chat that still wait, the newest answer first (Furkan, 2026-12-29: "birine tıkladığımda diğeri bir
     * daha gelmiyor"): the `onay` blocks of each settled answer, also one in the middle of a turn (a subagent's result or
     * Assistant news goes on with the turn; the owner, 2026-11-11: "onay butonu çıkmıyor kod bloğu çıkıyor"). Another
     * message, a newer answer or a new turn ends none. An approval leaves for good when:
     * - you sent it: a later message has its token line, or its sentence as whole lines (not a "> " quote);
     * - a newer block has the same token or the same sentence, also a block that gets no button;
     * - a later message takes it back (readSaid, revokeWordOf);
     * - the work of the chat moved to another chat after its answer (`moved`: the Host's movedStore, or 0). Error review of
     *   2026-12-30: a chat got an approval hours after another chat had done its work;
     * - its answer is older than APPROVAL_TTL_MS.
     * A strict live deploy line (DEPLOY_LINE) keeps its old, shorter limit too: each message that you type ends it, and so
     * does a click on another line for the same product or a newer block about a live deploy of that product in any form
     * (`replaces`). A click on another approval does not.
     * A rollback of the message or of the newer block does not bring it back. The same sentence in an answer after the
     * send is a new approval. An answer that a rollback withdrew (`spans`), one that you stopped and a fork's inherited one
     * (`from`) give none. `key` names an approval in its answer (`from`): the token, or the sentence when it has none or
     * another sentence of the answer has the same token. `at`: its place in that answer, `n` its place in this list.
     * `until`: when it expires (a node without a time: never).
     * test/fixtures/pending-approvals.json has the cases; Tether's chatApprovals reads the same table. */
    function turnApprovals(chat, spans, from, moved = 0) {
      const answers = new Map(); const said = []; const stopped = new Set();
      const add = (seq, blocks, time) => { if (Number.isSafeInteger(seq) && !answers.has(seq) && Array.isArray(blocks) && onayListOf(blocks).length > 0) answers.set(seq, { seq, time, list: onayListOf(blocks) }); };
      for (const node of chat.nodes.values()) {
        const data = node?.data;
        if (node?.kind === 'user' || node?.kind === 'steering') { if (typeof data?.seq === 'number') said.push(data); }
        else if (node?.kind === 'assistant-step') { if (data?.status === 'settled') add(data.finalNode?.seq, data.blocks, data.finalNode?.time ?? data.time); }
        else if (node?.kind === 'turn-tail' && data?.closing != null) {
          const { status, finalNode, blocks } = data.closing;
          if (status === 'interrupted') stopped.add(finalNode?.seq); else if (status !== 'running') add(finalNode?.seq, blocks, finalNode?.time);
        }
      }
      const out = []; const tokens = new Set(); const sentences = new Set(); const now = Date.now();
      const ordered = [...answers.values()].sort((a, b) => b.seq - a.seq);
      for (const { seq, time, list } of ordered) {
        const offers = seq >= from && !stopped.has(seq) && !inSpans(spans, seq) && !(time + APPROVAL_TTL_MS <= now) && !endedByMove(time, moved);
        for (const option of offers ? approvalsOf(list.filter((b, i) => list.findIndex((x) => x.sentence === b.sentence) === i).map((b) => b.body)) : []) {
          const { token, sentence, lines, deploy } = list.find((b) => b.body === option.message);
          if (tokens.has(token) || sentences.has(sentence)) continue;
          const named = token !== undefined && list.every((b) => b.token !== token || b.sentence === sentence);
          const stems = contentWordsOf(sentence);
          const left = said.some((data) => {
            if (data.seq <= seq) return false;
            const { lines: text, typed, deploys, read } = readSaid(data, ordered);
            return (deploy && (typed || deploys.includes(token))) || text.includes(lines) || (named && text.includes(`\nonay-jetonu: ${token}\n`)) || (read !== null && revokeWordOf(read, stems) !== undefined);
          });
          if (!left) out.push({ ...option, n: out.length + 1, at: option.n, from: seq, key: named ? `t:${token}` : `s:${sentence}`, ...(deploy ? { deploy: token } : {}), ...(Number.isFinite(time) ? { until: time + APPROVAL_TTL_MS } : {}) });
        }
        for (const { token, sentence, replaces } of list) { for (const name of token === undefined ? replaces : [token, ...replaces]) tokens.add(name); sentences.add(sentence); }
      }
      return out;
    }
    const APPROVALS_SENT_KEY = 'dsh-composer-plus.approvals-sent'; // { [chat]: { [approval]: [answer seq, time of the send] } }
    const APPROVALS_UNTICKED_KEY = 'dsh-composer-plus.approvals-unticked'; // { [chat]: { [answer seq:approval]: [answer seq, time of the click] } }
    /** After a send, the buttons of the other approvals move up: they stay off for the time of a double click. */
    const APPROVAL_PAUSE_MS = 500;
    /** How long a click waits for `movedAt`. Then the approval goes: a Host that does not answer never locks the button. */
    const MOVED_WAIT_MS = 3000;
    const savedApprovals = (storageKey) => { // the entries of the last day, from storage
      let saved; try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* storage blocked or damaged: this page only */ }
      const out = {};
      for (const [id, sends] of Object.entries(saved !== null && typeof saved === 'object' ? saved : {})) {
        const fresh = Object.entries(sends !== null && typeof sends === 'object' ? sends : {}).filter(([, v]) => Array.isArray(v) && Number.isSafeInteger(v[0]) && Date.now() - v[1] < APPROVAL_TTL_MS);
        if (fresh.length > 0) out[id] = Object.fromEntries(fresh);
      }
      return out;
    };
    const saveApprovals = (storageKey, value) => { try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* storage blocked or full: this page only */ } };
    /** Option picks (client store), per chat: `busy` while a pick is sent, `picked` (the answer's seq and the newest turn
     * then) and the last `error`. Every entry point (button, digit key, a second click) goes through `pick` (rule 7): one
     * pick per chat at a time, and never the same answer twice. The buttons of a picked answer stay off until a newer turn
     * shows in the chat, so a rollback of the pick brings them back. A failed send leaves the buttons on.
     * `send(sessionId, text)` sends a message like the composer (dsh's queue).
     * Approvals (options with a `message`): each one is sent once, and the others of the chat stay. A sent live deploy line
     * takes the other lines for its product with it. The store keeps what was sent, also in localStorage: dsh's queue can
     * hold the message for some time, and a page load or another window must not offer the approval again (readSent, before
     * each send). When the message is in the chat, turnApprovals finds it there. The ticks that you took away stay in
     * localStorage too, so a page load does not tick them again.
     * `movedAt(sessionId)` asks the Host for the time when the chat's work moved to another chat (0: it did not). A move by
     * the assistant or in another window changes nothing in this chat, so its buttons stay on screen here: each send asks
     * first, and an approval from before the move is not sent. ponytail: such a button goes at the click, at the next
     * change of the chat or when the chat opens again. Upgrade when the Host can tell the browser about a move.
     * ponytail: an approval that you take out of dsh's queue again stays sent; ask the assistant to write it again.
     * Upgrade when the browser can read dsh's queue here. */
    function createOptionPicks(send, pause = APPROVAL_PAUSE_MS, movedAt) {
      const chats = new Map();
      const listeners = new Set();
      // One frozen state per change: useSyncExternalStore needs the same object back until something changes.
      const EMPTY = Object.freeze({ busy: false, picked: null, error: null });
      const of = (id) => chats.get(id) ?? EMPTY;
      const patch = (id, next) => { chats.set(id, Object.freeze({ ...of(id), ...next })); for (const fn of [...listeners]) fn(); };
      const isApproval = (offer) => offer?.options?.[0]?.message !== undefined;
      const keyOf = (option) => {
        const key = option.deploy !== undefined ? `t:${option.deploy}` : option.key ?? `s:${approvalFold(approvalTokenOf(option.message)?.sentence ?? option.message)}`;
        return `${approvalHash(key, 2166136261)}${approvalHash(key, 2246822519)}`;
      };
      let sent = savedApprovals(APPROVALS_SENT_KEY);
      /** `sent` with the sends of the other windows (storage) and `more`; the newest send of an approval stays. */
      const readSent = (more = {}) => {
        const all = savedApprovals(APPROVALS_SENT_KEY);
        for (const part of [sent, more]) for (const [id, sends] of Object.entries(part)) for (const [key, send] of Object.entries(sends)) {
          if (!(all[id]?.[key]?.[1] > send[1])) all[id] = { ...all[id], [key]: send };
        }
        sent = all;
      };
      let unticked = savedApprovals(APPROVALS_UNTICKED_KEY); // the approvals whose tick you took away, in any place that shows them
      const tickOf = (offer, option) => `${option.from ?? offer.seq}:${keyOf(option)}`;
      const views = new WeakMap(); // offer → its last `waiting` answer: the same object until an approval leaves
      /** The offer with only the approvals that still wait (not sent, not expired), or undefined when none is left. */
      const waiting = (id, offer) => {
        if (!isApproval(offer)) return offer;
        const left = offer.options.filter((o) => !(o.until <= Date.now()) && !(sent[id]?.[keyOf(o)]?.[0] >= (o.from ?? offer.seq)));
        if (left.length === offer.options.length) return offer;
        if (left.length === 0) return undefined;
        const old = views.get(offer);
        if (old !== undefined && old.options.length === left.length && old.options.every((o, i) => o === left[i])) return old;
        const view = { ...offer, options: left }; views.set(offer, view);
        return view;
      };
      const open = (id, offer) => {
        const state = of(id);
        if (offer === undefined || state.busy) return false;
        return isApproval(offer) ? waiting(id, offer) !== undefined : !(state.picked?.seq === offer.seq && state.picked.latest === offer.latest);
      };
      /** Send `options` (approvals of one answer of `offer`) as one message. */
      const sendApprovals = async (id, offer, options, message) => {
        patch(id, { busy: true, error: null });
        if (movedAt !== undefined) {
          let timer;
          const moved = await Promise.race([Promise.resolve(id).then(movedAt).catch(() => 0), new Promise((resolve) => { timer = setTimeout(() => resolve(0), MOVED_WAIT_MS); })]);
          clearTimeout(timer);
          readSent(); // another window can have sent one meanwhile
          const now = waiting(id, offer)?.options ?? [];
          if (options.some((o) => !now.includes(o) || endedByMove(o.until - APPROVAL_TTL_MS, moved))) { patch(id, { busy: false }); return false; }
        }
        try { await send(id, message); } catch (error) { patch(id, { busy: false, error: String(error?.message ?? error) }); return false; }
        readSent({ [id]: Object.fromEntries(options.map((o) => [keyOf(o), [o.from ?? offer.seq, Date.now()]])) });
        saveApprovals(APPROVALS_SENT_KEY, sent);
        patch(id, { busy: pause > 0 });
        if (pause > 0) setTimeout(() => patch(id, { busy: false }), pause);
        return true;
      };
      return {
        of,
        open,
        waiting,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** Tick boxes: whether the approval is ticked (all are at first), and a click on its box. */
        ticked: (id, offer, option) => unticked[id]?.[tickOf(offer, option)] === undefined,
        tick(id, offer, option, on) {
          const saved = savedApprovals(APPROVALS_UNTICKED_KEY); const next = { ...saved[id], ...unticked[id] };
          if (on) delete next[tickOf(offer, option)]; else next[tickOf(offer, option)] = [option.from ?? offer.seq, Date.now()];
          unticked = { ...unticked, ...saved, [id]: next };
          saveApprovals(APPROVALS_UNTICKED_KEY, unticked); patch(id, {});
        },
        /** Send option `n` of `offer` as your message `Option n: <item>` (an approval: its `message` as it is); true when
         * dsh took it. */
        async pick(sessionId, offer, n) {
          if (isApproval(offer)) {
            if (of(sessionId).busy) return false;
            readSent();
            const now = waiting(sessionId, offer); const approval = now?.options.find((o) => o.n === n);
            if (approval === undefined) { patch(sessionId, {}); return false; } // expired or sent since the last draw: draw again
            return approvalChoices(now.options).group.includes(approval) ? false : sendApprovals(sessionId, now, [approval], approval.message);
          }
          const option = offer?.options?.find((o) => o.n === n);
          if (option === undefined || !open(sessionId, offer)) return false;
          patch(sessionId, { busy: true, error: null });
          try { await send(sessionId, `Option ${n}: ${option.text}`); } catch (error) { patch(sessionId, { busy: false, error: String(error?.message ?? error) }); return false; }
          patch(sessionId, { busy: false, picked: { seq: offer.seq, latest: offer.latest } });
          return true;
        },
        /** Ticked approvals of one answer: ONE message, each ticked sentence and its own token line. Same guard and send
         * path as pick; invalid, sensitive, empty or too long selections and sentences of two answers send nothing. */
        async approve(sessionId, offer, ns) {
          if (!Array.isArray(ns) || ns.length === 0 || new Set(ns).size !== ns.length || of(sessionId).busy) return false;
          readSent();
          const now = waiting(sessionId, offer);
          const group = approvalChoices(now?.options ?? []).groups.find((g) => ns.every((n) => g.some((o) => o.n === n)));
          if (group === undefined) { patch(sessionId, {}); return false; }
          const joined = approvalJoin(group, ns);
          return joined.ok ? sendApprovals(sessionId, now, group.filter((o) => ns.includes(o.n)), joined.message) : false;
        },
        /** Kararlar: send `text` as your message on the same path and guard (one send per chat at a time), without an
         * offer: it changes no `picked` and no `error` of the buttons (the caller shows its own error). Answers
         * `{ ok: true }`, `{ ok: false, error }`, or `{ ok: false, busy: true }` while another send runs (nothing sent). */
        async say(sessionId, text) {
          if (of(sessionId).busy) return { ok: false, busy: true };
          patch(sessionId, { busy: true });
          try { await send(sessionId, text); return { ok: true }; } catch (error) { return { ok: false, error: String(error?.message ?? error) }; } finally { patch(sessionId, { busy: false }); }
        },
      };
    }
    /** Option picks and Turn rollback's withdrawn spans (rules 9 and 10): the browser cannot read them, so each change of an
     * idle chat (`key`: its node count and newest seq) asks the Host again (`load`: Turn rollback's `loadWithdrawn`, true
     * when it answered). `ready(id, key)` is true when the Host answered for that state of the chat: no buttons before. One
     * ask per state, shared by every answer of the chat. */
    function createRollbackCheck(load) {
      const asked = new Map();
      const answered = new Map();
      const loaded = new Set(); // chats that the Host answered at least once (the rollback store holds its newest spans)
      const failed = new Set(); // chats whose newest read failed: `stale` waits for a good answer again (review 2)
      const failures = new Map(); // chat → how many of its reads failed
      const reading = new Set(); // chats whose newest read runs
      const listeners = new Set();
      const notify = () => { for (const fn of [...listeners]) fn(); };
      return {
        /** `stale` (Approve button): an earlier answer of the chat is enough. Each chat event of a running turn changes the
         * key, and the Onay card went away until the Host answered again: for one GET each time, and for the whole run when
         * the keys changed faster than the GET (2026-12-15: the card was not there while the chat had the block). When the
         * newest read failed, the old spans can miss a rollback: no button until the Host answers again. ponytail: after a
         * rollback that this window did not run (another window, dsh-rewind), the old spans show for one GET round trip;
         * upgrade when the browser can read the withdrawn spans. */
        ready: (id, key, stale = false) => key !== null && (answered.get(id) === key || (stale && loaded.has(id) && !failed.has(id))),
        /** How many reads of the chat failed (Damon reply cards: a view shows the chat when a read fails during that view). */
        failures: (id) => failures.get(id) ?? 0,
        /** `retry` (Damon reply cards, when a view opens): a state whose read failed is read again. Not for the callers that
         * ask at each draw or row change: a Host that fails would get a request each time. */
        ask(id, key, retry = false) {
          if (key === null || (asked.get(id) === key && !(retry && failed.has(id) && !reading.has(id)))) return;
          asked.set(id, key);
          answered.delete(id);
          reading.add(id);
          const fail = () => { if (asked.get(id) !== key) return; reading.delete(id); failed.add(id); failures.set(id, (failures.get(id) ?? 0) + 1); notify(); };
          Promise.resolve(load(id)).then((ok) => {
            if (ok !== true) { fail(); return; }
            const first = !loaded.has(id); loaded.add(id);
            if (asked.get(id) === key) { reading.delete(id); answered.set(id, key); failed.delete(id); } else if (!first) return;
            notify();
          }, fail);
        },
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
      };
    }
    /** The state of an idle chat for createRollbackCheck: its node count and newest seq (a rollback marker or a new
     * turn changes it). */
    const stateKeys = new WeakMap(); // chat snapshot → key: every answer of the chat reads it, the nodes are counted once
    const chatStateKey = (chat) => {
      if (typeof chat?.nodes?.values !== 'function') return null;
      let key = stateKeys.get(chat);
      if (key !== undefined) return key;
      let count = 0; let top = -1;
      for (const node of chat.nodes.values()) { count++; if (typeof node?.anchorSeq === 'number' && node.anchorSeq > top) top = node.anchorSeq; }
      key = `${count}:${top}`;
      stateKeys.set(chat, key);
      return key;
    };
    /** chatOffer, once per chat snapshot and parser: every answer of a chat asks for the same offer. */
    const offerMemos = new Map([[parseOptions, new WeakMap()], [parseApprovals, new WeakMap()]]);
    const offerOf = (chat, withdrawn, inherited, parse = parseOptions, quiet = false, moved = 0) => {
      if (typeof chat !== 'object' || chat === null) return undefined;
      const memo = offerMemos.get(parse);
      const hit = memo.get(chat);
      if (hit !== undefined && hit.withdrawn === withdrawn && hit.inherited === inherited && hit.quiet === quiet && hit.moved === moved) return hit.offer;
      const offer = chatOffer(chat, withdrawn, inherited, parse, quiet, moved);
      memo.set(chat, { withdrawn, inherited, quiet, moved, offer });
      return offer;
    };
    const sameOffer = (a, b) => a === b || (a !== undefined && b !== undefined && a.seq === b.seq && a.latest === b.latest && a.topic === b.topic && a.options.length === b.options.length
      && a.options.every((o, i) => o.text === b.options[i].text && o.from === b.options[i].from));
    /** Whether a chat offers option buttons now: its newest answer ends with an option list that is not picked, from the
     * chat view and the rollback spans this window has (no wait for the Host). Next message prediction makes no guess
     * then: one owner of the space above the composer, and no model call for a guess that would not show. `version`
     * changes with the switch, a pick and a rollback. */
    function createOptionsGate(picks, rollback, assistant) {
      let on = false; let version = 0;
      const listeners = new Set();
      const bump = () => { version += 1; for (const fn of [...listeners]) fn(); };
      picks.subscribe(bump); rollback.subscribe(bump); assistant?.subscribe(bump);
      return {
        offers(sessionId, chat) {
          if (!on) return false;
          const rb = rollback.of(sessionId);
          const offer = offerOf(chat, rb.withdrawn, rb.inherited, parseOptions, assistant?.getSnapshot() === sessionId);
          return offer !== undefined && (picks.of(sessionId).busy || picks.open(sessionId, offer));
        },
        setOn(next) { if (on !== next) { on = next; bump(); } },
        version: () => version,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
      };
    }
    const OPTION_PICKS_CSS = `.cp-op{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}
.cp-op-btn{display:inline-flex;align-items:baseline;gap:6px;max-width:100%;padding:5px 10px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:var(--dsh-content-font-size-secondary,13px);line-height:18px;text-align:left;overflow-wrap:anywhere;cursor:pointer}
.cp-op-btn:hover,.cp-op-btn:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
.cp-op-btn[data-recommended]{border-color:var(--dsw-alias-state-business-primary,#3b6cf6)}
.cp-op-btn:disabled{opacity:.5;cursor:default}
.cp-op-btn>strong{flex-shrink:0;white-space:nowrap}
.cp-op-n{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.cp-op-tag{padding:0 5px;border-radius:4px;font-size:11px;line-height:16px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.15));color:var(--dsw-alias-label-secondary);white-space:nowrap}
.cp-op-err{flex-basis:100%;margin:2px 0 0;font-size:12px;color:var(--dsw-alias-state-error-label,#d92d20)}`;
    const APPROVAL_GROUP_CSS = `.cp-ap{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:100%;margin:0}
.cp-rc-okgroup{display:block;padding:8px 10px;min-width:0}
.cp-rc-okgroup>form{margin:0}
[data-composer-plus-todos] .cp-ap{padding:0 0 2px}
[data-composer-plus-todos] .cp-ap-row{padding:4px 6px;border-color:var(--dsw-alias-border-l1,rgba(127,127,127,.25))}
[data-composer-plus-todos] .cp-ap-text{font-size:inherit;line-height:inherit}
.cp-ap-rows{display:flex;flex-direction:column;gap:4px;min-width:0}
.cp-ap-row{display:flex;align-items:flex-start;gap:8px;min-width:0;padding:5px 8px;border:.5px solid var(--dsw-alias-border-l3,rgba(127,127,127,.35));border-radius:var(--dsw-radius-md,8px);cursor:pointer}
.cp-ap-row:focus-within{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b6cf6));outline-offset:1px}
.cp-ap-row input{flex:none;width:16px;height:16px;margin:2px 0 0;accent-color:var(--dsw-alias-state-business-primary,#3b6cf6);cursor:pointer}
.cp-ap-row input:disabled{cursor:default}
.cp-ap-text{flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:13px;line-height:18px;text-align:left}
.cp-ap-foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0}
.cp-ap-go{flex:none;min-height:28px;max-width:100%;padding:4px 12px;border:.5px solid transparent;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3b6cf6);color:var(--dsw-alias-label-primary-foreground,#fff);font:inherit;font-size:13px;line-height:18px;font-weight:600;white-space:nowrap;cursor:pointer}
.cp-ap-go:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b6cf6));outline-offset:2px}
.cp-ap-go:disabled{opacity:.5;cursor:default}
.cp-ap-why{flex:1 1 160px;min-width:0;font-size:12px;line-height:16px;color:var(--dsw-alias-state-error-label,#d92d20);overflow-wrap:anywhere}`;
    /** Tick-box approvals: safe sentences of one answer, each ticked first, sent together with a token line for each.
     * `group`: one of approvalChoices' `groups`. The store keeps the ticks (a sentence that you leave out stays unticked
     * under the next reply and in the Onay card) and rechecks the selection; this component only explains the current one. */
    function ApprovalGroup({ sessionId, offer, group, picks, t, state, marker, actions = true }) {
      React.useSyncExternalStore(picks.subscribe, () => picks.of(sessionId)); // a tick shows at once, also in the Onay card
      const ns = group.filter((o) => picks.ticked(sessionId, offer, o)).map((o) => o.n);
      const joined = approvalJoin(group, ns);
      const busy = state?.busy === true;
      const why = joined.ok ? null : joined.reason === 'none' ? t('approve.empty')
        : joined.reason === 'long' ? t('approve.long', { length: joined.length, max: APPROVAL_MAX }) : t('approve.invalid');
      const textOf = (option) => approvalTokenOf(option.message)?.sentence ?? option.text;
      return React.createElement(React.Fragment, null,
        React.createElement('style', null, APPROVAL_GROUP_CSS),
        actions
          ? React.createElement('form', { className: 'cp-ap', 'aria-busy': busy ? 'true' : undefined, onSubmit: (ev) => {
            ev?.preventDefault?.(); if (!busy && joined.ok) picks.approve(sessionId, offer, ns);
          } },
          React.createElement('div', { className: 'cp-ap-rows', role: 'group', 'aria-label': t('approve.group') },
            group.map((option) => {
              const on = ns.includes(option.n);
              return React.createElement('label', { key: option.n, className: 'cp-ap-row' },
                React.createElement('input', { type: 'checkbox', checked: on, disabled: busy, 'data-composer-plus-approval': String(option.n),
                  onChange: (ev) => { picks.tick(sessionId, offer, option, ev?.target?.checked === true); } }),
                React.createElement('span', { className: 'cp-ap-text' }, textOf(option)));
            })),
          React.createElement('div', { className: 'cp-ap-foot' },
            React.createElement('button', { type: 'submit', className: 'cp-ap-go', 'data-composer-plus-approve': marker, disabled: busy || !joined.ok }, t('approve.button')),
            why === null ? null : React.createElement('span', { className: 'cp-ap-why', role: 'status' }, why)))
          : React.createElement('div', { className: 'cp-ap-rows', role: 'group', 'aria-label': t('approve.group') }, group.map((option) => React.createElement('p', { key: option.n, className: 'cp-ap-text cp-cs-sentence' }, textOf(option)))));
    }

    /** Turn duration: how long the finished AI reply took, in the hover info row under the reply (dsh's
     * `conversation.chat.assistant-actions` slot). Hours, minutes and seconds, as dsh's own run duration.
     * Only a completed turn has a duration: aborted, failed, blocked and stopped turns show nothing.
     * The message id → turn index is built once per chat snapshot (WeakMap), so a long chat is not scanned per reply. */
    const turnDurationIndex = new WeakMap();
    const durationIndex = (chat) => {
      if (typeof chat !== 'object' || chat === null) return undefined;
      const size = typeof chat.nodes?.size === 'number' ? chat.nodes.size : -1;
      const cached = turnDurationIndex.get(chat);
      if (cached !== undefined && cached.size === size) return cached.map;
      const map = new Map();
      for (const node of chat.nodes?.values?.() ?? []) {
        if (node?.kind !== 'turn-tail') continue;
        const id = node?.data?.closing?.finalNode?.messageId;
        if (typeof id !== 'string' || id === '' || map.has(id)) continue;
        const loc = node.location;
        const turn = loc?.kind === 'turn' || loc?.kind === 'step' ? loc.turn : undefined;
        const start = turn?.start?.time; const end = turn?.end?.time; const reason = turn?.end?.data?.reason?.kind;
        if (!Number.isFinite(start) || !Number.isFinite(end) || reason !== 'completed') continue;
        map.set(id, { start, end });
      }
      turnDurationIndex.set(chat, { size, map });
      return map;
    };
    function TurnDuration({ messageId, useChat, t }) {
      const read = typeof useChat === 'function' ? useChat : (pick) => pick(undefined);
      const info = read((chat) => {
        if (typeof messageId !== 'string' || messageId === '') return null;
        const entry = durationIndex(chat)?.get(messageId);
        return entry === undefined ? null : `${entry.start}|${entry.end}`;
      });
      if (typeof info !== 'string' || info === '') return null;
      const [start, end] = info.split('|');
      const elapsed = Math.max(1000, Number(end) - Number(start));
      if (!Number.isFinite(elapsed)) return null;
      const total = Math.floor(elapsed / 1000);
      const hours = Math.floor(total / 3600); const minutes = Math.floor(total / 60) % 60; const seconds = total % 60;
      const parts = [];
      if (hours > 0) parts.push(`${hours} ${t('turnDuration.hours')}`);
      if (total >= 60) parts.push(`${minutes} ${t('turnDuration.minutes')}`);
      parts.push(`${seconds} ${t('turnDuration.seconds')}`);
      const duration = parts.join(' ');
      return React.createElement('span', { className: 'cp-tdur', 'data-turn-duration': String(elapsed),
        style: { fontSize: 'var(--dsh-content-font-size-secondary,13px)', lineHeight: 'calc(24px + var(--dsh-content-font-delta,0px))',
          color: 'var(--dsw-alias-label-tertiary)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } },
        t('turnDuration.took', { duration }));
    }
    /** Option picks: the buttons of one finished answer, in dsh's own turn-tail slot (`conversation.chat.turnTail`, each
     * completed turn, before its action row). Only the answer that the chat offers now shows them: the newest answer
     * that is still in the chat, while the chat is idle and the composer is empty, after the Host told which answers a
     * rollback withdrew. A click sends `Option N: <item>` through `picks` (one pick at a time, rule 7). `useAnswerOffer`
     * gives `{ offer, state }` while the answer `seq` shows its buttons (`parse`: parseOptions or parseApprovals). */
    function useAnswerOffer({ sessionId, seq, useSession, useInput, useChat, picks, check, rollback, assistant }, parse) {
      const idle = useSession((s) => s !== undefined && !s.blank && !s.running && s.subagent === null && !s.removed);
      const empty = useInput((s) => s !== undefined && s.phase === 'plain' && s.draft === '' && s.attachmentIds.length === 0);
      // Approvals keep their offer while the chat runs again (2026-12-10): the button must not vanish just
      // because a new turn started; option picks still wait for idle.
      const approvals = parse === parseApprovals;
      React.useSyncExternalStore(approvalRules.subscribe, () => approvalRules.version);
      const key = useChat((chat) => (approvals || idle ? chatStateKey(chat) : null));
      React.useEffect(() => { if (idle || approvals) check.ask(sessionId, key); }, [idle, approvals, sessionId, key]);
      // Approvals: after the Host answered once, the newest withdrawn spans that this window has are enough; a new key does
      // not hide the button until the next answer (a running turn changes the key with each event). Turn rollback in this
      // window updates those spans itself (createRollback.run); a rollback in another window shows here after one GET.
      const ready = React.useSyncExternalStore(check.subscribe, () => check.ready(sessionId, key, approvals));
      const rb = React.useSyncExternalStore(rollback.subscribe, () => rollback.of(sessionId));
      const state = React.useSyncExternalStore(picks.subscribe, () => picks.of(sessionId));
      // `assistant`: the assistant chat's id store (its hidden [quiet] news turns keep an older answer's options).
      const quiet = React.useSyncExternalStore(assistant?.subscribe ?? noSubscribe, () => assistant?.getSnapshot() === sessionId);
      // A move to another chat ends approvals only, so Option picks keep their memo.
      const found = useChat((chat) => ((approvals || idle) && ready ? offerOf(chat, rb.withdrawn, rb.inherited, parse, quiet, approvals ? rb.moved : 0) : undefined), sameOffer);
      // Approvals: only the ones that still wait. ponytail: no timer for the end of the 24 hours; the next draw takes the
      // button away, and a click before it sends nothing (pick checks again).
      const offer = approvals ? picks.waiting(sessionId, found) : found;
      // dsh gives each cell its answer's seq (`turn` is dsh's turn object, not its number); one seq is one answer. Without
      // a seq (OnayCodeBlocks): the offer of the chat, under whichever answer it shows.
      const offered = offer !== undefined && (seq === undefined || offer.seq === seq) && (approvals || state.busy || picks.open(sessionId, offer));
      return offered ? { offer, state, empty } : undefined;
    }
    /** What the reply itself shows of the chat's offer: all of it, or, while a card stack shows in the chat, only what the
     * stack leaves out (excluded projects, offerPart). So an approval that you asked for always has one button. */
    function useReplyPart(offers, sessionId, shown) {
      const subscribe = offers?.subscribe ?? noSubscribe;
      const stacked = React.useSyncExternalStore(subscribe, () => offers?.hasStack?.(sessionId) === true);
      const names = React.useSyncExternalStore(subscribe, () => offers?.excludedOf?.(sessionId));
      return stacked ? offerPart(shown, names, true) : shown;
    }
    /** Options only as buttons (Furkan, 2026-11-23): while the buttons show, dsh's numbered list of the same answer is
     * hidden (the buttons hold each item: its first line as the label, the whole item as the tooltip). The heading stays.
     * When the buttons go (a draft, a run, a pick), the list shows again; the chat log and dsh's Copy keep it.
     * ponytail: a CSS rule on dsh's markup: the `ol` that ends the last Markdown root that is not compact (not the
     * thinking) of the answer row `[data-chat-node-key]` in this chat's body `[data-conversation-session]` (another chat
     * on screen can have the same node key), with exactly as many items as options. If dsh changes it, the list shows
     * again (no item is lost). Upgrade when dsh's Markdown has a list slot. */
    const optionListCss = (sessionId, key, count) => {
      const esc = (v) => (typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&'));
      return `[data-conversation-session="${esc(sessionId)}"] [data-chat-node-key="${esc(key)}"] div:not([data-markdown-variant]):last-child>ol:last-child:has(>li:nth-child(${count}):last-child){display:none}`;
    };
    /** The node key of the answer whose final seq is `seq` (dsh's chat view), or null. */
    const answerKeyOf = (chat, seq) => {
      if (seq === undefined) return null;
      for (const node of chat?.nodes?.values?.() ?? []) if (node?.kind === 'assistant-step' && node.data?.finalNode?.seq === seq && typeof node.key === 'string') return node.key;
      return null;
    };
    function OptionPicks(props) {
      const { sessionId, seq, picks, t } = props;
      const shown = useReplyPart(props.offers, sessionId, useAnswerOffer(props, parseOptions));
      const answerKey = props.useChat((chat) => answerKeyOf(chat, shown?.empty ? shown.offer.seq : undefined));
      const uid = React.useId?.() ?? `${sessionId}-${seq}`;
      if (shown === undefined || !shown.empty) return null;
      const { offer, state } = shown;
      // While the list is hidden, an item longer than its label (more lines, cut, Markdown) is the button's description too.
      const more = (option) => answerKey !== null && option.text !== option.label;
      const descId = (option) => `cp-op-${uid}-${option.n}`;
      return React.createElement('div', { className: 'cp-op', role: 'group', 'aria-label': t('optionPicks.group'), 'data-composer-plus-option-picks': String(seq) },
        React.createElement('style', null, answerKey === null ? OPTION_PICKS_CSS : `${OPTION_PICKS_CSS}\n${optionListCss(sessionId, answerKey, offer.options.length)}`),
        offer.options.map((option) => React.createElement('button', {
          key: option.n, type: 'button', className: 'cp-op-btn', title: option.text, disabled: state.busy,
          ...(option.recommended ? { 'data-recommended': '' } : {}),
          ...(more(option) ? { 'aria-describedby': descId(option) } : {}),
          onClick: () => { picks.pick(sessionId, offer, option.n); },
        }, React.createElement('span', { className: 'cp-op-n' }, `${option.n}.`), React.createElement('span', null, option.label),
        option.recommended ? React.createElement('span', { className: 'cp-op-tag' }, t('optionPicks.recommended')) : null)),
        offer.options.filter(more).map((option) => React.createElement('span', { key: `d${option.n}`, id: descId(option), hidden: true }, option.text)),
        state.error === null ? null : React.createElement('p', { className: 'cp-op-err', role: 'alert' }, t('optionPicks.failed', { error: state.error })));
    }
    /** Approve button: one "Approve" button per `onay` block that still waits (turnApprovals; the store of OptionPicks: one
     * send at a time and one send per approval, rule 7). The button shows the whole sentence that it sends, on as many
     * lines as it needs; its "Approve" label stays on one line. */
    function ApproveButtons(props) {
      const { sessionId, seq, picks, t, offers } = props;
      // The Damon chat's card stack holds the buttons (its Onay card): none under the reply, one button on screen.
      const shown = useReplyPart(offers, sessionId, useAnswerOffer(props, parseApprovals));
      if (shown === undefined || !shown.empty) return null;
      const { offer, state } = shown;
      const { groups, singles } = approvalChoices(offer.options);
      return React.createElement('div', { className: 'cp-op', role: 'group', 'aria-label': t('approve.group'), 'data-composer-plus-approve': String(seq) },
        React.createElement('style', null, OPTION_PICKS_CSS),
        groups.map((group) => React.createElement(ApprovalGroup, { key: `g:${group[0].from}`, sessionId, offer, group, picks, t, state, marker: String(seq) })),
        singles.map((option) => React.createElement('button', {
          key: `${option.from}:${option.key ?? option.n}`, type: 'button', className: 'cp-op-btn', title: option.text, disabled: state.busy, 'data-recommended': '',
          onClick: () => { picks.pick(sessionId, offer, option.n); },
        }, React.createElement('strong', null, t('approve.button')), React.createElement('span', { className: 'cp-op-n' }, option.label))),
        state.error === null ? null : React.createElement('p', { className: 'cp-op-err', role: 'alert' }, t('approve.failed', { error: state.error })));
    }
    /** Approve button: an `onay` sentence shows once (the owner, 2026-11-12: "ikisinde de aynı metin yazıyor sadece onay
     * butonunun çıkması yeterli"). While its button shows, dsh's code block of the sentence is hidden: the button holds the
     * whole sentence. Any other `onay` block with a button-worthy sentence (sent, replaced by a newer block, taken back,
     * expired, or its button is hidden for now: the composer has text) shows the sentence as plain gray text. A block that never gets a button (too long, a character outside APPROVAL_CHARS) stays dsh's code block. The
     * chat log, dsh's Copy (the answer's Markdown), Tether and other viewers keep the block as it is.
     * ponytail: found through dsh's markup (a `.md-code-block` in the answer's `[data-chat-node-key]` row whose
     * `[data-code-block-content]` text is the sentence); if dsh changes it, the code block shows again. A code block of
     * another language with the same sentence in the same answer changes too. Upgrade when dsh's Markdown has a code-block
     * slot. */
    const ONAY_ATTR = 'data-composer-plus-onay';
    const ONAY_CSS = `.md-code-block[${ONAY_ATTR}="button"]{display:none}
.md-code-block[${ONAY_ATTR}="text"]{margin:8px 0;background:none;border-radius:0}
.md-code-block[${ONAY_ATTR}="text"]>:not([data-code-block-content]){display:none}
.md-code-block[${ONAY_ATTR}="text"] pre{padding:0;font:inherit;color:var(--dsw-alias-label-secondary);background:none!important;white-space:pre-wrap;word-break:normal;overflow-wrap:anywhere}`;
    let onaySentences = new WeakMap(); // a settled answer's blocks → its button-worthy `onay` sentences (approvalRules empties it)
    /** The `onay` sentences of the chat's settled answers as `[node key, sentence, 'button' | 'text']`: 'button' for the
     * sentences of `offer` (the buttons on screen) in their own answer (`from`), 'text' for the rest. An answer below the
     * buttons (`offer.seq`; the turn that runs wrote it) keeps its sentence as text: its button shows above it. */
    function onayMarks(chat, offer) {
      const out = [];
      for (const node of chat?.nodes?.values?.() ?? []) {
        if (node?.kind !== 'assistant-step' || node.data?.status !== 'settled' || !Array.isArray(node.data.blocks) || typeof node.key !== 'string') continue;
        let sentences = onaySentences.get(node.data.blocks);
        if (sentences === undefined) onaySentences.set(node.data.blocks, sentences = [...new Set(onayBlocks(answerText(node.data.blocks)).filter(approvable))]);
        const seq = node.data.finalNode?.seq;
        for (const text of sentences) out.push([node.key, text, seq <= offer?.seq && offer.options.some((o) => o.from === seq && o.text === text) ? 'button' : 'text']);
      }
      return out;
    }
    /** Marks dsh's code blocks of `marks` (onayMarks) in `root` (the chat) now and when dsh draws rows again; the disposer
     * gives dsh its blocks back. A code block that dsh draws is marked in the MutationObserver callback, before the browser
     * paints it. The whole chat is read again (marks that go) on the next frame, then at most once per CHAT_ROWS_MS. */
    function markOnayBlocks(root, marks) {
      const rows = new Map(); // node key → sentence → mode
      for (const [key, text, mode] of marks) rows.set(key, (rows.get(key) ?? new Map()).set(text, mode));
      let marked = new Set();
      const modeOf = (block) => {
        const modes = rows.get(block.closest('[data-chat-node-key]')?.getAttribute('data-chat-node-key'));
        // Only the code blocks of the answers with a sentence are read; not the ones of their thinking.
        return modes === undefined || block.closest('[data-markdown-variant]') !== null ? undefined
          : modes.get(block.querySelector('[data-code-block-content]')?.textContent.trim());
      };
      const mark = (block, mode) => { if (block.getAttribute(ONAY_ATTR) !== mode) block.setAttribute(ONAY_ATTR, mode); };
      const all = throttleRows(() => {
        const now = new Set();
        for (const block of root.querySelectorAll('[data-chat-node-key] .md-code-block')) {
          const mode = modeOf(block);
          if (mode === undefined) continue;
          now.add(block); mark(block, mode);
        }
        for (const block of marked) if (!now.has(block)) block.removeAttribute(ONAY_ATTR);
        marked = now;
      });
      // The code blocks that dsh drew or changed are marked at once.
      const observer = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver((records) => {
        const blocks = new Set();
        for (const record of records ?? []) {
          const at = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
          const block = at?.closest('.md-code-block');
          if (block != null) blocks.add(block);
          for (const node of record.addedNodes ?? []) {
            if (node.nodeType !== 1) continue;
            if (node.matches('.md-code-block')) blocks.add(node);
            for (const inner of node.querySelectorAll('.md-code-block')) blocks.add(inner);
          }
        }
        for (const block of blocks) {
          const mode = block.isConnected ? modeOf(block) : undefined;
          if (mode !== undefined) { marked.add(block); mark(block, mode); } else if (marked.delete(block)) block.removeAttribute(ONAY_ATTR);
        }
        all.queue();
      });
      observer?.observe(root, { childList: true, subtree: true });
      all.run();
      return () => { observer?.disconnect(); all.stop(); for (const block of marked) block.removeAttribute(ONAY_ATTR); };
    }
    /** One per open chat (dsh's composer dock, inside the chat's `[data-conversation-session]`). */
    function OnayCodeBlocks(props) {
      const { sessionId, offers } = props;
      const shown = useAnswerOffer({ ...props, seq: undefined }, parseApprovals);
      // The chat's offer for the Onay card (the Damon chat's card stack reads it), also while the composer has text.
      React.useEffect(() => { offers?.set(sessionId, shown); }, [sessionId, shown?.offer, shown?.state, shown?.empty]);
      React.useEffect(() => () => offers?.set(sessionId, undefined), [sessionId]);
      // With a card stack, the sentence stays in the reply as gray text: the button is in the Onay card (useReplyPart).
      const own = useReplyPart(offers, sessionId, shown);
      const marks = props.useChat((chat) => JSON.stringify(onayMarks(chat, own?.empty ? own.offer : undefined)));
      const anchor = React.useRef(null);
      React.useLayoutEffect(() => {
        const root = anchor.current?.closest('[data-conversation-session]');
        return marks === '[]' || root == null ? undefined : markOnayBlocks(root, JSON.parse(marks));
      }, [marks]);
      return React.createElement(React.Fragment, null, React.createElement('style', null, ONAY_CSS), React.createElement('span', { ref: anchor, hidden: true }));
    }
    /** Option picks on dsh's question card (ask_user_question): keys 1–9 click option N of the question on screen, as a
     * click does (dsh's own button). Nothing happens in a text field, with a modifier key, for a held key, during IME
     * composition, with a dialog or menu open, for an option that is not there, or in the first 800 ms after a question shows (a key meant
     * for something else must not pick an option that you did not read; agentbox uses the same guard).
     * ponytail: found through dsh's markup (`[data-question-key] > section`, `role="radio"` / `"checkbox"`, the
     * question's `aria-labelledby`); if a dsh update changes it, the keys do nothing. Upgrade when dsh adds option keys. */
    const OPTION_KEY_GUARD_MS = 800;
    function installOptionKeys(doc, now = () => Date.now()) {
      const view = doc?.defaultView;
      if (typeof doc?.querySelectorAll !== 'function' || typeof view?.addEventListener !== 'function' || typeof MutationObserver === 'undefined') return undefined;
      const seen = new Map(); // question on screen (card key and question number) → when it showed
      const viewOf = (section) => `${section.parentElement?.getAttribute('data-question-key')}|${section.getAttribute('aria-labelledby')}`;
      const stamp = () => {
        const live = new Set();
        for (const section of doc.querySelectorAll('[data-question-key] > section')) { const id = viewOf(section); live.add(id); if (!seen.has(id)) seen.set(id, now()); }
        for (const id of [...seen.keys()]) if (!live.has(id)) seen.delete(id);
      };
      const unwatch = watchBody(stamp, doc); // the question's `aria-labelledby` changes when dsh moves to the next question
      stamp();
      const onKey = (event) => {
        if (!/^[1-9]$/.test(event.key) || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
        if (typeof event.target?.closest === 'function' && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null) return;
        if (doc.querySelector('[aria-modal="true"], dialog[open]:not([data-peek]), [role="menu"]') !== null) return;
        const sections = [...doc.querySelectorAll('[data-question-key] > section')];
        const section = sections.find((s) => s.contains(doc.activeElement)) ?? (sections.length === 1 ? sections[0] : undefined);
        const since = section === undefined ? undefined : seen.get(viewOf(section));
        if (since === undefined || now() - since < OPTION_KEY_GUARD_MS) return;
        const option = section.querySelectorAll('[role="radio"], [role="checkbox"]')[Number(event.key) - 1];
        if (option === undefined || option.disabled) return;
        event.preventDefault();
        event.stopPropagation();
        option.click();
      };
      view.addEventListener('keydown', onKey, true);
      return () => { unwatch(); view.removeEventListener('keydown', onKey, true); seen.clear(); };
    }

    /** Sidebar → view options → Order by → "By status": with "In one list", finished chats (unread completion, which also
     * covers a turn that ended with an error) come first, then running or waiting chats, then chats with an active
     * automation, then the rest in dsh's order. View only: dsh's saved order does not change; select Manual or Last
     * updated to go back to it. The choice is kept on this device. */
    const STATUS_ORDER_KEY = 'dsh-composer-plus.statusOrder';
    const STATUS_ORDER_HOST = 'data-composer-plus-status-order';
    const STATUS_ORDER_DSH = 'data-composer-plus-dsh-order'; // marks dsh's Manual / Last updated rows
    const FLAT_LIST = '[role="tree"][class*="_flatList"]';
    /** Rank per chat: 0 finished, 1 running or waiting, 2 automation, 3 other. Pinned, archived, blank and subagent chats
     * keep 3: dsh keeps pinned chats on top, and the others have no status in dsh. */
    function statusRank(id, list, statuses, automated, skip) {
      const summary = list.byId?.[id];
      if (summary === undefined || summary.blank || summary.origin === 'subagent' || skip.has(id)) return 3;
      const status = statuses.get(id);
      if (status?.completionUnread === true) return 0;
      const children = list.projectionsBySession?.[id]?.values?.subagentCatalog ?? [];
      if ((status?.running ?? summary.running) === true || status?.pendingInteraction !== undefined
        || children.some((child) => (statuses.get(child.id)?.running ?? list.byId[child.id]?.running) === true)) return 1;
      return automated.has(id) ? 2 : 3;
    }
    /** Adds "By status" under dsh's "Order by" items and orders the flat list with an inline CSS `order` on its row wrappers
     * (set only where it changes, on each sidebar change; one `:has()` rule per chat made each status change restyle the
     * whole page).
     * ponytail: dsh has no slot in that menu or list. The item goes after dsh's "Last updated" row (the fifth item row)
     * and rows are found by `data-row-key="session:<id>"`. If dsh changes this, the option is not
     * shown and the list keeps dsh's order. While it is selected, dsh's own check stays on Manual/Last updated; a drag in
     * the flat list still saves dsh's manual order. Upgrade when dsh adds an order slot. */
    function StatusOrder({ useSessions, useSessionStatus, useWorkspaces, useSchedule, t }) {
      const list = useSessions((state) => state);
      const schedule = useSchedule((state) => state);
      const statuses = useSessionStatus((state) => state);
      const workspaces = useWorkspaces((state) => state);
      const [on, setOn] = React.useState(() => { try { return localStorage.getItem(STATUS_ORDER_KEY) === '1'; } catch { return false; } });
      const [host, setHost] = React.useState(null);
      const [automated, setAutomated] = React.useState(() => new Set());
      // id → CSS order of the ranked chats (null: dsh's order); the rows that got an order from us.
      // `applyOrder` reads both refs, so the copy that the body watcher keeps from the first render stays right.
      const ranks = React.useRef(null); const ordered = React.useRef(new Set());
      const applyOrder = () => {
        const want = ranks.current; const seen = new Set();
        for (const wrap of want === null ? [] : document.querySelector(FLAT_LIST)?.children ?? []) {
          const id = wrap.querySelector(':scope > [data-row-key^="session:"]')?.getAttribute('data-row-key')?.slice(8);
          const order = id === undefined ? undefined : want.get(id);
          if (order === undefined) continue;
          seen.add(wrap);
          if (wrap.style.order !== String(order)) wrap.style.order = String(order);
        }
        for (const wrap of ordered.current) if (!seen.has(wrap)) wrap.style.order = '';
        ordered.current = seen;
      };
      React.useEffect(() => {
        if (!on || schedule?.catalog === undefined) { setAutomated(new Set()); return undefined; }
        let live = true;
        const read = () => schedule.catalog().then((reply) => {
          // dsh 0.2.2: the chat is in `target.sessionId` and `involvedSessionIds`; older dsh: `sessionId`.
          if (live && reply?.ok) setAutomated(new Set(reply.value.filter((task) => task.status === 'active')
            .flatMap((task) => [task.target?.sessionId, ...(Array.isArray(task.involvedSessionIds) ? task.involvedSessionIds : []), task.sessionId])
            .filter((id) => typeof id === 'string')));
        }, () => {});
        read();
        const off = schedule.onChange?.(read);
        return () => { live = false; off?.(); };
      }, [on, schedule]);
      React.useEffect(() => {
        const scan = () => {
          const menu = [...document.body.children].find((el) => el.matches('[role="menu"][class*="viewOptionsMenu"]'));
          const items = menu?.querySelector(':scope > [role="presentation"]') ?? null;
          let next = items?.querySelector(`:scope > [${STATUS_ORDER_HOST}]`) ?? null;
          if (items !== null && next === null) {
            // dsh's item rows: WorkSpace, Workspace Tree, In one list, Manual, Last updated, … Insert after Last updated.
            const rows = [...items.children].filter((el) => el.querySelector(':scope > [role="menuitem"]') !== null);
            const updated = rows[4] ?? null;
            if (updated !== null) {
              for (const row of rows.slice(3, 5)) row.setAttribute(STATUS_ORDER_DSH, '');
              next = document.createElement('div');
              next.setAttribute(STATUS_ORDER_HOST, '');
              updated.after(next);
            }
          }
          setHost(next);
          applyOrder(); // dsh drew rows again: a new row wrapper has no order yet
        };
        scan();
        const unwatch = watchBody(scan);
        return () => { unwatch(); document.querySelector(`[${STATUS_ORDER_HOST}]`)?.remove(); ranks.current = null; applyOrder(); };
      }, []);
      const choose = (value) => {
        try { if (value) localStorage.setItem(STATUS_ORDER_KEY, '1'); else localStorage.removeItem(STATUS_ORDER_KEY); } catch { /* storage blocked: this page only */ }
        setOn(value);
      };
      // dsh's own order rows turn this mode off; the menu then closes as usual.
      React.useEffect(() => {
        if (host === null || !on) return undefined;
        const items = host.parentElement;
        const onClick = (event) => {
          if (event.target?.closest?.(`[${STATUS_ORDER_DSH}]`)) choose(false); // Manual, Last updated
        };
        items.addEventListener('click', onClick, true);
        return () => items.removeEventListener('click', onClick, true);
      }, [host, on]);
      let rule = '';
      let next = null;
      if (on && list?.byId !== undefined && statuses !== undefined) {
        next = new Map();
        const skip = new Set([...(workspaces?.pinnedSessionIds ?? []), ...(workspaces?.archivedSessionIds ?? [])]);
        for (const id of list.ids ?? []) { const rank = statusRank(id, list, statuses, automated, skip); if (rank < 3) next.set(id, rank - 3); }
        rule = `${FLAT_LIST} { display: flex; flex-direction: column; }`;
      }
      const key = next === null ? '' : [...next].join(',');
      React.useLayoutEffect(() => { ranks.current = next; applyOrder(); }, [key]);
      // One checked row in "Order by": while this is on, hide dsh's own check on Manual / Last updated (marked by the scan).
      if (on) rule += `\n[${STATUS_ORDER_DSH}] > [role="menuitem"] > svg:last-child { visibility: hidden; }`;
      const { MenuItemButton, IconCheckOutlineRegular: Check } = primitives;
      const option = host === null || MenuItemButton === undefined || createPortal === undefined ? null : createPortal(
        React.createElement(MenuItemButton, { icon: React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor',
          strokeWidth: 1, strokeLinecap: 'round', 'aria-hidden': true },
        React.createElement('path', { d: 'M3 4h10M3 8h7M3 12h4' })), onSelect: () => choose(!on) },
        React.createElement('span', { 'data-composer-plus-status-option': '', style: { display: 'flex', alignItems: 'center', gap: 6 } },
          React.createElement('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } }, t('statusOrder.option')),
          on ? React.createElement('span', { 'aria-hidden': true, style: { display: 'inline-flex', flex: 'none', color: 'var(--dsw-alias-label-primary)' } },
            Check === undefined ? '✓' : React.createElement(Check, { size: 14 })) : null,
          on ? React.createElement('span', { style: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } }, t('statusOrder.selected')) : null)),
      host);
      return React.createElement(React.Fragment, null, rule === '' ? null : React.createElement('style', null, rule), option);
    }

    /** New chat → project menu (the folder button above the composer): a search box on top, and the projects in A–Z order.
     * ponytail: dsh has no slot in that menu. The menu is the `[role="menu"]` that dsh portals to <body> while its hero
     * project button (`_heroWorkspaceRow` > `_workspace`) is expanded. The rows stay dsh's own buttons: CSS `order` sorts
     * them (dsh's row list is a flex column), the search hides them, and a pick is a click on dsh's row. If dsh changes
     * this, the menu stays as dsh draws it. Upgrade when dsh adds a picker slot. */
    const PICKER_HOST = 'data-composer-plus-project-search';
    const PICKER_CHIP = '[class*="_heroWorkspaceRow"] > button[class*="_workspace"][aria-expanded="true"]';
    const PICKER_ROW = 'button[role="menuitem"]';
    /** The open project menu of the new chat screen, or null. */
    const openProjectMenu = () => (document.querySelector(PICKER_CHIP) === null ? null
      : [...document.body.children].reverse().find((el) => el.matches('[role="menu"]')) ?? null);
    const projectRows = (viewport) => [...viewport.children].filter((el) => el.querySelector(`:scope > ${PICKER_ROW}`) !== null);
    /** Puts the rows in A–Z order with CSS `order`; the DOM order (dsh's React rows) does not change. */
    function sortProjectRows(viewport, compare) {
      const rows = projectRows(viewport).sort((a, b) => compare(a.textContent.trim(), b.textContent.trim()));
      rows.forEach((row, i) => { row.style.order = String(i); });
    }
    /** Hides the rows that do not match the query. Returns the count of rows that stay. */
    function filterProjectRows(viewport, query) {
      let shown = 0;
      for (const row of projectRows(viewport)) {
        const hit = matchesQuery(query, row.textContent);
        row.style.display = hit ? '' : 'none';
        if (hit) shown += 1;
      }
      return shown;
    }
    /** The buttons a key can reach, in the order on screen: the shown project rows A–Z, then dsh's footer ("Add workspace…"). */
    function pickerButtons({ list, viewport, host }) {
      const rows = projectRows(viewport).filter((row) => row.style.display !== 'none')
        .sort((a, b) => Number(a.style.order) - Number(b.style.order)).map((row) => row.querySelector(`:scope > ${PICKER_ROW}`));
      const footer = [...list.children].filter((el) => el !== viewport && el !== host).flatMap((el) => [...el.querySelectorAll(PICKER_ROW)]);
      return [...rows, ...footer].filter((button) => !button.disabled);
    }
    function ProjectPickerSearch({ t }) {
      const [menu, setMenu] = React.useState(null); // { list, viewport, host } of the open menu
      const [query, setQuery] = React.useState('');
      const [count, setCount] = React.useState(null);
      const field = React.useRef(null);
      const live = React.useRef({ menu: null, query: '' });
      live.current.query = query;
      React.useEffect(() => {
        const collator = (lang) => { try { return new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }); } catch { return null; } };
        const compare = (collator(document.documentElement?.lang || undefined) ?? collator(undefined)).compare; // dsh's UI language
        let rowsObserver = null;
        // dsh can draw rows again (a project added, the list loaded): sort and filter them again.
        const tidy = () => {
          const open = live.current.menu;
          if (open === null) return;
          sortProjectRows(open.viewport, compare);
          setCount(filterProjectRows(open.viewport, live.current.query));
        };
        const scan = () => {
          const list = openProjectMenu();
          if (list !== null && live.current.menu?.list === list) return;
          rowsObserver?.disconnect(); rowsObserver = null;
          const viewport = list?.querySelector(':scope > [role="presentation"]') ?? null;
          if (viewport === null) {
            if (live.current.menu !== null) { live.current.menu = null; setMenu(null); setQuery(''); setCount(null); }
            return;
          }
          const host = document.createElement('div');
          host.setAttribute(PICKER_HOST, '');
          host.style.flex = 'none';
          list.prepend(host); // outside dsh's scrolling rows, so the box stays on top
          live.current.menu = { list, viewport, host };
          tidy();
          rowsObserver = new MutationObserver(tidy);
          rowsObserver.observe(viewport, { childList: true });
          setMenu(live.current.menu);
        };
        scan();
        const observer = new MutationObserver(scan);
        observer.observe(document.body, { childList: true }); // dsh adds the open menu directly to <body>
        return () => {
          observer.disconnect(); rowsObserver?.disconnect();
          const open = live.current.menu;
          if (open !== null) { // switched off while the menu is open: give dsh its menu back
            open.host.remove(); open.list.style.minHeight = ''; open.viewport.style.flexGrow = '';
            for (const row of projectRows(open.viewport)) { row.style.order = ''; row.style.display = ''; }
          }
          live.current.menu = null;
        };
      }, []);
      React.useEffect(() => {
        const open = live.current.menu;
        if (open === null) return;
        // Keep the menu's height while the list gets shorter, so the box does not move under the cursor.
        if (query !== '' && !open.list.style.minHeight) {
          open.list.style.minHeight = `${open.list.offsetHeight}px`;
          open.viewport.style.flexGrow = '1'; // dsh's footer stays at the bottom
        }
        setCount(filterProjectRows(open.viewport, query));
      }, [query, menu]);
      React.useEffect(() => { if (menu !== null) field.current?.focus(); }, [menu]);
      // Keys come here before dsh's own menu keys (document), which do not know the box, the hidden rows or the new order.
      React.useEffect(() => {
        if (menu === null) return undefined;
        const onKey = (event) => {
          if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.altKey || event.metaKey) return;
          const box = field.current;
          const active = document.activeElement;
          if (box === null || !menu.list.contains(active)) return;
          const inBox = active === box;
          if (event.key === 'Escape') {
            if (inBox && box.value !== '') { event.preventDefault(); event.stopPropagation(); setQuery(''); } // a second Esc closes
            return;
          }
          if (event.key === 'Enter' && inBox) {
            const first = pickerButtons(menu)[0];
            event.preventDefault(); event.stopPropagation();
            if (first !== undefined && box.value.trim() !== '' && menu.viewport.contains(first)) first.click();
            return;
          }
          if (!inBox && event.key.length === 1 && event.key !== ' ') { box.focus(); return; } // typing on a row goes to the box
          if (event.key === 'Tab' && inBox && !event.shiftKey) { // to the first project on screen, not the first in dsh's DOM
            const first = pickerButtons(menu)[0];
            if (first !== undefined) { event.preventDefault(); event.stopPropagation(); first.focus(); }
            return;
          }
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
          event.stopPropagation();
          if (inBox && (event.key === 'Home' || event.key === 'End')) return; // the caret moves in the box
          event.preventDefault();
          const ring = [box, ...pickerButtons(menu)];
          const at = Math.max(0, ring.indexOf(active));
          const next = event.key === 'Home' ? Math.min(1, ring.length - 1) : event.key === 'End' ? ring.length - 1
            : (at + (event.key === 'ArrowDown' ? 1 : -1) + ring.length) % ring.length;
          ring[next].focus();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
      }, [menu]);
      const { Input, IconSearchOutlineRegular: Search } = primitives;
      if (menu === null || createPortal === undefined || Input === undefined) return null;
      return createPortal(React.createElement('div', { style: { padding: '0 0 4px', marginBottom: 3, borderBottom: '.5px solid var(--dsw-alias-border-l2)' } },
        React.createElement(Input, { ref: field, type: 'search', value: query, placeholder: t('projectPicker.search'), 'aria-label': t('projectPicker.search'),
          autoComplete: 'off', spellCheck: false,
          icon: Search === undefined ? undefined : React.createElement(Search, { size: 14, 'aria-hidden': true }),
          onChange: (event) => setQuery(event.target.value) }),
        count === 0 ? React.createElement('div', { role: 'status', style: { padding: '8px 8px 4px', fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-tertiary)' } },
          t('projectPicker.empty')) : null),
      menu.host);
    }

    /** Find in chat: one code unit folded for matching (case, Latin accents, Turkish dotless ı → i): one character out, or
     * none for a combining Latin mark. A character whose decomposition is more than its base and Latin marks (a Korean
     * syllable, a Japanese kana with a voicing mark) stays as it is (lowercased only), so it never matches a different one. */
    const foldChar = (ch) => {
      const lower = ch.toLocaleLowerCase();
      const f = lower.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      return f === 'ı' ? 'i' : f.length <= 1 ? f : lower.length === 1 ? lower : ch;
    };
    /** Each match of `query` in `blocks` (each block: its text nodes as `{ node, text }`), as `[{ block, start, end }]`
     * offsets in the joined block text; a match never crosses a block (a paragraph, list item, cell). At most `max`. Both
     * sides fold per code unit (an emoji's two halves stay as they are). A combining mark in the page text is skipped, so
     * decomposed text (`u` + `◌̈`) matches; `pos` maps each folded index back to the page text. */
    function findMatches(blocks, query, max = FIND_MAX) {
      let q = '';
      for (let i = 0; i < query.length; i++) q += foldChar(query[i]);
      if (q.trim() === '') return [];
      const out = [];
      blocks.forEach((parts, block) => {
        const text = parts.map((p) => p.text).join('');
        let folded = ''; const pos = [];
        for (let i = 0; i < text.length; i++) { const f = foldChar(text[i]); if (f !== '') { folded += f; pos.push(i); } }
        pos.push(text.length);
        for (let at = folded.indexOf(q); at !== -1 && out.length < max; at = folded.indexOf(q, at + q.length)) {
          // The match ends where the next kept character starts, so the marks after its last letter belong to it.
          out.push({ block, start: pos[at], end: pos[at + q.length] });
        }
      });
      return out;
    }
    const FIND_MAX = 2000;
    const FIND_REDRAW_MS = 200;
    /** The tags whose text is one block for a match (it never crosses into the next one). */
    const FIND_BLOCK = new Set(['P', 'LI', 'PRE', 'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'DT', 'DD']);
    /** The visible text of the open chat, as blocks of text nodes: dsh's outer chat flow (`[data-chat-flow]`), without our
     * own buttons, closed step groups (dsh does not render them), rows that a rollback hid, or hidden elements. */
    function chatBlocks(doc = document) {
      const flow = doc.querySelector('[data-chat-flow]');
      if (flow === null) return { flow: null, blocks: [] };
      const blocks = []; const byKey = new Map();
      const walker = doc.createTreeWalker(flow, 4 /* NodeFilter.SHOW_TEXT */);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (node.nodeValue === '' || node.nodeValue.trim() === '') continue;
        const el = node.parentElement;
        if (el === null || el.closest('[data-cp-rolled-back], [hidden], [aria-hidden="true"], button, [data-composer-plus-find]') !== null) continue;
        if (el.checkVisibility?.({ visibilityProperty: true }) === false || el.getClientRects().length === 0) continue; // display: none, visibility: hidden or not drawn
        let block = el;
        while (block !== flow && !FIND_BLOCK.has(block.tagName) && block.parentElement !== null) block = block.parentElement;
        let list = byKey.get(block);
        if (list === undefined) { list = []; byKey.set(block, list); blocks.push(list); }
        list.push({ node, text: node.nodeValue });
      }
      return { flow, blocks };
    }
    /** A DOM Range for one match: its offsets walk the block's text nodes. */
    function matchRange(blocks, m, doc = document) {
      const range = doc.createRange(); let pos = 0; let started = false;
      for (const { node, text } of blocks[m.block]) {
        const end = pos + text.length;
        if (!started && m.start < end) { range.setStart(node, m.start - pos); started = true; }
        if (started && m.end <= end) { range.setEnd(node, m.end - pos); return range; }
        pos = end;
      }
      return null;
    }
    const FIND_CSS = '::highlight(cp-find){background:rgba(255,200,0,.45);color:inherit}::highlight(cp-find-current){background:rgba(255,140,0,.85);color:#000}'
      + '.cp-find{position:fixed;z-index:30;top:56px;right:24px;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:10px;box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);isolation:isolate}'
      + '.cp-find:before{z-index:-1;border-radius:inherit;background:var(--dsw-specific-menu,#fff);backdrop-filter:var(--dsw-menu-backdrop-filter,blur(24px));content:"";pointer-events:none;position:absolute;inset:0}'
      + '.cp-find input{width:200px;height:26px;padding:0 8px;border-radius:6px;border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.3));background:var(--dsw-specific-input-major,transparent);color:inherit;font:inherit;font-size:13px}'
      + '.cp-find input:focus-visible,.cp-find button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:1px}'
      + '.cp-find button{width:26px;height:26px;padding:0;border:0;border-radius:6px;background:none;color:inherit;font:inherit;cursor:pointer}'
      + '.cp-find button:hover{background:var(--dsw-alias-interactive-bg-hover)}.cp-find button:disabled{opacity:.4;cursor:default}'
      + '.cp-find-count{min-width:64px;font-size:12px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary);text-align:right}';
    /** The find shortcut: Cmd+F on macOS (there Ctrl+F moves the cursor one character forward in a text field, so it stays
     * that), Ctrl+F elsewhere; never with Shift or Alt (dsh's Fork is Cmd/Ctrl+Alt+F, Cmd+Shift+F). */
    const isFindKey = (e, mac) => (e.code === 'KeyF' || e.key === 'f' || e.key === 'F') && !e.shiftKey && !e.altKey
      && (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);
    /** Find in chat (`shell.overlay`): Cmd+F on macOS, Ctrl+F elsewhere, opens a box over the open chat; matches are highlighted with
     * the CSS Custom Highlight API (dsh's React DOM is not changed); Enter / Shift+Enter or ↓ / ↑ go to the next / previous
     * match, which scrolls to the middle; Esc closes it and gives the focus back. The search follows the chat while it
     * streams (at most once per frame). shortcut: it reads dsh's chat flow markup (`[data-chat-flow]`); if dsh changes it,
     * the box finds nothing. Only what the page shows is searched: closed step groups and history that is not loaded are not. */
    function ChatFind({ t }) {
      const [open, setOpen] = React.useState(false);
      const [query, setQuery] = React.useState('');
      const [state, setState] = React.useState({ count: 0, current: -1, capped: false, move: 0 });
      const input = React.useRef(null);
      const back = React.useRef(null); // the element that had the focus before the box opened
      const live = React.useRef({ query: '', current: -1, matches: [], blocks: [] });
      const mac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform ?? navigator.userAgent ?? '');
      const highlights = typeof CSS !== 'undefined' ? CSS.highlights : undefined;
      const clear = () => { highlights?.delete('cp-find'); highlights?.delete('cp-find-current'); };
      const close = () => {
        setOpen(false); clear(); live.current = { query: '', current: -1, matches: [], blocks: [] };
        const el = back.current; back.current = null;
        if (el?.isConnected && typeof el.focus === 'function') el.focus();
      };
      // The shortcut, before dsh's own keys (window capture). Not while a dialog is open or when there is no chat on screen.
      React.useEffect(() => {
        const onKey = (event) => {
          if (event.isComposing || event.keyCode === 229 || !isFindKey(event, mac)) return;
          // dsh 0.4's code preview has its own search box on this key.
          if (event.target?.closest?.('.cm-editor') != null) return;
          if (document.querySelector('[data-chat-flow]') === null || document.querySelector('[aria-modal="true"], dialog[open]:not([data-peek])') !== null) return;
          event.preventDefault(); event.stopPropagation();
          if (!open) back.current = document.activeElement;
          setOpen(true);
          requestAnimationFrame(() => { input.current?.focus(); input.current?.select(); });
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
      }, [open]);
      // Search and draw: on a new query, on a move, and when the chat changes (a streamed reply, a new message, a loaded page).
      React.useEffect(() => {
        if (!open) return undefined;
        let frame = 0;
        const run = (scroll) => {
          frame = 0;
          const { blocks } = chatBlocks();
          const matches = findMatches(blocks, query);
          const before = live.current;
          // Keep the current match: the same block and offset while it is there; if it went away, the same position in the list.
          let current = matches.length === 0 ? -1 : Math.min(Math.max(before.current, 0), matches.length - 1);
          if (before.query === query && before.current >= 0 && before.matches[before.current] !== undefined) {
            const old = before.matches[before.current];
            const found = matches.findIndex((m) => blocks[m.block]?.[0]?.node === before.blocks[old.block]?.[0]?.node && m.start === old.start);
            if (found !== -1) current = found;
          } else if (matches.length > 0) current = 0;
          live.current = { query, current, matches, blocks };
          clear();
          if (highlights !== undefined && typeof Highlight !== 'undefined' && matches.length > 0) {
            const ranges = matches.map((m) => matchRange(blocks, m)).filter(Boolean);
            highlights.set('cp-find', new Highlight(...ranges));
            const cur = matchRange(blocks, matches[current]);
            if (cur !== null) {
              highlights.set('cp-find-current', new Highlight(cur));
              if (scroll) cur.startContainer.parentElement?.scrollIntoView?.({ block: 'center' });
            }
          }
          setState((s) => (s.count === matches.length && s.current === current && s.capped === (matches.length >= FIND_MAX) ? s : { ...s, count: matches.length, current, capped: matches.length >= FIND_MAX }));
        };
        run(true);
        // At most one search per FIND_REDRAW_MS while the chat changes (a long chat streams many changes per second).
        const queue = () => { if (frame === 0) frame = setTimeout(() => run(false), FIND_REDRAW_MS); };
        const observer = new MutationObserver(queue);
        // dsh replaces the flow when another chat opens: watch the current one (checked again every second).
        let watched;
        const watch = () => {
          const flow = document.querySelector('[data-chat-flow]');
          if (flow === watched) return;
          const first = watched === undefined;
          observer.disconnect(); watched = flow;
          if (flow !== null) observer.observe(flow, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'style', 'data-cp-rolled-back'] });
          if (!first) queue();
        };
        watch();
        const rewatch = setInterval(watch, 1000);
        return () => { observer.disconnect(); clearInterval(rewatch); clearTimeout(frame); };
      }, [open, query, state.move]);
      React.useEffect(() => () => clear(), []);
      if (!open) return null;
      const step = (by) => {
        const l = live.current;
        if (l.matches.length === 0) return;
        l.current = (l.current + by + l.matches.length) % l.matches.length;
        // A move redraws from the same matches: the effect runs again with a new `move`.
        setState((s) => ({ ...s, current: l.current, move: s.move + 1 }));
      };
      const count = query.trim() === '' ? '' : state.count === 0 ? t('find.none') : t('find.count', { current: String(state.current + 1), total: state.capped ? `${FIND_MAX}+` : String(state.count) });
      return React.createElement('div', { className: 'cp-find', role: 'search', 'data-composer-plus-find': '' },
        React.createElement('style', null, FIND_CSS),
        React.createElement('input', { ref: input, type: 'search', value: query, placeholder: t('find.placeholder'), 'aria-label': t('find.label'), spellCheck: false, autoComplete: 'off',
          onChange: (event) => setQuery(event.target.value),
          onKeyDown: (event) => {
            // IME input (ja, zh, ko): its keys pick a candidate. React's event has no `isComposing`: read the native one.
            if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
            else if (event.key === 'Enter') { event.preventDefault(); step(event.shiftKey ? -1 : 1); }
            else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); step(event.key === 'ArrowUp' ? -1 : 1); }
          } }),
        React.createElement('span', { className: 'cp-find-count', role: 'status', 'aria-live': 'polite' }, count),
        React.createElement('button', { type: 'button', 'aria-label': t('find.previous'), title: t('find.previous'), disabled: state.count === 0, onClick: () => step(-1) }, '↑'),
        React.createElement('button', { type: 'button', 'aria-label': t('find.next'), title: t('find.next'), disabled: state.count === 0, onClick: () => step(1) }, '↓'),
        React.createElement('button', { type: 'button', 'aria-label': t('find.close'), title: t('find.close'), onClick: close }, '✕'));
    }

    /** Diff notes: a note on a line (or a Shift range) of a Changes diff; the notes of a chat wait in a tray and go into
     * that chat's composer as Markdown (`path:12-14`, a diff block, the note). Kept per chat in this browser's storage. */
    const NOTES_KEY = 'dsh-composer-plus.diffNotes';
    const NOTES_MAX = 50; const NOTE_MAX = 2000; const NOTE_LINES = 40;
    /** Each patch row with its old and new line number (undefined for a side that the row is not on, and for `@@` rows). */
    function numberedRows(rows) {
      let oldNo = 0; let newNo = 0;
      return rows.map((line) => {
        const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
        if (h !== null) { oldNo = Number(h[1]); newNo = Number(h[2]); return { line, hunk: true }; }
        if (line.startsWith('\\')) return { line }; // "\ No newline at end of file"
        if (line.startsWith('+')) return { line, new: newNo++ };
        if (line.startsWith('-')) return { line, old: oldNo++ };
        return { line, old: oldNo++, new: newNo++ };
      });
    }
    /** A note's place from rows [a..b] of one hunk: the new side when a row is on it, else the old side (removed lines). */
    function noteRange(numbered, a, b) {
      const picked = numbered.slice(Math.min(a, b), Math.max(a, b) + 1).filter((r) => !r.hunk);
      if (picked.length === 0) return undefined;
      const side = picked.some((r) => r.new !== undefined) ? 'new' : 'old';
      const nums = picked.map((r) => r[side]).filter((n) => n !== undefined);
      const lines = picked.length > NOTE_LINES ? [...picked.slice(0, NOTE_LINES).map((r) => r.line), '…'] : picked.map((r) => r.line);
      return { side, start: Math.min(...nums), end: Math.max(...nums), lines };
    }
    /** The Markdown of the notes, in tray order. */
    function notesText(notes) {
      return notes.map((n) => {
        const at = `${n.path}:${n.start}${n.end > n.start ? `-${n.end}` : ''}${n.side === 'old' ? ' (removed)' : ''}`;
        const fence = n.lines.some((l) => l.includes('```')) ? '````' : '```';
        return `\`${at}\`\n${fence}diff\n${n.lines.join('\n')}\n${fence}\n${n.note.trim()}`;
      }).join('\n\n');
    }
    /** The tray of every chat: `{sessionId: [note]}` in localStorage. Each change reads the newest saved tray first, so two
     * tabs or pages never drop each other's notes. */
    function createDiffNotes(storage = () => globalThis.localStorage) {
      const listeners = new Set();
      const read = () => { try { const v = JSON.parse(storage()?.getItem(NOTES_KEY) ?? '{}'); return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
      let cache = read();
      const write = (fn) => {
        const all = read(); fn(all);
        for (const id of Object.keys(all)) if (!Array.isArray(all[id]) || all[id].length === 0) delete all[id];
        try { storage()?.setItem(NOTES_KEY, JSON.stringify(all)); } catch { /* this page only */ }
        cache = all;
        for (const f of [...listeners]) f();
      };
      const EMPTY = Object.freeze([]);
      return {
        subscribe: (f) => { listeners.add(f); return () => { listeners.delete(f); }; },
        of: (sessionId) => cache[sessionId] ?? EMPTY,
        /** Add a note; false when it is empty or the tray is full. */
        add(sessionId, note) {
          const text = String(note.note ?? '').trim().slice(0, NOTE_MAX);
          if (text === '' || (read()[sessionId]?.length ?? 0) >= NOTES_MAX) return false;
          write((all) => { all[sessionId] = [...(all[sessionId] ?? []), { ...note, note: text, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }]; });
          return true;
        },
        remove(sessionId, id) { write((all) => { all[sessionId] = (all[sessionId] ?? []).filter((n) => n.id !== id); }); },
        clear(sessionId, ids) { write((all) => { all[sessionId] = ids === undefined ? [] : (all[sessionId] ?? []).filter((n) => !ids.includes(n.id)); }); },
        refresh() { cache = read(); for (const f of [...listeners]) f(); },
      };
    }
    /** The tray bar of the Changes page: the count, Send to composer and Clear. Send puts exactly the notes it read at the
     * click into the chat's composer at its caret (one undo step) and then removes only those notes. */
    function NotesBar({ sessionId, notes, inputActions, useInput, notify, t }) {
      const list = React.useSyncExternalStore(notes.subscribe, () => notes.of(sessionId));
      const draft = useInput?.((s) => (s === undefined ? '' : s.draft)) ?? '';
      if (list.length === 0) return null;
      const send = () => {
        const sent = notes.of(sessionId);
        if (sent.length === 0 || inputActions === undefined) return;
        const span = inputActions.captureInsertion();
        const before = draft.slice(0, Math.min(span.start, span.end));
        const lead = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
        if (!inputActions.insertText(`${lead}${notesText(sent)}\n\n`, span)) { notify?.('info', t('notes.changed')); return; }
        notes.clear(sessionId, sent.map((n) => n.id));
      };
      const small = { height: 24, padding: '0 10px', borderRadius: 12, border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.25))', background: 'none', color: 'inherit', font: 'inherit', fontSize: 12, cursor: 'pointer' };
      return React.createElement('div', { 'data-composer-plus-notes-bar': String(list.length), role: 'status',
        style: { flex: 'none', display: 'flex', alignItems: 'center', gap: 8, margin: '0 12px 8px', padding: '4px 6px 4px 10px', borderRadius: 10, fontSize: 12,
          background: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12))' } },
        React.createElement('span', { style: { flex: 1 } }, t('notes.count', { count: String(list.length) })),
        React.createElement('button', { type: 'button', 'data-composer-plus-notes-send': '', style: { ...small, fontWeight: 600 }, disabled: inputActions === undefined, onClick: send }, t('notes.send')),
        React.createElement('button', { type: 'button', 'data-composer-plus-notes-clear': '', style: small, onClick: () => notes.clear(sessionId) }, t('notes.clear')));
    }
    /** A diff with notes: a `+` on each row (hover or focus) opens a note field under it; Shift+click on a second row of the
     * same hunk makes a range. Saved notes show under their last row (✕ removes one). */
    function NotedDiff({ sessionId, path, rows, notes, t }) {
      const numbered = React.useMemo(() => numberedRows(rows), [rows]);
      const list = React.useSyncExternalStore(notes.subscribe, () => notes.of(sessionId));
      const [draft, setDraft] = React.useState(null); // { a, b, text }
      const hunkOf = (i) => { for (let k = i; k >= 0; k--) if (numbered[k].hunk) return k; return -1; };
      // The place is taken at the click: the page reloads a diff while the agent works, and a saved note must keep the
      // lines that you picked. ponytail: the highlight follows row numbers, so after such a reload it can sit one block
      // off until the next click; the saved note is right.
      const pick = (i, shift) => setDraft((d) => {
        const next = shift && d !== null && hunkOf(d.a) === hunkOf(i) ? { ...d, b: i } : { a: i, b: i, text: d?.text ?? '' };
        return { ...next, range: noteRange(numbered, next.a, next.b) };
      });
      const save = () => {
        if (draft === null || draft.range === undefined || draft.text.trim() === '') return;
        if (notes.add(sessionId, { path, ...draft.range, note: draft.text })) setDraft(null);
      };
      const mine = list.filter((n) => n.path === path);
      const lo = draft === null ? -1 : Math.min(draft.a, draft.b); const hi = draft === null ? -1 : Math.max(draft.a, draft.b);
      const out = [];
      numbered.forEach((r, i) => {
        const sel = i >= lo && i <= hi;
        out.push(React.createElement('div', { key: i, className: 'cp-note-row', 'data-composer-plus-diff-row': String(i),
          style: { display: 'flex', ...(LINE_COLORS[r.line[0]] ?? {}), ...(sel ? { boxShadow: 'inset 3px 0 0 var(--dsw-alias-state-business-primary, #3b82f6)' } : {}) } },
          r.hunk ? React.createElement('span', { style: { width: 20, flex: 'none' } })
            : React.createElement('button', { type: 'button', className: 'cp-note-add', 'data-composer-plus-note-add': String(i), 'aria-label': t('notes.add'), title: t('notes.addHint'),
              onClick: (event) => pick(i, event.shiftKey) }, '+'),
          React.createElement('span', { style: { padding: '0 12px 0 0', whiteSpace: 'pre' } }, r.line === '' ? ' ' : r.line)));
        for (const n of mine) {
          const last = n.side === 'new' ? numbered.findLastIndex((x) => x.new !== undefined && x.new <= n.end && x.new >= n.start) : numbered.findLastIndex((x) => x.old !== undefined && x.old <= n.end && x.old >= n.start && x.new === undefined);
          if (last === i) out.push(React.createElement('div', { key: `n${n.id}`, 'data-composer-plus-note': n.id, className: 'cp-note-saved' },
            React.createElement('span', { style: { flex: 1, whiteSpace: 'pre-wrap' } }, n.note),
            React.createElement('button', { type: 'button', 'aria-label': t('notes.remove'), title: t('notes.remove'), onClick: () => notes.remove(sessionId, n.id) }, '✕')));
        }
        // After a reload with fewer rows, the open field moves to the end: the typed note is never lost.
        if (draft !== null && i === Math.min(hi, numbered.length - 1)) out.push(React.createElement('div', { key: 'draft', className: 'cp-note-form', 'data-composer-plus-note-form': '' },
          React.createElement('textarea', { autoFocus: true, rows: 2, value: draft.text, maxLength: NOTE_MAX, 'aria-label': t('notes.field'), placeholder: t('notes.placeholder'),
            onChange: (event) => setDraft({ ...draft, text: event.target.value }),
            onKeyDown: (event) => {
              if (event.nativeEvent?.isComposing || event.keyCode === 229) return;
              if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setDraft(null); }
              else if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); save(); }
            } }),
          React.createElement('div', { style: { display: 'flex', gap: 6, justifyContent: 'flex-end' } },
            React.createElement('button', { type: 'button', onClick: () => setDraft(null) }, t('notes.cancel')),
            React.createElement('button', { type: 'button', 'data-composer-plus-note-save': '', disabled: draft.text.trim() === '', onClick: save, style: { fontWeight: 600 } }, t('notes.save')))));
      });
      return React.createElement(React.Fragment, null, React.createElement('style', null, NOTES_CSS), out);
    }
    const NOTES_CSS = '.cp-note-add{flex:none;width:20px;padding:0;border:none;background:none;color:var(--dsw-alias-state-business-primary,#3b82f6);font:inherit;font-weight:700;cursor:pointer;opacity:0}'
      + '.cp-note-row:hover .cp-note-add,.cp-note-add:focus-visible{opacity:1}'
      + '.cp-note-saved,.cp-note-form{display:flex;flex-direction:column;gap:6px;margin:4px 12px 6px 20px;padding:6px 8px;border-radius:8px;font-family:inherit;white-space:normal;border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:var(--dsw-alias-bg-l1,#fff)}'
      + '.cp-note-saved{flex-direction:row;align-items:flex-start}.cp-note-saved button,.cp-note-form button{border:none;background:none;color:inherit;font:inherit;cursor:pointer;padding:2px 6px;border-radius:6px}'
      + '.cp-note-form textarea{width:100%;box-sizing:border-box;font:inherit;font-size:12px;resize:vertical;padding:4px 6px;border-radius:6px;border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));background:transparent;color:inherit}';

    function ChangesDiff({ sessionId, mode, commit, pending, ws, file, notes, t }) {
      const [state, setState] = React.useState({ status: 'loading' });
      React.useEffect(() => {
        const ac = new AbortController();
        setState({ status: 'loading' });
        fetch(diffUrl(sessionId, mode, file.path, commit, ws, pending), { signal: ac.signal })
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
          .then((v) => setState({ status: 'ready', value: v }), () => { if (!ac.signal.aborted) setState({ status: 'error' }); });
        return () => ac.abort();
      }, [sessionId, mode, commit, pending?.ref, pending?.target, ws, file.path, file.added, file.deleted]);
      if (state.status === 'loading') return React.createElement('div', { style: { padding: '6px 12px', opacity: 0.7 } }, t('changes.loading'));
      if (state.status === 'error') return React.createElement('div', { style: { padding: '6px 12px' } }, t('changes.diffFailed'));
      if (file.binary) return React.createElement('div', { style: { padding: '6px 12px', opacity: 0.7 } }, t('changes.binary'));
      const rows = patchRows(state.value.patch);
      return React.createElement('pre', {
        style: { margin: 0, padding: '4px 0', overflowX: 'auto', fontFamily: 'var(--ds-font-family-code)', fontSize: 12, lineHeight: '18px' },
      }, notes === undefined ? rows.map((line, i) => React.createElement('div', { key: i, style: { padding: '0 12px', whiteSpace: 'pre', ...(LINE_COLORS[line[0]] ?? {}) } }, line === '' ? ' ' : line))
        : React.createElement(NotedDiff, { sessionId, path: file.path, rows, notes, t }),
      state.value.truncated ? React.createElement('div', { style: { padding: '4px 12px', opacity: 0.7 } }, t('changes.truncated')) : null);
    }
    const counts = (added, deleted) => [
      React.createElement('span', { key: '+', style: { color: 'var(--dsw-alias-state-success-primary, #2ea043)' } }, `+${added}`), ' ',
      React.createElement('span', { key: '-', style: { color: 'var(--dsw-alias-state-error-primary, #f85149)' } }, `-${deleted}`)];
    const fileChatsUrl = (sessionId, path) => `/api/composer-plus.file-chats?${new URLSearchParams({ sessionId, path })}`;
    /** The "…" menu of one file row: "Chats that changed this file". dsh's Menu primitive; without it a plain button. */
    function FileMenu({ path, onFileChats, t }) {
      const [open, setOpen] = React.useState(false);
      const label = t('changes.fileMenu', { file: path });
      const trigger = React.createElement('button', { type: 'button', 'data-composer-plus-file-menu': path, 'aria-label': label, title: label, 'aria-haspopup': 'menu', 'aria-expanded': open,
        onClick: (event) => { event.stopPropagation(); if (primitives.Menu === undefined) onFileChats(path); else setOpen((x) => !x); },
        style: { flex: 'none', width: 24, height: 24, padding: 0, border: 'none', borderRadius: 6, background: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', opacity: 0.7 } }, '…');
      if (primitives.Menu === undefined) return trigger;
      return React.createElement(primitives.Menu, { open, anchor: trigger, compact: true, onClose: () => setOpen(false),
        items: [{ id: 'chats', label: t('changes.fileChats') }],
        onSelect: (id) => { setOpen(false); if (id === 'chats') onFileChats(path); } });
    }
    /** "Chats that changed this file": the chats of this repository whose write/edit tools changed the file, newest first;
     * a row opens that chat at the request (dsh loads older history first). The Host reads them from the chat logs. */
    function FileChats({ sessionId, path, openMessage, titleOf, t }) {
      const [state, setState] = React.useState({ status: 'loading' });
      React.useEffect(() => {
        const ac = new AbortController();
        setState({ status: 'loading' });
        fetch(fileChatsUrl(sessionId, path), { signal: ac.signal })
          .then((r) => (r.ok ? r.json() : r.json().catch(() => ({})).then((b) => Promise.reject(new Error(r.status === 404 && b?.error === undefined ? 'restart' : b?.error ?? String(r.status))))))
          .then((v) => setState({ status: 'ready', value: v }), (error) => { if (!ac.signal.aborted) setState({ status: 'error', error: String(error?.message ?? error) }); });
        return () => ac.abort();
      }, [sessionId, path]);
      const note = (text) => React.createElement('div', { style: { padding: 16, opacity: 0.8 } }, text);
      if (state.status === 'loading') return note(t('changes.fileChats.loading'));
      if (state.status === 'error') return note(state.error === 'restart' ? t('changes.fileChats.restart') : t('changes.failed'));
      const v = state.value;
      if (!v.repo) return note(t('changes.noRepo'));
      const notes = [...(v.partial ? [t('changes.fileChats.partial')] : []), ...(v.unreadable > 0 ? [t('changes.fileChats.unreadable', { count: String(v.unreadable) })] : [])];
      return React.createElement('div', { 'data-composer-plus-file-chats': path },
        React.createElement('div', { style: { padding: '0 12px 8px', fontSize: 12, opacity: 0.75 } }, [t('changes.fileChats.intro'), ...notes].join(' ')),
        v.chats.length === 0 ? note(t('changes.fileChats.empty')) : React.createElement('div', { role: 'list' }, v.chats.map((row) => {
          const when = row.time ? new Date(row.time).toLocaleString() : '';
          const title = titleOf?.(row.sessionId) || row.title || row.sessionId;
          // A list item that holds a button: the row stays a button for a screen reader.
          return React.createElement('div', { key: `${row.sessionId}:${row.seq}`, role: 'listitem' }, React.createElement('button', { type: 'button', 'data-composer-plus-file-chat': `${row.sessionId}#${row.seq}`,
            title: t('changes.fileChats.open'), onClick: () => openMessage({ sessionId: row.sessionId, seq: row.seq }),
            style: { display: 'block', width: '100%', padding: '6px 12px', border: 'none', borderTop: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.15))', background: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left' } },
            React.createElement('div', { style: { display: 'flex', gap: 8, alignItems: 'baseline' } },
              React.createElement('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 } }, title),
              row.sessionId === sessionId ? React.createElement('span', { style: { fontSize: 11, opacity: 0.7 } }, t('changes.fileChats.this')) : null,
              React.createElement('span', { style: { flex: 'none', fontSize: 11, opacity: 0.6 } }, when)),
            React.createElement('div', { style: { fontSize: 12, opacity: 0.75, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
              row.withdrawn ? t('changes.fileChats.withdrawn') : (row.request ?? ''), row.count > 1 ? ` · ×${row.count}` : '')));
        })));
    }
    /** Changed files with their +/- counts; a click opens the file's diff under its row. `onFileChats(path)` (when given)
     * adds the row's "…" menu. */
    function FileList({ sessionId, mode, commit, pending, ws, value, onFileChats, notes, t }) {
      const [open, setOpen] = React.useState(() => new Set());
      return React.createElement('div', null,
        React.createElement('div', { style: { padding: '0 12px 8px', opacity: 0.8, fontSize: 13 } },
          t('changes.summary', { count: String(value.total) }), ' ', ...counts(value.added, value.deleted)),
        value.files.map((file) => {
          const expanded = open.has(file.path);
          const toggle = () => setOpen((prev) => { const next = new Set(prev); if (next.has(file.path)) next.delete(file.path); else next.add(file.path); return next; });
          return React.createElement('div', { key: file.path, style: { borderTop: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.15))' } },
            React.createElement('div', { style: { display: 'flex', alignItems: 'center', paddingRight: onFileChats === undefined ? 0 : 8 } },
            React.createElement('button', { type: 'button', onClick: toggle, 'aria-expanded': expanded,
              style: { display: 'flex', flex: 1, minWidth: 0, alignItems: 'center', gap: 8, padding: '6px 12px', border: 'none', background: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left' } },
              React.createElement('span', { 'aria-hidden': true, style: { width: 10, opacity: 0.6 } }, expanded ? '▾' : '▸'),
              React.createElement('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--ds-font-family-code)', fontSize: 12 }, title: file.from ? `${file.from} → ${file.path}` : file.path },
                file.from ? `${file.from} → ${file.path}` : file.path),
              file.untracked ? React.createElement('span', { style: { fontSize: 11, opacity: 0.7 } }, t('changes.untracked')) : null,
              file.binary ? React.createElement('span', { style: { fontSize: 11, opacity: 0.7 } }, t('changes.binary'))
                : React.createElement('span', { style: { fontSize: 12, whiteSpace: 'nowrap' } }, ...counts(file.added, file.deleted))),
            onFileChats === undefined ? null : React.createElement(FileMenu, { path: file.path, onFileChats, t })),
            expanded ? React.createElement(ChangesDiff, { sessionId, mode, commit, pending, ws, file, notes, t }) : null);
        }),
        value.total > value.files.length ? React.createElement('div', { style: { padding: 12, opacity: 0.7 } }, t('changes.more', { count: String(value.total - value.files.length) })) : null);
    }
    const refTag = (ref, key) => React.createElement('span', { key, style: { flex: 'none', fontSize: 11, lineHeight: '16px', padding: '0 5px', borderRadius: 4, whiteSpace: 'nowrap', fontWeight: ref.current ? 600 : 400, ...REF_STYLE[ref.kind] } }, ref.name);
    const shortDate = (time) => (time ? new Date(time * 1000).toLocaleDateString() : '');
    const longDate = (time) => (time ? new Date(time * 1000).toLocaleString() : '');
    /** One clickable row of the branch list or of a branch's commits; `marked` = the row that the user came back from. */
    const listRow = (marked) => ({ display: 'flex', width: '100%', alignItems: 'center', gap: 8, padding: '6px 12px', border: 'none', color: 'inherit', font: 'inherit',
      cursor: 'pointer', textAlign: 'left', borderTop: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.15))', background: marked ? 'var(--cp-marked-row, rgba(59,130,246,.16))' : 'none' });
    const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
    const currentBadge = (t) => React.createElement('span', { style: { flex: 'none', fontSize: 11, lineHeight: '16px', padding: '0 5px', borderRadius: 4, ...REF_STYLE.local } }, t('changes.tree.current'));
    /** Tree mode, first step: the branch map (as the owner's sketch): three counts that filter it, a box for each branch
     * (blue: the main branch, green: the main branch has its work, orange: not yet) in rows by its distance from the main
     * branch, an arrow to the branch that took it (✅ Merged) or that it started from (⏳ Waiting, dashed), and a legend.
     * A box opens the branch's commits; Merged opens the merge commit's files; Waiting the files that it brings in. */
    const MAP_COLORS = {
      main: 'var(--cp-map-main, var(--dsw-alias-state-business-primary, #3b82f6))',
      reached: 'var(--dsw-alias-state-success-primary, #2ea043)',
      open: 'var(--dsw-alias-state-warning-primary, #e8912d)',
    };
    const MAP_CSS = `[data-composer-plus-map] button{font:inherit;color:inherit;cursor:pointer}
[data-composer-plus-map] button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary, #3b82f6);outline-offset:2px}
.cp-map-card{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 6px;border:1px solid transparent;border-radius:12px;background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.08))}
.cp-map-card:not([data-composer-plus-map-card=all])[aria-pressed=true]{border-color:currentColor}
.cp-map-card:disabled{cursor:default;opacity:.6}
.cp-map-card:not(:disabled):hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.cp-map-box{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;min-height:56px;padding:8px 10px;border-radius:12px;border:1.5px solid;text-align:center;background:var(--dsw-alias-bg-layer-1,transparent)}
.cp-map-box:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.cp-map-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.35));background:var(--dsw-alias-bg-layer-1,transparent);font-size:12px;white-space:nowrap}
.cp-map-pill:not(:disabled):hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.cp-map-pill:disabled{cursor:default}`;
    /** The map's rows: the main branch, then each branch under its target, in list order (a branch without a known target
     * goes under the main branch). Pure, for the test. */
    function mapRows(branches) {
      const byRef = new Map(branches.map((b) => [b.ref, b]));
      const levels = [];
      for (const b of branches) (levels[b.level ?? 1] ??= []).push(b);
      return levels.filter(Boolean).map((row) => row.slice().sort((x, y) => {
        const tx = byRef.get(x.target); const ty = byRef.get(y.target);
        return (tx ? branches.indexOf(tx) : -1) - (ty ? branches.indexOf(ty) : -1);
      }));
    }
    /** The color of a branch box. */
    const mapColor = (b) => (b.state === 'main' ? MAP_COLORS.main : b.reached ? MAP_COLORS.reached : MAP_COLORS.open);
    function BranchMap({ value, focusKey, filter, onFilter, onOpen, onMerged, onPending, t }) {
      const box = React.useRef(null);
      const [lines, setLines] = React.useState([]);
      const all = value.branches;
      const counts = { all: all.length, merged: all.filter((b) => b.state === 'merged').length, waiting: all.filter((b) => b.state === 'waiting').length };
      // A filter keeps the branches of that state and, dimmed, the branches that their arrows go through to the main branch.
      const byRef = new Map(all.map((b) => [b.ref, b]));
      const picked = new Set(filter === 'all' ? all.map((b) => b.ref) : all.filter((b) => b.state === filter).map((b) => b.ref));
      const shownRefs = new Set();
      for (const ref of picked) for (let b = byRef.get(ref), k = 0; b !== undefined && k <= all.length; b = byRef.get(b.target), k++) shownRefs.add(b.ref);
      const visible = all.filter((b) => shownRefs.has(b.ref));
      const rows = mapRows(visible);
      const name = (ref) => all.find((b) => b.ref === ref)?.name ?? ref;
      // The arrows: measured after each render from the boxes and pills (the layout is plain flex rows).
      const sig = visible.map((b) => `${b.ref}>${b.target}:${b.state}`).join('|');
      React.useEffect(() => {
        const host = box.current;
        if (host === null || typeof host.getBoundingClientRect !== 'function') return undefined;
        const draw = () => {
          const at = host.getBoundingClientRect();
          const rect = (sel) => { const e = host.querySelector(sel); if (!e) return undefined; const r = e.getBoundingClientRect(); return { x: r.left - at.left + r.width / 2, left: r.left - at.left, width: r.width, top: r.top - at.top, bottom: r.bottom - at.top }; };
          const next = [];
          // The arrows into one box end side by side, left to right as their boxes stand (as in the sketch).
          const into = new Map();
          for (const b of visible) if (shownRefs.has(b.target)) into.set(b.target, [...(into.get(b.target) ?? []), b]);
          for (const list of into.values()) list.sort((x, y) => (rect(`[data-composer-plus-branch="${CSS.escape(x.ref)}"]`)?.x ?? 0) - (rect(`[data-composer-plus-branch="${CSS.escape(y.ref)}"]`)?.x ?? 0));
          for (const b of visible) {
            if (!shownRefs.has(b.target)) continue;
            const from = rect(`[data-composer-plus-pill="${CSS.escape(b.ref)}"]`); const to = rect(`[data-composer-plus-branch="${CSS.escape(b.target)}"]`);
            const own = rect(`[data-composer-plus-branch="${CSS.escape(b.ref)}"]`);
            if (!from || !to || !own) continue;
            const up = to.bottom < own.top; // the target sits above (it is nearer the main branch)
            const siblings = into.get(b.target); const k = siblings.indexOf(b);
            const x = to.left + to.width * (0.5 + (k - (siblings.length - 1) / 2) * Math.min(0.25, 0.8 / siblings.length));
            next.push({ ref: b.ref, dashed: b.state !== 'merged', box: own, pill: from, to: { x, y: up ? to.bottom : to.top }, up });
          }
          setLines((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
        };
        draw();
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(draw) : undefined;
        observer?.observe(host);
        return () => observer?.disconnect();
      }, [sig, filter]);
      const card = (id, count, label, color) => React.createElement('button', { key: id, type: 'button', className: 'cp-map-card', 'data-composer-plus-map-card': id,
        'aria-pressed': filter === id, disabled: id !== 'all' && count === 0 && filter !== id, title: filter === id ? t('changes.map.filterAll') : t('changes.map.filter'),
        style: { color: color ?? 'inherit', ...(color ? { background: `color-mix(in srgb, ${color} 10%, var(--dsw-alias-bg-layer-1, transparent))` } : {}) },
        onClick: () => onFilter(filter === id || id === 'all' ? 'all' : id) },
      React.createElement('span', { style: { fontSize: 22, fontWeight: 600, lineHeight: '28px' } }, String(count)),
      React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, inherit)', textAlign: 'center' } }, label));
      const branchBox = (b) => React.createElement('button', { key: 'box', type: 'button', className: 'cp-map-box', 'data-composer-plus-branch': b.ref, 'data-composer-plus-row': b.ref,
        'data-composer-plus-state': b.state, 'aria-current': b.ref === focusKey ? 'true' : undefined, title: `${b.name}\n${b.subject}\n${b.author} · ${longDate(b.time)}\n${b.sha}`,
        'aria-label': `${b.name}${b.current ? ` (${t('changes.tree.current')})` : ''}, ${t(b.state === 'main' ? 'changes.map.legendMain' : b.reached ? 'changes.map.legendReached' : 'changes.map.legendOpen')}, ${b.subject}`,
        style: { borderColor: mapColor(b), background: `color-mix(in srgb, ${mapColor(b)} 7%, var(--dsw-alias-bg-layer-1, transparent))`, ...(picked.has(b.ref) ? {} : { opacity: 0.45 }), ...(b.ref === focusKey ? { boxShadow: `0 0 0 3px color-mix(in srgb, ${mapColor(b)} 35%, transparent)` } : {}), ...(b.state === 'main' ? { borderWidth: 2 } : {}) },
        onClick: () => onOpen(b) },
      React.createElement('span', { style: { display: 'flex', alignItems: 'center', gap: 6, maxWidth: '100%' } },
        React.createElement('span', { style: { ...ellipsis, fontWeight: 600 } }, b.name), b.current ? currentBadge(t) : null),
      React.createElement('span', { style: { ...ellipsis, maxWidth: '100%', fontSize: 12, opacity: 0.75 } }, b.subject));
      const pill = (b) => {
        if (b.state === 'main' || b.target === undefined) return null;
        const merged = b.state === 'merged';
        const label = merged ? t('changes.map.merged') : t('changes.map.waiting');
        const hint = merged ? (b.merge ? t('changes.map.mergedHint') : undefined) : b.target ? t('changes.map.waitingHint', { branch: b.name, target: name(b.target) }) : undefined;
        return React.createElement('button', { key: 'pill', type: 'button', className: 'cp-map-pill', 'data-composer-plus-pill': b.ref, 'data-composer-plus-pill-state': b.state,
          disabled: hint === undefined, title: hint, 'aria-label': `${label} → ${name(b.target)}${hint === undefined ? '' : ` · ${hint}`}`,
          onClick: () => (merged ? onMerged(b) : onPending(b)) }, merged ? '✅' : '⏳', ' ', label);
      };
      const legend = (color, text) => React.createElement('span', { key: text, style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
        React.createElement('span', { 'aria-hidden': true, style: { width: 10, height: 10, borderRadius: 3, border: `2px solid ${color}` } }), text);
      const arrow = (l) => {
        // From the pill, straight down or up, then across, then to the target box, with an arrow head.
        const midY = l.up ? l.pill.top - 10 : l.pill.bottom + 10;
        const start = l.up ? l.pill.top : l.pill.bottom;
        const end = l.to.y + (l.up ? 6 : -6);
        const d = `M${l.pill.x} ${start} L${l.pill.x} ${midY} L${l.to.x} ${midY} L${l.to.x} ${end}`;
        const head = l.up ? `M${l.to.x - 4} ${end + 5} L${l.to.x} ${end} L${l.to.x + 4} ${end + 5}` : `M${l.to.x - 4} ${end - 5} L${l.to.x} ${end} L${l.to.x + 4} ${end - 5}`;
        const stem = `M${l.box.x} ${l.up ? l.box.top : l.box.bottom} L${l.pill.x} ${l.up ? l.pill.bottom : l.pill.top}`;
        return React.createElement('g', { key: l.ref, 'data-composer-plus-arrow': l.ref, strokeDasharray: l.dashed ? '4 3' : undefined },
          React.createElement('path', { d: stem }), React.createElement('path', { d }), React.createElement('path', { d: head, strokeDasharray: 'none' }));
      };
      return React.createElement('div', { 'data-composer-plus-map': '', role: 'group', 'aria-label': t('changes.map.label'), style: { padding: '4px 12px 16px' } },
        React.createElement('style', null, MAP_CSS),
        React.createElement('div', { style: { display: 'flex', gap: 8, marginBottom: 16 } },
          card('all', counts.all, t('changes.map.total')),
          card('merged', counts.merged, t('changes.map.merged'), MAP_COLORS.reached),
          card('waiting', counts.waiting, t('changes.map.waitingCount'), MAP_COLORS.open)),
        React.createElement('div', { ref: box, style: { position: 'relative', display: 'flex', flexDirection: 'column-reverse', gap: 0 } },
          React.createElement('svg', { 'aria-hidden': true, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' },
            fill: 'none', stroke: 'var(--dsw-alias-label-tertiary, rgba(127,127,127,.7))', strokeWidth: 1.25 }, lines.map(arrow)),
          rows.map((row, k) => React.createElement('div', { key: k, 'data-composer-plus-map-row': k, style: { display: 'flex', flexWrap: 'wrap', gap: '22px 10px', justifyContent: 'center', alignItems: 'flex-end', marginBottom: k === 0 ? 0 : 34 } },
            row.map((b) => React.createElement('div', { key: b.ref, style: { flex: '1 1 0', minWidth: 120, maxWidth: 260, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 } },
              branchBox(b), pill(b)))))),
        value.partial ? React.createElement('div', { style: { marginTop: 12, fontSize: 12, opacity: 0.7 } }, t('changes.map.partial')) : null,
        React.createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 18, fontSize: 12, color: 'var(--dsw-alias-label-secondary, inherit)' } },
          legend(MAP_COLORS.reached, t('changes.map.legendReached')), legend(MAP_COLORS.open, t('changes.map.legendOpen')), legend(MAP_COLORS.main, t('changes.map.legendMain'))));
    }
    /** Tree mode, second step: one branch's commits, newest first (its first-parent line), with the tags and the other
     * branches on each. A click opens the commit's files. */
    function BranchCommits({ branch, value, focusKey, onOpen }) {
      return React.createElement('div', { 'data-composer-plus-commits': branch.ref }, value.commits.map((c) => {
        const refs = c.refs.filter((r) => !(r.name === branch.name && r.kind === branch.kind))
          .sort((x, y) => (x.current ? -1 : REF_ORDER[x.kind]) - (y.current ? -1 : REF_ORDER[y.kind]));
        return React.createElement('button', {
          key: c.sha, type: 'button', 'data-composer-plus-commit': c.sha, 'data-composer-plus-row': c.sha, 'aria-current': c.sha === focusKey ? 'true' : undefined,
          title: `${c.subject}\n${c.author} · ${longDate(c.time)}\n${c.sha}`, onClick: () => onOpen(c), style: listRow(c.sha === focusKey) },
        React.createElement('span', { style: { ...ellipsis, flex: 1, minWidth: 0, fontWeight: c.sha === value.head ? 600 : 400 } }, c.subject),
        ...refs.slice(0, 2).map((ref, k) => refTag(ref, `r${k}`)),
        refs.length > 2 ? React.createElement('span', { key: 'more', style: { fontSize: 11, opacity: 0.6 }, title: refs.slice(2).map((r) => r.name).join(', ') }, `+${refs.length - 2}`) : null,
        React.createElement('span', { style: { flex: 'none', fontSize: 11, opacity: 0.6 } }, shortDate(c.time)),
        React.createElement('span', { style: { flex: 'none', opacity: 0.5, fontFamily: 'var(--ds-font-family-code)', fontSize: 11 } }, c.sha.slice(0, 7)));
      }));
    }
    /** Below the commits of a branch that the main branch does not have: how many of them have a match there. It has its own
     * request, so the commits show first, and it is outside their scroll box, so no row moves when it comes. Without a count
     * (an error, too many commits, an older Host) it shows nothing. A new `ask` asks again; the last answer stays until then.
     * Information only: it must never say that the branch can go. */
    function BranchMatch({ sessionId, branch, ask, t }) {
      const [match, setMatch] = React.useState(null);
      React.useEffect(() => {
        const ac = new AbortController();
        fetch(graphUrl(sessionId, branch, true), { signal: ac.signal }).then((r) => (r.ok ? r.json() : undefined))
          .catch(() => undefined).then((v) => { if (!ac.signal.aborted) setMatch(v?.match ?? null); });
        return () => ac.abort();
      }, [sessionId, branch, ask]);
      if (match === null) return null;
      const { main, total, equal, changed } = match;
      return React.createElement('div', { 'data-composer-plus-match': branch, role: 'note', style: { flex: 'none', maxHeight: '40%', overflowY: 'auto', padding: '8px 12px',
        borderTop: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.25))', fontSize: 12, overflowWrap: 'anywhere' } },
        React.createElement('div', { style: { fontWeight: 600 } }, t('changes.match.count', { count: String(equal + changed), total: String(total), main })),
        React.createElement('div', { style: { marginTop: 2 } }, t('changes.match.kinds', { equal: String(equal), changed: String(changed) })),
        React.createElement('div', { style: { marginTop: 2, color: 'var(--dsw-alias-label-secondary, inherit)' } }, t('changes.match.note', { main })));
    }
    function ChangesTitle({ t }) { return t('changes.title'); }
    /** The page: a mode menu (Tree, working-tree modes, Last Turn), the branch chip (opens Tree) and ⟳. It opens on Tree,
     * the branch map; a branch shows its commits; a commit shows its files and diffs; Merged shows the merge commit's
     * files, Waiting the files that the branch brings into its target; ← goes back one step and marks the box or row. */
    function ChangesTab({ sessionId, t, openLastTurn, openMessage, titleOf, useComposerPlusToggles, diffNotes, inputActions, useInput, notifyChat }) {
      // Diff notes: only while that switch is on (the page is the Changes panel's).
      const notesOn = useComposerPlusToggles?.((state) => isOn(state, 'diffComments')) ?? false;
      const notes = notesOn && diffNotes !== undefined ? diffNotes : undefined;
      const [mode, setMode] = React.useState('tree');
      const [menuOpen, setMenuOpen] = React.useState(false);
      const [state, setState] = React.useState({ status: 'loading' });
      const [tick, setTick] = React.useState(0);
      // ⟳ also asks for the commit matches again, when its commits are here (one request, also when the tip is new). The
      // refresh on a timer does not, but a new tip of the branch or of the main branch does.
      const [asks, setAsks] = React.useState(0);
      const askAgain = React.useRef(false);
      const [ws, setWs] = React.useState(readWs);
      const toggleWs = () => setWs((on) => { saveWs(!on); return !on; });
      // Tree mode: the open branch (its commits), the open commit (its files), and the row to mark and scroll to after ←
      // (`key`: a branch ref or a commit id; `n` repeats it). All keep their chat: dsh can show another chat in the same
      // tab, and a branch of one chat means nothing in another.
      const [openBranch, setOpenBranch] = React.useState(null);
      const [openCommit, setOpenCommit] = React.useState(null);
      // A map label that is open: `kind` 'merge' (the merge commit's files) or 'pending' (what the branch brings in).
      const [openDetail, setOpenDetail] = React.useState(null);
      const [filterOf, setFilterOf] = React.useState(null);
      const [focusOf, setFocusOf] = React.useState(null);
      const branch = openBranch?.sessionId === sessionId ? openBranch.b : null;
      const commit = branch !== null && openCommit?.sessionId === sessionId ? openCommit.c : null;
      const detail = branch === null && openDetail?.sessionId === sessionId ? openDetail : null;
      const filter = filterOf?.sessionId === sessionId ? filterOf.f : 'all';
      const focus = focusOf?.sessionId === sessionId ? focusOf : null;
      const setBranch = (b) => { setOpenBranch(b === null ? null : { sessionId, b }); setOpenCommit(null); setOpenDetail(null); };
      // The target's name is kept from the map: the detail page loads files, not branches.
      const setDetail = (kind, b) => setOpenDetail(kind === null ? null : { sessionId, kind, b: { ...b, targetName: view?.branches?.find((x) => x.ref === b.target)?.name } });
      const setCommit = (c) => setOpenCommit(c === null ? null : { sessionId, c });
      const setFocus = (key) => setFocusOf((f) => ({ sessionId, key, n: (f?.n ?? 0) + 1 }));
      // A file's "Chats that changed this file" list (over the current view; ← goes back). It keeps its chat too.
      const [fileChatsOf, setFileChatsOf] = React.useState(null);
      const fileChatsPath = fileChatsOf?.sessionId === sessionId ? fileChatsOf.path : null;
      const onFileChats = openMessage === undefined ? undefined : (path) => setFileChatsOf({ sessionId, path });
      const scroller = React.useRef(null);
      const lastView = React.useRef({});
      const loading = React.useRef(null);
      const level = mode !== 'tree' ? 'mode' : detail !== null ? detail.kind : branch === null ? 'list' : commit === null ? 'branch' : 'commit';
      const pending = detail?.kind === 'pending' ? { ref: detail.b.ref, target: detail.b.target } : undefined;
      // The whitespace switch is part of the key: a list loaded with the other setting is never shown as this one.
      const key = { mode: `${mode}${ws ? ':ws' : ''}`, list: 'tree', branch: `branch:${branch?.ref}`, commit: `commit:${commit?.sha}${ws ? ':ws' : ''}`,
        merge: `merge:${detail?.b.merge}${ws ? ':ws' : ''}`, pending: `pending:${pending?.ref}>${pending?.target}${ws ? ':ws' : ''}` }[level];
      React.useEffect(() => {
        const ac = new AbortController();
        const mine = {}; loading.current = mine;
        // A refresh keeps the last answer (also an error, such as a deleted branch) on screen until the new one comes.
        setState((prev) => (prev.status !== 'loading' && prev.key === key && prev.sessionId === sessionId ? prev : { status: 'loading' }));
        const url = { mode: () => changesUrl(sessionId, mode, undefined, ws), list: () => graphUrl(sessionId), branch: () => graphUrl(sessionId, branch.ref),
          commit: () => changesUrl(sessionId, 'commit', commit.sha, ws), merge: () => changesUrl(sessionId, 'commit', detail.b.merge, ws),
          pending: () => changesUrl(sessionId, 'pending', undefined, ws, pending) }[level]();
        fetch(url, { signal: ac.signal })
          .then((r) => (r.ok ? r.json() : Promise.reject(Object.assign(new Error(String(r.status)), { code: r.status }))))
          .then((v) => {
            if (level === 'list' || level === 'branch') lastView.current[level] = { sessionId, key, v };
            if (askAgain.current && !ac.signal.aborted) { askAgain.current = false; setAsks((n) => n + 1); }
            setState({ status: 'ready', key, sessionId, value: v });
          },
            (error) => { if (!ac.signal.aborted) setState({ status: 'error', key, sessionId, code: error?.code }); })
          .finally(() => { if (loading.current === mine) loading.current = null; });
        return () => { ac.abort(); if (loading.current === mine) loading.current = null; };
      }, [sessionId, key, tick]);
      // Refresh while visible (the agent edits files and commits in the background); never over a running load, so a slow
      // `git log` is not stopped and started again. Branches refresh less often; a commit never changes.
      React.useEffect(() => {
        if (level === 'commit' || level === 'merge') return undefined;
        // This chat reads the chat's log and makes a private view tree: every 15 s, like the branches.
        const timer = setInterval(() => { if (document.visibilityState === 'visible' && loading.current === null) setTick((n) => n + 1); }, mode === 'tree' || mode === 'chat' ? 15000 : 4000);
        return () => clearInterval(timer);
      }, [mode, level]);
      const ready = state.status === 'ready' && state.key === key && state.sessionId === sessionId ? state.value : undefined;
      const failed = state.status === 'error' && state.key === key && state.sessionId === sessionId ? state : undefined;
      // Back one step, the last list (or the last branch) of this chat shows at once while the new one loads.
      const cached = lastView.current[level];
      const view = level === 'list' || level === 'branch' ? (ready ?? (cached?.sessionId === sessionId && cached.key === key ? cached.v : undefined)) : undefined;
      const focusKey = focus?.key ?? undefined;
      // Tree mode: a new step starts at the top; back, the row that was open is in the middle of the page (only this
      // page's own scroll box moves). Never on a refresh, so new commits do not move what the user reads.
      React.useEffect(() => {
        const box = scroller.current;
        if (mode !== 'tree' || box === null) return;
        const row = focusKey === undefined ? undefined : [...box.querySelectorAll('[data-composer-plus-row]')].find((e) => e.getAttribute('data-composer-plus-row') === focusKey);
        // The row's top in the scroll box (a map box sits in the map's own positioned block).
        let top = 0; for (let e = row; e && e !== box; e = e.offsetParent) top += e.offsetTop;
        box.scrollTop = row ? Math.max(0, top - box.clientHeight / 2 + row.offsetHeight / 2) : 0;
      }, [focus, key, view !== undefined]);
      const openTree = () => { setFileChatsOf(null); setMode('tree'); setBranch(null); setFocusOf({ sessionId, key: null, n: (focus?.n ?? 0) + 1 }); };
      const v = ready ?? view;
      const items = [
        { id: 'tree', label: t('changes.mode.tree') },
        { type: 'separator', id: 'sep0' },
        { id: 'last-turn', label: t('changes.mode.lastTurn'), disabled: v?.lastTurn === undefined },
        { id: 'chat', label: t('changes.mode.chat') },
        { type: 'separator', id: 'sep1' },
        ...CHANGE_MODES.slice(0, 3).map((id) => ({ id, label: t(`changes.mode.${id}`) })),
        { type: 'separator', id: 'sep2' },
        { id: 'branch', label: t('changes.mode.branch') },
      ];
      const pill = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px', borderRadius: 14,
        border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.25))', background: 'none', color: 'inherit', font: 'inherit', fontSize: 13, cursor: 'pointer' };
      const trigger = React.createElement('button', { type: 'button', style: pill, 'aria-haspopup': 'menu', 'aria-expanded': menuOpen, onClick: () => setMenuOpen((x) => !x) },
        t(`changes.mode.${mode}`), React.createElement('span', { 'aria-hidden': true, style: { opacity: 0.6 } }, '▾'));
      const header = React.createElement('div', { style: { flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', flexWrap: 'wrap' } },
        primitives.Menu === undefined ? trigger : React.createElement(primitives.Menu, {
          open: menuOpen, anchor: trigger, items, selectedId: mode, selection: 'check', compact: true,
          onClose: () => setMenuOpen(false),
          onSelect: (id) => {
            setMenuOpen(false); setFileChatsOf(null);
            if (id === 'last-turn') { if (v?.lastTurn) openLastTurn(sessionId, v.lastTurn); } else if (id === 'tree') openTree(); else { setMode(id); setBranch(null); }
          },
        }),
        v?.repo ? React.createElement('button', { type: 'button', 'data-composer-plus-branch-chip': '', style: pill, title: `${t('changes.tree.open')}\n${v.root}`, 'aria-label': `${v.branch ?? 'HEAD'} · ${t('changes.tree.open')}`, onClick: () => openTree() },
          v.branch ?? 'HEAD', v.upstream ? React.createElement(React.Fragment, null, React.createElement('span', { style: { opacity: 0.5 } }, '→'), v.upstream) : null) : null,
        React.createElement('span', { style: { flex: 1 } }),
        level === 'list' || level === 'branch' ? null : React.createElement('button', { type: 'button', 'data-composer-plus-ws': '', 'aria-pressed': ws, title: t('changes.ws.hint'), 'aria-label': t('changes.ws'),
          style: { ...pill, padding: '0 8px', ...(ws ? { background: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.15))', borderColor: 'var(--dsw-alias-state-business-primary, #3b82f6)' } : {}) }, onClick: toggleWs }, '␣'),
        React.createElement('button', { type: 'button', style: { ...pill, padding: '0 8px' }, title: t('changes.refresh'), 'aria-label': t('changes.refresh'), onClick: () => { askAgain.current = true; setTick((n) => n + 1); } }, '⟳'));
      const note = (text) => React.createElement('div', { style: { padding: 16, opacity: 0.8 } }, text);
      let bar = null;
      let body;
      let foot = null;
      if (fileChatsPath !== null) {
        bar = React.createElement('div', { style: { flex: 'none', padding: '0 12px 8px' } },
          React.createElement('button', { type: 'button', 'data-composer-plus-file-chats-back': '', style: { ...pill, height: 24, padding: '0 10px', fontSize: 12 }, onClick: () => setFileChatsOf(null) }, `← ${t('changes.fileChats.back')}`),
          React.createElement('div', { style: { marginTop: 8, fontWeight: 600 } }, t('changes.fileChats')),
          React.createElement('div', { style: { marginTop: 2, fontSize: 12, fontFamily: 'var(--ds-font-family-code)', overflowWrap: 'anywhere', opacity: 0.8 } }, fileChatsPath));
        body = React.createElement(FileChats, { key: `${sessionId}\0${fileChatsPath}`, sessionId, path: fileChatsPath, openMessage, titleOf, t });
      } else if (level === 'merge' || level === 'pending') {
        const b = detail.b; const target = b.targetName ?? b.target;
        const merged = level === 'merge';
        bar = React.createElement('div', { style: { flex: 'none', padding: '0 12px 8px' } },
          React.createElement('button', { type: 'button', 'data-composer-plus-tree-back': '', style: { ...pill, height: 24, padding: '0 10px', fontSize: 12 },
            onClick: () => { setDetail(null); setFocus(b.ref); } }, `← ${t('changes.map.label')}`),
          React.createElement('div', { 'data-composer-plus-detail': level, style: { marginTop: 8, fontWeight: 600, overflowWrap: 'anywhere' } }, `${merged ? '✅' : '⏳'} ${b.name} → ${target}`),
          React.createElement('div', { style: { marginTop: 2, fontSize: 12, opacity: 0.7 } }, merged
            ? [t('changes.map.mergedHint'), ' · ', React.createElement('span', { key: 'sha', style: { fontFamily: 'var(--ds-font-family-code)' } }, b.merge.slice(0, 7))]
            : t('changes.map.waitingHint', { branch: b.name, target })));
        if (failed?.code === 404) body = note(t('changes.tree.gone'));
        else if (failed) body = note(t('changes.failed'));
        else if (ready === undefined) body = note(t('changes.loading'));
        else if (!ready.repo) body = note(t('changes.noRepo'));
        else if (ready.files.length === 0) body = note(merged ? t('changes.tree.noFiles') : t('changes.map.noPending', { target }));
        else body = React.createElement(FileList, { key, sessionId, mode: merged ? 'commit' : 'pending', commit: merged ? b.merge : undefined, pending, ws, value: ready, notes, t });
      } else if (level === 'commit') {
        bar = React.createElement('div', { style: { flex: 'none', padding: '0 12px 8px' } },
          React.createElement('button', { type: 'button', 'data-composer-plus-tree-back': '', style: { ...pill, height: 24, padding: '0 10px', fontSize: 12, maxWidth: '100%' },
            onClick: () => { setCommit(null); setFocus(commit.sha); } }, React.createElement('span', { style: ellipsis }, `← ${branch.name}`)),
          React.createElement('div', { style: { marginTop: 8, fontWeight: 600, overflowWrap: 'anywhere' } }, commit.subject),
          React.createElement('div', { style: { marginTop: 2, fontSize: 12, opacity: 0.7 } },
            React.createElement('span', { style: { fontFamily: 'var(--ds-font-family-code)' } }, commit.sha.slice(0, 7)), ` · ${commit.author}`,
            commit.time ? ` · ${longDate(commit.time)}` : '', ...commit.refs.map((ref, k) => [' ', refTag(ref, k)]).flat()));
        if (failed) body = note(t('changes.failed'));
        else if (ready === undefined) body = note(t('changes.loading'));
        else if (!ready.repo) body = note(t('changes.noRepo'));
        else if (ready.files.length === 0) body = note(t('changes.tree.noFiles'));
        else body = React.createElement(FileList, { key: key, sessionId, mode: 'commit', commit: commit.sha, ws, value: ready, notes, t });
      } else if (level === 'branch') {
        bar = React.createElement('div', { style: { flex: 'none', padding: '0 12px 8px' } },
          React.createElement('button', { type: 'button', 'data-composer-plus-tree-back': '', style: { ...pill, height: 24, padding: '0 10px', fontSize: 12 },
            onClick: () => { setBranch(null); setFocus(branch.ref); } }, `← ${t('changes.map.label')}`),
          React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 } },
            React.createElement('span', { style: { fontWeight: 600, overflowWrap: 'anywhere' } }, branch.name), branch.current ? currentBadge(t) : null));
        if (failed?.code === 404) body = note(t('changes.tree.gone'));
        else if (view === undefined) body = note(t(failed ? 'changes.failed' : 'changes.loading'));
        else if (!view.repo) body = note(t('changes.noRepo'));
        else {
          body = React.createElement(React.Fragment, null,
            React.createElement(BranchCommits, { branch, value: view, focusKey, onOpen: (c) => setCommit(c) }),
            view.more ? React.createElement('div', { style: { padding: 12, opacity: 0.7, fontSize: 12 } }, t('changes.tree.more', { count: String(view.commits.length) })) : null);
          if (branch.state !== 'main' && !branch.reached) foot = React.createElement(BranchMatch, { key: `${sessionId}:${branch.ref}`, sessionId, branch: branch.ref, ask: `${view.commits[0]?.sha}:${view.mainSha}:${asks}`, t });
        }
      } else if (level === 'list') {
        if (view === undefined) body = note(t(failed ? 'changes.failed' : 'changes.loading'));
        else if (!view.repo) body = note(t('changes.noRepo'));
        else if (view.branches.length === 0) body = note(t('changes.tree.empty'));
        else body = React.createElement(React.Fragment, null,
          React.createElement(BranchMap, { value: view, focusKey, filter, onFilter: (f) => setFilterOf({ sessionId, f }), onOpen: (b) => setBranch(b),
            onMerged: (b) => { if (b.merge) setDetail('merge', b); }, onPending: (b) => { if (b.target) setDetail('pending', b); }, t }),
          view.more ? React.createElement('div', { style: { padding: 12, opacity: 0.7, fontSize: 12 } }, t('changes.tree.moreBranches', { count: String(view.branches.length) })) : null);
      } else if (failed) body = note(t('changes.failed'));
      else if (ready === undefined) body = note(t('changes.loading'));
      else if (!ready.repo) body = note(t('changes.noRepo'));
      else if (ready.noUpstream) body = note(t('changes.noUpstream'));
      else if (ready.files.length === 0) body = React.createElement('div', { style: { padding: '48px 16px', textAlign: 'center' } },
        React.createElement('div', { style: { fontSize: 15, fontWeight: 500 } }, t('changes.empty')),
        React.createElement('div', { style: { opacity: 0.7, marginTop: 6 } }, t(mode === 'chat' ? 'changes.chat.empty' : 'changes.emptyHint')));
      else body = React.createElement(FileList, { key, sessionId, mode, ws, value: ready, onFileChats, notes, t });
      // This chat: what the list is measured against, and what it leaves out.
      if (mode === 'chat' && ready?.repo && fileChatsPath === null) {
        const notes = [ready.base === 'partial' ? t('changes.chat.partial', { seq: String(ready.since) }) : t(ready.base === 'head' ? 'changes.chat.head' : 'changes.chat.base'),
          ...(ready.outside > 0 ? [t('changes.chat.outside', { count: String(ready.outside) })] : []),
          ...(ready.skipped > 0 ? [t('changes.chat.skipped', { count: String(ready.skipped) })] : [])];
        bar = React.createElement('div', { 'data-composer-plus-chat-note': ready.base, style: { flex: 'none', padding: '0 12px 8px', fontSize: 12, opacity: 0.75 } }, notes.join(' '));
      }
      // The blink of a file chats row's jump: here, so it stays while the opened chat shows another view of this page.
      return React.createElement('section', { 'data-composer-plus-changes': '', style: { height: '100%', display: 'flex', flexDirection: 'column', fontSize: 13 } },
        openMessage === undefined ? null : React.createElement('style', null, JUMP_CSS),
        header, notes === undefined ? null : React.createElement(NotesBar, { sessionId, notes, inputActions, useInput, notify: (level, text) => notifyChat?.(sessionId, level, text), t }), bar,
        React.createElement('div', { ref: scroller, style: { flex: 1, minHeight: 0, overflowY: 'auto', position: 'relative' } }, body), foot);
    }

    /** Feature ideas: a right-sidebar page that asks the chat's model for feature ideas about its project (one click, one
     * model call) and shows them as a stack of cards. Swipe right (or ✓, or →) starts a new chat that plans the idea; swipe
     * left (or ✗, or ←) drops it; ↓ saves it in the project's list for later (kept by the Host half); Undo brings the last
     * skipped card back. The deck lives in memory per chat for this dsh run. */
    const IDEAS_KIND = 'composer-plus-ideas';
    const IDEAS_ID = 'dsh-composer-plus/ideas';
    /** Get suggestions (Furkan, 2026-12-23): the same page with `mode: 'advice'`, where the model gives an outside view of
     * what the project has. Its cards are their own deck; the Later list and the history are the project's, so shared. */
    const ADVICE_KIND = 'composer-plus-advice';
    const ADVICE_ID = 'dsh-composer-plus/advice';
    const IDEAS_ROUTE = '/api/composer-plus.ideas';
    const LATER_ROUTE = '/api/composer-plus.later';
    const HISTORY_ROUTE = '/api/composer-plus.idea-history';
    /** A release past this share of the card width (or a fast flick) decides; anything less springs back. */
    const SWIPE_SHARE = 0.3;
    const FLICK_SPEED = 0.6; // px per ms
    /** Where a released drag goes: 'right', 'left' or null (back to the middle). */
    function swipeDecision(dx, width, speed = 0) {
      if (Math.abs(dx) >= Math.max(40, width * SWIPE_SHARE) || (Math.abs(dx) >= 24 && Math.abs(speed) >= FLICK_SPEED && Math.sign(speed) === Math.sign(dx))) return dx > 0 ? 'right' : 'left';
      return null;
    }
    /** Deck per chat, kept for this dsh run (ponytail: memory only; a reload asks the model again). */
    const ideaDecks = new Map();
    function ideaDeck(key) {
      // `later`: the project's ideas saved for later, as the Host last answered (undefined until known).
      // `focus`: the topic typed or picked for the next suggestions (ponytail: memory only; a reload empties it).
      if (!ideaDecks.has(key)) ideaDecks.set(key, { status: 'idle', cards: [], accepted: [], history: [], later: undefined, laterSeq: 0, error: undefined, focus: '', listeners: new Set() });
      return ideaDecks.get(key);
    }
    /** Fixed focus topics under the focus field; a chip puts its label (in the UI language) into the field. */
    const FOCUS_PRESETS = ['performance', 'accessibility', 'tests', 'security', 'usability', 'docs'];
    const FOCUS_MAX = 80;
    /** The Later list as a Markdown checklist, one `- [ ] Title — Summary` line per idea, in the list order. */
    const laterChecklist = (ideas) => `${ideas.map((i) => `- [ ] ${i.title} — ${i.summary}`).join('\n')}\n`;
    const deckChanged = (deck, patch) => { Object.assign(deck, patch); for (const fn of [...deck.listeners]) fn(); };
    /** One network action per deck: while ideas load, a chat starts or the list for later changes, the others wait. */
    const deckBusy = (deck) => deck.status === 'loading' || deck.status === 'starting' || deck.status === 'saving' || deck.status === 'issuing';
    /** One JSON request to the Host half (a POST when `body` is given). 404: the Host half is older than this client. */
    async function hostJson(url, body) {
      const response = await fetch(url, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (response.status === 404) throw new Error('restart');
      if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
      return data;
    }
    /** `locale` is dsh's UI language at the click: the model writes the cards in it (ponytail: cards already on the deck keep
     * their language when the UI language changes; the next load uses the new one). A focus topic (`deck.focus`) goes with
     * the request only when it has text, so an empty field sends the same request as before. `mode`: 'advice' for Get
     * suggestions. */
    async function suggestIdeas(deck, sessionId, locale, mode) {
      if (deckBusy(deck)) return;
      const focus = deck.focus.trim();
      deckChanged(deck, { status: 'loading', error: undefined });
      try {
        const data = await hostJson(IDEAS_ROUTE, { sessionId, ...(locale ? { locale } : {}), ...(focus ? { focus } : {}), ...(mode ? { mode } : {}) });
        if (mode && data.mode !== mode) throw new Error('restart'); // an older Host half ignores `mode` and answers features
        deckChanged(deck, { status: 'ready', cards: [...deck.cards, ...data.ideas] });
      } catch (error) { deckChanged(deck, { status: deck.cards.length > 0 ? 'ready' : 'idle', error: String(error?.message ?? error) }); }
    }
    /** Swipe the top card: right starts a chat that plans it, up (Build now) a chat that builds it without a plan, left drops
     * it. A failed start puts the card back. */
    async function decideIdea(deck, sessionId, direction, openSession) {
      const [card, ...rest] = deck.cards;
      if (card === undefined || deckBusy(deck)) return;
      if (direction === 'left') { deckChanged(deck, { cards: rest, history: [...deck.history, card].slice(-20), error: undefined }); return; }
      deckChanged(deck, { cards: rest, status: 'starting', error: undefined });
      const now = direction === 'up';
      try {
        const data = await hostJson(IDEAS_ROUTE, { sessionId, idea: { title: card.title, summary: card.summary, why: card.why }, ...(now ? { plan: false } : {}) });
        // An older Host half ignores `plan: false` and answers `plan: true`: then the chat plans, and ▶ would be wrong.
        deckChanged(deck, { status: 'ready', accepted: [{ ...card, sessionId: data.sessionId, now: now && data.plan !== true }, ...deck.accepted].slice(0, 20) });
        openSession?.(data.sessionId);
      } catch (error) { deckChanged(deck, { status: 'ready', cards: [card, ...deck.cards], error: String(error?.message ?? error) }); }
    }
    const undoIdea = (deck) => { const card = deck.history.at(-1); if (card !== undefined) deckChanged(deck, { cards: [card, ...deck.cards], history: deck.history.slice(0, -1) }); };
    /** Read the project's list for later. Each change below moves `laterSeq` on when it starts and when it ends, so a read
     * that overlaps a change never replaces the newer list. A failed read leaves the list unknown (no button). */
    async function loadLater(deck, sessionId) {
      const seq = ++deck.laterSeq;
      try {
        const data = await hostJson(`${LATER_ROUTE}?${new URLSearchParams({ sessionId })}`);
        if (seq === deck.laterSeq && Array.isArray(data.ideas)) deckChanged(deck, { later: data.ideas });
      } catch { /* ponytail: no list and no button; the next page open reads again */ }
    }
    /** One change to the list for later; the Host answers the new list. Blocks the other deck actions while it runs. Returns
     * the answer, or undefined after a failure (the error shows). */
    async function changeLater(deck, body, status, patch = {}) {
      const back = deck.status;
      deck.laterSeq++;
      deckChanged(deck, { ...patch, status, error: undefined });
      try {
        const data = await hostJson(LATER_ROUTE, body);
        deckChanged(deck, { status: back, later: data.ideas, laterSeq: deck.laterSeq + 1 });
        return data;
      } catch (error) { deckChanged(deck, { status: back, error: String(error?.message ?? error) }); return undefined; }
    }
    /** ↓ on the top card: save it for later in the project. The card leaves at once; a failed save puts it back on top. */
    async function laterIdea(deck, sessionId) {
      const [card, ...rest] = deck.cards;
      if (card === undefined || deckBusy(deck)) return;
      const { title, summary, why, effort } = card;
      if (await changeLater(deck, { sessionId, add: { title, summary, why, effort } }, 'saving', { cards: rest }) === undefined) deckChanged(deck, { cards: [card, ...deck.cards] });
    }
    /** Plan (or Build now, `now`) on a saved idea: the Host starts a plan-mode chat (or a chat that builds it at once) for it
     * and removes it from the list once the chat runs. */
    async function startLater(deck, sessionId, idea, openSession, now = false) {
      if (deckBusy(deck)) return;
      const data = await changeLater(deck, { sessionId, start: idea.id, ...(now ? { plan: false } : {}) }, 'starting');
      if (data === undefined) { loadLater(deck, sessionId); return; } // another window can have changed the list
      deckChanged(deck, { accepted: [{ ...idea, sessionId: data.sessionId, now: now && data.plan !== true }, ...deck.accepted].slice(0, 20) });
      openSession?.(data.sessionId);
    }
    /** Plan all: one plan-mode chat for every idea in the list (the ids shown now), which then leave the list. */
    async function startAllLater(deck, sessionId, openSession) {
      const ideas = deck.later ?? [];
      if (deckBusy(deck) || ideas.length < 2) return;
      const data = await changeLater(deck, { sessionId, startAll: ideas.map((i) => i.id) }, 'starting');
      if (data === undefined) { loadLater(deck, sessionId); return; }
      const title = ideas.map((i) => i.title).join(' + ');
      deckChanged(deck, { accepted: [{ id: `all-${data.sessionId}`, title, summary: title, sessionId: data.sessionId }, ...deck.accepted].slice(0, 20) });
      openSession?.(data.sessionId);
    }
    async function removeLater(deck, sessionId, id) {
      if (!deckBusy(deck)) await changeLater(deck, { sessionId, remove: id }, 'saving');
    }
    /** Open GitHub issue: the Host runs the user's `gh` for the saved idea and keeps the issue link on it (the answer's list
     * shows it). One action per deck, like the other list buttons. */
    async function issueLater(deck, sessionId, id) {
      if (deckBusy(deck)) return;
      if (await changeLater(deck, { sessionId, issue: id }, 'issuing') === undefined) loadLater(deck, sessionId); // it may have one now
    }
    /** An issue link that the Host saved: only a GitHub-style https link opens. */
    const issueHref = (issue) => (typeof issue?.url === 'string' && /^https:\/\/[\w.-]+(?::\d{1,5})?\/[^\s/]+\/[^\s/]+\/issues\/\d{1,9}$/.test(issue.url) ? issue.url : undefined);
    /** History: every earlier idea of the project (the Host keeps it and never suggests these again). `undefined` until read. */
    async function loadHistory(deck, sessionId) {
      if (deckBusy(deck)) return;
      deckChanged(deck, { status: 'saving', error: undefined });
      try {
        const data = await hostJson(`${HISTORY_ROUTE}?${new URLSearchParams({ sessionId })}`);
        deckChanged(deck, { status: deck.cards.length > 0 ? 'ready' : 'idle', past: Array.isArray(data.ideas) ? data.ideas : [] });
      } catch (error) { deckChanged(deck, { status: deck.cards.length > 0 ? 'ready' : 'idle', error: String(error?.message ?? error) }); }
    }
    /** Forget one earlier idea (`remove`) or all of them (`clear`): they can be suggested again. */
    async function forgetHistory(deck, sessionId, body) {
      if (deckBusy(deck)) return;
      const back = deck.status;
      deckChanged(deck, { status: 'saving', error: undefined });
      try {
        const data = await hostJson(HISTORY_ROUTE, { sessionId, ...body });
        deckChanged(deck, { status: back, past: data.ideas });
      } catch (error) { deckChanged(deck, { status: back, error: String(error?.message ?? error) }); }
    }
    const IDEAS_CSS = `
.cpi-root{height:100%;overflow-x:hidden;overflow-y:auto;font-size:13px;display:flex;flex-direction:column}
.cpi-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px}
.cpi-head .cpi-grow{flex:1}
.cpi-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:28px;padding:0 12px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25));background:none;color:inherit;font:inherit;cursor:pointer}
.cpi-btn:disabled{opacity:.5;cursor:default}
a.cpi-btn{text-decoration:none;color:var(--dsw-alias-state-business-primary,#3b6cf6)}
.cpi-primary{background:var(--dsw-alias-state-business-primary,#3b6cf6);border-color:transparent;color:#fff}
.cpi-stack{position:relative;height:300px;margin:4px 16px 12px;touch-action:none}
.cpi-card{position:absolute;inset:0;display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:16px;background:var(--dsw-specific-input-major,#fff);border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));box-shadow:var(--dsw-shadow-lv2,0 6px 20px rgba(0,0,0,.12));overflow:hidden;user-select:none}
.cpi-card[data-top]{cursor:grab}
.cpi-card[data-top]:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:2px}
.cpi-title{font-size:16px;font-weight:600;line-height:22px}
.cpi-summary{line-height:20px;color:var(--dsw-alias-label-primary,inherit)}
.cpi-why{line-height:18px;color:var(--dsw-alias-label-secondary,inherit)}
.cpi-effort{align-self:flex-start;font-size:11px;padding:2px 8px;border-radius:10px;background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.12))}
.cpi-stamp{position:absolute;bottom:18px;padding:2px 10px;border:2px solid;border-radius:8px;font-weight:700;font-size:15px;letter-spacing:.04em;text-transform:uppercase;pointer-events:none;background:var(--dsw-specific-input-major,#fff)}
.cpi-stamp[data-side=right]{left:16px;color:#2ea043;transform:rotate(-10deg)}
.cpi-stamp[data-side=left]{right:16px;color:#e5534b;transform:rotate(10deg)}
.cpi-actions{display:flex;justify-content:center;align-items:center;gap:20px;padding:0 0 12px}
.cpi-round{width:52px;height:52px;border-radius:50%;font-size:22px;padding:0}
.cpi-round[data-side=left]{color:#e5534b}
.cpi-round[data-side=right]{color:#2ea043}
.cpi-round[data-side=later],.cpi-round[data-side=up]{width:44px;height:44px;font-size:18px;color:var(--dsw-alias-state-business-primary,#3b6cf6)}
.cpi-round[data-side=up]{font-size:15px;color:#9a6700}
.cpi-later-title{flex:1;margin:0;font-size:13px;font-weight:500}
.cpi-saved{display:flex;flex-direction:column;gap:6px;margin:0 12px 10px;padding:12px;border-radius:12px;border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))}
.cpi-saved .cpi-title{font-size:14px;line-height:20px}
.cpi-saved-actions{display:flex;align-items:center;gap:8px}
.cpi-saved-actions .cpi-effort{align-self:center}
.cpi-note{padding:0 16px 8px;color:var(--dsw-alias-label-secondary);line-height:18px;text-align:center}
.cpi-error{padding:0 16px 8px;color:var(--dsw-alias-state-warn-label,#b25000);line-height:18px}
.cpi-empty{padding:40px 16px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px}
.cpi-list{padding:4px 12px 16px}
.cpi-list h3{font-size:12px;font-weight:500;color:var(--dsw-alias-label-secondary);margin:8px 0}
.cpi-list button{display:block;width:100%;text-align:left;padding:6px 8px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpi-list button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.cpi-focus{display:flex;flex-direction:column;gap:6px;padding:0 12px 10px;width:100%;max-width:360px;box-sizing:border-box}
.cpi-empty .cpi-focus{padding:0}
.cpi-focus-row{display:flex;gap:8px;align-items:center}
.cpi-focus-input{flex:1;min-width:0;height:28px;padding:0 10px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25));background:var(--dsw-specific-input-major,transparent);color:inherit;font:inherit}
.cpi-focus-input:focus-visible,.cpi-chip:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#3b6cf6);outline-offset:1px}
.cpi-chips{display:flex;flex-wrap:wrap;gap:6px}
.cpi-chip{height:24px;padding:0 10px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.25));background:none;color:var(--dsw-alias-label-secondary,inherit);font:inherit;font-size:12px;cursor:pointer}
.cpi-chip[aria-pressed=true]{background:var(--dsw-alias-state-business-primary,#3b6cf6);border-color:transparent;color:#fff}
@media (prefers-reduced-motion:reduce){.cpi-card{transition:none!important}}`;
    function IdeaCard({ card, top, depth, drag, t, advice }) {
      const dx = top ? drag.dx : 0;
      const style = top
        ? { transform: `translate(${dx}px, ${drag.dy * 0.2}px) rotate(${dx / 18}deg)`, transition: drag.active ? 'none' : 'transform .25s ease, opacity .18s ease', zIndex: 3, ...(drag.fade ? { opacity: 0 } : {}) }
        : { transform: `translateY(${depth * 10}px) scale(${1 - depth * 0.05})`, zIndex: 3 - depth, opacity: depth > 1 ? 0.6 : 1 };
      const side = dx > 30 ? 'right' : dx < -30 ? 'left' : null;
      return React.createElement('div', { className: 'cpi-card', style, 'data-top': top ? '' : undefined, 'aria-hidden': top ? undefined : true,
        ...(top ? { tabIndex: 0, role: 'group', 'aria-roledescription': t(advice ? 'suggest.card' : 'ideas.card'), 'aria-label': card.title, onPointerDown: drag.start, 'data-composer-plus-idea': card.id } : {}) },
        side === null ? null : React.createElement('span', { className: 'cpi-stamp', 'data-side': side }, t(side === 'right' ? 'ideas.yes' : 'ideas.no')),
        React.createElement('div', { className: 'cpi-title' }, card.title),
        React.createElement('div', { className: 'cpi-summary' }, card.summary),
        card.why ? React.createElement('div', { className: 'cpi-why' }, card.why) : null,
        card.effort ? React.createElement('span', { className: 'cpi-effort' }, t(`ideas.effort.${card.effort}`)) : null);
    }
    function IdeasTab({ sessionId, t, openSession, uiLocale, mode }) {
      const deck = ideaDeck(mode ? `${mode}:${sessionId}` : sessionId);
      const advice = mode === 'advice';
      const [, setVersion] = React.useState(0);
      React.useEffect(() => { const fn = () => setVersion((n) => n + 1); deck.listeners.add(fn); return () => { deck.listeners.delete(fn); }; }, [deck]);
      const [drag, setDrag] = React.useState({ dx: 0, dy: 0, active: false });
      // 'cards' or 'later' (the project's list for later); the list shows only while it has ideas.
      const [view, setView] = React.useState('cards');
      React.useEffect(() => { loadLater(deck, sessionId); }, [deck]);
      // Copy as checklist: 'copied' or 'failed' for 2 s on the button, then its label again.
      const [copied, setCopied] = React.useState(null);
      const copyTimer = React.useRef(undefined);
      React.useEffect(() => () => clearTimeout(copyTimer.current), []);
      const stackRef = React.useRef(null);
      const decide = (direction) => {
        setDrag({ dx: 0, dy: 0, active: false });
        if (direction === 'later') laterIdea(deck, sessionId); else decideIdea(deck, sessionId, direction, openSession);
      };
      // A drag release, ✕/↓/▶/✓ and ←/↓/↑/→ all fly the top card off first (to its side, down for later, up for Build now),
      // then decide; one card at a time. ponytail: a pointer drag decides left or right only.
      const flying = React.useRef(false);
      const fling = (direction) => {
        if (flying.current || deckBusy(deck) || deck.cards.length === 0) return;
        flying.current = true;
        const box = stackRef.current?.getBoundingClientRect();
        setDrag(direction === 'later' || direction === 'up' ? { dx: 0, dy: (direction === 'up' ? -1 : 1) * (box?.height ?? 300) * 2.5, active: false, fade: true }
          : { dx: (direction === 'right' ? 1 : -1) * (box?.width ?? 300) * 1.5, dy: 0, active: false });
        setTimeout(() => { flying.current = false; decide(direction); }, 180);
      };
      const start = (event) => {
        if (event.button !== 0 || deckBusy(deck) || flying.current) return;
        const card = event.currentTarget;
        card.setPointerCapture?.(event.pointerId);
        const x0 = event.clientX; const y0 = event.clientY;
        let last = { x: x0, time: event.timeStamp }; let speed = 0;
        const move = (e) => {
          const dt = Math.max(1, e.timeStamp - last.time);
          speed = (e.clientX - last.x) / dt; last = { x: e.clientX, time: e.timeStamp };
          setDrag({ dx: e.clientX - x0, dy: e.clientY - y0, active: true });
        };
        const end = (e) => {
          card.removeEventListener('pointermove', move); card.removeEventListener('pointerup', end); card.removeEventListener('pointercancel', end);
          const width = stackRef.current?.getBoundingClientRect().width ?? 300;
          const direction = e.type === 'pointercancel' ? null : swipeDecision(e.clientX - x0, width, speed);
          if (direction === null) setDrag({ dx: 0, dy: 0, active: false });
          else fling(direction);
        };
        card.addEventListener('pointermove', move); card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
      };
      const later = deck.later ?? [];
      // An empty list goes back to the cards (React allows this guarded set during render), so the next save stays there.
      if (view === 'later' && later.length === 0) setView('cards');
      const listing = view === 'later' && later.length > 0;
      const pastView = view === 'history';
      const onKeyDown = (event) => {
        // A held key decides one card only: its repeats would start one chat per Host answer (Build now edits at once).
        if (listing || pastView || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest?.('input, textarea, [contenteditable="true"]')) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); fling(event.key === 'ArrowRight' ? 'right' : 'left'); }
        else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && deck.cards.length > 0) { event.preventDefault(); fling(event.key === 'ArrowUp' ? 'up' : 'later'); }
        else if ((event.key === 'z' || event.key === 'Backspace') && deck.history.length > 0) { event.preventDefault(); undoIdea(deck); }
      };
      const busy = deckBusy(deck);
      const errorText = deck.error === undefined ? null : deck.error === 'restart' ? t(advice ? 'suggest.restart' : 'ideas.restart') : t('ideas.failed', { error: deck.error });
      const suggest = React.createElement('button', { type: 'button', className: `cpi-btn${deck.cards.length === 0 ? ' cpi-primary' : ''}`, disabled: busy,
        onClick: () => suggestIdeas(deck, sessionId, uiLocale?.(), mode) }, deck.status === 'loading' ? t(advice ? 'suggest.thinking' : 'ideas.loading')
        : deck.cards.length === 0 ? t(advice ? 'suggest.row' : 'ideas.suggest') : t(advice ? 'suggest.again' : 'ideas.more'));
      // Focus topic: a short free text, or a fixed chip that fills it (a second click on the same chip empties it). Enter
      // suggests too; the card keys stay off in the field (`onKeyDown` above skips inputs).
      const focusBox = React.createElement('div', { className: 'cpi-focus', 'data-composer-plus-ideas-focus': '' },
        React.createElement('div', { className: 'cpi-focus-row' },
          React.createElement('input', { type: 'text', className: 'cpi-focus-input', value: deck.focus, maxLength: FOCUS_MAX, placeholder: t('ideas.focusPlaceholder'),
            'aria-label': t('ideas.focus'), ...(advice ? {} : { title: t('ideas.focusHint') }),
            onChange: (event) => deckChanged(deck, { focus: event.target.value }),
            onKeyDown: (event) => {
              if (event.key !== 'Enter' || event.repeat || event.isComposing || event.keyCode === 229) return;
              event.preventDefault(); suggestIdeas(deck, sessionId, uiLocale?.(), mode);
            } }),
          suggest),
        React.createElement('div', { className: 'cpi-chips', role: 'group', 'aria-label': t('ideas.focusPresets') },
          ...FOCUS_PRESETS.map((id) => {
            const label = t(`ideas.focus.${id}`);
            const pressed = deck.focus.trim() === label;
            return React.createElement('button', { key: id, type: 'button', className: 'cpi-chip', 'data-composer-plus-ideas-focus-preset': id, 'aria-pressed': pressed,
              onClick: () => deckChanged(deck, { focus: pressed ? '' : label }) }, label);
          })));
      const copyLater = async () => {
        const ok = await copyText(laterChecklist(later));
        setCopied(ok ? 'copied' : 'failed');
        clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(null), 2000);
      };
      const back = React.createElement('button', { type: 'button', className: 'cpi-btn', 'data-composer-plus-ideas-back': '', onClick: () => setView('cards') }, t('ideas.back'));
      const past = deck.past ?? [];
      const savedTitles = new Set(later.map((i) => i.title.toLowerCase()));
      const head = pastView
        ? React.createElement('div', { className: 'cpi-head' }, back, React.createElement('h3', { className: 'cpi-later-title' }, t('ideas.historyTitle')))
        : listing
        ? React.createElement('div', { className: 'cpi-head' }, back,
          React.createElement('h3', { className: 'cpi-later-title' }, t('ideas.laterTitle')),
          // Read-only and local: it stays on while another action runs.
          React.createElement('button', { type: 'button', className: 'cpi-btn', 'data-composer-plus-ideas-copy-later': '', title: t('ideas.copyLaterHint'), onClick: copyLater },
            React.createElement('span', { 'aria-live': 'polite' }, copied === 'copied' ? t('ideas.copied') : copied === 'failed' ? t('ideas.copyFailed') : t('ideas.copyLater'))),
          later.length >= 2 ? React.createElement('button', { type: 'button', className: 'cpi-btn cpi-primary', 'data-composer-plus-ideas-plan-all': '', disabled: busy,
            title: t('ideas.planAllHint'), onClick: () => startAllLater(deck, sessionId, openSession) }, t('ideas.planAll', { count: String(later.length) })) : null)
        : React.createElement('div', { className: 'cpi-head' },
          React.createElement('span', { className: 'cpi-grow', style: { color: 'var(--dsw-alias-label-secondary)' } }, deck.cards.length > 0 ? t('ideas.left', { count: String(deck.cards.length) }) : ''),
          later.length > 0 ? React.createElement('button', { type: 'button', className: 'cpi-btn', 'data-composer-plus-ideas-later': '', onClick: () => setView('later') }, t('ideas.laterOpen', { count: String(later.length) })) : null,
          deck.history.length > 0 ? React.createElement('button', { type: 'button', className: 'cpi-btn', onClick: () => undoIdea(deck), title: t('ideas.undoHint') }, t('ideas.undo')) : null,
          React.createElement('button', { type: 'button', className: 'cpi-btn', 'data-composer-plus-ideas-history': '', disabled: busy, title: t('ideas.historyHint'),
            onClick: () => { setView('history'); loadHistory(deck, sessionId); } }, t('ideas.history')));
      const visible = deck.cards.slice(0, 3);
      const note = deck.status === 'starting' ? t('ideas.starting') : deck.status === 'saving' ? t('ideas.saving') : deck.status === 'issuing' ? t('ideas.issuing') : null;
      const body = pastView
        ? React.createElement('div', { role: 'list', 'aria-label': t('ideas.historyTitle') },
          deck.past === undefined ? null : React.createElement('div', { className: 'cpi-note' }, past.length === 0 ? t('ideas.historyEmpty') : t('ideas.historyIntro')),
          ...past.map((idea) => React.createElement('div', { key: idea.id, role: 'listitem', className: 'cpi-saved', 'data-composer-plus-past': idea.id },
            React.createElement('div', { className: 'cpi-title' }, idea.title),
            React.createElement('div', { className: 'cpi-summary' }, idea.summary),
            React.createElement('div', { className: 'cpi-saved-actions' },
              React.createElement('span', { className: 'cpi-effort' }, t(idea.started ? 'ideas.historyStarted' : 'ideas.historySuggested')),
              React.createElement('span', { className: 'cpi-why', style: { flex: 1 } }, Number.isFinite(idea.at) ? new Date(idea.at).toLocaleDateString(uiLocale?.() || undefined) : ''),
              // A saved idea stays out of the suggestions while it is in the Later list: Forget would change nothing.
              savedTitles.has(idea.title.toLowerCase()) ? React.createElement('span', { className: 'cpi-effort' }, t('ideas.historySaved'))
                : React.createElement('button', { type: 'button', className: 'cpi-btn', disabled: busy, title: t('ideas.historyForgetHint'),
                  onClick: () => forgetHistory(deck, sessionId, { remove: idea.id }) }, t('ideas.historyForget'))))),
          past.length > 0 ? React.createElement('div', { className: 'cpi-saved-actions', style: { margin: '0 12px 12px' } },
            React.createElement('button', { type: 'button', className: 'cpi-btn', 'data-composer-plus-ideas-history-clear': '', disabled: busy,
              onClick: () => forgetHistory(deck, sessionId, { clear: true }) }, t('ideas.historyClear'))) : null)
        : listing
        ? React.createElement('div', { role: 'list', 'aria-label': t('ideas.laterTitle') },
          ...later.map((idea) => React.createElement('div', { key: idea.id, role: 'listitem', className: 'cpi-saved', 'data-composer-plus-later': idea.id },
            React.createElement('div', { className: 'cpi-title' }, idea.title),
            React.createElement('div', { className: 'cpi-summary' }, idea.summary),
            idea.why ? React.createElement('div', { className: 'cpi-why' }, idea.why) : null,
            React.createElement('div', { className: 'cpi-saved-actions' },
              React.createElement('button', { type: 'button', className: 'cpi-btn cpi-primary', disabled: busy, title: t('ideas.planHint'), onClick: () => startLater(deck, sessionId, idea, openSession) }, t('ideas.plan')),
              React.createElement('button', { type: 'button', className: 'cpi-btn', disabled: busy, title: t('ideas.buildNowListHint'), onClick: () => startLater(deck, sessionId, idea, openSession, true) }, t('ideas.buildNow')),
              React.createElement('button', { type: 'button', className: 'cpi-btn', disabled: busy, onClick: () => removeLater(deck, sessionId, idea.id) }, t('ideas.remove')),
              issueHref(idea.issue) !== undefined
                ? React.createElement('a', { className: 'cpi-btn', href: issueHref(idea.issue), target: '_blank', rel: 'noopener noreferrer', 'data-composer-plus-ideas-issue-link': idea.id,
                  title: t('ideas.issueOpenHint') }, t('ideas.issueLink', { number: String(idea.issue.number) }))
                : React.createElement('button', { type: 'button', className: 'cpi-btn', disabled: busy, 'data-composer-plus-ideas-issue': idea.id, title: t('ideas.issueHint'),
                  onClick: () => issueLater(deck, sessionId, idea.id) }, t('ideas.issue')),
              React.createElement('span', { className: 'cpi-grow', style: { flex: 1 } }),
              idea.effort ? React.createElement('span', { className: 'cpi-effort' }, t(`ideas.effort.${idea.effort}`)) : null))),
          note === null ? null : React.createElement('div', { className: 'cpi-note' }, note))
        : deck.cards.length === 0
        ? React.createElement('div', { className: 'cpi-empty' },
          React.createElement('div', { style: { fontSize: 15, fontWeight: 500 } }, t(advice ? 'suggest.emptyTitle' : 'ideas.emptyTitle')),
          React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', lineHeight: '18px', maxWidth: 300 } }, t(advice ? 'suggest.emptyHint' : 'ideas.emptyHint')),
          focusBox)
        : React.createElement(React.Fragment, null,
          focusBox,
          React.createElement('div', { className: 'cpi-stack', ref: stackRef },
            ...visible.map((card, depth) => React.createElement(IdeaCard, { key: card.id, card, top: depth === 0, depth, drag: { ...drag, start }, t, advice })).reverse()),
          React.createElement('div', { className: 'cpi-actions' },
            React.createElement('button', { type: 'button', className: 'cpi-btn cpi-round', 'data-side': 'left', disabled: busy, 'aria-label': t('ideas.skip'), title: t('ideas.skipHint'), onClick: () => fling('left') }, '✕'),
            React.createElement('button', { type: 'button', className: 'cpi-btn cpi-round', 'data-side': 'later', disabled: busy, 'aria-label': t('ideas.later'), title: t('ideas.laterHint'), onClick: () => fling('later') }, '↓'),
            React.createElement('button', { type: 'button', className: 'cpi-btn cpi-round', 'data-side': 'up', disabled: busy, 'aria-label': t('ideas.buildNow'), title: t(advice ? 'suggest.buildNowHint' : 'ideas.buildNowHint'), onClick: () => fling('up') }, '▶'),
            React.createElement('button', { type: 'button', className: 'cpi-btn cpi-round', 'data-side': 'right', disabled: busy, 'aria-label': t(advice ? 'suggest.build' : 'ideas.build'), title: t(advice ? 'suggest.buildHint' : 'ideas.buildHint'), onClick: () => fling('right') }, '✓')),
          React.createElement('div', { className: 'cpi-note' }, note ?? t('ideas.hint')));
      return React.createElement('section', { className: 'cpi-root', 'data-composer-plus-ideas': '', tabIndex: -1, onKeyDown, 'aria-busy': busy },
        React.createElement('style', null, IDEAS_CSS), head,
        errorText === null ? null : React.createElement('div', { className: 'cpi-error', role: 'alert' }, errorText),
        body,
        deck.accepted.length === 0 ? null : React.createElement('div', { className: 'cpi-list' },
          React.createElement('h3', null, t('ideas.accepted')),
          ...deck.accepted.map((card) => React.createElement('button', { key: card.id, type: 'button', title: card.summary, onClick: () => openSession?.(card.sessionId) }, `${card.now ? '▶' : '✓'} ${card.title}`))));
    }
    function IdeasTitle({ t }) { return t('ideas.title'); }
    function AdviceTitle({ t }) { return t('suggest.title'); }

    /** A switch that the Host half keeps (Mobile connect, Resume after restart): one state for every window, saved under the
     * dsh home. State: the Host's answer (`{ on, … }`), or `restart: true` while the Host half is older than this client (its
     * route is missing until dsh restarts). Only the newest answer counts, and no read starts while a change runs: the Host
     * can answer that read before it saved the change, and the old state would then win over the answer of the change. */
    const MOBILE_ROUTE = '/api/composer-plus.mobile';
    const RESUME_ROUTE = '/api/composer-plus.resume';
    /** Resume after an AIProxy outage: the Host does all of it; the client moves its switch and reports dsh's UI language. */
    const OUTAGE_ROUTE = '/api/composer-plus.outage-resume';
    const SEND_FIRST_ROUTE = '/api/composer-plus.send-first';
    const CONTENT_SEARCH_ROUTE = '/api/composer-plus.content-search';
    /** Project memory: the Host does all of it (tools, prompt section); the client shows its switch. */
    const MEMORY_ROUTE = '/api/composer-plus.memory';
    function createMobile(route = MOBILE_ROUTE, parse = (data) => data) {
      let state = {};
      let seq = 0;
      let changes = 0; // running `post` calls
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); return state; };
      const call = async (init, fallback) => {
        const mine = ++seq;
        try {
          const response = await fetch(route, init);
          if (response.status === 404) { if (mine === seq) set({ ...fallback, restart: true }); return state; }
          const data = await response.json();
          if (!response.ok) throw new Error(data?.error ?? `HTTP ${response.status}`);
          if (mine === seq) set(parse(data));
        } catch (error) { if (mine === seq) set({ ...fallback, error: String(error?.message ?? error) }); }
        return state;
      };
      return {
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        refresh: () => (changes > 0 ? Promise.resolve(state) : call(undefined, state)),
        /** Sends one setting (`body`) and shows `pending` at once; a refused or failed change puts the state back and keeps
         * the reason. The newest answer wins. */
        post(body, pending) {
          const before = state;
          set({ ...state, ...pending, error: undefined, restart: undefined });
          changes += 1;
          return call({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, before).finally(() => { changes -= 1; });
        },
        /** Moves the switch at once. */
        setOn(on) { return this.post({ on }, { on }); },
      };
    }
    /** Default workspace: the Host keeps the switch and the chosen project (`GET/POST {on}` / `{workspaceId}`). */
    const DEFAULT_WS_ROUTE = '/api/composer-plus.default-workspace';
    const NEW_SESSION_WS_ROUTE = '/api/composer-plus.new-session-workspace';
    /** The Host switch store, plus `choose(workspaceId | null)`: one choice at a time (a click while one saves is ignored);
     * a refused or failed choice keeps the saved one and shows the reason. */
    function createDefaultWorkspace() {
      const store = createMobile(DEFAULT_WS_ROUTE);
      let choosing = false;
      store.choose = async (workspaceId) => {
        if (choosing) return store.getSnapshot();
        choosing = true;
        try { return await store.post({ workspaceId }, { busy: true }); } finally { choosing = false; }
      };
      return store;
    }
    /** The global New session (sidebar button, logo, ⌘N; also Schedules → New task) opens in the default workspace. dsh's
     * `startSession(workspaceId?)` opens `workspaceId ?? open chat's project ?? latest project`; a call without a
     * workspace asks the Host for the target first. A project's own "+" names its workspace: that call is not changed.
     * The newest click wins; any failure (switch off, Host down, older Host) leaves dsh's own choice.
     * ponytail: `startSession` is a dsh-internal method of `uiWorkspace` (0.2.0 and 0.2.1); the wrapper sits on the raw
     * service object (`cordis.original` of the Cordis proxy), which the ⌘N shortcut also calls. Without the method this
     * does nothing. Upgrade when dsh adds a New session target hook. */
    function installDefaultStart(uiWorkspace, workspaces, target) {
      const raw = uiWorkspace?.[Symbol.for('cordis.original')] ?? uiWorkspace;
      const own = Object.hasOwn(raw ?? {}, 'startSession');
      const original = raw?.startSession;
      if (typeof original !== 'function') return () => {};
      let latest = 0;
      let on = true;
      const wrapper = function startSession(workspaceId, ...rest) {
        // A project's "+" opens at once and also wins over a global click that still waits for the Host.
        if (!on || workspaceId !== undefined) { latest += 1; return original.call(this, workspaceId, ...rest); }
        const mine = ++latest;
        (async () => {
          let id;
          try {
            const data = await target();
            if (typeof data?.workspaceId !== 'string') throw new Error('no workspace');
            id = data.workspaceId;
            // dsh's list may not have a project that the Host just made: add it by its path (dsh resolves an existing one).
            if (workspaces?.list?.getSnapshot?.().items?.some((w) => w.workspaceId === id) === false && typeof data.path === 'string') {
              id = (await workspaces.create({ path: data.path }))?.workspaceId ?? id;
            }
          } catch (error) {
            // 'off': switched off on the Host; 'restart': the Host half is older than this client. dsh picks then.
            if (error?.message !== 'off' && error?.message !== 'restart') console.warn('dsh-composer-plus: default workspace failed, dsh picks the project:', error);
            id = undefined;
          }
          if (mine !== latest) return; // a newer click won
          original.call(this, on ? id : undefined, ...rest);
        })();
      };
      raw.startSession = wrapper;
      return () => {
        on = false;
        // Another plugin wrapped it after us: keep its wrapper; ours now passes each call through.
        if (raw.startSession !== wrapper) return;
        if (own) raw.startSession = original; else delete raw.startSession;
      };
    }
    /** Settings → Default workspace: the menu of dsh's projects, A–Z, after the general folder. */
    function DefaultWorkspacePicker({ store, useWorkspaces, t }) {
      const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
      const items = useWorkspaces?.((s) => s?.items);
      const [open, setOpen] = React.useState(false);
      React.useEffect(() => { store.refresh(); }, []);
      if (state.available === false) return null;
      const general = state.general;
      const collator = (lang) => { try { return new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }); } catch { return null; } };
      const compare = (collator(document.documentElement?.lang || undefined) ?? collator(undefined)).compare; // dsh's UI language
      const projects = (items ?? []).filter((w) => w.workspaceId !== general?.workspaceId).sort((a, b) => compare(a.title, b.title));
      const GENERAL = '::general';
      const menu = [{ id: GENERAL, label: t('defaultWorkspace.general') },
        ...(projects.length === 0 ? [] : [{ type: 'separator', id: 'projects' }, ...projects.map((w) => ({ id: w.workspaceId, label: w.title }))])];
      const selected = state.workspaceId !== undefined && !state.gone ? state.workspaceId : GENERAL;
      const label = menu.find((i) => i.id === selected)?.label ?? t('defaultWorkspace.general');
      const choose = (id) => { setOpen(false); if (id !== selected) store.choose(id === GENERAL ? null : id); };
      const path = selected === GENERAL ? general?.path : projects.find((w) => w.workspaceId === selected)?.path;
      return React.createElement('div', { 'data-composer-plus-default-workspace': '', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' } },
        React.createElement('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('defaultWorkspace.label')),
        React.createElement(primitives.Menu, { open, onClose: () => setOpen(false), items: menu, selectedId: selected, onSelect: choose, portal: true, dense: true,
          anchor: React.createElement('button', { type: 'button', disabled: state.busy === true, 'aria-label': `${t('defaultWorkspace.label')} ${label}`, 'aria-haspopup': 'menu', 'aria-expanded': open,
            title: path, onClick: () => setOpen(!open),
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: 320, height: 26, padding: '0 8px', borderRadius: 'var(--dsw-radius-md, 8px)',
              background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 12, cursor: 'pointer' } },
          React.createElement('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label),
          primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) }),
        state.gone ? React.createElement('span', { role: 'status', style: { fontSize: 12, color: 'var(--dsw-alias-state-warn-label, #b25000)' } }, t('defaultWorkspace.gone')) : null);
    }
