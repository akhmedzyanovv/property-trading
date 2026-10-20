# Domain layer

The innermost layer. Owns entities, value objects, static game data
(FR-B1–B3, lands in F2) and the deterministic reducer
`state = commands.reduce(applyCommand, initial)` (NFR-2).

## What belongs here

- Entities and value objects.
- Static game data (board, deeds, cards — added in F2, not before).
- The pure reducer `applyCommand(state, command) → state` and its rules.

## What must never be here

- Angular, RxJS, WebRTC/network SDKs, DOM access, timers, or `Date`-based
  logic (inject a `Clock` port instead — ports live in Application).
- Imports of anything outside `src/domain` — this layer imports no sibling
  layer (enforced by lint; see the dependency rule below).

## Dependency rule

Dependencies point inward only: Domain ← Application ←
Infrastructure/Presentation (AGENTS.md, adr-0002). Violations fail
`npm run lint` (see `eslint.config.js`).

## Testing

The engine is framework-free (NFR-2): it is unit-tested in plain
Node with Vitest — no Angular, no browser. Run `npm run test:unit`.
