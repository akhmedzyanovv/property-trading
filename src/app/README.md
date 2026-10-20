# Presentation layer (Angular application)

Owns the Angular application: standalone components, signals, routing,
overlays, state→controls mapping (UI-14), animations.

## What belongs here

- Standalone Angular components, templates, styles.
- Routing, overlays, animations.
- The **composition root** `app.config.ts`: injected `InjectionToken`
  wiring of Infrastructure adapters to Application ports. This is the
  only file allowed to name concrete adapters.

## What must never be here

- Domain/game rules, engine logic, transport logic.

## Dependency rule

Dependencies point inward only: Domain ← Application ←
Infrastructure/Presentation (AGENTS.md, adr-0002). This layer may import
all three inner layers; none of them may import it. Violations fail
`npm run lint` (see `eslint.config.js`).
