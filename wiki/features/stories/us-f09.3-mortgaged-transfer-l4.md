# US-F9.3 — Mortgaged property can be transferred only to another player, never sold to the Bank; L4 pricing

**Feature:** [[f09-trading]] · **Traces:** FR-K4, FR-L4, UI-3, FR-M3 (creditor case — [[us-f11.4-bankruptcy-to-player]]), [[us-f10.3-mortgaged-transfer-l4]], [[decisions]] D37–D41
**Depends on:** [[us-f09.1-trade-offer-composer]] · [[us-f10.3-mortgaged-transfer-l4]] ⇄ — L4 choice prompt ⇄ L4 state, co-delivered pair
**Status:** Done (reviewed 2026-11-01) · **Manual check:** passed 2026-11-02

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

**Rulings in force ([[decisions]] D37–D41, user decisions 2026-10-30):**
every FR-L4 interest instalment — path (a)'s + 10%, and path (b)'s now-10%
and later lift interest — is charged to the **Bank**; only the agreed price
reaches the seller (D38; FR-A2). A trade may carry mortgaged deeds in **both
directions**, and each buyer makes their own independent (a)/(b) choice — the
**recipient at accept**, the **initiator at confirm** (D39). The choice is
one **batch choice per buyer per trade**, covering every mortgaged deed that
buyer receives, with each chosen-(b) deed still marked individually (D40).
If any traded deed's mortgage state changes between accept and confirm (e.g.
the deed's owner lifts per the D17 any-time whitelist), the confirmation is
**refused** as `mortgage-state-changed` and the offer must be re-composed
(D41). A **building-race guard** is also in force: building on a traded group
between accept and confirm makes the traded deed non-transferable and refuses
the confirmation as `offered/requested-property-no-longer-transferable`
(restored 2026-11-01 after a remaining-deletion defect; failing-first race
regression tests). Canonical lift-charge arithmetic — (b) lift = one
`round(m×1.2)` charge, transfer instalment = `round(m×0.1)` — lives in
[[us-f10.3-mortgaged-transfer-l4]] (D37).

**Acceptance criteria:**
- [x] Any offer path for a mortgaged property ends player→player only; no UI
  or command sells a mortgaged deed to the Bank (FR-K4).
- [x] On execution each buyer of a mortgaged deed chooses (a) full lift
  (price + mortgage value + 10%) or (b) keep mortgaged (price + `round(m×0.1)`
  now), with the extra +10% recorded for later lift (FR-L4, D37) — one batch
  choice covering all mortgaged deeds that buyer receives, each buyer
  independently: recipient at accept, initiator at confirm, and both trade
  directions are allowed (D39/D40).
- [x] The chosen outcome is reflected in state (deed face-up and un-mortgaged,
  or face-down with a "double interest pending" marker; see
  [[us-f10.3-mortgaged-transfer-l4]]).
- [x] Every FR-L4 interest instalment is charged to the Bank; only the agreed
  price moves to the seller (D38).
- [x] A mortgage-state change between accept and confirm refuses the
  confirmation (`mortgage-state-changed`); the offer is re-composed (D41).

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
4. B picks (a) lift now → B pays £300 + mortgage value + 10% (the interest to
   the Bank) and the deed is face-up and un-mortgaged in B's hands (AC-2, AC-3).
5. Repeat with the second Site, choosing (b) keep mortgaged → B pays £300 +
   `round(m×0.1)` to the Bank, the deed stays face-down with the "double
   interest pending" marker on both tabs (AC-2, AC-3).
6. B later lifts that deed ([[us-f10.2-lift-mortgage]]) → B is charged the
   mortgage amount + 20% as one rounded charge, proving the recorded variant
   (AC-2, D37).
**Expected:** mortgaged deeds only ever move between players, and the recipient
sees — and later pays — exactly the FR-L4 pricing they chose.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-K4, FR-L4, UI-3, D37, D38.
**Status:** passed (2026-11-02)
*(2026-11-01 implementation note: amounts are computed and displayed per deed
— Σ `round(m×…)` with half-up rounding from the printed value; FR-K4 and
FR-L2 are pinned by automated tests (the Bank never takes a deed; owner-only
lift). A same-turn lift after transfer is explicitly allowed (D17).)*

