# F9 — Trading between players

Player-to-player trades composed of cash, properties and GOOJF cards — atomic
and double-confirmed — including the special handling of mortgaged property in
a trade.

Traces: [[business-requirements]] FR-K3–K5, UI-3, UI-4, FR-L4, FR-K4, FR-G5 ·
[[decisions]] D3 (engine-enforced).

Related: [[glossary]] (Trade, GOOJF, Mortgage), [[f08-building-selling]]
(transfer lock while buildings stand), [[f10-mortgages]] (L4 transfer
pricing), [[f11-debt-bankruptcy-win]] (settlements are not trades; UI-5).

## US-F9.1 — Trade offer composer with transferable-property guard
Trace: FR-K5, FR-K3, UI-3, FR-L4
Depends on: US-F8.1 ([[f08-building-selling]]) — built-up-group transfer guard reads buildings state
Status: Ready

**As a** player
**I want** to compose a trade offer for any other player — cash, properties
and GOOJF cards — confirmed by both parties before executing atomically
**so that** a deal can reference what each side is actually offering and
execute with no half-steps.

**Rules in force:** property selection is limited to *transferable* property
per FR-K3: an undeveloped Site, Station or Utility may always transfer; a Site
belonging to a group with any buildings standing cannot transfer until every
building of that group is sold first (see [[f08-building-selling]]). Trade
initiation and acceptance are "any time" actions, so the engine's command
validation whitelists trade commands for their legitimate owner in the same
way the build & sell panel does (UI-2, NFR-5).

**Acceptance criteria:**
- [ ] The composer lets either side initiate; each offer may contain any cash
  amount, any selection of properties and any selection of GOOJF cards.
- [ ] Non-transferable property (a Site in a built-up group) is greyed with an
  explanatory reason (FR-K3).
- [ ] Mortgaged property can be added to an offer; the composer then surfaces
  the FR-L4 mortgage-handling choice to the recipient (see US-F9.3).
- [ ] Execution requires explicit confirmation from both parties and is
  atomic: all-or-nothing, one logged composite command set; a rejected or
  expired offer changes nothing.
- [ ] Trade acceptance during someone else's turn passes the turn-lock
  whitelist for that owner only (UI-2 / NFR-5); another player cannot accept
  or modify the offer on their behalf.

## US-F9.2 — GOOJF cards transfer via trade at an agreed price
Trace: FR-G5, UI-4, UI-3, [[f07-taxes-free-parking-jail]] US-F7.4, [[f06-cards]] US-F6.5
Depends on: US-F9.1 ([[f09-trading]]) · US-F6.5 ([[f06-cards]]) — composer + GOOJF holdings
Status: Ready

**As a** player who wants a GOOJF card
**I want** to buy another player's GOOJF card through the trade composer at a
mutually agreed price **so that** the card changes hands exactly like the
physical game (FR-G5, FR-I3(b)); [[f07-taxes-free-parking-jail]] US-F7.4 consumes it.

**Acceptance criteria:**
- [ ] A GOOJF card may be included in a trade offer at any agreed cash price
  as part of the [[f09-trading]]/US-F9.1 composer.
- [ ] On execution the card moves from owner to buyer and is immediately
  usable by the buyer (owned GOOJF: use from the Jail exit UI, UI-4).
- [ ] No auction or fixed price is imposed by the engine — only mutual
  agreement (FR-G5/D3).

## US-F9.3 — Mortgaged property can be transferred only to another player, never sold to the Bank; L4 pricing
Trace: FR-K4, FR-L4, UI-3, [[f10-mortgages]], [[business-requirements]] FR-M3 (creditor case)
Depends on: US-F9.1 ([[f09-trading]]) · US-F10.3 ([[f10-mortgages]]) ⇄ — L4 choice prompt ⇄ L4 state, co-delivered pair
Status: Ready

**As a** trading player receiving a mortgaged property
**I want** to be presented with the two FR-L4 options immediately — lift it now
for the agreed price + mortgage value + 10%, or take it over mortgaged for the
agreed price + 10% now and owe a further +10% at later lifting **so that** the
documented rules are enforced exactly.

**Rules in force:** FR-K4 — a mortgaged property may transfer only to another
player, never to the Bank (in trade, settlement, or otherwise). FR-L4
pricing option (b) sets a state that later lifting costs the mortgage amount
plus the *further additional* 10%; this is tracked in [[f10-mortgages]].

**Acceptance criteria:**
- [ ] Any offer path for a mortgaged property ends player→player only; no UI
  or command sells a mortgaged deed to the Bank (FR-K4).
- [ ] On execution the recipient chooses (a) full lift (price + mortgage
  value + 10%) or (b) keep mortgaged (price + 10% now), with the extra
  +10% recorded for later lift (FR-L4).
- [ ] The chosen outcome is reflected in state (deed face-up and un-mortgaged,
  or face-down with a "double interest pending" marker; see
  [[f10-mortgages]] US-F10.3).
