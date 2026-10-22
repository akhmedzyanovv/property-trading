# F2 — Game setup & first turn

Transition from a joined room to a started game: static domain data, initial
state, seat order, first-player roll, seeded decks, and the system Bank.

Traces: [[business-requirements]] FR-A1, FR-A2, FR-B1–B3, FR-C1–C4, NFR-3 ·
[[decisions]] D5, D6 · [[adr-0001-network-architecture]].

Related: [[glossary]], [[f01-create-share-room]], [[f03-turn-movement]].

## US-F2.1 — Fixed board and domain data load
Trace: FR-B1, FR-B2, FR-B3, NFR-2, NFR-9, [[decisions]] D5, D19, D20, D22
Status: Done (reviewed 2026-10-21; verdict ACCEPT, all 5 AC pass)

**As a** player
**I want** the game to present one fixed classic board with all its components
**so that** every peer sees the identical physical game and no configuration
ambiguity exists.

**Rules in force:** board and equipment data are static domain data
([[decisions]] D5); no custom boards in v1. Data model per FR-B1–B3: 40
clockwise spaces from GO (22 Sites in 8 colour groups, 4 Stations, 2 Utilities,
3 Chance + 3 Community Chest spaces, Go To Jail, Jail/Just Visiting, Free
Parking, GO, Income Tax, Luxury Tax); Title Deeds for all 28 properties
(price, rent schedule, mortgage value, and for Sites house + hotel cost);
16+16 card decks; 32 Houses / 12 Hotels stock; 2d6 dice; £1,500 start cash;
£200 GO salary; spaces ordered cheapest group to top-value Site, named per
the user-confirmed named board set ([[decisions]] D19 — numbering/table
above describes counts only, not names).

*Named board set & locales (added 2026-10-21):* canonical space/card names
are the D19 set, authored in this data file; per NFR-9/D20 each space and
card carries both `en` and `ru` names from day one (ru: «Балтийский» /
«Финляндский» / «Ладожский» / «Московский» вокзалы, «Электрокомпания» /
«Водоканал», «Вкусно и точка», «Лада»; other brands identical across
locales; deck/card *text* en in v1 with ru copies in the same file). Per
[[decisions]] D22 the ru card/prose copies are **user-authored** — until the
user supplies them, the en value occupies both locale slots as first-pass
fallback; the ba does not draft translations.

*Validation ownership (arising from the F13.1 review, 2026-10-20):* US-F2.1
owns confirming the board/deed data against the rule set. The current
`src/domain/board/board-data.ts` values (classic-UK prices paired with
US-style rent ladders, file-marked `// Validated by F2 US-F2.1`) are a
provisional placeholder, **not** canon — US-F2.1's validation decides what
becomes the fixed data (D5).

*Canon data sign-off (user confirmed 2026-10-21):*
- **Deed table (FR-B2/D5):** the reviewed 28 deeds (22 Sites — UK prices with
  US-style rent ladders — 4 Stations, 2 Utilities; purchase price, rent
  schedule, house/hotel cost, mortgage value) are **canon**. This resolves
  F13.1's "UK prices + US-style rent ladders" concern as *identical numbers*.
  Anchor tests hard-pin these values; a future user correction would change
  the data plus the anchor assertions only.
- **Taxes (FR-H1 data):** Income Tax is a **flat £200** (the historic
  "10% of total worth" alternate is not used), Luxury Tax is **£100** — both
  user-confirmed against the rule-set copy; anchored in tests.
- **Deck composition (FR-B3):** the
  classic **16 Chance + 16 Community Chest** lists, each with exactly one
  GOOJF card, texts paraphrased (NFR-7), are **canon** — including the two
  street-repair cards (pay per house / per hotel: Chance £25/£100, Community
  Chest £40/£110). Their effect family is not enumerated in FR-G1–G6; F6 must
  cover it under the FR-G3 money family — see the tracking note on
  [[f06-cards]].
- **Neutral-space ru names (NFR-9/D20/D22):** ru names for GO, Chance,
  Community Chest, Jail (Just Visiting), Free Parking, Income Tax and Luxury
  Tax are **user-authored** like all ru prose (D22 posture; the ba does not
  draft them). Until the user's copy lands, those spaces carry the **en value
  in both locale slots** as first-pass fallback — same as the ru card/prose
  copies above.

**Acceptance criteria:**
- [ ] Every peer renders the same 40-space board from the same static data.
- [ ] Each of the 28 properties exposes purchase price, rent schedule and
  mortgage value; Sites additionally expose house and hotel cost.
- [ ] Both decks hold exactly 16 cards; house/hotel stock counters start at
  32/12 on every peer.
- [ ] The data is rule-paraphrased, not quoted (NFR-7 posture).
- [ ] Every space and card carries both `en` and `ru` names/titles per D19/D20
  (NFR-9); deck/card text has en copies plus ru copies in the same data file.

## US-F2.2 — Start the game: tokens, cash, seat order, system Bank
Trace: FR-A1, FR-A2, FR-C1, FR-C4, [[decisions]] D1, D23–D25, [[adr-0001-network-architecture]]
Depends on: US-F2.1 ([[f02-setup-first-turn]]) · US-F1.2 ([[f01-create-share-room]]) — deed/data model; seat order = join order
Status: Done (reviewed 2026-10-21; verdict ACCEPT, all 6 AC pass — the
start-local-derivation AC verified by inspection)

