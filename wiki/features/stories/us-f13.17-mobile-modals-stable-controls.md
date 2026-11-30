# US-F13.17 — Mobile modal fit, legible controls text & stable primary control slots

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-10, UI-14, FR-E1, NFR-2, NFR-5, NFR-6, NFR-9, [[decisions]] D16, D17, D43, D45
**Depends on:** [[us-f13.3-state-controls-mapping]], [[us-f13.11-app-shell-restructuring]], [[us-f13.12-centre-board-viewport]], [[us-f13.15-ergonomic-controls-bar]], [[us-f13.16-board-ergonomics-toast-retirement]]
**Status:** Done (reviewed 2026-11-30) · **Manual check:** passed 2026-11-30

**As a** player on mobile or desktop
**I want** every modal dialog to fit comfortably inside mobile viewports, every control button label to read cleanly without clipping, and the primary turn button (`Roll` / `Roll again` / `Buy`) to stay at the exact same screen position across all game states
**so that** I can read and interact with modals on small phones and repeatedly tap the primary game action without hunting across shifting rows or columns.

---

## Context for the architect (rules in force)

Three ergonomic issues discovered in post-Wave 6/7 mobile and desktop testing are resolved together under user decisions [[decisions]] **D45** (2026-11-30):

### 1. Mobile Modal Width & Overflow Containment
Currently:
- `<app-overlay-host>` (`src/app/game/overlays/overlay-host.css`) sets `.overlay__card` to `inline-size: min(30rem, calc(100vw - 2rem))` and `padding: 1.25rem 1.5rem` **without `box-sizing: border-box`**, causing the rendered card (`100vw + 1rem + 2px`) to overflow mobile viewports (`360px`–`393px`).
- `AuctionComponent` (`auction.component.css`) puts `<input type="number" class="auction__input">` (`flex: 1` without `min-width: 0`) beside `+£10`/`+£50` quick buttons in `.auction__input-row`, pushing controls beyond the card edge.
- Nested dialogs (`JailComponent`, `SettlementComponent`, `InsolvencyWizardComponent`) duplicate `padding: 1.5rem` inside `.overlay__card`, wasting horizontal width (and `.insolvency-dialog` lacks `box-sizing: border-box`, while `.metrics-grid` uses `repeat(3, 1fr)` unconditionally).
- Standalone `<dialog>` modals (`DeedCard`, `BuildSellPanel`, `MortgageLiftPanel`, `WinnerModalComponent`) also lack `box-sizing: border-box` and/or exceed mobile target widths (`DeedCard` `.deed__card` overflows `100vw` identically to `.overlay__card`).

**Required rules for all modals:**
1. **Viewport width target:** On mobile viewports (`≤959px`, tested at `360px` and `393px`), every modal card/dialog MUST fit within **`min(26rem, calc(100vw - 2.5rem))`** (~`320px` on a `360px` screen, ~`353px` on `393px`), with `max-inline-size: calc(100vw - 2.5rem)` and **`box-sizing: border-box`** enforced on all dialog hosts and cards (`OverlayHost` `.overlay__card`, `DeedCard` `.deed__card`, `BuildSellPanel` `.build-sell-dialog`, `MortgageLiftPanel` `.mortgage-lift-dialog`, `WinnerModalComponent` `.winner-dialog`). On desktop (`≥960px`), wider panel caps (`BuildSellPanel` / `MortgageLiftPanel` / `TradeOfferComposerComponent` up to `580px`–`680px`) remain permitted as long as mobile stays `≤ min(26rem, calc(100vw - 2.5rem))`.
2. **No double horizontal padding:** Nested overlay views (`Auction`, `BuyOffer`, `TradeOffer`, `Jail`, `Settlement`, `Insolvency`) must NOT add redundant `1.5rem` outer padding inside `.overlay__card`; keep mobile modal horizontal padding compact (e.g. `1rem` on `.overlay__card` at `≤959px` and `0` outer padding on inner dialog containers).
3. **Zero internal horizontal overflow:**
   - `AuctionComponent`: `.auction__input` MUST include `min-width: 0; width: 100%; box-sizing: border-box;` so `<input type="number">` shrinks cleanly next to `+£10` / `+£50`, and `.auction__actions` wraps safely if needed on very narrow screens.
   - `BuildSellPanel` mobile button pair: on mobile (`≤959px`), `.build-sell-site__actions` MUST keep the `Build` and `Sell` buttons side-by-side on **one horizontal row** (e.g. a 2-column grid `repeat(2, minmax(0, 1fr))` spanning row width), even when both buttons are disabled with `.build-sell-site__reason` below them (reason text wraps inside its column without forcing `Sell` onto a second row; `≥44px` touch target preserved).
   - `SettlementComponent`, `InsolvencyWizardComponent`, `TradeOfferComposerComponent`, `MortgageLiftPanel`: all inputs use `min-width: 0; max-width: 100%; box-sizing: border-box;`; flex action/property rows wrap cleanly (`flex-wrap: wrap` / `min-width: 0`) instead of clipping; `.insolvency-dialog` `.metrics-grid` adapts cleanly on narrow mobile (`≤420px`); `.mortgage-lift-btn` allows wrapping if needed on very narrow rows.
