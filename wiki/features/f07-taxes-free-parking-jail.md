# F7 — Taxes, Free Parking & Jail

Tax spaces, the no-effect Free Parking, the three Jail causes, the three Jail
exits, the auto-fine after three failed roll turns, and Just Visiting.

Traces: [[business-requirements]] FR-H1, FR-I1–I6, UI-7 · [[decisions]] D3,
D13, D18 ·
[[us-f03.3-third-doubles-jail]] (third-doubles jailing), [[f06-cards]] (Go To
Jail card, GOOJF), [[f09-trading]] (buying GOOJF).

Related: [[glossary]] (Free Parking, Jail / Just Visiting, GOOJF).

**Cross-story context:** the three jailing causes are split by origin — the
third-doubles cause in [[us-f03.3-third-doubles-jail]], the Go To Jail card in
[[us-f06.4-go-to-jail-card]], and the cause closure in
[[us-f07.3-three-jail-causes]] — and every cause ends the turn with no GO
salary (FR-I2). All exits, the auto-fine and Just Visiting are observable
through the UI-7 jail dialog presented on the [[f13-game-screen]]; the FR-I5
transaction rights depend on the UI-2/NFR-5 any-time whitelist shared with
[[f08-building-selling]] and [[f09-trading]]. An unpayable fine escalates into
[[f11-debt-bankruptcy-win]] machinery and inherits the D13 roll gate.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f07.1-tax-spaces\|US-F7.1]] | Income/Luxury Tax debit their fixed amounts to the Bank; unpayable tax escalates and holds the roll | Done (reviewed 2026-10-30) | passed 2026-10-30 |
| [[us-f07.2-free-parking-no-effect\|US-F7.2]] | Free Parking moves no money; all transactions stay available; no jackpot or toggle | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f07.3-three-jail-causes\|US-F7.3]] | Exactly three jailing causes, each ending the turn with no salary; nothing else jails | Done (reviewed 2026-10-27) | passed 2026-10-27 |
| [[us-f07.4-jail-exit-options\|US-F7.4]] | Each jailed turn offers exactly pay £50 / use GOOJF / roll doubles | Done (reviewed 2026-10-30) | passed 2026-10-30 |
| [[us-f07.5-auto-fine-after-three-turns\|US-F7.5]] | Third failed double roll auto-charges £50 and moves the token; unpaid fine escalates | Done (reviewed 2026-10-30) | passed 2026-10-30 |
| [[us-f07.6-jail-privileges-visiting\|US-F7.6]] | Full transaction rights from Jail; Just Visiting has no penalty or rent | Ready | n/a |
