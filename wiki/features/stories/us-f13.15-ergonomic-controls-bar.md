# US-F13.15 — Primary action bar (Ergonomic controls bar)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-14, NFR-5, NFR-6, NFR-7, [[decisions]] D16, [[adr-0003-visual-design-typography]]
**Depends on:** [[us-f13.11-app-shell-restructuring]], [[us-f13.3-state-controls-mapping]]
**Status:** Done (reviewed 2026-11-08)
**Manual check:** passed 2026-11-30

**As a** player
**I want** an ergonomic action bar docked at the bottom of the HUD sidebar featuring a responsive 4-button grid and subtle warm-sage primary button accent
**so that** I can easily trigger my turn actions with clear visual hierarchy, adequate touch targets, and inline disabled-with-reason tooltips.

---

## Context for the architect (rules in force)

In the initial implementation (`controls-bar.html` / `controls-bar.css`, US-F13.3), the controls bar was rendered as a full-width bottom bar along the bottom of the entire window (`grid-area: controls; width: 100%;`). On wide monitors this forced players to look back and forth between the board, side panel, and far-left/bottom buttons. Furthermore, all buttons used identical styling, making the primary turn action ("Roll") visually indistinguishable from secondary management actions.

This story reorganizes the action controls into a **Primary Ergonomic Controls Bar**:
1. **Docking:** Placed at the bottom of `.hud-sidebar` (Order 3, `margin-top: auto;`), unifying roster, log, and controls into a single co-located HUD column.
2. **Responsive 4-Button Grid:**
   - *Desktop (`@media (min-width: 960px)`):* `grid-template-columns: repeat(4, 1fr); gap: 0.5rem;`
   - *Mobile (`@media (max-width: 959px)`):* `grid-template-columns: 1.2fr 1fr 1fr 1.2fr; gap: 0.375rem;` providing larger thumb hit targets on the outer edges.
3. **Warm-Sage Accent for Primary Turn Action:**
   - The primary active turn action (e.g. "Roll Dice", "End Turn", or "Pay £50") receives a warm-sage accent:
     - `background: #E2EFE6;`
     - `border: 1.5px solid #4D7C5B;`
     - `color: #1E3D27;`
     - `font-family: var(--font-display); font-weight: 700;`
4. **Secondary Action Styling:**
   - Management actions (Build/Sell, Trade, Mortgage/Lift) use clean paper styling:
     - `background: var(--color-surface, #F4F1E6);`
     - `border: 1px solid var(--color-line-strong);`
     - `color: var(--color-ink);`
5. **Preserving Disabled-With-Reason (UI-14):**
   - Unavailable actions render with dashed borders, faint text, and accessible reason tooltips (`title` attribute + subtle subtitle) without causing layout reflow or breaking grid columns.
6. **Accessibility & Touch Targets:**
   - All buttons enforce a minimum size of `min-height: 44px; min-width: 44px;` for mobile ergonomics (WCAG 2.1 AA).

### DOM & Styling Specifications

#### 1. Container (`.controls-bar` in `app-controls-bar`)
- Container layout:
  ```css
  display: flex;
  flex-direction: column;
  width: 100%;
  margin-block-start: auto;
  padding: 0.5rem;
  background: var(--color-surface-raised, #FFFDF5);
  border: 1px solid var(--color-line);
  border-radius: 8px;
  box-shadow: var(--shadow-raised);
  box-sizing: border-box;
  gap: 0.35rem;
  ```

#### 2. Button Grid
- Desktop (`@media (min-width: 960px)`):
  ```css
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.5rem;
  width: 100%;
  box-sizing: border-box;
  ```
- Mobile (`@media (max-width: 959px)`):
  ```css
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr 1.2fr;
  gap: 0.375rem;
  width: 100%;
  box-sizing: border-box;
  ```

