# F3 — Turn & movement

The core loop: roll, move, doubles, GO salary, and the turn-end barrier that
the sequencer enforces.

Traces: [[business-requirements]] FR-D1–D5, NFR-3, NFR-5 · [[decisions]] D6,
D9, D13 · [[adr-0001-network-architecture]].

Related: [[glossary]] (GO, Sequencer, Turn lock), [[f05-rent]],
[[f04-buying-auctions]] (landing resolution), [[f06-cards]] (card moves),
[[f07-taxes-free-parking-jail]] (jailing causes),
[[adr-0001-network-architecture]].

**Cross-story context:** movement is a pure function of the roll command, so
every story here is deterministic by construction (NFR-3). The landing is the
extension point: which landing outcomes *block* the next roll is decided by
this feature's barrier (US-F3.5) but supplied by successors — auctions
([[f04-buying-auctions]]), card resolution ([[f06-cards]]) and escalated debt
([[f11-debt-bankruptcy-win]]). Routine rent is deliberately invisible to the
barrier (D9); only escalated debt holds the turn (D13).

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f03.1-roll-and-move\|US-F3.1]] | Roll 2d6 as a command, advance clockwise by the sum; tokens may share a space | Done (reviewed 2026-10-23) | passed 2026-10-23 (user report "works fine"; cross-tab live half formally awaits F12.1 per the D24 note) |
| [[us-f03.2-doubles-extra-roll\|US-F3.2]] | Doubles grant another roll — only after the landing resolves; routine rent does not delay it | Done (reviewed 2026-10-23) | passed 2026-10-23 (runnable halves; deferred halves per note) |
| [[us-f03.3-third-doubles-jail\|US-F3.3]] | Third consecutive doubles: movement cancelled, straight to Jail, no salary, counter reset | Done (reviewed 2026-10-24) | pending (step-6 live half formally deferred per the D24-style note — awaits F7.4) |
| [[us-f03.4-go-salary\|US-F3.4]] | £200 GO salary on landing/passing (incl. card advance); never on jailing or backwards moves | Done (reviewed 2026-10-24) | passed 2026-10-24 |
| [[us-f03.5-turn-end-barrier\|US-F3.5]] | Turn ends only after blocking landing resolution; the next roll is refused (D9 vs D13 split) | Done (reviewed 2026-10-27) | passed 2026-10-27 |
