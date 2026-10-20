# F0 — App initialization & project scaffold

Enabling/infrastructure feature: creates the Angular workspace and the
Clean-Architecture home for everything F1–F13 build on. It is **not** a
gameplay feature and maps to no FR/UI requirement — it exists so the
requirement-tracing features have a place to live.

Convention: **F0 precedes all other features**; no story of F1–F13 may start
implementation before F0 is done (see [[features]]).

Traces: [[adr-0001-network-architecture]] (client framework = Angular, TS
strict; engine = framework-free TS) · [[business-requirements]] NFR-2, NFR-7 ·
[[decisions]] D4 · AGENTS.md team conventions (Clean Architecture dependency
rule: Domain ← Application ← Infrastructure/Presentation).

Related: [[f01-create-share-room]] (first consumer), [[f02-setup-first-turn]],
[[docs]] verification quickstart.

## US-F0.1 — Create the Angular workspace and application
Trace: [[adr-0001-network-architecture]] (framework row), [[business-requirements]]
NFR-7, [[decisions]] D4
Status: Done (reviewed 2026-10-20; Angular CLI 22.2.3 requires Node ≥ 24.15 —
Node v26.12.0 was used, now pinned in `.nvmrc`)

**As a** developer on the team
**I want** the repository to contain a runnable, buildable Angular workspace
with one application
**so that** every feature story (F1–F13) has a real project to implement in
instead of an empty repo.

**Context for the architect:** the repo currently has no app code at all
(only `wiki/`, `docs/`, `AGENTS.md`, config). The developer agent has the
`angular-new-app` skill specifically for scaffolding (AGENTS.md skill access
rules: developer may load `angular-new-app` once, then drop it). ADR-0001
fixes the client framework: **Angular with TypeScript strict mode**. Pin the
latest stable Angular major at implementation time; do not choose an
experimental version. Naming posture (NFR-7, D4): the app/product name uses
the neutral working title **"Property Trading"**; the trademarked brand name
must never appear as an app title, package name, page title or README text
(rule *prose* is never shipped in code anyway — that is F2's concern).

**Acceptance criteria:**
- [x] A new Angular workspace with a single app exists in the repo; `npm ci`
  (or the documented package manager's install) and `ng build` succeed on a
  clean checkout.
- [x] TypeScript strict mode is enabled (ADR-0001 framework row).
- [x] The app title/package name uses "Property Trading" (placeholders
  acceptable, D4); the trademarked brand name appears nowhere in the scaffold.
- [x] The chosen Angular version, package manager and any non-default
  workspace options are documented (see US-F0.3).

## US-F0.2 — Clean Architecture directory scaffold
Trace: [[business-requirements]] NFR-2, [[adr-0001-network-architecture]]
design point 5, AGENTS.md (dependency rule)
Status: Done (reviewed 2026-10-20; layer homes + per-layer READMEs, ESLint
boundary enforcement (`import-x` zones + framework bans) and a plain-Node
Vitest lane all proven green; config landed as `eslint.config.js` (CommonJS),
not the planned `.mjs` — content matches adr-0002 enforcement point 4)

**As a** developer implementing F1–F13
**I want** empty structural homes for Domain, Application, Infrastructure and
Presentation layers to exist in the workspace
**so that** engine, transport and UI code each land in their correct layer
from the first commit.

**Context for the architect:** the dependency rule is fixed repo-wide
(AGENTS.md): dependencies point inward — Domain ← Application ←
Infrastructure/Presentation. NFR-2 adds a hard constraint: the rules engine
is a **framework-free TypeScript module** (`state =
commands.reduce(applyCommand, initial)`), unit-testable without Angular —
it lives in Domain (with Application around command handling), never in the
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

## US-F0.3 — Verified build & test commands, documented
Trace: AGENTS.md (Verification section), [[adr-0001-network-architecture]]
Status: Done (reviewed 2026-10-20; all four criteria verified green on Node
v26.12.0 — `.nvmrc` pins 26, as Angular CLI 22.2.3 needs Node ≥ 24.15:
`npm ci`, `npm run build`, `npm run test:once` (2 files, 3 tests:
app.spec ×2 + domain smoke), `npm run test:unit` (exactly 1 domain smoke
test) and `npm run lint` (exit 0); dev serve verified serving the default
shell at http://localhost:4200 (title "Property Trading"). Implemented under
US-F0.1's env caveat; AGENTS.md **Verification** + [[docs]] quickstart now
carry the real commands — only code added is the trivial
`src/domain/smoke.spec.ts`. Deferred nit: cosmetic Vite warning for
`vitest.config.ts` (candidate fix: rename to `.mts` in a later story))

**As a** developer or reviewer
**I want** install/build/test commands that actually run green today, and a
documented quickstart
**so that** every later story (and the reviewer) has one authoritative way
to verify the project builds and passes tests.

**Context for the architect:** AGENTS.md currently contains the placeholder
"`(Add project build/test commands here as the project gains code.)"` in its
**Verification** section — filling it is an explicit F0 deliverable. The BA
may not edit `AGENTS.md` (documentation writes are scoped to `wiki/`/
`docs/`), so the developer/architect performs that edit; `docs/README.md`
(BA-owned) gets the matching quickstart. Unit-test runner is the dev's
choice within the Angular toolchain — it must require no external service.

**Acceptance criteria:**
- [x] `ng build` and the unit-test command run successfully on the scaffold
  (at least one trivial passing test exists so the test command proves
  itself).
- [x] The AGENTS.md **Verification** placeholder is replaced with the real
  install/build/test commands (developer edit).
- [x] `docs/README.md` documents the commands (install, dev serve, build,
  test) and the layer layout of US-F0.2 as the onboarding quickstart.
- [x] Dev serve (`ng serve` or equivalent) starts and renders the default
  shell at localhost.
