# US-F3.2 — Doubles grant another roll

**Feature:** [[f03-turn-movement]] · **Traces:** FR-D2, [[decisions]] D6
**Depends on:** [[us-f03.1-roll-and-move]] — doubles extend the roll
**Status:** Ready · **Manual check:** n/a

**As a** player who rolled doubles
**I want** to roll again after the landed space is fully resolved
**so that** doubles keep my turn going, as in the physical game.

**Context for the architect:** the extra roll is granted only *after* the
landing space's resolution completes — purchase decision, cards, auction, any
blocking flow (FR-D2, FR-D5). Routine rent collection is non-blocking and does
not delay the extra roll ([[decisions]] D9); only escalated debt can hold
resolution onward ([[decisions]] D13). The same player stays active across the
extra roll, so other players cannot act on turn-restricted actions in between
(NFR-5 turn lock).

**Acceptance criteria:**
- [ ] Rolling doubles accelerates the player to another roll only *after* the
  landing space resolution completes (purchase decision, cards, etc.). Routine
  rent collection is non-blocking and does not delay the extra roll
  ([[decisions]] D9); only escalated debt can hold resolution onward.
- [ ] The extra roll keeps the same player active; other players cannot act
  in between on turn-restricted actions.

**Testing use cases:**

### TC-F3.2.1 — The extra roll waits for the landing, not for rent (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with the buy
offer ([[us-f04.1-buy-offer]]) and routine rent ([[f05-rent]]) available; roll
until a doubles total comes up (dice are supplied by the acting player, so
repeat the roll until doubles occur on a turn start)
**Preconditions:** a turn starts for the active player; both tokens placed so
that a doubles total reaches a useful space.
**Steps:**
1. (2 tabs) Active player rolls doubles → the token moves by the sum and the
   player is told they have another roll (AC-2).
2. Land on an unowned property → the buy offer opens and the extra roll is not
   yet available (AC-1).
3. Resolve the offer (buy, or decline → auction completes) → only now does the
   Roll control return — to the *same* player (AC-1, AC-2).
4. Press Roll again → the same player rolls, the other player never becomes
   active in between (AC-2).
5. On a later doubles turn, land on another player's property so routine rent
   is auto-collected → the extra roll is immediately available with no
   settlement prompt (routine rent is non-blocking, D9) (AC-1).
**Expected:** doubles extend the turn, but never jump an unresolved landing;
routine rent never eats the extra roll.
**Proves:** AC-1, AC-2; FR-D2, FR-D5, D9.
**Status:** pending
