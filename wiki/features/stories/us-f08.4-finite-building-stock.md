# US-F8.4 — Finite house/hotel stock, wait-for-return

**Feature:** [[f08-building-selling]] · **Traces:** FR-J5, FR-B3, [[decisions]] D7, [[us-f08.2-build-sell-panel-any-time]], [[glossary]] House / Hotel
**Depends on:** [[us-f02.2-start-game]] · [[us-f08.1-even-build-complete-group]] — stock counters; refusals
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** building player
**I want** to be refused building when the Bank's 32 House / 12 Hotel stock is
exhausted, pending returns **so that** building scarcity is real (D7).

**Context for the architect (rules in force):** the Bank holds a finite
32 Houses / 12 Hotels from the initial state (FR-B3, [[decisions]] D7); stock
is shared by every player and by every sink/source: building consumes, hotel
conversion returns 4 ([[us-f08.3-hotel-conversion]]), selling returns units
([[us-f08.6-sell-buildings-to-bank]]), bankruptcy accounting returns or
redistributes them ([[us-f11.4-bankruptcy-to-player]]). A build that cannot
be satisfied is refused with a visible "stock exhausted" state — never queued
and never partially executed (FR-J5). The counters are shown inline in the
panel (UI-2, [[us-f08.2-build-sell-panel-any-time]]). The shortage-auction
escalation is a separate story ([[us-f08.5-shortage-auction]], D7 P2, D10).

**Acceptance criteria:**
- [x] The Bank tracks finite stock: 32 Houses, 12 Hotels (FR-B3/D7).
- [x] When the requested unit is not in stock the build is refused with a
  visible "stock exhausted" state, not a queue.
- [x] Returned units (selling to Bank, hotel breakdown, bankruptcy to a
  player) re-enter the stock and immediately become available.

**Testing use cases:**

### TC-F8.4.1 — Exhausted stock refuses the build; a return frees it at once (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with a
fixture where all 32 Houses are already in play (and a second fixture with all
12 Hotels in play); the build & sell panel; a player able to sell a house back
**Preconditions:** the Bank's house stock is 0; A owns a complete group with a
legal next build; B owns at least one house.
**Steps:**
1. (2 tabs) Open A's build panel → the house stock counter reads 0 and the
   attempted build shows a visible "stock exhausted" state (AC-2).
2. Submit the build → it is refused with that reason; no queued build appears
   and no cash is taken (AC-2).
3. B sells one house to the Bank ([[us-f08.6-sell-buildings-to-bank]]) → the
   stock counter rises to 1 immediately, visible on both tabs (AC-3).
4. A builds immediately in the same turn → the build succeeds and consumes the
   returned house (AC-3).
5. Switch to the fixture with all 12 Hotels in play and attempt a Hotel
   conversion → refused with the same visible stock state (AC-1, AC-2).
**Expected:** scarcity is real and immediate in both directions — no phantom
stock, no queue, and a returned unit is usable the moment it returns.
**Proves:** AC-1, AC-2, AC-3; FR-J5, FR-B3, D7.
**Status:** passed
