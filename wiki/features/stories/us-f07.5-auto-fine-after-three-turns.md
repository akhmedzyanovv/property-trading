# US-F7.5 — Three failed roll turns fine automatically and move

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-I4, UI-7, [[decisions]] D13, [[f11-debt-bankruptcy-win]]
**Depends on:** [[us-f07.4-jail-exit-options]] · [[us-f11.1-structured-debt-settlement]] — auto-fine; unpaid fine → settlement
**Status:** Ready · **Manual check:** n/a

**As a** jailed player who fails to double-roll on three consecutive jailed
turns **I want** the £50 fine to be charged automatically and the last roll to
move my token **so that** no manual referee step is needed.

**Context for the architect (rules in force):** the £50 fine is automatic after
the third consecutive failed double roll while in Jail — no confirmation prompt
(FR-I4, UI-7). The third, non-doubles roll is *not* discarded: the token moves
by it and the landed space resolves normally. If the fine cannot be paid, the
debt follows the same escalation as any other payment —
[[f11-debt-bankruptcy-win]] settlement/insolvency (FR-H1 pattern, FR-M1) — and
that escalated resolution holds the next roll ([[decisions]] D13,
[[us-f03.5-turn-end-barrier]]). "Consecutive" means three failed jailed turns
in a row; the counter resets when the player leaves Jail.

**Acceptance criteria:**
- [ ] After three consecutively failed double rolls while in Jail, £50 is
  moved to the Bank automatically (no user confirmation needed).
- [ ] The token is then moved by that third (non-doubles) roll, and landing
  resolves normally.
- [ ] If the fine cannot be paid, the debt flows into the
  [[f11-debt-bankruptcy-win]] settlement/insolvency machinery (FR-H1-pattern;
  FR-M1).

**Testing use cases:**

### TC-F7.5.1 — Three failed jail rolls auto-charge £50 and move the token (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a jailed
player with at least £50 cash; dice controlled by the acting player
**Preconditions:** A is in Jail with sufficient cash; note A's cash; jailed
turn 1 about to start.
**Steps:**
1. (2 tabs) On jailed turn 1 choose Roll and roll non-doubles → A stays in
   Jail, no charge (AC-1 baseline).
2. On jailed turn 2 roll non-doubles → A stays in Jail, no charge.
3. On jailed turn 3 roll non-doubles → £50 is deducted automatically with no
   confirmation dialog and credited to the Bank (AC-1).
4. Watch the token → it moves by that third roll's total and the landed space
   resolves normally (rent/purchase/etc.) (AC-2).
5. Check A's status → out of Jail; compare both tabs' cash and board position
   → identical (AC-1, AC-2).
**Expected:** the third failure ends the Jail stay in one automatic step —
fine charged, token moved by the roll that was rolled.
**Proves:** AC-1, AC-2; FR-I4, UI-7.
**Status:** pending

### TC-F7.5.2 — An unpayable fine escalates instead of going negative (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that the jailed player has less than £50 cash and no fast way to raise it; the
settlement/insolvency flow ([[us-f11.1-structured-debt-settlement]])
**Preconditions:** A is in Jail with under £50; A is on the third consecutive
failed double roll.
**Steps:**
1. (2 tabs) A fails the third double roll → the £50 fine cannot be auto-paid,
   so the debt flows into the structured settlement/insolvency machinery
   instead of a negative balance (AC-3).
2. Confirm the fine amount is fixed at £50 — no larger penalty is applied
   (AC-1, AC-3).
3. Watch B's Roll → it is blocked while the escalated debt is unresolved
   (AC-3, [[decisions]] D13).
4. Resolve the debt (raise cash or complete the insolvency path) → the token's
   move and the fine are settled consistently on both tabs (AC-2, AC-3).
**Expected:** the automatic fine degrades gracefully into the standard debt
machinery, never into an impossible balance.
**Proves:** AC-1, AC-3; FR-I4, FR-M1, D13.
**Status:** pending