*Known interim limitation (reviewer note, 2026-10-21):* a Start press is
local per D24 — other peers' tabs remain in the waiting lobby until
[[f12-connection-robustness]] F12.1's message surface delivers the
cross-peer start handshake; a manual two-tab demo shows divergent screens
until then.

**As a** player in a joined room
**I want** the game to start with a fixed, deterministic arrangement
**so that** everyone starts identically and no human Banker is needed.

**Rules in force:** the Bank is fully system-managed (FR-A2) — it holds all
unowned deeds, houses and hotels, pays salaries and money due, and collects
taxes/fines; it runs mortgages, auctions and building stock. Turn order =
clockwise seat order = room join order (FR-C4, assumption A3). Standard game
only, 2–6 players; winner = last player not bankrupt (FR-A1, D1).

**Resolutions (start-gate Q&A, user-confirmed 2026-10-21 — [[decisions]]
D23–D25):** player display names in this story are **auto seat placeholders**
"Player 1"…"Player 6" (D23) — no name-entry UI is built here; name entry +
cross-peer name transport arrive with [[f12-connection-robustness]] F12.1.
**Any seated player** may press "Start game" — no room-owner-only gate
(D24). Start is a **local derivation** from the peer's own seat ledger; this
story invents **no pre-message-surface start protocol** — the cross-peer
start handshake / roster broadcast is F12.1 work (D24; posture precedent:
[[f01-create-share-room]] US-F1.2). At least **2 seated players** are
required to start; at 1 seat the Start control shows disabled-with-reason
"Waiting for at least 2 players" (D25, D16(4) convention).

**Acceptance criteria:**
- [x] On start, every player's token is placed on GO with £1,500 cash.
- [x] The Bank holds all unowned Title Deeds and the full 32/12
  house/hotel stock; it has system endpoints for paying and collecting — no
  player holds the Banker role.
- [x] Turn order is clockwise and equals the order players joined the room,
  shown in a visible player list; the roster shows the auto seat
  placeholders "Player 1"…"Player N" (FR-C4, D23).
- [x] v1 ships the standard game only; no variant selection UI exists.
- [x] Any seated player can press Start; with fewer than 2 seated players
  the Start control renders disabled with the reason "Waiting for at least
  2 players" (D24, D25).
- [x] The initial game state derives entirely from the peer's own seat
  ledger at the moment Start is pressed — no start handshake, roster or
  start broadcast exists in this story (D24; the cross-peer start protocol
  is F12.1 work). *(Verified by inspection.)*

## US-F2.3 — First player determined by highest roll
Trace: FR-C2, NFR-3, [[decisions]] D26, [[adr-0001-network-architecture]]
Depends on: US-F2.2 ([[f02-setup-first-turn]]) — rolls in a started game
Status: Done (reviewed 2026-10-22; verdict ACCEPT, all 3 AC pass — the
cross-peer replay AC verified at engine level per D24)

*Known interim limitation (reviewer note, 2026-10-22):* a roll-off press is
local per D24 — until [[f12-connection-robustness]] F12.1 transports roll
commands, other peers' tabs cannot see each other's rolls; cross-peer replay
equality is verified at engine level (replaying recorded `roll` commands
derives the identical first player), not by a live two-tab demo. (F2.3
analogue of the [[f02-setup-first-turn]] US-F2.2 limitation note.)

*Resolution (stall posture, user-confirmed 2026-10-21 — [[decisions]] D26):*
an offline/JIP peer seated when the roll-off begins can stall the first turn
indefinitely, with no re-prompt, seat release or dethreading — v1 accepts this
as a known interim limitation until the [[f12-connection-robustness]] wave
(F12.1 message surface/handshake); no recovery is built now (same accepted
posture as NFR-4/M4, "game ends when all tabs close").

**As a** player waiting for the game to start
**I want** the first player decided by the highest combined dice roll, with
ties re-rolled **so that** the opening seat is agreed and random.

**Acceptance criteria:**
- [x] All players roll 2d6; the player with the highest total becomes first.
- [x] Only players tied for the top total re-roll on a tie; untied players do
  not re-roll.
- [x] The deciding rolls are recorded as commands carrying their own dice
  results (NFR-3), so every peer replays the same selection.

## US-F2.4 — Seeded card decks in the initial state
Trace: FR-C3, FR-G6, NFR-3, [[decisions]] D6, [[adr-0001-network-architecture]]
Depends on: US-F2.2 ([[f02-setup-first-turn]]) — seeds live in the initial state
Status: Ready — *D6 note: D6 is a ba proposal "confirm with user" ([[decisions]]);
treated as decided for story purposes per orchestrator instruction. If the user
rejects D6, this story reopens.*

**As a** player
**I want** both card decks shuffled once at game start from a recorded seed
**so that** every peer and every resumed session sees the identical deck order.

**Acceptance criteria:**
- [ ] The initial game state records the deck shuffle seed(s) for Chance and
  Community Chest before the first turn (FR-C3, D6).
- [ ] Deck order is derived deterministically from the seed on every peer; no
  runtime RNG during replay (NFR-3).
- [ ] A JIP/resumed peer reproduces the identical draw sequence as at game
  start (FR-G6).
- [ ] Dice rolls are supplied per-command by the acting player (ADR-0001
  "commands carry their own randomness"), not by the seed.
