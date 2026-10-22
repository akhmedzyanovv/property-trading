# US-F0.2 — Clean Architecture directory scaffold

**Feature:** [[f00-app-init]] · **Traces:** [[business-requirements]] NFR-2, [[adr-0001-network-architecture]] design point 5, AGENTS.md (dependency rule)
**Depends on:** [[us-f00.1-angular-workspace]] — layer homes sit on the workspace
**Status:** Done (reviewed 2026-10-20; layer homes + per-layer READMEs, ESLint boundary enforcement (`import-x` zones + framework bans) and a plain-Node Vitest lane all proven green; config landed as `eslint.config.js` (CommonJS), not the planned `.mjs` — content matches adr-0002 enforcement point 4) · **Manual check:** n/a (fully automated)

**As a** developer implementing F1–F13
**I want** empty structural homes for Domain, Application, Infrastructure and
Presentation layers to exist in the workspace
**so that** engine, transport and UI code each land in their correct layer
from the first commit.

**Context for the architect:** the dependency rule is fixed repo-wide
(AGENTS.md): dependencies point inward — Domain ← Application ←
Infrastructure/Presentation. NFR-2 adds a hard constraint: the rules engine
is a **framework-free TypeScript module** (`state =
commands.reduce(applyCommand, initial)`), unit-testable without Angular — it
lives in Domain (with Application around command handling), never in the
Angular layer. F0 creates the *empty* homes only: no board, deed or card
data modules belong here (that is F2 US-F2.1, FR-B1–B3), no transport code
(F1), no UI beyond the scaffold's default shell.

**Decision request (`adr-0002`, architect-owned):** the *concrete slice
layout* (exact layer directory names/paths, e.g. `src/domain/`,
`src/application/`, `src/infrastructure/`, `src/presentation/` — or a
`projects/` split) is a new architectural choice **not** codified by
adr-0001 or D1–D17. The architect decides it and records it as
`adr-0002-project-structure` before implementation; Clean Architecture
compliance (the rule above) is not negotiable, the naming is. This is a
design-pointer, not a user open question — it does not block F0 from being
`Ready`.

**Acceptance criteria:**
- [x] The workspace contains clearly identified empty homes for domain,
  application, infrastructure and presentation code, laid out as recorded in
  `adr-0002-project-structure`.
- [x] Each layer home carries a short README (or folder doc comment) stating
  the dependency rule and what belongs (and never belongs) in that layer —
  including "engine is framework-free" (NFR-2) in Domain/Application.
- [x] A lint/architecture check or documented review rule exists (or a
  TODO-with-owner is recorded in `adr-0002`) so that inward-dependency
  violations are detectable, not merely conventional.
- [x] No domain/game data is created in F0 (FR-B1–B3 stay with F2).

**Testing use cases:**

### TC-F0.2.1 — n/a (fully automated)
**Kind:** n/a (fully automated) · **Needs:** repo checkout, Node ≥ 24.15
**Reason:** structural story with no runtime behaviour — the empty layer
homes and the inward-dependency enforcement are proven by `npm run lint`
(`import-x` zones + framework bans) and by reviewing the per-layer READMEs;
there is no user-observable journey to script.

**Resolutions / notes:**
- The concrete layout was decided by the architect and recorded as
  [[adr-0002-project-structure]] (Decision log 2026-10-20: single Angular
  app, layers `src/domain`, `src/application`, `src/infrastructure`,
  Presentation = `src/app`; ports in Application, composition root in
  `app.config.ts`). The documented quickstart lives in [[docs]].
