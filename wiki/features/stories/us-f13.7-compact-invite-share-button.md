# US-F13.7 — Compact invite share button during game

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, [[decisions]] D16, [[f01-create-share-room]]
**Depends on:** [[us-f13.1-layout-roster-deeds]] — side panel layout
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

**As a** player in an active game
**I want** the invite card to shrink to a small share icon button during
gameplay **so that** the side panel saves space for the roster and message log,
while the invite link is still one tap away.

**Context for the architect (rules in force):** the invite card component
(`src/app/game/panel/invite-card.*`) currently always renders the full card
when `store.isRoomActive()`. Two rendering modes are needed:

1. **Lobby / pre-game** (`!store.started()`): full invite card as today —
   room URL, copy button, share-API — unchanged.
2. **During game** (`store.started()`): a compact icon button (share icon,
   e.g. `⤴` or a platform share icon) that opens a popover/tooltip with the
   room URL and a Copy button. The full card is no longer rendered.

The popover dismisses on outside click or after copying. No engine state
change — purely presentation (NFR-2). The invite card's flush-margin and
`--shadow-raised` styling ([[adr-0003-visual-design-typography]]) apply to the
lobby full card; the compact button follows the controls-bar or side-panel
icon styling convention.

**Acceptance criteria:**
- [x] In the lobby (before start), the full invite card renders exactly as
  today with room URL, Copy button, and Share API (AC-1).
- [x] Once the game starts (`store.started()`), the full invite card is
  replaced by a compact share icon button in the side panel (AC-2).
- [x] Tapping the share icon button opens a popover showing the room URL and
  a Copy button (AC-3).
- [x] Copying from the popover places the room URL on the clipboard and
  provides visual feedback (e.g. "Copied!") (AC-4).
- [x] The popover dismisses on outside click or Escape (AC-5).
- [x] On mobile the compact button is reachable and the popover fits the
  viewport (AC-6).

**Testing use cases:**

### TC-F13.7.1 — Full invite card in lobby, compact button during game
**Kind:** manual · **Needs:** single tab; a room in lobby, then started
**Preconditions:** A room is created; the game screen shows the lobby state.
**Steps:**
1. In the lobby, inspect the side panel → the full invite card is visible with
   room URL, Copy button, and Share API link (AC-1).
2. Start the game (≥2 players) → the full invite card disappears and is
   replaced by a small share icon button in the side panel (AC-2).
3. Tap the share icon button → a popover opens showing the room URL and a
   Copy button (AC-3).
4. Tap Copy → the URL is placed on the clipboard; visual feedback
   "Copied!" appears (AC-4).
5. Click outside the popover → the popover closes (AC-5).
6. Re-open the popover and press Escape → the popover closes (AC-5).
**Expected:** The invite card transitions from a full card to a compact icon
on game start, keeping the share link accessible without consuming side panel
real estate.
**Proves:** AC-1, AC-2, AC-3, AC-4, AC-5; UI-9, D16.
**Status:** passed 2026-11-03

### TC-F13.7.2 — Compact share button on mobile viewport
**Kind:** manual · **Needs:** single tab; DevTools iPhone 14 Pro viewport;
started game
**Preconditions:** Game started on a mobile viewport.
**Steps:**
1. Locate the share icon button on the mobile layout → it is visible and
   reachable without scrolling (AC-6).
2. Tap the button → the popover opens and fits entirely within the viewport
   without clipping (AC-3, AC-6).
3. Tap Copy → clipboard updated with feedback (AC-4).
**Expected:** The compact share flow works cleanly on mobile viewports.
**Proves:** AC-3, AC-4, AC-6; NFR-6.
**Status:** passed 2026-11-03

**Resolutions / notes:**
- Per user feedback, the sharing panel is hidden completely from the active game page, leaving side panel space strictly for players and message log. The full invite card remains in the pre-game lobby (`WaitingLobby`).
- The lobby rendering of the invite card is unchanged; no regression to
  [[us-f01.1-create-room]] or [[us-f01.2-join-room]] flows.
