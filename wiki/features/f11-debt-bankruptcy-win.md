# F11 — Debt settlement, bankruptcy & winning

Structured debt settlement between players and with the Bank, the insolvency
wizard, bankruptcy resolution to either creditor type, the win screen, and the
bankrupt device's clean mesh exit.

**Blockers:** none — all resolved 2026-10-19. Assumption A1 (forced-sale
valuation) is confirmed ([[decisions]] D15); OQ4 (evenness invariant, D11)
and OQ6 (escalated debt blocks the next roll, D13) are resolved.

Traces: [[business-requirements]] FR-M1–M5, FR-N1–N3, UI-5, UI-8, UI-1, FR-A1 ·
[[business-requirements]] A1 (confirmed, D15) · [[decisions]] D9 (non-blocking
rent), D11 (evenness invariant), D13 (escalated debt blocks), D15 (valuation
rule) · [[f04-buying-auctions]] (auction UI),
[[f05-rent]] (unpaid-rent entry point).

Related: [[glossary]] (Debt settlement, Forced-sale value, Bankruptcy,
Winner), [[f03-turn-movement]] US-F3.5 (turn barrier holds during debt
settlement).

## US-F11.1 — Structured debt-settlement proposals instead of promises
Trace: FR-N1, FR-N2, FR-N3, UI-5, FR-F6, [[decisions]] D3, D9, D13
Depends on: US-F5.5 ([[f05-rent]]) (entry) · US-F8.6 ([[f08-building-selling]]) · US-F3.5 ([[f03-turn-movement]]) — handover point; building-free offers; D13 roll gate
Status: Ready

**As a** debtor who cannot fully pay in cash
**I want** a structured proposal dialog (part cash + part property at agreed
values) that the creditor accepts, rejects or counters **so that** a debt is
resolved by a real transaction — never by a chat promise or a private loan.

**Rules in force:** the creditor may accept part payment in property only if
the offered Sites are building-free (FR-N1; a built group must be stripped via
[[f08-building-selling]] first or other property offered). Private loans
between players do not exist; the Bank lends only through mortgages (FR-N3,
D3). "Collect from each player" card effects render each debtor's obligation
as its own mini-settlement in this same dialog (UI-5, FR-G3).

**Acceptance criteria:**
- [ ] When a due payment exceeds the payer's cash, the structured settlement
  dialog opens for that specific debt; no free-form promise is possible.
- [ ] The debtor proffers a combination of cash and properties, each property
  valued at an amount agreed in the dialog (FR-N2).
- [ ] The creditor can accept, reject, or counter-offer; each outcome is one
  logged command and atomic (all-or-nothing).
- [ ] Sites offered in a settlement are refused if any building stands on them
  (FR-N1).
- [ ] No private-loan / IOU command exists anywhere in the game (FR-N3, D3).
- [ ] The turn barrier (FR-D5 as amended 2026-10-19, [[decisions]] D9 +
  D13) applies here only to debts escalated beyond an automatic rent debit:
  routine rent collection is non-blocking; while this settlement dialog (or
  the insolvency/bankruptcy flow that follows from it) is in progress, the
  sequencer rejects the next player's roll command (D13).

## US-F11.2 — Insolvency wizard before any bankruptcy declaration
Trace: FR-M1, UI-8, UI-5, NFR-3, [[business-requirements]] A1 (confirmed,
[[decisions]] D15), [[decisions]] D11, D13
Depends on: US-F11.1 ([[f11-debt-bankruptcy-win]]) · US-F8.6 ([[f08-building-selling]]) · US-F10.1 ([[f10-mortgages]]) — wizard; forced-sale sell/mortgage options
Status: Ready

**As a** player facing a debt I cannot pay
**I want** the app to walk me through forced-sale options (sell buildings,
mortgage properties, propose trades) and only declare me bankrupt once truly
insolvent **so that** bankruptcy is a last resort and never premature.

**Rules in force:** the debtor is presented with every asset that can cover
the debt: jail-unrestricted actions remain available to them during the
wizard ([[f07-taxes-free-parking-jail]] FR-I5). **Valuation (confirmed,
2026-10-19 → [[decisions]] D15):** forced-sale value = cash + mortgage value
of each owned property; buildings must be sold to the Bank at half price
before their owner can be declared insolvent. The insolvency threshold is the
debtor's debt against this forced-sale value. **Evenness (resolved, OQ4 →
[[decisions]] D11):** a player can never hold an uneven colour group at
rent-calculation time — evenness is an invariant, so the wizard's even-sell
steps may assert it instead of modelling a transient mid-sale state. While
the wizard (or any escalated debt flow) is in progress, the next roll is
blocked at the sequencer ([[decisions]] D13).

**Acceptance criteria:**
- [ ] Before any bankruptcy declaration, the wizard enumerates forced-sale
  options and lets the debtor execute them in place.
- [ ] The insolvency check compares the debt against the debtor's forced-sale
  value computed as: cash + mortgage value of each owned property (D15).
- [ ] Buildings are only convertible to that value by selling them to the
  Bank at half their printed price (FR-K1); the wizard never books buildings
  at full printed price (D15).
- [ ] Only when forced-sale value (per D15) cannot cover the debt is FR-M1
  bankruptcy declared, and the resolution path is chosen by creditor type
  (Bank → US-F11.3; player → US-F11.4).
- [ ] Any colour group in the debtor's holdings is even at any point the
  wizard reads or modifies buildings (evenness invariant, D11); a step that
  would break evenness is refused by the engine (FR-J2/FR-K1 mirror).
