# US-F11.6 — Bankrupt device exits the mesh without disturbing state

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-M5, FR-M3, NFR-4, [[decisions]] D18, [[adr-0001-network-architecture]]
**Depends on:** [[us-f11.2-insolvency-wizard]] / [[us-f11.3-bankruptcy-to-bank]] · [[us-f12.2-sequencer-rotation]] — elimination; sequencer rotation
**Status:** Done (reviewed 2026-11-05) · **Manual check:** passed 2026-11-07

**As one of** the remaining players
**I want** a bankrupt player's device to leave the mesh cleanly, with their
token removed identically from every replica
**so that** elimination cannot trigger divergence or resurrect a ghost seat.

**Context for the architect (rules in force):** removal is a state change like
any other — it must be a logged command whose effect every peer applies
identically (FR-M5). The token is **removed**, never greyed ([[decisions]]
D18, restating FR-M5 for the renderer). Leaving the mesh exchanges no game
state: peers only see the seat disappear. If the departing device currently
stamps sequence numbers, the rotation of
[[us-f12.2-sequencer-rotation]] takes over with no player-visible pause
(NFR-6); no peer becomes a state owner ([[adr-0001-network-architecture]]
design point 1).

**Acceptance criteria:**
- [x] The bankrupt player's token and UI presence are removed from all
  peers' state consistently (FR-M5's requirement — same result everywhere).
- [x] Their device closes its gameplay connections without any other player
  noticing a state change other than the removal itself.
- [x] If the bankrupt device happened to hold the sequencer role, the
  rotation/continuity of [[us-f12.2-sequencer-rotation]] kicks in with no
  visible pause.

**Testing use cases:**

### TC-F11.6.1 — The bankrupt seat's token disappears everywhere and play continues (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so B
is one bankruptcy away from elimination; the bankruptcy flow and, if surfaced,
the sequencer/status indicator or the DevTools message log
**Preconditions:** A, B and C seated; B is about to go bankrupt; note whose turn
it is and which tab currently stamps sequence numbers.
**Steps:**
1. (3 tabs) B is declared bankrupt → B's token is removed (not greyed) from
   A's and C's boards, and B's own tab shows the same removal (AC-1).
2. Watch A's and C's screens while B's device closes its gameplay connections
   → nothing changes except the removal (no balance, deed or turn disruption)
   (AC-2).
3. Continue play → the next player in turn order rolls successfully; if B held
   the sequencer role, there is no visible pause or state-migration step
   (AC-3).
4. Reload A's tab → the roster shows A and C only, with no ghost B seat
   (AC-1).
5. Compare A's and C's rosters, board and log → identical (AC-1).
**Expected:** elimination is a clean, identical removal on every replica that
never costs the remaining players a beat.
**Proves:** AC-1, AC-2, AC-3; FR-M5, NFR-4, NFR-6, D18.
**Status:** passed 2026-11-07
