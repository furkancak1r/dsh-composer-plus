# Compatibility

## dsh versions

| Surface | 0.2.0-rc.2 | 0.2.1-rc.2 | Notes |
| --- | --- | --- | --- |
| Unit/plugin checks (`npm test`, 212 checks) | Node 26.15.1 local | Node 26.15.1 local | CI also runs Node 22. |
| `test/browser-agent-profiles.mjs` | PASS | PASS | Switch off→on, template profile, reload, real `@mention` turn, off. |
| `test/browser-audit-log.mjs` | PASS | PASS | Switch off→on, rule add, reload, real blocked `bash` tool call, filter/export, rule remove, off. |
| `test/browser-merged-worktree-cleanup.mjs` | PASS (earlier U16) | PASS (earlier U16) | Existing evidence in `IMPLEMENTATION_PLAN.md`. |

## Plugin/packaging constraints

- `package.json` ships `src/*.mjs` (new files included by package pattern), `assets/features/*.webp`, locales and docs. No new dependency or native build step.
- `npm run build:locales -- --check` and `npm run build:readme -- --check` are part of `npm test`.
- Client dictionaries: en/zh in `client.js`, 11 locales in `locales/*.json`; all 13 languages include new keys with placeholder parity.
- Tether: no phone route added; `tether/FEATURES.md` has `no` rows explaining desktop-only controls.
- Live copy rule unchanged: whole files of one main commit; `client.js` line 12 id may stay local; `package.json` runtime fields compared both ways.

## Known compatibility limits

- Profile model apply uses existing `usableModel`/`selectChatModel`; when no model resolves, the binding still applies and the hidden profile note records the error.
- Audit export is a desktop browser download (Blob); Tether has no export.
- No test of Windows/Linux desktop paths in this pass; storage code uses Node standard library and mode bits (Windows ignores POSIX modes, as existing features do).
