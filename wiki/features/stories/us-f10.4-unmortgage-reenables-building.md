# US-F10.4 — Full-group un-mortgage re-enables building at full prices

**Feature:** [[f10-mortgages]] · **Traces:** FR-L5, FR-J1, FR-J5, FR-F2
**Depends on:** [[us-f10.2-lift-mortgage]] · [[us-f08.1-even-build-complete-group]] · [[us-f05.1-site-rent-doubling]] — building re-enabled; doubled rent resumes
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

**As an** owner of a previously mortgaged colour group
**I want** building to be possible again at full prices once every Site of that
group is un-mortgaged
**so that** mortgages cleanly un-block development.

**Context for the architect (rules in force):** a single mortgaged Site freezes
two things for its whole group: building (FR-J1, [[f08-building-selling]]
[[us-f08.1-even-build-complete-group]]) and the doubled unimproved rent of the
other Sites (FR-F2, [[us-f05.1-site-rent-doubling]]). Once the last Site of the
group is lifted ([[us-f10.2-lift-mortgage]]), both resume immediately at the
normal prices — no extra action, no re-registration of the group. Stock and
evenness rules are the unchanged FR-J2/FR-J5 rules from that point on.

**Acceptance criteria:**
- [x] While any Site of a colour group is mortgaged, building remains
  forbidden for that group (FR-J1) and the group's unimproved sites collect
  no doubled rent (FR-F2).
- [x] When the last Site of the group is unmortgaged, normal building rules
  ([[f08-building-selling]] [[us-f08.1-even-build-complete-group]]) and full
  prices apply again immediately.
- [x] Stock and evenness rules apply from that point as normal.

**Testing use cases:**

### TC-F10.4.1 — Lifting the group's last mortgage restores building and doubled rent (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so A
owns a complete colour group with exactly one Site mortgaged and no buildings
anywhere; B positioned to land on the group; the build & sell panel and the
lift action
**Preconditions:** it is B's turn; the group's two other Sites are unmortgaged
and unimproved; note A's cash, the house stock counter and B's cash.
**Steps:**
1. (2 tabs) A opens the build panel for the group → building is refused with a
   visible "a Site of this group is mortgaged" reason (AC-1).
2. B lands on an unmortgaged, unimproved Site of the group → only the plain
   deed rent is charged, not the doubled amount (AC-1).
3. A lifts the mortgage on the last mortgaged Site
   ([[us-f10.2-lift-mortgage]]) → A's cash falls by amount + 10% (AC-2
   baseline).
4. Without any further step, A opens the build panel → buildings can now be
   bought at full printed prices, with stock and evenness feedback as normal
   (AC-2).
5. A builds one house on each Site evenly → accepted; house stock falls by 3
   (AC-3).
6. A attempts an uneven build (a second house on one Site) → refused with the
   even-build reason, proving normal rules are back (AC-3).
7. With the group reset to unimproved (sell the houses evenly), B lands on one
   of the group's Sites again → the doubled unimproved rent is charged (AC-2).
**Expected:** one lift flips the whole group back to normal development and
rent behaviour with no extra ceremony.
**Proves:** AC-1, AC-2, AC-3; FR-L5, FR-J1, FR-F2.
**Status:** passed
