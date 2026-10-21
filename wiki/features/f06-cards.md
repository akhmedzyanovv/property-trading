# F6 — Chance & Community Chest cards

Drawing from the correct seeded deck, resolving each card fully, and every
effect type the program must support — advance-to-space, money, each-player
collection, Go To Jail, GOOJF.

Traces: [[business-requirements]] FR-G1–G6, UI-5 · [[decisions]] D4, D6 ·
[[adr-0001-network-architecture]] (seed, deterministic replay).

Related: [[glossary]] (Chance/Community Chest, GOOJF), [[f02-setup-first-turn]]
(deck seeding), [[f07-taxes-free-parking-jail]] (Go To Jail, GOOJF use),
[[f09-trading]] (GOOJF sale), [[f05-rent]] (card-landed utility rent —
resolved, D8).

> **F6 planning note (ba, 2026-10-21 — from US-F2.1 canon sign-off):** the
> user-confirmed canonical decks ([[f02-setup-first-turn]] US-F2.1) contain
> two **street-repair cards** (pay per house / per hotel — Chance £25/£100,
> Community Chest £40/£110). This effect family is **not enumerated in
> FR-G1–G6**; F6 planning must cover it under a money-family story —
> FR-G3 "pay the Bank" (the US-F6.3 money story on this page), with
> **per-building amounts computed from the owner's building counts**
> (per-house, per-hotel). US-F2.1
> only stores the card text; no data-model change is needed here.

## US-F6.1 — Draw top card, resolve fully, return to bottom
Trace: FR-G1, FR-G6, FR-C3, NFR-3, [[decisions]] D6
Depends on: US-F2.4 ([[f02-setup-first-turn]]) — seeded decks
Status: Ready

**As a** player landing on a Chance or Community Chest space
**I want** to draw the top card of the correct deck, have it resolved in full,
and only returned to the bottom afterwards **so that** the deck circulates
exactly like in the physical game.

**Acceptance criteria:**
- [ ] The card drawn is the top card of the correct deck in the seeded order
  fixed at game start (FR-C3/D6, replayed identically on all peers).
- [ ] The card is returned to the bottom of the same deck only after its
  effect is fully resolved (FR-G1); the space's turn-end barrier (FR-D5)
  waits for that resolution.
- [ ] Deck positions ("top", "bottom") are pure state, so a resumed peer
  continues the same sequence (FR-G6/NFR-3).

## US-F6.2 — Advance-to-named-space cards with salary rules
Trace: FR-G2, FR-D4, [[decisions]] D4, D18, [[f03-turn-movement]] US-F3.4,
[[f13-game-screen]] US-F13.2
Depends on: US-F6.1 ([[f06-cards]]) · US-F3.4 ([[f03-turn-movement]]) — advance card + GO-salary rules (D18 animation read model comes from Done F13.2)
Status: Ready

**As a** player drawing an "advance to …" card
**I want** to be moved directly to the named space with the correct GO-salary
treatment **so that** card movement follows the same salary rules as dice
movement.

**Rules in force:** salary is paid when the card's path crosses or lands on GO
(FR-G2 with FR-D4); moves to Jail or backwards in board order pay nothing.
After the move, the landed space is resolved as a normal landing.
Visual pacing: the advance animates step-by-step along the board-order path
the engine read model emits ([[f13-game-screen]] US-F13.2, D18); no GO salary
is implied or shown for jailing moves, which slide directly (D18).

**Acceptance criteria:**
- [ ] Card movement places the token on the named space; the landed space then
  resolves normally (e.g. rent/purchase/cards).
- [ ] Cards advancing across or onto GO pay £200 (FR-G2/D4).
- [ ] Cards sending the player to Jail collect no salary (FR-G4/FR-I2).
- [ ] Backwards-movement cards to an earlier space collect no salary
  (FR-D4).
- [ ] Note the follow-on: if the named space is a Utility, the rent multiplier
  base is fixed by D8 (last roll that moved the payer) — handled in
  [[f05-rent]] US-F5.3, not here.

## US-F6.3 — Money cards: pay Bank / pay player / collect from each
Trace: FR-G3, UI-5, FR-N1, FR-N2, [[decisions]] D13, [[f11-debt-bankruptcy-win]]
Depends on: US-F6.1 ([[f06-cards]]) · US-F11.1 ([[f11-debt-bankruptcy-win]]) — "collect from each" = N mini-settlements in the UI-5 dialog
Status: Ready

**As a** player drawing a money card
**I want** the described money movement to execute through the structured
payment flows **so that** multi-debtor cards can never fail silently.

**Acceptance criteria:**
- [ ] "Pay the Bank" debits the card amount to the Bank.
- [ ] "Receive from the Bank" credits the amount.
- [ ] "Collect from each other player" renders as N mini-settlements
  (UI-5): per debtor, either an automatic debit or the structured
  settlement dialog if they cannot pay in full (FR-G3 with UI-5/FR-N2).
- [ ] The acting turn barrier (FR-D5) holds until every mini-settlement
  resolves.

## US-F6.4 — "Go To Jail" card
Trace: FR-G4, FR-I2, [[f07-taxes-free-parking-jail]] US-F7.3
Depends on: US-F6.1 ([[f06-cards]]) · US-F7.3 ([[f07-taxes-free-parking-jail]]) — jailing-cause coherence
Status: Ready

**As a** player drawing a Go To Jail card
**I want** to be sent directly to Jail with my turn ending and no salary
**so that** the jailing cause list stays exactly coherent.

**Acceptance criteria:**
- [ ] The player goes directly to Jail (no passing GO salary — FR-G4).
- [ ] The current turn ends immediately; the doubles state is cleared.
- [ ] Normal release options open at the start of their subsequent turn
  ([[f07-taxes-free-parking-jail]] US-F7.4).

## US-F6.5 — GOOJF card is kept by the owner until used or traded
Trace: FR-G5, UI-4, [[f07-taxes-free-parking-jail]] (use), [[f09-trading]] (sale)
Depends on: US-F6.1 ([[f06-cards]]) — GOOJF exists only in the decks
Status: Ready

**As a** player receiving a Get Out Of Jail Free card
**I want** to keep it in my holdings until I use it to leave Jail or sell it to
another player at a mutually agreed price **so that** the card is a genuine,
tradeable asset.

**Acceptance criteria:**
- [ ] The drawn GOOJF card is added to the owner's holdings (visible in their
  card list) rather than being returned to the deck bottom like other cards.
- [ ] Using it happens from the Jail exit UI (UI-4), returning the card to the
  bottom of the deck it came from ([[f07-taxes-free-parking-jail]]).
- [ ] Selling it goes through the trade composer (UI-3/UI-4) at a mutually
  agreed price ([[f09-trading]]; FR-G5).
