# US-F11.2 — Insolvency wizard before any bankruptcy declaration

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-M1, UI-8, UI-5, NFR-3, [[business-requirements]] A1 (confirmed, [[decisions]] D15), [[decisions]] D11, D13
**Depends on:** [[us-f11.1-structured-debt-settlement]] · [[us-f08.6-sell-buildings-to-bank]] · [[us-f10.1-mortgage-property]] — wizard; forced-sale sell/mortgage options
**Status:** Ready · **Manual check:** n/a

**As a** player facing a debt I cannot pay
**I want** the app to walk me through forced-sale options (sell buildings,
mortgage properties, propose trades) and only declare me bankrupt once truly
insolvent
**so that** bankruptcy is a last resort and never premature.

**Context for the architect (rules in force):** the debtor is presented with
every asset that can cover the debt: jail-unrestricted actions remain available
to them during the wizard ([[f07-taxes-free-parking-jail]] FR-I5). **Valuation
(confirmed, 2026-10-19 → [[decisions]] D15):** forced-sale value = cash +
mortgage value of each owned property; buildings must be sold to the Bank at
half price before their owner can be declared insolvent. The insolvency
threshold is the debtor's debt against this forced-sale value. **Evenness
(resolved, OQ4 → [[decisions]] D11):** a player can never hold an uneven colour
group at rent-calculation time — evenness is an invariant, so the wizard's
even-sell steps may assert it instead of modelling a transient mid-sale state.
While the wizard (or any escalated debt flow) is in progress, the next roll is
blocked at the sequencer ([[decisions]] D13).

**Acceptance criteria:**
- [ ] Before any bankruptcy declaration, the wizard enumerates forced-sale
  options and lets the debtor execute them in place.
- [ ] The insolvency check compares the debt against the debtor's forced-sale
  value computed as: cash + mortgage value of each owned property (D15).
- [ ] Buildings are only convertible to that value by selling them to the
  Bank at half their printed price (FR-K1); the wizard never books buildings
  at full printed price (D15).
- [ ] Only when forced-sale value (per D15) cannot cover the debt is FR-M1
  bankruptcy declared, and the resolution path is chosen by creditor type
  (Bank → [[us-f11.3-bankruptcy-to-bank]]; player →
  [[us-f11.4-bankruptcy-to-player]]).
- [ ] Any colour group in the debtor's holdings is even at any point the
  wizard reads or modifies buildings (evenness invariant, D11); a step that
  would break evenness is refused by the engine (FR-J2/FR-K1 mirror).
- [ ] While the wizard is open for an escalated debt, the sequencer rejects
  the next player's roll command (FR-D5, D13).

**Testing use cases:**

### TC-F11.2.1 — Forced-sale options rescue a debtor who is not truly insolvent (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so B
owes A more than their cash but less than their cash + total mortgage values;
B owning a complete group with houses, a free Site to mortgage and a GOOJF;
the wizard (UI-8), the build & sell panel and the mortgage action
**Preconditions:** B's debt is escalated (settlement not agreed); it is B's
turn's landing resolution; note B's cash, debt, buildings and mortgage values.
**Steps:**
1. (2 tabs) The wizard opens for B before any bankruptcy is declared → it
   enumerates every forced-sale option in place: sell buildings, mortgage
   properties, propose a trade (AC-1).
2. Read the wizard's figures → forced-sale value equals cash + the mortgage
   value of each owned property, with buildings not yet counted (AC-2).
3. B sells the group's houses → each refund is credited at half the printed
   price and the forced-sale figure rises accordingly, never at full price
   (AC-3).
4. B mortgages a freed property → the forced-sale figure rises by the printed
   mortgage value, and B can now cover the debt (AC-2, AC-3).
5. B settles → bankruptcy is **not** declared; the game continues and the next
   player's Roll becomes enabled (AC-4, AC-6).
6. While the wizard was open, check the next player's Roll → rejected /
   disabled-with-reason (AC-6).
**Expected:** the wizard offers real ways out and only a genuinely insolvent
debtor ever reaches bankruptcy.
**Proves:** AC-1, AC-2, AC-3, AC-4, AC-6; FR-M1, UI-8, D15, D13.
**Status:** pending

### TC-F11.2.2 — A truly insolvent debtor goes bankrupt by creditor type; evenness holds (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so B's
debt exceeds cash + every mortgage value; B owning an even-built group; two
runs — one with the Bank as creditor, one with A as creditor; the wizard and
the bankruptcy resolution
**Preconditions:** B is the debtor and A the other player; note B's cash, debt
and the mortgage value of every deed.
**Steps:**
1. (2 tabs) The wizard runs the forced-sale options and reports the shortfall
   → bankruptcy is not declared until every option is exhausted (AC-1, AC-2).
2. B attempts an even-sell step that would leave one Site of the group at a
   higher count → refused, the group stays even (AC-5).
3. B sells the buildings evenly and mortgages what they can → the remaining
   shortfall is still positive (AC-3).
4. The bankruptcy is declared and the resolution matches the creditor type:
   Bank creditor → the deeds go to auction ([[us-f11.3-bankruptcy-to-bank]]);
   player creditor → handover to A ([[us-f11.4-bankruptcy-to-player]])
   (AC-4).
5. Compare the log on both tabs → the forced-sale valuation is recorded as
   cash + mortgage values, with building refunds at half price (AC-2, AC-3).
**Expected:** bankruptcy only after a complete, even, half-price liquidation
attempt, and the right resolution path for the creditor type.
**Proves:** AC-2, AC-3, AC-4, AC-5; FR-M1, FR-K1, D11, D15.
**Status:** pending