4. **Vertical containment preserved:** All modals keep `max-block-size: calc(100dvh - 2rem)` with internal scrolling (`overflow-y: auto`), never causing document/window scrollbars ([[us-f13.11-app-shell-restructuring]] AC-7).
5. **No focus border on modal close buttons:** Suppress browser `:focus` and `:focus-visible` outline/border (`outline: none; box-shadow: none;`) on all modal close `<button>` elements (`.overlay__close`, `.build-sell-card__close`, `.mortgage-lift-card__close`, `.winner-dialog__close`, `.deed__close`, `.close-button` in Jail/Settlement/Insolvency, and `.center-deed__close`), preventing an unwanted focus box when native `<dialog>.showModal()` autofocuses the close button on open or tap. Preserve `aria-label`, `44px` hit target on `.overlay__close`/`.deed__close`, and `ESC`/backdrop dismissal.

---

### 2. Fixed Two-Row Ergonomic Controls Bar & Stable Primary Slots
Previously (`controls-bar.html` / `controls-bar.css`, [[us-f13.15-ergonomic-controls-bar]]), `store.controls()` rendered into a flat 4-column grid with conditional `.controls__status` above and conditional `.controls__reason` below. Consequently:
- `Roll` jumped horizontally across columns (`col 1` → `col 3` on `buy-decision` → `col 2/3` on `jailed-turn` → hidden off-turn).
- Row count toggled between 1 and 2 rows (`my-roll` vs. `buy-decision`/`jailed-turn`/`auction`/`trade-offer`/`debt`), shifting Row 1 vertically upward/downward because `:host` is bottom-docked (`margin-top: auto`).
- On `360px` mobile, 4-column tracks (`~70px`–`84px`) clipped multi-word labels like `"Mortgage / Lift"` and `"Build / Sell"` with ellipsis.

**Required structure for `<app-controls-bar>` on BOTH desktop (`≥960px`) and mobile (`≤959px`):**

