# PDOS agent reliability

U07 maps the [article’s eleven principles](https://x.com/i/article/2129562293901889536) to the dsh Host. Implementation paths below start at `src/pdos/`. Tests are relative to the repository root.

| Principle | Implementation and check | Limit or open work |
| --- | --- | --- |
| 1. Define an evaluable contract | `engine/commands.mjs` clears the verdict and increments the acceptance revision when criteria change. `test/pdos-store.test.mjs` checks stale submissions. | Free text can still leave success ambiguous. |
| 2. Make execution observable | `routes/host-routes.mjs` records execution, session and request IDs before sending the prompt. See `test/pdos-routes.test.mjs`. | A request ID alone cannot establish delivery. |
| 3. Separate context, memory, state and history | `routes/host-routes.mjs` builds prompt context from task fields and matching project patterns. `store/pdos-store.mjs` rebuilds task and pattern state from events. See `test/pdos-store.test.mjs`. | A signature match cannot establish that commands still suit the workspace. |
| 4. Bound feedback loops with evidence | `engine/reconciler.mjs` plans bounded starts. `engine/retry.mjs` defines bounded retry delays. See `test/pdos-engine.test.mjs`. | Slot limits do not measure progress. Stall detection and spending limits remain open. |
| 5. Model dependencies | `domain/dag.mjs` detects cycles. Manual and automatic starts in `routes/host-routes.mjs` check prerequisites before and after chat creation. See `test/pdos-domain.test.mjs` and `test/pdos-routes.test.mjs`. | Separate roots can still share external resources. |
| 6. Return only the failed unit | `engine/commands.mjs` targets verification and transitions by task ID. `domain/state.mjs` defines revision paths. See `test/pdos-domain.test.mjs`. | Shared causes still require review of other tasks. |
| 7. Reconcile before retry | `engine/recovery.mjs` and `routes/host-routes.mjs` reattach live sessions or flag uncertain delivery. A prompt error returns 502 with the session ID and attempts to move a running task to WAITING_USER. See `test/pdos-routes.test.mjs`. | Inspect the linked chat and external effects. To clear the dispatch guard, record FAIL with a failed check tied to the latest execution. The agent must not report running. Missing agent data cannot prove inactivity. |
| 8. Verify independently | `engine/commands.mjs` checks the acceptance revision and latest execution ID. Starting a run clears the previous verdict. Completion needs a stored PASS or a named manual acceptance. See `test/pdos-store.test.mjs`. | Recording checks does not independently run them. |
| 9. Put humans at decision points | `routes/host-routes.mjs` requires autonomy ≥3 for both start paths and routes uncertain outcomes to user review. See `test/pdos-routes.test.mjs`. | Project autonomy gives no artifact-specific approval. |
| 10. Test improvements from experience | `engine/commands.mjs` records learned pattern outcomes and disables poor performers. `test/pdos-store.test.mjs` checks thresholds and replay. | Suggestions still need validation on the current task. |
| 11. Start with a small complete system | `routes/host-routes.mjs` checks running and starting tasks and reserves a slot synchronously before awaiting chat creation. A finally block releases the reservation. See `test/pdos-routes.test.mjs`. | One Host allows at most two concurrent starts or runs on disjoint canonical roots. Aliases and nested roots conflict. The scheduler skips blocked candidates to reach eligible tasks. It provides neither cross-process locking nor exactly-once delivery. |

## Loops and Graphs

[Loops and Graphs](https://x.com/hanakoxbt/status/2091515787366306154) proposes a check inside each task and dependencies between tasks. The production Host implements parts of this design.

| Article concept | Production behavior | Evidence and limits |
| --- | --- | --- |
| Loop gate (U09a, `34422dd3`) | `engine/commands.mjs` rejects duplicate check names, missing `check: name` requirements and contradictory PASS results. Every submitted check must pass for PASS. A command check needs exit code zero. | `test/pdos-store.test.mjs` and `test/pdos-routes.test.mjs` cover verdicts. The Host validates submitted evidence. It neither runs those commands nor infers coverage from prose. |
| Graph and learning | `domain/dag.mjs` and `routes/host-routes.mjs` gate starts on declared prerequisites. `engine/commands.mjs` derives patterns from completed tasks with stored PASS evidence. Damon note removal can record MANUAL completion via `index.js`, excluded from this learning path. | `test/pdos-domain.test.mjs`, `test/pdos-routes.test.mjs`, `test/pdos-store.test.mjs` and `test/assistant-todos.test.mjs`. A prerequisite does not prove output consumption. MANUAL can be a self-report. |

**Damon scheduling (U08, U15).** Enabling `assistantAutoQueue` snapshots eligible Damon items for review. Pending reviews survive restart. Idle batches contain up to eight unique eligible items. Explicit requests take priority. A snapshot, note text or bare title grants no execution authority. A typed start request must match the current item and project unambiguously. Stop or disable clears pending reviews without undoing work already started.

**Review admission.** The Host saves a pending batch before waking Damon. Only the matching snapshot marker in the session’s own message log confirms admission. Recovery checks that log before waking again. A review can finish without starting any task.

**Attempts and delivery.** The Host records each authorized tool attempt separately before native approval. Even a denied or uncertain attempt can prevent replay. Subagent delegation requires a successful result and matching catalog entry. A project prompt needs a matching request ID in the child’s message log. The explicit desktop handover shares the per-item reservation and skips the Damon review turn. None of these receipts proves completion.

`test/assistant-queue-start.test.mjs` separates 59 backlog reviews from 60 explicitly requested fixture tasks and checks partial batches and restart. `test/browser-assistant-todos.mjs` checks direct handover and native permission paths with a fake model. `test/browser-pdos.mjs` checks that a blocked prefix of 58 tasks does not starve task 59 or an independent project.

**Bounded corrections (U09b).** At autonomy ≥3, `routes/host-routes.mjs` can retry only the failed task when a failed check matches the latest completed executor turn and current acceptance revision. It allows three corrections per task per revision, excluding lease renewals. Uncertain outcomes and exhausted retries go to `WAITING_USER`. Only the route fixture in `test/pdos-routes.test.mjs` demonstrates this behavior and that passing siblings stay untouched. Real runtime behavior remains unverified. Explicit output dependencies, risk-based gates and feeding verified constraints back into planning remain open. Require human approval for destructive or production changes regardless of model confidence.

## Desktop handover trust assumptions

Authenticated same-origin extensions share the desktop user’s authority. The client checks trusted panel and submit events. The Host cannot attest a physical gesture. Its short-lived `scopeToken` binds the displayed item, Damon session and canonical project root to the current Host instance. An authenticated extension can obtain a token and submit it. Keep tokens out of prompts. Read-only restrictions and native tool approval checks still apply.
