# US-F0.1 — Create the Angular workspace and application

**Feature:** [[f00-app-init]] · **Traces:** [[adr-0001-network-architecture]] (framework row), [[business-requirements]] NFR-7, [[decisions]] D4
**Depends on:** — (root story; see the story-dependency table in [[features]])
**Status:** Done (reviewed 2026-10-20; Angular CLI 22.2.3 requires Node ≥ 24.15 — Node v26.12.0 was used, now pinned in `.nvmrc`) · **Manual check:** n/a (fully automated)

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

**Testing use cases:**

### TC-F0.1.1 — n/a (fully automated)
**Kind:** n/a (fully automated) · **Needs:** clean checkout, Node ≥ 24.15
(`nvm use 26`)
**Reason:** scaffold-only story — the workspace is proven by `npm ci` +
`npm run build` on a clean checkout, by the TypeScript strict flag and by a
name grep for the trademarked brand; nothing is end-user-observable, so no
manual journey is authored.
