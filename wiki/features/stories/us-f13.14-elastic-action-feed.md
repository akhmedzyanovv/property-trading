# US-F13.14 — Game log panel (Elastic scrollable action feed)

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-13, NFR-6, NFR-7, [[decisions]] D16, [[adr-0003-visual-design-typography]]
**Depends on:** [[us-f13.11-app-shell-restructuring]], [[us-f13.4-notifications-messages]], [[us-f13.9-message-log-always-scroll]]
**Status:** Done (reviewed 2026-11-08)
**Manual check:** passed 2026-11-30

**As a** player
**I want** an elastic, scrollable action feed that fills available vertical space in the HUD sidebar without empty gaps
**so that** I have continuous visibility into the game history, clear turn boundaries, and readable system metadata.

---

## Context for the architect (rules in force)

Previously, the message log (`message-log.html` / `message-log.css`, US-F13.4 / US-F13.9) had fixed height constraints (`grid-template-rows`) in `side-panel.css`, which left awkward empty beige gaps when properties were collapsed or on high-resolution screens. In addition, turn transitions were visually indistinguishable from routine dice rolls, and technical metadata (such as 64-bit deck seeds, D27) blended into general gameplay messages.

This story delivers an **Elastic Scrollable Action Feed**:
1. **Dynamic Elastic Sizing:**
   - Occupies Order 2 in `.hud-sidebar`.
   - Flex properties: `flex: 1 1 auto; min-height: 120px; overflow-y: auto;`
   - Dynamically expands to absorb all available vertical height between the Players Accordion (Order 1) and the Controls Bar (Order 3), eliminating dead whitespace.
2. **Turn Transition Banners:**
   - Turn initialization entries (`LogKind === 'turn-started'` or turn boundary events) are highlighted with a prominent left accent border (`3px solid #2E6B34`), warm background (`#F3EFE6`), and bold font weight (`Inter 700`).
3. **Muted Monospace System Metadata:**
   - Setup, room topic, and 64-bit deck seeds (ADR-0005, D27) render in muted monospace (`0.76–0.78rem`, `var(--font-numeric)` / `ui-monospace`) with muted ink (`#76897D`).
4. **Monetary Figures Alignment:**
   - Cash amounts (£) render in `IBM Plex Mono 500` tabular figures (`var(--font-numeric)`).
5. **Auto-Scroll Contract:**
   - Preserves unconditional auto-scroll to the bottom upon receipt of new events (US-F13.9), while supporting smooth manual upward scroll to review history.

### DOM & Styling Specifications

#### 1. Container (`.log` in `app-message-log`)
- Host & List styling:
  ```css
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 120px;
  overflow-y: auto;
  margin: 0;
  padding: 0.5rem;
  background: var(--color-surface-raised, #FFFDF5);
  border: 1px solid var(--color-line);
  border-radius: 8px;
  box-shadow: var(--shadow-raised);
  gap: 0.35rem;
  box-sizing: border-box;
  ```

#### 2. Entry Types & Styling
- **Base Entry (`.log__entry`):**
  - Font: `Inter 400`, size `0.78rem`, line-height `1.35`, color `var(--color-ink)`.
- **Turn Transition (`.log__entry--turn`):**
  ```css
  border-inline-start: 3px solid #2E6B34;
  background: #F3EFE6;
  font-weight: 700;
  padding: 0.35rem 0.5rem;
  margin-block-start: 0.25rem;
  border-radius: 0 4px 4px 0;
  color: #1E3D27;
  font-size: 0.8rem;
  ```
- **System Metadata (`.log__entry--setup`, `.log__entry--metadata`):**
  ```css
  font-family: var(--font-numeric), ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: clamp(0.74rem, 1.8cqi, 0.78rem);
  color: var(--color-ink-muted, #76897D);
  line-height: 1.3;
  padding: 0.15rem 0.25rem;
  ```
- **Monetary Amounts (`.log__amount`):**
  ```css
  font-family: var(--font-numeric);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-ink);
  ```
- **Blocking Entry (`.log__entry--blocking`):**
  - Left border: `3px solid var(--color-warning)`.
  - Tag: `.log__tag` chip with uppercase label (e.g. `BLOCKED`).

### Clean Architecture & State Derivation
- **Presentation layer only (`src/app/game/panel/`):** Listens to `store.log()` from `GameScreenStore`.
- **NFR-2:** Pure projection over deterministic command log items (`LogEntry`).
- **i18n:** Catalog keys via `TranslateService`.

