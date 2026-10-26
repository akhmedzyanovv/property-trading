# US-F4.2 — Immediate auction on decline (shared auction UI)

**Feature:** [[f04-buying-auctions]] · **Traces:** FR-E2, UI-1, [[decisions]] D2, [[business-requirements]] A2, [[adr-0001-network-architecture]], FR-D2, FR-D5, [[decisions]] D16(5)
**Depends on:** [[us-f04.1-buy-offer]] — decline triggers the auction
**Status:** Done (reviewed 2026-10-26) · **Manual check:** passed 2026-10-26

**As a** player (any one in the game)
**I want** a declined property to be auctioned immediately, with no minimum and
the decliner allowed to bid, **so that** the full auction rule of the physical
game is honoured (D2).

**Context for the architect (rules in force):** the same auction UI is reused
verbatim for the other two auction triggers — received-after-bankruptcy
property (FR-M2, [[f11-debt-bankruptcy-win]]) and building-stock shortage
(FR-J6, [[f08-building-selling]]). Auction timing per assumption A2: runs
immediately and is not interruptible by "any time" actions (building/trading
pause until it resolves). A player eliminated during the same turn cannot win
subsequent auctions. Execution is automatic when one standing bidder remains
(payment → deed transfer).

**Bidding order and increments (UI-1, NFR-6):**
The overlay is UI-1: current highest bid + bidder, players act strictly in
turn order (bid any higher amount or pass). In the engine, no opening minimum is
enforced beyond the minimum currency quantum (£1 opening when no prior bid
exists); any subsequent bid must simply be strictly greater than the current highest
bid (`bid > currentBid`) and within the bidder's cash (`bid <= cash`). The declining
player may participate in the bidding (D2).
In presentation (UI-1, NFR-6), to expedite mobile and desktop play, the numerical
input defaults pre-populated to `Math.min(cash, Math.max((currentBid ?? 0) + 1, (currentBid ?? 0) + 10))`
accompanied by quick increment shortcuts (e.g. `+£10`, `+£50`), while allowing the player
to freely edit the amount down to any legal bid (minimum £1 if opening, or `currentBid + 1`).
Increment shortcuts are disabled if the incremented value exceeds the player's cash.

**Zero-bid resolution (all players pass):**
If the declining player and all other active players pass without placing any bid
(`highBidder === null`), the auction resolves with **no sale**. The Title Deed remains
unowned with the Bank (Bank-held). Landing resolution is then complete, and the turn
concludes normally via `concludeLanding` (FR-D2, FR-D5, [[decisions]] D16(5)): if the
landing player had rolled doubles, they retain the turn with `Roll again` (FR-D2);
otherwise, the turn ends automatically and rotates to the next seat.

**Concurrence and replay:**
Every bid/pass is a logged command so replay reproduces the same outcome on every peer
([[adr-0001-network-architecture]] design point 2). While the auction is open the next
roll is held (FR-D5, [[us-f03.5-turn-end-barrier]]).

**Acceptance criteria:**
- [x] The auction overlay opens promptly after decline showing current highest
  bid + bidder, updated for all peers.
- [x] Players act strictly in turn order: bid any higher amount or pass; no
  opening minimum is enforced in the rules engine (minimum opening bid is £1,
  subsequent bids must be strictly greater than the current highest bid up to cash).
- [x] The UI provides a numerical input pre-populated with a fast-play default
  (`max(1, currentBid + 10)` clamped to cash) alongside quick increment shortcuts
  (+£10, +£50) while preserving free manual entry of any legal bid.
- [x] The declining player may participate in the auction (D2).
- [x] When only one standing bidder remains, sale executes automatically:
  payment goes to the Bank, deed transfers to the winner; no manual
  confirmation race.
- [x] If all active players pass without placing any bid, the auction resolves with
  no sale: the deed remains unowned with the Bank, and the turn concludes normally
  (granting the extra roll if doubles were rolled, or rotating to the next player).
- [x] While an auction is open, "any time" actions (building/selling/trading/mortgage)
  are suspended for all players (A2).
- [x] Each bid/pass action is a logged command — replay reproduces the same outcome
  on every peer ([[adr-0001-network-architecture]]).

**Testing use cases:**

### TC-F4.2.1 — Two-player auction: bid, pass, automatic sale (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer ([[us-f04.1-buy-offer]]); a notepad for cash balances and the bid history
**Preconditions:** the active player is about to land on an unowned property;
both players have enough cash to bid.
**Steps:**
1. (2 tabs) The active player lands and declines → the auction overlay opens
   promptly on both tabs, showing the current highest bid as none (£0) and waiting
   for the first bidder in turn order (AC-1).
2. The first bidder checks the input → pre-populated default is £10 (or £1 if cash < 10)
   with +£10 / +£50 shortcut buttons visible (AC-3).
3. The bidder manually changes the bid to £1 → the bid is accepted despite no
   minimum, and both tabs show £1 as the highest bid (AC-2).