#### 3. Button Variants
- **Primary Turn Button (`.btn--primary-turn`):**
  ```css
  background: #E2EFE6;
  border: 1.5px solid #4D7C5B;
  color: #1E3D27;
  font-family: var(--font-display);
  font-weight: 700;
  border-radius: 6px;
  min-height: 44px;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(77, 124, 91, 0.15);
  ```
- **Secondary Buttons (`.btn--secondary`):**
  ```css
  background: var(--color-surface, #F4F1E6);
  border: 1px solid var(--color-line-strong);
  color: var(--color-ink);
  font-family: var(--font-display);
  font-weight: 600;
  border-radius: 6px;
  min-height: 44px;
  cursor: pointer;
  ```
- **Disabled State (`.btn:disabled`):**
  ```css
  border-style: dashed;
  opacity: 0.6;
  color: var(--color-faint);
  cursor: not-allowed;
  ```
- **Inline Reason (`.btn__reason`):**
  - Rendered either as a tooltip or compact text below the label without breaking the grid track.

### Clean Architecture & State Derivation
- **Presentation layer only (`src/app/game/controls/`):** Consumes `store.controls()` from `GameScreenStore`.
- **NFR-5:** State→controls mapping table from [[us-f13.3-state-controls-mapping]] remains normative.
- **i18n:** Labels and reason codes formatted via `TranslateService`.

---

## Acceptance criteria

- [x] Primary action bar is anchored at the bottom of `.hud-sidebar` (order 3, `margin-top: auto`) (AC-1).
- [x] On desktop (≥960px), action buttons render in a 4-button grid (`repeat(4, 1fr)`) (AC-2).
- [x] On mobile (≤959px), action buttons render in an ergonomic `1.2fr 1fr 1fr 1.2fr` grid (AC-3).
- [x] The primary turn action (Roll / End Turn) is styled with warm-sage accent (`background: #E2EFE6; border-color: #4D7C5B; color: #1E3D27; font-weight: 700`) (AC-4).
- [x] Secondary actions (Build/Sell, Trade, Mortgage/Lift) follow clean paper styling (`var(--color-surface)`, `border: 1px solid var(--color-line-strong)`) (AC-5).
- [x] Disabled buttons preserve UI-14 disabled-with-reason presentation with dashed borders and reason text/tooltips without breaking grid alignment (AC-6).
- [x] All action buttons maintain a minimum touch target of at least 44px × 44px (AC-7).

---

## Testing use cases

### TC-F13.15.1 — 4-button responsive grid on desktop and mobile viewports
**Kind:** manual · **Needs:** single tab; desktop and mobile viewports; started game
**Preconditions:** Game started; action bar rendered in HUD sidebar.
**Steps:**
1. Open game at 1280 × 800 px viewport → action bar is docked at the bottom of `.hud-sidebar` (AC-1).
2. Inspect button layout → 4 buttons (Roll, Build/Sell, Trade, Mortgage) are evenly distributed in a 4-column grid (`repeat(4, 1fr)`) (AC-2).
3. Switch DevTools to iPhone 14 Pro (393px width) → buttons rearrange into a `1.2fr 1fr 1fr 1.2fr` grid (AC-3).
4. Measure button dimensions on mobile → each button is at least 44px tall and meets minimum touch targets (AC-7).
**Expected:** The controls bar adapts responsively, ensuring thumb-accessible button distribution on mobile and clean symmetry on desktop.
**Proves:** AC-1, AC-2, AC-3, AC-7; UI-9, NFR-6.
**Status:** passed 2026-11-30

### TC-F13.15.2 — Primary action warm-sage visual emphasis and secondary action styling
**Kind:** manual · **Needs:** single tab; player's turn awaiting roll
**Preconditions:** Player A's turn begins.
**Steps:**
1. Inspect the "Roll" button in Slot 1 → background is warm sage (`#E2EFE6`), border is `#4D7C5B`, text is bold Fraunces 700 in `#1E3D27` (AC-4).
2. Inspect adjacent buttons (Build/Sell, Trade, Mortgage) → render in muted paper styling (`#F4F1E6` surface with hairline border) (AC-5).
3. Hover over the Roll button → background shifts to `#D4E5D9`, showing subtle raised feedback (AC-4).
**Expected:** Primary turn action immediately draws visual attention without jarring neon contrast.
**Proves:** AC-4, AC-5; UI-9, ADR-0003.
**Status:** passed 2026-11-30

