# US-F3.3 — Third consecutive doubles cancels the move and jails the player

**Feature:** [[f03-turn-movement]] · **Traces:** FR-D3, FR-I2, [[decisions]] D3, D6, [[f07-taxes-free-parking-jail]]
**Depends on:** [[us-f03.2-doubles-extra-roll]] — doubles counter
**Status:** Done (reviewed 2026-10-24) · **Manual check:** passed 2026-10-24
— the user ran TC-F3.3.1 (third consecutive doubles → no movement, straight
to Jail, turn over, no salary) and reported no defect. The deferral notes
below stand on the record: step 6's live half formally awaits
[[us-f07.4-jail-exit-options]] and the two-tab live halves carry the D24
limitation ([[us-f12.1-state-hash-self-heal]]) — those halves are pinned by
reviewer-verified automated tests (green 2026-10-24).

**As a** player who has just rolled a third consecutive doubles
**I want** the third roll's movement cancelled and to be sent straight to Jail,
turn ending immediately **so that** the clarified behaviour is unambiguous.

**Context for the architect (rules in force):** *user clarification
2026-10-19* — the movement that the third double would produce **never
happens**. No GO salary is collected for the jailing move (FR-I2). The
jailing move is one of the three jail causes owned by
[[f07-taxes-free-parking-jail]] (FR-I2, D3); presentation-wise it plays one
direct slide to the Jail corner ([[decisions]] D18). The doubles counter is
per turn sequence, so it resets for subsequent turns of every player.

**Acceptance criteria:**
- [ ] On the third consecutive doubles the token does not move from its
  current space.
- [ ] The player is placed in Jail; their turn ends immediately.
- [ ] No GO salary is paid for the jailing.
- [ ] The doubles counter resets for all players' subsequent turns.

**Testing use cases:**

### TC-F3.3.1 — Third doubles: no movement, straight to Jail, turn over (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game (dice are
supplied by the acting player, so roll repeatedly until three doubles fall in
one turn — may take several attempts)
**Preconditions:** the active player's turn has started; note the current
space and cash balance.
**Steps:**
1. (2 tabs) Active player rolls doubles → the token moves and another roll is
   granted (AC-4 baseline).
2. Roll doubles a second time in the same turn → the token moves again and a
   third roll is granted.
3. Roll doubles a third time → the token does **not** move from its current
   space (the jailing slide may render as a space-to-itself path, e.g. when
   the third double lands while "just visiting" the Jail corner) and the
   player is placed in Jail with the turn ending immediately (AC-1, AC-2).
   The log shows the standard roll line ("rolled a + b = total.") first, then
   exactly one uniform "… is sent to Jail." entry (D28 v1).
4. Check the jailed player's cash → unchanged; no £200 GO salary was paid for
   the jailing (AC-3).
5. Watch the other player's controls → the other player becomes active and can
   roll (AC-4).
6. When the jailed player's next turn begins → the doubles count starts fresh
   (three more doubles are needed for another jailing) (AC-4).
   *(Live half formally deferred: a jailed player has no next turn until
   [[us-f07.4-jail-exit-options]] lets jailed players act — see the deferred
   coverage note below.)*
**Expected:** the third double's movement is cancelled outright, the player is
jailed without salary, and the counter resets so the rule cannot leak across
turns.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-D3, FR-I2, D3, D6, D18.
**Status:** pending

*Deferred coverage note (2026-10-23, user-confirmed):* step 6's live half —
a jailed player's turn actually beginning — is unreachable until
[[us-f07.4-jail-exit-options]] (F7.4) lets jailed players act; today the
sequencer refuses a jailed player's roll. Per the TC-F3.2.1/D24-style
precedent the live half is recorded as **formally deferred**, not blocking:
the doubles-counter reset mechanism (AC-4) is pinned by the automated
rotation-reset test at implementation time, so no coverage gap remains.

**Resolutions / notes:**
- *Log wording — [[decisions]] D28 (user-confirmed 2026-10-23):* v1 emits
  one **uniform** jail-family log entry, "{name} is sent to Jail.", for all
  three jail causes (the "jail" family is already enumerated in the LogKind
  surface, [[us-f13.4-notifications-messages]]), and keeps the **standard**
  roll entry "{name} rolled a + b = total." before it on the jailing roll —
  the roll happened even though its movement never did; the seizure shows as
  no move followed by the jail entry. **V2 plans (recorded, no v1
  action):** cause-specific jail text ("rolled three consecutive doubles —
  sent to Jail." style) and an explicit seizure wording on the roll entry,
  both landing as typed [[f15-localization]]/[[us-f15.1-i18n-prep-typed-catalogs]]
  catalog variants. No automated test pins depend on the v1 wording. See
  [[decisions]] D28.
- *Implementation delta (reviewed 2026-10-24):* `applyDirectJail` accepts any
  origin, so a third double landing while "just visiting" the Jail corner
  jails via a space-to-itself slide path (`[10, 10]`) — the same no-move/
  no-salary result as every other origin; the log wording above is pinned as
  shipped (standard roll line, one uniform jail entry, no cash event).
  Reviewer verdict APPROVE 2026-10-24: engine 342, shell 495, lint (incl.
  Clean-Architecture boundary check), build — all green.
