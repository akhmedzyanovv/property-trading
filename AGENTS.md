# Project instructions

Guidance for all agents working in this repository.

## Team workflow

- Default entry point is the **orchestrator** agent. Non-trivial work follows the
  pipeline: ba (requirements → architect-ready user stories in
  `wiki/features/stories/`) → architect (owns technical decisions; requirement
  gaps it finds go back to ba via the orchestrator) → developer (implementation)
  → reviewer (validation) → ba (mark `Done`, refresh testing use cases) →
  orchestrator (hand the manual test list to the user).
- **Bug fixing workflow:**
  - **ba** triages every reported bug: verifies against `wiki/` (specs, ADRs, existing acceptance criteria) and asks clarifying questions to classify:
    1. *Not implemented yet / requirement gap*: author or update a user story in `wiki/features/stories/` and route through standard feature pipeline.
    2. *As designed*: explain the domain rule from the wiki to the user.
    3. *Confirmed bug*: document reproduction steps, expected behavior, affected story/AC, and define a test case (`TC-FN.M.K`).
  - **architect** performs root-cause analysis (RCA): traces the issue through Clean Architecture layers (Domain reducer vs Application vs Infrastructure vs Presentation), preserves the dependency rule, and outputs a fix plan requiring a failing regression test first.
  - **developer** writes a failing regression test reproducing the bug first, then implements the fix per the architect's plan.
  - **reviewer** validates that the bug is fixed, Clean Architecture boundaries are intact, and regression tests pass without side effects.
  - **ba** updates testing use cases / verification status; **orchestrator** hands verification to user.
- **ba** owns `wiki/` and `docs/` — only the BA (or the user) writes documentation there. This includes the feature index
  `wiki/features.md` (both the feature status table and the suggested implementation order / waves table), the per-feature overview pages `wiki/features/fNN-<slug>.md`, and the per-story files
  `wiki/features/stories/us-fNN.M-<slug>.md`. Each story file is self-contained, carries its acceptance criteria **and**
  its testing use cases (`TC-FN.M.K`), and is developer/architect input only once its status is `Ready` (see
  `.agents/agents/ba.md` or `.opencode/agents/ba.md` for the format).
- **Wave table updates:** Whenever a story transitions to `Done` or begins, the BA must update both the feature table and the suggested implementation order (waves) table in `wiki/features.md` to reflect the completed stories and current wave status (e.g. `In progress`, `✅ Done`).
- **Definition of Done:** a story is `Done` only when its acceptance criteria are implemented and reviewed, its testing
  use cases are refreshed with any implementation deltas, and the final TC list has been handed to the user. Until the
  user runs it, the story keeps `Manual check: pending`; the BA records `passed`/`failed` and reopens the story on a
  failure.
- **Commit with user story:** all code, tests, and wiki updates — including acceptance criteria check-offs, marking
  testing use cases as `passed`, and setting `Manual check: passed` — must be included in the commit with the user story
  itself (not split into separate code and trailing docs commits).
- **architect** enforces the Clean Architecture dependency rule; developers must not
  break it: dependencies point inward (Domain ← Application ← Infrastructure/Presentation).

## Conventions

- Markdown documentation lives in `wiki/` (domain knowledge) and `docs/` (guides, how-tos).
- `wiki/` is an Obsidian vault: use `[[wikilinks]]` between pages, keep pages concise,
  and avoid duplicating content that can be linked instead.
- Architecture decisions are recorded as ADRs in `wiki/adr/adr-NNNN-<topic>.md`,
  indexed from `wiki/decisions.md`. Agents must check existing ADRs before
  proposing design changes; when a decision changes, the **ba** agent adds a
  new ADR and updates the old one's status (e.g. Superseded by `adr-NNNN`).
- Agent definitions live in `.agents/agents/*.md` (Antigravity) and `.opencode/agents/*.md` (OpenCode); keep them committed and in sync with
  how the team actually works.
- Skill access is scoped per agent via `skill` permission rules: orchestrator
  and ba have none; architect, developer, and reviewer may load
  `angular-developer`; developer may additionally load `angular-new-app`
  (drop it once the app scaffold exists).

## Verification

Requires Node ≥ 24.15 (Angular CLI 22.2.x). Select it first, e.g.
`nvm use 26` (`.nvmrc` pins the verified major).

- Install: `npm ci`
- Dev serve: `npm start` → http://localhost:4200
- Build: `npm run build`
- Test (Angular shell): `npm run test:once` (one-shot; plain `ng test` watches in interactive terminals)
- Test (engine, plain Node — NFR-2/adr-0002): `npm run test:unit`
- Lint (includes Clean-Architecture boundary check): `npm run lint`
