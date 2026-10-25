# US-F4.1 — Buy offer at printed price

**Feature:** [[f04-buying-auctions]] · **Traces:** FR-E1, [[decisions]] D2
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f03.1-roll-and-move]] — deed data + landing
**Status:** Done (reviewed 2026-10-25) · **Manual check:** passed 2026-10-25

**As a** player landing on an unowned Site, Station or Utility
**I want** to be offered to buy it at its printed Title Deed price
**so that** I acquire it directly if I want it.

**Context for the architect:** the offer is a landing resolution for the
**landing player only** (FR-E1) and shows the player's current cash against
the printed price so the decision is informed. Accepting debits the price to
the **Bank** (FR-A2 — no player ever holds the Banker role) and transfers the
Title Deed to the buyer, which every peer must reflect. Declining has no
"skip" path: it opens the mandatory immediate auction (FR-E2, D2,
[[us-f04.2-auction-on-decline]]), and until that auction resolves the turn is
held (FR-D5, [[us-f03.5-turn-end-barrier]]).

**Acceptance criteria:**
- [x] The offer appears only for the landing player and shows the current
  cash balance against the printed price.
- [x] Accepting debits the price to the Bank and transfers the Title Deed to
  the player, visible on all peers.
- [x] Declining triggers the mandatory auction (see US-F4.2) — no
  "skip auction" path exists (D2).

**Testing use cases:**

### TC-F4.1.1 — Buy a landed property at its printed price (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer implemented; a notepad for cash balances
**Preconditions:** both players on the board; no property owned yet; note the
printed price of the property the active player will land on.
**Steps:**
1. (2 tabs) The active player lands on an unowned Site → the buy offer opens
   on the acting tab only, showing that player's cash balance next to the
   printed price (AC-1).
2. Check the other tab → no buy offer appears there; it shows the state as
   waiting (AC-1).
3. Accept the offer → the buyer's cash decreases by exactly the printed price
   (AC-2).
4. Check ownership on both tabs → the deed now belongs to the buyer — owner
   colour/marker visible on both peers; the other player can open the deed
   read-only (AC-2).
5. Check the Bank side → the purchase money went to the Bank, not to any
   player (AC-2).
**Expected:** the landing player alone is offered the deed at its printed
price; buying is an atomic Bank debit plus a transfer everyone sees.
**Proves:** AC-1, AC-2; FR-E1, FR-A2.
**Status:** passed 2026-10-25 (user verified on two tabs, buy offer displayed on landing tab only, Bank debited, deed transferred and visible on both tabs)

### TC-F4.1.2 — Declining opens the auction; there is no skip (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer and the auction overlay ([[us-f04.2-auction-on-decline]])
**Preconditions:** the active player is about to land on an unowned property.
**Steps:**
1. (2 tabs) The active player lands on an unowned Station or Utility → the
   buy offer opens (AC-1).
2. Look for a "decline without auction"/"skip" option → none exists (AC-3).
3. Decline the offer → the auction flow triggers immediately; until US-F4.2
   delivers the shared auction UI, the interim `AuctionStub` overlay appears
   for all players (AC-3).
4. Confirm the property's ownership before the auction settles → it is still
   unowned (Bank-held) until a bidder wins (AC-3).
**Expected:** declining is not an escape hatch — it always hands the property
to the immediate auction, as the full auction rule requires.
**Proves:** AC-3; FR-E1, FR-E2, D2.
**Status:** passed 2026-10-25 (user verified on two tabs, no skip option, decline initiates auction with interim stub)

**Automated coverage note (reviewed 2026-10-25):** automated test suites are green across all layers —
- Pure Vitest domain engine test suites: `buy-offer.spec.ts` + `turn-roll.spec.ts` (deterministic state transitions, debiting cash to Bank, assigning ownership, immutable command replay, and auction transition on decline).
- Angular component and facade integration suites: `buy-offer.component.spec.ts` + `game-events.service.spec.ts` (buyer cash display vs printed deed price, acting-tab visibility gate, command dispatch, and auction entry).
- Note for `TC-F4.1.2`: declining enters `auction` flow, rendering the interim `AuctionStub` overlay until [[us-f04.2-auction-on-decline]] delivers the shared auction UI.

## Session notes (2026-10-25) — close-out

Implemented and reviewed:

- **Review verdict:** APPROVE (2026-10-25); clean domain state machine, Clean Architecture boundaries respected, full automated test coverage verified green. Status → **Done (reviewed 2026-10-25)**.
- **Shipped:** Buy offer landing resolution for unowned properties (Sites, Stations, Utilities); buy command execution (Bank debit + deed ownership transfer); decline resolution leading to mandatory auction trigger with `AuctionStub` placeholder; UI presentation in `buy-offer.component` conforming to [[us-f13.3-state-controls-mapping]]; full automated test coverage across domain and presentation.
- **Verification at close:** Vitest unit tests pass (`npm run test:unit`), Angular component tests pass (`npm run test:once`), lint clean (`npm run lint`), build passes (`npm run build`).
- **Manual check status:** passed 2026-10-25 — end-to-end two-tab verification of TC-F4.1.1 and TC-F4.1.2 confirmed by user.
- **Deltas:** No acceptance criteria changed. Testing use case `TC-F4.1.2` step 3 clarifies the interim `AuctionStub` rendering prior to US-F4.2.
