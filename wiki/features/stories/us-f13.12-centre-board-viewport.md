# US-F13.12 — Center board viewport (Center mint square deed & dice HUD)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-10, UI-12, UI-14, NFR-6, NFR-7, [[decisions]] D16, [[adr-0003-visual-design-typography]]
**Depends on:** [[us-f13.11-app-shell-restructuring]], [[us-f13.2-board-token-animation]]
**Status:** Done (reviewed 2026-11-08)
**Manual check:** passed 2026-11-30

**As a** player
**I want** the center of the board (`.centre-well`) to feature a styled mint stage with an integrated turn/dice HUD pill and dynamic deed inspection/purchase viewport
**so that** I can immediately see whose turn it is, view dice roll totals, and inspect property deeds or execute land purchases directly in context without modal dialogs obscuring the board.

---

## Context for the architect (rules in force)

Previously, the center well (`board-surface.html`, US-F13.2 / US-F13.10) functioned either as an empty beige space, a basic dice display, or an experimental desktop player list. Property deed cards opened in a detached modal dialog (`<app-deed-card>`, US-F13.1), blocking view of the board spaces.

This story transforms `.centre-well` into a rich, permanent **center board stage**:
1. **Outer sand ring framing:** Sand-colored margin (~9% to 14% inset/padding) framing the center well to separate perimeter spaces from the inner action stage.
2. **Inner mint stage (`#CBE0D3`):** High-density flex-column container providing background contrast and visual warmth.
3. **Top Pill HUD:** A unified status pill pinned at the top of the mint stage:
   - *Left:* Active player turn badge ("Player A's Turn" / "Your Turn") with player's colored token mark.
   - *Right:* Grouped dice badge: individual dice faces `[2][6]` and numeric sum `= 8` in IBM Plex Mono 500 tabular figures.
4. **Center Body (Dual Mode):**
   - *Idle State:* When no deed is active, renders an elegant editorial watermark ("Property Trading" in `#76897D` / `#6D8275`, Fraunces serif, subtle opacity).
   - *Active Deed State:* When a player clicks any property space or lands on an unowned property:
     - Constrained to max-width ~240px, centered horizontally.
     - Dynamic group header band matching the property's `ColourGroupId` (`--group-*` token).
     - 2-column rent schedule: unimproved rent, with 1/2/3/4 houses, hotel, mortgage value, and house cost.
     - Footer with printed price and, when in an active buy-offer state (`SituationKind === 'buy-offer'`), inline **Buy** and **Decline** action buttons.
     - Close button ('×') and outside-click dismiss to return to the watermark.

### DOM & Styling Specifications

#### 1. Geometry & Outer Framing
- In the 13×13 CSS grid of the board, the center well sits at:
  ```css
  position: absolute;
  /* Exact mathematical boundary flush with corner blocks (2x2) and right column of deeds */
  inset: calc(200% / 13);
  grid-area: 3 / 3 / span 9 / span 9;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0; /* Zero sand padding: mint stage fills 100% of the 9x9 well */
  box-sizing: border-box;
  background: var(--color-board, #F4F1E6);
  overflow: hidden;
  z-index: 1;
  ```
- Perimeter spaces maintain layer priority:
  ```css
  .space {
    position: relative;
    z-index: 2;
  }
  ```

#### 2. Inner Mint Stage (`.center-mint-stage`)
- Container:
  ```css
  width: 100%;
  height: 100%;
  border-radius: 8px;
  background: #CBE0D3;
  border: 1px solid rgba(34, 48, 28, 0.14);
  box-shadow: inset 0 1px 3px rgba(34, 48, 28, 0.08);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  padding: clamp(0.2rem, 1cqi, 0.45rem);
  box-sizing: border-box;
  position: relative;
  overflow: hidden;
  ```

#### 3. Top Pill HUD (`.hud-pill`)
- Top pill container:
  ```css
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  gap: 0.5rem;
  padding: 0.25rem 0.6rem;
  background: rgba(255, 253, 245, 0.88);
  border: 1px solid var(--color-line);
  border-radius: 20px;
  box-shadow: 0 1px 2px rgba(34, 48, 28, 0.06);
  box-sizing: border-box;
  ```
