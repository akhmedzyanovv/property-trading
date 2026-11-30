# US-F13.16 — Board tile ergonomics, right-edge alignment & snackbar retirement

**Feature:** [[f13-game-screen]] · **Traces:** UI-10, UI-13, FR-B1, FR-H1, NFR-2, NFR-6, NFR-7, NFR-9, [[decisions]] D16, D19, D43, D44
**Depends on:** [[us-f13.2-board-token-animation]], [[us-f13.4-notifications-messages]], [[us-f13.11-app-shell-restructuring]], [[us-f13.12-centre-board-viewport]]
**Status:** Done (reviewed 2026-11-30) · **Manual check:** passed 2026-11-30

**As a** player
**I want** snackbar/toast popups retired, non-street special board tiles rendered cleanly with larger distinct icons (and printed tax amounts only on tax spaces), and the right column of board tiles aligned flush to the right edge of the board
**so that** the board is visually balanced and legible without redundant floating notifications obscuring the screen.

---

## Context for the architect (rules in force)

Three targeted UI/layout refinements confirmed by user decisions ([[decisions]] D44, 2026-11-30) following Wave 6:

1. **Retire all `<app-toasts />` snackbar notifications (amends UI-13, D16(3), [[us-f13.4-notifications-messages]]):**
   - With the persistent elastic action feed (`<app-message-log />`, [[us-f13.14-elastic-action-feed]]), center mint stage HUD & inline buy/decline deed card ([[us-f13.12-centre-board-viewport]]), controls bar status line + `Accept`/`Reject` actions ([[us-f13.3-state-controls-mapping]], [[us-f13.15-ergonomic-controls-bar]]), and auto-opened modal overlays (`auction`, `jail`, `settlement`, `insolvency`), transient toast/snackbar bubbles are redundant.
   - **Required behaviour:** Remove `<app-toasts />` and all toast queue/emission logic (`TOASTABLE_KINDS`, `onSituation` toast push, expiry timers) completely — both informational toasts (`rent`, `tax`, `card`, `salary`, `jail`) and actionable toasts (`buy-offer`, `auction`, `trade`, `settlement`, `jail`, `insolvency`).
   - **Preserved behaviour:** `GameEventsService` (or its overlay-sync successor) MUST continue auto-opening/closing situation overlays via `SituationOverlayService` (`auction` on all peers; `jail`, `settlement`, `insolvency` on actionable transitions; closing `buy-offer`/`trade`/`settlement`/`insolvency`/`auction` when resolved). The persistent message log (`FR-F6` rent notification, `BLOCKED` tags per D13/A2) and controls bar status line remain unchanged. Clean up unused `toast.*` catalog entries if no longer referenced (keep `messages.en.ts` / `TranslateService` type-clean per [[adr-0004-i18n-strategy]]).

2. **Icon-only special tiles with larger distinct icons & hover tooltips (amends UI-10, [[us-f13.2-board-token-animation]]):**
   - Applies to the 10 non-street special edge spaces ([[decisions]] D19, `BOARD_SPACES`):
     - **Chance** (`7`, `22`, `36`)
     - **Community Chest** (`2`, `17`, `33`)
     - **Income Tax** (`4`, `TAX_AMOUNTS.incomeTax` = `£200`)
     - **Luxury Tax** (`38`, `TAX_AMOUNTS.luxuryTax` = `£100`)
     - **Electric Company** (`12`)
     - **Waterworks** (`28`)
   - **Unchanged spaces:** Colour-group Sites (22 spaces), **Stations** (`5`, `15`, `25`, `35`), and **Corner spaces** (`0` GO, `10` Jail / Just Visiting, `20` Free Parking, `30` Go To Jail) keep their visible `.space__name` labels (and `.space__band` where applicable).
   - **Visual rules for the 10 target tiles:**
     - Hide/omit visible `.space__name` text on the tile face.
     - Hide/omit the grey top `.space__band` on these 10 spaces so the artwork centers cleanly in the tile body.
     - Enlarge the centered SVG icon significantly compared to regular tiles (responsive scaling via `cqi`/viewport units without clipping tokens or mortgaged markers).
     - **Distinct icons:** Electric Company (`12`) keeps an electricity/lightning icon; Waterworks (`28`) gets a distinct water icon (e.g., water droplet or tap); Income Tax (`4`) and Luxury Tax (`38`) each get a distinct tax icon (e.g., coins/receipt vs. ring/gem).
     - **Tax amounts visible:** Income Tax (`4`) displays `£200` (`formatGBP(TAX_AMOUNTS.incomeTax)`) and Luxury Tax (`38`) displays `£100` (`formatGBP(TAX_AMOUNTS.luxuryTax)`) in `IBM Plex Mono` (`var(--font-numeric)`), with no space name text.
     - **Accessibility & i18n (NFR-9, [[adr-0004-i18n-strategy]]):** Keep full localized `aria-label` (including mortgaged suffix when mortgaged on Utilities) AND add a native HTML `title` tooltip displaying the localized space name on hover. Tapping Electric Company / Waterworks still opens its Title Deed card with full localized name in the center stage (UI-12).

