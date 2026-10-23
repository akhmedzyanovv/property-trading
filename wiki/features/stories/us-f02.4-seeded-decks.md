# US-F2.4 — Seeded card decks in the initial state

**Feature:** [[f02-setup-first-turn]] · **Traces:** FR-C3, FR-G6, NFR-3,
[[decisions]] D6, D27, [[adr-0001-network-architecture]],
[[adr-0005-deck-seed-provenance]]
**Depends on:** [[us-f02.2-start-game]] — seeds live in the initial state
**Status:** Done (reviewed 2026-10-23; verdict APPROVE, all 4 AC pass — the
cross-peer/resume AC-3 half verified at engine level per [[adr-0005-deck-seed-provenance]];
the cross-tab seed comparison is directly observable via the two-entry `setup`
log, see TC-F2.4.1 step 1. Initial review had one should-fix finding + 2 nits;
the developer applied the fixes (new `room-session-store.spec.ts` covering the
deck-seed signal transitions; comment-only AC-tag retag in `game-session.spec.ts`)
and the delta re-review the same day APPROVED with no findings. Verification at
close: `npm run test:unit` 23 files/286 tests pass; `npm run test:once` 40
files/437 tests pass; `npm run lint` clean; Node v26.12.0) ·
**Manual check:** passed (TC-F2.4.1 step 1, 2026-10-23; steps 2–5 remain
deferred until US-F6.1 is Done — see Session notes)

*D6 note:* D6 is a ba proposal "confirm with user" ([[decisions]]); treated as
decided for story purposes per orchestrator instruction. If the user rejects
D6, this story reopens.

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
- [x] The initial game state records the deck shuffle seed(s) for Chance and
  Community Chest before the first turn (FR-C3, D6).
- [x] Deck order is derived deterministically from the seed on every peer; no
  runtime RNG during replay (NFR-3).
- [x] A JIP/resumed peer reproduces the identical draw sequence as at game
  start (FR-G6).
- [x] Dice rolls are supplied per-command by the acting player (ADR-0001
  "commands carry their own randomness"), not by the seed.

**Testing use cases:**

*Coverage note:* AC-1, AC-2 and AC-4 are engine-level assertions (initial
state carries the seed; replay without RNG; roll commands carry their dice) and
are proven by automated replay tests. AC-3's cross-peer/resume half is a
running-game journey covered below. Automated engine-level coverage reviewed
at close (2026-10-23): `deck-seed.spec` (pinned
vectors), `deck-order.spec` (Fisher–Yates purity, `Math.random` spy),
`topic.spec` (lossless topic round trip), `initial-state.spec` (AC-1: seeds
present before the first turn), `game-session.spec` (AC-2 replay-without-RNG
incl. a hostile `DiceSource`, AC-3 cross-session draw identity, AC-4
dice-per-command) and `room-session-store.spec` (deck-seed signal plumbing).

### TC-F2.4.1 — Same draw sequence on every peer and after a resume (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room, a started game
([[us-f02.2-start-game]]); steps 2–5 additionally need card spaces in play
([[f06-cards]]) and resume ([[us-f01.3-reconnect-resume]] / F12)
**Preconditions:** game running with two seats; a notepad to record the draw
sequence.
**Steps:**
1. (2 tabs) Start the game → the setup log shows two entries on each tab:
   setup-1 with the roster and setup-2 reading
   `Deck seeds recorded: chance 0x<hex>, chest 0x<hex>` (D27) → both tabs
   display identical hex seed values for Chance and Community Chest (AC-1).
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
**Proves:** AC-1 (directly, via the setup-2 log line), AC-2, AC-3, AC-4;
FR-C3, FR-G6, NFR-3, D6, D27.
**Status:** step 1 passed (2026-10-23) — user verified on two tabs of one room
that both show the setup-2 `Deck seeds recorded: chance 0x<hex>, chest
0x<hex>` entry with identical hex values on both tabs and each tab derives the
identical game locally after Start (D24 interim posture); steps 2–5 stay
deferred until US-F6.1 (draw flow) and the F1.3/F12 resume path exist and
automatically release for manual checking when US-F6.1 is Done (see Session
notes).

