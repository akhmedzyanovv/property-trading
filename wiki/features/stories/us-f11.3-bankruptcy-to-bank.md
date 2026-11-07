# US-F11.3 — Bankruptcy to the Bank: deeds auctioned after the turn

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-M2, UI-1, UI-8, [[us-f04.2-auction-on-decline]], FR-G5, FR-M5
**Depends on:** [[us-f11.2-insolvency-wizard]] · [[us-f04.2-auction-on-decline]] · [[us-f06.5-goojf-holdings]] — bankruptcy declared; auction reuse; GOOJF → deck
**Status:** Done (reviewed 2026-11-05) · **Manual check:** passed 2026-11-07

*Status note:* the mechanics re-use the confirmed auction behaviour
([[us-f04.2-auction-on-decline]]); the entry threshold is
[[us-f11.2-insolvency-wizard]] (A1/D15, confirmed).

**As a** player
**I want** a bankrupt-to-the-Bank debtor's assets — cash and Title Deeds, minus
GOOJF cards — to pass to the Bank and each property then auctioned to the
highest bidder
**so that** the rules are followed even in elimination.

**Context for the architect (rules in force):** GOOJF cards return to the
bottom of their respective decks (FR-M2; differs from trades where they pass
player-to-player). The standard auction UI/flow is reused (UI-1; see
[[us-f04.2-auction-on-decline]] rules — no minimum, same ordering). Per UI-1, a
player eliminated during the same turn cannot win subsequent auctions. The
auctions open at the cleared moment of the current turn's resolution, not
mid-turn (UI-1/FR-M2). Elimination visibility is
[[us-f11.6-bankrupt-mesh-exit]]'s job; this story hands over to it.

**Acceptance criteria:**
- [x] All the debtor's remaining cash transfers to the Bank; all Title Deeds
  become unowned (face-up) in the Bank's custody.
- [x] Each such property is put to the standard immediate auction (UI-1) at
  the cleared moment; winners pay the Bank.
- [x] GOOJF cards in the debtor's hand return to the bottom of the correct
  deck (FR-M2).
- [x] The eliminated player's seat ends participation without a lingering UI
  that lets them act (see [[us-f11.6-bankrupt-mesh-exit]]).

**Testing use cases:**

### TC-F11.3.1 — Bank-custody deeds are auctioned in order; GOOJF returns to its deck (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so B
is bankrupt to the Bank while owning at least two deeds, some cash and one
GOOJF; the auction overlay (UI-1) and the log
**Preconditions:** B is the debtor whose forced-sale value cannot cover a Bank
debt ([[us-f11.2-insolvency-wizard]]); A and C solvent; note everyone's cash,
the GOOJF deck order and B's deed list.
**Steps:**
1. (3 tabs) B's bankruptcy resolves → all of B's cash shows as Bank-held and
   every former deed appears unowned/face-up on all tabs (AC-1).
2. Watch the auctions start → they open only once the current turn's
   resolution is cleared, then run one property at a time in the standard
   order (AC-2).
3. A bids on one property and C passes; on the last standing bidder the sale
   executes automatically → the winner pays the Bank and receives the deed
   (AC-2).
4. B's GOOJF card → it disappears from B's holdings and sits at the bottom of
   its deck; a later draw follows that order (AC-3).
5. On B's tab, look for any still-active control → none; the seat offers no
   actions (AC-4).
6. Compare the auction results and balances on all tabs → identical winners
   and amounts (AC-2, AC-4).
**Expected:** elimination by the Bank is a complete, ordered auction event set
with no lingering eliminated-seat controls.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-M2, UI-1, FR-G5.
**Status:** passed 2026-11-07
