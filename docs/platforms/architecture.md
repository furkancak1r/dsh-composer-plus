# Architecture: one PDOS core, native UX per platform

## 1. Shape

```text
                    +--------------------------+
   Human  --------> |  Native platform surface |   dsh: web/desktop UI + Tether
                    |  (UX stays the platform's)|   OpenCode: Desktop GUI / TUI / mobile
                    +------------+-------------+
                                 |
                    +------------v-------------+
                    |  Composer Plus shared   |   src/pdos/** (this repository)
                    |  PDOS core + policies   |
                    +------------+-------------+
                                 |
              +------------------+------------------+
              |                                     |
   +----------v-----------+              +----------v-----------+
   |  dsh platform adapter |              | OpenCode adapter      |
   |  (index.js, Tether)   |              | (server plugin entry) |
   +----------------------+              +----------------------+
```

The core is a library: it never imports Cordis, dsh internals, OpenCode SDK internals, React, SolidJS or the DOM. Each platform adapter imports the core and the platform's own SDK, never the other adapter.

## 2. Repository mapping (incremental, not a big move)

```text
src/pdos/
  domain/        records, state machine, DAG, refs          (exists; refs added in Phase B)
  store/         event log, snapshot, migration, switch     (exists)
  engine/        commands, leases, reconciler, recovery, retry (exists)
  capabilities/  resolve.mjs: native-first resolution        (added in Phase B)
  adapters/
    contracts/   platform.mjs: the capability contract       (added in Phase B)
    dsh/         platform.mjs: dsh capability descriptor
    opencode/    platform.mjs: OpenCode capability descriptor
  routes/        dsh Host routes                             (exists)
```

The DeepSeek entry points stay where they are: `index.js`, `client.js`, `cordis.patch.yml`, `tether/`. The OpenCode parts will live in their own folder and package (see `implementation-backlog.md`), because OpenCode plugins are npm packages with their own exports.

## 3. What is shared and what is not

Shared (platform-free): the PDOM domain and state machine, command validation, event log and snapshot, leases and recovery decisions, retry policy, capability resolution, session references, memory schemas and retrieval policy, idea ranking/dedupe, git analysis helpers, prompt templates, localisation data.

Not shared: UI components (React for dsh, SolidJS for the OpenCode GUI, terminal for the TUI), the platform SDK calls, the platform's own session/agent loop, storage locations, authentication, mobile access.

## 4. Non-negotiables

- Native platform functionality first; PDOS implements only the gap.
- No new infrastructure: no microservice, external database, broker, daemon, cloud dependency or auth system. One repository, in-process modules.
- Tether stays DeepSeek-only; OpenCode uses its own mobile app.
- No OpenCode fork and no undocumented patches.
- Existing dsh behaviour and data stay compatible.

## 5. Boundaries that keep it honest

- The capability resolver decides ownership before code exists (`adapter-contracts.md`).
- An unsupported capability is explicit (`supported: false`), never simulated.
- A capability claim has a `verified` flag; unverified claims are marked in the matrix and docs.