4. The other player uses the +£10 increment shortcut → the bid increases to £11
   and is placed; both tabs update to show £11 as the highest bid (AC-2, AC-3).
5. The first bidder passes → only one standing bidder remains, so the sale
   executes automatically: the winner's cash drops by £11 and the deed transfers
   to them (AC-5).
6. Check the Bank side → the winning bid was paid to the Bank; no player received it (AC-5).
7. During an open auction, look at build/sell/trade/mortgage controls on both tabs →
   they are unavailable/disabled for everyone until the auction resolves (AC-7).
8. Reload one tab → the log replays the same bids and the same winner with no
   extra confirmation step (AC-8).
**Expected:** a declined property is auctioned immediately and transparently,
with no minimum, strict turn order, quick increment ergonomics, and an automatic
close on the last standing bidder.
**Proves:** AC-1, AC-2, AC-3, AC-5, AC-7, AC-8; FR-E2, UI-1, D2, A2.
**Status:** passed 2026-10-26

### TC-F4.2.2 — The declining player can bid and win (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer; a notepad for cash balances
**Preconditions:** the active player declines a landed property; both players
have cash.
**Steps:**
1. (2 tabs) The active player declines → the auction overlay opens on both
   tabs (AC-1).
2. The decliner places a bid → the bid is accepted, proving the decliner may
   participate (AC-4).
3. The other player passes → the decliner is the only standing bidder, so the
   sale executes automatically: the decliner pays their own bid to the Bank
   and receives the deed (AC-4, AC-5).
4. Compare the decliner's cash before and after → reduced by exactly the
   winning bid, not by the printed price (AC-5).
5. Check the deed on both tabs → it shows the decliner as owner (AC-5).
**Expected:** the physical rule is honoured literally — the player who refused
the printed price may still win the property at auction.
**Proves:** AC-4, AC-5; FR-E2, UI-1, D2.
**Status:** passed 2026-10-26

### TC-F4.2.3 — All players pass: property remains unsold and turn concludes normally (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy offer
**Preconditions:** player A lands on an unowned property.
**Steps:**
1. (2 tabs) Player A lands on an unowned property and declines → auction overlay opens
   on both tabs (AC-1).
2. When prompted, player A passes without placing a bid (AC-6).
3. Player B is prompted in turn order and also passes without placing a bid (AC-6).
4. Observe auction resolution on both tabs → the auction closes with no winner and
   no sale; the overlay dismisses (AC-6).
5. Check deed ownership → the property remains unowned / Bank-held (AC-6).
6. Check player balances → neither player was debited (AC-6).
7. Observe turn progression:
   - If player A rolled non-doubles: turn concludes automatically; player B's Roll control
     becomes active (AC-6, FR-D5).
   - If player A rolled doubles: player A's Roll control becomes "Roll again" and player A
     retains the turn (AC-6, FR-D2).
**Expected:** when all players pass, the property remains unsold in the Bank, no money
changes hands, and the landing resolves into standard turn progression.
**Proves:** AC-6; FR-E2, FR-D2, FR-D5, D2, D16(5).
**Status:** passed 2026-10-26

**Automated coverage note (reviewed 2026-10-26):** automated test suites are green across all layers —
- Pure Vitest domain engine test suites: `auction.spec.ts` + `buy-offer.spec.ts` (strict turn order, £1 opening quantum, strictly higher subsequent bids, decliner bidding, automatic debit & deed transfer on last standing bidder, zero-bid no-sale resolution returning deed to Bank and concluding landing, command replay invariance).
- Angular component and facade integration suites: `auction.component.spec.ts` (fast-play default input, +£10/+£50 quick increment shortcuts disabled on cash limit, free manual input, bid/pass dispatching, peer view updates, situation overlay rendering in modal host).

## Session notes (2026-10-26) — close-out

Implemented and reviewed:

- **Review verdict:** APPROVE (2026-10-26); clean domain state machine, Clean Architecture boundaries respected, full automated test coverage verified green. Status → **Done (reviewed 2026-10-26)**.
- **Shipped:** Shared auction UI overlay (`AuctionComponent`) replacing interim `AuctionStub`; pure domain reducers `applyBid` and `applyPass` with deterministic command replay; strict turn order rotation across active bidders; no price floor (minimum £1 quantum); fast-play default (`max(1, currentBid + 10)` clamped to cash) alongside +£10/+£50 increment shortcuts; decliner bid eligibility (D2); automatic deed transfer and Bank debit on one standing bidder; zero-bid resolution leaving property unowned and triggering standard `concludeLanding` turn progression (extra roll on doubles or auto-rotate); suspension of "any time" actions while auction flow is open.
- **Verification at close:** Vitest unit tests pass (`npm run test:unit`), Angular component tests pass (`npm run test:once`), lint clean (`npm run lint`), build passes (`npm run build`).
- **Manual check status:** passed 2026-10-26 (TC-F4.2.1, TC-F4.2.2, TC-F4.2.3 verified).
- **Deltas:** No acceptance criteria or testing use cases changed.