- Active turn badge:
  - Token mark glyph with player's color + "Player N's Turn" (or "Your Turn" when viewer is active player).
  - Font: `Inter 600`, size `clamp(0.7rem, 2cqi, 0.85rem)`.
- Dice badge group:
  - Individual dice faces: `1.3rem × 1.3rem`, white background, `border: 1px solid var(--color-line-strong)`, rounded `4px`, Fraunces 700.
  - Sum total: `= N` formatted in `IBM Plex Mono 500`, tabular figures.

#### 4. Center Body & In-Place Deed Card
- **Watermark (Idle):**
  - Text: "Property Trading"
  - Styling: `font-family: var(--font-display); font-size: clamp(0.95rem, 3.2cqi, 1.45rem); font-weight: 700; color: #76897D; opacity: 0.65; letter-spacing: 0.06em; text-transform: uppercase; text-align: center;`
- **Deed Card (Active):**
  - Sizing: `max-width: min(340px, 96%); width: 100%; max-height: 96%; display: flex; flex-direction: column; background: var(--color-surface-raised, #FFFDF5); border: 1.5px solid var(--color-line-strong); border-radius: 6px; box-shadow: var(--shadow-raised); overflow: hidden;`
  - Header: Colored rectangle with `--group-*` background, property title in white/ink.
  - 2-Column Rent Table: Left label (Rent, 1 House, 2 Houses, etc.), right numeric amount formatted with `formatGBP` in `var(--font-numeric)`. Font: `clamp(0.6rem, 1.6cqi, 0.72rem); line-height: 1.15; gap: clamp(1px, 0.4cqi, 3px);`.
  - Footer & Buy Offer Action:
    - Price label: e.g. `Price £200`.
    - If in `buy-offer` situation for the viewer: renders inline **Buy** button (`#2E6B34` primary) and **Decline** button (`#8C3B3B`).
    - Dismiss control: top-right '×' button, or clicking outside the card within the mint stage.

### Clean Architecture & State Derivation
- **Presentation layer only (`src/app/game/board/`):** Reactively derives data from `GameScreenStore` (`store.currentPlayer()`, `store.currentDice()`, `store.selectedDeed()`, `store.situation()`).
- **NFR-2:** Pure projection over state. No direct mutation; Buy/Decline trigger store commands.
- **i18n:** All HUD labels ("Your Turn", "Turn", "Buy", "Decline", "Rent", "Houses") use `TranslateService` catalog keys.

---

## Acceptance criteria

- [x] The center well (`div.centre-well`) is calibrated to `inset: calc(200% / 13)` (matching `grid-area: 3 / 3 / span 9 / span 9`) with `padding: 0`, flush with the inner edges of the 4 corner spaces (2×2) and the right column of deeds (col 12), ensuring zero overlap or content occlusion under adjacent spaces while maximizing `.center-mint-stage` area (AC-1).
- [x] The inner mint stage renders a top pill HUD with active turn badge on the left and dice group (`[D1][D2] = Sum`) on the right (AC-2).
- [x] When no deed is selected or active, the center body displays the idle watermark "Property Trading" in `#76897D` / `#6D8275` (AC-3).
- [x] Clicking or tapping any property space on the board displays its Title Deed card in the center mint stage (AC-4).
- [x] The Deed Card in the center stage expands up to `max-width: min(340px, 96%)` with `max-height: 96%`, features a dynamic color-group header, and presents a 2-column rent schedule formatted in IBM Plex Mono 500 with responsive font clamping (`clamp(0.6rem, 1.6cqi, 0.72rem)`) ensuring all 8 rows and action buttons fit without cutting off or vertical clipping on mobile viewports (AC-5).
- [x] When the active player lands on an unowned property, the deed card renders primary in the center stage with printed price and inline "Buy" and "Decline" action buttons, and no modal dialog window (`<app-deed-card>` or `<app-buy-offer>`) auto-opens over the board (AC-6).
- [x] Clicking Buy or Decline dispatches the appropriate command to the game store and dismisses the deed card (AC-7).
- [x] Clicking the dismiss button ('×') or tapping the mint stage outside the card dismisses the deed card back to the idle watermark (AC-8).
- [x] On mobile viewports (≤959px), board viewport padding (`clamp(0.1rem, 1cqi, 0.35rem)`) and expanded board stage sizing (`min(98vw, 50vh)`) ensure center mint stage and deed contents fit cleanly without text overflow or truncation (AC-9).

