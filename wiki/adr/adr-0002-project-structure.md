# ADR-0002: Project structure & Clean Architecture layer layout

**Status:** Accepted (2026-10-20)
**Date:** 2026-10-20
**Context:** F0 US-F0.2 ([[f00-app-init]]). adr-0001 fixed the network
architecture (Angular TS-strict client; framework-free deterministic engine)
and the AGENTS.md dependency rule is fixed repo-wide
(Domain ← Application ← Infrastructure/Presentation), but the *concrete*
directory layout that makes the rule mechanically enforcible was not yet
codified. Decided by the architect per the US-F0.2 decision request.
Related: [[adr-0001-network-architecture]], [[decisions]], [[f00-app-init]].

## Decision

1. **Single Angular workspace with one application project** — no monorepo
   and no framework-level library split. The layer rule is enforced at source
   level with ESLint boundary rules, not by package boundaries.
2. **Layer homes** (all under the app source root `src/`):

   | Layer | Path | Owns | Must never contain |
   |---|---|---|---|
   | Domain | `src/domain/` | Entities, value objects, static game data (FR-B1–B3, from F2), the deterministic reducer `state = commands.reduce(applyCommand, initial)` (NFR-2) | Angular, WebRTC/network SDKs, RxJS, DOM, timers, `Date`-based logic |
   | Application | `src/application/` | Use cases / app services: command intake, turn-lock + command-ownership whitelist (NFR-5, UI-2, D17), sequencer policy (rotation, hash collision), log append/replay, snapshot/hash self-heal (NFR-8, F12); declares all port interfaces | Angular, WebRTC SDKs, RxJS, DOM; imports only `src/domain` |
   | Infrastructure | `src/infrastructure/` | Adapters implementing Application ports: Trystero-style WebRTC mesh (signaling relay only for SDP), in-memory append-only command log, state-hash, clock, link parsing | Anything imported by domain/application; framework UI code |
   | Presentation | `src/app/` | The Angular application (standalone components, signals, routing, overlays, state→controls mapping UI-14, animations); **composition root** in `app.config.ts` (injected `InjectionToken` wiring of adapters to ports, no direct adapter imports elsewhere) | Domain/game rules, engine logic, transport logic |

   Presentation intentionally *is* the Angular scaffold home (`src/app/`) so
   that CLI generation works with default settings; `src/domain/`,
   `src/application/` and `src/infrastructure/` are plain-TS sibling folders.
3. **Ports live in Application** (`CommandTransport`, `CommandLog`,
   `StateHasher`, `Clock`); adapters implement them in Infrastructure; the
   composition root is the only place concrete adapters are named. Domain and
   Application remain testable in plain Node/Vitest without Angular or a
   browser (NFR-2).
4. **Enforcement is a check, not a convention** (US-F0.2 acceptance):
   ESLint (`@angular-eslint` + boundary overrides via
   `no-restricted-imports`/boundary plugin) fails lint on inward-dependency
   violations. A deliberate scratch violation is used once during F0 to prove
   the rule fires, then removed and re-verified green.

## Consequences

**Positives:** the dependency rule is automatically detectable, not merely
documented; the engine can be extracted into a standalone package later with
a mechanical move (it is framework-free by construction); `ng generate` and
standard Angular workflows work unmodified; Vitest tests the engine in pure
Node.

**Negatives / accepted trade-offs:** no compile/package-level enforcement for
F0 (lint is weaker than an npm-library boundary — revisit if the engine grows
a second consumer); Application avoids RxJS so Presentation needs a thin
signals adapter over the Application store (one small, explicit seam).

Deferred with owner: none — the lint check ships with F0 US-F0.2 (no
TODO-with-owner remains).

## Traceability

Fixes the code-level layout for [[adr-0001-network-architecture]] (sequencer,
command log, engine, WebRTC transit) and the AGENTS.md Clean-Architecture
rule; recorded against [[features]] F0 and applied by every feature F1–F13.
