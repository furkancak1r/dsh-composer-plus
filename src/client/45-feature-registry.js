    /** Feature switches, in Settings order. Every feature is on until switched off, except OFF_BY_DEFAULT. */
    const FEATURES = ['changesPanel', 'featureIdeas', 'contentSearch', 'turnRollback', 'turnDuration', 'deleteChat', 'projectName', 'projectStatus', 'sessionBranch', 'markProjectRead', 'activeProjectsFirst', 'recentProjects', 'collapseProjects', 'statusOrder', 'notifications', 'idleSwitch', 'nextWaiting', 'optionPicks', 'approveButton', 'allowForChat', 'rejectNote', 'secretInput', 'quoteReply', 'previewQuote', 'sideChat', 'diffComments',
      'continueButton', 'resumeAfterRestart', 'outageResume', 'inputHistory', 'planToggle', 'keepFocus', 'longPaste', 'questionFit', 'headerFit', 'windowSize', 'codexTheme', 'lightSpinners', 'uiMotion', 'subagentRunning', 'queueReorder', 'queueEdit', 'stopSendFirst', 'copyDeeplink', 'copyMessageLink', 'exportMarkdown', 'copyProjectPath', 'projectPin', 'projectPicker', 'defaultWorkspace', 'findInChat', 'nextPrediction', 'typingCompletion', 'promptImprove', 'goalCheck', 'goalContinue', 'handoffChat', 'contextBreakdown', 'plannedSteps', 'advisor', 'turkishSkill', 'untangleCodebase', 'protectedFiles', 'blockedCommands', 'taskBoard', 'pdos', 'watchers', 'durableJobs', 'assistant', 'assistantApart', 'assistantChatView', 'assistantCallouts', 'assistantFree', 'assistantNotify', 'assistantTodos', 'assistantAutoQueue', 'virtualMemory', 'assistantReplyCards', 'projectMemory', 'memoryHistory', 'memoryExport', 'memorySource', 'memoryCopy', 'memoryStale', 'memoryPerChat', 'memorySuggest', 'loginRunner', 'mobileConnect', 'remoteComputers', 'autoUpdate', 'issueReport', 'featureFilter', 'categoryFilter', 'worktreeChats', 'mergedWorktreeCleanup', 'agentProfiles', 'auditLog', 'diagnostics', 'branchTree', 'backup', 'autoBackup', 'sessionDoctor', 'rescueConsole', 'instructionCheck', 'lostRuleWarning', 'reviewLock', 'testGate'];
    /** Settings → Composer Plus → Category: the part of dsh where each feature works. Each FEATURES id is in exactly one
     * category (test/category-filter.test.mjs); the language and update rows are in 'app'. Menu order = key order. */
    const CATEGORIES = {
      sidebar: ['contentSearch', 'deleteChat', 'projectStatus', 'sessionBranch', 'markProjectRead', 'activeProjectsFirst', 'recentProjects', 'collapseProjects', 'statusOrder', 'notifications', 'idleSwitch', 'nextWaiting', 'copyDeeplink', 'exportMarkdown', 'copyProjectPath', 'projectPin', 'handoffChat', 'branchTree'],
      composer: ['projectName', 'continueButton', 'resumeAfterRestart', 'outageResume', 'inputHistory', 'planToggle', 'keepFocus', 'longPaste', 'queueReorder', 'queueEdit', 'stopSendFirst', 'projectPicker', 'defaultWorkspace', 'nextPrediction', 'typingCompletion', 'promptImprove', 'worktreeChats', 'mergedWorktreeCleanup'],
      chat: ['changesPanel', 'featureIdeas', 'turnRollback', 'turnDuration', 'optionPicks', 'quoteReply', 'previewQuote', 'sideChat', 'diffComments', 'questionFit', 'headerFit', 'subagentRunning', 'copyMessageLink', 'findInChat', 'contextBreakdown', 'goalCheck', 'goalContinue'],
      safety: ['approveButton', 'allowForChat', 'rejectNote', 'secretInput', 'protectedFiles', 'blockedCommands', 'auditLog', 'diagnostics', 'reviewLock', 'testGate'],
      agent: ['agentProfiles', 'plannedSteps', 'advisor', 'turkishSkill', 'untangleCodebase', 'instructionCheck', 'lostRuleWarning'],
      assistant: ['taskBoard', 'pdos', 'watchers', 'durableJobs', 'virtualMemory', 'assistant', 'assistantApart', 'assistantChatView', 'assistantCallouts', 'assistantFree', 'assistantNotify', 'assistantTodos', 'assistantAutoQueue', 'assistantReplyCards'],
      memory: ['projectMemory', 'memoryHistory', 'memoryExport', 'memorySource', 'memoryCopy', 'memoryStale', 'memoryPerChat', 'memorySuggest'],
      app: ['loginRunner', 'windowSize', 'codexTheme', 'lightSpinners', 'uiMotion', 'mobileConnect', 'remoteComputers', 'autoUpdate', 'issueReport', 'featureFilter', 'categoryFilter', 'backup', 'autoBackup', 'sessionDoctor', 'rescueConsole'],
    };
    /** These wait for the user's choice: Mobile connect opens a network port on this Mac; Complete while typing makes a model
     * call at each pause while you type (many tokens). Their
     * Host half does the work, so the Host keeps their switches. (Next message prediction also has a Host switch, but it is
     * on by default: it only makes one short model call per finished turn.) Automatic backup writes a copy of the dsh home
     * (about a gigabyte) on a schedule without a click. Remote computers opens a relay port per computer
     * and, when the user lets other computers in, a Tailscale port on this Mac. (Assistant is on by default: its tools start
     * a turn in another chat only after the user allows it on the approval card.) Codex dark theme changes all of dsh's dark
     * colors, so the user picks it (kept in this browser, like the other client-only switches).
     * The features that keep work going without a click (the to-do queue, news from chats, goal and restart continuation,
     * PDOS, watchers, durable jobs, the memories and planned steps) and Diagnostics are on by default: the owner's
     * choice, 2026-12-23. */
    const OFF_BY_DEFAULT = ['mobileConnect', 'remoteComputers', 'typingCompletion', 'branchTree', 'autoBackup', 'advisor', 'codexTheme', 'longPaste', 'loginRunner', 'mergedWorktreeCleanup', 'agentProfiles', 'auditLog', 'instructionCheck', 'reviewLock', 'testGate'];
    /** Features that a dsh version does itself (`native`) or shows in its Session panel (`sessionPanel`): `detect(locale)`
     * is a fast check without side effects. When it is true, the feature is off until the user switches it on, and its
     * Settings row shows `settings.<reason>Note` (each reason needs that key in en, zh and locales/*.json). */
    const NATIVE_FEATURES = {
      // dsh 0.2.2 and later fit the question card themselves: the question folds to a preview with Expand, the answers and
      // Skip/Submit stay in view. Its question dictionary has the Expand label (`question` / `text.expand`).
      questionFit: { reason: 'native', detect: (locale) => { try { const t = locale?.bind?.('question'); return typeof t === 'function' && t('text.expand') !== 'text.expand'; } catch { return false; } } },
      // dsh 0.2.3 and later search the new chat's project menu themselves (Furkan, 2026-11-25: only dsh's search there). Its
      // workspace dictionary has the box's label (`workspace` / `picker.search`, "Search workspaces").
      projectPicker: { reason: 'native', detect: (locale) => { try { const t = locale?.bind?.('workspace'); return typeof t === 'function' && t('picker.search') !== 'picker.search'; } catch { return false; } } },
      // dsh 0.2.3 and later show the subagents in their own Session panel and no longer have the header counter (Furkan,
      // 2026-11-30: off by default there, with a note). The version comes from dsh's boot manifest (`release.version`,
      // dsh-client-modules 0.2.1+); a prerelease of 0.2.3 (alpha, rc) counts as 0.2.3. No version (older dsh): on.
      subagentRunning: { reason: 'sessionPanel', detect: () => dshAtLeast(globalThis.__DSH_BOOT__?.release?.version, [0, 2, 3]) },
      // dsh 0.2.3 and later recall the sent prompts on ↑/↓ themselves (dsh-client-ui-conversation input/editor/keymap.ts
      // `recallHistory`; Furkan, 2026-12-15: only dsh's recall there). The same boot manifest version as above.
      inputHistory: { reason: 'native', detect: () => dshAtLeast(globalThis.__DSH_BOOT__?.release?.version, [0, 2, 3]) },
    };
    /** True when a dsh version text ("0.2.3-alpha.2") is at least `min`; the prerelease part is not compared. */
    const dshAtLeast = (text, min) => { const v = versionOf(String(text ?? '').split(/[-+]/)[0]); return v !== undefined && compareVersions(v, min) >= 0; };
    /** True while detectNative() runs. Our packs also hold dsh's own namespaces (installLanguages), for example Turkish
     * `question` / `text.expand`: without this, on dsh 0.2.1 in Turkish the check finds our text and not dsh's. */
    let probingNative = false;
    /** The NATIVE_FEATURES ids that this dsh has (apply() checks at start and at each locale change). */
    const nativeNow = new Set();
    /** A feature's state: the user's stored choice, else its default (off for OFF_BY_DEFAULT and for a detected native one). */
    const isOn = (enabled, id) => (typeof enabled[id] === 'boolean' ? enabled[id] : !OFF_BY_DEFAULT.includes(id) && !nativeNow.has(id));
    const TOGGLES_KEY = 'dsh-composer-plus.features';
    /** `{ [feature]: boolean }`: the user's choices, kept in the app's own browser storage (per device). The Host switches
     * (`hostSwitches`: `{ [feature]: store }`) are the exception: one state for every browser. */
    function createToggles(hostSwitches = {}) {
      let state = {};
      try { const raw = localStorage.getItem(TOGGLES_KEY); if (raw !== null) state = JSON.parse(raw) ?? {}; } catch { state = {}; }
      const listeners = new Set();
      let view;
      const changed = () => { view = undefined; for (const fn of [...listeners]) fn(); };
      for (const store of Object.values(hostSwitches)) store.subscribe(changed);
      const merged = () => {
        const next = { ...state };
        for (const id of ['watchers', 'durableJobs', 'loginRunner', 'mergedWorktreeCleanup', 'agentProfiles', 'auditLog', 'diagnostics', 'instructionCheck', 'lostRuleWarning', 'reviewLock', 'testGate']) if (hostSwitches[id]) delete next[id];
        for (const [id, store] of Object.entries(hostSwitches)) {
          const { on, error, restart } = store.getSnapshot();
          if (typeof on === 'boolean') next[id] = on;
          // Diagnostics answers an error when its settings file is damaged: the lost choice can be an off, so do not show On.
          else if (id === 'diagnostics' && (error || restart)) next[id] = false;
        }
        return next;
      };
      return {
        getSnapshot: () => (view ??= merged()),
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        /** A default changed (a NATIVE_FEATURES detection): tell the features and Settings. */
        refresh: changed,
        update: (mutate) => {
          const next = { ...state }; mutate(next);
          // Each explicit choice (on and off) is kept: a NATIVE_FEATURES default can change. Old data (only `false`) stays valid.
          // An OFF_BY_DEFAULT switch that the Host keeps is not kept here; a browser-only one (Codex dark theme) is.
          for (const key of Object.keys(next)) if ((OFF_BY_DEFAULT.includes(key) && hostSwitches[key] !== undefined) || typeof next[key] !== 'boolean') delete next[key];
          state = next;
          try { localStorage.setItem(TOGGLES_KEY, JSON.stringify(state)); } catch { /* storage full or blocked: keep in memory */ }
          changed();
        },
      };
    }
    /** Updates: the Host half compares the latest GitHub release with this copy (`/api/composer-plus.update`); installing
     * goes through dsh's own plugin manager (`pnpm add <exact npm tarball>`), the same path as Settings → Plugins.
     * Unless dsh loads it at once, the running copy stays loaded until dsh restarts, so an installed version is remembered
     * to avoid reinstalling it. */
    const UPDATE_KEY = 'dsh-composer-plus.update.installed';
    function createUpdater(notifyInstalled) {
      let state = { status: 'idle' };
      let busy = false;
      const listeners = new Set();
      const set = (next) => { state = next; for (const fn of [...listeners]) fn(); return state; };
      const remembered = () => { try { return localStorage.getItem(UPDATE_KEY); } catch { return null; } };
      const updater = {
        manager: undefined,
        getSnapshot: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        async check() {
          if (busy) return state;
          const before = state;
          busy = true; set({ ...state, status: 'checking' });
          try {
            const response = await fetch('/api/composer-plus.update');
            const info = await response.json().catch(() => null);
            // After an install, dsh can unload this Host half until the restart: its route then answers 404 "not found".
            if ((!response.ok || info === null) && before.status === 'restart') return set(before);
            if (!response.ok || info === null) throw new Error(info?.error ?? `HTTP ${response.status}`);
            // `installed`: a newer copy sits on disk than the one that runs (updated without a restart): ask for a restart.
            const installed = versionOf(info.installed), current = versionOf(info.current);
            const installedNewer = installed !== undefined && current !== undefined && compareVersions(installed, current) > 0;
            const status = installedNewer ? 'restart' : !info.newer ? 'current' : remembered() === info.latest ? 'restart' : info.managed ? 'available' : 'manual';
            return set({ status, info });
          } catch (error) { return set({ status: 'error', info: state.info, error: String(error?.message ?? error) }); }
          finally { busy = false; }
        },
        async install() {
          const { info } = state;
          if (busy || state.status !== 'available' || updater.manager === undefined) return state;
          busy = true; set({ status: 'installing', info });
          try {
            // Client remotes answer `{ ok, value }` / `{ ok: false, error }`.
            const install = async (spec) => {
              const reply = await updater.manager.installBundle(spec, { requestId: `composer-plus-update-${info.latest}-${Date.now()}` });
              if (!reply?.ok) throw new Error(reply?.error?.message ?? 'plugin manager did not answer');
              return reply.value;
            };
            let result = await install(`${info.name}@${info.latest}`);
            // dsh 0.2.1 refuses `name@version` for a package the profile already has (`already-installed`, before pnpm
            // runs). The exact npm tarball is a spec the profile does not have: pnpm replaces the dependency in one step, and
            // dsh puts the profile files back when it fails. The profile then keeps the tarball URL as its dependency.
            if (result.error?.code === 'already-installed') result = await install(`https://registry.npmjs.org/${info.name}/-/${info.name}-${info.latest}.tgz`);
            const firstLine = () => result.error?.diagnostic?.split('\n').find((line) => line.trim() !== '') ?? result.error?.code ?? result.application;
            // `applied`: dsh loaded the new version at once. dsh 0.2.1 sets `version` only after pnpm installed it, so a
            // failed start after that (a changed bundle patch restarts dsh services) still needs only a restart.
            const live = result.application === 'applied';
            if (!live && result.application !== 'restart-required' && result.version !== info.latest) throw new Error(firstLine());
            if (result.application === 'failed') console.warn(`dsh-composer-plus: ${info.latest} is installed; dsh could not start it before a restart: ${firstLine()}`);
            try { localStorage.setItem(UPDATE_KEY, info.latest); } catch { /* the status below still says restart */ }
            // What's new, shown once when this version runs: the new copy's Host gives its notes in each UI language; the
            // notes of this check's own GitHub answer (English) are kept for a copy that ships none.
            const notes = typeof info.notes === 'string' && info.notes !== '' ? { notes: info.notes } : {};
            try { localStorage.setItem(WHATS_NEW_KEY, JSON.stringify({ version: info.latest, ...notes, url: info.url })); } catch { /* no dialog then */ }
            notifyInstalled(info.latest, live);
            return set(live ? { status: 'current', info: { ...info, current: info.latest, newer: false } } : { status: 'restart', info });
          } catch (error) { return set({ status: 'error', info, error: String(error?.message ?? error) }); }
          finally { busy = false; }
        },
      };
      return updater;
    }
    /** What's new: the first start that runs a new version shows its notes once, in the UI language, whatever installed it.
     * Two keys track this. `WHATS_NEW_KEY`: the install-time record an older client wrote (version X, its link and GitHub's
     * English notes); the first start that runs X shows the notes and the record goes. `SEEN_KEY`: the last version this
     * copy ran; when the running version is newer than it (an update applied through any path, not only this plugin's
     * installer), the notes show once. The Host tells the running version and the notes that ship with it in each language
     * (`?current=1`, read once at start, no network call). A fresh install (no `SEEN_KEY` yet) shows nothing. One load per
     * start; the record leaves storage before the Host call and `SEEN_KEY` is set before a dialog opens, so of two windows
     * that start at the same time only one shows it. The record goes back when dsh still runs an older copy (a restart is
     * pending) or the Host does not answer. The Settings row uses `refresh()` and `show()` to open the running notes again. */
    const WHATS_NEW_KEY = 'dsh-composer-plus.update.whatsNew';
    const SEEN_KEY = 'dsh-composer-plus.update.seen';
    const RELEASE_TAG_URL = 'https://github.com/furkancak1r/dsh-composer-plus/releases/tag/v';
    /** The GitHub star line below the notes: at most once in 30 days, never again after its link or "Do not ask again".
     * `STAR_KEY` holds 'done' or the time (ms) it last showed. No network call: the plugin cannot know about a star.
     * ponytail: when storage fails, the line does not show (it could not remember a "no"). */
    const STAR_KEY = 'dsh-composer-plus.whatsNew.star';
    const STAR_URL = 'https://github.com/furkancak1r/dsh-composer-plus';
    const STAR_EVERY = 30 * 864e5;
    /** True when the star line shows in the dialog that opens now; then it remembers this time. A time within 30 days on
     * either side (also one from a clock that went back) waits; a broken value, or one more than 30 days ahead, does not. */
    const starDue = () => {
      try {
        const last = localStorage.getItem(STAR_KEY);
        const now = Date.now();
        if (last === 'done' || (last !== null && Math.abs(now - Number(last)) < STAR_EVERY)) return false;
        localStorage.setItem(STAR_KEY, String(now));
        return true;
      } catch { return false; }
    };
    const versionOf = (text) => { const m = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(String(text ?? '')); return m === null ? undefined : m.slice(1).map(Number); };
    const compareVersions = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
    /** The id of `ids` for a UI language: the same id (any case), else its base language (`tr-TR` → `tr`, `en-GB` → `en`). */
    const matchLanguage = (ids, active) => {
      const lower = String(active ?? '').toLowerCase();
      return ids.find((x) => x.toLowerCase() === lower) ?? ids.find((x) => x.toLowerCase() === lower.split('-')[0]);
    };
    /** `{ [language]: notes }` from the Host's answer; only language ids with a text. */
    const notesByLanguage = (value) => (value !== null && typeof value === 'object' ? Object.fromEntries(Object.entries(value)
      .filter(([id, text]) => /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(id) && typeof text === 'string' && text.trim() !== '')) : {});
    function createWhatsNew() {
      let note = null; // the dialog's note, or null
      let running = null; // the running copy's notes for the Settings button: { version, notes } or null
      let loaded = false;
      let refreshSeq = 0;
      const listeners = new Set();
      const emit = () => { for (const fn of [...listeners]) fn(); };
      const set = (next) => { note = next; emit(); };
      /** The running version and its shipped notes (`?current=1`, read once at the Host start; no network call). */
      const ask = async () => {
        try {
          const response = await fetch('/api/composer-plus.update?current=1');
          const answer = response.ok ? await response.json() : undefined;
          const nums = versionOf(answer?.current);
          return nums === undefined ? undefined : { version: answer.current, nums, notes: notesByLanguage(answer?.notes) };
        } catch { return undefined; }
      };
      return {
        getSnapshot: () => note,
        getRunning: () => running,
        subscribe: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
        close: () => set(null),
        /** The star line's link or "Do not ask again": never ask again. `hide`: the line goes now (the link keeps it, so
         * the browser still opens the link). ponytail: a failed write is not shown; the line then comes back in 30 days. */
        stopStar(hide) {
          try { localStorage.setItem(STAR_KEY, 'done'); } catch { /* asks again in 30 days */ }
          if (hide && note !== null) set({ ...note, star: false });
        },
        /** The Settings row reads the running notes to show its "What's new in this version" button. */
        refresh() {
          const seq = ++refreshSeq;
          ask().then((run) => { if (seq === refreshSeq) { running = run === undefined ? null : { version: run.version, notes: run.notes }; emit(); } });
        },
        /** Open the running version's notes (the Settings button). */
        show() { if (running !== null && Object.keys(running.notes).length > 0) set({ version: running.version, notes: running.notes, url: RELEASE_TAG_URL + running.version, star: starDue() }); },
        async load() {
          if (loaded) return;
          loaded = true;
          let raw = null;
          try { raw = localStorage.getItem(WHATS_NEW_KEY); if (raw !== null) localStorage.removeItem(WHATS_NEW_KEY); } catch { return; }
          const keep = () => { try { if (localStorage.getItem(WHATS_NEW_KEY) === null) localStorage.setItem(WHATS_NEW_KEY, raw); } catch { /* shown at no start then */ } };
          const run = await ask();
          running = run === undefined ? null : { version: run.version, notes: run.notes }; emit();
          // The install-time record: its notes show when this copy runs the saved version.
          let record;
          if (raw !== null) {
            let saved; try { saved = JSON.parse(raw); } catch { saved = undefined; }
            const version = versionOf(saved?.version);
            if (version !== undefined) {
              if (run === undefined) { keep(); return; } // the Host did not answer: try again at the next start
              const order = compareVersions(run.nums, version);
              if (order < 0) { keep(); return; } // dsh still runs the older copy until it restarts
              // The saved GitHub body is the English notes when this copy ships none (or no English ones).
              if (order === 0) record = { version: saved.version, notes: { ...(typeof saved.notes === 'string' && saved.notes.trim() !== '' ? { en: saved.notes } : {}), ...run.notes },
                url: typeof saved.url === 'string' && saved.url.startsWith('https://github.com/') ? saved.url : undefined };
            } // a broken record or one for an older version goes; the seen version decides
          }
          if (run === undefined) return; // the Host did not answer: the seen version stays
          // The seen version, read after the Host answered and set before a dialog opens: a version shows once, also when
          // two windows start at the same time.
          let seen; try { seen = versionOf(localStorage.getItem(SEEN_KEY)); } catch { return; }
          if (seen !== undefined && compareVersions(run.nums, seen) <= 0) return; // this version showed (or ran) already
          try { localStorage.setItem(SEEN_KEY, run.version); } catch { /* it can show again at the next start */ }
          // Without a record, a fresh install (no seen version) only remembers the running version.
          const shown = record ?? (seen === undefined ? undefined : { version: run.version, notes: run.notes, url: RELEASE_TAG_URL + run.version });
          if (shown !== undefined && Object.keys(shown.notes).length > 0) set({ ...shown, star: starDue() });
        },
      };
    }
    /** Release notes are Markdown; the dialog shows them as plain text (no HTML): headings and bold marks go. */
    const plainNotes = (text) => text.replace(/^#{1,6}\s+/gm, '').replace(/\*\*([^*\n]+)\*\*/g, '$1');
    /** The notes in the UI language; a language without notes gets the English ones (the owner's choice). ponytail: a map
     * with no English notes (a broken file) shows its first language rather than nothing. */
    const notesIn = (notes, active) => {
      const id = matchLanguage(Object.keys(notes), active) ?? (Object.hasOwn(notes, 'en') ? 'en' : Object.keys(notes)[0]);
      return { lang: id, text: notes[id] };
    };
    function WhatsNewDialog({ whatsNew, locale, t }) {
      const note = React.useSyncExternalStore(whatsNew.subscribe, whatsNew.getSnapshot);
      // The notes follow a language change while the dialog is open.
      const active = React.useSyncExternalStore((fn) => locale?.subscribe?.(fn) ?? (() => {}), () => locale?.getSnapshot?.()?.active ?? 'en');
      if (note === null || primitives.Modal === undefined) return null;
      const shown = notesIn(note.notes, active);
      return React.createElement(primitives.Modal, {
        open: true,
        onClose: whatsNew.close,
        closeLabel: t('shot.close'),
        title: t('whatsNew.title', { version: note.version }),
        footer: React.createElement(React.Fragment, null,
          note.url === undefined ? null : React.createElement('a', { href: note.url, target: '_blank', rel: 'noopener noreferrer', 'data-composer-plus-whats-new-link': '',
            style: { color: 'inherit', fontSize: 13, alignSelf: 'center', marginRight: 'auto' } }, t('update.notes')),
          React.createElement(primitives.Button, { variant: 'outline', 'data-composer-plus-whats-new-close': '', onClick: whatsNew.close }, t('shot.close'))),
      }, React.createElement('div', { 'data-composer-plus-whats-new': note.version, lang: shown.lang, tabIndex: 0,
        style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: '55vh', overflowY: 'auto', fontSize: 13, lineHeight: '20px' } }, plainNotes(shown.text)),
      // The star line: after the notes (also for a screen reader), quieter than them, outside their scroll area.
      note.star ? React.createElement('div', { 'data-composer-plus-whats-new-star': '', style: { marginTop: 12, paddingTop: 12, borderTop: '.5px solid var(--dsw-alias-border-l2)',
        color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: '18px' } },
        t('whatsNew.star'), ' ',
        React.createElement('a', { href: STAR_URL, target: '_blank', rel: 'noopener noreferrer', 'data-composer-plus-whats-new-star-link': '',
          onClick: () => whatsNew.stopStar(false), style: { color: 'var(--dsw-alias-label-primary, inherit)', whiteSpace: 'nowrap' } },
          React.createElement('span', { 'aria-hidden': true }, '★ '), t('whatsNew.starLink')),
        ' · ',
        React.createElement('button', { type: 'button', 'data-composer-plus-whats-new-star-dismiss': '', onClick: () => whatsNew.stopStar(true),
          style: { padding: 0, border: 0, background: 'none', color: 'inherit', font: 'inherit', textDecoration: 'underline', cursor: 'pointer' } }, t('whatsNew.starDismiss'))) : null);
    }
    const NO_SUBSCRIBE = () => () => {};
    /** `whatsNew`: given only while Automatic updates is on; then the row offers the running version's notes. */
    function UpdateSettings({ updater, whatsNew, t }) {
      const state = React.useSyncExternalStore(updater.subscribe, updater.getSnapshot);
      const running = React.useSyncExternalStore(whatsNew?.subscribe ?? NO_SUBSCRIBE, () => whatsNew?.getRunning() ?? null);
      React.useEffect(() => { if (updater.getSnapshot().status === 'idle') updater.check(); }, []);
      React.useEffect(() => { whatsNew?.refresh(); }, [whatsNew]);
      const { status, info } = state;
      // A newer copy on disk than the one that runs (updated without a restart): its version, not GitHub's latest.
      const latest = status === 'restart' && versionOf(info?.installed) !== undefined ? info.installed : info?.latest;
      const text = status === 'checking' || status === 'idle' ? t('update.checking')
        : status === 'error' ? t('update.failed', { error: state.error })
        : t(`update.${status}`, { version: status === 'installing' || status === 'restart' || status === 'available' || status === 'manual' ? latest : '' });
      const canInstall = status === 'available' && updater.manager !== undefined;
      const button = { flexShrink: 0, height: 30, padding: '0 12px', borderRadius: 'var(--dsw-radius-md, 8px)', border: 0, fontFamily: 'inherit', fontSize: 13,
        background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', cursor: 'pointer' };
      return React.createElement('div', { 'data-composer-plus-update': '', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24,
        padding: '16px 0', borderBottom: '.5px solid var(--dsw-alias-border-l2)' } },
        React.createElement(FeatureShot, { id: 'autoUpdate', title: t('update.title'), t }),
        React.createElement('div', { style: { flex: 1, minWidth: 0 } },
          React.createElement('div', { style: { fontSize: 14 } }, t('update.title')),
          React.createElement('div', { role: 'status', style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, marginTop: 4 } },
            info?.current ? `${t('update.version', { version: info.current })} · ` : '', text,
            info?.url && status !== 'current' ? React.createElement(React.Fragment, null, ' · ',
              React.createElement('a', { href: info.url, target: '_blank', rel: 'noopener noreferrer', style: { color: 'inherit' } }, t('update.notes'))) : null,
            running !== null && Object.keys(running.notes).length > 0 ? React.createElement(React.Fragment, null, ' · ',
              React.createElement('button', { type: 'button', 'data-composer-plus-whats-new-open': running.version, onClick: () => whatsNew.show(),
                style: { padding: 0, border: 0, background: 'none', color: 'inherit', font: 'inherit', textDecoration: 'underline', cursor: 'pointer' } }, t('update.whatsNew'))) : null)),
        React.createElement('button', { type: 'button', style: button, disabled: status === 'checking' || status === 'installing',
          onClick: () => (canInstall ? updater.install() : updater.check()) }, canInstall ? t('update.install') : t('update.check')));
    }
    /** Settings → Composer Plus: one switch per feature, styled like dsh's own preference rows. */
    /** Case-, accent- and Turkish-dotless-i-insensitive text for the settings search. */
    const fold = (text) => String(text ?? '').toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    /** Every word of the query appears in one of the texts (title, description, internal id). */
    const matchesQuery = (query, ...texts) => {
      const words = fold(query).split(/\s+/).filter(Boolean);
      const haystack = fold(texts.join(' '));
      return words.every((word) => haystack.includes(word));
    };
    /** "How to use it": the feature's row in the feature page of dsh's UI language (docs/features/<id>.md, which
     * scripts/build-docs.mjs makes; the READMEs only list the features, because GitHub renders at most 400 KB of
     * Markdown). A UI language with no page of its own, such as en-GB or pt-PT, uses the page of its base language,
     * else English. The anchor is the row id that scripts/build-docs.mjs writes (GitHub keeps it in lower case). */
    const FEATURES_URL = 'https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/';
    const helpUrl = (id, active) => `${FEATURES_URL}${matchLanguage(['zh', ...LANGUAGES.map((l) => l.id)], active) ?? 'en'}.md#feature-${id.toLowerCase()}`;
    /** The small "?" after a Settings row's title (feature rows and the Application language row). */
    const helpLink = (id, title, active, t) => React.createElement('a', { href: helpUrl(id, active), target: '_blank', rel: 'noopener noreferrer', 'data-composer-plus-help': id,
      'aria-label': t('settings.help', { feature: title }), title: t('settings.help', { feature: title }),
      style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16, marginLeft: 6, borderRadius: 8, verticalAlign: 1,
        border: '1px solid currentColor', color: 'var(--dsw-alias-label-secondary)', fontSize: 11, lineHeight: 1, textDecoration: 'none' } }, '?');
