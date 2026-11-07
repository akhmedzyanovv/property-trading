# US-F11.5 — Winner screen and room closure

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-M4, FR-A1, NFR-4, [[us-f01.1-create-room-share-link]]
**Depends on:** [[us-f11.3-bankruptcy-to-bank]] / [[us-f11.4-bankruptcy-to-player]] · [[us-f01.1-create-room-share-link]] — last-standing; close room
**Status:** Done (reviewed 2026-11-05) · **Manual check:** passed 2026-11-07

**As a** player (survivor)
**I want** the game to end as soon as I am the last non-bankrupt player, show a
winner screen, and offer to close the room
**so that** there is an explicit end, not a dangling board.

**Context for the architect (rules in force):** the game ends automatically at
the moment exactly one un-bankrupt player remains (FR-M4); the winner is the
last standing player (FR-A1), never a wealth comparison. After that moment no
further game command is accepted. Room closure is the F1 room lifecycle:
closing disconnects the mesh for all peers (v1 has no persistence beyond that,
NFR-4/[[adr-0001-network-architecture]]). If every tab leaves before a winner
is declared, the declared all-tabs-closed limitation applies — there is no
phantom game to resume.

**Acceptance criteria:**
- [x] The game ends automatically the moment exactly one player remains
  un-bankrupt (FR-M4); no further commands are handled.
- [x] A winner screen names the winner (last standing, FR-A1) on every peer.
- [x] The winning player is offered a close-room action; closing disconnects
  the mesh for all (v1 has no persistence beyond that, NFR-4/ADR limitation).
- [x] If all players leave without declaring a winner, the declared
  all-tabs-closed limitation applies (no phantom game to resume).

**Testing use cases:**

### TC-F11.5.1 — Winner screen on every peer, close-room disconnects all (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so A
and B can each be eliminated in turn while C stays solvent; the bankruptcy flows
and the room/close controls
**Preconditions:** A, B and C seated; C will be the last standing; A and B are
each one bankruptcy away from elimination; note whose turn it is.
**Steps:**
1. (3 tabs) A is declared bankrupt → the game continues: B and C remain seated
   and B can still roll (baseline).
2. B is then declared bankrupt → the game ends immediately; no Roll or any-time
   command is accepted on any tab (AC-1).
3. Look at all three tabs → each shows a winner screen naming C as the last
   standing player (AC-2).
4. C is offered Close room → press it → all tabs report the room closed /
   disconnected, and no game can be resumed from the link (AC-3).
5. In a separate run, close all tabs before any winner is declared, then reopen
   the invite link → no game is restored and the all-tabs-closed limitation is
   surfaced (AC-4).
**Expected:** the game has one explicit end, announced identically everywhere,
with a clean way to shut the room down.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-M4, FR-A1, NFR-4.
**Status:** passed 2026-11-07
