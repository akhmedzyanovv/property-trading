# Docs

Project documentation, maintained by the **ba** agent. Use this folder for
documentation that is not domain knowledge (guides, how-tos, onboarding).
Domain knowledge lives in [`wiki/`](../wiki/README.md).

## Developer quickstart

Requires **Node ≥ 24.15** (Angular CLI 22.2.x). Use `nvm use 26` —
[`.nvmrc`](../.nvmrc) pins the verified Node major.

| Task | Command | Notes |
| --- | --- | --- |
| Install | `npm ci` | package-lock.json is committed |
| Dev serve | `npm start` | → http://localhost:4200 |
| Build (prod) | `npm run build` | output in `dist/property-trading` |
| Unit tests — Angular shell | `npm run test:once` | one-shot; plain `ng test` runs in watch mode |
| Unit tests — engine (plain Node) | `npm run test:unit` | Vitest, plain Node: only `src/domain` + `src/application` |
| Lint + architecture boundary check | `npm run lint` | also enforces the Clean-Architecture dependency rule (see [eslint.config.js](../eslint.config.js)) |

## Layer layout (ADR-0002)

Dependencies point inward: **Domain ← Application ← Infrastructure/Presentation**.
A violation fails `npm run lint` (see [eslint.config.js](../eslint.config.js)).

- `src/domain` — entities, value objects, static game data and the
  deterministic reducer (`state = commands.reduce(applyCommand, initial)`).
  Framework-free: no Angular, no RxJS, no DOM, no timers (NFR-2).
- `src/application` — use cases and command handling; owns the port
  interfaces.
- `src/infrastructure` — adapters implementing the Application ports
  (transport, log, clock).
- `src/app` — Presentation: the Angular app plus the composition root
  (`app.config.ts`), which wires concrete adapters to ports.

See [ADR-0001 — network architecture](../wiki/adr/adr-0001-network-architecture.md)
and [ADR-0002 — project structure](../wiki/adr/adr-0002-project-structure.md).