### TC-F13.15.3 — Disabled-with-reason state and reason tooltip display
**Kind:** manual · **Needs:** single tab; game state where an action is disabled (e.g. not player's turn, or no properties to mortgage)
**Preconditions:** Player B's turn; viewing from Player A.
**Steps:**
1. Inspect the Roll button in Player A's HUD → button is disabled with dashed border and faint text (AC-6).
2. Hover over or tap the disabled Roll button → reason tooltip appears (e.g. "Waiting for Player 2 to roll") (AC-6).
3. Verify grid alignment → grid layout remains completely intact without columns wrapping or elements overlapping (AC-6).
**Expected:** Disabled buttons clearly communicate the reason why they cannot be pressed while preserving layout stability.
**Proves:** AC-6; UI-14, NFR-5.
**Status:** passed 2026-11-30

### TC-F13.15.4 — Controls bar visibility on mobile viewports with collapsed and expanded accordion
**Kind:** manual · **Needs:** single tab; DevTools mobile viewports (iPhone 14 Pro 393 × 852 px, and compact 360 × 640 px); started game
**Preconditions:** Game started on mobile viewport.
**Steps:**
1. Open game at iPhone 14 Pro viewport (393 × 852 px) → inspect `.hud-sidebar` bottom area.
   - Observable result: `<app-controls-bar>` is docked and fully visible at the bottom of the viewport with 4 action buttons in a `1.2fr 1fr 1fr 1.2fr` grid (AC-1, AC-3).
2. Switch viewport to 360 × 640 px → inspect controls bar.
   - Observable result: Controls bar remains fully visible and interactable at the bottom; message log absorbs the height reduction (`min-height: 60px`) (AC-1, AC-7, US-F13.11 AC-6).
3. Tap the Players bar summary to expand the player inventory drawer.
   - Observable result: Drawer expands to at most `min(220px, 28vh)`. The controls bar remains docked and visible at the bottom of the screen without clipping or scrollbars (AC-1, AC-3, US-F13.11 AC-7).
**Expected:** The controls bar is permanently visible and accessible at the bottom of the screen on all mobile viewports down to 360px without scrolling or clipping.
**Proves:** AC-1, AC-3, AC-7; UI-9, UI-14, NFR-6.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **Docked HUD unification:** By moving the controls bar into `.hud-sidebar`, all user interactions (inspecting players, reading messages, rolling/building) occur in one contiguous zone.
- **Strict state preservation:** The 13 game-state mapping rules from [[us-f13.3-state-controls-mapping]] remain 100% active; this story refactors only presentation styling and grid geometry.
- **Bugfix & mobile containment (2026-11-08, TC-F13.15.4):** Fixed mobile controls bar visibility on mobile viewports (≤959px). Reset `.board-stage` to `height: auto`, constrained the expanded player drawer to `max-height: min(220px, 28vh)`, and adjusted message log `min-height: 60px` on mobile, ensuring `<app-controls-bar>` is permanently docked and visible at the bottom down to 360px width without clipping or scrollbars.
- **Amended 2026-11-30 ([[decisions]] D45, [[us-f13.17-mobile-modals-stable-controls]]):** The flat 4-button grid (`repeat(4, 1fr)` / `1.2fr 1fr 1fr 1.2fr`) with `white-space: nowrap; text-overflow: ellipsis;` is superseded by a fixed-coordinate two-row layout (Row 1 = 2 fixed Primary slots; Row 2 = 3 equal any-time columns with wrapping/compact mobile typography so `"Mortgage / Lift"` and `"Build / Sell"` never truncate) plus a constant-height contextual/status region so primary turn actions never shift horizontally or vertically.
