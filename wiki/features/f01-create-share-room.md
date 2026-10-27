# F1 — Create & share room, join, resume

Room lifecycle outside gameplay: create, share-link invites, joining, resume
and connection failure handling.

Traces: [[business-requirements]] FR-A3, FR-C1, NFR-1, NFR-4, NFR-6, NFR-7 ·
[[adr-0001-network-architecture]] · [[decisions]] D4.

Related: [[glossary]] (Topic / room), [[f02-setup-first-turn]] (game start),
[[f12-connection-robustness]] (message surface, state-hash check, sequencer),
[[f13-game-screen]] (invite/connection surfaces).

**Cross-story context:** the room identity is the URL path `…/game/{topic}` —
there is no registry, so "create" and "join" are the same mechanism seen from
two sides ([[adr-0001-network-architecture]]). Until
[[us-f12.1-state-hash-self-heal]] introduces the mesh message surface, every
cross-peer signal in this feature is a **local derivation** (join order,
capacity, start); the per-story resolutions record those interim postures and
the F12 wave replaces them.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f01.1-create-room-share-link\|US-F1.1]] | Create a room in one action; `…/game/{topic}` invite link via Share API or copy | Done | pending |
| [[us-f01.2-join-room\|US-F1.2]] | Open the link on any device and join as the next seat; 2–6 capacity; join-order roster; mobile usable | Done | pending |
| [[us-f01.3-reconnect-resume\|US-F1.3]] | Reload/drop resume via snapshot + log tail; state-hash agreement; all-tabs-closed limitation surfaced | Done | passed |
| [[us-f01.4-connection-retry\|US-F1.4]] | Explicit connection-failed screen with retry against the same room topic, on join and mid-game | Done | passed |
