# F7 — Taxes, Free Parking & Jail

Tax spaces, the no-effect Free Parking, the three Jail causes, the three Jail
exits, the auto-fine after three failed roll turns, and Just Visiting.

Traces: [[business-requirements]] FR-H1, FR-I1–I6, UI-7 · [[decisions]] D3 ·
[[f03-turn-movement]] US-F3.3 (third-doubles jailing), [[f06-cards]] (Go To
Jail card, GOOJF), [[f09-trading]] (buying GOOJF).

Related: [[glossary]] (Free Parking, Jail / Just Visiting, GOOJF).

## US-F7.1 — Income Tax and Luxury Tax spaces
Trace: FR-H1, [[decisions]] D13
Depends on: US-F3.1 ([[f03-turn-movement]]) · US-F11.1 ([[f11-debt-bankruptcy-win]]) — landing; insufficient-cash escalation to settlement
Status: Ready

**As a** player landing on a tax space
**I want** the fixed stated amount moved from me to the Bank **so that** taxes
settle without debate.

**Acceptance criteria:**
- [ ] Landing on Income Tax transfers its fixed amount to the Bank.
- [ ] Landing on Luxury Tax transfers its fixed amount to the Bank.
- [ ] If cash is insufficient the debt escalates to the
  [[f11-debt-bankruptcy-win]] insolvency/settlement machinery, not to a
  house-rule discount (D3); while that escalated settlement/bankruptcy is in
  progress the next roll is blocked ([[decisions]] D13).

## US-F7.2 — Free Parking is a no-effect space, no jackpot
Trace: FR-I1, [[decisions]] D3
Depends on: US-F3.1 ([[f03-turn-movement]]) — landing
Status: Ready

**As a** player landing on Free Parking
**I want** nothing to happen there while all normal transactions remain
available **so that** strict classic play is preserved (D3: no jackpot, no
variant toggles).

**Acceptance criteria:**
- [ ] Landing on Free Parking triggers no automatic cash movement, in either
  direction.
- [ ] Buying/selling/building, rent collection and trading remain fully
  available while a token is there (FR-I1).
- [ ] No jackpot or house-rule toggle exists anywhere in the UI (D3).

## US-F7.3 — Exactly three jailing causes
Trace: FR-I2, FR-D3, FR-G4, [[f03-turn-movement]] US-F3.3, [[f06-cards]] US-F6.4
Depends on: US-F3.3 ([[f03-turn-movement]]) · US-F6.4 ([[f06-cards]]) — third-doubles cause + Go-To-Jail card cause
Status: Ready

**As a** player
**I want** to be jailed only by the three defined causes **so that** jailing is
never an arbitrator's judgement call.

**Acceptance criteria:**
- [ ] The player is sent to Jail when: landing on the Go To Jail corner;
  drawing a Go To Jail card; rolling the third consecutive doubles.
- [ ] In each cause the current turn ends immediately and no GO salary is paid
  for the jailing move (FR-I2).
- [ ] No other event jails a player.

## US-F7.4 — Three Jail exit methods offered each jailed turn
Trace: FR-I3, UI-7, FR-G5, UI-4
Depends on: US-F7.3 ([[f07-taxes-free-parking-jail]]) · US-F6.5 ([[f06-cards]]) · US-F9.2 ([[f09-trading]]) — jail state; surrender own/bought GOOJF
Status: Ready

**As a** jailed player
**I want** at the start of each of my three jailed turns to pay £50, surrender
a GOOJF card (mine or just bought), or roll for doubles **so that** all three
release methods work end-to-end.

**Rules in force:** release methods are chosen at the start of the jailed
player's subsequent turn (FR-I3): (a) pay £50 to the Bank before rolling;
(b) surrender a GOOJF card — owned or bought from another player at an agreed
price via the trade flow; (c) roll — doubles release the player and that same
roll moves the token. A GOOJF used this way returns to the bottom of the deck
it came from (FR-G5).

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

## US-F7.5 — Three failed roll turns fine automatically and move
Trace: FR-I4, UI-7
Depends on: US-F7.4 ([[f07-taxes-free-parking-jail]]) · US-F11.1 ([[f11-debt-bankruptcy-win]]) — auto-fine; unpaid fine → settlement
Status: Ready

**As a** jailed player who fails to double-roll on three consecutive jailed
turns **I want** the £50 fine to be charged automatically and the last roll to
move my token **so that** no manual referee step is needed.

**Acceptance criteria:**
- [ ] After three consecutively failed double rolls while in Jail, £50 is
  moved to the Bank automatically (no user confirmation needed).
- [ ] The token is then moved by that third (non-doubles) roll, and landing
  resolves normally.
- [ ] If the fine cannot be paid, the debt flows into the
  [[f11-debt-bankruptcy-win]] settlement/insolvency machinery (FR-H1-pattern;
  FR-M1).

## US-F7.6 — Jail privileges and Just Visiting
Trace: FR-I5, FR-I6, FR-F5
Depends on: US-F7.3 ([[f07-taxes-free-parking-jail]]) — jail/visiting state
Status: Ready

**As a** jailed (or merely visiting) player
**I want** the standard rules: full transaction rights from Jail, none of them
penalised, and no penalty when merely passing the corner **so that** being
"imprisoned" matches the physical game.

**Acceptance criteria:**
- [ ] While in Jail the player can still collect rent, build, sell and trade
  as usual — including during others' turns (FR-I5 with UI-2/NFR-5
  whitelisting).
- [ ] Rent collection while jailed is capped by FR-F5: no rent from mortgaged
  property (FR-I5 note).
- [ ] Landing on the Jail corner while not imprisoned marks the token Just
  Visiting: no penalty, no rent (FR-I6).
