# US-F8.6 — Sell buildings only to the Bank at half price, even, any time

**Feature:** [[f08-building-selling]] · **Traces:** FR-K1, FR-K2, UI-2, [[decisions]] D7, FR-L1, FR-J5, [[glossary]] Even build / Bank
**Depends on:** [[us-f08.1-even-build-complete-group]] · [[us-f08.2-build-sell-panel-any-time]] — even-sell mirror; panel
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player needing cash
**I want** to sell buildings back to the Bank at half the printed price —
never to other players — evenly and at any time, even before mortgaging,
**so that** the selling rules are the exact mirror of building.

**Context for the architect (rules in force):** even selling mirrors FR-J2 (to
take house count from N to N−1 on a Site, every Site of the group must be at
N). Half the printed price is a refund, not a sale to another player (FR-K1).
Hotels: sold at half hotel price; when Houses are in stock, breakdown returns 4
Houses to the owner plus the refund, and when Houses are *not* in stock the
replacement is refused (FR-K2, D7). Selling must run before any Site of the
group can be mortgaged (FR-K1 with FR-L1). Selling is an "any time" action
(UI-2/NFR-5 whitelist, [[us-f08.2-build-sell-panel-any-time]]) and returns
units to the finite stock immediately ([[us-f08.4-finite-building-stock]]).
Buildings change owner only via bankruptcy
([[us-f11.4-bankruptcy-to-player]]) — never through a sale to a player.

**Acceptance criteria:**
- [x] Direct sale to another player is impossible (no sell-to-player path in
  any UI); buildings change owner only via bankruptcy ([[f11-debt-bankruptcy-win]]).
- [x] An uneven sell (breaking group evenness) is refused with a visible
  reason.
- [x] Selling is available at any time, including for non-active players and
  from Jail (same NFR-5 whitelisting as US-F8.2).
- [x] Hotel sell-back: Houses in stock → refund half hotel price + 4 Houses
  returned; no Houses in stock → refuse, with the reason shown (never a
  silent partial action).
- [x] A Site with any building cannot be mortgaged until the buildings are
  sold (FR-K1/FR-L1 interlock).

**Testing use cases:**

### TC-F8.6.1 — Even sell-back at half price, by the non-active player (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A owning a
complete group with one house on every Site; B the active player; the build &
sell panel
**Preconditions:** B's turn is active; note A's cash and the house stock
counter.
**Steps:**
1. (2 tabs) A sells one house from one Site → A receives exactly half the
   deed's printed house price, the stock counter rises by 1, and the other
   Sites still show one house (AC-3 baseline).
2. A attempts to sell a second house from that same Site while the other Sites
   remain at one house → refused with a visible even-sell reason (AC-2).
3. A sells one house from each of the other two Sites → accepted, each at half
   price (AC-2).
4. Look for any sell-to-player action in the UI (outside the trade composer,
   which cannot move buildings) → none exists; the Bank is the only buyer
   (AC-1).
5. Repeat a sell while B is still the active player → accepted, proving the
   any-time whitelist (AC-3).
6. Compare both tabs → identical cash, house counts and stock (AC-3).
**Expected:** selling is the even, half-price mirror of building, available at
any moment and never a player-to-player transaction.
**Proves:** AC-1, AC-2, AC-3; FR-K1, UI-2, NFR-5.
**Status:** passed

### TC-F8.6.2 — Hotel sell-back and the mortgage interlock (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded with
A owning a Hotel on a Site (house stock available), then a fixture with 0
houses in stock; the mortgage action ([[us-f10.1-mortgage-property]])
**Preconditions:** A owns a Hotel; houses are in stock; note A's cash and the
stock counters.
**Steps:**
1. (2 tabs) A sells the Hotel → A receives half the hotel price and 4 Houses
   (house stock falls by 4, hotel stock rises by 1) (AC-4).
2. Reset to the fixture with no Houses in stock and A owning a Hotel → attempt
   the same sell-back → refused with the "no houses in stock" reason; no
   partial refund occurs (AC-4).
3. On a Site that still holds a house, attempt to mortgage it
   ([[f10-mortgages]]) → refused with a reason pointing at selling first
   (AC-5).
4. Sell the buildings evenly (allowed by step 1's rules) → then mortgage the
   Site → accepted, with the deed shown face-down (AC-5).
**Expected:** hotel break-down is an all-or-nothing transaction, and
mortgaging is impossible until the group's buildings are gone.
**Proves:** AC-4, AC-5; FR-K2, FR-K1, FR-L1, D7.
**Status:** passed
