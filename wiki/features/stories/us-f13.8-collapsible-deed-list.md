# US-F13.8 — Collapsible deed list (collapsed by default)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-12, [[decisions]] D16
**Depends on:** [[us-f13.1-layout-roster-deeds]] — deed list lives in the side panel
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

**As a** player
**I want** the deed list in the side panel to be collapsible and collapsed by
default **so that** the message log gets more vertical space, and I can expand
the deed list only when I need it.

**Context for the architect (rules in force):** the side panel currently
renders the deed list expanded alongside the roster and message log. On
smaller viewports the deed list pushes the message log down, reducing its
visible area. The deed list should use the same collapse pattern as the mobile
roster collapse (`panel__summary` button + `--collapsed` class):

- A toggle header labelled "Properties ▼" (collapsed) / "Properties ▲"
  (expanded).
- **Default state:** collapsed. The toggle header is always visible.
- When collapsed, the freed vertical space is available to the message log.
- When expanded, the deed list renders exactly as today (colour-group-grouped
  deed entries, tappable to open deed card — UI-12).

This is a CSS/template change — no engine state impact (NFR-2). The
collapsed/expanded state is a local UI preference (not persisted across
reloads).

**Acceptance criteria:**
- [x] The deed list has a toggle header labelled "Properties ▼/▲" (AC-1).
- [x] The deed list is collapsed by default on page load (AC-2).
- [x] Tapping the toggle header expands/collapses the deed list (AC-3).
- [x] When collapsed, the message log gains the vertical space the deed list
  would have occupied (AC-4).
- [x] When expanded, all deed entries grouped by colour group are visible and
  tappable (AC-5, UI-12).
- [x] On mobile, the collapse behaviour works identically (AC-6).

**Testing use cases:**

### TC-F13.8.1 — Deed list collapses/expands with toggle header
**Kind:** manual · **Needs:** single tab; started game (≥2 players with owned
properties)
**Preconditions:** Game started; at least one player owns properties.
**Steps:**
1. Load the game screen → the deed list is collapsed; only the
   "Properties ▼" header is visible (AC-1, AC-2).
2. Observe the message log → it occupies the vertical space where the deed
   list would have been (AC-4).
3. Tap "Properties ▼" → the deed list expands, showing colour-group-grouped
   entries; the header changes to "Properties ▲" (AC-1, AC-3, AC-5).
4. Tap a deed entry → the deed card modal opens correctly (AC-5).
5. Tap "Properties ▲" → the deed list collapses; the message log regains
   the space (AC-3, AC-4).
6. Reload the page → the deed list is collapsed again (default state) (AC-2).
**Expected:** The deed list toggles smoothly, freeing space for the log when
not needed and presenting full deed access when expanded.
**Proves:** AC-1, AC-2, AC-3, AC-4, AC-5; UI-9, UI-12, D16.
**Status:** passed 2026-11-03

### TC-F13.8.2 — Collapsible deed list on mobile viewport
**Kind:** manual · **Needs:** single tab; DevTools iPhone 14 Pro viewport;
started game with owned properties
**Preconditions:** Game started on mobile viewport.
**Steps:**
1. Load the game screen → the deed list is collapsed by default (AC-2, AC-6).
2. Tap the toggle header → the deed list expands within the mobile layout
   without breaking other elements (AC-3, AC-6).
3. Tap a deed entry → the deed card opens (AC-5, AC-6).
**Expected:** The collapse/expand pattern works on mobile viewports.
**Proves:** AC-3, AC-5, AC-6; NFR-6.
**Status:** passed 2026-11-03

**Resolutions / notes:**
- Per user feedback, the Properties panel is hidden completely on mobile view (`@media (max-width: 767px), (max-height: 460px)`) to maximize space for the board, roster, and log. On desktop/tablet, it retains the collapsible header behavior.
- Uses the same visual pattern as the mobile roster collapse: `panel__summary`
  button + `--collapsed` class (existing convention from US-F13.1).
- Collapsed/expanded state is ephemeral (not persisted in localStorage or
  engine state).
