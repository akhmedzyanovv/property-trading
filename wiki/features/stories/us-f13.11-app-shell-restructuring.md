# US-F13.11 — Macro layout & responsive breakpoints (App shell restructuring)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-14, NFR-6, NFR-7, [[decisions]] D16, [[adr-0003-visual-design-typography]]
**Depends on:** [[us-f13.1-layout-roster-deeds]], [[us-f13.6-responsive-board-scaling]]
**Status:** Done (reviewed 2026-11-08)
**Manual check:** passed 2026-11-30

**As a** player on desktop, tablet, or mobile
**I want** a responsive app shell (`.app-shell`) hosting the board stage (`.board-stage`) and HUD sidebar (`.hud-sidebar`) with distinct desktop and mobile breakpoints
**so that** the board dynamically scales to available viewport height without awkward gaps or clipping, and the HUD sidebar occupies dedicated, proportional space across all viewports without window scrollbars.

---

## Context for the architect (rules in force)

The original game screen layout (`game-screen.html`, US-F13.1) placed `.screen__board`, `app-side-panel`, and `app-controls-bar` into a rigid 3-region grid (`.screen`), which suffered from fixed side-panel widths (`20.5rem`), suboptimal board vertical scaling on wide displays, and awkward vertical space distribution on mobile viewports.

This story refactors the macro screen structure into an ergonomic two-region **app shell**:
1. `<main class="board-stage">`: Hosts the game board (`<app-board-surface>`).
2. `<aside class="hud-sidebar">`: Dedicated vertical container hosting the player accordion panel (US-F13.13), the elastic action feed (US-F13.14), and the primary ergonomic controls bar (US-F13.15).
3. Modal overlays (`<app-overlay-host>`, `<app-toasts>`, `<app-winner-modal>`, `<app-deed-card>`, etc.) remain anchored over the viewport as top-layer elements.

### Breakpoint Specifications

#### 1. Desktop Breakpoint (`@media (min-width: 960px)`)
- **Container (`.app-shell`):**
  - Display: 2-column CSS Grid:
    ```css
    grid-template-columns: minmax(480px, min(88vh, 58vw)) minmax(360px, 1fr);
    grid-template-rows: 100dvh;
    height: 100dvh;
    max-height: 100dvh;
    overflow: hidden;
    ```
- **Board Stage (`.board-stage`):**
  - Display: `flex; align-items: center; justify-content: center; height: 100%; min-width: 0; min-height: 0; overflow: hidden; padding: 0.75rem; box-sizing: border-box;`
  - Board sizing: The board maintains `aspect-ratio: 1 / 1;` scaling up to `min(88vh, 58vw)`. The board element scales dynamically with viewport height to maximize board visibility without horizontal clipping or empty gaps.
- **HUD Sidebar (`.hud-sidebar`):**
  - Display: `flex; flex-direction: column; height: 100%; min-height: 0; min-width: 360px; border-inline-start: 1px solid var(--color-line); background: var(--color-surface); box-sizing: border-box; overflow: hidden; padding: 0.75rem; gap: 0.75rem;`

#### 2. Mobile & Narrow Breakpoint (`@media (max-width: 959px)`)
- **Container (`.app-shell`):**
  - Display: 1-column flex layout:
    ```css
    display: flex;
    flex-direction: column;
    height: 100dvh;
    max-height: 100dvh;
    overflow: hidden;
    ```
- **Board Stage (`.board-stage`):**
  - Display: `flex: 0 0 auto; display: flex; align-items: center; justify-content: center; width: 100%; overflow: hidden; padding: 0.25rem; box-sizing: border-box;`
  - Board sizing: `inline-size: min(96vw, 46vh); block-size: min(96vw, 46vh); aspect-ratio: 1 / 1;`
  - This sizing ensures the square board fits fully within the top half of the screen while reserving at least 54% of vertical viewport height for the HUD sidebar on phones (NFR-6).
