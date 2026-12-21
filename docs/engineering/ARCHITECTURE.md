# Architecture

## Runtime split

- **Client half (`client.js`)**: dsh plugin UI. Registers features with `feature(id, setup)`; each feature owns its listeners/observers/DOM and must remove them when switched off. Settings rows come from `FEATURES`, `CATEGORIES`, `SHOT_OF`, `SHOTS`, `OFF_BY_DEFAULT` and Host switch stores (`createMobile`/`createJobSwitch`/`createAgentProfiles`/`createAuditLog`). Language dictionaries: `en`/`zh` in `client.js`, 11 more in `locales/*.json`, embedded by `npm run build:locales`.
- **Host half (`index.js` + `src/*.mjs`)**: registers `ctx.connection.fetch` routes under `/api/composer-plus.*`, `ctx.on('agent/pre-step')` and `ctx.on('tools/pre-execute')` gates, `ctx.inject` prompt sections/tools, and file storage under `DSH_HOME/storages/dsh-composer-plus/`. Host switches are desktop-authenticated (`desktop(ctx, request)`: same-origin, peer-admitted, JSON POST origin check, no `x-composer-plus-via`), so Tether/remote computers cannot toggle them.
- **Tether**: `tether/` iPhone app + gateway. Every feature has a row in `tether/FEATURES.md`; Host switch routes are not in `PLUS` and are unavailable through the phone.

## New modules (U17/U18)

- `src/agent-profiles.mjs`: `installAgentProfiles(ctx, home, { applyModel, audit })`. State: `agent-profiles.json` (`{on, profiles, checksum}`) and `agent-profile-bindings.json` (`{bindings, checksum}`), both 0600 private atomic writes, checksummed; damaged/tampered storage fails closed (503). Binds root chat id from a user message that starts with `@name` (ignores hidden `composer-plus-*` messages and unknown names); subagents resolve their root binding. Injects `composer-plus:agent-profiles` prompt section; enforces tool allowlist and approval policy at `tools/pre-execute` before approvals; optional `provider/model` applied with existing `usableModel`/`selectChatModel`; audit events `profile.add/update/remove/bind/switch`; route `/api/composer-plus.agent-profiles`.
- `src/audit-policy.mjs`: `installAuditPolicy(ctx, home, { profileOf, maxActive, maxArchives })`. State: `audit.json` (`{on, rules, checksum}`) private/checksummed; log under `audit/events.jsonl` plus `events.N.jsonl` archives, each line `{seq, ts, type, tool, decision, approver, project, chat, profile, argsHash, argsKeys, reason, source, prev, hash}` with SHA-256 chain. Verifies the whole chain on load/view; broken chain or non-private file sets `integrity: false` and refuses new appends. Rotation renames active file, never deletes; archive cap stops appends with `full: true`. Tool hook wraps `next()`, records final decision, applies first matching policy rule only when downstream is not deny; `block` can deny, `ask` can upgrade allow, `allow` never downgrades native ask/deny. Route `/api/composer-plus.audit-log` (GET view/export, POST switch/rules; no delete action).
- `installMemory` now accepts `profileOf(agent)`: profile `memoryScope: 'none'` disables memory tools and section; `'profile'` uses an isolated store under `memory/profiles/<id>` and never mixes project memory; `'project'` keeps the existing project memory. Memory review is skipped for non-project profile scopes.
- `index.js` wires profiles before memory and installs audit **last** in `apply()` so its `tools/pre-execute` wrapper is outermost and sees every built-in gate's final decision. Profile audit events flow through `audit.record`.

## Storage conventions

- Private directories 0700, files 0600, atomic `write tmp + rename`, single hard link, no symlink follow (`O_NOFOLLOW | O_NONBLOCK`) on read. Checksums protect profile and audit state; audit log itself is hash-chained.
- No new network ports, no timers/polling in U17/U18; both features default off and do nothing when off except serve their switch route.

## Known architectural debt

- `client.js` (~7.2 MB) and `index.js` (~1.45 MB) are still monolithic; the new modules reduce Host growth only. Splitting them safely needs a dedicated incremental plan and bundle/plugin compatibility checks.
- Diagnostics are spread across feature logs/status panels rather than a single diagnostics service.
