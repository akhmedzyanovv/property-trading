# US-F8.5 — Building-shortage auction of remaining stock

**Feature:** [[f08-building-selling]] · **Traces:** FR-J6, UI-1, [[decisions]] D7, D10, [[us-f04.2-auction-on-decline]], [[us-f08.4-finite-building-stock]]
**Depends on:** [[us-f08.4-finite-building-stock]] · [[us-f04.2-auction-on-decline]] · [[us-f08.6-sell-buildings-to-bank]] — exhausted stock; shared auction UI; scheduled after selling is stable (D7 P2)
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-05

**As a** building player blocked by scarce stock
**I want** the Bank to auction the remaining Houses/Hotels to the highest
bidders — bidding starting at the lowest house/hotel price — **so that**
shortage is resolved competitively, as in the physical game (D7: implement in
v1, priority P2 after core loop + selling are stable).

**Context for the architect (rules in force):** bid floor = the lowest
house/hotel price on any Title Deed; flow reuses the same auction UI as
property auctions (UI-1; see [[us-f04.2-auction-on-decline]] rules). Priority
P2 (D7) — schedule after core loop and selling are stable. **Trigger (OQ3
resolved 2026-10-19, [[decisions]] D10):** the auction opens **on demand**, when
a player's build attempt fails due to Bank stock — the Bank does not
pre-emptively auction all remaining stock. The trigger and the bid floor are
derived from deterministic state, so every peer opens the same auction with the
same floor (NFR-3, [[adr-0001-network-architecture]]).

**Acceptance criteria:**
- [x] When a build attempt of a player fails due to exhausted stock, the
  shortage auction opens (on that demand) in the shared auction UI, with the
  bid floor at the lowest house/hotel price.
- [x] No shortage auction opens while demand is satisfiable from stock (D10 —
  on demand, not prophylactic).
- [x] Winners pay the Bank and receive the stock they won immediately.
- [x] The trigger and bid floor are deterministic state, replay-identical on
  all peers.

**Testing use cases:**

### TC-F8.5.1 — A failed build opens the shortage auction at the bid floor (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with a
fixture that can set house stock to 0; the shared auction overlay
([[us-f04.2-auction-on-decline]]); a buildable group for A and cash for B
**Preconditions:** stock initially available; A owns a legal build target.
**Steps:**
1. (2 tabs) While stock is available, A builds → the build completes and no
   auction opens (AC-2).
2. Set the fixture to 0 remaining houses (all 32 in play) → A attempts a
   build → the shortage auction opens on both tabs in the shared auction UI
   (AC-1).
3. Read the opening floor → it equals the lowest house/hotel price printed on
   any Title Deed (AC-1).
4. B bids above the floor → B is shown as highest bidder on both tabs
   (AC-1 baseline).
5. A passes → B is the last standing bidder, so B pays the Bank and receives
   the stock unit immediately (AC-3).
6. B builds with the won unit in the same turn → the build succeeds (AC-3).
7. Reload a tab → the same auction trigger, floor and result replay
   identically (AC-4).
**Expected:** shortage is auctioned only on demand, at a deterministic floor,
with immediate transfer of the won stock to the winner.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-J6, UI-1, D7, D10.
**Status:** passed 2026-11-05

**Resolutions / notes:**
- *OQ3 resolved 2026-10-19* (user answer): the shortage auction triggers on
  demand when a build fails for lack of stock — recorded as
  [[decisions]] D10; the Bank never auctions remaining stock pre-emptively.
- *Priority:* P2 per [[decisions]] D7 — schedule after the core loop and
  selling are stable (see the wave table in [[features]]).
