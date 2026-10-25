# US-F12.2 — Sequencer loss: rotation, claim by turn order, collision rule

**Feature:** [[f12-connection-robustness]] · **Traces:** NFR-4, NFR-5, NFR-6, FR-M5, [[decisions]] D26, D31, [[adr-0001-network-architecture]] (design point 1)
**Depends on:** [[us-f12.1-state-hash-self-heal]] · [[us-f01.2-join-room]] — seq numbering on a full-log mesh
**Status:** Done (reviewed 2026-10-25) · **Manual check:** passed 2026-10-25

**As a** remaining player whose sequencer peer left
**I want** the next player in turn order to claim the sequencer role via
`{I am seq N+1}`, with collisions settled by highest state hash then lowest
player id
**so that** command stamping continues without electing a state owner.

**Context for the architect (rules in force):** the sequencer is never the sole
state owner — every peer holds a full command-log replica; losing the sequencer
costs only the seq numbering role (ADR-0001). The claim message and collision
rule come from ADR-0001 design point 1 (highest state hash, then lowest player
id). Trigger cases include a dropped live connection, an exited player
([[us-f11.6-bankrupt-mesh-exit]] — FR-M5) or an eliminated player. Rotation is
presentation-invisible (NFR-6): at most a brief status indicator changes,
never a game-visible interruption.

**Scope boundaries & turn lock (clarified 2026-10-25):**
1. *Reload resume deferred to [[us-f01.3-reconnect-resume]]:* US-F12.2 covers
   sequencer failover among live connected peers. In the current engine/protocol,
   reopening/reloading a tab into a started game produces `refused-started`
   (US-F12.1 / D31). Durable reload resume via snapshot + log tail is scoped to
   US-F01.3; testers and implementations must not treat a mid-game reload as
   part of US-F12.2.
2. *Disconnected active player posture (D26):* Monopoly v1 implements no turn
   timer, auto-skip, or forfeit. If the player whose turn it currently is drops
   or closes their tab, the turn remains locked on that player (accepted
   limitation per D26/NFR-4). Sequencer rotation occurs independently in the
   background, but to continue turn progression, manual tests must close a
   sequencer tab that is NOT the active turn holder.

**Acceptance criteria:**
- [x] On sequencer loss the game continues: the next player in turn order
  claims via the announced sequence number, without state migration.
- [x] Two simultaneous claims of the same `N+1` resolve deterministically by
  the highest-state-hash / lowest-player-id rule, identically on all peers.
- [x] The rotation is invisible to players as game play (NFR-6); at most a
  brief status indicator changes.
- [x] The claiming peering device holds and continues the full log replica,
  exactly as any other peer (no "host-only authority" path exists).

**Testing use cases:**

### TC-F12.2.1 — Closing the sequencer's tab does not interrupt play (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game several
turns in; a way to see which tab currently stamps sequence numbers (the status
indicator or the DevTools message log)
**Preconditions:** A, B and C are mid-game; identify the tab holding the
sequencer role. Ensure the sequencer tab to be closed is NOT the player whose
turn it currently is (e.g. wait until the successor player's turn begins before
closing the sequencer tab), so turn progression is not blocked by a disconnected
active player (D26).
**Steps:**
1. (3 tabs) Close the sequencer tab (holding a non-active player's seat) → the
   remaining two tabs keep the game running: the current active player rolls
   successfully and the log advances with new sequence numbers stamped by the
   new claiming sequencer (AC-1).
2. Watch both remaining screens during the handover → no reload prompt, no
   state-migration step, at most a brief status indicator change (AC-3).
3. Confirm the remaining peers hold the full log → each remaining player can act
   on their turn and no action is refused for a missing-history reason (AC-4).
4. Advance the turn to the other remaining player → the second player rolls and
   acts normally; log advances across both tabs with identical state hashes
   (AC-1, AC-4).
   *(Note: Browser page reload is deferred to [[us-f01.3-reconnect-resume]] per
   D31 refused-started; do not reload tabs during this test.)*
5. Wait until the remaining non-sequencer player's turn, identify the new
   sequencer holder and close that tab too → the sole remaining player can
   still roll on their turn and the log keeps advancing (a second rotation,
   AC-1, AC-4).
**Expected:** losing the sequencer is a background role change that players
never experience as game play; command sequencing continues seamlessly across
the remaining mesh.
**Proves:** AC-1, AC-3, AC-4; NFR-4, NFR-6, [[adr-0001-network-architecture]].
**Status:** passed 2026-10-25

**Coverage notes:**
- **AC-2 (collision):** two peers claiming the same `N+1` at the same moment
  cannot be provoked reliably by hand, so the deterministic highest-state-hash /
  lowest-player-id resolution is proven by automated tests that drive both claim
  messages against the same log; the manual half of the criterion is the
  observable requirement that every peer ends in the same state.
- **Reload resume boundary (US-F01.3 vs US-F12.2):** mid-game browser reload
  resume is explicitly deferred to [[us-f01.3-reconnect-resume]]. In US-F12.2, a
  reloaded tab receives `refused-started` (D31), so Step 4 verifies turn
  advancement between remaining live peers instead of a tab reload.
