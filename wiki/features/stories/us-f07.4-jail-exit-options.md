# US-F7.4 — Three Jail exit methods offered each jailed turn

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-I3, UI-7, FR-G5, UI-4, [[us-f07.3-three-jail-causes]], [[us-f06.5-goojf-holdings]], [[f09-trading]]
**Depends on:** [[us-f07.3-three-jail-causes]] · [[us-f06.5-goojf-holdings]] · [[us-f09.2-goojf-trade-transfer]] — jail state; surrender own/bought GOOJF
**Status:** Ready · **Manual check:** n/a

**As a** jailed player
**I want** at the start of each of my three jailed turns to pay £50, surrender
a GOOJF card (mine or just bought), or roll for doubles **so that** all three
release methods work end-to-end.

**Context for the architect (rules in force):** release methods are chosen at
the start of the jailed player's subsequent turn (FR-I3): (a) pay £50 to the
Bank before rolling; (b) surrender a GOOJF card — owned or bought from another
player at an agreed price via the trade flow; (c) roll — doubles release the
player and that same roll moves the token. A GOOJF used this way returns to the
bottom of the deck it came from (FR-G5). The dialog is UI-7 as presented on the
[[f13-game-screen]]; the options are exactly these three — no arbitrary fine
amount, no paying another player, no free release. The third option's failure
path is bounded by the three-turn auto-fine ([[us-f07.5-auto-fine-after-three-turns]],
FR-I4). A bought card must be usable exactly like a drawn one
([[us-f06.5-goojf-holdings]]).

**Acceptance criteria:**
- [ ] At the start of each jailed turn exactly these three options are offered
  (UI-7).
- [ ] Paying £50 releases the player and proceeds to a normal roll.
- [ ] Surrendering any GOOJF in the player's hand releases them; the card goes
  back to the bottom of the correct deck.
- [ ] A bought GOOJF (via [[f09-trading]]) is usable while it sits in this
  player's hand.
- [ ] Rolling doubles releases and moves the token by that same roll; rolling
  non-doubles on turn 1 or 2 keeps the player in Jail and offers the three
  options again next turn (FR-I3).

**Testing use cases:**

### TC-F7.4.1 — Exactly three options; paying £50 releases and rolls normally (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a jailed
player with at least £50 cash; the Jail turn dialog (UI-7)
**Preconditions:** A is in Jail (any cause); B has just ended their turn so A's
jailed turn is starting.
**Steps:**
1. (2 tabs) A's jailed turn starts → exactly three options are offered: Pay
   £50, Use GOOJF, Roll; no other exit control exists (AC-1).
2. Note A's cash; choose Pay £50 → A's cash drops by £50, credited to the
   Bank (AC-2).
3. Roll after paying → A is out of Jail and moves normally by the roll
   (AC-2).
4. Confirm the Jail status is cleared on both tabs (AC-2).
5. Check the dialog again on a later jailed turn → it still offers only the
   same three options (AC-1).
**Expected:** the Jail turn is a clean three-way choice, with the paid exit
leading straight into a normal roll.
**Proves:** AC-1, AC-2; FR-I3, UI-7.
**Status:** pending

### TC-F7.4.2 — A GOOJF releases, and a bought GOOJF is equally usable (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A and B
each holding a GOOJF (different decks); the trade composer
([[us-f09.2-goojf-trade-transfer]]) for the bought-card half; a way to jail A
**Preconditions:** A holds one drawn GOOJF (source deck noted); B holds a
second GOOJF drawn from the other deck; A is jailed.
**Steps:**
1. (2 tabs) On A's jailed turn choose Use GOOJF → A is released without paying
   (AC-3).
2. Inspect the source deck → the used card is at the bottom and normal draw
   order continues after it (AC-3).
3. A buys B's GOOJF through the trade composer at an agreed price (F9.2,
   AC-4).
4. A is jailed again → "Use GOOJF" is offered and releases A using the bought
   card (AC-4).
5. Compare both tabs' holdings → the card left A's hand and the release is
   identical on both peers (AC-3, AC-4).
**Expected:** any GOOJF in hand — drawn or bought — is a valid exit, and the
spent card returns to its own deck.
**Proves:** AC-3, AC-4; FR-I3, FR-G5, UI-4.
**Status:** pending

### TC-F7.4.3 — Roll for doubles: success releases and moves; failure keeps you jailed (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a jailed
player; dice controlled by the acting player so doubles/non-doubles can be
chosen
**Preconditions:** A is jailed; note A's cash; first jailed turn about to
start.
**Steps:**
1. (2 tabs) On jailed turn 1 choose Roll and roll non-doubles → A stays in
   Jail, no money is charged, and the turn passes (AC-5).
2. On jailed turn 2 roll non-doubles again → A remains in Jail and the three
   options are offered again (AC-5).
3. On jailed turn 3 roll doubles → A is released and the token moves by that
   same roll's total (AC-5).
4. Check A's cash → no £50 was charged for the successful doubles exit
   (AC-5).
5. Confirm on both tabs that A is out of Jail and the move matches the dice
   (AC-5).
**Expected:** doubles are a real exit that also moves the token, while failed
attempts simply keep the player jailed with the choice repeated next turn.
**Proves:** AC-5; FR-I3, UI-7.
**Status:** pending
