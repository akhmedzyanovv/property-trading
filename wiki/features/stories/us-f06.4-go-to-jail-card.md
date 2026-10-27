# US-F6.4 — "Go To Jail" card

**Feature:** [[f06-cards]] · **Traces:** FR-G4, FR-I2, [[decisions]] D18, D28, [[us-f07.3-three-jail-causes]], [[glossary]] Jail / Just Visiting
**Depends on:** [[us-f06.1-draw-resolve-return-card]] · [[us-f07.3-three-jail-causes]] — jailing-cause coherence
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player drawing a Go To Jail card
**I want** to be sent directly to Jail with my turn ending and no salary
**so that** the jailing cause list stays exactly coherent.

**Context for the architect (rules in force):** the Go To Jail card is one of
the three — and only three — jailing causes (FR-I2,
[[us-f07.3-three-jail-causes]]). The token goes to the Jail corner and is
imprisoned, not "Just Visiting" (FR-I6); the turn ends immediately and the
doubles state is cleared, so no extra roll survives the jailing. No GO salary
is paid for the jailing move even when the card's path crosses or lands on GO
(FR-G4/FR-I2). Presentation plays one direct slide to the Jail corner, with no
path walk and no salary implied (D18, [[us-f13.2-board-token-animation]]). Release
options on the player's next turn are [[us-f07.4-jail-exit-options]].

**Acceptance criteria:**
- [x] The player goes directly to Jail (no passing GO salary — FR-G4).
- [x] The current turn ends immediately; the doubles state is cleared.
- [x] Normal release options open at the start of their subsequent turn
  ([[us-f07.4-jail-exit-options]]).

**Testing use cases:**

### TC-F6.4.1 — Go To Jail card: direct slide, no salary, turn over (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck whose top card is Go To Jail; the player positioned to draw it (ideally
after rolling doubles so the extra roll is at stake)
**Preconditions:** B's turn is active and B has just rolled doubles (so a
second roll is owed); note B's cash and the board position.
**Steps:**
1. (2 tabs) B lands on the card space on the doubles roll and draws Go To Jail
   → the token slides directly to the Jail corner and is shown as imprisoned,
   not Just Visiting (AC-1).
2. Check B's cash → unchanged; no £200 is paid even though the card path
   crosses GO (AC-1).
3. Watch the turn state → B's turn ends immediately and the other player
   becomes active; B gets no extra roll for the doubles (AC-2).
4. When B's next turn begins → the three normal release options are offered
   (AC-3, [[us-f07.4-jail-exit-options]]).
5. Reload the tab → the same card, the same jailing and the same turn end are
   replayed (baseline).
**Expected:** the card jails instantly and coherently — no salary, no leftover
doubles roll, and the normal Jail exits apply on the next turn.
**Proves:** AC-1, AC-2, AC-3; FR-G4, FR-I2, D18.
**Status:** passed 2026-10-27

## Resolutions / notes
- *Implementation & review close-out (2026-10-27, reviewer APPROVE):*
  - Implementation verified green by Reviewer with unit tests passing.
  - "Go To Jail" card sends token directly to Jail without GO salary (FR-G4, FR-I2, D18).
  - Current turn ends immediately and doubles state is cleared; no extra roll survives jailing.
  - Uniform jail log entry `"{name} is sent to Jail."` emitted per D28.
  - Normal jail release options are presented on the player's subsequent turn ([[us-f07.4-jail-exit-options]]).
  - Story marked `Done (reviewed 2026-10-27)` with `Manual check: passed 2026-10-27`.
