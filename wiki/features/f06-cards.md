# F6 — Chance & Community Chest cards

Drawing from the correct seeded deck, resolving each card fully, and every
effect type the program must support — advance-to-space, money, each-player
collection, Go To Jail, GOOJF.

Traces: [[business-requirements]] FR-G1–G6, UI-5 · [[decisions]] D4, D6, D18 ·
[[adr-0001-network-architecture]] (seed, deterministic replay).

Related: [[glossary]] (Chance/Community Chest, GOOJF), [[f02-setup-first-turn]]
(deck seeding), [[f07-taxes-free-parking-jail]] (Go To Jail, GOOJF use),
[[f09-trading]] (GOOJF sale), [[f05-rent]] (card-landed utility rent —
resolved, D8).

**Cross-story context:** both decks are seeded once at game start
([[us-f02.4-seeded-decks]], FR-C3/D6) and every card effect is a logged
command, so all peers and resumed sessions reproduce the same sequence (FR-G6,
NFR-3). Card effects hand off rather than duplicate: advance cards reuse the
movement and GO-salary rules of [[f03-turn-movement]], Go To Jail feeds the F7
jail cause list, and GOOJF crosses into [[f09-trading]] (sale) and
[[f07-taxes-free-parking-jail]] (use).

> **Street-repair planning note (ba, 2026-10-21 — from US-F2.1 canon
> sign-off):** the user-confirmed canonical decks
> ([[us-f02.1-board-domain-data]]) contain two **street-repair cards** (pay per
> house / per hotel — Chance £25/£100, Community Chest £40/£110). This effect
> family is **not enumerated in FR-G1–G6**; it is covered by
> [[us-f06.3-money-cards]] under FR-G3 "pay the Bank", with **per-building
> amounts computed from the owner's building counts** (per-house, per-hotel).
> [[us-f02.1-board-domain-data]] only stores the card text; no data-model
> change is needed here.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f06.1-draw-resolve-return-card\|US-F6.1]] | Draw the seeded top card, resolve it fully, then return it to the same deck's bottom | Done (reviewed 2026-10-26) | passed 2026-10-26 |
| [[us-f06.2-advance-to-space-cards|US-F6.2]] | Advance-to-named-space cards move the token; GO salary only forward across/onto GO; no salary for jail/backwards | Done (reviewed 2026-10-26) | passed 2026-10-26 |
| [[us-f06.3-money-cards\|US-F6.3]] | Pay Bank / receive from Bank / collect from each (N mini-settlements); street-repair per building | Done (reviewed 2026-10-28) | passed 2026-10-28 |
| [[us-f06.4-go-to-jail-card\|US-F6.4]] | Go To Jail card: direct slide to Jail, no salary, turn ends, doubles cleared | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f06.5-goojf-holdings\|US-F6.5]] | GOOJF kept in holdings; used from Jail (returns to its deck) or sold via trade | Done (reviewed 2026-10-27) | passed 2026-10-27 |
