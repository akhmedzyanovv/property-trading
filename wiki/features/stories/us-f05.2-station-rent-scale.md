# US-F5.2 — Station rent scales by landlord's Station count

**Feature:** [[f05-rent]] · **Traces:** FR-F4, FR-B2, [[decisions]] D14, [[glossary]] Station
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f03.1-roll-and-move]] — rent schedules + landing
**Status:** Done (reviewed 2026-10-26) · **Manual check:** passed 2026-10-26

**As a** landlord of Stations
**I want** Station rent to scale with the total number of Stations I own
**so that** accruing Stations increases my income in one step.

**Context for the architect (rules in force):** the charge is read from the
Title Deed's Station schedule for the landlord's total Station count (1–4),
wherever the paying player lands (FR-F4). The ownership count is **total
ownership**: mortgaged Stations still count toward the scale of the landlord's
unmortgaged Stations, and the mortgage only zeroes that Station's own rent
(FR-F5) — resolved OQ5 → [[decisions]] D14. The paying player's own position on
the board is irrelevant to the scale; the count is the landlord's.

**Acceptance criteria:**
- [x] Station rent uses the deed's rent for the landlord's current Station
  count (1–4), wherever the paying player lands.
- [x] Scale factors correspond exactly to the four counts.
- [x] The count used for the scale lookup includes mortgaged Stations owned by
  the landlord — total ownership count regardless of mortgage status
  (resolved, OQ5 → [[decisions]] D14); e.g. a landlord with 3 Stations, one
  mortgaged, charges the 3-Station rent from their unmortgaged Stations.
- [x] Mortgaged Stations earn no rent themselves (FR-F5; the mortgage zeroes
  only that Station's own rent, per D14).

**Testing use cases:**

*Coverage note:* Steps 1–3 and step 7 are runnable directly in 2 tabs (since
buying and landing exist via F4/F3), while steps 4–6 (mortgaging and landing on
mortgaged stations) are verified by automated unit tests in
`src/domain/game/rent/station-rent.spec.ts` until F10 mortgage UI controls land.

### TC-F5.2.1 — Station rent follows the landlord's total ownership, mortgage included (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that A owns two unmortgaged Stations and B is positioned to land on them;
enough cash for A to acquire a third Station and to mortgage one
**Preconditions:** A owns exactly two Stations; B has ample cash; note the
deed's four rent values.
**Steps:**
1. (2 tabs) B lands on one of A's Stations → the charge equals the 2-Station
   rent row (£50) (AC-1, AC-2).
2. (2 tabs) A acquires a third Station → the roster/deed view shows three Stations
   owned (AC-3 baseline).
3. (2 tabs) B lands on one of the unmortgaged Stations → the charge now equals the
   3-Station row (£100) (AC-1, AC-2).
4. [Automated test verified] A mortgages one of the three Stations (buildings do not apply to Stations,
   so the mortgage is allowed) → the deed shows face-down (AC-4 baseline). *(Verified by unit tests in `src/domain/game/rent/station-rent.spec.ts` until F10 mortgage UI controls land)*
5. [Automated test verified] B lands on the mortgaged Station → no rent is charged (AC-4). *(Verified by unit tests in `src/domain/game/rent/station-rent.spec.ts` until F10 mortgage UI controls land)*
6. [Automated test verified] B lands on one of A's unmortgaged Stations → the charge remains the
   3-Station row (£100), proving the mortgaged Station still counts (AC-3). *(Verified by unit tests in `src/domain/game/rent/station-rent.spec.ts` until F10 mortgage UI controls land)*
7. (2 tabs) Compare both tabs' logs → the same amounts and the same owner credit
   (baseline for peer identity).
**Expected:** one rent scale per total Station ownership, with mortgaged
Stations counting toward the landlord's scale but earning nothing themselves.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-F4, FR-F5, D14.
**Status:** passed 2026-10-26

**Automated coverage note (reviewed 2026-10-26):** automated test suites in `src/domain/game/rent/station-rent.spec.ts` pass all pure rules and reducer tests:
- Identifies the canonical 4 station spaces ([5, 15, 25, 35]) from static board data (FR-B1).
- Counts owned stations correctly for a player, including mortgaged stations per D14 (AC-3).
- Returns £0 for unowned properties, non-stations, or mortgaged stations (AC-4, FR-F5).
- Scales rent exactly according to the number of stations owned: 1 station (£25), 2 stations (£50), 3 stations (£100), 4 stations (£200) (AC-1, AC-2, FR-F4).
- Includes mortgaged stations in the landlord count for unmortgaged stations while mortgaged station earns £0 (AC-3, AC-4, D14, FR-F5).
- Pure function of state with frozen inputs preserved (NFR-3).
- Landing rent reducer transfers cash, appends structured `rent` event log, and preserves extra roll on doubles.
- Throws descriptive solvency error when player cannot afford rent (pre-F5.5 / D13).

## Session notes (2026-10-26) — close-out

Implemented and reviewed:

- **Review verdict:** APPROVE (2026-10-26); clean domain calculation and landing reducer, Clean Architecture boundaries respected, full automated test coverage verified green. Status → **Done (reviewed 2026-10-26)**.
- **Shipped:** Pure domain functions `STATION_SPACES`, `countOwnedStations`, and `calculateStationRent` in `src/domain/game/rent/station-rent.ts`; automatic landing rent resolution in `applyStationRentLanding` (`src/domain/game/rent/station-rent.ts`) wired into landing dispatcher (`src/domain/game/turn/turn-roll.ts`); event logging for rent debits/credits; catalog formatting in presentation.
- **Verification at close:** Vitest unit tests pass (`npm run test:unit`), Angular component tests pass (`npm run test:once`), lint clean (`npm run lint`), build passes (`npm run build`).
- **Manual check status:** passed 2026-10-26 (TC-F5.2.1 verified by user in 2 tabs; steps 4–6 verified by automated tests in `src/domain/game/rent/station-rent.spec.ts` until F10 mortgage UI lands).
- **Deltas:** Testing use case TC-F5.2.1 refreshed: annotated with automated test scope for steps 4–6 pending F10 mortgage UI controls.
