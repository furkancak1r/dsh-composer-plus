# Adapter contracts

Source: `src/pdos/adapters/contracts/platform.mjs`, `src/pdos/capabilities/resolve.mjs`, `src/pdos/domain/refs.mjs`, tested in `test/pdos-platform.test.mjs`.

## 1. Capability model

An adapter does not expose a giant universal interface. It declares small capabilities, each with an explicit answer:

```js
cap('native' | 'plugin' | 'experimental' | 'none', 'short detail', { verified: true|false })
// -> { supported: boolean, mode, detail, verified }
```

Rules:
- A missing capability is `capabilityOf(adapter, name)` -> `{ supported: false, mode: 'none' }`. Nothing is ever a silent `undefined`.
- `verified: false` means the claim was read from documentation, not checked against a running platform. The matrix keeps that mark.
- A platform descriptor is built with `definePlatform({ id, name, version, capabilities })`; malformed capabilities are refused at construction.

## 2. Native-first resolution

`resolveFeature(featureId, capabilities)` returns:

```js
{ featureId, available, owner, implementation, permissions, limitations, compatibility }
```

The owner order is fixed: `native > shared > adapter > experimental > unsupported`.

- `native`: the platform does it. **Do not implement it.** Example: if OpenCode's native rollback is sufficient, PDOS adds only the evidence record.
- `shared`: platform-free Composer Plus logic (`src/pdos`).
- `adapter`: a platform-specific integration (server plugin API, host route).
- `experimental`: only an unstable official API exists; off by default and documented.
- `unsupported`: cannot be done safely now; the UI explains it instead of hiding it.

`groupByOwner(resolveAll(ids, caps))` groups a whole feature list for a report or the matrix.

## 3. Platform-qualified references

A bare session id is ambiguous across platforms and installations. The domain stores:

```js
{ platform: 'dsh', instanceId: 'mac-1', sessionId: 'ses_abc', workspaceId? }
```

- `refKey(ref)` = `platform:instance:session` - unique across Macs and platforms.
- `normalizeSessionRef(value, { platform, instanceId })` accepts a legacy bare id **only with its context**; it never guesses an instance.
- `migrateSessionIds(task, context)` builds `sessionRefs` from legacy `sessionIds` without touching the old field (no data loss).
- Existing task/project/goal/execution ids are unchanged.

## 4. Adapter rules (each is a test where it is code)

1. Declare actual capabilities; no claim without a source.
2. Explicit unsupported state.
3. Validate inputs at the boundary.
4. Return normalised results; preserve the platform's own error object where possible.
5. Deterministic cleanup (the platform's disposal/cleanup function).
6. Support cancellation (the platform's signal).
7. Respect native authorization; never bypass a permission check.
8. Never import another platform's adapter (checked by reading the sources in the contract test).
9. Never simulate a successful execution.

## 5. What is not here yet

Domain implementations (`sessions`, `execution`, `events`, ...) are only added with a real consumer; the dsh domains are the existing Host code in `index.js` and the OpenCode domains arrive with the OpenCode plugin (Phase C). An empty domain object would be a fake API.
