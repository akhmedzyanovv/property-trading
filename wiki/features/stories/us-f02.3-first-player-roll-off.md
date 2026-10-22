# US-F2.3 — First player determined by highest roll

**Feature:** [[f02-setup-first-turn]] · **Traces:** FR-C2, NFR-3, [[decisions]] D26, [[adr-0001-network-architecture]]
**Depends on:** [[us-f02.2-start-game]] — rolls in a started game
**Status:** Done (reviewed 2026-10-22; verdict ACCEPT, all 3 AC pass — the cross-peer replay AC verified at engine level per D24) · **Manual check:** pending

*Known interim limitation (reviewer note, 2026-10-22):* a roll-off press is
local per D24 — until [[us-f12.1-state-hash-self-heal]] transports roll
commands, other peers' tabs cannot see each other's rolls; cross-peer replay
equality is verified at engine level (replaying recorded `roll` commands
derives the identical first player), not by a live two-tab demo. (F2.3
analogue of the [[us-f02.2-start-game]] limitation note.)

*Resolution (stall posture, user-confirmed 2026-10-21 — [[decisions]] D26):*
an offline/JIP peer seated when the roll-off begins can stall the first turn
indefinitely, with no re-prompt, seat release or dethreading — v1 accepts this
as a known interim limitation until the [[f12-connection-robustness]] wave
(F12.1 message surface/handshake); no recovery is built now (same accepted
posture as NFR-4/M4, "game ends when all tabs close").

**As a** player waiting for the game to start
**I want** the first player decided by the highest combined dice roll, with
ties re-rolled **so that** the opening seat is agreed and random.

**Context for the architect:** the opening roll-off is part of game start
(FR-C2, [[decisions]] D6 posture). Every roll is a command that carries its
own die results — no RNG at replay (NFR-3,
[[adr-0001-network-architecture]] design point 2) — so the selection replays
identically on every peer. Only players tied for the top total re-roll. The
roll-off blocks the first turn until every seated seat has rolled (D26 stall
posture, accepted).

**Acceptance criteria:**
- [x] All players roll 2d6; the player with the highest total becomes first.
- [x] Only players tied for the top total re-roll on a tie; untied players do
  not re-roll.
- [x] The deciding rolls are recorded as commands carrying their own dice
  results (NFR-3), so every peer replays the same selection.

**Testing use cases:**

*Coverage note:* until [[us-f12.1-state-hash-self-heal]] transports roll
commands, the cross-peer half of AC-1/AC-3 is proven by engine-level replay
tests (D24); the journeys below become fully runnable once that message
surface lands.

### TC-F2.3.1 — All seats roll, the highest total takes the first turn (3 tabs)
**Kind:** manual · **Needs:** three tabs joined to one room (3 tabs);
[[us-f12.1-state-hash-self-heal]] for cross-peer roll visibility
**Preconditions:** game started ([[us-f02.2-start-game]]) with three seats;
the roll-off phase is open.
**Steps:**
1. (3 tabs) After Start, look at each tab → the roll-off asks every seated
   player to roll and no turn control is active yet (AC-1).
2. Tab A rolls → both die faces and the total are visible on all three tabs
   (AC-1).
3. Tabs B and C roll → every total is visible and compared on all tabs
   (AC-1).
4. Read the deciding marking → the highest total's player is flagged first and
   receives the first turn (AC-1).
5. If two totals tie for the top → only those two are prompted to re-roll;
   the third (untied) player is not asked again (AC-2).
6. Complete the re-roll → the new top total decides the first player (AC-2).
7. Check the game log → each roll appears as its own command carrying its dice
   results; reload a tab and confirm the same first player is derived (AC-3).
**Expected:** the opening seat is agreed by a transparent, replayable roll-off
with tie re-rolls limited to the tied players.
**Proves:** AC-1, AC-2, AC-3; FR-C2, NFR-3.
**Status:** pending

### TC-F2.3.2 — A seat that never rolls stalls the roll-off (accepted, D26) (2 tabs)
**Kind:** manual · **Needs:** two tabs joined to one room; a way to close or
disconnect one tab
**Preconditions:** game started with two seats; the roll-off is open.
**Steps:**
1. (2 tabs) Tab A rolls → tab A's total is recorded and the roll-off waits for
   tab B (AC-1).
2. Close (or disconnect) tab B before it rolls → tab A keeps waiting with no
   re-prompt, no seat release and no dethreading (D26).
3. Attempt to take the first turn in tab A → blocked until the missing seat
   rolls (AC-1).
4. Re-open the link in a new tab and roll for the vacant seat → the roll-off
   completes and the first turn starts (D26 recovery path = reconnecting the
   seat, not an in-game escape).
**Expected:** the v1 stall posture is exactly as decided — the roll-off waits,
and recovery comes only from the seat coming back with the F12 wave.
**Proves:** AC-1 blocking behaviour; D26, NFR-4/M4 posture.
**Status:** pending
