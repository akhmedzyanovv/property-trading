# F8 — Building & selling to the Bank

Even building on complete colour groups, hotel conversion, finite house/hotel
stock with a shortage auction, and selling buildings back to the Bank only.

Traces: [[business-requirements]] FR-J1–J6, FR-K1, FR-K2, UI-1, UI-2, NFR-5 ·
[[decisions]] D3, D7, D10, D11 · [[f10-mortgages]] (mortgage←build interlock).

Related: [[glossary]] (Colour group, Even build, House/Hotel, Bank),
[[f04-buying-auctions]] (shared auction UI), [[f09-trading]] (block when
buildings stand).

**Cross-story context:** even building is a hard invariant (FR-J2,
[[decisions]] D11), so no story may leave a colour group uneven and every
build/sell/convert path must preserve it. The Bank's finite 32-house / 12-hotel
stock is one shared counter read by building, conversion, selling and
bankruptcy accounting ([[us-f11.4-bankruptcy-to-player]]). The shortage
auction reuses the F4 auction UI verbatim
([[us-f04.2-auction-on-decline]]). "Any time" commands from non-active players
(build, sell — and mortgage/lift per D17) pass the turn lock through the
UI-2/NFR-5 whitelist.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f08.1-even-build-complete-group\|US-F8.1]] | Build only on a fully owned, unmortgaged group; refuse uneven builds and a 5th house | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f08.2-build-sell-panel-any-time\|US-F8.2]] | Panel at any time, from Jail, with inline rules/stock/previews; owner-whitelisted commands | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f08.3-hotel-conversion\|US-F8.3]] | 4 houses → 1 hotel at the printed hotel price, returning 4 houses to stock | Done (reviewed 2026-11-02) | passed 2026-11-03 |
| [[us-f08.4-finite-building-stock\|US-F8.4]] | 32 houses / 12 hotels; exhausted stock refuses building; returns are immediately available | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f08.5-shortage-auction\|US-F8.5]] | Failed build on exhausted stock opens the shared auction at the lowest house/hotel price (P2) | Done (reviewed 2026-11-03) | passed 2026-11-05 |
| [[us-f08.6-sell-buildings-to-bank\|US-F8.6]] | Sell only to the Bank at half price, evenly, any time; hotel break-down and mortgage interlock | Done (reviewed 2026-10-27) | passed 2026-10-27 |
