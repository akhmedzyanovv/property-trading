# Glossary

Domain terms for [[business-requirements]] and [[adr-0001-network-architecture]].
The working title is **"Property Trading"** ([[decisions]] D4); the trademarked
brand name of the physical game is deliberately not used.

## Board & property

- **Board** — the 40-space track players move around clockwise; fixed classic
  set (FR-B1).
- **Site** — a colour-grouped property with buildings; has Title Deed rent
  schedule, house cost, hotel cost.
- **Colour group** — 2–3 Sites of one colour; full ownership unlocks doubled
  unimproved rent (FR-F2) and building rights (FR-J1).
- **Station** — one of 4 railway-style properties; rent scales with the
  landlord's total Station count (FR-F4).
- **Utility** — one of 2 settable services; rent = multiple of the last dice
  roll that moved the payer onto it (FR-F3, [[decisions]] D8).
- **Title Deed** — card representing ownership of a property; shows price,
  rents, mortgage value, building costs.
- **GO** — the start corner; salary £200 on landing on, passing, or being
  card-advanced across; never on jailing/backwards moves (FR-D4).
- **Free Parking** — corner with no effect; all transactions still allowed
  (FR-I1). Strict rules, no jackpot ([[decisions]] D3).
- **Jail / Just Visiting** — corner: imprisonment for the three defined causes;
  otherwise a harmless visiting stop (FR-I2, FR-I6).

## Cards

- **Chance / Community Chest** — the two 16-card decks drawn on their spaces
  and resolved fully before returning to the bottom (FR-G1).
- **GOOJF (Get Out Of Jail Free)** — card kept by the owner until used or sold
  at an agreed price (FR-G5); personalised decks per game via seed.

## Economy

- **Bank** — system-managed institution (no human Banker, FR-A2): holds deeds,
  buildings, stock; pays salaries; collects taxes/fines; runs auctions and
  mortgages.
- **Rent** — payment from a landing player to a property owner per the Title
  Deed; engine-computed and enforced (FR-F6).
- **Auction** — sale of a property to the highest bidder, no price floor,
  anyone (incl. the decliner) may bid (FR-E2, UI-1).
- **Mortgage** — pawn a property to the Bank for its mortgage value (buildings
  sold first); no rent while mortgaged; lifting costs amount + 10%
  (FR-L1, FR-L2).
- **Even build / even sell** — house counts across a colour group may differ by
  at most the rule set's increment at any moment (FR-J2, FR-K1).
- **House / Hotel** — improvements, from finite stock of 32 / 12
  (FR-B3, FR-J5).
- **Trade** — structured player-to-player exchange of cash, properties and
  GOOJF cards (FR-K5, UI-3).
- **Debt settlement** — part-cash + part-property resolution of a debt at
  agreed values; only building-free Sites (FR-N1, UI-5).
- **Forced-sale value** — asset valuation (cash + mortgage values, after
  building sell-off) used for the insolvency check. *Confirmed 2026-10-19
  ([[decisions]] D15; was Assumption A1).*
- **Bankruptcy** — state of a player whose debts exceed their forced-sale
  value; all assets resolve to the creditor (Bank or player) (FR-M1…M3).
- **Winner** — the last player not bankrupt (FR-M4).

## Sync / engine (ADR-0001)

- **Command log** — append-only list of game commands every peer replicates;
  `state = commands.reduce(applyCommand, initial)` (NFR-2).
- **Deterministic rules engine** — framework-free TS module
  `(state, command) → state`, identical on all peers; no RNG at replay (NFR-3).
- **Sequencer** — the peer currently stamping sequence numbers; rotates on
  loss; never the sole state owner.
- **Turn lock** — only check enforced in v1: a command's `playerId` must match
  the current player (plus whitelisted any-time actions, UI-2) (NFR-5).
- **Snapshot / checkpoint** — periodic state capture (~100 commands) held by
  its creator, used for resume (NFR-4).
- **Topic / room** — the share-link URL path is the room identity; no registry.
