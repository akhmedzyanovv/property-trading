# F14 — Design system & typography (cross-cutting presentation)

Cross-cutting presentation feature: fixes the visual direction
("Paper / Warm Editorial", [[adr-0003-visual-design-typography]]), serves the
decided self-hosted typography, and applies one depth model across the
existing component CSS. It restyles the *container and flows* F1–F13 render —
it changes no behaviour: all F1–F13 acceptance criteria and the state→controls
mapping ([[us-f13.3-state-controls-mapping]]) remain normative.

Added 2026-10-21 (design session; user confirmed direction, mono choice and
self-hosting via Q&A — recorded as [[adr-0003-visual-design-typography]]).

Traces: [[adr-0003-visual-design-typography]] · [[business-requirements]]
NFR-2, NFR-4, NFR-7, §5.1 UI-9–UI-14 · [[decisions]] D4, D16 ·
[[f13-game-screen]] (surfaces restyled), [[f12-connection-robustness]]
(offline posture).

Related: [[f13-game-screen]], [[f15-localization]] (Cyrillic coverage note),
[[features]], [[decisions]].

**Cross-story context:** the feature is a strict three-step restyle and the
order is the dependency:
[[us-f14.1-design-tokens-typography]] lands the self-hosted families and the
global `:root` tokens (family + three shadow tokens), so nothing can be styled
before it exists. [[us-f14.2-numeric-typography]] then spends the families on
the numeric surfaces (roster, deeds, auction/buy amounts, dice result, log and
toast amounts), and [[us-f14.3-depth-model]] spends the shadow tokens across
component CSS. Both consumers are pixel-level: the engine, command log and read
models are untouched (NFR-2), the [[f13-game-screen]] layout/mapping is
normative, and NFR-7 paraphrase/IP posture is unaffected. F14 owns no new
requirement — like F0 it is excluded from the coverage table in [[features]].

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f14.1-design-tokens-typography\|US-F14.1]] | Paper/Warm Editorial kept; Fraunces 600–700 / Inter 400–600 / IBM Plex Mono 500 self-hosted via `@fontsource`; `--font-*` and three shadow tokens defined once in `src/styles.css`; zero external font requests | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f14.2-numeric-typography\|US-F14.2]] | Every monetary/figured readout in mono with tabular alignment (roster, deeds, bids, dice result, log/toast amounts); display accents Fraunces, body Inter; amounts unchanged | Done (reviewed 2026-10-28) | passed 2026-10-28 |
| [[us-f14.3-depth-model\|US-F14.3]] | Three shadow tokens as the only elevation mechanism: raised cards/deed/dice/controls bar, overlay-level modals and toasts, flat board with hairline borders; no layout or behaviour change | Done (reviewed 2026-10-28) | passed 2026-10-28 |
