# US-F7.1 — Income Tax and Luxury Tax spaces

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-H1, [[decisions]] D13, [[f11-debt-bankruptcy-win]], [[glossary]] Bank
**Depends on:** [[us-f03.1-roll-and-move]] · [[us-f11.1-structured-debt-settlement]] — landing; insufficient-cash escalation to settlement
**Status:** Done (reviewed 2026-10-30) · **Manual check:** passed 2026-10-30

**As a** player landing on a tax space
**I want** the fixed stated amount moved from me to the Bank **so that** taxes
settle without debate.

**Context for the architect (rules in force):** both tax spaces carry a fixed
amount in the static board data ([[us-f02.1-board-domain-data]]) and charge it
to the Bank with no choice, no percentage alternative and no house-rule
discount (FR-H1, [[decisions]] D3). If the payer cannot cover the amount, the
debt is escalated into the [[f11-debt-bankruptcy-win]] settlement/insolvency
machinery; while that escalated resolution is in progress the next roll is
blocked ([[decisions]] D13, [[us-f03.5-turn-end-barrier]]). Both peers see the
tax landing logged as "{name} paid {amount} tax to the Bank." — the wording
was made explicit per the user's 2026-10-29 choice (previous wording was
"{name} paid {amount} tax." with the Bank credit only implied);
[[f13-game-screen]] UI-13.

**Acceptance criteria:**
- [x] Landing on Income Tax transfers its fixed amount to the Bank.
- [x] Landing on Luxury Tax transfers its fixed amount to the Bank.
- [x] If cash is insufficient the debt escalates to the
  [[f11-debt-bankruptcy-win]] insolvency/settlement machinery, not to a
  house-rule discount (D3); while that escalated settlement/bankruptcy is in
  progress the next roll is blocked ([[decisions]] D13).

**Testing use cases:**

### TC-F7.1.1 — Both tax spaces debit their fixed amounts (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; B positioned
to land on Income Tax and later on Luxury Tax; the board's printed amounts
visible on the deeds/spaces
**Preconditions:** B has ample cash; note B's balance before each landing.
**Steps:**
1. (2 tabs) B lands on Income Tax → B's cash drops by the space's fixed stated
   amount, credited to the Bank; both tabs log it as "… paid {amount} tax to
   the Bank." (AC-1).
2. B lands on Luxury Tax → B's cash drops by that space's fixed amount (AC-2).
3. Look for a percentage/choice/discount option on either landing → none
   appears (AC-1, AC-2 baseline).
4. Compare the two tabs' cash and log entries → identical (baseline).
**Expected:** both taxes are flat, automatic transfers to the Bank with no
player decision.
**Proves:** AC-1, AC-2; FR-H1, D3.
**Status:** passed 2026-10-30 by the user — fixed-amount debit and log-format
coverage is reviewer-green at engine level (2026-10-30).

### TC-F7.1.2 — An unpayable tax escalates and holds the next roll (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that B's cash is below the tax amount; the settlement/insolvency flow
([[us-f11.1-structured-debt-settlement]])
**Preconditions:** B is about to land on a tax space with insufficient cash;
A is the other player.
**Steps:**
1. (2 tabs) B lands on the tax space with insufficient cash → the structured
   settlement/insolvency flow opens for the tax debt instead of allowing a
   negative balance (AC-3).
2. Check the offered actions → there is no discount or waiver choice; only the
   debt machinery (AC-3).
3. Watch A's Roll while the debt is unresolved → it is disabled/refused with
   the debt-pending reason (AC-3).
4. Resolve the debt → the next roll becomes enabled and both tabs show the
   same outcome (AC-3). *(The "complete bankruptcy" alternative of this step
   is NOT yet executable — gated on [[us-f11.3-bankruptcy-to-bank]],
   deferred coverage; the "settle by raising cash" alternative IS executable.)*
**Expected:** an unpayable tax is treated exactly like any other escalated
debt — no house-rule escape, and the turn waits for resolution.
**Proves:** AC-3; FR-H1, D3, D13.
**Status:** passed 2026-10-30 by the user — escalation-path and D13-hold
behaviour is covered by reviewer-green engine suites (2026-10-30); step 4's
bankruptcy alternative waits for [[us-f11.3-bankruptcy-to-bank]] (deferred
coverage, kept intact).

**Resolutions / notes:**
- **2026-10-30 Implementation close-out (Reviewer APPROVE):** implemented as
  flat automatic transfers to the Bank with structured `log.tax` output; the
  wording was amended per the user's 2026-10-29 choice to "{name} paid
  {amount} tax to the Bank." and is covered by format-log spec cases for
  £200/£100 plus a game-events tax-toast case; insufficient-cash escalation
  and the D13 roll hold were reviewer-verified.
