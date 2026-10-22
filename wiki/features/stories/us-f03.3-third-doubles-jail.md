# US-F3.3 — Third consecutive doubles cancels the move and jails the player

**Feature:** [[f03-turn-movement]] · **Traces:** FR-D3, FR-I2, [[decisions]] D3, D6, [[f07-taxes-free-parking-jail]]
**Depends on:** [[us-f03.2-doubles-extra-roll]] — doubles counter
**Status:** Ready · **Manual check:** n/a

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
   space and the player is placed in Jail with the turn ending immediately
   (AC-1, AC-2).
4. Check the jailed player's cash → unchanged; no £200 GO salary was paid for
   the jailing (AC-3).
5. Watch the other player's controls → the other player becomes active and can
   roll (AC-4).
6. When the jailed player's next turn begins → the doubles count starts fresh
   (three more doubles are needed for another jailing) (AC-4).
**Expected:** the third double's movement is cancelled outright, the player is
jailed without salary, and the counter resets so the rule cannot leak across
turns.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-D3, FR-I2, D3, D6, D18.
**Status:** pending
