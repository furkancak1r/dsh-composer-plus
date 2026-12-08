# PDOS Phase 0 documents

Working documents for the "Personal Development OS" direction of Composer Plus. They are the required Phase 0 outputs (current state, gap analysis, architecture, ADRs, UX, backlog, migration, validation) and are the evidence base for the first implementation increment. Nothing here is shipped behaviour; the `pdos` feature does not exist in the code yet.

| File | Content |
|---|---|
| [00-research.md](00-research.md) | Method, DSH platform facts, external research (ADE landscape, protocols, durable execution, spec-driven development, PKM/HCI) and what is not researched yet |
| [01-current-state.md](01-current-state.md) | Verified inventory of the repository, the Host half, the Client half, Tether, tests and security boundaries |
| [02-gap-analysis.md](02-gap-analysis.md) | 83 requirements from the master prompt mapped to current capability, status, evidence, gap, proposal and priority |
| [03-architecture-proposal.md](03-architecture-proposal.md) | Principles, target logical architecture, modules, domain model, state machine, command/event protocol, reconciler, recovery, storage, routes, security, compatibility, phased roadmap |
| [04-adrs.md](04-adrs.md) | Ten architecture decision records with alternatives and consequences |
| [05-ux-proposal.md](05-ux-proposal.md) | Human-centred rules, information architecture inside existing surfaces, journeys, screens, Tether, open questions |
| [06-implementation-backlog.md](06-implementation-backlog.md) | Epics E1-E10 with small tasks: dependencies, acceptance, verification, risk, priority, size |
| [07-migration-rollback.md](07-migration-rollback.md) | Data inventory, migration steps M0-M7, field ownership, rollback table, compatibility matrix |
| [08-validation-plan.md](08-validation-plan.md) | Baseline, test levels, the master prompt's 26 scenarios mapped, acceptance script, metrics, exit gates, honesty rules |

## Status

Phase 0 documents written on branch `feat/pdos-foundation` (base `origin/main` @ `988101be`, 2026-12-08). ADRs are **Proposed**: the owner must approve them and the first increment before implementation. No product code was changed in this phase.
