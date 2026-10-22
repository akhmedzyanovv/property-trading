# US-F11.1 — Structured debt-settlement proposals instead of promises

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-N1, FR-N2, FR-N3, UI-5, FR-F6, [[decisions]] D3, D9, D13, [[us-f03.5-turn-end-barrier]]
**Depends on:** [[us-f05.5-auto-rent-collection]] (entry) · [[us-f08.6-sell-buildings-to-bank]] · [[us-f03.5-turn-end-barrier]] — handover point; building-free offers; D13 roll gate
**Status:** Ready · **Manual check:** n/a

**As a** debtor who cannot fully pay in cash
**I want** a structured proposal dialog (part cash + part property at agreed
values) that the creditor accepts, rejects or counters
**so that** a debt is resolved by a real transaction — never by a chat promise
or a private loan.

**Context for the architect (rules in force):** the creditor may accept part
payment in property only if the offered Sites are building-free (FR-N1; a built
group must be stripped via [[f08-building-selling]]
[[us-f08.6-sell-buildings-to-bank]] first or other property offered). Private
loans between players do not exist; the Bank lends only through mortgages
(FR-N3, D3). "Collect from each player" card effects render each debtor's
obligation as its own mini-settlement in this same dialog (UI-5, FR-G3). Every
proposal, counter, acceptance and rejection is one atomic command
([[us-f03.5-turn-end-barrier]] carries the roll gate).

**Acceptance criteria:**
- [ ] When a due payment exceeds the payer's cash, the structured settlement
  dialog opens for that specific debt; no free-form promise is possible.
- [ ] The debtor proffers a combination of cash and properties, each property
  valued at an amount agreed in the dialog (FR-N2).
- [ ] The creditor can accept, reject, or counter-offer; each outcome is one
  logged command and atomic (all-or-nothing).
- [ ] Sites offered in a settlement are refused if any building stands on them
  (FR-N1).
- [ ] No private-loan / IOU command exists anywhere in the game (FR-N3, D3).
- [ ] The turn barrier (FR-D5 as amended 2026-10-19, [[decisions]] D9 +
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
   turn lock (AC-6).
3. In the dialog B proffers part cash + the building-free Site at a stated
   value → A sees the valuation and gets accept / reject / counter controls
   (AC-2).
4. A rejects → nothing moves, the debt remains, and A's Roll stays blocked
   (AC-3, AC-6).
5. B re-proposes; A accepts → cash and deed move together as one logged
   command, the debt clears and A's Roll becomes enabled (AC-3, AC-6).
6. Reload both tabs → the same balances, deed owner and the same single
   settlement log entry (AC-3).
**Expected:** an unpayable debt is resolved by a real, logged, atomic
transaction, and only that escalated flow holds the next roll.
**Proves:** AC-1, AC-2, AC-3, AC-6; FR-N1, FR-N2, UI-5, D9, D13.
**Status:** pending

### TC-F11.1.2 — Only building-free property, and no promise or loan path exists (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so B
owes A more than their cash while owning a built-up Site and a mortgaged
property; the settlement dialog, the build & sell panel and the mortgage action
**Preconditions:** B's debt in the dialog is still open; B's Site has at least
one house standing.
**Steps:**
1. (2 tabs) B offers the built-up Site in the settlement → refused with a
   visible reason requiring the buildings to be sold first (AC-4).
2. B sells that group's buildings evenly
   ([[us-f08.6-sell-buildings-to-bank]]) → the same Site becomes offerable
   (AC-4).
3. Search every surface — controls bar, deed views, dialog, log — for a
   loan / IOU / "promise to pay" command → none exists (AC-5).
4. B pays the debt in cash only after mortgaging a property
   ([[us-f10.1-mortgage-property]]) → the dialog closes as a normal payment
   with one logged command (AC-3).
5. Compare both tabs → identical balances, deed ownership and log.
**Expected:** settlement can only move real assets, and there is no
side-deal path anywhere in the product.
**Proves:** AC-3, AC-4, AC-5; FR-N1, FR-N3, D3.
**Status:** pending