### TC-F9.3.2 — Mortgaged deeds in both directions; each buyer chooses independently (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so A
owns a Site X and B owns a Site Y (different groups, both mortgagable); both
tabs with enough cash; the composer and the mortgage action
([[us-f10.1-mortgage-property]])
**Preconditions:** A has mortgaged Site X and B has mortgaged Site Y (both
face-down); note both printed mortgage values and both cash balances.
**Steps:**
1. (2 tabs) A composes: A gives Site X (B pays A £100 for it) and A requests
   B's Site Y (A pays B £250 for it) → B accepts.
2. At accept, B sees **one** L4 (a)/(b) prompt only for the deeds B receives
   (Site X) → B picks (b) keep mortgaged; nothing executes yet (D39, D40).
3. A confirms → A sees **one** L4 prompt only for Site Y → A picks (a) lift
   now; the whole trade executes in one atomic step (D39).
4. Check the state: A owns Site Y face-up; B owns Site X face-down with the
   double-interest marker (AC-2, AC-3).
5. Check the cash: A's balance changed by +£100 (the price of X) − £250 (the
   price of B's Y) − (mortgage value of Y + 10%, to the Bank); B's by +£250 −
   £100 − `round(mX×0.1)` (to the Bank) — no other interest recipient exists
   (AC-4, D38).
6. Compare both tabs → identical balances and deed states (atomicity).
**Expected:** both trade directions carry mortgaged deeds with independent,
individually-priced L4 choices inside one atomic execution.
**Proves:** AC-2, AC-3, AC-4; FR-L4, UI-3, D37–D40.
*2026-11-02 manual pass: the user ran this TC (2 tabs) and reported no defect.*

**Status:** passed (2026-11-02)

## Resolutions / notes
- *Close-out (2026-11-01, reviewer APPROVE, co-delivered with
  [[us-f10.3-mortgaged-transfer-l4]]):*
  - Recipient FR-L4 choice recorded at **accept** stage; initiator's own
    choice at **confirm** stage — one batch radio per buyer (D39/D40).
  - **(a) lift-now** charges Σ `round(m×1.1)` per received deed to the Bank
    and delivers the deed face-up.
  - **(a) on a re-traded deed that already carries the (b) marker** charges
    **`round(m×1.2)`** — the deed's marker state makes the +20% canonical
    cost (D37) the correct charge, not a fresh `round(m×1.1)`. Recorded in
    the rules-in-force context of [[us-f10.3-mortgaged-transfer-l4]] so
    [[us-f11.4-bankruptcy-to-player]] designs the inherited-marker case
    consistently.
  - **(b) keep-mortgaged** charges Σ `round(m×0.1)` per deed to the Bank now;
    the deed stays face-down with per-deed `doubleInterestPending` markers;
    later lift of a marked deed is ONE canonical charge `round(m×1.2)` (D37)
    clearing the marker, logging the `l4-double` variant.
  - **D41 race guard:** recomputed traded-mortgaged set ≠ captured
    `mortgagedAtAccept` → refuse `mortgage-state-changed`, nothing moves. A
    **restored** confirm-stage guard (failing-first race regression tests)
    refuses `offered/requested-property-no-longer-transferable` when a
    building stands on a traded group between accept and confirm (the
    remaining-deletion defect is closed).
  - **L4 budget checks mirror execution exactly:** `cash + in − out ≥ Σ
    charges` at both stages — this is the **chosen arithmetic**, not a
    reading of the D38 canon; refusal code `insufficient-cash-l4`.
  - FR-K4 pinned by tests (the Bank never takes a deed; bank settlement is
    cash-only); FR-L2 pinned (owner-only lift, no third-party payer command).
  - Composer shows the radio pair with computed amounts, disabled-with-reason
    until chosen, read-only echo in confirm mode; deed card and mortgage-lift
    panel show a "Double interest pending" badge with the state-aware
    (amount + 20%) lift price; log annexes render as follow-through lines.
  - Same-turn lift after transfer is explicitly allowed (D17).
