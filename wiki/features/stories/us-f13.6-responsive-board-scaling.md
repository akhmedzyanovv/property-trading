# US-F13.6 — Responsive board scaling (no scrollbars)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, NFR-6, [[decisions]] D16
**Depends on:** [[us-f13.1-layout-roster-deeds]] · [[us-f13.2-board-token-animation]] — layout regions + board surface
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

**As a** player on any device
**I want** the board to scale down to fit my viewport without scrollbars
**so that** the game is fully playable on small screens without horizontal or
vertical overflow.

**Context for the architect (rules in force):** the board currently applies
`min-inline-size: max-content` in `.board` (`board-surface.css`) and spaces
carry `min-inline-size: 44px; min-block-size: 44px; min-height: 44px`.
Together these force the board to overflow on mobile viewports (verified on
iPhone 14 Pro — 393 px). The board already has `inline-size: min(100%, 44rem)`
and `aspect-ratio: 1`, which should let it shrink naturally.

**Remove** `min-inline-size: max-content` from `.board` globally — not just on
mobile. Remove or reduce the space `min-*` constraints so the board can scale
below 44 px per space. The viewport should never produce scrollbars: the board
fits the available space, spaces scale proportionally. The `.view` overflow
should be `hidden` (or the board should simply never exceed the viewport).
This is a CSS-only change with no engine or state impact (NFR-2 preserved).

**Acceptance criteria:**
- [x] The `.board` element has no `min-inline-size: max-content` rule (AC-1).
- [x] Board spaces have no fixed `min-*` constraints that prevent the board
  from shrinking below their natural size (AC-2).
- [x] On an iPhone 14 Pro viewport (393 × 852 px portrait) the board fits
  within the viewport with no horizontal or vertical scrollbar (AC-3).
- [x] On a desktop viewport (≥1280 px) the board renders at its max size
  (`44rem`) with no visual regression from the current layout (AC-4).
- [x] No `overflow: auto` or `overflow: scroll` is applied to any ancestor of
  the board that would produce scrollbars when the board scales (AC-5).
- [x] All board spaces remain tappable and deed views open correctly at the
  scaled-down size (AC-6).

**Testing use cases:**

### TC-F13.6.1 — Board scales to fit mobile viewport without scrollbars
**Kind:** manual · **Needs:** single tab; DevTools device simulation
**Preconditions:** Game started, board rendered on the game screen.
**Steps:**
1. Set DevTools to iPhone 14 Pro (393 × 852 px portrait) → the board fits
   entirely within the visible viewport; no horizontal or vertical scrollbar
   appears (AC-3, AC-5).
2. Inspect `.board` in DevTools → confirm `min-inline-size: max-content` is
   absent (AC-1).
3. Inspect any board space element → confirm no `min-inline-size`, `min-block-size`,
   or `min-height` constraint prevents scaling below 44 px (AC-2).
4. Tap a corner space and an edge space → deed card modal opens correctly
   for both (AC-6).
5. Set DevTools to iPhone SE (375 × 667 px) → the board still fits with no
   scrollbars and all spaces remain tappable (AC-3, AC-6).
**Expected:** The board scales down proportionally to fit any mobile viewport
without producing scrollbars or losing interactivity.
**Proves:** AC-1, AC-2, AC-3, AC-5, AC-6; UI-9, NFR-6, D16(8).
**Status:** passed 2026-11-03

### TC-F13.6.2 — Desktop board renders at max size with no regression
**Kind:** manual · **Needs:** single tab; desktop viewport ≥1280 px
**Preconditions:** Game started, board rendered.
**Steps:**
1. Open the game screen at 1440 px width → the board renders at its maximum
   size (`44rem`) with the side panel visible alongside (AC-4).
2. Visually compare the board to the current layout → no spaces are
   misaligned, clipped, or collapsed; ownership marks, buildings, and token
   positions are intact (AC-4).
3. Resize the window down to 1024 px → the board shrinks gracefully without
   scrollbars appearing (AC-3, AC-5).
**Expected:** Desktop layout is visually identical to the pre-change state at
large viewports and degrades smoothly on resize.
**Proves:** AC-4, AC-5; UI-9.
**Status:** passed 2026-11-03

**Resolutions / notes:**
- This story supersedes the `min-inline-size: max-content` fix added in
  TC-F13.1.7's bug-fix note (2026-10-28). That fix helped iPhone 14 Pro
  containment but the user confirmed scrollbars still appear on mobile. The
  global removal is the confirmed direction.
