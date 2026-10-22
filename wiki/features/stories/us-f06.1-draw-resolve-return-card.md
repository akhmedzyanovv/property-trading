# US-F6.1 — Draw top card, resolve fully, return to bottom

**Feature:** [[f06-cards]] · **Traces:** FR-G1, FR-G6, FR-C3, NFR-3, [[decisions]] D6, [[adr-0001-network-architecture]]
**Depends on:** [[us-f02.4-seeded-decks]] — seeded decks
**Status:** Ready · **Manual check:** n/a

**As a** player landing on a Chance or Community Chest space
**I want** to draw the top card of the correct deck, have it resolved in full,
and only returned to the bottom afterwards **so that** the deck circulates
exactly like in the physical game.

**Context for the architect (rules in force):** deck order is fixed once at
game start by a recorded seed (FR-C3/D6, [[us-f02.4-seeded-decks]]) and is
replayed identically on every peer (FR-G6, NFR-3,
[[adr-0001-network-architecture]]). "Top" and "bottom" are positions in that
deterministic deck state, never UI bookkeeping. The card stays out of the deck
until its effect (money, movement, jailing, GOOJF, street repair) has fully
resolved; the space's turn-end barrier (FR-D5, [[us-f03.5-turn-end-barrier]])
waits for that resolution. A GOOJF card is the one exception to the
return-to-bottom rule while it is held ([[us-f06.5-goojf-holdings]]).

**Acceptance criteria:**
- [ ] The card drawn is the top card of the correct deck in the seeded order
  fixed at game start (FR-C3/D6, replayed identically on all peers).
- [ ] The card is returned to the bottom of the same deck only after its
  effect is fully resolved (FR-G1); the space's turn-end barrier (FR-D5)
  waits for that resolution.
- [ ] Deck positions ("top", "bottom") are pure state, so a resumed peer
  continues the same sequence (FR-G6/NFR-3).

**Testing use cases:**

### TC-F6.1.1 — Draw from the top, resolve, return to the bottom (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with a
seeded deck whose order is known/fixtured; card spaces reachable; a notepad
for the expected order
**Preconditions:** both peers hold the same seeded deck state; A is the active
player, positioned to land on Chance.
**Steps:**
1. (2 tabs) Land on Chance → the top card of the seeded order is drawn and
   shown identically on both tabs (AC-1).
2. While the card's effect is still resolving → the next player's Roll stays
   blocked/disabled (AC-2).
3. Complete the resolution → the card moves to the bottom of the same deck,
   not to a discard area (AC-2).
4. Land on Chance again → the next card in the seeded order is drawn, not the
   previous one (AC-1).
5. Draw through the rest of the deck → each draw follows the seed, and after
   the last card the first card comes back from the bottom (AC-2).
6. Reload tab B (resume, [[us-f01.3-reconnect-resume]]) and draw the next card
   → it is the same card uninterrupted tab A would draw (AC-3).
7. Repeat the same sequence on the Community Chest deck → same behaviour in
   the other deck (AC-1, AC-2).
**Expected:** each deck circulates top→bottom in one fixed seeded order, with
the card out of play exactly while its effect resolves.
**Proves:** AC-1, AC-2, AC-3; FR-G1, FR-G6, FR-C3, NFR-3, D6.
**Status:** pending
