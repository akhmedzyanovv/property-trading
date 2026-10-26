# F4 — Buying property & auctions

Buying an unowned property at its deed price, and the mandatory immediate
auction when the landing player declines.

Traces: [[business-requirements]] FR-E1, FR-E2, UI-1 · [[decisions]] D2 ·
[[business-requirements]] A2.

Related: [[glossary]] (Auction, Bank), [[f03-turn-movement]] (landing
resolution), [[f11-debt-bankruptcy-win]] (same auction UI reused for
bankruptcy), [[f08-building-selling]] (same UI reused for stock shortage),
[[f13-game-screen]] (overlay presentation).

**Cross-story context:** every landing on an unowned property ends in an
acquisition — buy at the printed price or be auctioned (D2). The auction is one
shared component (UI-1) with three triggers: decline here, bankruptcy
proceeds ([[f11-debt-bankruptcy-win]] FR-M2) and building-stock shortage
([[f08-building-selling]] FR-J6); F4 builds it first and the other two reuse it
verbatim. An open auction holds the next roll (assumption A2, FR-D5).

## Stories

One file per story under `wiki/features/stories/`.

| Story                                    | Behaviour                                                                                                        | Status                                                                                                        | Manual check               |                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------- |
| [[us-f04.1-buy-offer]]                   | [[US-F4.1]]                                                                                                      | Landing player is offered the property at its printed price; accept debits the Bank; decline has no skip path | Done (reviewed 2026-10-25) | passed 2026-10-25 |
| [[us-f04.2-auction-on-decline\|US-F4.2]] | Immediate no-minimum auction (shared UI-1), turn-order bids, decliner may bid, auto-close on one standing bidder / zero-bid Bank retention | Done (reviewed 2026-10-26) | passed 2026-10-26 | |
