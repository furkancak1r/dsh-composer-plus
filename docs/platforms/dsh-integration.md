# DeepSeek Harness integration (existing)

This is the current, working integration. It stays compatible; the multi-platform work must not change it.

## Entry points

- `index.js` - Host half: Cordis plugin `dsh-composer-plus`, injects `connection`, `subprocess`, `sessionQuery`, `sessionController`; registers the `/api/composer-plus.*` routes and hooks.
- `client.js` - client half: one dsh web-client module, React UI through dsh slots.
- `cordis.patch.yml` - inserts the plugin into the dsh composition.
- `tether/` - the iPhone app and its Mac gateway.

## Tether is DeepSeek-specific

Tether (the iPhone app + the Mac gateway inside the dsh Host) remains the DeepSeek mobile story. It is **not** ported to OpenCode and no second mobile gateway is built: OpenCode has its own mobile application and its own remote access. The Tether code stays inside the dsh boundary (`tether/`, `index.js` mobile routes, `PLUS` allowlist).

If a PDOS feature cannot appear in OpenCode's mobile app, that is documented in `feature-matrix.md` instead of building a replacement app.

## What the multi-platform work may change here

- Nothing user-visible without its own approval and test.
- Shared logic may move from `index.js`/`client.js` into `src/pdos/**` (incremental extraction, tests before and after). The dsh entry points and package exports stay.
- New dsh behaviour goes through the existing rules: a feature switch with complete disposal, a Settings screenshot, 13-language texts, docs rows, a Tether parity row and a test in `test:all`.

## Adapter descriptor

`src/pdos/adapters/dsh/platform.mjs` declares dsh's capabilities for the resolver. It contains no implementation: the implementation is the existing Host code. A future refactor may move dsh calls behind `src/pdos/adapters/dsh/`, one capability at a time, with the existing tests as the safety net.
