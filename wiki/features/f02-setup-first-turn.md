# F2 — Game setup & first turn

Transition from a joined room to a started game: static domain data, initial
state, seat order, first-player roll, seeded decks, and the system Bank.

Traces: [[business-requirements]] FR-A1, FR-A2, FR-B1–B3, FR-C1–C4, NFR-3,
NFR-9 · [[decisions]] D5, D6, D19, D20, D22–D26 ·
[[adr-0001-network-architecture]].

Related: [[glossary]], [[f01-create-share-room]], [[f03-turn-movement]],
[[f06-cards]] (deck effects), [[f15-localization]] (locale-ready data shape).

**Cross-story context:** F2 is where the room becomes a game. The initial
state is a deterministic derivation from the peer's own seat ledger (D24), so
every start-phase signal — start permission, roster, roll-off — repeats the
local-derivation posture until [[us-f12.1-state-hash-self-heal]] delivers
the message surface. Static board/deed/deck data is authored once here (D5,
D19) and consumed by every later feature; the canon sign-off lives in
[[us-f02.1-board-domain-data]].

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f02.1-board-domain-data\|US-F2.1]] | One fixed 40-space board, 28 deeds, 16+16 decks, 32/12 stock as static domain data (D19 names, en+ru slots) | Done | pending |
| [[us-f02.2-start-game\|US-F2.2]] | Start: tokens on GO with £1,500, join-order seats, system Bank, ≥2 seated players, no variants | Done | pending |
| [[us-f02.3-first-player-roll-off\|US-F2.3]] | First player by highest 2d6 total; only tied players re-roll; rolls are commands | Done | pending |
| [[us-f02.4-seeded-decks\|US-F2.4]] | Deck shuffle seed(s) recorded in the initial state; identical order on every peer and on resume | Ready | n/a |
