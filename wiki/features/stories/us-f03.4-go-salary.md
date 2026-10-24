# US-F3.4 — GO salary £200 on landing on or passing GO

**Feature:** [[f03-turn-movement]] · **Traces:** FR-D4, FR-G2, [[decisions]] D6, [[glossary]] GO
**Depends on:** [[us-f03.1-roll-and-move]] — crossing GO is a movement outcome
**Status:** Done (reviewed 2026-10-24) · **Manual check:** pending

**As a** player moving clockwise around the board
**I want** to collect £200 each time I land on or pass GO — including when a
card advances me across it — **so that** salaries are always paid and never
forgotten (and never wrongly given).

**Context for the architect (rules in force):** salary is paid on landing on
**or passing** GO, including card-advancement past/across GO (FR-D4, FR-G2).
It is **not** paid when the player is sent to Jail (any cause) or moved
*backwards* to an earlier space (e.g. the cheapest brown Site). The payer is
the Bank (£200, FR-D4). Card-driven crossing is [[f06-cards]] FR-G2 work, but
the salary rule is owned here.

**Acceptance criteria:**
- [ ] A clockwise move whose path crosses or stops on GO pays exactly £200
  from the Bank, once, automatically.
- [ ] A card that advances a player across or onto GO pays the salary.
- [ ] A jailing move (Go To Jail corner, Go To Jail card, third doubles) pays
  nothing.
- [ ] A backwards move (e.g. the most-down-market Site via a card) pays
  nothing.

**Testing use cases:**

### TC-F3.4.1 — Passing and landing on GO pay £200 exactly once (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game
**Preconditions:** both tokens in play; a notepad for cash balances.
**Steps:**
1. (2 tabs) Roll until the active token sits on a space just before GO (last
   spaces of the lap) → note the cash balance (setup).
2. Roll a total that carries the token past GO → the balance increases by
   exactly £200, once (AC-1).
3. Read the log → a single GO-salary entry, paid by the Bank (AC-1).
4. On a later lap, roll a total that lands exactly on GO → again exactly £200,
   once — no double credit for "landing and passing" (AC-1).
5. Check the other player's balance → unchanged; the salary did not come from
   a player (AC-1).
**Expected:** every clockwise crossing or landing on GO credits exactly one
£200 salary from the Bank.
**Proves:** AC-1; FR-D4.
**Status:** pending — automated halves green (unit-tested at engine level, `go-salary.spec.ts` + `turn-roll.spec.ts`); manual two-tab steps not yet run by user; awaits no blocking story.

### TC-F3.4.2 — No salary when jailed or moved backwards; salary on a card advance
**Kind:** manual · **Needs:** two tabs in one room; [[f06-cards]] (card
advances, Go-To-Jail card, backward move card) and
[[f07-taxes-free-parking-jail]] (jail) implemented
**Preconditions:** a started game; note the cash balance before each move.
**Steps:**
1. (2 tabs) Land on the Go-To-Jail corner → the token goes to Jail and the
   balance is unchanged (AC-3).
2. On a later lap draw a Go-To-Jail card → the token goes to Jail and the
   balance is unchanged (AC-3).
3. Roll a third consecutive doubles → jailed, balance unchanged (AC-3).
4. Draw a card that moves the token backwards (e.g. back three spaces) → the
   balance is unchanged (AC-4).
5. Draw a card that advances the token across or onto GO → the balance
   increases by exactly £200 (AC-2).
**Expected:** salary follows actual clockwise progress only — never a jailing
or backwards move, always a card advance across GO.
**Proves:** AC-2, AC-3, AC-4; FR-D4, FR-G2, [[glossary]] GO.
**Status:** pending — automated halves green (unit-tested at engine level); steps 1–3 need [[f07-taxes-free-parking-jail]] (jail) and steps 4–6 need [[f06-cards]] (card advances / Go-To-Jail card / backwards move card) before the user can run them.
