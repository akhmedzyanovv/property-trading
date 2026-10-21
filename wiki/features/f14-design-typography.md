# F14 — Design system & typography (cross-cutting presentation)

Cross-cutting presentation feature: fixes the visual direction
("Paper / Warm Editorial", [[adr-0003-visual-design-typography]]), serves the
decided self-hosted typography, and applies one depth model across the
existing component CSS. It restyles the *container and flows* F1–F13 render —
it changes no behaviour: all F1–F13 acceptance criteria and the state→controls
mapping ([[f13-game-screen]] US-F13.3) remain normative.

Added 2026-10-21 (design session; user confirmed direction, mono choice and
self-hosting via Q&A — recorded as [[adr-0003-visual-design-typography]]).

Traces: [[adr-0003-visual-design-typography]] · [[business-requirements]]
NFR-2, NFR-4, NFR-7, §5.1 UI-9–UI-14 · [[decisions]] D4, D16 ·
[[f13-game-screen]] (surfaces restyled), [[f12-connection-robustness]]
(offline posture).

Related: [[f13-game-screen]], [[features]], [[decisions]].

## US-F14.1 — Design-token & typography foundation
Trace: [[adr-0003-visual-design-typography]], [[decisions]] D4, D16, NFR-2,
NFR-4, NFR-7, [[f13-game-screen]] US-F13.1
Status: Ready

**As a** player
**I want** the app to render with the decided Paper/Warm Editorial system —
its own self-hosted fonts plus the font-family and shadow tokens defined once
globally, with zero external font requests **so that** the game looks
consistent everywhere and stays fully usable offline.

**Context for the architect:** palette stays as-is in `src/styles.css`
([[adr-0003-visual-design-typography]] — surface/ink/hairline/semantic pairs
and the eight `--group-*` band tokens unchanged, D4). Define in
`src/styles.css` `:root` (global, per the US-F13.1/13.2 token pattern —
anyComponentStyle budgets forbid shared token definitions in component
styles): `--font-display`, `--font-body`, `--font-numeric` and the three
shadow tokens (`--shadow-raised`, `--shadow-overlay`, `--shadow-flat: none`).
Families via npm `@fontsource` packages imported at build time:
Fraunces variable 600–700 (display), Inter 400/500/600 (body — declared
today but never served), IBM Plex Mono 500 (numeric). No Google-Fonts/CDN
link, no runtime font fetch. Presentation-only: the engine, command log and
read models are untouched (NFR-2); all text stays paraphrased (NFR-7).

**Acceptance criteria:**
- [ ] All three families serve self-hosted from build-time `@fontsource`
  imports; no font request leaves the app's own assets (zero external font
  URLs — works with network-dependent font sources unavailable, NFR-4,
  [[f12-connection-robustness]] posture).
- [ ] `--font-display` / `--font-body` / `--font-numeric` and
  `--shadow-raised` / `--shadow-overlay` / `--shadow-flat` are defined once
  in `src/styles.css`; component stylesheets consume tokens only.
- [ ] Imported weights are exactly Fraunces 600/700 (variable), Inter
  400/500/600, IBM Plex Mono 500 — no unscoped weight sets bundled.
- [ ] No behaviour, state or command change: every F1–F13 story's ACs still
  hold unchanged, and UI-14/D16 control semantics are not affected (NFR-2).

## US-F14.2 — Numeric typography: figures in IBM Plex Mono
Trace: [[adr-0003-visual-design-typography]], [[decisions]] D16, NFR-2, NFR-7,
[[f13-game-screen]] (UI-9 roster, UI-11 dice, UI-12 deeds, UI-13 log/toasts),
[[f04-buying-auctions]] (auction/buy amounts)
Status: Ready

**As a** player
**I want** every monetary and stateless figure to render in the mono numeric
face with tabular alignment **so that** balances and amounts are comparable
at a glance and evolving values don't jitter.

**Context for the architect:** the numeric scope is every monetary/figured
readout: roster cash balances (UI-9/D16), Title-Deed card figures (print
price, rent schedule, house/hotel cost, mortgage value — FR-B2, UI-12),
auction current/required bids and buy-offer price (UI-1, FR-E1), the dice
result figures (UI-11 read-out), and message-log/toast amounts (rents,
taxes, GO salary, jail fine, trades — UI-13/D9). All *proportional* text
stays Inter (`--font-body`); display accents — headings, primary buttons,
dice *faces* — use Fraunces (`--font-display`). Typechoice is presentation
only: figures render from engine state exactly as today, no rounding,
formatting or derivation change (NFR-2); deed/log wording stays paraphrased
(NFR-7).

**Acceptance criteria:**
- [ ] Roster cash balances (all players) render in IBM Plex Mono 500 with
  digits column-aligned across rows.
- [ ] Deed card figures (price, rent schedule, house/hotel cost, mortgage
  value) render in mono, per surface.
- [ ] Auction bid amounts and the buy-offer price render in mono.
- [ ] The dice result read-out and every message-log/toast amount render in
  mono with tabular alignment.
- [ ] Buttons/headings/dice faces use Fraunces; all other proportional text
  uses Inter — no third proportional face appears anywhere.
- [ ] No behaviour change: amounts still derive from engine state only
  (NFR-2) and all F1–F13 ACs for those surfaces are unaffected.

## US-F14.3 — Depth model applied across component CSS
Trace: [[adr-0003-visual-design-typography]], [[decisions]] D16, NFR-2, NFR-7,
§5.1 UI-9–UI-14, [[f13-game-screen]] US-F13.1, US-F13.3
Status: Ready

**As a** player
**I want** one consistent depth language — raised cards, floating overlays,
a flat board — **so that** elevation tells me what is part of the base screen
and what floats above it.

**Context for the architect:** restyling only — apply the three shadow tokens
from [[adr-0003-visual-design-typography]] across existing component CSS:
side-panel cards, deed cards, dice and the controls bar carry
`--shadow-raised`; modal overlays, toasts and elevated/dragged elements carry
`--shadow-overlay`; board spaces stay flat (`--shadow-flat` = none), border
only with the `--color-line`/`--color-line-strong` hairlines (D16 flat
vector board, UI-10). Standing rule: an element carrying `--shadow-raised`
must have a visible border; board spaces never carry a shadow. No layout
change, no control/format change — the D16 layout, the mobile collapse
(NFR-6) and the state→controls mapping ([[f13-game-screen]] US-F13.3) are
untouched; this story restyles F1–F13 surfaces without touching their ACs.

**Acceptance criteria:**
- [ ] The three shadow tokens are the only elevation mechanism — no ad-hoc
  box-shadow values outside the tokens in any component stylesheet.
- [ ] Side-panel cards, deed cards, dice and the controls bar render with
  `--shadow-raised`; overlays and toasts with `--shadow-overlay`.
- [ ] Board spaces and the centre well render flat: no shadow, border-only
  (hairline per the current board art).
- [ ] Every element carrying `--shadow-raised` also has a visible border;
  board spaces never carry a shadow.
- [ ] Pixel-level restyling only: no layout, routing, control-state or
  behaviour change; every F1–F13 acceptance criterion remains passing
  (US-F13.3 mapping normative, NFR-2).
