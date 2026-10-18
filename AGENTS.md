# Project instructions

Guidance for all agents working in this repository.

## Team workflow

- Default entry point is the **orchestrator** agent. Non-trivial work follows the
  pipeline: ba (requirements) → architect (plan) → developer (implementation) → reviewer (validation).
- **ba** owns `wiki/` and `docs/` — only the BA (or the user) writes documentation there.
- **architect** enforces the Clean Architecture dependency rule; developers must not
  break it: dependencies point inward (Domain ← Application ← Infrastructure/Presentation).

## Conventions

- Markdown documentation lives in `wiki/` (domain knowledge) and `docs/` (guides, how-tos).
- Agent definitions live in `.opencode/agents/*.md`; keep them committed and in sync with
  how the team actually works.

## Verification

- (Add project build/test commands here as the project gains code.)
