# US-F12.1 — State-hash consistency check with self-healing

**Feature:** [[f12-connection-robustness]] · **Traces:** NFR-8, NFR-2, NFR-3, [[adr-0001-network-architecture]] (design point 3)
**Depends on:** [[us-f01.1-create-room-share-link]] / [[us-f01.2-join-room]] · [[us-f02.4-seeded-decks]] — mesh traffic + deterministic log
**Status:** Ready · **Manual check:** n/a

**As a** player on the mesh
**I want** peers to compare state hashes and self-heal by requesting missing log
segments
**so that** divergent replicas are detected and repaired without a server.

**Context for the architect (rules in force):** every snapshot/checkpoint
carries a state hash; peers compare on heartbeat and repair by requesting the
missing log segment(s) (ADR-0001 design point 3). Because state is purely
`state = commands.reduce(applyCommand, initial)` (NFR-2), an identical log
suffix always yields the identical state — the engine's determinism is the
repair precondition (NFR-3). No server is involved in any step (FR-A3). A
divergence that cannot be repaired by any peer's log is not played around: it
surfaces as the F1 connection-failure state
([[us-f01.3-reconnect-resume]] / [[us-f01.4-connection-retry]]), never as silent
divergence.

**Acceptance criteria:**
- [ ] Peers exchange state hashes on heartbeat and detect divergence.
- [ ] On mismatch, the behind peer requests and replays the missing log
  segment from a peer that has it, arriving at the same hash again.
- [ ] A repair leaves the repaired peer with the identical state as before,
  without manual reconfiguration of the game session.
- [ ] A persistently unrepairable divergence surfaces as the F1
  connection-failure state rather than silent play.

**Testing use cases:**

**Coverage note — `Kind: n/a (fully automated)`, no manual journey.** All four
acceptance criteria are internal mesh/engine invariants: hash exchange on
heartbeat, segment request + replay, hash equality after repair, and surfacing
an unrepairable divergence as the F1 connection-failure state. Provoking a
divergence or withholding a log segment is not reachable from the documented
game setup (it needs instrumented peers), so no user journey is authored here;
the criteria are proven by automated transport/engine tests over a seeded
command log. The end-user-visible consequence — nothing diverges, nothing needs
manual reconfiguration — is exercised by the multi-tab journeys in
[[us-f12.2-sequencer-rotation]] (TC-F12.2.1) and by the resume stories
([[us-f01.3-reconnect-resume]] / [[us-f01.4-connection-retry]]).
