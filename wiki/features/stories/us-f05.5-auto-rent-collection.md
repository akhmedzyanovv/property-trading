# US-F5.5 — Automatic non-blocking rent collection with notification

**Feature:** [[f05-rent]] · **Traces:** FR-F6, UI-6, FR-D5, [[decisions]] D9, D13, [[f11-debt-bankruptcy-win]], [[f13-game-screen]]
**Depends on:** [[us-f05.1-site-rent-doubling]] · [[us-f05.2-station-rent-scale]] · [[us-f05.3-utility-rent-last-move-roll]] · [[us-f11.1-structured-debt-settlement]] — insufficient-cash handover to the settlement dialog
**Status:** Done (reviewed 2026-10-28) · **Manual check:** passed 2026-10-28

**As an** owner of landed-upon property
**I want** the engine to compute and charge the rent automatically and notify
both the owner and the payer **so that** collection is engine-enforced, never
a player-side deal, and never slows the game down.

**Context for the architect (rules in force, per user decision 2026-10-19,
[[decisions]] D9 resolving OQ2):** the engine automatically computes the exact
rent at landing, auto-charges the payer and notifies owner and payer (amount
and payer shown). Collection is engine-enforced (FR-F6, D3 posture;
[[decisions]] D3) and must not degrade into a free-form chat promise (FR-N3).
It is **non-blocking**: resolution does not hold the next roll — the original
blocking wording of FR-F6/FR-D5 was amended 2026-10-19. **Debt-escalation rule
(resolved, OQ6 → [[decisions]] D13, user answer 2026-10-19):** if the payer
cannot pay in full, the [[f11-debt-bankruptcy-win]] settlement dialog (UI-5)
takes over rather than this flow; that escalation — settlement, insolvency or
bankruptcy — **blocks the next roll** at the sequencer until the debt is
resolved. Routine collection alone never produces that gate (D9), so D9 and
D13 are complementary, not contradictory. The notification surface is the
[[f13-game-screen]] log plus toast (UI-13); the turn barrier itself is
[[us-f03.5-turn-end-barrier]].

**Acceptance criteria:**
- [x] At landing on owned, unmortgaged property the engine computes the exact
  rent, auto-charges the payer, and notifies owner and payer in one prompt
  (amount and payer shown).
- [x] Routine collection does **not** reject or delay the next roll command at
  the sequencer (D9; FR-D5 as amended).
- [x] No manual "claim rent" gate exists in the routine path (the player-side
  claim/waive interaction is dropped per D9).
- [x] The next roll is rejected at the sequencer ONLY when an escalation to
  settlement/bankruptcy is in progress (D13); routine auto-collection can
  never produce that gate (D9, FR-F6/FR-D5 as amended).
- [x] If the payer's cash is insufficient, the collection hands over to the
  structured settlement dialog ([[us-f11.1-structured-debt-settlement]], UI-5)
  for that debt; the handover itself is one logged, reproducible command, and
  from that moment the escalated-debt turn gate (D13) applies.

**Testing use cases:**

### TC-F5.5.1 — Rent is charged automatically with one owner+payer notification (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A owns an
unmortgaged Site, Station and Utility; B has enough cash; B positioned to land
on each
**Preconditions:** note A's and B's cash; it is B's turn.
**Steps:**
1. (2 tabs) B rolls and lands on A's property → one notification on both tabs
   names B as payer and shows the exact rent; B's cash drops by that amount and
   A's rises by the same amount (AC-1).
2. Scan A's controls for a claim/waive action → none exists anywhere
   (AC-3).
3. Watch the turn state immediately after the charge → the landing resolves
   and the next player's Roll is enabled with no extra confirmation (AC-2).
4. Repeat the landing on the same property → each landing auto-charges again
   with no prompt (AC-1, AC-2).
5. Compare the log entries on both tabs → one rent entry per landing, same
   amount and payer (baseline for AC-4's non-blocking proof).
**Expected:** rent collection is invisible to the turn flow — auto-charged,
identically notified to both sides, with no manual claim step and no delay.
**Proves:** AC-1, AC-2, AC-3; FR-F6, UI-6, D9.
**Status:** passed 2026-10-28

### TC-F5.5.2 — Insufficient cash hands over to settlement and blocks the roll (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that B's cash is below the rent of A's property; the settlement dialog
([[us-f11.1-structured-debt-settlement]]) and any-time cash raising
([[f08-building-selling]] / [[f10-mortgages]]) available
**Preconditions:** A owns an unmortgaged property B is about to land on; B's
cash is less than the rent due.
**Steps:**
1. (2 tabs) B lands on A's property → no partial auto-charge occurs; the
   structured settlement dialog opens for that specific debt (AC-5).
2. Watch the next player's Roll → it is disabled/marked blocking because the
   escalated debt is pending (AC-4).
3. Attempt to roll anyway → the command is refused by the turn lock with no
   error storm (AC-4).
4. Resolve the debt in the dialog (cash + building-free property, or the
   insolvency flow) → the debt clears and the next Roll becomes enabled
   (AC-4, AC-5).
5. Check the log → the handover is one logged command, and reloading either
   tab reproduces the same settlement outcome (AC-5).
**Expected:** the routine path never blocks, but a debt that cannot be
auto-paid escalates once, visibly, and holds the turn until resolved.
**Proves:** AC-4, AC-5; FR-F6, FR-D5, UI-5, D9, D13.
**Status:** passed 2026-10-28

**Resolutions / notes:**
- *OQ2 resolved 2026-10-19* (user answer): auto-collect, notify both sides,
  non-blocking — recorded as [[decisions]] D9; FR-F6/FR-D5 amended.
- *OQ6 resolved 2026-10-19* (user answer: "yes — block"): escalated
  settlement/bankruptcy blocks the next roll — recorded as [[decisions]] D13.
  Routine collection stays non-blocking (D9).
