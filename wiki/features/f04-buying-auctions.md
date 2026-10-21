# F4 — Buying property & auctions

Buying an unowned property at its deed price, and the mandatory immediate
auction when the landing player declines.

Traces: [[business-requirements]] FR-E1, FR-E2, UI-1 · [[decisions]] D2 ·
[[business-requirements]] A2.

Related: [[glossary]] (Auction, Bank), [[f03-turn-movement]] (landing
resolution), [[f11-debt-bankruptcy-win]] (same auction UI reused for
bankruptcy), [[f08-building-selling]] (same UI reused for stock shortage).

## US-F4.1 — Buy offer at printed price
Trace: FR-E1, [[decisions]] D2
Depends on: US-F2.1 ([[f02-setup-first-turn]]) · US-F3.1 ([[f03-turn-movement]]) — deed data + landing
Status: Ready

**As a** player landing on an unowned Site, Station or Utility
**I want** to be offered to buy it at its printed Title Deed price
**so that** I acquire it directly if I want it.

**Acceptance criteria:**
- [ ] The offer appears only for the landing player and shows the current
  cash balance against the printed price.
- [ ] Accepting debits the price to the Bank and transfers the Title Deed to
  the player, visible on all peers.
- [ ] Declining triggers the mandatory auction (see US-F4.2) — no
  "skip auction" path exists (D2).

## US-F4.2 — Immediate auction on decline (shared auction UI)
Trace: FR-E2, UI-1, [[decisions]] D2, [[business-requirements]] A2, [[adr-0001-network-architecture]]
Depends on: US-F4.1 ([[f04-buying-auctions]]) — decline triggers the auction
Status: Ready

**As a** player (any one in the game)
**I want** a declined property to be auctioned immediately, with no minimum and
the decliner allowed to bid, **so that** the full auction rule of the physical
game is honoured (D2).

**Rules in force:** the same auction UI is reused verbatim for the other two
auction triggers — received-after-bankruptcy property (FR-M2, [[f11-debt-bankruptcy-win]]) and building-stock shortage
(FR-J6, [[f08-building-selling]]). Auction timing per assumption A2: runs
immediately and is not interruptible by "any time" actions (building/trading
pause until it resolves). A player eliminated during the same turn cannot win
subsequent auctions. Execution is automatic when one standing bidder remains
(payment → deed transfer).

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
