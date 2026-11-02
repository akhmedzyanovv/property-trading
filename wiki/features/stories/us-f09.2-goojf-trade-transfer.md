# US-F9.2 — GOOJF cards transfer via trade at an agreed price

**Feature:** [[f09-trading]] · **Traces:** FR-G5, UI-4, UI-3, FR-I3(b), [[us-f07.4-jail-exit-options]], [[us-f06.5-goojf-holdings]]
**Depends on:** [[us-f09.1-trade-offer-composer]] · [[us-f06.5-goojf-holdings]] — composer + GOOJF holdings
**Status:** Done (reviewed 2026-11-01) · **Manual check:** passed 2026-11-02

**As a** player who wants a GOOJF card
**I want** to buy another player's GOOJF card through the trade composer at a
mutually agreed price
**so that** the card changes hands exactly like the physical game (FR-G5,
FR-I3(b)); [[us-f07.4-jail-exit-options]] consumes it.

**Context for the architect (rules in force):** a GOOJF card is an ordinary
trade item in the UI-3 composer (FR-K5), priced only by mutual agreement — no
auction, no fixed price, no engine-suggested amount (FR-G5, [[decisions]] D3).
Ownership moves in the same atomic double-confirmed execution as every other
trade item ([[us-f09.1-trade-offer-composer]]). Once owned, a bought card is
indistinguishable from a drawn one and is usable from the Jail exit UI
([[us-f07.4-jail-exit-options]], UI-4); when used it returns to the bottom of
the deck it originally came from (FR-G5, [[us-f06.5-goojf-holdings]]).
Bankruptcy is the only other way a card changes hands, and there it returns to
the deck instead of passing to a player
([[us-f11.4-bankruptcy-to-player]]).

**Acceptance criteria:**
- [x] A GOOJF card may be included in a trade offer at any agreed cash price
  as part of the trade composer ([[us-f09.1-trade-offer-composer]]).
- [x] On execution the card moves from owner to buyer and is immediately
  usable by the buyer (owned GOOJF: use from the Jail exit UI, UI-4).
- [x] No auction or fixed price is imposed by the engine — only mutual
  agreement (FR-G5/D3).

**Testing use cases:**

### TC-F9.2.1 — Buy a GOOJF at a freely agreed price and use it from Jail (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; B holding a
drawn GOOJF (note which deck it came from); A in Jail; the trade composer and
the Jail turn dialog (UI-7)
**Preconditions:** A is jailed and it is A's jailed turn; B holds one GOOJF;
note both cash balances.
**Implementation-delta note (2026-11-01):** the engine-level half — trade-
acquired GOOJF usable from the Jail exit, FIFO consumption across drawn+
bought cards, and return to the ORIGINATING deck — is automated in the
extended `use-goojf.spec.ts` chain (reviewer-green 2026-11-01). Steps 1, 3 and
5 below remain the *manual UI* halves (composer rendering, jail dialog
release, no suggested price visible in the live flow).
**Steps:**
1. (2 tabs) A opens the composer from Jail and offers B £150 cash for the
   GOOJF → B sees the offer, with deck labels rendered as cataloged names
   ("Chance deck"/"Community Chest deck", never raw deck ids) and the engine
   proposing no price of its own (AC-1, AC-3).
2. B accepts, A confirms → the card joins A's hand and the £150 reaches B in
   one atomic step (AC-1) *(cash-and-card atomic move is automated
   reviewer-green)*.
3. On A's jailed turn choose Use GOOJF → A is released without paying the £50
   fine and without moving by dice (AC-2) *(FIFO + return-to-originating-deck
   is automated; this step verifies the live jail-dialog half)*.
4. Inspect the source deck → the used card sits at the bottom and later draws
   continue in the same order (AC-2) *(automated; included for the manual
   chain)*.
5. Trade the same kind of card the other way at a different agreed price →
   accepted with no fixed or suggested amount anywhere in the flow (pinned by
   automated tests at £1 and £1499) (AC-3).
**Expected:** a GOOJF is an ordinary negotiated trade item whose buyer can use
it immediately, and the spent card returns to its own deck.
**Proves:** AC-1, AC-2, AC-3; FR-G5, UI-4, FR-I3(b).
**Status:** passed (2026-11-02)

## Resolutions / notes
- *Close-out (2026-11-01, reviewer APPROVE):* GOOJF deck ids are validated as
  actually held at propose/accept/confirm (refusals
  `goojf-not-held-offered`/`goojf-not-held-requested`, duplicates refused; the
  old count-based checks were replaced). GOOJF is a free-priced ordinary trade
  item; the atomic cash+card move is confirmed; no engine-suggested price
  exists anywhere (pinned by tests at £1 and £1499). Composer renders
  cataloged deck labels ("Chance deck"/"Community Chest deck") instead of raw
  deck ids.
- *Deferred-coverage closure (2026-11-01):* this story's automated engine
  regression CLOSES the engine-level halves previously deferred to it —
  TC-F6.5.2 ([[us-f06.5-goojf-holdings]]) and TC-F7.4.2 step 3's engine half
  ([[us-f07.4-jail-exit-options]]) — via the extended `use-goojf.spec.ts`
  chain (FIFO surrender + return-to-originating-deck for a trade-acquired
  card; never weakened). The *live-composer manual* half of TC-F7.4.2 step 3
  is owned by this story's TC-F9.2.1 manual run.
