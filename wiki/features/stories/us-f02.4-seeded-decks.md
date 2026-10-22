# US-F2.4 — Seeded card decks in the initial state

**Feature:** [[f02-setup-first-turn]] · **Traces:** FR-C3, FR-G6, NFR-3, [[decisions]] D6, [[adr-0001-network-architecture]]
**Depends on:** [[us-f02.2-start-game]] — seeds live in the initial state
**Status:** Ready — *D6 note: D6 is a ba proposal "confirm with user" ([[decisions]]); treated as decided for story purposes per orchestrator instruction. If the user rejects D6, this story reopens.* · **Manual check:** n/a

**As a** player
**I want** both card decks shuffled once at game start from a recorded seed
**so that** every peer and every resumed session sees the identical deck order.

**Context for the architect:** the initial game state records the shuffle
seed(s) for Chance and Community Chest before the first turn (FR-C3, D6), and
deck order is derived deterministically from that seed on every peer — no
runtime RNG during replay (NFR-3,
[[adr-0001-network-architecture]] design point 2). Dice rolls are *not* seed
derived: each roll command carries its own die results, supplied by the
acting player. A JIP/resumed peer must reproduce the identical draw sequence
(FR-G6).

**Acceptance criteria:**
- [ ] The initial game state records the deck shuffle seed(s) for Chance and
  Community Chest before the first turn (FR-C3, D6).
- [ ] Deck order is derived deterministically from the seed on every peer; no
  runtime RNG during replay (NFR-3).
- [ ] A JIP/resumed peer reproduces the identical draw sequence as at game
  start (FR-G6).
- [ ] Dice rolls are supplied per-command by the acting player (ADR-0001
  "commands carry their own randomness"), not by the seed.

**Testing use cases:**

*Coverage note:* AC-1, AC-2 and AC-4 are engine-level assertions (initial
state carries the seed; replay without RNG; roll commands carry their dice) and
are proven by automated replay tests. The journey below covers the
cross-peer/resume half that only a running game can show.

### TC-F2.4.1 — Same draw sequence on every peer and after a resume (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room, a started game
([[us-f02.2-start-game]]), card spaces in play ([[f06-cards]]) and resume
([[us-f01.3-reconnect-resume]] / F12)
**Preconditions:** game running with two seats; a notepad to record the draw
sequence.
**Steps:**
1. (2 tabs) Start the game → both peers hold the same initial state, seeds
   included (AC-1).
2. Play until a Chance space is landed on, then draw → record the card in both
   tabs; both show the same card (AC-2, AC-3).
3. Continue until several Chance and Community Chest cards have been drawn →
   the recorded sequences match on both tabs (AC-3).
4. Reload tab B (resume per F1.3) and draw the next card → it is the same card
   the uninterrupted tab A would draw (AC-3).
5. Note the dice values of a roll on each tab → each roll carries the acting
   player's own dice results and does not follow the card seed (AC-4).
**Expected:** one recorded seed fixes each deck for the whole game — on every
peer and across a resume — while dice stay per-command.
**Proves:** AC-2, AC-3, AC-4 (AC-1 via the same initial state); FR-C3, FR-G6,
NFR-3, D6.
**Status:** pending
