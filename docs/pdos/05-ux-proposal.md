# PDOS Phase 0 - UX proposal

Branch `feat/pdos-foundation`, base `origin/main` @ `988101be`. The design follows the human-centred principles of the master prompt, but it starts from what exists: 84 slot registrations, two full pages (Task board, Assistant), one status panel, one decision dialog and Tether.

## 1. Principles applied (and what they mean here)

| Principle | Concrete rule in this product |
|---|---|
| Cognitive load minimisation | A task row shows title, state and the one next action; everything else is one level deeper. |
| Progressive disclosure | Summary -> task detail -> execution/evidence -> raw events. No screen shows all levels at once. |
| Recognition over recall | Every waiting item says why it waits and what unblocks it; the project name is always visible. |
| Context preservation | Opening a task keeps the board's filter/scroll; going back restores it; one task can gather many chats. |
| Attention management | One ranked queue for approvals, decisions, failures and finished work; notifications batched and silenced in Focus mode. |
| Information scent | Labels name the outcome ("Review the merge", not "Item 3"); counts are real, never decorative. |
| Direct manipulation | Drag/reorder stays where it already works (queue); task moves are buttons and keys, not a new drag system. |
| Consistent patterns | Same cards, same dialogs, same list rows as the existing board/status panel. |
| Reversible actions | Undo for board removals (exists), Later instead of delete, confirm only for destructive actions. |
| User autonomy | Every automation has a switch; every recommendation can be ignored; manual model choice always wins. |
| Explainability | A task's timeline answers "why is it in this state" with events, not prose. |
| Accessibility | Keyboard reachable, screen-reader names, no colour-only status, reduced motion respected. |
| Keyboard first | `Cmd+K` palette, `J`/`K` navigation in lists, `1-9` options (existing patterns). |
| Calm technology | No spinners for their own sake, no progress percentages without a measured base, no celebratory animation. |

## 2. Existing surfaces (do not duplicate)

- Full pages: Task board (`BOARD_PANEL_ID`) and Assistant (`ASSISTANT_PANEL_ID`).
- Sidebar rows: board, assistant, projects (dsh's own), mobile connect, computers.
- Right-sidebar tabs: Changes, Feature ideas.
- Assistant chat: status panel (cards, canvas), decision dialog, summary dialog, reply cards.
- Dialogs/sheets: approvals, questions, plan review, queue edit, secrets, memory editor, backup/doctor/rescue, privacy panel.
- Tether: Sessions, Assistant, Settings + sheets.

## 3. Information architecture

Three levels, all inside existing surfaces:

```text
MACRO  Today  (first tab of the existing Task board page)
  - needs you now: approvals, decisions, failures, questions
  - what changed since you left: completed, resumed, blocked
  - focus: the one suggested next thing (with its reason)
  - capture: idea box + new task
  - portfolio line: active / waiting / paused projects

MEZO   Projects (second tab of the same page)
  - one row per project: status, stage, open tasks, decisions, last activity, health
  - project detail: resume card, goals, tasks, ideas, memory link, activity, settings
  - the existing dsh project rows stay the navigation in the sidebar

MIKRO  Task detail (a sheet over the board, or a section in the chat)
  - header: title, state, priority, project/goal, acceptance criteria
  - next action + why it waits
  - chats that worked on it (open the existing chat / changes panel)
  - executions with checkpoint, model, worker, cost
  - verification evidence and timeline (events)
  - buttons: start, pause, retry, verify, cancel, archive, open in Tether
```

No fourth level and no new full page in Phase 1. The board's current cards stay as they are; Today and Projects are tabs next to them.

## 4. Primary user journeys

1. **"I had an idea"**: global shortcut / Damon / Tether -> one text -> it lands in the inbox as NEW. No project needed. Triage later.
2. **"What should I do now?"**: Today -> the top item with reason -> act (approve, answer, open) -> the next item appears. No chat reading.
3. **"Where was I?"**: Projects -> project -> the resume card (last place, done, changes, decisions, problems, next step) -> open the task or chat.
4. **"Is it really done?"**: Task detail -> verification checks with exit codes and hashes -> accept or ask for revision. The board never shows done without it.
5. **"Something is stuck"**: Today shows the blocked task with the cause (approval, dependency, resource, failure) and the button that resolves it.
6. **"I don't want to be disturbed"**: Focus mode -> only critical items; everything else is kept and summarised afterwards.

## 5. Screen-by-screen proposal

| Screen | Where it lives | Purpose | Relation to today |
|---|---|---|---|
| Today | new first tab of the board page | what needs the user now | reuses the status panel's groups and the decision dialog; not a copy of them |
| Board | existing board page | live chat cards as today | unchanged when the switch is off |
| Projects | new tab of the board page | portfolio and project detail | reuses `ProjectDetail` ideas, project status markers, memory links |
| Task detail | sheet over the board | one task's truth | new; links to existing chat, Changes, memory |
| Idea inbox | section of Today + right-sidebar entry | capture and triage | extends the existing Later list to a global inbox |
| Decision queue | section of Today + existing dialog | decide quickly | reuses `DecisionDialog`, does not replace approvals |
| Command palette | overlay via a registered dsh command | act from the keyboard | new, thin action registry |
| Focus mode | toggle in Today + Tether push hours | silence non-critical | reuses notification rules |
| Tether capture | Assistant tab / share entry | capture and decide on the phone | new route in `PLUS`, no long logs |

## 6. Interaction and visual rules

- One card style, inherited from the existing status/reply cards; no new palette. Dark and light follow dsh's theme (the existing Codex theme stays optional).
- Status is a word plus a shape/icon, never colour alone. Reduced motion disables the canvas lines (already handled) and any new transition.
- Counts are measured facts (open tasks, waiting approvals), not percentages. A progress bar appears only when a task has acceptance criteria with verified checks.
- Every list has empty, loading, error and "older items" states. An error says what failed and the next step.
- Destructive actions (cancel a run, archive, forget an idea) need a confirm; everything else has undo or Later.
- Keyboard: `Cmd+K` palette, `J/K` through Today, `Enter` opens, `Esc` closes one level (sheet before page), `1-9` for options in a decision.
- Text from the model, a file or the web is rendered as data (escaped), with links only when the record says so.

## 7. Tether experience

- Keep the three tabs. The Assistant tab gains: capture an idea (works offline with a persisted outbox when the Mac is unreachable - a first for Tether), a decision card with actions (send the choice as the user's message, the same as the Mac's dialog), and a project resume row.
- No long logs, no event stream, no canvas on the phone. A task detail shows title, state, the next action, the evidence summary and the chats, each opening the existing conversation.
- Every new phone action is one `PLUS` route behind `plus.contains(...)`; an older Mac hides it. Parity rows added to `tether/FEATURES.md`.

## 8. What we deliberately do not add

- A second settings screen, a second assistant, a second board or a second notification system.
- A full graph editor for dependencies in the first phase (the DAG is created from text and shown as a list; a visual graph is optional later).
- Decorative dashboards, gauges or "AI is thinking" theatre.
- Any screen that only displays what Today already shows.

## 9. Open UX questions for the owner

1. Is Today the right first tab of the board page, or should it be a separate sidebar row?
2. Should the decision queue also cover dsh's approvals in the same list, or stay next to them?
3. Should Tether capture be reachable from a share extension (needs an iOS extension target) in the first Tether step, or later?
4. Which language should the first new texts be reviewed in (en + tr are the Tether rule; the Mac has 13)?
