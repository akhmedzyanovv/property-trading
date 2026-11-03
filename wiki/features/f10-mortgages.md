# F10 — Mortgages

Mortgaging to the Bank (buildings must be sold first), lifting with 10%
interest, no rent while mortgaged, FR-L4 transfer pricing, and re-enabling
building.

Traces: [[business-requirements]] FR-L1–L5, FR-K1, FR-K4, FR-F5, FR-F2, FR-J1,
FR-J5 · [[decisions]] D3 (engine-enforced, not player-honoured), D17.

Related: [[glossary]] (Mortgage, Colour group), [[f05-rent]]
([[us-f05.4-mortgaged-no-rent]]), [[f08-building-selling]] (build/mortgage
interlock), [[f09-trading]] (L4 in trades), [[f11-debt-bankruptcy-win]]
(creditor case of FR-M3).

**Cross-story context:** the mortgage flag is the single fact other features
read: it zeroes that property's rent ([[us-f05.4-mortgaged-no-rent]], FR-F5),
freezes building and the doubled unimproved rent for its whole colour group
(FR-J1/FR-F2, [[us-f10.4-unmortgage-reenables-building]]), and changes transfer
pricing. Lift always costs the printed amount + 10%; the FR-L4(b) variant is a
**distinct state** that must survive until lift time so the further 10% is
charged exactly once ([[us-f10.3-mortgaged-transfer-l4]], co-delivered with
[[us-f09.3-mortgaged-transfer-l4]]). Mortgage and lift are owner-only "any
time" commands (UI-2/NFR-5, [[decisions]] D17) and no third party can pay a
lift (FR-L2).

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f10.1-mortgage-property\|US-F10.1]] | Mortgage at the printed value once every building on the property/group is sold; deed face-down, ownership unchanged | Done (reviewed 2026-10-27) | passed |
| [[us-f10.2-lift-mortgage\|US-F10.2]] | Lift costs exactly amount + 10%, owner-paid only; deed face-up and rent/building resume | Done (reviewed 2026-10-27) | passed |
| [[us-f10.3-mortgaged-transfer-l4\|US-F10.3]] | L4 pricing: lift-now (price + mortgage value + 10%) vs keep-mortgaged (price + 10% now, amount + 20% at lift) | Done (reviewed 2026-11-01) | passed 2026-11-02 |
| [[us-f10.4-unmortgage-reenables-building\|US-F10.4]] | Last group un-mortgage immediately restores building at full prices and doubled unimproved rent | Done (reviewed 2026-11-03) | passed 2026-11-03 |
