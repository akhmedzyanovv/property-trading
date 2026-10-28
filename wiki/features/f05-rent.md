# F5 — Rent

Engine-computed rent for Sites, Stations and Utilities, and its automatic,
engine-enforced collection (routine collection non-blocking per user decision
2026-10-19, [[decisions]] D9; escalated debt collection blocking per D13).

Traces: [[business-requirements]] FR-F1–F6, UI-6 · [[decisions]] D3, D8, D9,
D13, D14 ·
[[f10-mortgages]] (FR-L3/FR-F5 link).

Related: [[glossary]] (Rent, Colour group, Station, Utility),
[[f03-turn-movement]] (turn-end barrier — routine rent does not block it;
escalated debt does, [[decisions]] D13),
[[f11-debt-bankruptcy-win]] (settlement dialog when payer lacks cash).

**Cross-story context:** every rent amount is a pure function of state
(FR-F1–F5), so all peers compute the same figure and replay is exact (NFR-3).
The one flow story, [[us-f05.5-auto-rent-collection]], is the entry point into
the [[f11-debt-bankruptcy-win]] settlement machinery: routine collection is
invisible to the turn barrier (D9), only escalated debt holds the next roll
(D13) — the split is enforced by [[us-f03.5-turn-end-barrier]].

## Stories

One file per story under `wiki/features/stories/`.

| Story                                             | Behaviour                                                                                                           | Status                     | Manual check      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------- |
| [[us-f05.1-site-rent-doubling\|US-F5.1]]          | Site rent from the deed row; doubled unimproved rent for a full group; any mortgaged Site suppresses doubling       | Done (reviewed 2026-10-26) | passed 2026-10-26 |
| [[us-f05.2-station-rent-scale\|US-F5.2]]          | Station rent scales with total Stations owned (1–4); mortgaged Stations count, their own rent is zero               | Done (reviewed 2026-10-26) | passed 2026-10-26 |
| [[us-f05.3-utility-rent-last-move-roll\|US-F5.3]] | Utility rent = 4×/10× the last dice roll that moved the payer, including card-moved landings (D8)                   | Done (reviewed 2026-10-26) | passed 2026-10-26 |
| [[us-f05.4-mortgaged-no-rent\|US-F5.4]]           | No rent on a mortgaged property; only group effects suppressed; payer sees "mortgaged — no rent due"                | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f05.5-auto-rent-collection\|US-F5.5]]        | Exact rent auto-charged with one owner+payer notification; non-blocking; insufficient cash hands over to settlement | Done (reviewed 2026-10-28) | passed 2026-10-28 |
|                                                   |                                                                                                                     |                            |                   |
