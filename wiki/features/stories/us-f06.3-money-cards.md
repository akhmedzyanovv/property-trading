# US-F6.3 — Money cards: pay Bank / pay player / collect from each

**Feature:** [[f06-cards]] · **Traces:** FR-G3, UI-5, FR-N1, FR-N2, [[decisions]] D13, [[f11-debt-bankruptcy-win]], [[us-f02.1-board-domain-data]]
**Depends on:** [[us-f06.1-draw-resolve-return-card]] · [[us-f11.1-structured-debt-settlement]] — "collect from each" = N mini-settlements in the UI-5 dialog
**Status:** Ready · **Manual check:** n/a

**As a** player drawing a money card
**I want** the described money movement to execute through the structured
payment flows **so that** multi-debtor cards can never fail silently.

**Context for the architect (rules in force):** money effects are commands
with a fixed amount from the card text; a payment the payer cannot cover
escalates into the UI-5 settlement flow
([[us-f11.1-structured-debt-settlement]]) instead of going negative, and that
escalation holds the next roll (FR-D5, [[decisions]] D13). "Collect from each"
is N independent mini-settlements — one per debtor — each either auto-debited
or escalated on its own; the card's turn barrier waits for all of them.
**Street-repair cards** (see the note below) are the per-building variant of
the "pay the Bank" family: amounts are computed from the drawing player's
building counts, not from a fixed card amount.

**Acceptance criteria:**
- [ ] "Pay the Bank" debits the card amount to the Bank.
- [ ] "Receive from the Bank" credits the amount.
- [ ] "Collect from each other player" renders as N mini-settlements
  (UI-5): per debtor, either an automatic debit or the structured
  settlement dialog if they cannot pay in full (FR-G3 with UI-5/FR-N2).
- [ ] The acting turn barrier (FR-D5) holds until every mini-settlement
  resolves.
- [ ] Street-repair cards (Chance £25 per house / £100 per hotel; Community
  Chest £40 per house / £110 per hotel) debit the card's per-house and
  per-hotel amounts computed from the **drawing player's** building counts, as
  a "pay the Bank" effect (planning note carried from [[f06-cards]]; canon
  decks per [[us-f02.1-board-domain-data]]).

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
**Status:** pending

### TC-F6.3.2 — Collect from each: auto-debits and one escalating debtor (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game; a seeded
deck with a "collect £X from each player" card; one debtor seeded below £X;
the settlement dialog ([[us-f11.1-structured-debt-settlement]])
**Preconditions:** B will draw the card; A has ample cash; C's cash is less
than £X; note all balances.
**Steps:**
1. (3 tabs) B draws the collect-from-each card → the card resolves as one
   obligation per other player (N = 2 here), each its own mini-settlement
   (AC-3).
2. A's obligation → A is auto-debited £X and B is credited without any
   interaction (AC-3).
3. C's obligation → C cannot pay in full, so the structured settlement dialog
   opens for C's debt only (AC-3).
4. Try to let the next player roll while C's mini-settlement is unresolved →
   the Roll is disabled/refused, and the blocker is marked on all tabs (AC-4).
5. Resolve C's settlement (or the insolvency path) → the remaining amount
   transfers and B's credit equals the card total from all debtors (AC-3).
6. Confirm the turn ends only after every mini-settlement has resolved (AC-4).
**Expected:** a multi-debtor card can never fail silently — payers who can pay
are debited silently, a payer who cannot gets the structured flow, and the turn
waits for all of them.
**Proves:** AC-3, AC-4; FR-G3, UI-5, FR-N2, D13.
**Status:** pending

### TC-F6.3.3 — Street-repair cards charge per building from the drawer's counts (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck with a Chance street-repair card (then a Community Chest one); player B
owning houses and a hotel; a notepad for counts
**Preconditions:** B owns e.g. 3 houses on one Site and 1 hotel on another
(even-build legal); note B's building counts and cash.
**Steps:**
1. (2 tabs) B draws the Chance street-repair card → B pays
   25 × (B's house count) + 100 × (B's hotel count), all to the Bank (AC-5).
2. B draws the Community Chest street-repair card later → B pays
   40 × (house count) + 110 × (hotel count) from the same holdings (AC-5).
3. A player with no buildings draws a street-repair card → £0 is charged
   (AC-5).
4. Compare both tabs' logs → the same computed amount and the same building
   counts (AC-5).
**Expected:** the street-repair family behaves as a per-building "pay the
Bank" effect driven by the drawer's real holdings, with no fixed amount.
**Proves:** AC-5; FR-G3, [[f06-cards]] planning note, [[us-f02.1-board-domain-data]].
**Status:** pending

**Resolutions / notes:**
- *Street-repair cards added to this story (ba, 2026-10-22):* the user-confirmed
  canonical decks ([[us-f02.1-board-domain-data]], sign-off 2026-10-21) contain
  two street-repair cards — Chance £25/£100, Community Chest £40/£110 per
  house/hotel. FR-G1–G6 do not enumerate the effect family; the F6 planning
  note ([[f06-cards]]) assigns it to this money story under FR-G3 "pay the
  Bank", with per-building amounts computed from the owner's building counts.
  AC-5 and TC-F6.3.3 record that requirement; no data-model change is needed
  (card text is already static data).
