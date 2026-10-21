# F8 — Building & selling to the Bank

Even building on complete colour groups, hotel conversion, finite house/hotel
stock with a shortage auction, and selling buildings back to the Bank only.

Traces: [[business-requirements]] FR-J1–J6, FR-K1, FR-K2, UI-1, UI-2, NFR-5 ·
[[decisions]] D3, D7, D10 · [[f10-mortgages]] (mortgate←build interlock).

Related: [[glossary]] (Colour group, Even build, House/Hotel, Bank),
[[f04-buying-auctions]] (shared auction UI), [[f09-trading]] (block when
buildings stand).

## US-F8.1 — Building only on a complete, unmortgaged group, evenly
Trace: FR-J1, FR-J2, FR-L1, FR-J5, [[decisions]] D3
Depends on: US-F2.1 ([[f02-setup-first-turn]]) / US-F2.2 · US-F10.1 ([[f10-mortgages]]) ‡ — deed data + Bank stock; "none mortgaged" interlock (fixture-testable earlier)
Status: Ready

**As a** player
**I want** to be able to build only on Sites of a colour group I own entirely,
only while no Site of that group is mortgaged, and only evenly **so that**
building rules are enforced without group discussion.

**Rules in force:** to add house N+1 to a Site, every Site of the group must
already have N houses (FR-J2); max 4 Houses or 1 Hotel per Site. Evenness and
limits are engine-enforced, not advisory ([[decisions]] D3 posture).

**Acceptance criteria:**
- [ ] Building is offered only when the acting player owns every Site of the
  colour group and none of them is mortgaged (FR-J1; also why FR-K3 blocks
  transfer until buildings are gone).
- [ ] An uneven build (skipping a lower count in the group) is refused with a
  visible reason, per FR-J2.
- [ ] Attempting a 5th house on a Site is refused; a full 4-house Site builds
  to a Hotel instead (FR-J2, FR-J4).

## US-F8.2 — Build/sell panel available at any time with owner-whitelisted commands
Trace: FR-J3, UI-2, NFR-5, [[adr-0001-network-architecture]], [[glossary]] Turn lock
Depends on: US-F8.1 ([[f08-building-selling]]) — panel enforces build rules
Status: Ready

**As a** player
**I want** my build & sell panel available at any moment — during my turn,
during others' turns, between turns, even from Jail — **so that** the "any
time" physical rule survives the turn-based app.

**Rules in force:** "any time" commands issued by a non-active player must
pass the turn lock by explicit whitelist: the engine validates
`command.playerId == owner of the action` for these whitelisted categories
(build/sell/trade acceptance), not merely `== current player` (UI-2, NFR-5,
[[adr-0001-network-architecture]]). Stock and cash are still checked
normally.

**Acceptance criteria:**
- [ ] The build & sell panel opens from any game state for its owner.
- [ ] Eligible colour groups are highlighted; even-build/even-sell rules and
  Bank stock counters are shown inline, before submitting.
- [ ] Cost/refund previews use the deed's printed price (house/hotel cost)
  (FR-J3).
- [ ] A build command from owner ≠ current player is accepted by the engine
  because its category is whitelisted, and is rejected for any other player
  than the legitimate owner (NFR-5, UI-2) — no one else can build on my
  sites.
- [ ] Buildable from Jail (FR-I5).

## US-F8.3 — Hotel conversion returns 4 houses to stock
Trace: FR-J4, FR-J5
Depends on: US-F8.1 ([[f08-building-selling]]) · US-F8.4 — conversion + stock
Status: Ready

**As a** player with a fully built Site
**I want** to convert the 4 Houses into 1 Hotel by paying the deed's hotel
price **so that** the site upgrades while its Houses return to Bank stock.

**Acceptance criteria:**
- [ ] Conversion costs the deed's hotel price, and the 4 Houses return to the
  Bank's stock (FR-J4).
- [ ] The conversion respects the overall even-build and stock rules (so
  conversion is denied if Houses are unavailable/needed elsewhere or evenness
  in the group would break).

