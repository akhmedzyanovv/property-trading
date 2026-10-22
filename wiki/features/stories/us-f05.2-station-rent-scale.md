# US-F5.2 — Station rent scales by landlord's Station count

**Feature:** [[f05-rent]] · **Traces:** FR-F4, FR-B2, [[decisions]] D14, [[glossary]] Station
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f03.1-roll-and-move]] — rent schedules + landing
**Status:** Ready · **Manual check:** n/a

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
- [ ] Station rent uses the deed's rent for the landlord's current Station
  count (1–4), wherever the paying player lands.
- [ ] Scale factors correspond exactly to the four counts.
- [ ] The count used for the scale lookup includes mortgaged Stations owned by
  the landlord — total ownership count regardless of mortgage status
  (resolved, OQ5 → [[decisions]] D14); e.g. a landlord with 3 Stations, one
  mortgaged, charges the 3-Station rent from their unmortgaged Stations.
- [ ] Mortgaged Stations earn no rent themselves (FR-F5; the mortgage zeroes
  only that Station's own rent, per D14).

**Testing use cases:**

### TC-F5.2.1 — Station rent follows the landlord's total ownership, mortgage included (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that A owns two unmortgaged Stations and B is positioned to land on them;
enough cash for A to acquire a third Station and to mortgage one
**Preconditions:** A owns exactly two Stations; B has ample cash; note the
deed's four rent values.
**Steps:**
1. (2 tabs) B lands on one of A's Stations → the charge equals the 2-Station
   rent row (AC-1, AC-2).
2. A acquires a third Station → the roster/deed view shows three Stations
   owned (AC-3 baseline).
3. B lands on one of the unmortgaged Stations → the charge now equals the
   3-Station row (AC-1, AC-2).
4. A mortgages one of the three Stations (buildings do not apply to Stations,
   so the mortgage is allowed) → the deed shows face-down (AC-4 baseline).
5. B lands on the mortgaged Station → no rent is charged (AC-4).
6. B lands on one of A's unmortgaged Stations → the charge remains the
   3-Station row, proving the mortgaged Station still counts (AC-3).
7. Compare both tabs' logs → the same amounts and the same owner credit
   (baseline for peer identity).
**Expected:** one rent scale per total Station ownership, with mortgaged
Stations counting toward the landlord's scale but earning nothing themselves.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-F4, FR-F5, D14.
**Status:** pending