## Session notes (2026-10-22)

Architect design session on seed provenance; both requirement questions
resolved by user Q&A and recorded as [[decisions]] D27, with the technical
choice recorded as [[adr-0005-deck-seed-provenance]]:

- **Seeds derive from the room topic** (splitmix64 expansion of the 80-bit
  topic value into two independent 64-bit seeds — one for Chance, one for
  Community Chest — recorded as `deckSeeds` in the
  initial state; deck order is a pure Fisher–Yates projection of the seed and
  is never stored; no runtime RNG during replay (NFR-3). The topic is the
  only shared input every peer holds identically while start is a local
  derivation (D24) and no cross-peer start message exists until F12.1. Dice
  stay per-command (ADR-0001), unchanged.
- **Q1 — seeds visible in the game log: yes, raw hex, plain text.** The
  initial state carries a user-visible `setup` log entry, e.g.
  `Deck seeds recorded: chance <hex>, chest <hex>` — the SETUP_LOG
  plain-text precedent; structured log ids remain F15/US-F15.1 work. User
  confirmed raw hex seed values are acceptable player-visible content (D27);
  this is the only transport-free way a manual tester can compare seeds
  across two tabs.
- **Q2 — same-room restart consequence: accepted, no v1 action.** Because
  seeds are a pure function of the topic, a future "restart in the same
  room" flow would reproduce the identical deck order; v1 has no restart
  flow (game ends when all tabs close, NFR-4/M4), and any future restart
  must generate/exchange fresh seeds via the then-existing message surface
  (D27, ADR-0005 item 5).
- **TC-F2.4.1 deferral:** steps 2–5 cannot execute until US-F6.1 (draw flow)
  and the F1.3/F12 resume path exist, so the full manual journey is deferred
  until US-F6.1 is Done. AC-1, AC-2 and AC-4 remain covered engine-level by
  automated tests per the coverage note above; AC-3's cross-peer/resume half
  is the deferred journey. *At that session: story stayed `Ready`,
  Manual check stayed `n/a` — superseded by the close-out below.*

## Session notes (2026-10-23) — close-out

Implemented and reviewed:

- **Review verdicts:** initial review APPROVE (2026-10-23) with one
  should-fix finding + 2 nits; the developer applied the fixes — a new
  `src/app/core/room/room-session-store.spec.ts` covering the deck-seed
  signal transitions, and a comment-only AC-tag retag in `game-session.spec.ts`
  — and the delta re-review the same day APPROVED with no findings.
  Status → **Done (reviewed 2026-10-23)**.
- **Verification at close:** `npm run test:unit` 23 files/286 tests pass;
  `npm run test:once` 40 files/437 tests pass; `npm run lint` clean; Node
  v26.12.0 (`.nvmrc` major).
- **Implementation delta vs the original use case:** the setup log now has
  **two entries** — setup-1 carries the roster, setup-2 reads
  `Deck seeds recorded: chance 0x<hex>, chest 0x<hex>` (D27) — so TC-F2.4.1
  step 1's cross-tab seed comparison is directly observable via that log line.
  The step text above was updated accordingly.
- **Automated engine-level coverage** now exists and was reviewed (listed in
  the coverage note above), giving the TC traceability the reviewer asked
  for; AC-1, AC-2 and AC-4 stay engine-covered while TC-F2.4.1's steps 2–5
  (the cross-peer/resume journey, AC-2/AC-3/AC-4 live) remain deferred until
  US-F6.1 is Done, which automatically releases them for manual checking.
- **Manual check encoding:** `pending` (not `n/a`) — `n/a` is reserved for
  stories fully covered by automation, and step 1 is a user-runnable check
  handed to the user at close; the parenthetical scopes it to step 1.
- **Manual check TC-F2.4.1 step 1: passed (2026-10-23).** User ran step 1 on
  two tabs of one room: both tabs show the setup log
  `Deck seeds recorded: chance 0x<hex>, chest 0x<hex>` with matching seed
  values, and each tab derived the identical game locally on Start (D24
  interim posture). Roster seat labels observed during the check are covered
  separately (F12.1). Steps 2–5 remain deferred until US-F6.1 is Done.
