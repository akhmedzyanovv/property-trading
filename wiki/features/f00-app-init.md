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

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f00.1-angular-workspace\|US-F0.1]] | Angular workspace with one app, TS strict, neutral "Property Trading" naming | Done | n/a (fully automated) |
| [[us-f00.2-clean-architecture-scaffold\|US-F0.2]] | Empty Domain/Application/Infrastructure/Presentation homes + per-layer READMEs + enforceable boundary check | Done | n/a (fully automated) |
| [[us-f00.3-build-test-commands\|US-F0.3]] | Install/build/test commands that run green, documented as the onboarding quickstart | Done | pending |
