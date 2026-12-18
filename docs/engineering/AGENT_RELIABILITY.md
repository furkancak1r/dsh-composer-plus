# PDOS agent reliability

U07 maps the [article’s eleven principles](https://x.com/i/article/2129562293901889536) to the dsh Host. Implementation paths below start at `src/pdos/`. Tests are relative to the repository root.

| Principle | Implementation and check | Limit or open work |
| --- | --- | --- |
| 1. Define an evaluable contract | `engine/commands.mjs` clears the verdict and increments the acceptance revision when criteria change. `test/pdos-store.test.mjs` checks stale submissions. | Free text can still leave success ambiguous. |
| 2. Make execution observable | `routes/host-routes.mjs` records execution, session and request IDs before sending the prompt. See `test/pdos-routes.test.mjs`. | A request ID alone cannot establish delivery. |
| 3. Separate context, memory, state and history | `routes/host-routes.mjs` builds prompt context from task fields and matching project patterns. `store/pdos-store.mjs` rebuilds task and pattern state from events. See `test/pdos-store.test.mjs`. | A signature match cannot establish that commands still suit the workspace. |
| 4. Bound feedback loops with evidence | `engine/reconciler.mjs` plans bounded starts. `engine/retry.mjs` defines bounded retry delays. See `test/pdos-engine.test.mjs`. | Slot limits do not measure progress. Stall detection and spending limits remain open. |
| 5. Model dependencies | `domain/dag.mjs` detects cycles. Manual and automatic starts in `routes/host-routes.mjs` check prerequisites before and after chat creation. See `test/pdos-domain.test.mjs` and `test/pdos-routes.test.mjs`. | Independent tasks can still write the same files. |
| 6. Return only the failed unit | `engine/commands.mjs` targets verification and transitions by task ID. `domain/state.mjs` defines revision paths. See `test/pdos-domain.test.mjs`. | Shared causes still require review of other tasks. |
| 7. Reconcile before retry | `engine/recovery.mjs` and `routes/host-routes.mjs` reattach live sessions or flag uncertain delivery. A prompt error returns 502 with the session ID and attempts to move a running task to WAITING_USER. See `test/pdos-routes.test.mjs`. | Inspect the linked chat and external effects. To clear the dispatch guard, record FAIL with a failed check tied to the latest execution. The agent must not report running. Missing agent data cannot prove inactivity. |
| 8. Verify independently | `engine/commands.mjs` checks the acceptance revision and latest execution ID. Starting a run clears the previous verdict. Completion needs a stored PASS or a named manual acceptance. See `test/pdos-store.test.mjs`. | Recording checks does not independently run them. |
| 9. Put humans at decision points | `routes/host-routes.mjs` requires autonomy ≥3 for both start paths and routes uncertain outcomes to user review. See `test/pdos-routes.test.mjs`. | Project autonomy gives no artifact-specific approval. |
| 10. Test improvements from experience | `engine/commands.mjs` records learned pattern outcomes and disables poor performers. `test/pdos-store.test.mjs` checks thresholds and replay. | Suggestions still need validation on the current task. |
| 11. Start with a small complete system | `routes/host-routes.mjs` checks running and starting tasks and reserves a slot synchronously before awaiting chat creation. A finally block releases the reservation. See `test/pdos-routes.test.mjs`. | The two-slot reservation is atomic within one Host instance. It provides neither cross-process locking nor exactly-once delivery. |

## Loops and Graphs

[Loops and Graphs](https://x.com/hanakoxbt/status/2091515787366306154) proposes a check inside each task and dependencies between tasks. The production Host implements parts of this design.

| Article concept | Production behavior | Evidence and limits |
| --- | --- | --- |
| Loop gate (U09a, `34422dd3`) | `engine/commands.mjs` rejects duplicate check names, missing `check: name` requirements and contradictory PASS results. Every submitted check must pass for PASS. A command check needs exit code zero. | `test/pdos-store.test.mjs` and `test/pdos-routes.test.mjs` cover verdicts. The Host validates submitted evidence. It neither runs those commands nor infers coverage from prose. |
| Graph and learning | `domain/dag.mjs` and `routes/host-routes.mjs` gate starts on declared prerequisites. `engine/commands.mjs` derives patterns from completed tasks with stored PASS evidence. Damon note removal can record MANUAL completion via `index.js`, excluded from this learning path. | `test/pdos-domain.test.mjs`, `test/pdos-routes.test.mjs`, `test/pdos-store.test.mjs` and `test/assistant-todos.test.mjs`. A prerequisite does not prove output consumption. MANUAL can be a self-report. |

**Damon scheduling (U08).** In `index.js`, default-off `assistantAutoQueue` snapshots eligible backlog on enable and resumes remaining entries after restart. Fresh explicit input takes priority. Idle reviews take up to eight unique eligible agent items, skipping decisions, blocked items and matching PDOS tasks. Stop or disable cancels pending review. Model additions do not recursively extend the snapshot. Review passes IDs only and requires independent confirmation of prior authorization. Note text grants no authority.

**Wake versus delivery.** `test/assistant-queue-start.test.mjs` exercises 59 saved items and checks wake markers and review batches. The Host persists claims before waking, so interruption can skip work. A wake alone proves no delivery. Separately, `test/browser-assistant-todos.mjs` checks three saved items against a fake model, observing the request, tool result and visible note. Neither fixture measures real model latency or proves completion of the backlog.

**Bounded corrections (U09b).** At autonomy ≥3, `routes/host-routes.mjs` can retry only the failed task when a failed check matches the latest completed executor turn and current acceptance revision. It allows three corrections per task per revision, excluding lease renewals. Uncertain outcomes and exhausted retries go to `WAITING_USER`. Only the route fixture in `test/pdos-routes.test.mjs` demonstrates this behavior and that passing siblings stay untouched. Real runtime behavior remains unverified. Explicit output dependencies, risk-based gates and feeding verified constraints back into planning remain open. Require human approval for destructive or production changes regardless of model confidence.

## Desktop handover trust assumptions

Authenticated same-origin extensions share the desktop user’s authority. The client checks trusted panel and submit events. The Host cannot attest a physical gesture. Its short-lived `scopeToken` binds the displayed item, Damon session and canonical project root to the current Host instance. An authenticated extension can obtain a token and submit it. Keep tokens out of prompts. Read-only restrictions and native tool approval checks still apply.
