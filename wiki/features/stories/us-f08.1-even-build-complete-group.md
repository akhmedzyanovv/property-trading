# US-F8.1 — Building only on a complete, unmortgaged group, evenly

**Feature:** [[f08-building-selling]] · **Traces:** FR-J1, FR-J2, FR-L1, FR-J5, [[decisions]] D3, [[f10-mortgages]], [[glossary]] Even build
**Depends on:** [[us-f02.1-board-domain-data]] / [[us-f02.2-start-game]] · [[us-f10.1-mortgage-property]] ‡ — deed data + Bank stock; "none mortgaged" interlock (fixture-testable earlier)
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player
**I want** to be able to build only on Sites of a colour group I own entirely,
only while no Site of that group is mortgaged, and only evenly **so that**
building rules are enforced without group discussion.

**Context for the architect (rules in force):** to add house N+1 to a Site,
every Site of the group must already have N houses (FR-J2); max 4 Houses or 1
Hotel per Site. Evenness and limits are engine-enforced, not advisory
([[decisions]] D3 posture), and evenness is an invariant the engine may assert
at any rent-calculation point ([[decisions]] D11). Ownership must be complete
for the whole group and no Site of it may be mortgaged (FR-J1/FR-L1) — that
interlock is also why FR-K3 blocks transfer while buildings stand. Deed prices
and the finite Bank stock come from [[us-f02.1-board-domain-data]] /
[[us-f02.2-start-game]]; stock refusals are [[us-f08.4-finite-building-stock]]
and hotel conversion is [[us-f08.3-hotel-conversion]].

**Acceptance criteria:**
- [x] Building is offered only when the acting player owns every Site of the
  colour group and none of them is mortgaged (FR-J1; also why FR-K3 blocks
  transfer until buildings are gone).
- [x] An uneven build (skipping a lower count in the group) is refused with a
  visible reason, per FR-J2.
- [x] Attempting a 5th house on a Site is refused; a full 4-house Site builds
  to a Hotel instead (FR-J2, FR-J4).

**Testing use cases:**

### TC-F8.1.1 — Complete, unmortgaged group only, and only evenly (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that A owns two of the three Sites of one colour group and can acquire the
third; the build & sell panel; a notepad for cash and stock
**Preconditions:** A owns two Sites of a 3-Site group; the third is unowned or
held by B; no buildings anywhere in the group.
**Steps:**
1. (2 tabs) With only two of three Sites owned, open A's build panel for that
   group → building is not offered/enabled, with a visible "own the whole
   group" reason (AC-1).
2. A acquires the third Site → the group becomes eligible and the panel shows
   it highlighted (AC-1).
3. A builds one house on the first Site → the build succeeds and cash/stock
   update on both tabs (AC-1 baseline).
4. A attempts a second house on that same Site while the other two Sites still
   have 0 houses → refused with the visible even-build reason (AC-2).
5. A builds one house on each of the other two Sites → all three now have one
   house (AC-2).
6. A builds up to four houses on each Site evenly → accepted; the panel shows
   the hotel step instead of a fifth house (AC-3).
7. A attempts a 5th house on a 4-house Site → refused; the Hotel conversion
   path is offered (AC-3, [[us-f08.3-hotel-conversion]]).
8. A sells all houses evenly, then mortgages one Site of the group and
   attempts to build on another → refused with the mortgaged-group reason
   (AC-1).
**Expected:** building is gated on full ownership, an unmortgaged group and an
even count — every violation is a visible refusal, never a silent no-op.
**Proves:** AC-1, AC-2, AC-3; FR-J1, FR-J2, FR-J4, FR-L1, D3.
**Status:** passed