- [ ] While the wizard is open for an escalated debt, the sequencer rejects
  the next player's roll command (FR-D5, D13).

## US-F11.3 — Bankruptcy to the Bank: deeds auctioned after the turn
Trace: FR-M2, UI-1, UI-8, [[f04-buying-auctions]] US-F4.2, FR-G5
Depends on: US-F11.2 ([[f11-debt-bankruptcy-win]]) · US-F4.2 ([[f04-buying-auctions]]) · US-F6.5 ([[f06-cards]]) — bankruptcy declared; auction reuse; GOOJF → deck
Status: Ready — *the mechanics re-use the confirmed auction behaviour
([[f04-buying-auctions]] US-F4.2); the entry threshold is US-F11.2 (A1/D15,
confirmed).*

**As a** player
**I want** a bankrupt-to-the-Bank debtor's assets — cash and Title Deeds, minus
GOOJF cards — to pass to the Bank and each property then auctioned to the
highest bidder **so that** the rules are followed even in elimination.

**Rules in force:** GOOJF cards return to the bottom of their respective decks
(FR-M2; differs from trades where they pass player-to-player). The standard
auction UI/flow is reused (UI-1; see [[f04-buying-auctions]] US-F4.2 rules —
no minimum, decliner-of-nothing here but same ordering). Per UI-1, a player
eliminated during the same turn cannot win subsequent auctions.

**Acceptance criteria:**
- [ ] All the debtor's remaining cash transfers to the Bank; all Title Deeds
  become unowned (face-up) in the Bank's custody.
- [ ] Each such property is put to the standard immediate auction (UI-1) at
  the cleared moment; winners pay the Bank.
- [ ] GOOJF cards in the debtor's hand return to the bottom of the correct
  deck (FR-M2).
- [ ] The eliminated player's seat ends participation without a lingering UI
  that lets them act (see US-F11.6).

## US-F11.4 — Bankruptcy to another player: buildings to Bank, assets pass
Trace: FR-M3, FR-L4, FR-K2, FR-F5, [[glossary]] Bankruptcy
Depends on: US-F11.2 ([[f11-debt-bankruptcy-win]]) · US-F10.3 ([[f10-mortgages]]) · US-F8.4 ([[f08-building-selling]]) — lift/keep-mortgaged choices; stock accounting
Status: Ready

**As a** creditor player
**I want** to receive everything the rules give me — cash, deeds and GOOJF
cards — when my debtor goes bankrupt to me **so that** hardship resolution
works exactly the same way as the physical game, including mortgaged
transfers.

**Rules in force:** buildings of the debtor go to the Bank at half their
printed cost (the cash return follows FR-K2 mechanics). The creditor
immediately pays the 10% interest on each mortgaged property received, then
chooses per property: lift it fully (paying the mortgage amount, plus the
additional-10% where the property came under FR-L4(b)) or keep it mortgaged
([[f10-mortgages]] US-F10.3). Received GOOJF cards stay with the creditor
(differing from the Bankruptcy-to-Bank case, see
[[business-requirements]] FR-M2).

**Acceptance criteria:**
- [ ] Debtor's buildings transfer to the Bank and are credited at half printed
  cost to the settlement, then vanish to stock (FR-M3 with FR-K2 stock
  accounting).
- [ ] The creditor receives all of the debtor's cash, Title Deeds and GOOJF
  cards.
- [ ] For each mortgaged deed delivered, the creditor must immediately pay
  10%; then per deed choose lift-now (amount, or amount + extra 10% under
  the FR-L4(b) state) or keep mortgaged.
- [ ] The transfer is logged as one reproducible event set.

## US-F11.5 — Winner screen and room closure
Trace: FR-M4, FR-A1, [[f01-create-share-room]]
Depends on: US-F11.3 ([[f11-debt-bankruptcy-win]]) / US-F11.4 · US-F1.1 ([[f01-create-share-room]]) — last-standing; close room
Status: Ready

**As a** player (survivor)
**I want** the game to end as soon as I am the last non-bankrupt player, show a
winner screen, and offer to close the room **so that** there is an explicit
end, not a dangling board.

**Acceptance criteria:**
- [ ] The game ends automatically the moment exactly one player remains
  un-bankrupt (FR-M4); no further commands are handled.
- [ ] A winner screen names the winner (last standing, FR-A1) on every peer.
- [ ] The winning player is offered a close-room action; closing disconnects
  the mesh for all (v1 has no persistence beyond that, NFR-4/ADR limitation).
- [ ] If all players leave without declaring a winner, the declared
  all-tabs-closed limitation applies (no phantom game to resume).

## US-F11.6 — Bankrupt device exits the mesh without disturbing state
Trace: FR-M5, FR-M3, NFR-4, [[adr-0001-network-architecture]]
Depends on: US-F11.2 ([[f11-debt-bankruptcy-win]]) / US-F11.3 · US-F12.2 ([[f12-connection-robustness]]) — elimination; sequencer rotation
Status: Ready

**As one of** the remaining players
**I want** a bankrupt player's device to leave the mesh cleanly, with their
token removed identically from every replica **so that** elimination cannot
trigger divergence or resurrect a ghost seat.

**Acceptance criteria:**
- [ ] The bankrupt player's token and UI presence are removed from all
  peers' state consistently (FR-M5's requirement — same result everywhere).
- [ ] Their device closes its gameplay connections without any other player
  noticing a state change other than the removal itself.
- [ ] If the bankrupt device happened to hold the sequencer role, the
  rotation/continuity of [[f12-connection-robustness]] US-F12.2 kicks in with
  no visible pause.
