# US-F11.1 — Structured debt-settlement proposals instead of promises

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-N1, FR-N2, FR-N3, UI-5, FR-F6, FR-K3, FR-K4, FR-L4, [[decisions]] D3, D9, D13, [[us-f03.5-turn-end-barrier]]
**Depends on:** [[us-f05.5-auto-rent-collection]] (entry) · [[us-f08.6-sell-buildings-to-bank]] · [[us-f10.1-mortgage-property]] · [[us-f03.5-turn-end-barrier]] — handover point; building-free offers; cash-raising; D13 roll gate
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-28

**As a** debtor who cannot fully pay in cash
**I want** a structured proposal dialog (part cash + part property at agreed
values) that the creditor accepts, rejects or counters
**so that** a debt is resolved by a real transaction — never by a chat promise
or a private loan.

**Context for the architect (rules in force):**
1. **Building-free restriction:** The creditor may accept part payment in
   property only if the offered Sites are building-free (FR-N1, FR-K3; a built
   group must be stripped via [[f08-building-selling]]
   [[us-f08.6-sell-buildings-to-bank]] first or other property offered).
2. **Transfer of mortgaged properties:** Building-free properties may be
   unmortgaged or mortgaged (FR-K3, FR-K4). When a mortgaged property transfers
   in debt settlement, it transfers with its mortgaged flag intact (`isMortgaged: true`).
   The interactive post-transfer FR-L4 choice flow (immediate 10% fee + lift now
   vs. keep mortgaged double-interest marker) is governed by
   [[us-f10.3-mortgaged-transfer-l4]] / [[us-f11.4-bankruptcy-to-player]].
3. **Proposal valuation & agreement:** The debtor proffers cash (≤ debtor cash)
   and building-free properties, each assigned a valuation agreed upon in the
   dialog (FR-N2). The engine does not impose an artificial mathematical floor
   requiring `cash + sum(valuations) >= debtAmount`; whatever package the
   creditor explicitly accepts constitutes full settlement and discharges the
   debt in full.
4. **Direct cash payment (`pay-debt`):** The debtor retains access to "any time"
   actions (mortgaging via [[us-f10.1-mortgage-property]] and selling buildings
   via [[us-f08.6-sell-buildings-to-bank]]). When the debtor raises sufficient cash
   to cover the original debt in full (`debtor.cash >= debtAmount`), a direct
   payment command immediately clears the debt as a normal payment without
   requiring creditor negotiation or approval (TC-F11.1.2 step 4).
5. **Enforcement & turn barrier:** Private loans between players do not exist;
   the Bank lends only through mortgages (FR-N3, D3). "Collect from each player"
   card effects render each debtor's obligation as its own mini-settlement in this
   same dialog (UI-5, FR-G3). Every proposal, counter, acceptance, rejection, and
   direct payment is one atomic command; while an escalated debt remains pending,
   the turn barrier holds the next player's roll (FR-D5, D13,
   [[us-f03.5-turn-end-barrier]]).

**Acceptance criteria:**
- [x] When a due payment exceeds the payer's cash, the structured settlement
  dialog opens for that specific debt; no free-form promise is possible.
- [x] The debtor proffers a combination of cash (up to current cash) and
  building-free properties (unmortgaged or mortgaged, transferring mortgage
  status intact), each property valued at an amount agreed in the dialog (FR-N1,
  FR-N2).
- [x] No mathematical floor (`cash + valuations >= debt`) is engine-enforced on
  proposals; explicit creditor acceptance of a proposal discharges the debt in full.
- [x] If the debtor's cash is or becomes sufficient to cover the original debt in
  full (e.g. after mortgaging property or selling buildings to the Bank), a direct
  `pay-debt` command immediately clears the debt in cash without creditor
  negotiation (TC-F11.1.2 step 4).
- [x] The creditor can accept, reject, or counter-offer; each outcome is one
  logged command and atomic (all-or-nothing).
- [x] Sites offered in a settlement are refused if any building stands on them
  (FR-N1, FR-K3).
