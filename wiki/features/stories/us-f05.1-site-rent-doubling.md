# US-F5.1 — Site rent including doubling rules

**Feature:** [[f05-rent]] · **Traces:** FR-F1, FR-F2, [[decisions]] D3, [[glossary]] Colour group / Title Deed
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f03.1-roll-and-move]] — rent schedules + landing
**Status:** Done (reviewed 2026-10-26) · **Manual check:** passed 2026-10-26

**As a** player owning a colour group
**I want** the engine to compute Site rent from my Title Deed and buildings,
doubling unimproved rent when I hold the full group **so that** rent is always
exact and never argued about.

**Context for the architect (rules in force):** doubled rent applies to any
unimproved Site of a fully owned colour group — even if one or two other Sites
of the group carry buildings. It does **not** apply when ANY Site of the group
is mortgaged. Doubled rent applies only to the unimproved (0-building) row of
the deed; improved Sites are read off the deed schedule by building count.
Rent rows come from the static deed data authored once in
[[us-f02.1-board-domain-data]]; the computation is a pure function of state
(NFR-3, [[adr-0001-network-architecture]]) and never a player negotiation
([[decisions]] D3).

**Acceptance criteria:**
- [x] Site rent equals the deed's rent row for the current building count
  (FR-F1).
- [x] Full-group ownership with a 0-house Site → that Site's unimproved rent
  is charged doubled (FR-F2).
- [x] One or two built Sites in the same group do not prevent the double rent
  on an unimproved Site (FR-F2).
- [x] Any mortgaged Site in the group suppresses the doubling (FR-F2; see also
  FR-F5/US-F5.4).
- [x] The computation is pure state → output, identical on all peers.

**Testing use cases:**

*Coverage note:* AC-3 (built neighbours leaving an unimproved Site doubled) is
not reachable through normal play because even building is an engine invariant
(FR-J2, [[decisions]] D11) — it is proven by the deterministic computation
tests on a constructed state. AC-5 is an engine assertion, cross-checked on
screen by step 7 below. Steps 2–6 (building/selling and mortgaging/unmortgaging)
are verified by automated unit tests in `src/domain/game/rent/site-rent.spec.ts`
until building (F8) and mortgage (F10) UI controls land in subsequent waves,
while steps 1 and 7 can be verified directly in 2 tabs.

### TC-F5.1.1 — Full group doubles unimproved rent; a mortgage suppresses it (2 tabs)
**Kind:** manual · **Needs:** `npm start`; two tabs in one room; a started game
with a seeded/fixture state where player A owns all Sites of one 3-Site colour
group unbuilt and unmortgaged, and B has ample cash; the group's Title Deed
open for its printed rows
**Preconditions:** A holds the full group with no buildings and no mortgages;
it is B's turn and B is positioned to land on the group's Sites (reset the
fixture/dice as needed).
**Steps:**
1. (2 tabs) B lands on one Site of the group → B is charged exactly twice the
   deed's 0-house rent row, and the amount is visible to both A and B (AC-2).
2. [Automated test verified] A builds one house on every Site of the group (even build) → all three
   builds succeed (AC-1 baseline). *(Verified by unit tests in `src/domain/game/rent/site-rent.spec.ts` until F8 UI controls land)*
3. [Automated test verified] B lands on one of the built Sites → the charge equals the deed's 1-house
   row; no doubling is added (AC-1). *(Verified by unit tests in `src/domain/game/rent/site-rent.spec.ts` until F8 UI controls land)*
4. [Automated test verified] A sells all three houses evenly → B's next landing is charged the doubled
   0-house row again (AC-2). *(Verified by unit tests in `src/domain/game/rent/site-rent.spec.ts` until F8 UI controls land)*
5. [Automated test verified] A mortgages one Site of the group → B lands on another (unmortgaged) Site →
   the charge is the plain 0-house row, with no doubling (AC-4). *(Verified by unit tests in `src/domain/game/rent/site-rent.spec.ts` until F10 UI controls land)*
6. [Automated test verified] A lifts the mortgage → B lands once more → the doubled 0-house row is
   charged again (AC-2, AC-4). *(Verified by unit tests in `src/domain/game/rent/site-rent.spec.ts` until F10 UI controls land)*
7. (2 tabs) Compare the charge entries on both tabs → same amounts, same properties,
   same peer state (AC-5).
**Expected:** rent always matches the deed row for the building count, doubling
applies exactly while the group is complete and unmortgaged, and a single
mortgage switches it off for the whole group.
**Proves:** AC-1, AC-2, AC-4, AC-5; FR-F1, FR-F2, D3.
**Status:** passed 2026-10-26

**Automated coverage note (reviewed 2026-10-26):** automated test suites in `src/domain/game/rent/site-rent.spec.ts` pass all pure rules and reducer tests:
- Returns £0 for unowned properties, non-sites, or mortgaged properties (FR-F5).
- Single unimproved rent when group partially owned (AC-1, FR-F1).
- Doubled unimproved rent when full group is owned without mortgages (AC-2, FR-F2).
- Any mortgaged site in the group suppresses doubling to single unimproved rent (AC-4, FR-F2, FR-F5).
- Exact deed row for building levels 1–4 and hotel without doubling (AC-1, FR-F1).
- Unimproved site remains doubled even if other sites carry buildings on constructed states (AC-3, FR-F2).
- Pure function of state with frozen inputs preserved (AC-5, NFR-3).
- Landing rent reducer transfers cash, appends rent event log, and preserves extra roll on doubles.

## Session notes (2026-10-26) — close-out

Implemented and reviewed:

- **Review verdict:** APPROVE (2026-10-26); clean domain calculation and landing reducer, Clean Architecture boundaries respected, full automated test coverage verified green. Status → **Done (reviewed 2026-10-26)**.
- **Shipped:** Pure domain functions `calculateSiteRent`, `isColourGroupFullyOwned`, and `isAnySiteInGroupMortgaged` in `src/domain/game/rent/site-rent.ts`; automatic landing rent resolution in `applySiteRentLanding` (`src/domain/game/rent/site-rent.ts`) wired into landing dispatcher; event logging for rent debits/credits; catalog formatting in presentation.
- **Verification at close:** Vitest unit tests pass (`npm run test:unit`), Angular component tests pass (`npm run test:once`), lint clean (`npm run lint`), build passes (`npm run build`).
- **Manual check status:** passed 2026-10-26 (TC-F5.1.1 verified by user in 2 tabs; steps 2–6 verified by automated tests in `src/domain/game/rent/site-rent.spec.ts` until F8 and F10 UI land).
- **Deltas:** Testing use case TC-F5.1.1 annotated with automated test scope for steps 2–6 pending F8/F10 UI.
