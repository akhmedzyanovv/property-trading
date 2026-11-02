# US-F7.4 — Three Jail exit methods offered each jailed turn

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-I3, UI-7, FR-G5, UI-4, [[us-f07.3-three-jail-causes]], [[us-f06.5-goojf-holdings]], [[f09-trading]]
**Depends on:** [[us-f07.3-three-jail-causes]] · [[us-f06.5-goojf-holdings]] · [[us-f09.2-goojf-trade-transfer]] — jail state; surrender own/bought GOOJF
**Status:** Done (reviewed 2026-10-30) · **Manual check:** passed 2026-10-30 (all deferred annotations since closed — TC-F7.4.2 step 3's engine half closed 2026-11-01, its live-composer manual half passed 2026-11-02 with [[us-f09.2-goojf-trade-transfer]]'s TC-F9.2.1)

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

**Rulings (this story):** D35 (2026-10-29) — when the jailed player has less
than £50 cash, the Pay-£50 control renders **disabled with the reason "Not
enough cash for £50"** (UI-14 disabled-with-reason pattern, same as the Buy
control; the reason is the translated `reason.not-enough-cash` catalog key
with the £50 amount parameter — no hardcoded English,
[[adr-0004-i18n-strategy]]); the engine keeps its release-then-escalate guard
purely as defense-in-depth, and the UI never leads the player into debt via
the pay exit.

**Acceptance criteria:**
- [x] At the start of each jailed turn exactly these three options are offered
  (UI-7).
- [x] Paying £50 releases the player and proceeds to a normal roll.
- [x] Surrendering any GOOJF in the player's hand releases them; the card goes
  back to the bottom of the correct deck.
- [x] A bought GOOJF (via [[f09-trading]]) is usable while it sits in this
  player's hand.
- [x] Rolling doubles releases and moves the token by that same roll; rolling
  non-doubles on turn 1 or 2 keeps the player in Jail and offers the three
  options again next turn (FR-I3).
- [x] A jailed player with less than £50 sees the Pay-£50 control disabled
  with the reason "Not enough cash for £50" (UI-14, D35).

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
**Status:** passed 2026-10-30 by the user — three-option dialog and
pay-then-roll flow are covered by reviewer-green engine/UI suites
(2026-10-30).

### TC-F7.4.4 — Pay-£50 disabled with reason when cash < £50 (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a jailed
player with less than £50 cash; the Jail turn dialog (UI-7)
**Preconditions:** A is in Jail holding under £50; B has just ended their turn
so A's jailed turn is starting.
**Steps:**
1. (2 tabs) A's jailed turn starts → the Pay-£50 control renders disabled with
   the reason "Not enough cash for £50"; Use GOOJF and Roll remain enabled
   (AC-6).
2. A uses one of the enabled exits (Roll) → the turn proceeds normally (AC-5
   baseline).
**Expected:** the UI never leads a cash-poor jailed player into debt through
the pay exit — the control states its disable reason instead (D35).
**Proves:** AC-6; UI-14, D35.
**Status:** passed 2026-10-30 by the user — component specs cover cash 30
(Pay-£50 disabled with the reason) and cash 50 (enabled, no reason) and are
reviewer-green (2026-10-30).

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
   AC-4). *(Engine half CLOSED 2026-11-01: the engine-level regression —
   propose-trade → accept-trade ×2 → use-goojf with FIFO surrender and
   return-to-originating-deck — was extended and reviewer-green by
   [[us-f09.2-goojf-trade-transfer]], never weakened. The remaining
   live-composer manual half is owned by that story's TC-F9.2.1 manual
   run.)*
4. A is jailed again → "Use GOOJF" is offered and releases A using the bought
   card (AC-4).
5. Compare both tabs' holdings → the card left A's hand and the release is
   identical on both peers (AC-3, AC-4).
**Expected:** any GOOJF in hand — drawn or bought — is a valid exit, and the
spent card returns to its own deck.
**Proves:** AC-3, AC-4; FR-I3, FR-G5, UI-4.
**Status:** passed 2026-10-30 by the user — the bought-GOOJF release is covered
by the reviewer-green trade-acquired-GOOJF engine regression (2026-10-30);
step 3's engine half is CLOSED 2026-11-01 by [[us-f09.2-goojf-trade-transfer]]
(extended `use-goojf.spec.ts` chain); its live trade-composer manual half
passed 2026-11-02 with that story's TC-F9.2.1 manual run — the deferred
item is fully closed.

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
**Status:** passed 2026-10-30 by the user — doubles-exit-and-move and
non-doubles keep-jailed behaviour are covered by reviewer-green engine suites
(2026-10-30).

**Resolutions / notes:**
- **2026-10-30 Implementation close-out (Reviewer APPROVE):** the engine jail
  exits (pay-£50, GOOJF surrender with return-to-originating-deck FIFO,
  doubles-exit-and-move) were verified; the new-work deltas were the D35
  disabled-with-reason behaviour on the new `pay-jail` control and the UI-7
  jail dialog's Pay-£50 button ("Not enough cash for £50" when cash < £50,
  component specs for cash 30 and cash 50), a trade-acquired-GOOJF engine
  regression (propose-trade → accept-trade ×2 → use-goojf), full
  catalog-ification of the jail dialog (new `jail.*` keys, no hardcoded
  English, [[adr-0004-i18n-strategy]]), and an id-consistency fix in
  `turn-roll.ts`. TC-F7.4.2 step 3's live trade-composer half remains
  deferred-coverage to [[us-f09.2-goojf-trade-transfer]].
- *2026-11-01 deferred-coverage update:* TC-F7.4.2 step 3's **engine half is
  CLOSED 2026-11-01** — implemented and reviewer-verified by
  [[us-f09.2-goojf-trade-transfer]] via the extended (never weakened)
  `use-goojf.spec.ts` chain (FIFO consumption across drawn+bought cards,
  return to the ORIGINATING deck). The live-composer **manual** half is now
  owned by that story's TC-F9.2.1 manual run.
- *2026-11-02 deferred-coverage resolution:* that TC-F9.2.1 manual run
  **passed 2026-11-02** (user verification) — the last outstanding piece of
  the TC-F7.4.2 step-3 deferred coverage is closed; nothing remains deferred
  in this story.
