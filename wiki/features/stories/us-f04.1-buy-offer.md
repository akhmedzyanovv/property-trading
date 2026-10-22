# US-F4.1 — Buy offer at printed price

**Feature:** [[f04-buying-auctions]] · **Traces:** FR-E1, [[decisions]] D2
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f03.1-roll-and-move]] — deed data + landing
**Status:** Ready · **Manual check:** n/a

**As a** player landing on an unowned Site, Station or Utility
**I want** to be offered to buy it at its printed Title Deed price
**so that** I acquire it directly if I want it.

**Context for the architect:** the offer is a landing resolution for the
**landing player only** (FR-E1) and shows the player's current cash against
the printed price so the decision is informed. Accepting debits the price to
the **Bank** (FR-A2 — no player ever holds the Banker role) and transfers the
Title Deed to the buyer, which every peer must reflect. Declining has no
"skip" path: it opens the mandatory immediate auction (FR-E2, D2,
[[us-f04.2-auction-on-decline]]), and until that auction resolves the turn is
held (FR-D5, [[us-f03.5-turn-end-barrier]]).

**Acceptance criteria:**
- [ ] The offer appears only for the landing player and shows the current
  cash balance against the printed price.
- [ ] Accepting debits the price to the Bank and transfers the Title Deed to
  the player, visible on all peers.
- [ ] Declining triggers the mandatory auction (see US-F4.2) — no
  "skip auction" path exists (D2).

**Testing use cases:**

### TC-F4.1.1 — Buy a landed property at its printed price (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer implemented; a notepad for cash balances
**Preconditions:** both players on the board; no property owned yet; note the
printed price of the property the active player will land on.
**Steps:**
1. (2 tabs) The active player lands on an unowned Site → the buy offer opens
   on the acting tab only, showing that player's cash balance next to the
   printed price (AC-1).
2. Check the other tab → no buy offer appears there; it shows the state as
   waiting (AC-1).
3. Accept the offer → the buyer's cash decreases by exactly the printed price
   (AC-2).
4. Check ownership on both tabs → the deed now belongs to the buyer — owner
   colour/marker visible on both peers; the other player can open the deed
   read-only (AC-2).
5. Check the Bank side → the purchase money went to the Bank, not to any
   player (AC-2).
**Expected:** the landing player alone is offered the deed at its printed
price; buying is an atomic Bank debit plus a transfer everyone sees.
**Proves:** AC-1, AC-2; FR-E1, FR-A2.
**Status:** pending

### TC-F4.1.2 — Declining opens the auction; there is no skip (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer and the auction overlay ([[us-f04.2-auction-on-decline]])
**Preconditions:** the active player is about to land on an unowned property.
**Steps:**
1. (2 tabs) The active player lands on an unowned Station or Utility → the
   buy offer opens (AC-1).
2. Look for a "decline without auction"/"skip" option → none exists (AC-3).
3. Decline the offer → the auction overlay opens immediately for all players
   (AC-3).
4. Confirm the property's ownership before the auction settles → it is still
   unowned (Bank-held) until a bidder wins (AC-3).
**Expected:** declining is not an escape hatch — it always hands the property
to the immediate auction, as the full auction rule requires.
**Proves:** AC-3; FR-E1, FR-E2, D2.
**Status:** pending
