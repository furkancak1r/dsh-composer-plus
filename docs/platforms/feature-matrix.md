# Feature capability matrix

Branch `feat/pdos-foundation`, 2026-12-08. `V` = verified against a primary source today; `U` = not verified (the class is the best reading of the docs, not a fact). The classification decides what is built: `NATIVE` and `NOT_REQUIRED` are never reimplemented.

Legend: **NATIVE** platform does it, **NATIVE_EXTENDED** extend a native feature, **SHARED** platform-free Composer Plus logic, **ADAPTER** platform-specific integration, **EXPERIMENTAL** unstable official API, **UNSUPPORTED** cannot be done safely now, **NOT_REQUIRED** unnecessary on that platform.

The 90 current feature ids come from `FEATURES` in `client.js`; `language` is the docs-only Settings row.

## Chat, composer and sidebar (49 ids)

| Feature | OpenCode path | Class | V | Note |
|---|---|---|---|---|
| changesPanel | native diff (`ctx.vcs.diff`) + GUI panel Changes section (branch, changed files, ahead/behind via mergeReadiness RPC; done 2026-12-09) | NATIVE_EXTENDED | V | diff API verified live via merge_readiness |
| featureIdeas | shared generation/ranking + GUI or TUI render | SHARED | - | UI per platform |
| contentSearch | native search (GUI/SDK) | NATIVE_EXTENDED | U | check native search first |
| turnRollback | native undo (`session.undo` in the 2.5.0 serve binary) | NATIVE | V | no Composer Plus gate needed |
| deleteChat | `ctx.session.remove` | NATIVE | V | server API |
| projectName | native composer | NATIVE | U | |
| projectStatus | native project UI | NATIVE_EXTENDED | U | |
| sessionBranch | native branch/fork (`fork` hook exists) | NATIVE | U | |
| markProjectRead, activeProjectsFirst, recentProjects, collapseProjects, statusOrder | native sidebar | NATIVE | U | |
| notifications | native notifications | NATIVE | U | |
| idleSwitch, nextWaiting | shared ranking + GUI/TUI | ADAPTER | - | |
| copyDeeplink, copyProjectPath, exportMarkdown | native share/export | NATIVE | U | |
| handoffChat | shared handoff text + prompt | SHARED | - | |
| branchTree | native worktree UI + shared git analysis | NATIVE_EXTENDED | V/U | `ctx.worktree` exists |
| continueButton | session prompt | ADAPTER | - | |
| resumeAfterRestart, outageResume | shared recovery policy + server lifecycle | ADAPTER | - | |
| inputHistory, keepFocus, longPaste, queueReorder, queueEdit, projectPicker, defaultWorkspace | native composer | NATIVE | U | |
| planToggle | native plan mode | NATIVE | U | |
| stopSendFirst | native inbox/delivery | ADAPTER | - | |
| nextPrediction, typingCompletion, promptImprove | shared prompt logic + model call | SHARED | - | |
| worktreeChats | native worktrees | NATIVE | V | `ctx.worktree` |
| optionPicks, quoteReply, previewQuote, sideChat, diffComments, questionFit, headerFit, subagentRunning, copyMessageLink, findInChat | native chat UI | NATIVE | U | |
| contextBreakdown | native context/compaction + shared analysis (`context_breakdown` tool/RPC bucketing host context items by type with tokens/cost; done 2026-12-09, live-verified) | NATIVE_EXTENDED | V |
| goalCheck | shared verification + adapter | SHARED | - | |

## Assistant, memory and safety (24 ids)

| Feature | OpenCode path | Class | V | Note |
|---|---|---|---|---|
| taskBoard | shared board logic + GUI panel or TUI | SHARED | - | no native board found (U) |
| assistant | shared logical assistant over native agents/tools (server part) | SHARED | - | no second agent runtime |
| assistantApart, assistantChatView, assistantCallouts, assistantTodos, assistantReplyCards | GUI (experimental) or TUI | EXPERIMENTAL | - | |
| assistantFree | shared policy over native subagents | SHARED | - | |
| assistantNotify | native notifications | ADAPTER | - | |
| projectMemory, memoryHistory, memoryExport, memorySource, memoryCopy, memoryStale, memoryPerChat, memorySuggest | shared memory schema/retrieval + native hooks (`session.instructions.entry`, prompt hook) + GUI/TUI editors | SHARED | - | no native layered memory found (U) |
| approveButton, allowForChat, rejectNote | native permission UI + shared scope records | NATIVE_EXTENDED | V | `ctx.permission.assert` |
| secretInput | `ctx.session.form` | NATIVE_EXTENDED | V | |
| protectedFiles, blockedCommands | shared deterministic matcher + `ctx.permission.assert` | SHARED | - | native rules stay authoritative |
| privacyShield | shared policy + prompt hook | ADAPTER | - | |

## App, agents and PDOS (17 ids + core)

| Feature | OpenCode path | Class | V | Note |
|---|---|---|---|---|
| windowSize | native desktop | NOT_REQUIRED | U | |
| codexTheme | native themes | NOT_REQUIRED | U | |
| mobileConnect | OpenCode's own mobile app; **Tether is not ported** | NOT_REQUIRED | V | rule, not a guess |
| remoteComputers | native remote access | NATIVE | U | |
| autoUpdate | `opencode plugin update` | NATIVE | V | named in the GUI docs |
| issueReport | shared issue text + native browser/gh | SHARED | - | |
| featureFilter, categoryFilter | GUI settings page | EXPERIMENTAL | - | |
| backup, autoBackup, sessionDoctor, rescueConsole | shared archive logic + platform paths/log format | ADAPTER | - | |
| plannedSteps | shared plan + instructions | SHARED | - | |
| advisor | shared prompt + model call | SHARED | - | |
| turkishSkill | native skill transform | NATIVE_EXTENDED | V | `ctx.skill` |
| untangleCodebase | shared analysis + session | SHARED | - | |
| language | native locale | NATIVE | V | i18n in the GUI |

## PDOS core requirements

| Capability | Resolver owner | Evidence |
|---|---|---|
| Task identity outliving sessions, state machine, event log, snapshot | SHARED (`src/pdos`) | ADR-003, tested |
| Typed commands, idempotency, revisions | SHARED | `pdos-store` |
| Leases, reconciliation, recovery decision, retry | SHARED | `pdos-engine` |
| Verification evidence before completion | SHARED | ADR-010 |
| Attention queue and Today data | SHARED | Phase 4 |
| Idea inbox | SHARED | Phase 4 |
| Project portfolio records | SHARED | Phase 4 |
| Memory layers and context packet | SHARED | Phase 3 |
| Model routing policy | SHARED + ADAPTER (native models) | Phase 5 |
| Worker/remote placement | ADAPTER (native worktrees/remote) | Phase 5 |
| Usage and cost | SHARED (native usage where provided) | Phase 5 |
| Spec-driven workflow, merge readiness | SHARED (native VCS) | Phase 6 |
| CI/CD status, maintenance findings | ADAPTER | Phase 6 |
| Mobile capture | NOT_REQUIRED on OpenCode (own app); ADAPTER on dsh (Tether) | - |

## Summary

The matrix has 91 rows (90 features + the `language` row) and 13 PDOS capability rows. OpenCode already owns most of the editing, session, permission, model, worktree and mobile experience; Composer Plus adds shared PDOS logic, small server integrations and experimental GUI/TUI surfaces. Every `U` is a Phase C/E research item, never a silent assumption.
