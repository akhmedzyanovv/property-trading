# US-F9.3 — Mortgaged property can be transferred only to another player, never sold to the Bank; L4 pricing

**Feature:** [[f09-trading]] · **Traces:** FR-K4, FR-L4, UI-3, FR-M3 (creditor case — [[us-f11.4-bankruptcy-to-player]]), [[us-f10.3-mortgaged-transfer-l4]]
**Depends on:** [[us-f09.1-trade-offer-composer]] · [[us-f10.3-mortgaged-transfer-l4]] ⇄ — L4 choice prompt ⇄ L4 state, co-delivered pair
**Status:** Ready · **Manual check:** n/a

**As a** trading player receiving a mortgaged property
**I want** to be presented with the two FR-L4 options immediately — lift it now
for the agreed price + mortgage value + 10%, or take it over mortgaged for the
agreed price + 10% now and owe a further +10% at later lifting
**so that** the documented rules are enforced exactly.

**Context for the architect (rules in force):** FR-K4 — a mortgaged property
may transfer only to another player, never to the Bank (in trade, settlement,
or otherwise). FR-L4 pricing option (b) sets a state that later lifting costs
the mortgage amount plus the *further additional* 10%; this is tracked in
[[f10-mortgages]].

**Acceptance criteria:**
- [ ] Any offer path for a mortgaged property ends player→player only; no UI
  or command sells a mortgaged deed to the Bank (FR-K4).
- [ ] On execution the recipient chooses (a) full lift (price + mortgage
  value + 10%) or (b) keep mortgaged (price + 10% now), with the extra
  +10% recorded for later lift (FR-L4).
- [ ] The chosen outcome is reflected in state (deed face-up and un-mortgaged,
  or face-down with a "double interest pending" marker; see
  [[us-f10.3-mortgaged-transfer-l4]]).

**Testing use cases:**

### TC-F9.3.1 — A mortgaged deed moves only to a player, and the L4 choice is honoured (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that A owns two undeveloped Sites and can mortgage them; B with enough cash;
the mortgage action ([[us-f10.1-mortgage-property]]), the trade composer and
the lift action ([[us-f10.2-lift-mortgage]])
**Preconditions:** A owns two undeveloped, unmortgaged Sites; note both cash
balances and each deed's printed mortgage value.
**Steps:**
1. (2 tabs) A mortgages the first Site → the deed turns face-down on both tabs
   and A receives the printed mortgage value (AC-1 baseline).
2. Search A's deed views and the Bank/auction surfaces for a "sell mortgaged
   deed to the Bank" action → none exists; the composer is the only transfer
   route (AC-1).
3. A offers that mortgaged deed to B for £300 → B sees the mortgage status,
   and on accepting gets the two-option L4 prompt with the computed amounts
   (AC-2).
4. B picks (a) lift now → B pays £300 + mortgage value + 10% and the deed is
   face-up and un-mortgaged in B's hands (AC-2, AC-3).
5. Repeat with the second Site, choosing (b) keep mortgaged → B pays £300 +
   10%, the deed stays face-down with the "double interest pending" marker on
   both tabs (AC-2, AC-3).
6. B later lifts that deed ([[us-f10.2-lift-mortgage]]) → B is charged the
   mortgage amount + 20% in total, proving the recorded variant (AC-2).
**Expected:** mortgaged deeds only ever move between players, and the recipient
sees — and later pays — exactly the FR-L4 pricing they chose.
**Proves:** AC-1, AC-2, AC-3; FR-K4, FR-L4, UI-3.
**Status:** pending
