# US-F13.1 — Game screen layout with roster and deed views

**Feature:** [[f13-game-screen]] · **Traces:** UI-9, UI-12, NFR-6, FR-B2, NFR-7, [[decisions]] D4, D16, [[adr-0001-network-architecture]]
**Depends on:** — (F13 container story; see the story-dependency table in [[features]])
**Status:** Done (reviewed 2026-10-20) · **Manual check:** passed 2026-10-26

**As a** player on desktop or mobile
**I want** one fixed screen with the board centre, a side panel (roster +
message log) and a controls bar at the bottom, plus deed views by tapping
board spaces **so that** I always know cash balances, board state and what is
asked of me, on any device.

**Context for the architect (rules in force):** desktop regions per UI-9:
board centre; side panel with the player roster — name, token mark, **cash
balance**, Jail/GOOJF/bankrupt status, for *all* players — above the persistent
message log; fixed bottom controls bar. Situation flows open as modal overlays
on top: auction (UI-1), buy offer (FR-E1), trade (UI-3), settlement (UI-5),
jail turn (UI-7), insolvency (UI-8). Mobile per NFR-6/D16: the board
pans/scrolls, the roster collapses into a compact summary tap-target, feed +
controls stay fixed at the bottom; portrait and landscape both work.
Deed cards (price, rent schedule, house/hotel cost, mortgage value — FR-B2)
open by tapping an owned board space (read-only for others' deeds) and from a
side-panel deed list grouped by colour group; text paraphrased (NFR-7).
Layout is derived from engine state only (NFR-2) and adds no flow-specific
layout branch: the flows of [[f04-buying-auctions]]–[[f11-debt-bankruptcy-win]]
render *into* these three regions.

**Acceptance criteria:**
- [x] Desktop shows exactly the three regions (board / roster+log / controls
  bar); no flow-specific layout changes.
- [x] The roster shows every player's name, token mark, cash balance, and
  Jail/GOOJF/bankrupt status, updating from engine state only.
- [x] Tapping any owned board space opens the Title Deed card for that
  property; the side-panel deed list opens the same views.
- [x] All six situation overlays open modally above this layout.
- [x] On a phone viewport the board pans/scrolls, the roster collapses to a
  summary, feed and controls bar remain fixed; portrait and landscape both
  usable (NFR-6).

**Testing use cases:**

### TC-F13.1.1 — Three fixed regions with a live roster (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game (≥2 seated
players); a desktop viewport (≥1280 px wide)
**Preconditions:** both players seated with £1,500; note each player's cash.
**Steps:**
1. Open the game screen → three regions are visible: the board in the centre,
   a side panel (roster above the message log) and a controls bar along the
   bottom edge (AC-1).
2. Read the roster → every player is listed with name, token mark, cash
   balance and status area (Jail / GOOJF / bankrupt) (AC-2).