## US-F8.4 — Finite house/hotel stock, wait-for-return
Trace: FR-J5, [[decisions]] D7, FR-B3
Depends on: US-F2.2 ([[f02-setup-first-turn]]) · US-F8.1 ([[f08-building-selling]]) — stock counters; refusals
Status: Ready

**As a** building player
**I want** to be refused building when the Bank's 32 House / 12 Hotel stock is
exhausted, pending returns **so that** building scarcity is real (D7).

**Acceptance criteria:**
- [ ] The Bank tracks finite stock: 32 Houses, 12 Hotels (FR-B3/D7).
- [ ] When the requested unit is not in stock the build is refused with a
  visible "stock exhausted" state, not a queue.
- [ ] Returned units (selling to Bank, hotel breakdown, bankruptcy to a
  player) re-enter the stock and immediately become available.

## US-F8.5 — Building-shortage auction of remaining stock
Trace: FR-J6, UI-1, [[decisions]] D7, D10, [[f04-buying-auctions]]
Depends on: US-F8.4 ([[f08-building-selling]]) · US-F4.2 ([[f04-buying-auctions]]) · US-F8.6 — exhausted stock; shared auction UI; scheduled after selling is stable (D7 P2)
Status: Ready

**As a** building player blocked by scarce stock
**I want** the Bank to auction the remaining Houses/Hotels to the highest
bidders — bidding starting at the lowest house/hotel price — **so that**
shortage is resolved competitively, as in the physical game (D7: implement in v1,
priority P2 after core loop + selling are stable).

**Rules in force:** bid floor = the lowest house/hotel price on any Title
Deed; flow reuses the same auction UI as property auctions (UI-1; see
[[f04-buying-auctions]] US-F4.2 rules). Priority P2 (D7) — schedule after core
loop and selling are stable. **Trigger (OQ3 resolved 2026-10-19, [[decisions]]
D10):** the auction opens **on demand**, when a player's build attempt fails
due to Bank stock — the Bank does not pre-emptively auction all remaining
stock.

**Acceptance criteria:**
- [ ] When a build attempt of a player fails due to exhausted stock, the
  shortage auction opens (on that demand) in the shared auction UI, with the
  bid floor at the lowest house/hotel price.
- [ ] No shortage auction opens while demand is satisfiable from stock (D10 —
  on demand, not prophylactic).
- [ ] Winners pay the Bank and receive the stock they won immediately.
- [ ] The trigger and bid floor are deterministic state, replay-identical on
  all peers.

## US-F8.6 — Sell buildings only to the Bank at half price, even, any time
Trace: FR-K1, FR-K2, UI-2, [[decisions]] D7, FR-L1, FR-J5
Depends on: US-F8.1 ([[f08-building-selling]]) · US-F8.2 — even-sell mirror; panel
Status: Ready

**As a** player needing cash
**I want** to sell buildings back to the Bank at half the printed price —
never to other players — evenly and at any time, even before mortgaging,
**so that** the selling rules are the exact mirror of building.

**Rules in force:** even selling mirrors FR-J2 (to take house count from N to
N−1 on a Site, every Site of the group must be at N). Half the printed price
is a refund, not a sale to another player (FR-K1). Hotels: sold at half hotel
price; when Houses are in stock, breakdown returns 4 Houses to the owner plus
the refund, and when Houses are *not* in stock the replacement is refused
(FR-K2, D7). Selling must run before any Site of the group can be mortgaged
(FR-K1 with FR-L1).

**Acceptance criteria:**
- [ ] Direct sale to another player is impossible (no sell-to-player path in
  any UI); buildings change owner only via bankruptcy ([[f11-debt-bankruptcy-win]]).
- [ ] An uneven sell (breaking group evenness) is refused with a visible
  reason.
- [ ] Selling is available at any time, including for non-active players and
  from Jail (same NFR-5 whitelisting as US-F8.2).
- [ ] Hotel sell-back: Houses in stock → refund half hotel price + 4 Houses
  returned; no Houses in stock → refuse, with the reason shown (never a
  silent partial action).
- [ ] A Site with any building cannot be mortgaged until the buildings are
  sold (FR-K1/FR-L1 interlock).
