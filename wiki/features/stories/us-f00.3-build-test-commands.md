# US-F0.3 — Verified build & test commands, documented

**Feature:** [[f00-app-init]] · **Traces:** AGENTS.md (Verification section), [[adr-0001-network-architecture]]
**Depends on:** [[us-f00.2-clean-architecture-scaffold]] — commands are documented once the layout exists
**Status:** Done (reviewed 2026-10-20; all four criteria verified green on Node v26.12.0 — `.nvmrc` pins 26, as Angular CLI 22.2.3 needs Node ≥ 24.15: `npm ci`, `npm run build`, `npm run test:once` (2 files, 3 tests: app.spec ×2 + domain smoke), `npm run test:unit` (exactly 1 domain smoke test) and `npm run lint` (exit 0); dev serve verified serving the default shell at http://localhost:4200 (title "Property Trading"). Implemented under US-F0.1's env caveat; AGENTS.md **Verification** + [[docs]] quickstart now carry the real commands — only code added is the trivial `src/domain/smoke.spec.ts`. Deferred nit: cosmetic Vite warning for `vitest.config.ts` (candidate fix: rename to `.mts` in a later story)) · **Manual check:** pending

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

**Testing use cases:**

### TC-F0.3.1 — Every documented command runs green on a clean checkout
**Kind:** manual · **Needs:** clean checkout, terminal, Node ≥ 24.15
(`nvm use 26`), port 4200 free, no dev server already running
**Preconditions:** `node_modules` absent (fresh clone) so the install path is
exercised.
**Steps:**
1. Run `npm ci` → install completes without error (AC-1).
2. Run `npm run build` → the build succeeds and output lands in
   `dist/property-trading` (AC-1).
3. Run `npm run test:once` → the Angular shell lane is green, at least one
   trivial test passes (AC-1).
4. Run `npm run test:unit` → the plain-Node engine lane is green (AC-1).
5. Run `npm start`, then open http://localhost:4200 → the default shell
   renders and the page title reads "Property Trading" (AC-4).
6. Open `AGENTS.md` → the **Verification** section carries the real
   install/build/test commands; the `(Add project build/test commands here …)`
   placeholder is gone (AC-2).
7. Open `docs/README.md` → the quickstart lists install, dev serve, build and
   both test commands, plus the ADR-0002 layer layout (AC-3).
**Expected:** every command the docs promise runs green, and the docs match
what the repository actually does — one authoritative verification path for
the reviewer and later stories.
**Proves:** AC-1, AC-2, AC-3, AC-4; NFR-2 (framework-free engine lane).
**Status:** pending
