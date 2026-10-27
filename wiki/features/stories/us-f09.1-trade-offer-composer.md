# US-F9.1 — Trade offer composer with transferable-property guard

**Feature:** [[f09-trading]] · **Traces:** FR-K5, FR-K3, UI-3, FR-L4, UI-2, NFR-5, [[decisions]] D3, [[f08-building-selling]], [[f10-mortgages]]
**Depends on:** [[us-f08.1-even-build-complete-group]] — built-up-group transfer guard reads buildings state
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player
**I want** to compose a trade offer for any other player — cash, properties
and GOOJF cards — confirmed by both parties before executing atomically
**so that** a deal can reference what each side is actually offering and
execute with no half-steps.

**Context for the architect (rules in force):** property selection is limited
to *transferable* property per FR-K3: an undeveloped Site, Station or Utility
may always transfer; a Site belonging to a group with any buildings standing
cannot transfer until every building of that group is sold first (see
[[f08-building-selling]]). Trade initiation and acceptance are "any time"
actions, so the engine's command validation whitelists trade commands for their
legitimate owner in the same way the build & sell panel does (UI-2, NFR-5).

**Acceptance criteria:**
- [x] The composer lets either side initiate; each offer may contain any cash
  amount, any selection of properties and any selection of GOOJF cards.
- [x] Non-transferable property (a Site in a built-up group) is greyed with an
  explanatory reason (FR-K3).
- [x] Mortgaged property can be added to an offer; the composer then surfaces
  the FR-L4 mortgage-handling choice to the recipient (see
  [[us-f09.3-mortgaged-transfer-l4]]).
- [x] Execution requires explicit confirmation from both parties and is
  atomic: all-or-nothing, one logged composite command set; a rejected or
  expired offer changes nothing.
- [x] Trade acceptance during someone else's turn passes the turn-lock
  whitelist for that owner only (UI-2 / NFR-5); another player cannot accept
  or modify the offer on their behalf.

**Testing use cases:**

### TC-F9.1.1 — A cash + deed + GOOJF offer is double-confirmed and atomic (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A owning
one undeveloped Site, one already-mortgaged Site and one GOOJF card; B holding
enough cash; the trade composer (UI-3) openable from the controls bar
**Preconditions:** it is B's turn, so A is the non-active player; note both cash
balances, A's deed list and each side's GOOJF count.
**Steps:**
1. (2 tabs) A opens the composer during B's turn → the composer is reachable
   and A can select cash, a property and a GOOJF card (AC-1).
2. A sends an offer: £200 + the undeveloped Site + A's GOOJF, asking B for £50
   → B's tab shows exactly those items and nothing has transferred yet (AC-1,
   AC-4).
3. B accepts → the offer moves to "awaiting A's confirmation" and still no
   state changes on either tab (AC-4).
4. A confirms → cash moves both ways, the deed and the GOOJF card move to B in
   one step, and the log records a single composite trade event (AC-1, AC-4).
5. Reload both tabs → identical post-trade balances, holdings and the same
   single log entry (AC-4).
6. Send a second offer and reject it → nothing changes on either tab and the
   rejection is logged (AC-4).
7. Attach the mortgaged Site to a new offer → the composer marks it as
   mortgaged and B is shown the FR-L4 choice before execution (AC-3).
**Expected:** a trade only executes after both sides confirm and lands as one
all-or-nothing event — including when a mortgaged deed needs the L4 decision.
**Proves:** AC-1, AC-3, AC-4, AC-5; FR-K5, UI-3, NFR-5.
**Status:** passed 2026-10-27

### TC-F9.1.2 — Built-up group is not transferable; only the addressee can accept (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so
that A owns a complete colour group with at least one house standing; B and C
the other players; the trade composer and the build & sell panel
**Preconditions:** buildings stand in A's group; it is C's turn, so A and B are
both non-active.
**Steps:**
1. (3 tabs) A opens the composer and tries to add the built-up Site of the
   group → it is greyed/refused with a reason pointing at selling that group's
   buildings first (AC-2).
2. A adds an undeveloped property instead → accepted, proving the offer itself
   is unaffected (AC-1).
3. A sends that offer to B → C has no accept or modify control for it, while
   only B's accept control is active (AC-5).
4. B accepts → the offer awaits A's confirmation; C still cannot confirm it
   (AC-5).
5. A sells every building of the built group evenly
   ([[us-f08.6-sell-buildings-to-bank]]), then reopens the composer → the
   formerly built Site is now selectable (AC-2).
**Expected:** transferability follows the buildings state, and a trade belongs
to exactly its two parties — a third player can never act on it.
**Proves:** AC-2, AC-5; FR-K3, UI-3, NFR-5.
**Status:** passed 2026-10-27
