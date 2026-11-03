# US-F8.3 — Hotel conversion returns 4 houses to stock

**Feature:** [[f08-building-selling]] · **Traces:** FR-J4, FR-J5, [[us-f08.4-finite-building-stock]], [[glossary]] House / Hotel
**Depends on:** [[us-f08.1-even-build-complete-group]] · [[us-f08.4-finite-building-stock]] — conversion + stock
**Status:** Done (reviewed 2026-11-02) · **Manual check:** passed 2026-11-03

**As a** player with a fully built Site
**I want** to convert the 4 Houses into 1 Hotel by paying the deed's hotel
price **so that** the site upgrades while its Houses return to Bank stock.

**Context for the architect (rules in force):** conversion is the only path
from 4 Houses to a Hotel: the player pays the deed's printed hotel price and
the four Houses return to the Bank's stock (FR-J4). It is subject to the same
even-build invariant as building (FR-J2, [[decisions]] D11) and to finite
stock (FR-J5, [[us-f08.4-finite-building-stock]]): a conversion is refused if
the Hotel is unavailable or the step would break group evenness. The panel and
its previews are [[us-f08.2-build-sell-panel-any-time]]; the reverse operation
(selling a Hotel back) is [[us-f08.6-sell-buildings-to-bank]].

**Acceptance criteria:**
- [x] Conversion costs the deed's hotel price, and the 4 Houses return to the
  Bank's stock (FR-J4).
- [x] The conversion respects the overall even-build and stock rules (so
  conversion is denied if Houses are unavailable/needed elsewhere or evenness
  in the group would break).

**Testing use cases:**

### TC-F8.3.1 — Convert 4 houses into a hotel and refill the house stock (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so
that A owns a complete colour group with 4 houses on every Site (even);
hotel/house stock counters visible; the build & sell panel
**Preconditions:** A owns the group with 4 houses per Site; note A's cash and
the Bank's house/hotel stock.
**Steps:**
1. (2 tabs) Note the stock counters; A selects Hotel on one 4-house Site → A
   pays the deed's printed hotel price, the Site shows a Hotel, and the house
   stock rises by 4 (AC-1).
2. Check the other Sites of the group → they remain at 4 houses, so the group
   state stays even (AC-2 baseline).
3. On a second group where a Site has fewer than 4 houses, attempt a Hotel
   conversion → it is refused/not offered, with the reason displayed (AC-2).
4. Sell the Hotel back ([[us-f08.6-sell-buildings-to-bank]]) → 4 houses return
   to A and the stock, proving the counters round-trip (AC-1).
5. Compare both tabs → identical cash, building markers and stock counters
   (AC-1).
**Expected:** a Hotel always costs the printed price, releases exactly four
houses back to the finite stock, and is refused where the rules do not allow
it.
**Proves:** AC-1, AC-2; FR-J4, FR-J5.
**Status:** passed
