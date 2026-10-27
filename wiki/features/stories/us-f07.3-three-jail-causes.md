# US-F7.3 — Exactly three jailing causes

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-I2, FR-D3, FR-G4, [[us-f03.3-third-doubles-jail]], [[us-f06.4-go-to-jail-card]], [[decisions]] D18
**Depends on:** [[us-f03.3-third-doubles-jail]] · [[us-f06.4-go-to-jail-card]] — third-doubles cause + Go-To-Jail card cause
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player
**I want** to be jailed only by the three defined causes **so that** jailing is
never an arbitrator's judgement call.

**Context for the architect (rules in force):** FR-I2 closes the cause list at
exactly three: landing on the Go To Jail corner, drawing a Go To Jail card, and
rolling the third consecutive doubles. The other two causes are implemented by
their origin stories — [[us-f03.3-third-doubles-jail]] and
[[us-f06.4-go-to-jail-card]] — and this story owns the closure: no other event
may jail a player. In every cause the turn ends immediately and no GO salary is
paid for the jailing move (FR-I2); the jailing move plays one direct slide to
the Jail corner, never a path walk (D18, [[us-f13.2-board-token-animation]]). Landing
on the Jail corner while free is Just Visiting, not a jailing
([[us-f07.6-jail-privileges-visiting]], FR-I6).

**Acceptance criteria:**
- [x] The player is sent to Jail when: landing on the Go To Jail corner;
  drawing a Go To Jail card; rolling the third consecutive doubles.
- [x] In each cause the current turn ends immediately and no GO salary is paid
  for the jailing move (FR-I2).
- [x] No other event jails a player.

**Testing use cases:**

### TC-F7.3.1 — All three causes jail identically; nothing else does (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck containing a Go To Jail card; dice controlled by the acting player so
doubles can be rolled repeatedly; a notepad for cash
**Preconditions:** A and B alternate turns; note cash and board positions.
**Steps:**
1. (2 tabs) A lands on the Go To Jail corner → A goes straight to Jail, no
   salary is paid, and the turn ends immediately (AC-1, AC-2).
2. Later B draws a Go To Jail card → B goes to Jail, no salary, turn ends
   immediately (AC-1, AC-2).
3. Later A rolls a third consecutive doubles in one turn → the movement is
   cancelled, A goes to Jail, no salary, turn ends immediately (AC-1, AC-2).
4. A later lands on the Jail corner while not imprisoned → A is shown as Just
   Visiting, is **not** jailed, and suffers no penalty (AC-3).
5. A lands on other spaces (Free Parking, a tax space, GO) → none of them
   jails A (AC-3).
6. Compare both tabs' jail status and cash → identical after every cause
   (baseline).
**Expected:** the cause list is exactly three, each with an immediate turn end
and no salary, and no other board event can imprison a player.
**Proves:** AC-1, AC-2, AC-3; FR-I2, FR-D3, FR-G4, D18.
**Status:** passed 2026-10-27

**Resolutions / notes:**
- **2026-10-27 Implementation close-out (Reviewer APPROVE):** Implemented cause closure across all three triggers: landing on Go To Jail corner (`resolveSpaceLanding`), drawing Go To Jail card (`US-F6.4`), and rolling 3 consecutive doubles (`US-F3.3`). In all causes, `applyDirectJail` directly slides token to Jail (index 10), sets `inJail = true`, awards £0 GO salary, and immediately terminates the turn with no further actions. Normal landing on index 10 remains Just Visiting (`inJail = false`). Automated tests verify closure against unexpected jailing causes.
