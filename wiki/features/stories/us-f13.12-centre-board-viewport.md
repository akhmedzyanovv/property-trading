# US-F13.12 — Center board viewport (Center mint square deed & dice HUD)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-10, UI-12, UI-14, NFR-6, NFR-7, [[decisions]] D16, [[adr-0003-visual-design-typography]]
**Depends on:** [[us-f13.11-app-shell-restructuring]], [[us-f13.2-board-token-animation]]
**Status:** Ready
**Manual check:** pending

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
  grid-area: 3 / 3 / span 9 / span 9;
  padding: clamp(0.5rem, 3cqi, 1.25rem); /* Outer sand ring ~9-14% */
  box-sizing: border-box;
  background: var(--color-board, #F4F1E6);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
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
  padding: clamp(0.35rem, 1.5cqi, 0.75rem);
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
  - Styling: `font-family: var(--font-display); font-size: clamp(0.85rem, 3cqi, 1.35rem); font-weight: 700; color: #76897D; opacity: 0.65; letter-spacing: 0.06em; text-transform: uppercase; text-align: center;`
- **Deed Card (Active):**
  - Sizing: `max-width: 240px; width: 100%; max-height: 85%; display: flex; flex-direction: column; background: var(--color-surface-raised, #FFFDF5); border: 1.5px solid var(--color-line-strong); border-radius: 6px; box-shadow: var(--shadow-raised); overflow: hidden;`
  - Header: Colored rectangle with `--group-*` background, property title in white/ink.
  - 2-Column Rent Table: Left label (Rent, 1 House, 2 Houses, etc.), right numeric amount formatted with `formatGBP` in `var(--font-numeric)`.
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

- [ ] The center well (`.centre-well`) is framed by outer sand padding (~9–14%) surrounding the inner mint stage (`#CBE0D3`) (AC-1).
- [ ] The inner mint stage renders a top pill HUD with active turn badge on the left and dice group (`[D1][D2] = Sum`) on the right (AC-2).
- [ ] When no deed is selected or active, the center body displays the idle watermark "Property Trading" in `#76897D` / `#6D8275` (AC-3).
- [ ] Clicking or tapping any property space on the board displays its Title Deed card in the center mint stage (AC-4).
- [ ] The Deed Card in the center stage is constrained to max-width 240px, features a dynamic color-group header, and presents a 2-column rent schedule formatted in IBM Plex Mono 500 (AC-5).
- [ ] When the active player lands on an unowned property, the deed card renders in the center stage with printed price and inline "Buy" and "Decline" action buttons (AC-6).
- [ ] Clicking Buy or Decline dispatches the appropriate command to the game store and dismisses the deed card (AC-7).
- [ ] Clicking the dismiss button ('×') or tapping the mint stage outside the card dismisses the deed card back to the idle watermark (AC-8).
- [ ] Proportions and font clamp scale gracefully across mobile and desktop boards without text overflow (AC-9).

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
**Status:** pending

### TC-F13.12.2 — Property click opens center-stage deed card with 2-column rent table
**Kind:** manual · **Needs:** single tab; started game with owned and unowned properties
**Preconditions:** Board is in idle state.
**Steps:**
1. Click on "Mayfair" (space 39) or any color property space on the board → center stage transitions from watermark to the Title Deed Card for that property (AC-4).
2. Inspect the Deed Card → card width is ≤240px, centered within the mint stage (AC-5).
3. Inspect the header → header band displays the Dark Blue color token with property name (AC-5).
4. Inspect the rent schedule table → 2-column layout showing base rent, 1–4 houses, hotel, and mortgage value with amounts formatted in IBM Plex Mono 500 tabular figures (AC-5).
5. Click another space (e.g. "Euston Road") → Deed Card instantly updates to show Euston Road's Light Blue header and schedule (AC-4, AC-5).
**Expected:** Property spaces open comprehensive deed schedules directly within the center board well without modal popups.
**Proves:** AC-4, AC-5; UI-12, ADR-0003.
**Status:** pending

### TC-F13.12.3 — Landing buy offer with inline Buy and Decline actions (2 tabs)
**Kind:** manual · **Needs:** two tabs; started game
**Preconditions:** Player A's turn; unowned property ahead.
**Steps:**
1. (2 tabs) In Tab A, roll the dice and land on an unowned property (e.g. "Bow Street", £180) → Tab A's center stage automatically renders Bow Street's Deed Card (AC-6).
2. Inspect the deed footer → displays printed price "£180" and two inline buttons: "Buy" and "Decline" (AC-6).
3. In Tab A, click "Buy" → buy command is dispatched; cash is debited by £180; deed ownership is assigned to Player A; center stage returns to idle watermark (AC-7, AC-8).
4. In Tab B, verify board update → space shows Player A's ownership mark and event log records purchase (AC-7).
5. Repeat on next landing and click "Decline" → decline command is dispatched; auction begins per rules (AC-7).
**Expected:** Buy and Decline actions execute seamlessly directly from the center board stage.
**Proves:** AC-6, AC-7, AC-8; UI-1, UI-9, FR-E1.
**Status:** pending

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
**Status:** pending

---

## Resolutions / notes

- **In-place inspection:** Replaces the detached modal overlay from [[us-f13.1-layout-roster-deeds]] with an integrated, in-board viewport. Modal deed views remain available as fallback if needed for accessibility.
- **Visual hierarchy:** The sand ring + mint stage (`#CBE0D3`) creates a balanced focal point that harmonizes with the "Paper / Warm Editorial" visual design system ([[adr-0003-visual-design-typography]]).
