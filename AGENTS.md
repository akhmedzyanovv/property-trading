# Project instructions

Guidance for all agents working in this repository.

## Team workflow

- Default entry point is the **orchestrator** agent. Non-trivial work follows the
  pipeline: ba (requirements → architect-ready user stories in
  `wiki/features/`) → architect (owns technical decisions; requirement gaps it
  finds go back to ba via the orchestrator) → developer (implementation) →
  reviewer (validation).
- **ba** owns `wiki/` and `docs/` — only the BA (or the user) writes documentation there. This includes the feature index
  `wiki/features.md` and per-feature user-story pages under `wiki/features/`; a story is developer/architect input only
  once its status is `Ready` (see `.opencode/agents/ba.md` for the story format).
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
- Agent definitions live in `.opencode/agents/*.md`; keep them committed and in sync with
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