- **HUD Sidebar (`.hud-sidebar`):**
  - Display: `flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; overflow: hidden; width: 100%; border-block-start: 1px solid var(--color-line); background: var(--color-surface); padding: 0.5rem; gap: 0.5rem; box-sizing: border-box;`

### Clean Architecture & Non-Functional Constraints
- **Presentation layer only (`src/app/game/`):** Pure CSS layout and template restructuring. Zero engine, domain, or application layer changes (NFR-2).
- **No scrollbars on viewport root (NFR-6):** `overflow: hidden` on `.app-shell` and its macro containers prevents window-level vertical or horizontal scrollbars across all screen widths down to 360px.
- **Store integration:** Retains reactive signals from `GameScreenStore` and `RoomSessionStore`.
- **i18n & Accessibility:** Semantic landmarks `<main>` (`aria-label` via `t('board.aria_label')`) and `<aside>` (`aria-label` via `t('side_panel.aria_label')`).

---

## Acceptance criteria

- [x] The game screen DOM is restructured into an `.app-shell` containing `.board-stage` (`<main>`) and `.hud-sidebar` (`<aside>`) (AC-1).
- [x] On viewports ≥960px wide, `.app-shell` renders as a 2-column grid `minmax(480px, min(88vh, 58vw)) minmax(360px, 1fr)` filling `100dvh` (AC-2).
- [x] On viewports ≥960px wide, the board maintains `aspect-ratio: 1 / 1` and scales dynamically up to `min(88vh, 58vw)` height without vertical or horizontal clipping (AC-3).
- [x] On viewports ≤959px wide, `.app-shell` renders as a single-column flex column filling `100dvh` (AC-4).
- [x] On viewports ≤959px wide, the board scales to `min(98vw, 50vh)` with `aspect-ratio: 1 / 1`, maximizing board and center square area while reserving the remaining vertical space for `.hud-sidebar` (AC-5).
- [x] On viewports ≤959px wide, `.hud-sidebar` occupies `flex: 1 1 0` with `min-height: 0` and flex-column layout (AC-6).
- [x] Neither desktop nor mobile viewports produce document/window level scrollbars (`overflow: hidden` on container roots) (AC-7).
- [x] Situation overlays for complex interactions (auctions, trade, settlement, jail, insolvency, toasts, winner modal) continue to render as accessible top-layer modals above the new shell layout, while routine buy offers present primary in-place in the center stage per US-F13.12 (AC-8).

---

## Testing use cases

### TC-F13.11.1 — Desktop 2-column macro layout and fluid board scaling
**Kind:** manual · **Needs:** single tab; desktop viewport ≥960px (tested at 1440 × 900 px and 1024 × 768 px); started game (≥2 players)
**Preconditions:** Game started, board rendered on game screen.
**Steps:**
1. Open the game screen at 1440 × 900 px viewport → `.app-shell` renders as a 2-column grid with `.board-stage` on the left and `.hud-sidebar` on the right (AC-1, AC-2).
2. Inspect `.board-stage` and board dimensions in DevTools → board has `aspect-ratio: 1 / 1` and scales dynamically to ~792 px (88% of 900 px viewport height) without clipping or distortion (AC-3).
3. Inspect window and body elements → verify no horizontal or vertical window scrollbars appear (`overflow: hidden` enforced) (AC-7).
4. Resize viewport to 1024 × 768 px → board scales proportionally down to ~675 px while `.hud-sidebar` retains at least 360 px width (AC-2, AC-3).
**Expected:** Desktop viewports present a spacious 2-column layout with fluid board scaling constrained to 88% viewport height.
**Proves:** AC-1, AC-2, AC-3, AC-7; UI-9, NFR-6, D16.
**Status:** passed 2026-11-30

