# US-F14.3 — Depth model applied across component CSS

**Feature:** [[f14-design-typography]] · **Traces:** [[adr-0003-visual-design-typography]], [[decisions]] D16, NFR-2, NFR-7, §5.1 UI-9–UI-14, [[us-f13.1-layout-roster-deeds]], [[us-f13.3-state-controls-mapping]]
**Depends on:** [[us-f14.1-design-tokens-typography]] — the three shadow tokens must exist
**Status:** Done (reviewed 2026-10-28) · **Manual check:** passed 2026-10-28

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
(NFR-6) and the state→controls mapping ([[us-f13.3-state-controls-mapping]])
are untouched; this story restyles F1–F13 surfaces without touching their ACs.

**Acceptance criteria:**
- [x] The three shadow tokens are the only elevation mechanism — no ad-hoc
  box-shadow values outside the tokens in any component stylesheet.
- [x] Side-panel cards, deed cards, dice and the controls bar render with
  `--shadow-raised`; overlays and toasts with `--shadow-overlay`.
- [x] Board spaces and the centre well render flat: no shadow, border-only
  (hairline per the current board art).
- [x] Every element carrying `--shadow-raised` also has a visible border;
  board spaces never carry a shadow.
- [x] Pixel-level restyling only: no layout, routing, control-state or
  behaviour change; every F1–F13 acceptance criterion remains passing
  (US-F13.3 mapping normative, NFR-2).

**Testing use cases:**

### TC-F14.3.1 — One depth language: raised surfaces, floating overlays, flat board
**Kind:** manual · **Needs:** one tab; a started game with a deed card, a
side-panel card, a toast/overlay situation and the board in view; DevTools
(computed styles)
**Preconditions:** the game screen is rendered with the new depth model.
**Steps:**
1. Look at the board and its centre well → they are flat: no shadow, border
   only, hairlines per the board art (AC-3).
2. Look at the side-panel cards, the deed card, the dice and the controls bar
   → each reads as raised above the paper surface, and each raised element
   also has a visible border (AC-2, AC-4).
3. Open a modal overlay and trigger a toast → both float at the higher
   elevation than the cards beneath them (AC-2).
4. Inspect one raised card and one board space in DevTools → the raised card
   resolves to the raised shadow token with a border, the board space to no
   shadow at all (AC-1, AC-3, AC-4).
**Expected:** elevation is a consistent, readable signal of what belongs to the
base screen and what floats above it.
**Proves:** AC-1, AC-2, AC-3, AC-4; [[adr-0003-visual-design-typography]]
item 4, D16.
**Status:** passed 2026-10-28

### TC-F14.3.2 — Restyle only: no layout, control or mobile-collapse change (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a phone
viewport (360 px) in portrait and landscape
**Preconditions:** both tabs on the game screen; note the three regions and
the active controls before/after the restyle.
**Steps:**
1. (2 tabs) Check the three regions on desktop → board centre, side panel,
   controls bar in the same places as before the restyle (AC-5).
2. Play a turn in both tabs → the same controls are active/disabled with the
   same reasons as the [[us-f13.3-state-controls-mapping]] table (AC-5).
3. Set a 360 px viewport → the board pans, the roster collapses to its
   summary and feed + controls stay fixed, unchanged from before the restyle
   (AC-5).
4. Rotate to landscape → still usable with no clipped or re-flowed regions
   (AC-5).
5. Open an overlay and a deed card on both tabs → they appear in the same
   place and open the same content as before (AC-5).
**Expected:** the depth model adds visual hierarchy without moving a single
control or breakpoint.
**Proves:** AC-5; NFR-2, NFR-6, D16, UI-14.
**Status:** passed 2026-10-28

**Resolutions / notes:**
- *Coverage note — AC-1 is structural:* "the three shadow tokens are the only
  elevation mechanism — no ad-hoc `box-shadow` anywhere" is proven by a
  stylesheet audit (no raw `box-shadow` value outside `src/styles.css`
  tokens), not by a user journey; the journeys cover the visible depth
  hierarchies and the "raised ⇒ bordered / board ⇒ flat" rule.
- Shadow values are illustrative in [[adr-0003-visual-design-typography]]
  ("e.g."); the token *roles* are the requirement, not the pixel values.
