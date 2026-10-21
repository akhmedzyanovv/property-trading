# F3 — Turn & movement

The core loop: roll, move, doubles, GO salary, and the turn-end barrier that
the sequencer enforces.

Traces: [[business-requirements]] FR-D1–D5, NFR-3, NFR-5 · [[decisions]] D6, D9, D13 ·
[[adr-0001-network-architecture]].

Related: [[glossary]] (GO, Sequencer, Turn lock), [[f05-rent]],
[[f04-buying-auctions]] (landing resolution), [[adr-0001-network-architecture]].

## US-F3.1 — Roll two dice and move the token clockwise
Trace: FR-D1, FR-B3, NFR-3, [[decisions]] D6, [[adr-0001-network-architecture]]
Depends on: US-F2.3 ([[f02-setup-first-turn]]) · US-F2.2 — turn order + started game
Status: Ready

**As a** player whose turn it is
**I want** to roll two dice and see my token advance clockwise by the sum
**so that** movement is identical and auditable on every device.

**Acceptance criteria:**
- [ ] A roll command contains the two die results; replay derives state
  without RNG (NFR-3).
- [ ] The active token advances clockwise by the sum of 2d6.
- [ ] Two or more tokens may occupy the same space with no restriction.

## US-F3.2 — Doubles grant another roll
Trace: FR-D2, [[decisions]] D6
Depends on: US-F3.1 ([[f03-turn-movement]]) — doubles extend the roll
Status: Ready

**As a** player who rolled doubles
**I want** to roll again after the landed space is fully resolved
**so that** doubles keep my turn going, as in the physical game.

**Acceptance criteria:**
- [ ] Rolling doubles accelerates the player to another roll only *after* the
  landing space resolution completes (purchase decision, cards, etc.). Routine
  rent collection is non-blocking and does not delay the extra roll
  ([[decisions]] D9); only escalated debt can hold resolution onward.
- [ ] The extra roll keeps the same player active; other players cannot act
  in between on turn-restricted actions.

## US-F3.3 — Third consecutive doubles cancels the move and jails the player
Trace: FR-D3, FR-I2, [[decisions]] D3, D6, [[f07-taxes-free-parking-jail]]
Depends on: US-F3.2 ([[f03-turn-movement]]) — doubles counter
Status: Ready

**As a** player who has just rolled a third consecutive doubles
**I want** the third roll's movement cancelled and to be sent straight to Jail,
turn ending immediately **so that** the clarified behaviour is unambiguous.

**Rules in force:** *user clarification 2026-10-19* — the movement that the
third double would produce **never happens**. No GO salary is collected for the
jailing move (FR-I2).

**Acceptance criteria:**
- [ ] On the third consecutive doubles the token does not move from its
  current space.
- [ ] The player is placed in Jail; their turn ends immediately.
- [ ] No GO salary is paid for the jailing.
- [ ] The doubles counter resets for all players' subsequent turns.

## US-F3.4 — GO salary £200 on landing on or passing GO
Trace: FR-D4, FR-G2, [[decisions]] D6, [[glossary]] GO
Depends on: US-F3.1 ([[f03-turn-movement]]) — crossing GO is a movement outcome
Status: Ready

**As a** player moving clockwise around the board
**I want** to collect £200 each time I land on or pass GO — including when a
card advances me across it — **so that** salaries are always paid and never
forgotten (and never wrongly given).

**Rules in force:** salary is paid on landing on **or passing**
GO, including card-advancement past/across GO (FR-D4, FR-G2). It is **not**
paid when the player is sent to Jail (any cause) or moved *backwards* to an
earlier space (e.g. the cheapest brown Site).

**Acceptance criteria:**
- [ ] A clockwise move whose path crosses or stops on GO pays exactly £200
  from the Bank, once, automatically.
- [ ] A card that advances a player across or onto GO pays the salary.
- [ ] A jailing move (Go To Jail corner, Go To Jail card, third doubles) pays
  nothing.
- [ ] A backwards move (e.g. the most-down-market Site via a card) pays
  nothing.

## US-F3.5 — Turn ends only when the landing is fully resolved; next roll is refused
Trace: FR-D5, FR-F6, FR-E2, NFR-5, [[decisions]] D9, [[glossary]] Turn lock, [[adr-0001-network-architecture]]
Depends on: US-F3.2 ([[f03-turn-movement]]) / US-F3.4 — sequencer turn-barrier gate; its blockers come from successors (F4.1, F6.1, F11.1), no hard forward dep
Status: Ready

**As a** player waiting for my turn
**I want** the game to forbid the next roll until the previous player's
landing is completely resolved **so that** auctions or debt settlement can
never be skipped or raced.

**Rules in force:** *amended 2026-10-19 ([[decisions]] D9, user decision
resolving OQ2):* routine rent collection is automatic and **non-blocking** —
it no longer counts as an unresolved landing for FR-D5. *Resolved 2026-10-19
([[decisions]] D13, closing the OQ6 follow-on):* only an escalated debt —
when the payer cannot pay in full and the flow enters settlement/bankruptcy
([[f11-debt-bankruptcy-win]]) — holds the next roll until its resolution
completes; routine rent never does.

**Acceptance criteria:**
- [ ] A turn for the active player ends only after the landing space's
  blocking resolution completes: any auction, any escalated debt settlement,
  any card resolution (FR-D5, [[decisions]] D9).
- [ ] Routine automatic rent collection completes without holding the turn —
  it never triggers the FR-D5 barrier on its own (D9, FR-F6 as amended).
- [ ] A roll command arriving from the *next* player while a *blocking*
  resolution is outstanding is rejected by the engine/sequencer (turn lock,
  `command.playerId == currentPlayer`, NFR-5).
- [ ] Rejection is visible: the acting player sees their interface still
  waiting, not an error storm; no silent divergence is possible.
- [ ] Turn-blocker state (e.g. "debt pending") is derived from state on all
  peers identically.