---

## Acceptance criteria

- [x] Action feed occupies order 2 in `.hud-sidebar` with `flex: 1 1 auto; min-height: 120px; overflow-y: auto;`, filling all available vertical space with no empty background gap (AC-1).
- [x] Turn transition log entries render with a bold left accent border (`3px solid #2E6B34`), warm background (`#F3EFE6`), and bold weight (AC-2).
- [x] System metadata (deck seeds, room setup) renders in muted monospace (`0.76–0.78rem`, ui-monospace) (AC-3).
- [x] All monetary amounts within log entries are rendered in IBM Plex Mono 500 tabular figures (AC-4).
- [x] Blocking entries preserve warning border and uppercase warning chip tag (AC-5).
- [x] Action feed automatically scrolls to the bottom on every new incoming game event (AC-6).
- [x] Manual upward scrolling allows inspecting earlier entries without jitter or layout breakage (AC-7).

---

## Testing use cases

### TC-F13.14.1 — Elastic vertical expansion filling HUD sidebar space without gaps
**Kind:** manual · **Needs:** single tab; desktop viewport ≥960px (at 900px and 1200px viewport heights); started game
**Preconditions:** Game started; players accordion collapsed.
**Steps:**
1. Open the game screen on a large monitor (1440 × 900 px) → inspect `.hud-sidebar` (AC-1).
2. Measure the height of `.log` → action feed flexes to fill all available vertical height between the top accordion and the bottom controls bar (AC-1).
3. Verify surrounding area → no empty beige void or unpainted gap exists in the sidebar (AC-1).
4. Expand the players accordion (US-F13.13) → action feed smoothly shrinks its height (`flex: 1 1 auto`) to accommodate the expanded drawer while maintaining at least 120px height (AC-1).
5. Collapse the players accordion → action feed smoothly expands back to occupy the freed height (AC-1).
**Expected:** The action feed acts as an elastic spring, adapting dynamically to the height of adjacent elements without layout gaps.
**Proves:** AC-1; UI-9, NFR-6.
**Status:** passed 2026-11-30

### TC-F13.14.2 — Visual styling for turn transitions, system metadata, and monetary amounts
**Kind:** manual · **Needs:** single tab; game with setup logs and ongoing turns
**Preconditions:** Game started; setup log and at least one complete turn present in history.
**Steps:**
1. Scroll to the top of the feed and inspect the room setup log entry → entry displays in muted monospace (`0.76–0.78rem`, `#76897D`) showing deck seeds (AC-3).
2. Locate a turn-start entry ("Player 1's Turn Begins") → entry displays prominent green left border (`3px solid #2E6B34`), warm background (`#F3EFE6`), and bold text (AC-2).
3. Inspect a rent or property purchase log line → cash amount (e.g. `£200`, `£14`) renders in IBM Plex Mono 500 tabular figures (AC-4).
4. Trigger an auction or debt settlement → blocking log entry renders with amber warning bar and `BLOCKED` tag (AC-5).
**Expected:** The action feed presents clear visual hierarchy distinguishing system metadata, turn boundaries, financial transactions, and blocking states.
**Proves:** AC-2, AC-3, AC-4, AC-5; UI-13, ADR-0003.
**Status:** passed 2026-11-30

### TC-F13.14.3 — Unconditional auto-scroll on incoming log events (2 tabs)
**Kind:** manual · **Needs:** two tabs; started game
**Preconditions:** Game started; both players seated.
**Steps:**
1. (2 tabs) In Tab A, roll the dice and perform moves → Tab A's action feed automatically scrolls to show the latest entry at the bottom (AC-6).
2. In Tab A, scroll up to read earlier history → earlier entries are visible and stable (AC-7).
3. In Tab B, take a turn action (e.g. buy a property or pay tax) → in Tab A, as soon as the new event arrives, the feed automatically scrolls to the bottom to display the new entry (AC-6).
**Expected:** Feed remains anchored to latest events while supporting manual browsing between actions.
**Proves:** AC-6, AC-7; UI-13.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **Eliminating the beige gap:** Prior versions had fixed grid rows in the sidebar (`auto minmax(0, 1.2fr) minmax(0, 1fr)`), which failed on tall viewports. Setting `.log` to `flex: 1 1 auto; min-height: 120px;` guarantees the sidebar is always fully utilized.
- **Cognitive pacing:** Distinct turn transition banners (`3px solid #2E6B34`) help players visually parse turn transitions in multi-player asynchronous play.