- [x] No private-loan / IOU command exists anywhere in the game (FR-N3, D3).
- [x] The turn barrier (FR-D5 as amended 2026-10-19, [[decisions]] D9 +
  D13) applies here only to debts escalated beyond an automatic rent debit:
  routine rent collection is non-blocking; while this settlement dialog (or
  the insolvency/bankruptcy flow that follows from it) is in progress, the
  sequencer rejects the next player's roll command (D13).

**Testing use cases:**

### TC-F11.1.1 — Unpayable rent opens the settlement dialog and holds the next roll (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so B
has less cash than the rent of A's property and owns one building-free Site;
the settlement dialog (UI-5) and the turn barrier
**Preconditions:** it is B's turn, B is about to land on A's unmortgaged
property; note both cash balances and who acts next (A).
**Steps:**
1. (2 tabs) B rolls onto A's property → no partial automatic debit happens;
   the structured settlement dialog opens for that specific debt (AC-1).
2. Look at A's controls while the debt is unresolved → Roll is disabled with
   the blocking "debt pending"-style reason, and forcing it is refused by the
   turn lock (AC-8).
3. In the dialog B proffers part cash + the building-free Site at a stated
   value → A sees the valuation and gets accept / reject / counter controls
   (AC-2, AC-3).
4. A rejects → nothing moves, the debt remains, and A's Roll stays blocked
   (AC-5, AC-8).
5. B re-proposes; A accepts → cash and deed move together as one logged
   command, the debt clears and A's Roll becomes enabled (AC-3, AC-5, AC-8).
6. Reload both tabs → the same balances, deed owner and the same single
   settlement log entry (AC-5).
**Expected:** an unpayable debt is resolved by a real, logged, atomic
transaction, and only that escalated flow holds the next roll.
**Proves:** AC-1, AC-2, AC-3, AC-5, AC-8; FR-N1, FR-N2, UI-5, D9, D13.
**Status:** passed 2026-10-28

### TC-F11.1.2 — Only building-free property, and no promise or loan path exists (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so B
owes A more than their cash while owning a built-up Site and a mortgaged
property; the settlement dialog, the build & sell panel and the mortgage action
**Preconditions:** B's debt in the dialog is still open; B's Site has at least
one house standing.
**Steps:**
1. (2 tabs) B offers the built-up Site in the settlement → refused with a
   visible reason requiring the buildings to be sold first (AC-6).
2. B sells that group's buildings evenly
   ([[us-f08.6-sell-buildings-to-bank]]) → the same Site becomes offerable
   (AC-6).
3. Search every surface — controls bar, deed views, dialog, log — for a
   loan / IOU / "promise to pay" command → none exists (AC-7).
4. B pays the debt in cash only after mortgaging a property
   ([[us-f10.1-mortgage-property]]) → the dialog closes via direct `pay-debt`
   as a normal payment with one logged command (AC-4, AC-5).
5. Compare both tabs → identical balances, deed ownership and log.
**Expected:** settlement can only move real assets, and there is no
side-deal path anywhere in the product.
**Proves:** AC-4, AC-5, AC-6, AC-7; FR-N1, FR-N3, D3.
**Status:** passed 2026-10-28

**Resolutions / notes:**
- *Architect requirement questions resolved (2026-10-27):*
  1. Proposal valuation: No engine-enforced mathematical floor (`valuation >= debt`); mutual agreement between debtor and creditor discharges the debt in full (FR-N1, FR-N2).
  2. Mortgaged property transfer: Building-free mortgaged properties are eligible to proffer (FR-K3, FR-K4); transferred deeds keep their mortgaged flag intact. Full interactive FR-L4 creditor fee/lift choice workflow is governed by [[us-f10.3-mortgaged-transfer-l4]] / [[us-f11.4-bankruptcy-to-player]].
  3. Direct cash payment: Once debtor cash >= debt (e.g. after mortgaging or selling buildings), direct `pay-debt` payment immediately clears the debt without creditor negotiation (matching TC-F11.1.2 step 4).
