# US-F4.2 — Immediate auction on decline (shared auction UI)

**Feature:** [[f04-buying-auctions]] · **Traces:** FR-E2, UI-1, [[decisions]] D2, [[business-requirements]] A2, [[adr-0001-network-architecture]]
**Depends on:** [[us-f04.1-buy-offer]] — decline triggers the auction
**Status:** Ready · **Manual check:** n/a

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

The overlay itself is UI-1: current highest bid + bidder, players act strictly
in turn order (bid any higher amount or pass), no opening minimum, the
decliner may bid, and the automatic execution removes any manual-confirmation
race. Every bid/offer is a logged command so replay reproduces the same
outcome on every peer ([[adr-0001-network-architecture]] design point 2). While
the auction is open the next roll is held (FR-D5,
[[us-f03.5-turn-end-barrier]]).

**Acceptance criteria:**
- [ ] The auction overlay opens promptly after decline showing current highest
  bid + bidder, updated for all peers.
- [ ] Players act strictly in turn order: bid any higher amount or pass; no
  opening minimum is enforced.
- [ ] The declining player may participate in the auction (D2).
- [ ] When only one standing bidder remains, sale executes automatically:
  payment goes to the Bank, deed transfers to the winner; no manual
  confirmation race.
- [ ] While an auction is open, "any time" actions (building/selling/trading)
  are suspended for all players (A2).
- [ ] Each bid/offer is a logged command — replay reproduces the same outcome
  on every peer ([[adr-0001-network-architecture]]).

**Testing use cases:**

### TC-F4.2.1 — Two-player auction: bid, pass, automatic sale (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer ([[us-f04.1-buy-offer]]); a notepad for cash balances and the bid history
**Preconditions:** the active player is about to land on an unowned property;
both players have enough cash to bid.
**Steps:**
1. (2 tabs) The active player lands and declines → the auction overlay opens
   promptly on both tabs, showing the current highest bid and bidder (AC-1).
2. The decliner bids a low amount (e.g. £10) → the bid is accepted despite no
   minimum, and both tabs show it as the highest bid (AC-1, AC-2).
3. The other player bids higher → the bid is accepted in turn order and shown
   on both tabs (AC-2).
4. The decliner passes → only one standing bidder remains, so the sale
   executes automatically: the winner's cash drops by the winning bid and the
   deed transfers to them (AC-4).
5. Check the Bank side → the winning bid was paid to the Bank; no player
   received it (AC-4).
6. During an open auction, look at build/sell/trade controls on both tabs →
   they are unavailable/disabled for everyone until the auction resolves
   (AC-5).
7. Reload one tab → the log replays the same bids and the same winner with no
   extra confirmation step (AC-6).
**Expected:** a declined property is auctioned immediately and transparently,
with no minimum, strict turn order, and an automatic close on the last
standing bidder.
**Proves:** AC-1, AC-2, AC-4, AC-5, AC-6; FR-E2, UI-1, D2, A2.
**Status:** pending

### TC-F4.2.2 — The declining player can bid and win (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer; a notepad for cash balances
**Preconditions:** the active player declines a landed property; both players
have cash.
**Steps:**
1. (2 tabs) The active player declines → the auction overlay opens on both
   tabs (AC-1).
2. The decliner places a bid → the bid is accepted, proving the decliner may
   participate (AC-3).
3. The other player passes → the decliner is the only standing bidder, so the
   sale executes automatically: the decliner pays their own bid to the Bank
   and receives the deed (AC-3, AC-4).
4. Compare the decliner's cash before and after → reduced by exactly the
   winning bid, not by the printed price (AC-4).
5. Check the deed on both tabs → it shows the decliner as owner (AC-4).
**Expected:** the physical rule is honoured literally — the player who refused
the printed price may still win the property at auction.
**Proves:** AC-3, AC-4; FR-E2, UI-1, D2.
**Status:** pending