3. (2 tabs) In tab B, complete a transaction that changes cash (e.g. another
   player's rent charge, or a buy at deed price) → tab A's roster shows the new
   balance without a reload (AC-2).
4. Grant a GOOJF card and place a player in Jail in the seeded state → the
   roster shows the GOOJF count badge and the Jail status (AC-2).
5. Trigger a buy offer ([[f04-buying-auctions]]) and then an auction → each
   opens as an overlay while the three regions stay in place underneath; no
   region moves or resizes (AC-1, AC-4).
**Expected:** one stable frame around every flow, with balances and statuses
read straight from engine state on all peers.
**Proves:** AC-1, AC-2; UI-9, NFR-6, D16(1).
**Status:** pending

### TC-F13.1.2 — Deed views from the board and the side-panel deed list (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game where A owns
≥1 Site in a 2-Site group, one Station and one Utility; B owns nothing
**Preconditions:** the game screen is open in both tabs; B's turn.
**Steps:**
1. (2 tabs) In tab B, tap A's owned Site on the board → the Title Deed card
   opens with print price, rent schedule, house/hotel cost and mortgage value
   (AC-3).
2. Read the card as a non-owner → the view is read-only: no buy/sell/build
   control is offered from it (AC-3).
3. Open the side-panel deed list → deeds are grouped by colour group (plus
   Stations and Utilities); opening A's Site there shows the same figures as
   in step 1 (AC-3).
4. In tab A (owner), tap the same board space → the same deed figures are
   shown for the owner (AC-3).
5. Scan the card text → wording is paraphrased in the app's own words; no
   quoted rule prose appears (AC-3, NFR-7).
**Expected:** one deed view reachable from both the board and the side panel,
identical for both peers, read-only unless it is your property.
**Proves:** AC-3; UI-12, FR-B2, NFR-7.
**Status:** pending

### TC-F13.1.3 — All six situation overlays open modally above the layout (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that each of the six situations can be triggered: an auction, a buy offer, a
trade offer, a settlement debt, a jailed turn, an insolvency check
**Preconditions:** the game screen open in both tabs; note which regions are
visible before each overlay opens.
**Steps:**
1. (2 tabs) Land on an unowned property → the buy offer opens modally on top of
   the three regions (AC-4).
2. Decline it → the auction overlay replaces the buy offer on top of the same
   layout; roster, log and controls bar stay in place underneath (AC-1, AC-4).
3. (2 tabs) Send a trade offer from A → B sees the trade overlay modally; A's
   own screen keeps the three regions (AC-4).
4. Let a debt escalate (payer short of cash) → the settlement overlay opens
   modally; then, where the debt is unpayable, the insolvency overlay
   (AC-4).
5. Start a jailed turn → the jail-turn overlay opens modally, and the six
   overlays have all been seen without any region changing place (AC-4).
**Expected:** every situation is a layer above one unchanged frame, so the
player never loses the board, balances or log while acting.
**Proves:** AC-1, AC-4; UI-1/3/5/7/8, D16(1).
**Status:** pending

### TC-F13.1.4 — Phone viewport: pan, collapsed roster, fixed feed and controls (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a device or
DevTools viewport at 360 × 640 px and the same in landscape
**Preconditions:** both players seated and the game screen open.
**Steps:**
1. (2 tabs) Set the viewport to 360 px width in portrait → the three regions
   collapse: the board pans/scrolls, the roster becomes a compact summary
   tap-target, and the message log + controls bar stay fixed at the bottom
   (AC-5).
2. Pan the board to the far corner → every space remains reachable and the
   deed view still opens by tapping a space (AC-3, AC-5).
3. Tap the roster summary → the full player list (name, token, cash, status)
   opens from the summary (AC-2, AC-5).
4. Roll and resolve the landing → the log updates while the controls bar stays
   fixed and usable (AC-5).
5. Rotate to landscape → the same regions stay usable with no clipped controls
   (AC-5).
**Expected:** the same game screen stays fully playable down to 360 px in both
orientations, with balances and controls always at hand.
**Proves:** AC-5; NFR-6, UI-9, D16(8).
**Status:** pending

### TC-F13.1.5 — Deed card modal close restores document interactivity
**Kind:** manual · **Needs:** single tab or two tabs; started game (≥2 seated players)
**Preconditions:** Game started, board and controls active.
**Steps:**
1. Tap any property space on the board → Title Deed modal card opens (AC-3, UI-12).
2. Click the close button ('×') in the upper right corner of the deed card → the deed modal closes completely (AC-3).
3. Hover over and click another property space on the board → hover cursor changes to pointer and clicking successfully opens the Title Deed card for the second property (AC-1, AC-3, UI-9, UI-12).
4. Click outside the deed card on the backdrop area → the deed modal closes completely (AC-3).
5. Hover over controls and other board spaces → cursor changes to pointer, board spaces and active controls remain fully clickable and interactive (AC-1, UI-9, UI-14).
6. Open deed card again, press Escape key → modal closes, page remains interactive.
**Expected:** Closing a Title Deed card via close button, backdrop click, or ESC key dismisses the native dialog, removes top-layer inertness, and restores full pointer and click interactivity to the game layout.
**Proves:** AC-1, AC-3; UI-9, UI-12.
**Status:** passed 2026-10-26

### TC-F13.1.6 — Side panel card visual consistency and alignment
**Kind:** manual · **Needs:** single tab or two tabs; started game in room lobby / in-progress game with invite card visible in the side panel
**Preconditions:** The game screen is loaded on desktop or tablet viewport with the side panel visible; the room invite card (`app-invite-card`) and roster cards are rendered.
**Steps:**
1. Inspect the side panel containing the invite card (`app-invite-card .invite`) and adjacent player roster cards → the invite card aligns seamlessly with the roster cards with flush outer bounds (`margin: 0`) and matching rounded corners (`border-radius: 10px`) (AC-1, UI-9, ADR-0003).
2. Inspect the internal spacing of the invite card → the card maintains uniform padding (`padding: 0.5rem`) identical to the roster cards without awkward text clipping or overflowing elements (AC-1, UI-9).
3. Compare visual elevation and borders → the invite card matches `--shadow-raised` elevation and surface styling consistent with other side panel cards (AC-1, UI-9, ADR-0003).
**Expected:** The invite card visually integrates into the side panel with identical margins, padding, and corner radius as surrounding roster cards.
**Proves:** AC-1, UI-9, ADR-0003.
**Status:** passed 2026-10-28

### TC-F13.1.7 — Board container integrity and pan/scroll containment on iPhone 14 Pro viewport
**Kind:** manual · **Needs:** single tab or DevTools device simulation; iPhone 14 Pro viewport (393px × 852px)
**Preconditions:** Game started, rendered on an iPhone 14 Pro viewport (393px width in portrait).
**Steps:**
1. Load the game screen in DevTools set to iPhone 14 Pro (393px × 852px) → the viewport renders the mobile layout with collapsed roster summary and fixed controls bar (AC-5, NFR-6).
2. Inspect the `.board` container layout box → the board element enforces `min-inline-size: max-content;` and `box-sizing: border-box;`, preventing layout collapse or horizontal container clipping (AC-5, NFR-6).
3. Pan and scroll horizontally and vertically across the board surface → the board pans smoothly across all spaces without breaking container boundaries, overflowing into adjacent UI bars, or causing horizontal body viewport jitter (AC-5, NFR-6).
4. Tap spaces on the edges and corners of the board → spaces remain fully interactable, and deed modal dialogs open correctly within the viewport bounds (AC-3, AC-5, NFR-6).
**Expected:** The board container maintains boundary integrity and proper pan/scroll containment on 393px mobile viewports like iPhone 14 Pro without clipping or overflow artifacts.
**Proves:** AC-5, NFR-6, D16(8).
**Status:** passed 2026-10-28

**Resolutions / notes:**
- *Clarification (2026-10-20, all five via user Q&A — defaults confirmed):*
  - **Space names:** F13.1 ships neutral placeholder names ("Brown Site 1",
    "Station 2", …) on deed cards/deed list/minimal board; the real name set —
    the named board set ([[decisions]] D19, confirmed 2026-10-21, replacing the
    earlier D4 paraphrase recipe) — is authored once at data level in
    [[us-f02.1-board-domain-data]]. F13.2's board naming UI-10 AC stays the
    render-side owner.
  - **GOOJF in roster:** shown as a per-player count badge (e.g. "GOOJF ×2");
    styling/representation otherwise free.
  - **Log fixtures:** the message-log region renders a few placeholder fixture
    entries with no normative ordering; nothing here binds US-F13.4 (ordering,
    semantics, fixtures replaced there).
  - **Dev buttons:** the controls bar is an empty placeholder plus temporary
    dev buttons opening the six overlay stubs (no commands issued — UI-14/NFR-5
    untouched); file-marked for removal when US-F13.3 lands.
  - **Mobile floor:** support down to **360 px** width; the three-region
    collapse (board pans, roster → summary, feed + controls fixed) applies at
    ≤767 px breakpoints per UI-9/D16; portrait + landscape usable (NFR-6).
- *Bug fix & mobile refinement (2026-10-28):*
  - **Side panel card visual consistency:** Normalized `.invite` in `app-invite-card` to `margin: 0`, `padding: 0.5rem`, and `border-radius: 10px` to match side panel cards and adhere to depth & elevation styling (UI-9, ADR-0003).
  - **Mobile board containment (iPhone 14 Pro / 393px):** Added `min-inline-size: max-content;` and `box-sizing: border-box;` on `.board` to preserve container boundaries and ensure reliable pan/scroll containment on 393px viewports such as iPhone 14 Pro (AC-5, NFR-6).
- The log region's semantics belong to [[us-f13.4-notifications-messages]]; the
  controls bar's contents belong to [[us-f13.3-state-controls-mapping]].
