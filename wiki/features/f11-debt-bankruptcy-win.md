# F11 — Debt settlement, bankruptcy & winning

Structured debt settlement between players and with the Bank, the insolvency
wizard, bankruptcy resolution to either creditor type, the win screen, and the
bankrupt device's clean mesh exit.

Traces: [[business-requirements]] FR-M1–M5, FR-N1–N3, UI-5, UI-8, UI-1, FR-A1 ·
[[business-requirements]] A1 (confirmed, [[decisions]] D15) · [[decisions]] D9
(non-blocking rent), D11 (evenness invariant), D13 (escalated debt blocks),
D15 (valuation rule) · [[f04-buying-auctions]] (auction UI),
[[f05-rent]] (unpaid-rent entry point).

Related: [[glossary]] (Debt settlement, Forced-sale value, Bankruptcy,
Winner), [[f03-turn-movement]] ([[us-f03.5-turn-end-barrier]] — turn barrier
holds during debt settlement).

**Cross-story context:** one settlement machinery serves every unpayable debt —
rent ([[us-f05.5-auto-rent-collection]]), card collections, taxes and fines all
hand over to [[us-f11.1-structured-debt-settlement]], and a debt no settlement
can clear enters the [[us-f11.2-insolvency-wizard]]. The D9/D13 split is the
spine: routine auto-collection never blocks, while **any escalated debt** holds
the next roll until its resolution — settlement, insolvency or bankruptcy —
completes, enforced by [[us-f03.5-turn-end-barrier]]. Bankruptcy then branches
by creditor type ([[us-f11.3-bankruptcy-to-bank]] vs
[[us-f11.4-bankruptcy-to-player]]), ends in the winner screen
([[us-f11.5-winner-screen]]) and requires the clean device exit of
[[us-f11.6-bankrupt-mesh-exit]]. Valuation is D15 (cash + mortgage values,
buildings sold to the Bank at half price first) and evenness is the D11
invariant. **Blockers: none** — A1 is confirmed (D15) and OQ4/OQ6 are resolved
(D11/D13), so the feature is `Ready`.

## Stories

One file per story under `wiki/features/stories/`.

| Story                                             | Behaviour                                                                                                                            | Status                     | Manual check      |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- | ----------------- |
| [[us-f11.1-structured-debt-settlement\|US-F11.1]] | Unpayable debt opens a structured part-cash/part-property dialog (accept/reject/counter, atomic); escalated debt holds the next roll | Done (reviewed 2026-10-27) | passed 2026-10-28 |
| [[us-f11.2-insolvency-wizard\|US-F11.2]]          | Wizard enumerates sell/mortgage/trade options; bankruptcy only when D15 forced-sale value cannot cover the debt; evenness asserted   | Done (reviewed 2026-11-03) | passed 2026-11-03 |
| [[us-f11.3-bankruptcy-to-bank\|US-F11.3]]         | Cash + deeds to the Bank, each deed auctioned at the cleared moment; GOOJF returns to its deck; seat ends participation              | Ready                      | n/a               |
| [[us-f11.4-bankruptcy-to-player\|US-F11.4]]       | Buildings to the Bank at half cost, cash/deeds/GOOJF to the creditor; 10% per mortgaged deed, then lift or keep; one event set       | Ready                      | n/a               |
| [[us-f11.5-winner-screen\|US-F11.5]]              | Game ends at the last un-bankrupt player; winner named on every peer; winner may close the room (no resume)                          | Ready                      | n/a               |
| [[us-f11.6-bankrupt-mesh-exit\|US-F11.6]]         | Bankrupt token removed identically everywhere; device leaves without state disruption, sequencer rotation takes over                 | Ready                      | n/a               |
