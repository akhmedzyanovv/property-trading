# US-F5.4 — Mortgaged property earns no rent

**Feature:** [[f05-rent]] · **Traces:** FR-F5, FR-L3, [[f10-mortgages]], [[glossary]] Mortgage
**Depends on:** [[us-f10.1-mortgage-property]] — zero rent only exists for a mortgaged deed
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** payer landing on a mortgaged property
**I want** to owe nothing to its owner **so that** mortgages visibly neutralise
a property.

**Context for the architect (rules in force):** a mortgaged property charges
no rent at all (FR-F5, FR-L3). The zeroing is per property: a mortgaged Site
suppresses the group-level doubled-rent effect (FR-F2, [[us-f05.1-site-rent-doubling]])
but does not remove the deed-schedule rent of its unmortgaged group neighbours.
Building is forbidden while any Site of a group is mortgaged (FR-J1), so an
improved Site and a mortgaged Site cannot coexist in one group. The mortgage
state itself and its lift flow belong to [[f10-mortgages]]; this story reads it
only. The payer must see the reason on screen ([[f13-game-screen]] notifications,
UI-6/UI-13), not just silently pay zero.

**Acceptance criteria:**
- [x] No rent is charged or collected for a mortgaged property, whatever its
  type or group (FR-F5, FR-L3).
- [x] A mortgaged Site does not block the improved/deed-schedule rent of its
  unborrowed neighbours — it only suppresses group-related effects (F5
  US-F5.1 doubling; group buildings are dealt with in [[f10-mortgages]]).
- [x] The payer's view clearly shows "mortgaged — no rent due".

**Testing use cases:**

### TC-F5.4.1 — Mortgaged properties charge nothing and say why (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that A owns a full colour group (one Site mortgaged, buildings none), plus a
mortgaged Station and a mortgaged Utility; B positioned to land on each
**Preconditions:** A's group is complete with one Site mortgaged; B has ample
cash; note B's cash before each landing.
**Steps:**
1. (2 tabs) B lands on the mortgaged Site → no money moves in either
   direction, and both A and B see "mortgaged — no rent due" (AC-1, AC-3).
2. B lands on an unmortgaged Site of the same group → B pays that Site's plain
   unimproved deed rent (not doubled, not zero), proving the mortgaged
   neighbour does not block it (AC-2).
3. B lands on the mortgaged Station → no rent; the same "mortgaged — no rent
   due" message appears (AC-1, AC-3).
4. B lands on the mortgaged Utility → no rent and the same message (AC-1,
   AC-3).
5. A lifts the Site's mortgage ([[us-f10.2-lift-mortgage]]) → B lands on it
   again → normal deed rent is charged (AC-1 baseline).
6. Compare both tabs' logs → the same zero-charge entries and the same message
   text (baseline for peer identity).
**Expected:** a mortgaged property is visibly inert — no rent to its owner, an
explicit reason for the payer, and no collateral damage to its group's other
deed-schedule rents.
**Proves:** AC-1, AC-2, AC-3; FR-F5, FR-L3.
**Status:** passed 2026-10-27
