# US-F6.2 — Advance-to-named-space cards with salary rules

**Feature:** [[f06-cards]] · **Traces:** FR-G2, FR-D4, [[decisions]] D4, D18, [[us-f03.4-go-salary]], [[f13-game-screen]]
**Depends on:** [[us-f06.1-draw-resolve-return-card]] · [[us-f03.4-go-salary]] — advance card + GO-salary rules (D18 animation read model comes from Done F13.2)
**Status:** Done (reviewed 2026-10-26) · **Manual check:** passed 2026-10-26

**As a** player drawing an "advance to …" card
**I want** to be moved directly to the named space with the correct GO-salary
treatment **so that** card movement follows the same salary rules as dice
movement.

**Context for the architect (rules in force):** salary is paid when the card's
path crosses or lands on GO (FR-G2 with FR-D4); moves to Jail or backwards in
board order pay nothing. After the move, the landed space is resolved as a
normal landing. Visual pacing: the advance animates step-by-step along the
board-order path the engine read model emits ([[us-f13.2-board-token-animation]],
D18); no GO salary is implied or shown for jailing moves, which slide directly
(D18). The GO-salary rules themselves are owned by [[us-f03.4-go-salary]] and
are reused verbatim; the card only supplies the destination.

**Acceptance criteria:**
- [x] Card movement places the token on the named space; the landed space then
  resolves normally (e.g. rent/purchase/cards).
- [x] Cards advancing across or onto GO pay £200 (FR-G2/D4).
- [x] Cards sending the player to Jail collect no salary (FR-G4/FR-I2).
- [x] Backwards-movement cards to an earlier space collect no salary
  (FR-D4).
- [x] Note the follow-on: if the named space is a Utility, the rent multiplier
  base is fixed by D8 (last roll that moved the payer) — handled in
  [[us-f05.3-utility-rent-last-move-roll]], not here.

**Testing use cases:**

*Coverage note:* AC-5 is a scope pointer — the Utility-rent multiplier for a
card-moved landing is implemented and tested by
[[us-f05.3-utility-rent-last-move-roll]]; this story only guarantees the card
delivers the landing.

### TC-F6.2.1 — Advance across GO pays salary and the space resolves normally (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck whose top card advances to a named space beyond GO; the target space
unowned or owned by the other player; notepad for cash
**Preconditions:** B is positioned to land on the card space and is behind GO
on the board; note B's cash.
**Steps:**
1. (2 tabs) B rolls and lands on the card space → the advance card is drawn and
   shown on both tabs (AC-1 baseline).
2. Confirm/observe the advance → the token animates step-by-step along the
   board-order path and stops on the named space (AC-1).
3. Check B's cash → it increases by £200 because the path crossed GO (AC-2).
4. Observe the landed space → it resolves as a normal landing: a buy offer /
   auction if unowned, rent if owned (AC-1).
5. Repeat with a card that lands exactly on GO → £200 salary is paid (AC-2).
**Expected:** card movement is a normal move with the same salary treatment as
a dice move, followed by ordinary landing resolution.
**Proves:** AC-1, AC-2; FR-G2, FR-D4, D18.
**Status:** passed 2026-10-26

### TC-F6.2.2 — Backwards and jailing cards pay no salary (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck with a "go back 3 spaces" card followed by a Go To Jail card
**Preconditions:** B is positioned on the card space with a known board
position; note B's cash.
**Steps:**
1. (2 tabs) B draws the "go back 3 spaces" card → the token moves backwards to
   the earlier space; no £200 is paid even though the move is away from GO
   (AC-4).
2. The earlier space resolves normally (e.g. rent/purchase) (AC-1).
3. Later B draws the Go To Jail card → the token slides directly to the Jail
   corner with no path walk and no salary (AC-3).
4. Check B's turn → it ends immediately after the jailing move (AC-3; full
   jailing rules in [[us-f06.4-go-to-jail-card]]).
5. Check B's cash → unchanged across both card moves (AC-3, AC-4).
**Expected:** only forward crossing/landing on GO earns salary; backwards and
jailing card moves never do.
**Proves:** AC-1, AC-3, AC-4; FR-G2, FR-D4, FR-G4, D18.
**Status:** passed 2026-10-26

## Resolutions / notes
- *Implementation & review close-out (2026-10-26, reviewer APPROVE):*
  - Implementation verified green by Reviewer with unit tests passing.
  - Advance-to-named-space and advance-to-nearest card movement adheres to D18 step-by-step path animation.
  - GO salary £200 awarded only for forward path crossing or landing on GO (FR-G2/D4); backwards movement and direct jailing moves award no salary (FR-D4, FR-G4/FR-I2).
  - Unifies landing resolution across dice rolls and card movements via pure reducer `resolveSpaceLanding`, correctly triggering purchasable buy offers/auctions, rent collection, and subsequent card draws.
  - Story marked `Done (reviewed 2026-10-26)`.
- *Manual verification (2026-10-26):*
  - TC-F6.2.1 and TC-F6.2.2 verified passed by user. `Manual check: passed 2026-10-26`.
