# US-F13.10 — Togglable side panel with centre-well player info

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, NFR-6, [[decisions]] D16
**Depends on:** [[us-f13.1-layout-roster-deeds]] — three-region layout
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

**As a** desktop player
**I want** to collapse the side panel for a full-bleed board view, with
essential player info shown in the board's centre well **so that** I can focus
on the board while still seeing who has how much cash.

**Context for the architect (rules in force):** on desktop (≥768 px — the
current mobile breakpoint), a collapse toggle button allows hiding the side
panel entirely. When collapsed:

- The board expands to fill the full viewport width (up to its max
  `inline-size` constraint or wider if appropriate).
- The toggle button remains visible (e.g. a floating icon at the panel's
  former edge or in the controls bar) so the player can bring the panel back.
- The board's **centre well** (currently showing dice + game title) additionally
  displays **simple player info**: each player's name and cash balance. This
  ensures essential game info remains visible even without the side panel's
  roster.

When expanded (default), the layout is unchanged from today's three-region
screen (US-F13.1).

**Mobile behaviour:** on mobile (< 768 px) the current single-column layout
stays. No panel toggle is offered — the side panel content (roster summary,
message log) is already integrated into the mobile layout. This story has no
mobile-layout changes.

No engine state change — purely presentation (NFR-2). The panel
collapsed/expanded state is a local UI preference (not persisted).

**Acceptance criteria:**
- [x] On desktop, a collapse toggle button is visible near the side panel
  (AC-1).
- [x] Clicking the toggle hides the side panel and the board expands to fill
  the available width (AC-2).
- [x] The toggle button remains visible when the panel is collapsed (AC-3).
- [x] Clicking the toggle again restores the side panel to its original layout
  (AC-4).
- [x] When the panel is collapsed, the board's centre well displays player
  names and cash balances for all players (AC-5).
- [x] When the panel is expanded, the centre well reverts to its default
  content (dice + game title) with no player info overlay (AC-6).
- [x] On mobile (< 768 px), no panel toggle button is rendered; the layout
  is unchanged (AC-7).
- [x] Player info in the centre well updates reactively from engine state
  (cash changes reflect immediately) (AC-8).

**Testing use cases:**

### TC-F13.10.1 — Collapse and restore side panel on desktop
**Kind:** manual · **Needs:** single tab; desktop viewport ≥1280 px; started
game (≥2 players)
**Preconditions:** Game started; three-region layout visible.
**Steps:**
1. Locate the collapse toggle button near the side panel → it is visible
   (AC-1).
2. Click the toggle → the side panel slides out of view; the board expands
   to fill the available width (AC-2).
3. The toggle button remains visible on screen (AC-3).
4. Inspect the board's centre well → it now shows all players' names and
   cash balances (AC-5).
5. Click the toggle again → the side panel slides back in; the board returns
   to its previous size; the centre well shows dice + game title only
   (AC-4, AC-6).
**Expected:** The panel toggle switches between focused board view and full
three-region layout seamlessly.
**Proves:** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6; UI-9, D16.
**Status:** passed 2026-11-03

### TC-F13.10.2 — Centre-well player info updates reactively (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; desktop viewport; started
game
**Preconditions:** Tab A has the panel collapsed; centre well shows player
info.
**Steps:**
1. (2 tabs) In tab B, perform an action that changes a player's cash (e.g.
   buy a property or pay rent) → in tab A, the centre-well cash balance
   updates immediately without uncollapsing the panel (AC-5, AC-8).
2. Verify all players' names and updated balances are visible (AC-5, AC-8).
**Expected:** Centre-well player info is a live mirror of engine state.
**Proves:** AC-5, AC-8; NFR-2.
**Status:** passed 2026-11-03

### TC-F13.10.3 — No panel toggle on mobile
**Kind:** manual · **Needs:** single tab; DevTools iPhone 14 Pro viewport;
started game
**Preconditions:** Game started on mobile viewport.
**Steps:**
1. Inspect the game screen layout → no collapse toggle button is present
   (AC-7).
2. The mobile layout (collapsed roster summary, fixed controls bar) is
   unchanged from the pre-story state (AC-7).
**Expected:** Mobile layout is not affected by this story.
**Proves:** AC-7; NFR-6.
**Status:** passed 2026-11-03

**Resolutions / notes:**
- Items 5 (togglable panel) and 6 (centre well player info) from the user's
  design change request are combined into one story because they are tightly
  coupled: the centre-well info exists specifically to compensate for the
  hidden side panel.
- Panel collapsed/expanded state is ephemeral (not persisted).
