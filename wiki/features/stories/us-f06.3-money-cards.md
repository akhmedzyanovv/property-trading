# US-F6.3 — Money cards: pay Bank / pay player / collect from each

**Feature:** [[f06-cards]] · **Traces:** FR-G3, UI-5, UI-8, FR-N1, FR-N2, [[decisions]] D13, [[f11-debt-bankruptcy-win]], [[us-f02.1-board-domain-data]]
**Depends on:** [[us-f06.1-draw-resolve-return-card]] · [[us-f11.1-structured-debt-settlement]] — "collect from each" and "pay each player" = N mini-settlements in the UI-5 dialog
**Status:** Done (reviewed 2026-10-28) · **Manual check:** passed 2026-10-28

**As a** player drawing a money card
**I want** the described money movement to execute through the structured
payment flows **so that** multi-debtor and multi-creditor cards can never fail silently.

**Context for the architect (rules in force):**
1. **Receive from the Bank:** Fixed cash credit to the drawer via `payPlayerFromBank` (Chance 6, 15, 16; Community Chest 2, 4, 7, 8, 10, 13, 15, 16).
2. **Pay the Bank:** Fixed cash debit from the drawer to the Bank via `chargePlayerToBank` (Chance 11; Community Chest 3, 11, 12). If drawer cash is insufficient, debts to the Bank escalate to the [[us-f11.2-insolvency-wizard]] (UI-8); in the pre-F11.2 baseline, `chargePlayerToBank` throws an error (`debt flows lift with F11 (D13)`).
3. **Street-repair cards:** Per-building "pay the Bank" cards (Chance 10: £25/house, £100/hotel; Community Chest 14: £40/house, £110/hotel). Debits the computed total based on the **drawing player's** owned buildings (£0 if none owned). Follows Bank payment rules above.
4. **Collect from each other player (Community Chest 9):** Drawer is creditor for £10 from every other active player. Resolves as $N$ independent mini-settlements in clockwise turn order: auto-debit if debtor cash $\ge £10$; escalates to [[us-f11.1-structured-debt-settlement]] (UI-5, `DebtResolutionFlow`) if debtor cash $< £10$.
5. **Pay each other player (Chance 14):** Drawer is debtor for £50 to every other active player. Resolves as $N$ independent mini-settlements in clockwise turn order: auto-debit if drawer cash $\ge £50$; escalates to [[us-f11.1-structured-debt-settlement]] (UI-5, `DebtResolutionFlow`) with that creditor if drawer cash $< £50$.
6. **Turn Barrier:** For both multi-player cards (Chance 14 and Community Chest 9), the acting turn barrier (FR-D5, [[decisions]] D13) holds until all $N$ mini-settlements resolve.

**Acceptance criteria:**
- [x] "Pay the Bank" debits the card amount to the Bank via `chargePlayerToBank` when the drawer has sufficient cash.
- [x] "Receive from the Bank" credits the card amount to the drawer via `payPlayerFromBank`.
- [x] "Collect from each other player" (Community Chest 9) processes $N$ mini-settlements in clockwise turn order: auto-debits £10 per debtor with sufficient cash; escalates to structured debt settlement (UI-5, `DebtResolutionFlow`) for any debtor with insufficient cash.
- [x] "Pay each other player" (Chance 14) processes $N$ mini-settlements in clockwise turn order: auto-debits £50 to each other active player if drawer has sufficient cash; escalates to structured debt settlement (UI-5, `DebtResolutionFlow`) with that creditor if drawer cash is insufficient.
- [x] The acting turn barrier (FR-D5, D13) holds until every mini-settlement (for "collect from each" and "pay each player") resolves.
- [x] Street-repair cards (Chance 10: £25/house, £100/hotel; Community Chest 14: £40/house, £110/hotel) debit the per-house and per-hotel amounts computed from the **drawing player's** building counts as a "pay the Bank" effect (£0 if no buildings owned).
- [x] Unpayable card debts to the Bank escalate to the [[us-f11.2-insolvency-wizard]] (UI-8); in the pre-F11.2 baseline, insufficient cash for a Bank payment throws an error per `chargePlayerToBank` (`debt flows lift with F11 (D13)`).

**Testing use cases:**

### TC-F6.3.1 — Pay the Bank and receive from the Bank (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck with a pay-the-Bank card followed by a receive-from-the-Bank card; a
notepad for cash
**Preconditions:** B is positioned to land on the card space; note B's cash.
**Steps:**
1. (2 tabs) B draws "pay the Bank" → B's cash drops by exactly the card's
   stated amount and the Bank receives it; both tabs log the same entry
   (AC-1).
2. B draws "receive from the Bank" → B's cash rises by exactly the card's
   stated amount (AC-2).
3. Compare both tabs' logs and cash balances → identical amounts (baseline).
**Expected:** the two Bank directions apply exactly the printed amount, with
no negotiation and no rounding drift.
**Proves:** AC-1, AC-2; FR-G3.
**Status:** passed 2026-10-28

### TC-F6.3.2 — Collect from each: auto-debits and one escalating debtor (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game; a seeded
deck with Community Chest 9 ("collect £10 from each player"); one debtor seeded below £10;
the settlement dialog ([[us-f11.1-structured-debt-settlement]])
**Preconditions:** B will draw the card; A has ample cash; C's cash is less
than £10; note all balances.
**Steps:**
1. (3 tabs) B draws Community Chest 9 → the card resolves as one
   obligation per other player (N = 2 here), each its own mini-settlement
   (AC-3).
