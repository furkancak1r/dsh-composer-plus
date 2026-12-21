# Decisions (ADR-style, U17/U18)

## D17.1 — Profiles bind by explicit `@name` in a user message

- Context: profiles need to be selectable without adding a new chat creation flow; dsh has no plugin slot for chat profile assignment.
- Decision: a user message whose trimmed text starts with `@name` binds the profile to the root chat; a later `@name` switches it. Hidden `composer-plus-*` messages cannot bind. Subagents inherit the root chat binding. Unknown names are ordinary text.
- Consequence: no accidental binding from text that merely mentions `@name` mid-sentence; task-board assignment/filter remains separate future work. Binding is stored in `agent-profile-bindings.json` and cleared when the switch turns off or the profile is removed.

## D17.2 — Profile memory isolation by scope

- Decision: `none` disables memory tools and prompt section; `profile` uses `memory/profiles/<id>` (own store and scope, no project/global mix); `project` keeps existing project memory behavior.
- Consequence: switching a chat between profiles does not share profile notes; review is skipped for non-project scopes to avoid leaking project context into profile memory.

## D17.3 — Profiles only narrow native permissions

- Decision: tool allowlist and approval policy are enforced at `tools/pre-execute` before approvals; native deny/ask decisions are never loosened; model apply is best-effort with failure shown in the hidden profile note.
- Consequence: profile config cannot grant capabilities dsh would refuse; a profile with `read-only` still allows read/web tools listed in its allowlist.

## D18.1 — Audit log is append-only hash-chained JSONL, never deleted by the plugin

- Decision: per-line SHA-256 chain over payload + previous hash; archives `events.N.jsonl`; rotation at 256 KiB; stop appending at 32 archives (`full:true`) instead of deleting; no delete/clear route/UI; tamper/non-private fails closed and blocks new appends.
- Consequence: disk usage is bounded without data loss; repair/removal is a manual owner action; export still works when integrity fails so evidence can be preserved.

## D18.2 — Audit never stores argument values or message text

- Decision: record `argsHash` (SHA-256) and non-sensitive argument key names only; reasons pass pattern redaction; project basename/chat id/profile/source are recorded for filtering.
- Consequence: some sensitive context (project folder name, paths in reasons) can still appear; documented as a limit. If richer summaries are needed later, they must be redacted allowlist fields, not raw values.

## D18.3 — Policy rules run after native gates and cannot loosen them

- Decision: audit hook wraps `next()`; deny stays deny; ask stays ask unless policy blocks; policy `ask` upgrades allow; policy `allow` never downgrades native ask/deny. First matching pattern rule wins (patterns support `*`/`?`).
- Consequence: built-in Protected files, Blocked commands and native approvals remain authoritative; the policy editor only adds restrictions or keeps allowed calls.

## D18.4 — Audit installed last in `apply()`

- Decision: `installAuditPolicy` runs after all other installs so its `tools/pre-execute` wrapper sees every built-in gate's final decision.
- Consequence: ordering is a maintenance invariant; if another `tools/pre-execute` gate is added after audit installation, audit may miss its decision. Keep audit installation at the end of `apply()` or document ordering.

## D8B.4 — Slack/Telegram channels deferred

- Decision: do not implement 8B.4 in this pass.
- Reason: external credentials and bot/socket infrastructure, new network surface, allowlist/replay/rate-limit/thread-mapping security requirements, and no offline integration harness. Profiles + audit are now available as prerequisites.
- Consequence: feature remains absent; documented in `KNOWN_LIMITATIONS.md` and `ROADMAP.md`; acceptance for channels is not claimed.

## D1 — Modular split of client/index deferred to incremental work

- Decision: new Host features live in `src/*.mjs`, but do not attempt a large `client.js`/`index.js` split in this change.
- Reason: high regression risk in a 7 MB client single-entry bundle; requires dedicated plan, boundary/cycle checks, and browser verification on both dsh RCs.
- Consequence: architecture criterion remains PARTIAL; recorded in `AUDIT.md` and `ROADMAP.md`.
