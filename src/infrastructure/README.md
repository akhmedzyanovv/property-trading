# Infrastructure layer

Owns adapters implementing Application ports: the Trystero-style WebRTC
mesh (signaling relay only for SDP), in-memory append-only command log,
state-hash, clock, link parsing (arriving with F1+).

## What belongs here

- Concrete adapters implementing the port interfaces declared in
  `src/application` (`CommandTransport`, `CommandLog`, `StateHasher`,
  `Clock`, …).
- Any external-technology glue (network, browser APIs, hashing).

## What must never be here

- Anything imported by domain/application — this layer depends on their
  ports, never the reverse.
- Framework UI code (components, templates, styles).

## Dependency rule

Dependencies point inward only: Domain ← Application ←
Infrastructure/Presentation (AGENTS.md, adr-0002). Concrete adapters are
named only in the composition root `src/app/app.config.ts`; everything
else depends on the ports. Violations fail `npm run lint`
(see `eslint.config.js`).