2. A's obligation → A is auto-debited £10 and B is credited without any
   interaction (AC-3).
3. C's obligation → C cannot pay in full, so the structured settlement dialog
   opens for C's debt only (AC-3).
4. Try to let the next player roll while C's mini-settlement is unresolved →
   the Roll is disabled/refused, and the blocker is marked on all tabs (AC-5).
5. Resolve C's settlement (or the insolvency path) → the remaining amount
   transfers and B's credit equals the card total from all debtors (AC-3).
6. Confirm the turn ends only after every mini-settlement has resolved (AC-5).
**Expected:** a multi-debtor card can never fail silently — payers who can pay
are debited silently, a payer who cannot gets the structured flow, and the turn
waits for all of them.
**Proves:** AC-3, AC-5; FR-G3, UI-5, FR-N2, D13.
**Status:** passed 2026-10-28

### TC-F6.3.3 — Street-repair cards charge per building from the drawer's counts (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck with a Chance street-repair card (then a Community Chest one); player B
owning houses and a hotel; a notepad for counts
**Preconditions:** B owns e.g. 3 houses on one Site and 1 hotel on another
(even-build legal); note B's building counts and cash.
**Steps:**
1. (2 tabs) B draws the Chance street-repair card → B pays
   25 × (B's house count) + 100 × (B's hotel count), all to the Bank (AC-6).
2. B draws the Community Chest street-repair card later → B pays
   40 × (house count) + 110 × (hotel count) from the same holdings (AC-6).
3. A player with no buildings draws a street-repair card → £0 is charged
   (AC-6).
4. Compare both tabs' logs → the same computed amount and the same building
   counts (AC-6).
**Expected:** the street-repair family behaves as a per-building "pay the
Bank" effect driven by the drawer's real holdings, with no fixed amount.
**Proves:** AC-6; FR-G3, [[f06-cards]] planning note, [[us-f02.1-board-domain-data]].
**Status:** passed 2026-10-28

### TC-F6.3.4 — Pay each other player: auto-debit and drawer debt escalation (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game; a seeded
deck with Chance 14 ("pay each of them £50"); drawer seeded with cash below £100 (e.g. £60);
the settlement dialog ([[us-f11.1-structured-debt-settlement]])
**Preconditions:** B is active and draws Chance 14; players A and C are active; B has £60 cash.
**Steps:**
1. (3 tabs) B draws Chance 14 ("Elected chair — pay each of them £50") → B owes £50 to A and £50 to C in turn order (AC-4).
2. First obligation (A) → B has £60 $\ge £50$, so B is auto-debited £50 and A is credited £50; B now has £10 (AC-4).
3. Second obligation (C) → B has £10 $< £50$, so the structured settlement dialog (UI-5) opens with B as debtor and C as creditor for £50 (AC-4).
4. Check next player's roll controls → Roll is disabled/blocked by escalated debt (AC-5).
5. B resolves debt to C (e.g. raises cash via mortgage or sells building, then executes `pay-debt`, or C accepts property proposal) → debt clears (AC-4).
6. Verify turn ends cleanly once all obligations are satisfied (AC-5).
**Expected:** "Pay each other player" resolves sequentially; obligations the drawer cannot cover escalate to UI-5 debt settlement and hold the turn.
**Proves:** AC-4, AC-5; FR-G3, UI-5, FR-N2, D13.
**Status:** passed 2026-10-28

### TC-F6.3.5 — Unpayable card payment to Bank throws in pre-F11.2 baseline (automated)
**Kind:** automated · **Needs:** unit test fixture
**Preconditions:** player B has £10 cash; drawn card is Chance 11 (speeding fine, £15 due to Bank) or a street-repair card costing > £10.
**Steps:**
1. Attempt to resolve the card payment to the Bank → domain engine throws `Error` ("player cannot pay £X to the Bank with £Y — debt flows lift with F11 (D13)") (AC-7).
2. Drawer cash remains £10 without negative balance (AC-7).
**Expected:** Bank card debts do not corrupt state or go negative; pre-F11.2 baseline enforces hard error pending F11.2 Insolvency Wizard.
**Proves:** AC-7; FR-G3, [[decisions]] D13, [[us-f02.2-start-game]].
**Status:** passed 2026-10-28

**Resolutions / notes:**
- *Clarification Q&A (2026-10-28, architect review):*
  1. **Chance Card 14 ("Elected chair" — pay each player £50):** Confirmed in scope as "pay each other player" (FR-G3). Symmetrical to Community Chest 9 ("collect from each"): processes $N$ mini-settlements in turn order. Cash $\ge £50$ auto-debits; cash $< £50$ escalates to UI-5 settlement dialog with the creditor, blocking the turn barrier until resolved. AC-4 and TC-F6.3.4 added.
  2. **Unpayable card payments to Bank:** Clarified that the Bank is not a player and cannot negotiate in UI-5. Unpayable Bank payments escalate to the [[us-f11.2-insolvency-wizard]] (UI-8). In the US-F6.3 baseline, `chargePlayerToBank` throws an error (`debt flows lift with F11 (D13)`), preserving non-negative balances. AC-7 and TC-F6.3.5 added.
