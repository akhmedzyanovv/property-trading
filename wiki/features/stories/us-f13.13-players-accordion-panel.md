# US-F13.13 — Players bar & expandable inventory (Players accordion panel)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-12, UI-14, NFR-6, NFR-7, [[decisions]] D16, [[adr-0003-visual-design-typography]]
**Depends on:** [[us-f13.11-app-shell-restructuring]], [[us-f13.1-layout-roster-deeds]]
**Status:** Done (reviewed 2026-11-08)
**Manual check:** passed 2026-11-30

**As a** player
**I want** an accordion-style Players Bar at the top of the HUD sidebar featuring a collapsed summary and an expandable inventory drawer
**so that** I can monitor all players' cash, net worth, and property holdings via mini color pips, with quick inspection in the center board and direct GOOJF redemption.

---

## Context for the architect (rules in force)

In the previous layout (`side-panel.html`, US-F13.1 / US-F13.8), the player roster was either an open list occupying substantial vertical space or a mobile summary button that hid all deed holdings. Players had no visual overview of other players' color-group property collections without searching the board or opening the deed list.

This story replaces the roster area with a modern, high-density **Players Accordion Panel**:
1. **Placement:** Occupies Order 1 in `.hud-sidebar` (`flex: 0 0 auto;`).
2. **Collapsed Summary Bar:**
   - Compact bar (min-height ~40–44px) meeting touch-target standards.
   - Shows player token marks, cash balances, and a vibrant active turn indicator dot (`#F59E0B` / `#EA580C`).
   - Renders a compact key icon (`🔑`) alongside players holding Get Out Of Jail Free cards.
   - Expand/collapse toggle button with chevron indicator (`▼` / `▲`).
3. **Expanded Drawer (`[aria-expanded]="true"`):**
   - Height-constrained to `max-height: 220px; overflow-y: auto;` to prevent starving the action feed below.
   - Per-player cards displaying:
     - **Cash & Net Worth:**
       $$\text{Net Worth} = \text{Cash} + \sum \text{Unmortgaged Deeds} + \sum \frac{\text{Mortgaged Deeds}}{2} + \sum \text{Building Costs}$$
       Derived purely in the presentation projection / read-model.
     - **Mini Color-Group Pips:** 10px × 14px colored rectangles for each owned Title Deed. Mortgaged properties render with a dimmed/hatched visual treatment.
     - **Interactive Pip Inspection:** Clicking any pip immediately invokes `GameScreenStore.openDeed(spaceId)`, inspecting that property inside the center board viewport (US-F13.12).
     - **GOOJF Action Button:** When a player is jailed, it is their turn, and they hold a GOOJF card, an actionable **"Use Card"** button appears inside their card to trigger instant redemption (FR-I3, FR-G5).

### DOM & Styling Specifications

#### 1. Collapsed Summary Bar (`.players-bar__summary`)
- Container:
  ```css
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 42px;
  padding: 0.35rem 0.6rem;
  background: var(--color-surface-raised, #FFFDF5);
  border: 1px solid var(--color-line);
  border-radius: 8px;
  box-shadow: var(--shadow-raised);
  cursor: pointer;
  box-sizing: border-box;
  ```
- Active turn dot:
  ```css
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #F59E0B;
  box-shadow: 0 0 0 2px #EA580C;
  margin-inline-end: 0.4rem;
  display: inline-block;
  ```
- Player list summary: concise inline display of token mark glyphs + formatted cash balances.
- GOOJF indicator: compact key emoji (`🔑`) or SVG next to holding player tokens.

#### 2. Expanded Drawer (`.players-bar__drawer`)
- Container:
  ```css
  width: 100%;
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.5rem 0;
  box-sizing: border-box;
  ```
- Individual Player Card (`.player-card`):
  - Container: `padding: 0.45rem 0.6rem; border: 1px solid var(--color-line); border-radius: 6px; background: var(--color-surface); display: flex; flex-direction: column; gap: 0.3rem;`
  - Top row: Player glyph + name + status tags (Jail, Bankrupt).
  - Metrics row:
    - Cash balance: `Cash: £1,500` (IBM Plex Mono 500).
    - Net Worth: `Net: £1,820` (IBM Plex Mono 500, font-weight 700).
  - Pips row (`.player-card__pips`):
    - Container: `display: flex; flex-wrap: wrap; gap: 3px; align-items: center; margin-top: 0.2rem;`
    - Mini Pip (`.pip`):
      ```css
      width: 10px;
      height: 14px;
      border-radius: 2px;
      border: 1px solid rgba(0, 0, 0, 0.25);
      background: var(--pip-color);
      cursor: pointer;
      display: inline-block;
      ```
    - Mortgaged Pip (`.pip--mortgaged`):
      ```css
      opacity: 0.45;
      background: repeating-linear-gradient(45deg, var(--pip-color), var(--pip-color) 2px, #000 2px, #000 4px);
      ```
  - GOOJF action:
    - When player is in Jail on their turn and holds a card:
      ```html
      <button type="button" class="btn-use-goojf" (click)="useGoojf(player.id)">
        🔑 {{ t('roster.use_goojf') }}
      </button>
      ```

### Clean Architecture & State Derivation
- **Presentation layer only (`src/app/game/panel/`):** Reads pure data from `GameScreenStore` (`store.players()`, `store.ownerColourBySpace()`, `store.mortgaged()`, `store.buildings()`).
- **Net worth calculation:** Pure client-side helper function computing total asset valuation.
- **i18n:** Catalog keys for "Net Worth", "Cash", "Use Card", "Jail", "Bankrupt" via `TranslateService`.

---

