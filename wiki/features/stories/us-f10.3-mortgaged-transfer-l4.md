# US-F10.3 — Transferring a mortgaged property: FR-L4 pricing (incl. double-interest variant)

**Feature:** [[f10-mortgages]] · **Traces:** FR-L4, FR-K4, UI-3, FR-M3 (creditor case — [[us-f11.4-bankruptcy-to-player]]), [[us-f09.3-mortgaged-transfer-l4]], [[decisions]] D37–D41
**Depends on:** [[us-f10.1-mortgage-property]] · [[us-f09.3-mortgaged-transfer-l4]] ⇄ — mortgage + trade/creditor path, co-delivered pair
**Status:** Done (reviewed 2026-11-01) · **Manual check:** passed 2026-11-02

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

**Canonical charges ([[decisions]] D37/D38, user decisions 2026-10-30):**
under (b) the transfer-time payment is only the first interest instalment —
`round(m × 0.1)`, charged now to the **Bank** — and the later lift is **one
canonical charge of `round(m × 1.2)`** (mortgage amount + 20%), rounded once
from the printed value, never reconciled against the instalment already paid
(the split sum `round(m×1.1) + round(m×0.1)` is not a rule). Total (b)
variant interest is therefore **30% of the amount** — the user confirmed the
extra 10% deliberately stacks on the normal FR-L2 lift. Every FR-L4 interest
payment — (a) or (b), any direction — goes to the **Bank**; only the agreed
price reaches the seller (D38, FR-A2). No rounding-to-zero exists: the
smallest printed mortgage value is £30 (G1 Sites; only £75 and £175 yield
half-pounds, rounded half-up). The same canonical charge applies when a (b)
marker is inherited via bankruptcy ([[us-f11.4-bankruptcy-to-player]]) — and
likewise when a player who received a deed under [(b)] **re-trades it and the
new buyer chooses [(a) lift-now]**: the marker state makes the canonical
`round(m×1.2)` the correct charge for that lift (not a fresh
`round(m×1.1)`, and not reconciled against the earlier instalment); the
marker clears with the lift. [(a)] on a fresh unmortgaged-state deed remains
`round(m×1.1)`. Recorded 2026-11-01 so [[us-f11.4-bankruptcy-to-player]]
designs the inherited-marker case consistently.
*No timing restriction* applies to the new owner's lift after transfer — the
D17 any-time whitelist governs lift, so an immediate same-turn re-lift is
allowed (confirmed in the 2026-11-01 close-out).

**Choice shape (D39/D40):** a trade may carry mortgaged deeds in **both
directions**, and each buyer makes their own independent (a)/(b) choice — the
**recipient at accept**, the **initiator at confirm**. The choice is one
**batch choice per buyer per trade** covering every mortgaged deed that
buyer receives; each chosen-(b) deed is still marked individually.

