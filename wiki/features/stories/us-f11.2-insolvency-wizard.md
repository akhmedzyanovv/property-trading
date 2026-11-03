# US-F11.2 — Insolvency wizard before any bankruptcy declaration

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-M1, UI-8, UI-5, NFR-3, [[business-requirements]] A1 (confirmed, [[decisions]] D15), [[decisions]] D11, D13
**Depends on:** [[us-f11.1-structured-debt-settlement]] · [[us-f08.6-sell-buildings-to-bank]] · [[us-f10.1-mortgage-property]] — wizard; forced-sale sell/mortgage options
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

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

**Auto-open & Dialog Routing (D42):**
1. When an escalated debt is owed to the Bank (`creditor === 'bank'`, e.g. taxes, auto-fine), property proposals cannot be negotiated with the Bank (FR-N1, FR-K4); the UI auto-opens the insolvency wizard (UI-8) directly so the debtor can raise cash or declare bankruptcy.
2. For player debts, the debt escalation opens the settlement dialog (UI-5) with a direct control to switch to the insolvency wizard (UI-8) at any time (and return).
3. Raising sufficient cash (`cash >= debtAmount`) enables the direct `pay-debt` command to immediately clear the debt.

**Bankruptcy Declaration & Wave Boundary (D42):**
Declaring bankruptcy marks `debtor.bankrupt = true`, logs the bankruptcy event with the D15 forced-sale valuation breakdown, records the creditor type, and clears the pending debt flow (`debtResolutionFlow = null`) to unblock the turn barrier. Downstream deed auctions are owned by [[us-f11.3-bankruptcy-to-bank]], and full creditor asset handover + mortgage fee/lift choices are owned by [[us-f11.4-bankruptcy-to-player]].

**Acceptance criteria:**
- [x] Before any bankruptcy declaration, the wizard enumerates forced-sale
  options and lets the debtor execute them in place.
- [x] When an escalated debt is owed to the Bank (`creditor === 'bank'`), the UI
  auto-opens the insolvency wizard directly (property proposals cannot be made
  to the Bank); for player debts, the settlement dialog provides a direct control
  to switch to the insolvency wizard at any time.
- [x] The insolvency check compares the debt against the debtor's forced-sale
  value computed as: cash + mortgage value of each owned property (D15).
- [x] Buildings are only convertible to that value by selling them to the
  Bank at half their printed price (FR-K1); the wizard never books buildings
  at full printed price (D15).
- [x] Only when forced-sale value (per D15) cannot cover the debt is FR-M1
  bankruptcy declared: the debtor is marked bankrupt (`debtor.bankrupt = true`),
  the bankruptcy and D15 valuation are logged, the debt flow clears (unblocking
  the turn barrier), and the resolution path is recorded by creditor type
  (Bank → deed auctions deferred to [[us-f11.3-bankruptcy-to-bank]];
  player → asset handover deferred to [[us-f11.4-bankruptcy-to-player]]).
- [x] Any colour group in the debtor's holdings is even at any point the
  wizard reads or modifies buildings (evenness invariant, D11); a step that
  would break evenness is refused by the engine (FR-J2/FR-K1 mirror).
- [x] While the wizard is open for an escalated debt, the sequencer rejects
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
1. (2 tabs) The wizard opens for B before any bankruptcy is declared (directly for a Bank debt, or via the wizard button from the settlement dialog for a player debt) → it enumerates every forced-sale option in place: sell buildings, mortgage properties, propose a trade (AC-1).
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
**Status:** passed 2026-11-03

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
4. The bankruptcy is declared → debtor B is marked bankrupt, the pending debt flow is cleared (unblocking Roll), and the resolution path records the creditor type: Bank creditor vs player creditor (AC-4). *(Deed auction execution is deferred to [[us-f11.3-bankruptcy-to-bank]]; creditor asset handover and mortgage lift/keep choices are deferred to [[us-f11.4-bankruptcy-to-player]].)*
5. Compare the log on both tabs → the forced-sale valuation is recorded as
   cash + mortgage values, with building refunds at half price (AC-2, AC-3).
**Expected:** bankruptcy only after a complete, even, half-price liquidation
attempt, and the right resolution path for the creditor type.
**Proves:** AC-2, AC-3, AC-4, AC-5; FR-M1, FR-K1, D11, D15.
**Status:** passed 2026-11-03

**Resolutions / notes:**
- *Architect requirement questions resolved (2026-11-03, D42):*
  1. Bank vs Player debt entry posture: Bank debts (`creditor === 'bank'`) auto-open the insolvency wizard directly because the Bank cannot receive property proposals or negotiate settlements (FR-N1, FR-K4). Player debts open settlement (UI-5) with a button to switch to the wizard (UI-8) at any time.
  2. Bankruptcy scope & handover deferral: In US-F11.2, declaring bankruptcy requires `forced-sale value < debt` (D15), sets `debtor.bankrupt = true`, logs the bankruptcy and valuation breakdown, and clears the debt flow so the sequencer advances. Subsequent Bank deed auctions are deferred to [[us-f11.3-bankruptcy-to-bank]] and full creditor asset transfer with mortgage fee/lift choices is deferred to [[us-f11.4-bankruptcy-to-player]].