## Acceptance criteria

- [x] Players panel is placed at the top of `.hud-sidebar` (order 1) with an accordion toggle header (AC-1).
- [x] Collapsed summary displays player tokens, cash balances, active turn indicator dot (`#F59E0B`/`#EA580C`) immediately preceding the active player's glyph, and compact key icon (`🔑`) for held GOOJF cards (AC-2).
- [x] Tapping the summary toggles the expanded inventory drawer with ARIA attributes (`aria-expanded`, `aria-controls`) (AC-3).
- [x] Expanded drawer is constrained to `max-height: 220px` with vertical scrolling (`overflow-y: auto`) (AC-4).
- [x] Each player card in the expanded drawer displays both Cash balance and computed Net Worth formatted in IBM Plex Mono 500 (AC-5).
- [x] Owned deeds are rendered as mini color pips (10px × 14px) matching color groups, with Stations styled in Dark Slate/Charcoal (`#3D4A41`) and Utilities in Warm Bronze/Amber (`#B45309`); mortgaged deeds display a distinct hatched/dimmed visual treatment (AC-6).
- [x] Clicking any mini color pip inspects the corresponding Title Deed card in the center board viewport (US-F13.12) (AC-7).
- [x] When a player is jailed on their turn and holds a GOOJF card, their card displays an actionable "Use Card" button that dispatches the jail-exit command (AC-8).

---

## Testing use cases

### TC-F13.13.1 — Players bar accordion toggle between summary and expanded drawer
**Kind:** manual · **Needs:** single tab; desktop or mobile viewport; started game (≥2 players)
**Preconditions:** Game started; HUD sidebar visible.
**Steps:**
1. Inspect the top of `.hud-sidebar` → Players bar summary is rendered with active turn dot (`#F59E0B`), player tokens, cash balances, and a chevron toggle `▼` (AC-1, AC-2).
2. Click the summary header → drawer expands smoothly; chevron switches to `▲`; `aria-expanded` is `true` (AC-3).
3. Inspect drawer bounds → container max-height is constrained to 220px; content scrolls if players exceed height (AC-4).
4. Click the summary header again → drawer collapses back into the compact single-line summary (AC-3).
**Expected:** Accordion toggles cleanly without causing layout shifts or scrollbars in the shell.
**Proves:** AC-1, AC-2, AC-3, AC-4; UI-9, NFR-6.
**Status:** passed 2026-11-30

### TC-F13.13.2 — Cash and Net Worth derivation across purchases and mortgages (2 tabs)
**Kind:** manual · **Needs:** two tabs; started game
**Preconditions:** Players A and B start with £1,500 cash.
**Steps:**
1. Expand the players drawer → Player A shows `Cash: £1,500` and `Net Worth: £1,500` (AC-5).
2. (2 tabs) Player A buys "The Angel, Islington" for £100 → Player A's Cash is £1,400; Net Worth remains £1,500 (£1,400 cash + £100 deed value) (AC-5).
3. Player A mortgages "The Angel, Islington" (mortgage value £50) → Cash increases to £1,450; Net Worth updates to £1,475 (£1,450 cash + £50/2 mortgaged deed value) (AC-5).
4. Verify numbers in IBM Plex Mono 500 tabular figures (AC-5).
**Expected:** Net worth reactively updates per the canonical formula across all economic actions.
**Proves:** AC-5; NFR-2, ADR-0003.
**Status:** passed 2026-11-30

### TC-F13.13.3 — Mini color pips rendering and center-well inspection click
**Kind:** manual · **Needs:** single tab; started game where a player owns 2 Brown sites and 1 Station
**Preconditions:** Player has purchased properties.
**Steps:**
1. Open the expanded player drawer → inspect the player's property row (AC-6).
2. Verify mini pips → two brown rectangles (10px × 14px) and one station pip are visible (AC-6).
3. Mortgage one of the brown properties → its pip updates to a dimmed, diagonally hatched pattern (AC-6).
4. Click the unmortgaged brown pip → the board's center mint stage immediately displays the Title Deed Card for that property (AC-7).
5. Click the station pip → center mint stage immediately switches to show the Station's deed schedule (AC-7).
**Expected:** Mini pips provide immediate visual ownership grouping and interactive 1-click inspection in the center board.
**Proves:** AC-6, AC-7; UI-9, UI-12.
**Status:** passed 2026-11-30

### TC-F13.13.4 — Jailed player GOOJF card "Use Card" redemption (2 tabs)
**Kind:** manual · **Needs:** two tabs; seeded game where Player A holds a GOOJF card and is sent to Jail
**Preconditions:** Player A is in Jail; Player A's turn begins.
**Steps:**
1. Inspect the collapsed players summary in Tab A → Player A shows compact key icon `🔑` and active turn dot (AC-2).
2. Expand the players drawer → Player A's card displays "Jail" badge, GOOJF count, and an active button: "🔑 Use Card" (AC-8).
3. Click "Use Card" → command `use-goojf` is submitted; Player A is released from Jail; card count decrements; token is free to roll (AC-8).
4. Verify in Tab B → Player A's Jail badge clears and event log records card redemption (AC-8).
**Expected:** Jailed players holding GOOJF cards can exit jail directly from their player drawer card.
**Proves:** AC-2, AC-8; FR-I3, FR-G5, UI-7.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **High-density space optimization:** Constraining the drawer to `max-height: 220px` frees essential vertical space for the elastic action feed below ([[us-f13.14-elastic-action-feed]]).
- **Synergy with Center Viewport:** Pips link directly to the center board stage ([[us-f13.12-centre-board-viewport]]), eliminating the need for a separate bulky deed list.