---

## Testing use cases

### TC-F13.12.1 — Mint center stage layout with top HUD and idle watermark
**Kind:** manual · **Needs:** single tab; desktop or mobile viewport; started game (≥2 players)
**Preconditions:** Game started; initial state with no space tapped.
**Steps:**
1. Inspect the board center well → framed by sand outer padding with an inner mint stage (`#CBE0D3`) with rounded corners (AC-1).
2. Inspect the top pill HUD → left side displays the active player's turn badge ("Player 1's Turn" with token mark); right side displays current dice faces and sum total `= N` (AC-2).
3. Inspect the center body area → displays the muted editorial watermark "Property Trading" in `#76897D` (AC-3).
4. Roll the dice → top pill dice group immediately updates to reflect the new roll faces `[D1][D2]` and total sum in monospace digits (AC-2).
**Expected:** The mint center stage cleanly anchors the board with live turn/dice status and an unobtrusive watermark.
**Proves:** AC-1, AC-2, AC-3; UI-9, UI-10, ADR-0003.
**Status:** passed 2026-11-30

### TC-F13.12.2 — Property click opens center-stage deed card with 2-column rent table
**Kind:** manual · **Needs:** single tab; started game with owned and unowned properties
**Preconditions:** Board is in idle state.
**Steps:**
1. Click on "Mayfair" (space 39) or any color property space on the board → center stage transitions from watermark to the Title Deed Card for that property (AC-4).
2. Inspect the Deed Card → card width is ≤280px, centered within the mint stage (AC-5).
3. Inspect the header → header band displays the Dark Blue color token with property name (AC-5).
4. Inspect the rent schedule table → 2-column layout showing base rent, 1–4 houses, hotel, and mortgage value with amounts formatted in IBM Plex Mono 500 tabular figures (AC-5).
5. Click another space (e.g. "Euston Road") → Deed Card instantly updates to show Euston Road's Light Blue header and schedule (AC-4, AC-5).
**Expected:** Property spaces open comprehensive deed schedules directly within the center board well without modal popups.
**Proves:** AC-4, AC-5; UI-12, ADR-0003.
**Status:** passed 2026-11-30

### TC-F13.12.3 — Landing buy offer with inline Buy and Decline actions (2 tabs)
**Kind:** manual · **Needs:** two tabs; started game
**Preconditions:** Player A's turn; unowned property ahead.
**Steps:**
1. (2 tabs) In Tab A, roll the dice and land on an unowned property (e.g. "Bow Street", £180) → Tab A's enlarged center mint stage renders Bow Street's Deed Card (AC-1, AC-6).
2. Inspect screen and DOM → verify that NO modal dialog window or backdrop opens (`<app-deed-card>` and `<app-buy-offer>` remain closed); board spaces remain unobstructed (AC-6, D43).
3. Inspect deed footer → displays printed price "£180" and two inline buttons: "Buy" and "Decline" in the center stage (AC-6).
4. In Tab A, click "Buy" → buy command is dispatched; cash is debited by £180; deed ownership is assigned to Player A; center stage returns to idle watermark (AC-7, AC-8).
5. In Tab B, verify board update → space shows Player A's ownership mark and event log records purchase (AC-7).
6. Repeat on next landing and click "Decline" → decline command is dispatched; auction begins per rules (AC-7).
**Expected:** Buy and Decline actions execute seamlessly directly from the center board stage without any modal dialogs opening.
**Proves:** AC-6, AC-7, AC-8; UI-1, UI-9, FR-E1, D43.
**Status:** passed 2026-11-30

### TC-F13.12.4 — Dismiss deed card via close button and outside click
**Kind:** manual · **Needs:** single tab; started game
**Preconditions:** Deed card open in center stage.
**Steps:**
1. Tap a property space to open its deed card in the center stage (AC-4).
2. Click the close ('×') button in the card's top corner → deed card dismisses; center well returns to idle watermark (AC-8).
3. Tap another property space to open its deed card (AC-4).
4. Click outside the deed card on the mint stage area → deed card dismisses and reverts to watermark (AC-8).
**Expected:** Both close button and outside-click dismiss the deed view cleanly.
**Proves:** AC-8; UI-9.
**Status:** passed 2026-11-30