1. **Row 1 — Primary Zone (fixed height, fixed 2-slot horizontal geometry):**
   - Renders as a **2-slot horizontal track** (`Slot 1` | `Slot 2`) whose position, height, and column widths NEVER shift across any active-game state.
   - **Slot 1 (Main Turn Action — exact fixed screen coordinates):**
     - When viewer's turn awaiting roll (`my-roll`): **`Roll`** (or **`Roll again`** on doubles, **`Roll for first turn` / `Roll for tie-break`** during opening roll-off) — warm-sage primary styling (`.controls__button--primary-turn`).
     - When viewer landed on an unowned property (`buy-decision`, FR-E1): **`Buy`** (primary styling; disabled with `'not-enough-cash'` if cash < printed price). *Inline `Buy` / `Decline` in the center mint stage ([[decisions]] D43, [[us-f13.12-centre-board-viewport]]) remain active in parallel.*
     - When viewer is jailed at turn start (`jailed-turn`): **`Roll`** (doubles roll — primary styling).
     - When it is **NOT** the viewer's turn, or the turn is auto-resolving / ended, or a blocking flow holds the roll (`ambient`, `turn-ended`, `resolving`, `auction`, `debt-resolution`, `roll-off` already rolled / sat out, `trade-offer` waiting): **Slot 1 stays present in the exact same box** as a muted/disabled state showing the waiting/blocking label (e.g., `"Waiting for Player 2"`, `"Auction in progress"`, `"Debt resolution in progress"`, `"You rolled 3 + 4"`), rather than disappearing or collapsing! (Amends the 2026-10-23 row-12 "no Roll control" layout note in [[us-f13.3-state-controls-mapping]] purely for visual stability; `NFR-5` command truthfulness is preserved because the button is `disabled`.)
   - **Slot 2 (Paired Decision Slot — fixed right-half geometry):**
     - `buy-decision` (viewer): **`Decline`** (triggers immediate auction, D2).
     - `jailed-turn` (viewer): **`Pay £50`** (disabled with `'not-enough-cash'` if cash < £50, D35).
     - `trade-offer` (recipient / confirming initiator): **`Accept`**.
     - `auction`: **`Bid`** (enabled on viewer's slot, disabled with slot/passed/cash reason otherwise; clicking opens Auction overlay).
     - `debt-resolution`: **`Settlement`** (for debtor) or **`Accept`** (for creditor).
     - `game-over` (winner): **`Close room`** (with Slot 1 = **`Winner screen`**).
     - When a state has no paired decision (e.g. `my-roll`, `ambient`): Slot 2 remains a visually quiet/reserved empty track of the same dimensions so **Slot 1 never widens or shifts horizontally**.

2. **Row 2 — Permanent Management / Any-Time Row (fixed 3-column grid):**
   - Directly beneath Row 1, ALWAYS renders the 3 any-time management actions in a fixed 3-equal-column grid (`repeat(3, minmax(0, 1fr))`):
     1. **`Build / Sell`**
     2. **`Trade`**
     3. **`Mortgage / Lift`**
   - Available during own turn, others' turns, and from Jail (FR-I5, D17); disabled with reason during `auction` (A2) and `debt-resolution` (`Trade` only, D13; `Build / Sell` & `Mortgage / Lift` stay enabled for debtor liquidation). During opening `roll-off`, Row 2 may either render disabled/muted or remain visibly consistent without altering Row 1's position once turns begin.
   - **Mobile label legibility (`NFR-6`, `≥44px` touch targets):** With 3 columns instead of 4 (`~102px+` per button on `360px` screens) plus compact mobile typography (`font-size: ~0.8rem`–`0.85rem`, compact horizontal padding, and allowing clean 2-line wrap `white-space: normal; line-height: 1.15; text-wrap: balance;` instead of `white-space: nowrap; text-overflow: ellipsis;`), **`"Mortgage / Lift"`**, **`"Build / Sell"`**, and **`"Trade"`** render in full with **zero ellipsis truncation** on `360px` and `393px` screens while keeping `min-block-size: 44px`.

3. **Contextual / Overflow Actions & Status/Reason Readout (Zero-Shift Geometry Invariant):**
   - All remaining state-specific controls from [[us-f13.3-state-controls-mapping]] — **`Use GOOJF`** (Jail, when ≥1 card held), **`Reject`** (Trade offer), **`Pass`** (Auction), **`Insolvency` / `Declare Bankruptcy`** (Debtor in Debt), **`Reject` / `Counter`** (Creditor in Debt) — plus disabled-with-reason feedback (`UI-14`) and status text MUST remain accessible without ever shifting the `(X, Y)` coordinates or dimensions of Row 1 or Row 2!
   - **Architectural requirement:** `<app-controls-bar>` MUST maintain a **constant vertical footprint** across active game states (so bottom-docking in `.hud-sidebar` never pushes Row 1 upward or downward when status messages, disabled reasons, or extra contextual controls appear/disappear):
     - Extra contextual actions (`Use GOOJF`, `Reject`, `Pass`, `Insolvency`, `Declare Bankruptcy`, `Counter`) and the status/reason readout live in a **dedicated, pre-allocated constant-height contextual/status band** (e.g., fixed `min-block-size` / reserved track *below* Row 2, or shared fixed-height status+chip strip) — never pushing Row 1 down from above and never wrapping Row 1 or Row 2 into extra rows.
     - Full `UI-14` disabled reasons stay readable via `title` tooltip + the dedicated constant-height reason/status readout (never inflating button slot heights inline).
   - **i18n & Clean Architecture (`NFR-2`, `NFR-5`, `NFR-9`):**
     - `deriveControls` (`src/domain/game/view/controls-mapping.ts`) remains a pure projection over engine `GameSnapshot` + `me` with zero hidden UI state. Any slot-role/ordering adjustments in `controls-mapping.ts` or presentation slot projection in `ControlsBar` must keep `NFR-5` truthfulness (no active button whose command the sequencer would reject) and use existing/cataloged `MessageId` keys in `messages.en.ts` (no hardcoded strings).

---

### 3. Mobile Center HUD Pill Single-Line & Enlarged Mint Stage (amends [[us-f13.12-centre-board-viewport]])
- **Single-line `.hud-pill`:** Inside `.hud-pill` (`src/app/game/board/board-surface.css`), `.hud-pill__turn` MUST allow shrinking (`min-width: 0; flex: 1 1 auto;`) with ellipsis truncation if needed, while `.hud-pill__dice` and `.hud-dice__total` MUST enforce `flex-shrink: 0; white-space: nowrap;` so the dice faces `[D1][D2]` and total `= Sum` ALWAYS stay on one horizontal row on mobile (`360px`–`393px`).
- **Slightly enlarged inner mint stage:** Now that [[us-f13.16-board-ergonomics-toast-retirement]] aligned right-column spaces `31–39` to `col: 13`, the inner sand ring (`row 2`, `col 2`, `row 12`, `col 12`) surrounds all four edge sides uniformly. Slightly expand `.center-mint-stage` / reduce `.centre-well` outer sand margin beyond `inset: calc(200% / 13)` so the green mint stage fits `.hud-pill`, watermark, and `.center-deed` more comfortably on mobile, **while ensuring zero overlap or visual clipping against the four `2×2` corner tiles (`0`, `10`, `20`, `30`) or any perimeter space** (exact geometry is an architect decision).

---

## Acceptance criteria

- [x] **AC-1 (Mobile modal width & overflow):** On `360 × 640` px and `393 × 852` px viewports, all `OverlayHost` modals (`Auction`, `BuyOffer`, `TradeOffer`, `Jail`, `Settlement`, `Insolvency`) and standalone dialogs (`DeedCard`, `BuildSellPanel`, `MortgageLiftPanel`, `WinnerModal`) use `box-sizing: border-box`, fit within `min(26rem, calc(100vw - 2.5rem))` (~`320px` on `360px` screens) with visible backdrop margin on both sides, and produce zero horizontal overflow (`scrollWidth <= clientWidth`).
- [x] **AC-2 (Internal modal layout integrity & Build/Sell single-row pair):** Inside `AuctionComponent`, the bid `<input type="number">` shrinks cleanly (`min-width: 0`) beside `+£10`/`+£50` without overflowing; `Jail`, `Settlement`, `Insolvency`, `TradeOffer`, and `MortgageLift` remove redundant nested outer padding on mobile and wrap action/input rows cleanly without clipped buttons or inputs; inside `BuildSellPanel` on mobile (`360px`/`393px`), `Build` and `Sell` buttons stay side-by-side on **one row** even when both are disabled with red reason text underneath.
- [x] **AC-3 (No clipped button titles on mobile):** On `360 × 640` px and `393 × 852` px viewports, all buttons in `<app-controls-bar>` — specifically `"Mortgage / Lift"`, `"Build / Sell"`, `"Trade"`, `"Roll again"`, `"Buy"`, `"Decline"`, `"Pay £50"`, `"Use GOOJF"`, `"Accept"`, `"Reject"` — display their full text cleanly without `...` ellipsis truncation while maintaining `min-height: 44px` (`WCAG` touch target).
- [x] **AC-4 (Primary slot stability across states — mobile & desktop):** On both mobile (`360px` / `393px`) and desktop (`1440 × 900`), Slot 1 of Row 1 (`Roll` → `Roll again` → `Buy` → off-turn disabled waiting state) occupies the exact same `(x, y, width, height)` bounding box across `my-roll`, `doubles-again`, `buy-decision`, `jailed-turn`, `ambient`, `resolving`, `turn-ended`, `auction`, `trade-offer`, and `debt-resolution` (measured `≤ 1px` variance).
- [x] **AC-5 (Row 1 / Row 2 separation & zero vertical jump):** Row 1 holds Slot 1 (main turn action / muted waiting state) + Slot 2 (paired decision: `Decline`, `Pay £50`, `Accept`, `Bid`, `Settlement`/`Accept`, `Close room`, or empty reserved track); Row 2 holds the fixed 3-column any-time row (`Build / Sell`, `Trade`, `Mortgage / Lift`). Neither Row 1 nor Row 2 shifts vertically when status text, disabled reasons, or contextual actions appear/disappear.
- [x] **AC-6 (Contextual actions & D43 center-stage parity):** Additional contextual actions (`Use GOOJF`, `Reject`, `Pass`, `Insolvency`, `Declare Bankruptcy`, `Counter`) remain reachable via the non-shifting contextual band and/or their auto-opened modals without moving Row 1 or Row 2; `Buy` and `Decline` also remain active in-place on the center mint stage deed card (`D43`, [[us-f13.12-centre-board-viewport]]).
- [x] **AC-7 (Rules & i18n integrity):** `UI-14` disabled-with-reason and `NFR-5` command ownership stay 100% enforced; `npm run test:unit`, `npm run test:once`, `npm run lint`, and `npm run build` pass with zero hardcoded strings (`NFR-9`) and zero engine rule changes (`NFR-2`).
- [x] **AC-8 (No modal close-button focus border):** Opening or tapping any modal (`OverlayHost` overlays, `DeedCard`, `BuildSellPanel`, `MortgageLiftPanel`, `WinnerModal`, center deed) renders zero visible focus outline/border on its close (`×`) button.
- [x] **AC-9 (Single-row HUD pill & enlarged mint stage):** On `360 × 640` px and `393 × 852` px viewports, `.hud-pill` renders the turn badge and `[D1][D2] = Sum` strictly on one horizontal row without wrapping, and `.center-mint-stage` is slightly enlarged into the inner sand ring without overlapping or being clipped by any `2×2` corner or perimeter board space.

---

## Testing use cases

### TC-F13.17.1 — All modals fit cleanly within 360px and 393px mobile viewports (no horizontal overflow)
**Kind:** manual · **Needs:** two tabs in one room; DevTools mobile emulation at `360 × 640` px and `393 × 852` px; started game with buildable/mortgageable properties, Auction, Trade, Jail, Settlement, and Insolvency triggered
**Preconditions:** Game started on mobile viewport (`360 × 640` px, then repeat on `393 × 852` px).
**Steps:**
1. Land on an unowned property and click **Decline** → **Auction** modal opens. Inspect modal card edges, bid input, `+£10` / `+£50` buttons, and `Place bid` / `Pass` buttons → card sits ~320px wide with visible backdrop margin on left and right; `+£50` button is completely inside the card with zero horizontal clipping or scrollbar (AC-1, AC-2).
2. Open **Trade** composer, **Build / Sell**, and **Mortgage / Lift** modals → each dialog sits centered inside the viewport with visible outer margins, zero horizontal overflow, and zero focus border on the `×` close button; in **Build / Sell** on a site where **both** `Build` and `Sell` are disabled with red reason text underneath, the two buttons remain side-by-side on **one horizontal row** (`Build` left, `Sell` right) with reasons cleanly below each button (AC-1, AC-2, AC-8).
3. Trigger **Jail** modal, **Settlement** modal, and **Insolvency Wizard** modal → no cramped double-padding, zero focus border on `×` close buttons, and metrics/inputs/buttons fit without horizontal scrolling (AC-1, AC-2, AC-8).
4. Tap a board space (check center deed `×` close button) and trigger **Deed Card** modal fallback (if opened) or **Winner** modal → fits cleanly inside mobile viewport margins with no close-button focus border (AC-1, AC-8).
**Expected:** Every modal on `360px` and `393px` screens fits comfortably inside the viewport with symmetric side margins, single-row Build/Sell disabled pairs, zero horizontal clipping, and no focus border on close buttons.
**Proves:** AC-1, AC-2, AC-8; UI-9, NFR-6, D45.
**Status:** passed 2026-11-30

### TC-F13.17.2 — Controls bar labels fit without ellipsis truncation on 360px mobile
**Kind:** manual · **Needs:** single tab (or two tabs for trade/jail); DevTools mobile emulation at `360 × 640` px and `393 × 852` px; started game
**Preconditions:** Game started; controls bar visible at bottom of HUD sidebar.
**Steps:**
1. On `360 × 640` px, inspect Row 2 (`Build / Sell`, `Trade`, `Mortgage / Lift`) → all three labels render in full without `...` ellipsis truncation, and each button is at least `44px` tall (AC-3).
2. Advance through `my-roll` (**`Roll`**), `doubles-again` (**`Roll again`**), `buy-decision` (**`Buy`**, **`Decline`**), `jailed-turn` with GOOJF (**`Roll`**, **`Pay £50`**, **`Use GOOJF`**), and `trade-offer` (**`Accept`**, **`Reject`**) → every visible control label reads completely without clipping or overlapping adjacent buttons (AC-3).
3. Verify on `393 × 852` px → clean spacing and `≥ 44px` touch targets preserved (AC-3).
**Expected:** Every control button label including `"Mortgage / Lift"` and `"Build / Sell"` is fully legible on small phones.
**Proves:** AC-3; UI-9, NFR-6, D45.
**Status:** passed 2026-11-30

### TC-F13.17.3 — Primary button (`Roll` / `Roll again` / `Buy`) never jumps across states on mobile and desktop (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; tested at both `393 × 852` px mobile and `1440 × 900` px desktop; started game seeded with an unowned property ahead of Player A, a GOOJF card / Jail trigger, and tradeable cash/property
**Preconditions:** Player A's turn awaiting roll; place cursor (desktop) or inspect element bounding box (DevTools) over **Slot 1** (`Roll` button).
**Steps:**
1. (2 tabs) On Tab A (`my-roll`), note the exact `(x, y)` position and size of the **`Roll`** button in Slot 1, and verify **`Build / Sell`**, **`Trade`**, **`Mortgage / Lift`** sit in the 3-column Row 2 below it (AC-4, AC-5).
2. Click **`Roll`** without moving the pointer; if doubles are rolled (`doubles-again`), check Slot 1 → **`Roll again`** stays in the exact same `(x, y)` coordinates under the pointer (AC-4).
3. Land on an unowned property (`buy-decision`) → **`Buy`** appears in the exact same Slot 1 position under the pointer (`Decline` in Slot 2); **`Buy` / `Decline`** also remain visible in the center mint stage deed card (`D43`); Row 2 stays stationary below Row 1 (AC-4, AC-5, AC-6).
4. Click **`Buy`** (or **`Decline`** → resolve Auction) until turn rotates to Player B (`ambient`) → on Tab A, Slot 1 stays in the exact same space showing the muted/disabled waiting state (`Waiting for Player 2's roll`), and Row 2 (`Build / Sell`, `Trade`, `Mortgage / Lift`) does NOT shift left or up (AC-4, AC-5).
5. Trigger **Jail** turn start on A with a GOOJF card → Slot 1 stays **`Roll`**, Slot 2 shows **`Pay £50`**, and **`Use GOOJF`** appears in the contextual region/modal without moving Row 1 or Row 2 (AC-4, AC-5, AC-6).
6. Send a **Trade offer** from B to A → on Tab A, **`Accept`** (Slot 2) and **`Reject`** (contextual region) appear without shifting Slot 1 or Row 2 (AC-5, AC-6).
7. Inspect disabled buttons (`Auction in progress`, `Not enough cash`) → disabled-with-reason feedback remains accessible without shifting Row 1 or Row 2 vertically (AC-5, AC-7).
**Expected:** Slot 1 (`Roll` / `Roll again` / `Buy` / off-turn waiting state) and Row 2 stay pixel-stable across every turn transition and overlay state on both desktop and mobile.
**Proves:** AC-4, AC-5, AC-6, AC-7; UI-9, UI-14, FR-E1, NFR-5, D43, D45.
**Status:** passed 2026-11-30

### TC-F13.17.4 — Mobile center HUD pill stays single-line with slightly enlarged mint stage
**Kind:** manual · **Needs:** single tab; DevTools mobile emulation at `360 × 640` px and `393 × 852` px; started game with at least one dice roll completed
**Preconditions:** Game started on mobile viewport; dice rolled so `.hud-pill` displays `[D1][D2] = Sum`.
**Steps:**
1. Inspect `.hud-pill` at the top of `.center-mint-stage` on `360 × 640` px and `393 × 852` px (including two-digit totals like `= 10` or `= 12`) → active turn badge, both dice boxes, and `= Sum` remain strictly on **one horizontal row** without wrapping onto two lines (AC-9).
2. Inspect `.center-mint-stage` outer boundary relative to perimeter edge tiles and the 4 `2×2` corners (`GO`, `Jail`, `Free Parking`, `Go To Jail`) → the green mint rectangle is slightly enlarged into the inner sand ring while keeping all 4 corners and all perimeter spaces completely unoccluded and unclipped (AC-9).
3. Tap an edge property (e.g. Mayfair) to open the in-place deed card inside `.center-mint-stage` → `.hud-pill` stays single-line above it and the deed card fits cleanly with no close-button focus border (AC-8, AC-9).
**Expected:** `.hud-pill` never wraps dice totals onto a second row on small phones, and the enlarged mint stage gives extra breathing room without touching corner/edge tiles.
**Proves:** AC-8, AC-9; UI-9, UI-10, NFR-6, D45.
**Status:** passed 2026-11-30

---

## Resolutions / notes

- **User decisions (2026-11-30, [[decisions]] D45):**
  1. Primary Slot 1 = single main turn action (`Roll` / `Roll again` / `Buy`); Slot 2 = paired decision (`Decline` / `Pay £50` / `Accept`, etc.); center mint stage inline `Buy` / `Decline` (`D43`) preserved.
  2. Off-turn / auto-resolving / waiting states keep the Primary Zone fixed in height and coordinates, rendering Slot 1 as a muted/disabled waiting state in the exact same spot.
  3. Two fixed rows (`Row 1` primary 1–2 slots; `Row 2` fixed 3-column `Build / Sell`, `Trade`, `Mortgage / Lift`) with compact mobile text/wrapping for full label legibility and `≥44px` touch targets; extra contextual actions (`Use GOOJF`, `Reject`, `Pass`, `Insolvency`, `Declare Bankruptcy`, `Counter`) render without moving Row 1 or Row 2.
  4. Mobile modal sizing targets `min(26rem, calc(100vw - 2.5rem))` (~`320px` on `360px` screens) with `box-sizing: border-box`, no double-padding, and flex overflow fixes across all modals (`OverlayHost` + standalone dialogs).
  5. Authored as `US-F13.17` appended to Wave 7 before Wave 7 manual verification.
- **Implementation & review close-out (2026-11-30, reviewer APPROVE):**
  - Verified green after final edit: `npm run test:unit` (68 files / 766 tests passed; `controls-mapping.spec.ts` 40 tests), `npm run test:once` (100 files / 1,064 tests passed), `npm run lint` (passed), and `npm run build` (passed; `Initial total 560.77 kB`, zero `anyComponentStyle` warnings on any modified CSS files).
  - **Deltas:**
    1. Added pure domain projection `deriveControlsLayout` alongside untouched `deriveControls` in `src/domain/game/view/controls-mapping.ts` (exposing `slot1`, `slot2`, `management`, `contextual`, `status`, `reason`).
    2. Desktop `.controls__button` retains `font-size: 0.95rem; line-height: 1.25;` (preserving `US-F14.2` `styles-buttons.spec.ts`), while mobile (`≤959px`) uses `font-size: 0.78rem; line-height: 1.12;`.
    3. Non-jailed own `awaiting-roll` also surfaces `roll.reason ?? null` (e.g., `landing-not-resolved` when `activeCard !== null`) in Band 3B.
    4. No testing use-case changes required (`TC-F13.17.1`–`TC-F13.17.3` confirmed accurate as authored).
- **Reopened 2026-11-30 (manual mobile check findings, [[decisions]] D45 amended):**
  1. `BuildSellPanel` disabled `Build` + `Sell` button pair with red reason descriptions wrapped onto two rows on `360px` mobile → keep side-by-side in one row (`AC-2`).
  2. Modal close buttons showed native `:focus`/`:focus-visible` outline when `<dialog>.showModal()` autofocused them → suppress focus border on all modal close buttons (`AC-8`).
  3. `.hud-pill` wrapped `= Sum` onto two lines on mobile and `.center-mint-stage` had extra outer sand margin (`200%/13`) → enforce single-row `.hud-pill` and slightly enlarge mint stage without corner/perimeter clipping (`AC-9`, amends `US-F13.12`).
- **Reopened close-out (2026-11-30, reviewer APPROVE on `AC-2`, `AC-7`, `AC-8`, `AC-9`):**
  1. `BuildSellPanel` (`build-sell-panel.css`): on `≤959px`, `.build-sell-site` stacks vertically, `.build-sell-site__actions` uses a 2-column grid `repeat(2, minmax(0, 1fr))`, `.build-sell-btn` sets `box-sizing: border-box; width: 100%; min-block-size: 44px; padding: 0.35rem 0.4rem; white-space: normal; line-height: 1.15;`, and `.build-sell-site__reason` wraps cleanly (`max-width: 100%; overflow-wrap: break-word;`); `MortgageLiftPanel` also adds mobile `min-width: 0; max-width: 100%` wrap guards.
  2. Modal close buttons (`src/styles.css`, `overlay-host.css`, `build-sell-panel.css`, `mortgage-lift-panel.css`, `winner-modal.component.css`, `deed-card.css`, `jail.component.css`, `settlement.component.css`, `insolvency-wizard.component.css`, `board-surface.css`): suppress `:focus` and `:focus-visible` outlines (`outline: none;` + `box-shadow: none` / `var(--shadow-flat)`) across all 7 close-button selectors.
  3. Board center `.hud-pill` & `.centre-well` (`board-surface.css`): `.hud-pill` enforces `flex-wrap: nowrap`, `.hud-pill__turn` `flex: 1 1 auto; min-width: 0`, and `.hud-pill__dice` / `.hud-dice__total` `flex-shrink: 0; white-space: nowrap`; **geometry delta:** because CSS Grid §9 resolves `inset` relative to the `grid-area` box, `.centre-well` uses `grid-area: 3 / 3 / span 9 / span 9; inset: 4%;`, removing the prior double-inset (`47.9%` → `63.7%` width & height of `.board`) while remaining completely clear of all `2×2` corners and perimeter tiles.
  4. `TC-F13.17.1`–`TC-F13.17.4` passed 2026-11-30.