**Stale-mortgage race (D41):** if any traded deed's mortgage state changes
between accept and confirm (e.g. the deed's owner lifts per D17), the
confirmation is **refused** as `mortgage-state-changed`; the offer must be
re-composed against the deed's new state and no balances move. Additionally,
if a **building** stands on a traded group between accept and confirm (the
transferability guard), the confirmation is refused as
`offered/requested-property-no-longer-transferable` — restored 2026-11-01
with failing-first race regression tests.

**Acceptance criteria:**
- [x] Path (a): recipient pays agreed price + mortgage value + 10% now (the
  10% interest to the Bank); deed is immediately face-up.
- [x] Path (b): recipient pays agreed price + `round(m×0.1)` now (to the Bank)
  and keeps it mortgaged; when they later lift, they pay **one canonical
  charge of `round(m×1.2)`** (i.e. amount + 20% total, one rounded charge) —
  the state must mark this variant distinctly so interest is computed
  correctly at lift time (D37).
- [x] Every FR-L4 interest payment goes to the Bank; only the agreed price
  reaches the seller (D38).
- [x] Both paths exist only player→player; the Bank never buys the deed
  (FR-K4).
- [x] Lifting a (b)-variant mortgage cannot be paid by a third player (same
  rule as FR-L2).
- [x] The (a)/(b) choice is one batch choice per buyer per trade, covering
  every mortgaged deed that buyer receives; a trade may carry mortgaged deeds
  both ways, with each buyer choosing independently (recipient at accept,
  initiator at confirm) (D39/D40).
- [x] A mortgage-state change between accept and confirm refuses the
  confirmation (`mortgage-state-changed`) with no balances moved; the offer
  must be re-composed (D41).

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
   chooses (a) lift now → B pays exactly £300 + mortgage value + 10% (the
   interest to the Bank) and the deed is face-up in B's holdings (AC-1, AC-3).
2. A offers the second mortgaged Site for an agreed £300; B chooses (b) keep
   mortgaged → B pays exactly £300 to A plus `round(m×0.1)` to the Bank and
   the deed stays face-down with the double-interest marker visible on both
   tabs (AC-2).
3. B checks the deed → it states the outstanding lift cost as amount + 20%
   (`round(m×1.2)`), not as an instalment-reconciliation figure (AC-2, D37).
4. B lifts that deed → B's cash falls by exactly the mortgage amount + 20% as
   one charge rounded once from the printed value, and the deed turns face-up
   (AC-2).
5. Search the deed, Bank and auction surfaces for any purchase of a mortgaged
   deed by the Bank → none exists (AC-4).
6. While B owns the mortgaged deed, A looks for a control to pay B's lift →
   none exists; only B's own lift control is offered (AC-5).
**Expected:** the two FR-L4 alternatives are priced exactly and remembered in
state, and a mortgaged deed never reaches the Bank or a third-party payer.
**Proves:** AC-1, AC-2, AC-4, AC-5; FR-L4, FR-K4, FR-L2, UI-3, D37, D38.
**Status:** passed (2026-11-02)

### TC-F10.3.2 — Mortgage state changes between accept and confirm → confirmation refused (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game where B owns
a mortgaged, building-free Site with cash ≥ its amount + 10% lift cost and A
has cash for an agreed price; the composer and the lift action; game state
restored or a fresh deal to continue
**Preconditions:** B's Site is mortgaged ([[us-f10.1-mortgage-property]]);
note the printed mortgage value.
**Steps:**
1. (2 tabs) A opens the composer and requests B's mortgaged Site for an agreed
   price; B accepts the request → both tabs show the pending confirmation and
   **nobody** has seen an L4 prompt for this deed yet (the choice belongs to
   A at confirm, D39).
2. On B's own tab, B lifts the mortgage (any time per D17) → B pays amount +
   10% and the deed turns face-up.
3. A tries to confirm the trade → the confirmation is refused as
   `mortgage-state-changed`: nothing executes, both cash balances are
   unchanged, no deed moved (AC-7).
4. A re-composes and confirms the same trade → the request now targets an
   unmortgaged deed; execution completes with no FR-L4 interest or choice at
   all (AC-7).
**Expected:** an executed trade can never silently re-base its FR-L4 pricing
on a post-negotiation mortgage state.
**Proves:** AC-7; FR-L4, D41, D17, UI-3.
**Status:** passed (2026-11-02)

### TC-F10.3.3 — One (a)/(b) batch choice covers all mortgaged deeds one buyer receives (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so A
owns two undeveloped Sites with different printed mortgage values, mortgaged
both ([[us-f10.1-mortgage-property]]); B with enough cash for everything
**Preconditions:** both Sites face-down under A; note both printed values and
both cash balances.
**Steps:**
1. (2 tabs) A offers both mortgaged Sites to B for an agreed price; B accepts
   → B sees **one** (a)/(b) prompt covering both deeds, with no per-deed
   choices offered anywhere (AC-6, D40).
2. B batches (b) keep-mortgaged → B pays the agreed price to A plus one
   `round(m×0.1)` instalment **per deed** to the Bank; both deeds stay
   face-down and each is individually marked with the double-interest state
   (AC-2, AC-6).
3. B lifts one of the two deeds → B is charged that deed's mortgage amount +
   20% as one rounded charge and the deed turns face-up; the other stays
   face-down with its marker (AC-2, D37).
**Expected:** the batch choice is answered once, yet every deed is priced and
marked individually under the canonical D37 arithmetic.
**Proves:** AC-6, AC-2; FR-L4, D40, D37.
**Status:** passed (2026-11-02)

## Resolutions / notes
- *Close-out (2026-11-01, reviewer APPROVE, co-delivered with
  [[us-f09.3-mortgaged-transfer-l4]]):*
  - Recipient's FR-L4 choice recorded at **accept**; initiator's at
    **confirm** — one batch radio per buyer, with computed amounts and
    disabled-with-reason until chosen; read-only echo in confirm mode.
  - Composer amounts are rounded **per deed** (Σ `round(m×…)`), half-up from
    the printed value.
  - **(a) on a re-traded deed already carrying the (b) marker charges
    `round(m×1.2)`** — the marker state makes the canonical D37 lift cost the
    correct charge; recorded in the rules-in-force context above so
    [[us-f11.4-bankruptcy-to-player]] designs the inherited-marker case
    consistently.
  - L4-budget checks **mirror execution exactly**: `cash + in − out ≥ Σ
    charges` at accept and confirm. This is the **chosen arithmetic** — not
    a reading of the D38 canon; refusal code `insufficient-cash-l4`.
  - **Restored confirm-stage building-race guard** (was remain-deleted):
    building on a traded group between accept and confirm refuses
    `offered/requested-property-no-longer-transferable`; covered by
    failing-first race regression tests alongside the D41
    `mortgage-state-changed` guard.
  - FR-K4 pinned by tests (the Bank never takes a deed; bank settlement is
    cash-only); FR-L2 pinned (owner-only lift, no third-party payer command).
  - Deed card and mortgage-lift panel show a "Double interest pending" badge
    with the state-aware (amount + 20%) lift price; log annexes render as
    follow-through lines.
  - Same-turn lift after transfer is explicitly allowed (D17).
