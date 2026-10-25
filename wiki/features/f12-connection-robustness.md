# F12 — Connection robustness (consistency, self-heal, sequencer continuity)

State-hash consistency between peers, self-healing via missing log-segment
requests, and sequencer-loss rotation. This is the architectural-quality
feature that keeps every other feature honest on the P2P mesh
([[adr-0001-network-architecture]]).

Traces: [[business-requirements]] NFR-2, NFR-8, NFR-4, NFR-3 ·
[[adr-0001-network-architecture]] design points 1–5.

Related: [[glossary]] (Command log, Sequencer, Snapshot),
[[f01-create-share-room]] (resume UX, connection failure),
[[f02-setup-first-turn]] (deterministic initial state).

**Cross-story context:** these are invariants over the whole game rather than a
game flow. Every peer holds the full command log and derives state by replay, so
identical logs always yield identical state (NFR-2/NFR-3) — that determinism is
the shared precondition of both stories: it is what makes hash-based repair
exact ([[us-f12.1-state-hash-self-heal]]) and what lets any peer assume the
sequencer role without state migration
([[us-f12.2-sequencer-rotation]]). F12.1 runs before F12.2; the consumers are
[[us-f01.3-reconnect-resume]] (resume via snapshot + log tail) and [[us-f01.4-connection-retry]]
(connection-failure retry), plus the elimination path of
[[f11-debt-bankruptcy-win]] ([[us-f11.6-bankrupt-mesh-exit]]). No step involves
a server (FR-A3), and no peer gains host-only authority at any point.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f12.1-state-hash-self-heal\|US-F12.1]] | Heartbeat state-hash comparison; behind peer replays the missing log segment to the same hash; unrepairable divergence surfaces as connection failure | Done (reviewed 2026-10-25) | passed |
| [[us-f12.2-sequencer-rotation\|US-F12.2]] | Sequencer loss: next player in turn order claims `N+1`; ties by highest hash then lowest id; role change invisible to play | Done (reviewed 2026-10-25) | passed 2026-10-25 |

**Deferred (v2, D33):** minimal player-visible cues on the consistency layer —
a rejection toast/log for command intents the sequencer's engine rejects on a
race (UI-2 conventions) and a subtle "repairing" indicator. v1 keeps the whole
layer silent unless a divergence escalates to the F1 connection-failure state
(D33).
