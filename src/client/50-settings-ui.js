    function FeatureSettings({ close, openMessage, useComposerPlusToggles, setFeature, languageForm, locale, updater, whatsNew, mobile, computersSwitch, computers, addComputer, resume, outageSwitch, sendFirst, memory, memoryEditor, memoryHistorySwitch, memoryChatSwitch, memorySuggestSwitch, contentSearch, rollbackSwitch, branchSwitch, worktreeSwitch, mergedWorktreeCleanup, agentProfiles, auditLog, diagnostics, instructionCheck, lostRuleWarning, reviewLock, testGate, prediction, predictionModel, completion, completionModel, improveModel, defaultWs, useWorkspaces, goalSwitch, goalModel, branchTree, backups, autoBackup, rescueSwitch, protectedSwitch, blockedSwitch, durableJobs, loginRunner, watchers, pdos, boardSwitch, boardProgress, plannedSwitch, advisorSwitch, advisorModel, assistantSwitch, assistantModel, assistantFreeSwitch, assistantNotifySwitch, notifyProjects, assistantTodosSwitch, assistantAutoQueueSwitch, calloutsSwitch, untangleSwitch, secretSwitch, approveSwitch, turkishSkill, issueReport, t }) {
      const enabled = useComposerPlusToggles((state) => state);
      const [query, setQuery] = React.useState('');
      // On/off filter: 'all' | 'on' | 'off', not saved (as the search). A row switched while a filter is on stays in
      // `kept` until a filter button is pressed again, so its switch keeps the focus.
      const [show, setShow] = React.useState('all');
      const [kept, setKept] = React.useState([]);
      const filter = isOn(enabled, 'featureFilter') ? show : 'all';
      // Category filter: 'all' or a CATEGORIES key, not saved either. It only hides rows: a switch keeps its value.
      const [pickedCategory, setCategory] = React.useState('all');
      const [categoryOpen, setCategoryOpen] = React.useState(false);
      const category = isOn(enabled, 'categoryFilter') ? pickedCategory : 'all';
      // No own subscription: the section's `t` follows dsh's locale, so a language switch renders this again.
      const active = locale?.getSnapshot?.().active;
      const help = (id) => helpLink(id, t(`feature.${id}`), active, t);
      const row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: '16px 0',
        borderBottom: '.5px solid var(--dsw-alias-border-l2)' };
      // The language and update rows have no switch: only All shows them.
      const appRows = filter === 'all' && (category === 'all' || category === 'app');
      const showLanguage = appRows && matchesQuery(query, t('language.title'), t('language.description'), 'language');
      const showUpdate = appRows && updater !== undefined && matchesQuery(query, t('update.title'), t('feature.autoUpdate'), 'update');
      const features = FEATURES.filter((id) => (category === 'all' || CATEGORIES[category].includes(id))
        && (filter === 'all' || kept.includes(id) || isOn(enabled, id) === (filter === 'on'))
        && matchesQuery(query, t(`feature.${id}`), t(`feature.${id}.description`), id));
      const filterButton = (value) => React.createElement('button', { key: value, type: 'button', 'data-composer-plus-filter': value, 'aria-pressed': filter === value,
        onClick: () => { setShow(value); setKept([]); },
        style: { height: 28, padding: '0 12px', border: 0, borderRadius: 'var(--dsw-radius-sm, 6px)', font: 'inherit', fontSize: 13, lineHeight: '20px', cursor: 'pointer', whiteSpace: 'nowrap',
          ...(filter === value ? { background: 'var(--dsw-alias-bg-layer-1, #fff)', boxShadow: 'var(--dsw-elevation-soft, 0 1px 3px rgba(0,0,0,.12))', color: 'var(--dsw-alias-label-primary, inherit)', fontWeight: 500 }
            : { background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)' }) } }, t(`settings.filter${value[0].toUpperCase()}${value.slice(1)}`));
      const filterGroup = !isOn(enabled, 'featureFilter') ? null : React.createElement('div', { role: 'group', 'aria-label': t('settings.filter'), 'data-composer-plus-filter-group': '',
        style: { display: 'inline-flex', gap: 2, padding: 2, borderRadius: 'var(--dsw-radius-md, 8px)', background: 'var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12))' } },
      ...['all', 'on', 'off'].map(filterButton));
      const categories = [{ id: 'all', label: t('settings.filterAll') }, ...Object.keys(CATEGORIES).map((id) => ({ id, label: t(`settings.category.${id}`) }))];
      const categoryMenu = !isOn(enabled, 'categoryFilter') || primitives.Menu === undefined ? null : React.createElement(primitives.Menu, {
        open: categoryOpen, onClose: () => setCategoryOpen(false), items: categories, selectedId: category, portal: true, dense: true,
        onSelect: (id) => { setCategoryOpen(false); if (categories.some((item) => item.id === id)) setCategory(id); },
        anchor: React.createElement('button', { type: 'button', 'data-composer-plus-category': category, 'aria-haspopup': 'menu', 'aria-expanded': categoryOpen,
          onClick: () => setCategoryOpen((value) => !value),
          style: { display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px', borderRadius: 'var(--dsw-radius-md, 8px)', whiteSpace: 'nowrap',
            background: 'var(--dsw-alias-bg-module-platform, transparent)', color: 'var(--dsw-alias-label-primary, inherit)', border: 0, fontFamily: 'inherit', fontSize: 13, lineHeight: '20px', cursor: 'pointer' } },
        // The visible "Category" + the picked name is the button's accessible name (no aria-label that hides the value).
        React.createElement('span', { style: { color: 'var(--dsw-alias-label-secondary)' } }, t('settings.category')), ' ',
        React.createElement('span', null, categories.find((item) => item.id === category)?.label),
        primitives.IconChevronDownOutlineRegular === undefined ? null : React.createElement(primitives.IconChevronDownOutlineRegular, { size: 12, 'aria-hidden': true })) });
      const search = React.createElement(primitives.Input, {
        type: 'search', value: query, placeholder: t('settings.search'), 'aria-label': t('settings.search'),
        icon: primitives.IconSearchOutlineRegular === undefined ? undefined : React.createElement(primitives.IconSearchOutlineRegular, { size: 16, 'aria-hidden': true }),
        onChange: (event) => setQuery(event.target.value),
        onKeyDown: (event) => { if (event.key === 'Escape' && query !== '') { event.preventDefault(); event.stopPropagation(); setQuery(''); } },
      });
      return React.createElement('div', { 'data-composer-plus-settings': '' },
        // The intro, and under it Report an issue (inside the same child, so the rows keep their place in the tree).
        React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, lineHeight: '18px', paddingBottom: 4 } }, t('settings.intro'),
          issueReport !== undefined && isOn(enabled, 'issueReport') ? React.createElement(IssueReportButton, { report: issueReport, t }) : null),
        React.createElement('div', { 'data-composer-plus-search': '', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '8px 0' } }, search, filterGroup, categoryMenu),
        showLanguage ? React.createElement(LanguageSettings, { form: languageForm, locale, t }) : null,
        showUpdate ? React.createElement(UpdateSettings, { updater, whatsNew: isOn(enabled, 'autoUpdate') ? whatsNew : undefined, t }) : null,
        !showLanguage && !showUpdate && features.length === 0
          ? React.createElement('div', { role: 'status', style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 13, padding: '24px 0', textAlign: 'center' } }, t('settings.searchEmpty'))
          : null,
        ...features.map((id) => React.createElement('div', { key: id, style: row },
          React.createElement(FeatureShot, { id: SHOT_OF[id], title: t(`feature.${id}`), t }),
          React.createElement('div', { style: { flex: 1, minWidth: 0 } },
            React.createElement('div', { style: { fontSize: 14, lineHeight: '20px' } }, t(`feature.${id}`), help(id)),
            React.createElement('div', { style: { color: 'var(--dsw-alias-label-secondary)', marginTop: 4, fontSize: 12, lineHeight: '18px' } }, t(`feature.${id}.description`)),
            id === 'mobileConnect' && mobile !== undefined ? React.createElement(MobileStatus, { mobile, t }) : null,
            id === 'resumeAfterRestart' && resume !== undefined ? React.createElement(MobileStatus, { mobile: resume, t, prefix: 'resume' }) : null,
            id === 'contentSearch' && contentSearch !== undefined ? React.createElement(MobileStatus, { mobile: contentSearch, t, prefix: 'contentSearch' }) : null,
            id === 'turnRollback' && rollbackSwitch !== undefined ? React.createElement(MobileStatus, { mobile: rollbackSwitch, t, prefix: 'rollback' }) : null,
            id === 'sessionBranch' && branchSwitch !== undefined ? React.createElement(MobileStatus, { mobile: branchSwitch, t, prefix: 'branch' }) : null,
            id === 'mergedWorktreeCleanup' && mergedWorktreeCleanup ? React.createElement(MobileStatus, { mobile: mergedWorktreeCleanup, t, prefix: 'jobs', down: 'jobs.error' }) : null,
            id === 'agentProfiles' && agentProfiles ? React.createElement(MobileStatus, { mobile: agentProfiles, t, prefix: 'agentProfiles', down: 'agentProfiles.down' }) : null,
            id === 'agentProfiles' && agentProfiles !== undefined && isOn(enabled, id) ? React.createElement(AgentProfilesPanel, { store: agentProfiles, t }) : null,
            id === 'auditLog' && auditLog ? React.createElement(MobileStatus, { mobile: auditLog, t, prefix: 'auditLog', down: 'auditLog.down' }) : null,
            id === 'auditLog' && auditLog !== undefined && isOn(enabled, id) ? React.createElement(AuditLogPanel, { store: auditLog, t }) : null,
            id === 'diagnostics' && diagnostics ? React.createElement(MobileStatus, { mobile: diagnostics, t, prefix: 'diagnostics', down: 'diagnostics.down' }) : null,
            id === 'diagnostics' && diagnostics !== undefined && isOn(enabled, id) ? React.createElement(DiagnosticsPanel, { store: diagnostics, t, useComposerPlusToggles }) : null,
            id === 'instructionCheck' && instructionCheck !== undefined && isOn(enabled, id) ? React.createElement(InstructionCheckPanel, { store: instructionCheck, t }) : null,
            id === 'lostRuleWarning' && lostRuleWarning !== undefined && isOn(enabled, id) ? React.createElement(LostRulePanel, { store: lostRuleWarning, t }) : null,
            id === 'reviewLock' && reviewLock !== undefined ? React.createElement('div', { 'data-review-lock-hint': '', style: { color: 'var(--dsw-alias-label-secondary)', marginTop: 4, fontSize: 12, lineHeight: '18px' } }, t('reviewLock.hint')) : null,
            id === 'reviewLock' && reviewLock !== undefined ? React.createElement(MobileStatus, { mobile: reviewLock, t, prefix: 'reviewLock' }) : null,
            id === 'testGate' && testGate !== undefined ? React.createElement(MobileStatus, { mobile: testGate, t, prefix: 'testGate' }) : null,
            id === 'testGate' && testGate !== undefined && isOn(enabled, id) ? React.createElement(TestGatePanel, { store: testGate, t }) : null,
            id === 'worktreeChats' && worktreeSwitch !== undefined ? React.createElement(MobileStatus, { mobile: worktreeSwitch, t, prefix: 'worktree' }) : null,
            id === 'defaultWorkspace' && defaultWs !== undefined ? React.createElement(MobileStatus, { mobile: defaultWs, t, prefix: 'defaultWorkspace' }) : null,
            id === 'defaultWorkspace' && defaultWs !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(DefaultWorkspacePicker, { store: defaultWs, useWorkspaces, t }) : null,
            id === 'nextPrediction' && prediction !== undefined ? React.createElement(MobileStatus, { mobile: prediction, t, prefix: 'prediction' }) : null,
            id === 'nextPrediction' && predictionModel !== undefined && primitives.Menu !== undefined ? React.createElement(PredictionModel, { store: predictionModel, t }) : null,
            id === 'typingCompletion' && completion !== undefined ? React.createElement(MobileStatus, { mobile: completion, t, prefix: 'completion' }) : null,
            id === 'typingCompletion' && completionModel !== undefined && primitives.Menu !== undefined ? React.createElement(PredictionModel, { store: completionModel, t, followPrediction: true }) : null,
            id === 'promptImprove' && improveModel !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(PredictionModel, { store: improveModel, t, improve: true }) : null,
            id === 'goalCheck' && goalSwitch !== undefined ? React.createElement(MobileStatus, { mobile: goalSwitch, t, prefix: 'goalCheck.switch' }) : null,
            id === 'stopSendFirst' && sendFirst !== undefined ? React.createElement(MobileStatus, { mobile: sendFirst, t, prefix: 'sendFirst' }) : null,
            id === 'branchTree' && branchTree !== undefined ? React.createElement(MobileStatus, { mobile: branchTree, t, prefix: 'branchTree' }) : null,
            id === 'goalCheck' && goalModel !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(PredictionModel, { store: goalModel, t, goal: true }) : null,
            id === 'allowForChat' && primitives.Menu !== undefined && isOn(enabled, id) && typeof fetch === 'function' ? React.createElement(GrantTtl, { t }) : null,
            id === 'projectMemory' && memory !== undefined ? React.createElement(MobileStatus, { mobile: memory, t, prefix: 'memory' }) : null,
            id === 'projectMemory' && memory !== undefined && isOn(enabled, id) ? React.createElement(MemoryFolder, { store: memory, t }) : null,
            id === 'projectMemory' && memoryEditor !== undefined && isOn(enabled, id) ? React.createElement(MemoryEditor, { store: memoryEditor, t, locale: active, useComposerPlusToggles,
              // A note's source opens its chat at the message: the dialog and Settings close first (dsh's own close).
              openSource: openMessage === undefined ? undefined : (link) => { memoryEditor.close(); close?.(); openMessage(link); } }) : null,
            id === 'memoryHistory' && memoryHistorySwitch !== undefined ? React.createElement(MobileStatus, { mobile: memoryHistorySwitch, t, prefix: 'memoryHistory' }) : null,
            id === 'memorySuggest' && memorySuggestSwitch !== undefined ? React.createElement(MobileStatus, { mobile: memorySuggestSwitch, t, prefix: 'memorySuggest' }) : null,
              id === 'memoryPerChat' && memoryChatSwitch !== undefined ? React.createElement(MobileStatus, { mobile: memoryChatSwitch, t, prefix: 'memoryPerChat' }) : null,
            id === 'backup' && backups !== undefined && isOn(enabled, id) ? React.createElement(BackupPanel, { store: backups, t }) : null,
            id === 'autoBackup' && autoBackup !== undefined ? React.createElement(MobileStatus, { mobile: autoBackup, t, prefix: 'autoBackup' }) : null,
            id === 'autoBackup' && autoBackup !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(AutoBackupSettings, { store: autoBackup, t }) : null,
            id === 'sessionDoctor' && backups !== undefined && isOn(enabled, id) ? React.createElement(DoctorPanel, { store: backups, t }) : null,
            id === 'rescueConsole' && rescueSwitch !== undefined ? React.createElement(MobileStatus, { mobile: rescueSwitch, t, prefix: 'rescueConsole' }) : null,
            id === 'rescueConsole' && rescueSwitch !== undefined && isOn(enabled, id) ? React.createElement(RescueFiles, { store: rescueSwitch, t }) : null,
            id === 'protectedFiles' && protectedSwitch !== undefined ? React.createElement(MobileStatus, { mobile: protectedSwitch, t, prefix: 'protected.switch' }) : null,
            id === 'protectedFiles' && protectedSwitch !== undefined && isOn(enabled, id) ? React.createElement(RuleList, { store: protectedSwitch, t, ...PROTECTED_LIST }) : null,
            id === 'blockedCommands' && blockedSwitch !== undefined ? React.createElement(MobileStatus, { mobile: blockedSwitch, t, prefix: 'blocked.switch' }) : null,
            id === 'blockedCommands' && blockedSwitch !== undefined && isOn(enabled, id) ? React.createElement(RuleList, { store: blockedSwitch, t, ...BLOCKED_LIST }) : null,
            id === 'durableJobs' && durableJobs ? React.createElement(JobSwitchHint, { store: durableJobs, t }) : null,
            id === 'loginRunner' && loginRunner ? React.createElement(JobSwitchHint, { store: loginRunner, login: true, t }) : null,
            id === 'watchers' && watchers ? React.createElement(MobileStatus, { mobile: watchers, t, prefix: 'watchers' }) : null,
            id === 'pdos' && pdos !== undefined ? React.createElement(MobileStatus, { mobile: pdos, t, prefix: 'pdos' }) : null,
            id === 'taskBoard' && boardSwitch !== undefined ? React.createElement(MobileStatus, { mobile: boardSwitch, t, prefix: 'board' }) : null,
            id === 'taskBoard' && boardProgress !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(BoardProgressSetting, { store: boardProgress, t }) : null,
            id === 'plannedSteps' && plannedSwitch !== undefined ? React.createElement(MobileStatus, { mobile: plannedSwitch, t, prefix: 'planned' }) : null,
            id === 'advisor' && advisorSwitch !== undefined ? React.createElement(MobileStatus, { mobile: advisorSwitch, t, prefix: 'advisor.switch' }) : null,
            id === 'advisor' && advisorModel !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(PredictionModel, { store: advisorModel, t, advisor: true }) : null,
            id === 'advisor' && advisorSwitch !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(AdvisorSettings, { store: advisorSwitch, models: advisorModel, t }) : null,
            id === 'advisor' && typeof fetch === 'function' ? React.createElement(IntentEnginePreview, { t }) : null,
            id === 'assistant' && assistantSwitch !== undefined ? React.createElement(MobileStatus, { mobile: assistantSwitch, t, prefix: 'assistant' }) : null,
            id === 'assistant' && assistantModel !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(PredictionModel, { store: assistantModel, t, assistant: true }) : null,
            id === 'assistant' && assistantModel !== undefined && assistantSwitch !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(AssistantEffort, { store: assistantSwitch, models: assistantModel, t }) : null,
            id === 'assistant' && isOn(enabled, id) ? React.createElement(SetupShowAgain, { t }) : null,
            id === 'assistantFree' && assistantFreeSwitch !== undefined ? React.createElement(MobileStatus, { mobile: assistantFreeSwitch, t, prefix: 'assistantFree' }) : null,
            id === 'assistantFree' && assistantFreeSwitch !== undefined && isOn(enabled, id) ? React.createElement(AssistantFreeNote, { store: assistantFreeSwitch, t }) : null,
            id === 'assistantNotify' && assistantNotifySwitch !== undefined ? React.createElement(MobileStatus, { mobile: assistantNotifySwitch, t, prefix: 'assistantNotify' }) : null,
            id === 'assistantNotify' && assistantNotifySwitch !== undefined && primitives.Menu !== undefined && isOn(enabled, id) ? React.createElement(AssistantNotifyScope, { store: assistantNotifySwitch, t }) : null,
            // The project list is the Host's choice, not the scope menu's: it shows without Menu too (an older dsh), and
            // while news is off (an excluded project is also out of the panel and the queue).
            id === 'assistantNotify' && notifyProjects !== undefined ? React.createElement(AssistantNotifyProjects, { store: notifyProjects, t }) : null,
            id === 'assistantAutoQueue' && assistantAutoQueueSwitch !== undefined ? React.createElement(MobileStatus, { mobile: assistantAutoQueueSwitch, t, prefix: 'assistantAutoQueue' }) : null,
            id === 'assistantTodos' && assistantTodosSwitch !== undefined ? React.createElement(MobileStatus, { mobile: assistantTodosSwitch, t, prefix: 'todos' }) : null,
            // Also while the panel is off: a task that is on keeps its weekday turns, so its switch must stay reachable.
            id === 'assistantTodos' && assistantTodosSwitch?.morning !== undefined && primitives.Switch !== undefined ? React.createElement(AssistantMorning, { store: assistantTodosSwitch.morning, t }) : null,
            id === 'assistantCallouts' && calloutsSwitch !== undefined ? React.createElement(MobileStatus, { mobile: calloutsSwitch, t, prefix: 'callouts' }) : null,
            id === 'turkishSkill' && turkishSkill !== undefined ? React.createElement(TurkishSkillStatus, { store: turkishSkill, t }) : null,
            id === 'untangleCodebase' && untangleSwitch !== undefined ? React.createElement(MobileStatus, { mobile: untangleSwitch, t, prefix: 'untangle' }) : null,
            id === 'approveButton' && approveSwitch !== undefined ? React.createElement(MobileStatus, { mobile: approveSwitch, t, prefix: 'approve.switch' }) : null,
            id === 'remoteComputers' && computersSwitch !== undefined ? React.createElement(MobileStatus, { mobile: computersSwitch, t, prefix: 'computers' }) : null,
            id === 'remoteComputers' && computers !== undefined && isOn(enabled, id) ? React.createElement(ComputersPanel, { computers, addComputer, t }) : null,
            id === 'secretInput' && secretSwitch !== undefined ? React.createElement(MobileStatus, { mobile: secretSwitch, t, prefix: 'secret.switch' }) : null,
            id === 'outageResume' && outageSwitch !== undefined ? React.createElement(MobileStatus, { mobile: outageSwitch, t, prefix: 'outage' }) : null,
            // Last child: the other rows keep their child order. A row with this note has no other extra, so it is below the description.
            nativeNow.has(id) ? React.createElement('div', { role: 'note', 'data-composer-plus-native': NATIVE_FEATURES[id].reason, style: { color: 'var(--dsw-alias-state-warn-label, #b25000)', marginTop: 4, fontSize: 12, lineHeight: '18px' } }, t(`settings.${NATIVE_FEATURES[id].reason}Note`)) : null),
          React.createElement(primitives.Switch, { checked: isOn(enabled, id), label: t(`feature.${id}`),
            disabled: id === 'auditLog' ? !auditLog?.available() : id === 'diagnostics' ? !diagnostics?.available() : id === 'instructionCheck' ? !instructionCheck?.available() : id === 'lostRuleWarning' ? !lostRuleWarning?.available() : id === 'reviewLock' ? !reviewLock?.available() : id === 'testGate' ? !testGate?.available() : id === 'agentProfiles' ? !agentProfiles?.available() : id === 'mergedWorktreeCleanup' ? !mergedWorktreeCleanup?.available() : id === 'loginRunner' ? !loginRunner?.available() : id === 'durableJobs' ? !durableJobs?.available() : undefined,
            onChange: (on) => { if (filter !== 'all') setKept((ids) => (ids.includes(id) ? ids : [...ids, id])); setFeature(id, on); } }))));
    }

    return {
      inject: ['slots', 'sessions', 'locale', 'remote', 'remote.commands', 'configForms'],
