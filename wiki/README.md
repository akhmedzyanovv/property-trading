# Wiki

Project knowledge base, maintained by the **ba** agent.

This folder doubles as an Obsidian vault (`[[wikilinks]]` style). It stays plain
Markdown, so grep, scripts, and agents work on it unchanged.

Suggested structure (adjust as the project grows):

- `glossary.md` — domain terms and definitions
- `decisions.md` — requirement decisions and their rationale
- `roadmap.md` — Version 2 plan and future versions backlog (source for v3+ planning)
- one page per domain area / feature (`features/fNN-<slug>.md`) — purpose,
  traces, cross-story context and a story table
- one file per user story (`features/stories/us-fNN.M-<slug>.md`) — the
  self-contained story: header lines, user story, context, acceptance
  criteria, testing use cases (`TC-FN.M.K`) and resolutions

Rules: concise pages, `[[wikilinks]]` over duplication (e.g. `[[glossary]]`,
`[[decisions]]`), every fact traceable to a user answer or source.