### TC-F13.12.5 — Landing on unowned property does not open modal dialog and preserves in-place stage (Regression)
**Kind:** manual · **Needs:** single tab; started game
**Preconditions:** Player A's turn; rolls dice and lands on an unowned property.
**Steps:**
1. Roll the dice and advance to an unowned property space (e.g. "The Angel, Islington") → token moves to the space (FR-D1, UI-11).
2. Inspect the screen:
   - Observable result: NO modal dialog window (`<dialog>` in `<app-deed-card>` or `<app-buy-offer>`) opens, and no semi-transparent backdrop dims the board (AC-6, D43).
   - Observable result: The enlarged center mint stage displays the property's Title Deed card in-place with price and inline "Buy" / "Decline" buttons (AC-1, AC-5, AC-6).
3. Inspect surrounding board spaces and HUD sidebar:
   - Observable result: Entire board, player tokens, players accordion, and action feed remain completely visible and interactive without top-layer occlusion.
**Expected:** Property purchase decision is offered exclusively in-place within the enlarged center stage without any modal popups.
**Proves:** AC-1, AC-5, AC-6; UI-9, UI-12, D43.
**Status:** passed 2026-11-30

### TC-F13.12.6 — Mobile center mint stage enlargement and deed card fit without content truncation
**Kind:** manual · **Needs:** single tab; DevTools mobile viewports (iPhone 14 Pro 393 × 852 px, iPhone SE 375 × 667 px, and 360 × 640 px); started game
**Preconditions:** Game started on mobile viewport; unowned property or owned property selected.
**Steps:**
1. Open the game screen on mobile viewport (393 × 852 px and 360 × 640 px) → inspect board center well (AC-1, AC-9).
   - Observable result: The green mint stage fills 100% of the center well (no outer beige margin) and scales up to maximize the inner square area (AC-1).
2. Tap a 3-house or hotel property space (or Mayfair) to open its deed card in the center stage (AC-4, AC-5).
   - Observable result: The Title Deed card expands comfortably within the mint stage (`max-width: min(340px, 96%); max-height: 96%`) (AC-5).
3. Inspect all rows of the deed card: header, base rent, 1–4 houses, hotel, mortgage value, house cost, and footer with price / Buy & Decline buttons (AC-5).
   - Observable result: All 8 rent schedule rows and footer buttons are completely visible without vertical cut-off, horizontal truncation, or overlapping elements (AC-5, AC-9).
4. Verify top HUD pill:
   - Observable result: Active turn badge and dice badge group remain fully visible above the deed card without collision (AC-2).
**Expected:** The enlarged center mint stage provides ample space on mobile screens, fitting the complete Title Deed schedule and action buttons with zero truncation.
**Proves:** AC-1, AC-5, AC-9; UI-9, UI-12, NFR-6.
**Status:** passed 2026-11-30

### TC-F13.12.7 — Enlarged div.centre-well geometry and perimeter space boundary integrity
**Kind:** manual · **Needs:** single tab; desktop and mobile viewports (1440 × 900 px, iPhone 14 Pro 393 × 852 px, and 360 × 640 px); started game
**Preconditions:** Game started, board rendered.
**Steps:**
1. Open DevTools and inspect `div.centre-well` on desktop (1440 × 900 px) and mobile (393 × 852 px) (AC-1).
   - Observable result: `div.centre-well` aligns flush to `inset: calc(200% / 13)` (`grid-area: 3 / 3 / span 9 / span 9`) with `padding: 0`, maximizing usable stage area without dead sand margin gaps while preventing overlap onto perimeter spaces (AC-1).
2. Inspect the 4 corner spaces (GO, Jail/Visiting, Free Parking, Go To Jail):
   - Observable result: Corner spaces remain fully visible, clean, unclipped, and layer above the center well boundaries (`.space` `z-index: 2` preserved) (AC-1).
