# Decisions

Requirement decisions and their rationale. Architectural choices are recorded as ADRs.

| Date | Decision | Reference |
|---|---|---|
| 2026-10-19 | Network architecture: WebRTC P2P, command log + turn lock, rotating sequencer; Share-API invite links; cheating not validated (v1) | [[adr-0001-network-architecture]] |
| 2026-10-19 | Standard game only in v1; Short Game and Time Limit Game deferred | [[business-requirements]] D1 |
| 2026-10-19 | Full auction rule implemented (declined property → immediate auction; decliner may bid) | [[business-requirements]] D2 |
| 2026-10-19 | Strict classic rules only: no house-rule toggles in v1 | [[business-requirements]] D3 |
| 2026-10-19 | Neutral working title "Property Trading"; no trademarked brand name as product name; rule text paraphrased | [[business-requirements]] D4 |
| 2026-10-19 | Fixed classic board; board content is static domain data | [[business-requirements]] D5 |
| 2026-10-19 | Deck orders fixed per game via a seed recorded in the initial state | [[business-requirements]] D6 |
| 2026-10-19 | Finite house/hotel stock honoured; building-shortage auction implemented in v1 at priority P2 | [[business-requirements]] D7 |

## Decision log — requirements session, 2026-10-19

Answers given by the user via structured Q&A on 2026-10-19. Ids D1–D7 are
referenced from [[business-requirements]].

- **D1 — Standard game only.** v1 implements only the standard game. Short
  Game and Time Limit Game are moved to the deferred-variants backlog.
  *Rationale:* smaller, well-defined scope; variants can be layered later.
- **D2 — Full auction rule.** A property the landing player declines to buy is
  immediately auctioned to the highest bidder — no price floor, and the
  declining player may bid. No simplified "skip auction" option.
  *Rationale:* the rule set's auction rule materially changes play; the user
  wants parity with the physical game.
- **D3 — Strict classic rules.** No configurable house-rule toggles (e.g.
  Free Parking jackpot, double GO salary, private loans). Rules are implemented
  exactly as the rule set states, and exceptions (such as "transactions are
  still possible on Free Parking") are explicit requirements.
  *Rationale:* reduces validation surface in the deterministic engine; keeps v1
  testable; the team can revisit toggles post-v1.
- **D4 — Naming & IP posture.** Working title "Property Trading"; the
  trademarked brand name must never be used as the product name, and the
  copyrighted rule prose must be paraphrased, never quoted. *Rationale:* the
  brand is a registered trademark and the rule text is copyrighted; mechanics
  themselves are not protected.
- **D5 — Fixed classic board.** Exactly one board matching the rule set: 40
  spaces, classic UK set with £1,500 starting cash, £200 GO salary, sites
  ordered from cheapest brown to the top-value site. Board data is static
  domain data; no custom boards in v1. *Rationale:* matching the rule set
  removes configuration ambiguity and keeps the domain model simple.
- **D6 — Deterministic deck orders.** Both card decks are shuffled at game
  start by the engine; the seed is recorded in the initial state / command log
  so every peer reproduces the same order (fits ADR-0001 "commands carry their
  own randomness"). *Status: ba proposal — confirm with user.*
- **D7 — Finite building stock.** 32 Houses / 12 Hotels are finite as per the
  rule set; building-shortage handling (auction of remaining stock) is
  implemented in v1 at priority P2. *Rationale:* stock scarcity affects rent
  curves; the auction reuses the standard auction UI.

Related open questions are tracked in [[business-requirements]] §10.