3. **Right-column board tiles flush to the outer right border (amends UI-10, [[us-f13.2-board-token-animation]], notes in [[us-f13.12-centre-board-viewport]]):**
   - Currently in the 13×13 CSS grid (`BOARD_GRID = 13`, 2×2 corners), top (`21–29` at `row: 1`), left (`11–19` at `col: 1`), and bottom (`1–9` at `row: 13`) edge tiles sit on the outermost grid tracks, whereas the right column (`31–39`) sits at `col: 12` (`BOARD_GRID - CORNER_SIZE + 1`), leaving `col: 13` empty along the right board edge.
   - **Required geometry:** Place spaces `31–39` at `col: 13` (`col: BOARD_GRID`, `rowSpan: 1, colSpan: 1`) so all four perimeter sides align flush with the outer border of the 13×13 board, symmetric with top, left, and bottom.
   - Token anchors (`spaceCentre` / `tokenAnchor`) derive from `spaceRect(id)` and must follow the updated `col: 13` coordinates cleanly; `.centre-well` (`grid-area: 3 / 3 / span 9 / span 9`, `inset: calc(200% / 13)`) stays clean without overlapping any perimeter spaces (architect to confirm whether any CSS/well adjustments are needed).

4. **Clean Architecture & Constraints (NFR-2, NFR-3, NFR-7):**
   - Presentation-layer and board-layout geometry changes only (`src/app/`). Zero engine, command log, or domain rule changes.

---

## Acceptance criteria

- [x] `<app-toasts />` and all toast/snackbar notifications (informational and actionable, including incoming trade offers) are completely removed from the game screen; no toast container or floating snackbar appears during play (AC-1).
- [x] Auto-opening/closing of situation overlays (`auction`, `jail`, `settlement`, `insolvency`), persistent `<app-message-log />` entries (including `FR-F6` rent notifications and `BLOCKED` tags), center-stage buy/decline cards, and controls bar status/trade actions continue working unchanged (AC-2).
- [x] Chance (`7`, `22`, `36`), Community Chest (`2`, `17`, `33`), Income Tax (`4`), Luxury Tax (`38`), Electric Company (`12`), and Waterworks (`28`) omit visible `.space__name` text and `.space__band`, and display enlarged centered SVG icons (AC-3).
- [x] Electric Company (`12`) and Waterworks (`28`) display visually distinct icons (lightning vs. water); Income Tax (`4`) and Luxury Tax (`38`) display distinct tax icons alongside their printed amounts `£200` and `£100` in tabular numeric font (`--font-numeric`) (AC-4).
- [x] Stations (`5`, `15`, `25`, `35`) and Corner spaces (`0`, `10`, `20`, `30`) retain their visible names; all 10 icon-only spaces preserve localized `aria-label` (with mortgaged state for Utilities) and expose a localized hover `title` tooltip, and Utilities still open their named Title Deed card in the center stage when tapped (AC-5).
- [x] On the 13×13 board grid, right-column spaces `31–39` render at `col: 13` (`BOARD_GRID`), flush with the outer right border of the board and aligned symmetrically with top (`row: 1`), left (`col: 1`), and bottom (`row: 13`) edges, with token anchors centered on `col: 13` and zero overlap with `.centre-well` or corner spaces `0` and `30` (AC-6).
- [x] All unit tests, Clean Architecture lint checks, and production build pass with zero hard-coded un-cataloged user strings (NFR-9) and zero engine changes (NFR-2) (AC-7).

---

## Testing use cases

### TC-F13.16.1 — No snackbar/toast popups appear; overlays, center stage, log, and controls bar still drive all flows (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with an unowned property, an owned property (for rent), a Chance/Tax space, a tradeable property, and a jail/debt trigger
**Preconditions:** Both tabs on the game screen.
**Steps:**
1. (2 tabs) Player A rolls and lands on an unowned property → center mint stage shows the deed card with `Buy`/`Decline`; no toast/snackbar popup appears anywhere on screen (AC-1, AC-2).
2. A declines → the Auction modal auto-opens on both tabs; no toast popup appears (AC-1, AC-2).
3. Trigger a rent payment, tax payment, GO salary, and card draw → every event records in the persistent action feed (`<app-message-log />`), and zero floating toast bubbles appear on either tab (AC-1, AC-2).
4. (2 tabs) Player B sends a trade offer to A → A sees the trade entry in the log and `Accept`/`Reject` buttons in the controls bar (while B sees the waiting status text), with no snackbar popup (AC-1, AC-2).
5. Trigger Jail turn start and/or Debt escalation → the Jail / Settlement / Insolvency modal still auto-opens for the involved player without any toast popup (AC-1, AC-2).
**Expected:** Zero snackbar/toast notifications appear in any flow, while logs, center stage, controls bar, and auto-opened modals keep every game flow clear and actionable.
**Proves:** AC-1, AC-2; UI-13, D44.
**Status:** passed 2026-11-30