3. Inspect perimeter edge spaces (properties, stations, utilities, taxes, chance, community chest):
   - Observable result: All 36 edge spaces retain full legibility (names, color bands, icons, house/hotel buildings) without any overlap from `div.centre-well` (AC-1).
4. Tap property spaces (e.g. Mayfair, Bow Street) to open the in-place Title Deed card in `.center-mint-stage`:
   - Observable result: Title Deed card renders with expanded width and height (`max-width: min(340px, 96%)`), all 8 rent schedule rows, price, and Buy/Decline buttons fit with comfortable padding and zero vertical truncation (AC-5).
**Expected:** `div.centre-well` expands significantly, maximizing inner stage capacity and content readability while preserving perimeter space clarity.
**Proves:** AC-1, AC-5; UI-9, UI-12, NFR-6.
**Status:** passed 2026-11-30

### TC-F13.12.8 — No center well or deed content occlusion under corner spaces or right column of deeds (Regression)
**Kind:** manual · **Needs:** single tab; desktop and mobile viewports (1440 × 900 px, iPhone 14 Pro 393 × 852 px, and 360 × 640 px); started game
**Preconditions:** Game started, board rendered.
**Steps:**
1. Open the game on desktop (1440 × 900 px) and mobile (393 × 852 px) → inspect `.centre-well` and `.center-mint-stage` boundaries (AC-1).
2. Inspect the 4 corners of `.center-mint-stage` and the outer ends of `.hud-pill`:
   - Observable result: All 4 rounded corners of `.center-mint-stage` and both ends of the top HUD pill are completely visible, flush with the inner corner lines, and NOT tucked under or clipped by the 4 corner spaces (GO, Jail, Free Parking, Go To Jail) (AC-1, AC-2).
3. Inspect the right edge of `.centre-well` adjacent to spaces 31–39 (the right line of deeds):
   - Observable result: The right column of deeds aligns flush along the outer boundary of `.centre-well` with zero overlap onto `.center-mint-stage` or deed card content (AC-1).
4. Tap property spaces (e.g. Mayfair, Bow Street, or Euston Road) to open the Title Deed card in `.center-mint-stage`:
   - Observable result: Deed header, rent schedule table, mortgage value, price, and Buy/Decline buttons are fully visible without being clipped or hidden under any board space (AC-5).
**Expected:** The center stage fits flush within its designated 9×9 grid area with zero occlusion under adjacent corner or edge spaces.
**Proves:** AC-1, AC-5; UI-9, UI-12, NFR-6.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **In-place inspection:** Replaces the detached modal overlay from [[us-f13.1-layout-roster-deeds]] with an integrated, in-board viewport. Modal deed views remain available as fallback if needed for accessibility.
- **Visual hierarchy:** The sand ring + mint stage (`#CBE0D3`) creates a balanced focal point that harmonizes with the "Paper / Warm Editorial" visual design system ([[adr-0003-visual-design-typography]]).
- **Center well boundary calibration (2026-11-09, TC-F13.12.8):** Fixed visual regression where reducing inset to `calc(115% / 13)` caused `div.centre-well` to bleed under the 2×2 corner spaces and the right column of deeds (col 12). Calibrated `.centre-well` back to `inset: calc(200% / 13)` (`grid-area: 3 / 3 / span 9 / span 9`) with `padding: 0`, eliminating all space overlap while preserving maximized internal mint stage area and responsive deed fit.
- **Amended 2026-11-30 ([[decisions]] D44, [[us-f13.16-board-ergonomics-toast-retirement]]):** Right-column spaces `31–39` moved from `col 12` to `col 13` (`BOARD_GRID`), flush with the outer right board edge.
- **Amended 2026-11-30 ([[decisions]] D45, [[us-f13.17-mobile-modals-stable-controls]]):** `.hud-pill` enforces single-line dice + `= Sum` layout on mobile (`flex-wrap: nowrap`, `flex-shrink: 0; white-space: nowrap;`), and `.centre-well` uses `grid-area: 3 / 3 / span 9 / span 9; inset: 4%;` (CSS Grid §9 resolves `inset` relative to the `grid-area` box, removing the prior double-inset and expanding `.center-mint-stage` from `47.9%` to `63.7%` width & height of `.board` while keeping `2×2` corners and all perimeter spaces unoccluded).