### TC-F13.11.2 — Mobile single-column layout on iPhone 14 Pro and 360px viewports
**Kind:** manual · **Needs:** single tab; DevTools mobile simulation (iPhone 14 Pro 393 × 852 px, and 360 × 640 px); started game
**Preconditions:** Game started on mobile viewport.
**Steps:**
1. Set DevTools viewport to iPhone 14 Pro (393 × 852 px portrait) → layout renders as a single-column flex column filling `100dvh` (AC-4).
2. Measure the board dimensions → board has `aspect-ratio: 1 / 1` and width/height is ~385 px (`min(98vw, 50vh) = min(385px, 426px)`) (AC-5).
3. Inspect `.hud-sidebar` → sidebar occupies remaining ~460 px of vertical height (`flex: 1 1 0; min-height: 0;`), providing ample room for player summary, action feed, and controls bar (AC-5, AC-6).
4. Verify document root → zero horizontal or vertical window scrollbars are present (AC-7).
5. Switch DevTools to 360 × 640 px viewport → board scales down to ~320 px (`min(98vw, 50vh) = min(352.8px, 320px) = 320px`), `.hud-sidebar` occupies remaining vertical space without overflow (AC-5, AC-7).
**Expected:** Mobile viewports distribute vertical screen estate cleanly between square board and HUD sidebar with zero page jitter or scrollbars.
**Proves:** AC-4, AC-5, AC-6, AC-7; UI-9, NFR-6.
**Status:** passed 2026-11-30

### TC-F13.11.3 — Dynamic resizing across 960px breakpoint boundary
**Kind:** manual · **Needs:** single tab; resizable browser window; started game
**Preconditions:** Game started, browser window open.
**Steps:**
1. Drag browser window width from 1100 px down to 940 px → at 959 px, layout transitions smoothly from 2-column grid to 1-column flex layout (AC-2, AC-4).
2. Inspect transition moment → no flickering, text overflow, or horizontal scrollbar appears (AC-7).
3. Drag window width back above 960 px → layout seamlessly reverts to 2-column grid (AC-2).
**Expected:** Transition across the 960 px breakpoint is instantaneous and visual alignment is preserved.
**Proves:** AC-2, AC-4, AC-7; NFR-6.
**Status:** passed 2026-11-30

### TC-F13.11.4 — Modal overlay rendering atop restructured app shell
**Kind:** manual · **Needs:** two tabs; desktop and mobile viewports; started game
**Preconditions:** Game started; trigger an auction or trade offer.
**Steps:**
1. In desktop view, trigger an auction or open a trade offer → overlay opens modally above `.app-shell` centered on screen (AC-8).
2. Verify board stage and HUD sidebar remain visible underneath the semi-transparent backdrop without layout shift (AC-8).
3. Repeat on mobile viewport → modal overlay covers viewport appropriately while preserving backdrop interactivity lock (AC-8).
**Expected:** Modals and dialogs mount cleanly above `.app-shell` without layout regressions.
**Proves:** AC-8; UI-1, UI-3, UI-9.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **Supersedes legacy grid:** This story replaces the initial 3-region grid from [[us-f13.1-layout-roster-deeds]] and the desktop-only collapse experiment from [[us-f13.10-togglable-panel-centre-info]]. The new 2-column grid provides dedicated, proportional space for HUD elements without needing to toggle the sidebar off to see the board clearly.
- **Zero-scrollbar contract:** Building upon [[us-f13.6-responsive-board-scaling]], `.app-shell` enforces `overflow: hidden` and `height: 100dvh` globally.
- **Sub-story integration:** Children components of `.hud-sidebar` are delivered by [[us-f13.13-players-accordion-panel]], [[us-f13.14-elastic-action-feed]], and [[us-f13.15-ergonomic-controls-bar]]; center board viewport enhancements are delivered by [[us-f13.12-centre-board-viewport]].
- **Amended 2026-11-30 ([[decisions]] D44, [[us-f13.16-board-ergonomics-toast-retirement]]):** Transient `<app-toasts />` referenced in AC-8 is retired.