### TC-F13.16.2 — Special non-street tiles show enlarged distinct icons, tax amounts only on taxes, tooltips, and unchanged Stations/Corners
**Kind:** manual · **Needs:** single tab; started game on desktop (1440 × 900 px) and mobile (393 × 852 px) viewports; one Utility mortgaged to verify mortgaged state
**Preconditions:** Game started and board visible.
**Steps:**
1. Inspect Chance (`7`, `22`, `36`) and Community Chest (`2`, `17`, `33`) tiles → no `.space__name` text and no grey `.space__band` appear; enlarged centered icons fill the tiles cleanly (AC-3).
2. Inspect Electric Company (`12`) and Waterworks (`28`) → no visible name text or top band; Electric Company shows a lightning icon and Waterworks shows a distinct water icon (AC-3, AC-4).
3. Inspect Income Tax (`4`) and Luxury Tax (`38`) → no name text ("Income Tax" / "Luxury Tax") and no grey top band; each shows a distinct enlarged tax icon with `£200` on space 4 and `£100` on space 38 (AC-3, AC-4).
4. Hover over icon-only tiles (Chance, Chest, Taxes, Utilities) → native `title` tooltip shows the localized space name; tap Electric Company / Waterworks → center stage opens the Title Deed card with full name and price `£150` (AC-5).
5. Inspect Stations (`5`, `15`, `25`, `35`) and Corners (`0`, `10`, `20`, `30`) → all keep their visible names as before; mortgage a Utility → mortgaged overlay/grayscale state and `aria-label` reflect mortgaged status cleanly (AC-5).
6. Repeat visual check on mobile viewport (393 × 852 px) → enlarged icons and `£200`/`£100` tax figures fit cleanly with no clipping or overflow (AC-3, AC-4).
**Expected:** Special non-street tiles are crisp, icon-led, and immediately distinguishable at a glance while preserving accessibility, tooltips, and deed inspection.
**Proves:** AC-3, AC-4, AC-5; UI-10, FR-B1, FR-H1, NFR-9, D44.
**Status:** passed 2026-11-30

### TC-F13.16.3 — Right column of board tiles aligns flush to the right edge of the board
**Kind:** manual · **Needs:** single tab; desktop (1440 × 900 px) and mobile (393 × 852 px) viewports; a player token moved onto spaces `31–39`
**Preconditions:** Game started, board visible.
**Steps:**
1. Inspect all four sides of the board on desktop and mobile → top (`21–29`), left (`11–19`), bottom (`1–9`), and right (`31–39`) edge columns/rows all sit flush against the outer border of the board, with zero empty outer gap to the right of spaces `31–39` (AC-6).
2. Inspect corners `30` (Go To Jail) and `0` (GO) alongside spaces `31–39` → spaces `31–39` align flush with the outer right edge of corners `30` and `0` and do not overlap `.centre-well` or the corners (AC-6).
3. Move a token onto a right-column space (e.g., `34` Gucci or `39` Apple) → the token centers accurately over the tile at `col: 13` (AC-6).
**Expected:** All four perimeter tracks of the board sit symmetrically along the outer board edges.
**Proves:** AC-6; UI-10, NFR-6, D44.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **User confirmations (2026-11-30, [[decisions]] D44):**
  - All `<app-toasts />` snackbars retired (no exceptions for trade offers or informational events); overlay auto-open, persistent feed, center stage, and controls bar remain active.
  - Distinct icons required for Electric Company vs. Waterworks and Income Tax vs. Luxury Tax; tax amounts `£200` / `£100` remain visible on tax tiles; grey `.space__band` hidden on the 10 icon-only spaces; `aria-label` + hover `title` tooltip included; Stations and Corners retain names.
  - Right column (`31–39`) moves from `col: 12` to `col: 13` (`BOARD_GRID`) as `1×1` tiles, matching top/left/bottom outer-edge alignment.
- **Wave placement:** Authored under Wave 7 in [[features]], leaving Wave 6 (`US-F13.11`–`US-F13.15`) unmodified for its pending manual verification.
- **Implementation & review close-out (2026-11-30, reviewer APPROVE):**
  - Verified green after final edit: `npm run test:unit` (68 files / 756 tests), `npm run test:once` (100 files / 1044 tests), `npm run lint` (passed), and `npm run build` (succeeded; `board-surface.css` 6.94 kB warning vs 4 kB threshold, under 8 kB error limit).
  - **Icons implemented:** Electric Company (`12`) keeps lightning (`data-icon="electric"`), Waterworks (`28`) uses water droplet SVG (`data-icon="water"`), Income Tax (`4`) keeps stacked coins (`data-icon="income-tax"`), Luxury Tax (`38`) uses diamond/gem SVG (`data-icon="luxury-tax"`).
  - **Deltas:**
    1. Updated `src/app/game/overlays/jail/jail.component.html` close button `aria-label` from `'toast.dismiss'` to `'overlay.close'` so all `toast.*` keys in `messages.en.ts` could be removed cleanly.
    2. Updated `TC-F13.16.1` step 4 to reflect `deriveControls` behaviour on incoming trade offers: recipient A receives `Accept`/`Reject` buttons (`status: null`) while proposer B sees the `trade-waiting` status text.
