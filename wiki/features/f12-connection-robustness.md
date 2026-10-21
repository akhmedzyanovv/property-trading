# F12 — Connection robustness (consistency, self-heal, sequencer continuity)

State-hash consistency between peers, self-healing via missing log-segment
requests, and sequencer-loss rotation. This is the architectural-quality
feature that keeps every other feature honest on the P2P mesh
([[adr-0001-network-architecture]]).

Traces: [[business-requirements]] NFR-2, NFR-8, NFR-4, NFR-3 ·
[[adr-0001-network-architecture]] design points 1–5.

Related: [[glossary]] (Command log, Sequencer, Snapshot), [[f01-create-share-room]]
(resume UX), [[f02-setup-first-turn]] (deterministic initial state).

## US-F12.1 — State-hash consistency check with self-healing
Trace: NFR-8, NFR-2, NFR-3, [[adr-0001-network-architecture]] (design point 3)
Depends on: US-F1.1 ([[f01-create-share-room]]) / US-F1.2 · US-F2.4 ([[f02-setup-first-turn]]) — mesh traffic + deterministic log
Status: Ready

**As a** player on the mesh
**I want** peers to compare state hashes and self-heal by requesting missing
log segments **so that** divergent replicas are detected and repaired without
a server.

**Rules in force:** every snapshot/checkpoint carries a state hash; peers
compare on heartbeat and repair by requesting the missing log segment(s)
(ADR-0001 design point 3). Because state is purely
`state = commands.reduce(applyCommand, initial)` (NFR-2), an identical log
suffix always yields the identical state — the engine's determinism is the
repair precondition (NFR-3). No server is involved in any step (FR-A3).

**Acceptance criteria:**
- [ ] Peers exchange state hashes on heartbeat and detect divergence.
- [ ] On mismatch, the behind peer requests and replays the missing log
  segment from a peer that has it, arriving at the same hash again.
- [ ] A repair leaves the repaired peer with the identical state as before,
  without manual reconfiguration of the game session.
- [ ] A persistently unrepairable divergence surfaces as the F1
  connection-failure state rather than silent play.

## US-F12.2 — Sequencer loss: rotation, claim by turn order, collision rule
Trace: NFR-4, NFR-5, FR-M5, [[adr-0001-network-architecture]] (design point 1)
Depends on: US-F12.1 ([[f12-connection-robustness]]) · US-F1.2 ([[f01-create-share-room]]) — seq numbering on a full-log mesh
Status: Ready

**As a** remaining player whose sequencer peer left
**I want** the next player in turn order to claim the sequencer role via
`{I am seq N+1}`, with collisions settled by highest state hash then lowest
player id **so that** command stamping continues without electing a state
owner.

**Rules in force:** the sequencer is never the sole state owner — every peer
holds a full command-log replica; losing the sequencer costs only the seq
numbering role (ADR-0001). The claim message and collision rule come from
ADR-0001 design point 1 (highest state hash, then lowest player id). Trigger
cases include a dropped live connection, an exited player
([[f11-debt-bankruptcy-win]] US-F11.6 — FR-M5) or an eliminated player.

**Acceptance criteria:**
- [ ] On sequencer loss the game continues: the next player in turn order
  claims via the announced sequence number, without state migration.
- [ ] Two simultaneous claims of the same `N+1` resolve deterministically by
  the highest-state-hash / lowest-player-id rule, identically on all peers.
- [ ] The rotation is invisible to players as game play (NFR-6); at most a
  brief status indicator changes.
- [ ] The claiming peering device holds and continues the full log replica,
  exactly as any other peer (no "host-only authority" path exists).
