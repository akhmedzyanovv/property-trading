# F9 — Trading between players

Player-to-player trades composed of cash, properties and GOOJF cards — atomic
and double-confirmed — including the special handling of mortgaged property in
a trade.

Traces: [[business-requirements]] FR-K3–K5, UI-3, UI-4, FR-L4, FR-K4, FR-G5 ·
[[decisions]] D3 (engine-enforced).

Related: [[glossary]] (Trade, GOOJF, Mortgage), [[f08-building-selling]]
(transfer lock while buildings stand), [[f10-mortgages]] (L4 transfer
pricing), [[f11-debt-bankruptcy-win]] (settlements are not trades; UI-5).

**Cross-story context:** every trade is one atomic, double-confirmed command set
(FR-K5, UI-3), and two rules cut across all three stories. **Transferability**
(FR-K3) is decided by buildings state owned by F8: a Site of a group with any
building standing is refused until every building of that group is sold
([[us-f08.1-even-build-complete-group]], [[us-f08.6-sell-buildings-to-bank]]).
**Mortgaged deeds never reach the Bank** (FR-K4): their pricing state lives in
the co-delivered pair [[us-f09.3-mortgaged-transfer-l4]] ⇄
[[us-f10.3-mortgaged-transfer-l4]]. Trade initiation and acceptance are
"any time" commands whitelisted for their owner only (UI-2/NFR-5, D17). A
GOOJF card traded here behaves exactly like a drawn one and is consumed by
[[us-f07.4-jail-exit-options]] (FR-G5).

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f09.1-trade-offer-composer\|US-F9.1]] | Composer for cash/property/GOOJF offers; built-up-group guard; double-confirmed atomic execution | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f09.2-goojf-trade-transfer\|US-F9.2]] | GOOJF sold at a mutually agreed price and immediately usable by the buyer | Done (reviewed 2026-11-01) | passed 2026-11-02 |
| [[us-f09.3-mortgaged-transfer-l4\|US-F9.3]] | Mortgaged deeds transfer player→player only, with the L4 lift-now / keep-mortgaged choice | Done (reviewed 2026-11-01) | passed 2026-11-02 |
