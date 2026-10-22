# US-F12.2 — Sequencer loss: rotation, claim by turn order, collision rule

**Feature:** [[f12-connection-robustness]] · **Traces:** NFR-4, NFR-5, NFR-6, FR-M5, [[adr-0001-network-architecture]] (design point 1)
**Depends on:** [[us-f12.1-state-hash-self-heal]] · [[us-f01.2-join-room]] — seq numbering on a full-log mesh
**Status:** Ready · **Manual check:** n/a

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
([[us-f11.6-bankrupt-mesh-exit]] — FR-M5) or an
eliminated player. Rotation is presentation-invisible (NFR-6): at most a brief
status indicator changes, never a game-visible interruption.

**Acceptance criteria:**
- [ ] On sequencer loss the game continues: the next player in turn order
  claims via the announced sequence number, without state migration.
- [ ] Two simultaneous claims of the same `N+1` resolve deterministically by
  the highest-state-hash / lowest-player-id rule, identically on all peers.
- [ ] The rotation is invisible to players as game play (NFR-6); at most a
  brief status indicator changes.
- [ ] The claiming peering device holds and continues the full log replica,
  exactly as any other peer (no "host-only authority" path exists).

**Testing use cases:**

### TC-F12.2.1 — Closing the sequencer's tab does not interrupt play (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game several
turns in; a way to see which tab currently stamps sequence numbers (the status
indicator or the DevTools message log)
**Preconditions:** A, B and C are mid-game; note whose turn it is and identify
the tab holding the sequencer role.
**Steps:**
1. (3 tabs) Close the sequencer tab → the remaining two tabs keep the game
   running: the next player in turn order rolls successfully and the log
   advances with new sequence numbers (AC-1).
2. Watch both remaining screens during the handover → no reload prompt, no
   state-migration step, at most a brief status indicator change (AC-3).
3. Confirm the remaining peers hold the full log → each can act on their turn
   and no action is refused for a missing-history reason (AC-4).
4. Reload one remaining tab → it resumes to the identical visible state (AC-4
   baseline).
5. Identify the new sequencer holder and close that tab too → the remaining
   player can still roll and the log keeps advancing (a second rotation, AC-1).
**Expected:** losing the sequencer is a background role change that players
never experience as game play.
**Proves:** AC-1, AC-3, AC-4; NFR-4, NFR-6, [[adr-0001-network-architecture]].
**Status:** pending

**Coverage note — AC-2 (collision):** two peers claiming the same `N+1` at the
same moment cannot be provoked reliably by hand, so the deterministic
highest-state-hash / lowest-player-id resolution is proven by automated tests
that drive both claim messages against the same log; the manual half of the
criterion is the observable requirement that every peer ends in the same state
(step 5).
