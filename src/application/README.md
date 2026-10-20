# Application layer

Owns use cases / app services: command intake, turn-lock +
command-ownership whitelist (NFR-5, UI-2, D17), sequencer policy
(rotation, hash collision), log append/replay, snapshot/hash self-heal
(NFR-8, F12). Declares all port interfaces (`CommandTransport`,
`CommandLog`, `StateHasher`, `Clock` — arriving with F1+).

## What belongs here

- Use cases / app services orchestrating domain logic.
- Port interfaces for every external capability (adapters live in
  Infrastructure; the composition root wires them in `src/app/app.config.ts`).

## What must never be here

- Angular, RxJS, WebRTC SDKs, DOM access.
- Imports of anything outside `src/domain` (plus its own files).

## Dependency rule

Dependencies point inward only: Domain ← Application ←
Infrastructure/Presentation (AGENTS.md, adr-0002). This layer imports
only `src/domain`; Infrastructure depends on these ports, never the
reverse. Violations fail `npm run lint` (see `eslint.config.js`).

## Testing

The engine is framework-free (NFR-2): application code is unit-tested in
plain Node with Vitest — no Angular, no browser. Run `npm run test:unit`.
