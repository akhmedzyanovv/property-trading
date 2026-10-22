# US-F10.3 — Transferring a mortgaged property: FR-L4 pricing (incl. double-interest variant)

**Feature:** [[f10-mortgages]] · **Traces:** FR-L4, FR-K4, UI-3, FR-M3 (creditor case — [[us-f11.4-bankruptcy-to-player]]), [[us-f09.3-mortgaged-transfer-l4]]
**Depends on:** [[us-f10.1-mortgage-property]] · [[us-f09.3-mortgaged-transfer-l4]] ⇄ — mortgage + trade/creditor path, co-delivered pair
**Status:** Ready · **Manual check:** n/a

**As a** player receiving a mortgaged property for an agreed price
**I want** the engine to enforce the two FR-L4 alternatives exactly — with the
"keep mortgaged" path recording a further additional 10% at later lifting —
**so that** the most detail-heavy transfer rule cannot be mis-remembered.

**Context for the architect (rules in force):** FR-L4 has exactly two paths and
no third. **(a) Lift immediately:** the recipient pays the agreed price + the
mortgage value + 10% interest, and the deed arrives face-up. **(b) Keep it
mortgaged:** the recipient pays the agreed price + 10% now and owes the mortgage
amount *plus a further additional 10%* when later lifting — so lift costs
amount + 20% in total. That extra-10% obligation is a distinct state, not just
a note, and [[us-f09.3-mortgaged-transfer-l4]] (trade) and
[[us-f11.4-bankruptcy-to-player]] (bankruptcy to a player) both drive it. No
path ever sells a mortgaged deed to the Bank (FR-K4), and no third player can
pay the lift (FR-L2, [[us-f10.2-lift-mortgage]]).

**Acceptance criteria:**
- [ ] Path (a): recipient pays agreed price + mortgage value + 10% now; deed
  is immediately face-up.
- [ ] Path (b): recipient pays agreed price + 10% now and keeps it mortgaged;
  when they later lift, they pay the mortgage amount *plus a further
  additional 10%* (i.e. amount + 20% total) — the state must mark this
  variant distinctly so interest is computed correctly at lift time.
- [ ] Both paths exist only player→player; the Bank never buys the deed
  (FR-K4).
- [ ] Lifting a (b)-variant mortgage cannot be paid by a third player (same
  rule as FR-L2).

**Testing use cases:**

### TC-F10.3.1 — Both L4 paths price correctly, and the (b) variant carries its extra 10% (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so A
can mortgage two undeveloped Sites; B with cash; the mortgage, trade composer
and lift actions
**Preconditions:** A owns two undeveloped Sites and mortgages both first
([[us-f10.1-mortgage-property]]); note each printed mortgage value and the
agreed trade price used in both halves.
**Steps:**
1. (2 tabs) A offers the first mortgaged Site to B for an agreed £300; B
   chooses (a) lift now → B pays exactly £300 + mortgage value + 10% and the
   deed is face-up in B's holdings (AC-1).
2. A offers the second mortgaged Site for an agreed £300; B chooses (b) keep
   mortgaged → B pays exactly £300 + 10% and the deed stays face-down with the
   double-interest marker visible on both tabs (AC-2).
3. B checks the deed → it states the outstanding lift cost as amount + 20%
   (AC-2).
4. B lifts that deed → B's cash falls by exactly the mortgage amount + 20%,
   and the deed turns face-up (AC-2).
5. Search the deed, Bank and auction surfaces for any purchase of a mortgaged
   deed by the Bank → none exists (AC-3).
6. While B owns the mortgaged deed, A looks for a control to pay B's lift →
   none exists; only B's own lift control is offered (AC-4).
**Expected:** the two FR-L4 alternatives are priced exactly and remembered in
state, and a mortgaged deed never reaches the Bank or a third-party payer.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-L4, FR-K4, FR-L2, UI-3.
**Status:** pending
