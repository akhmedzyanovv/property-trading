# Business Requirements Document — "Property Trading" (working title)

**Status:** Draft for review · **Date:** 2026-10-19 · **Owner:** ba
**Related:** [[glossary]] · [[decisions]] · [[adr-0001-network-architecture]]

> **Naming & IP note.** The board game this app re-implements is a registered
> trademark and its rule prose is copyrighted. The working title is the neutral
> **"Property Trading"** (placeholders acceptable until the team picks a final
> name). This document paraphrases game mechanics in our own words and cites
> the *rule set* sections by name only (e.g. `[Rules: Buying Property]`). It
> must not be reproduced verbatim, and the trademarked brand name must not be
> used as a product name anywhere in the app or docs.

---

## 1. Product overview & goals

A browser-based, peer-to-peer (P2P) implementation of the classic property
trading board game for 2–6 players. Players buy and trade property, collect
rent, build houses and hotels, mortgage assets, and avoid bankruptcy; the last
player who is not bankrupt wins. There is no game server: all gameplay traffic
flows directly between player devices (WebRTC), and each client derives game
state by replaying a shared command log through a deterministic rules engine
(see [[adr-0001-network-architecture]]).

**Goals (v1):**

1. Faithful implementation of the **standard game**, exactly as the rule set
   specifies — strictness over configurability ([[decisions]] D3).
2. No signup, no server: create → share link → play.
3. Fully enforceable rules engine so players don't have to referee themselves;
   the human "Banker" role of the physical game is replaced by the app.

---

## 2. In / out of scope

| In scope (v1) | Out of scope (v1) |
|---|---|
| Standard game, 2–6 players, one fixed classic board | Short Game & Time Limit Game variants ([[#9 Deferred variants]]) |
| Full auction rule on declined purchases ([[decisions]] D2) | Configurable house rules / rule toggles (Free-Parking jackpot, double GO salary, etc.) — [[decisions]] D3 |
| Complete rules: rent, cards, jail, building, selling, trading, mortgages, bankruptcy, debt settlement | Server-side anti-cheat / move validation beyond the turn lock ([[adr-0001-network-architecture]]) |
| Share-link rooms, seamless resume while ≥1 peer online | Persistence after all tabs closed ([[adr-0001-network-architecture]]) |
| Responsive client on any device (desktop + mobile) | Native apps, matchmaking/lobby services, spectator mode |

---

## 3. Glossary

See [[glossary]] for domain terms (Site, Colour group, Title Deed, Auction,
GOOJF, Mortgage, Settlement, Bankruptcy, Sequencer, Command log, …).

---

## 4. Functional requirements

### 4.1 A — Product & platform scope

| ID | Requirement | Trace |
|---|---|---|
| FR-A1 | The app SHALL implement the standard game only, for 2–6 human players, whose winner is the last player not bankrupt. [Rules: Product] | D1, [[adr-0001-network-architecture]] |
| FR-A2 | The app SHALL replace the physical player role "Banker" with a system-managed Bank: it holds unowned Title Deeds, houses and hotels, pays salaries and other money due, collects taxes and fines, and runs the mortgage, auction and building-stock processes. [Rules: Bank] | C-group |
| FR-A3 | The app SHALL run all gameplay over browser-to-browser WebRTC data channels; gameplay SHALL touch no server (a public relay is used only for connection handshaking). | [[adr-0001-network-architecture]] |

### 4.2 B — Board & game data (static domain data)

| ID | Requirement | Trace |
|---|---|---|
| FR-B1 | The app SHALL ship exactly one fixed classic board of 40 spaces matching the rule set: 22 Sites in 8 colour groups, 4 Stations, 2 Utilities, 3 Chance spaces, 3 Community Chest spaces, Go To Jail, Jail/Just Visiting, Free Parking, GO, an Income Tax space and a Luxury Tax space; the board runs clockwise from GO, ordered from the cheapest brown Site up to Mayfair-class top Sites, with starting cash £1,500 and GO salary £200. [Rules: Equipment] | D5 |
| FR-B2 | The app SHALL contain Title Deed data for 28 properties (22 Sites, 4 Stations, 2 Utilities), each with purchase price, rent schedule, mortgage value, and for Sites the house cost and hotel cost. [Rules: Equipment] | D5 |
| FR-B3 | The app SHALL contain the full Chance deck (16 cards) and Community Chest deck (16 cards), finite stock of 32 Houses and 12 Hotels, two six-sided dice (2d6), and one token per player. [Rules: Equipment] | D5 |

*Board content is static domain data; no custom board editor in v1.*

### 4.3 C — Game setup

| ID | Requirement | Trace |
|---|---|---|
| FR-C1 | The app SHALL allow 2–6 players to join a room, each starting on GO with £1,500. [Rules: Setup] | [[adr-0001-network-architecture]] (2–6) |
| FR-C2 | The app SHALL determine the first player by highest combined dice roll, re-rolling ties between players whose rolls are equal. [Rules: Setup] | D6 |
| FR-C3 | The app SHALL define the initial game state deterministically and record the deck shuffle seed(s) for Chance and Community Chest in the initial state so that every peer reproduces the same deck order. | [[adr-0001-network-architecture]] (commands carry randomness) |
| FR-C4 | The app SHALL fix turn order clockwise (seat order as players joined the room). [Rules: Setup] | — |

### 4.4 D — Turn & movement

| ID | Requirement | Trace |
|---|---|---|
| FR-D1 | The app SHALL roll two dice, advance the active token clockwise by the sum, and allow two or more tokens to occupy the same space. [Rules: Turn] | D6 |
| FR-D2 | The app SHALL award another roll to a player who rolled doubles, after completing the resolution of the space landed on. [Rules: Turn] | D6 |
| FR-D3 | On a player's third consecutive doubles, the app SHALL cancel the movement that the third roll would produce, send that player straight to Jail, and end the turn immediately. [Rules: Turn — clarified behaviour: the third double's move never happens] | *User clarification 2026-10-19* |
| FR-D4 | The app SHALL pay £200 from the Bank to a player who lands on **or passes** GO, including when a card advances them past GO; it SHALL NOT pay salary when a player is sent to Jail or moved backwards to an earlier space (e.g. the cheapest brown Site). [Rules: GO salary] | D6 |
| FR-D5 | The app SHALL end a player's turn only after the landing space is fully resolved — including pending rent payment, auction completion, or debt settlement. The engine (sequencer) SHALL refuse the next player's roll command while the current player's landing resolution is incomplete. [Rules: Turn] | F-group |

### 4.5 E — Buying property & auctions

| ID | Requirement | Trace |
|---|---|---|
| FR-E1 | When a player lands on an unowned Site, Station or Utility, the app SHALL offer to buy it at its printed Title Deed price. [Rules: Buying Property] | D2 |
| FR-E2 | If the landing player declines, the app SHALL immediately auction that property to the highest bidder: no minimum opening price, any player — including the declining player — may bid (see UI-1). The winner pays the Bank and receives the Title Deed. [Rules: Auction] | D2 |

### 4.6 F — Rent

| ID | Requirement | Trace |
|---|---|---|
| FR-F1 | The app SHALL compute Site rent from the owner's Title Deed according to the number of buildings on the Site. [Rules: Rent] | — |
| FR-F2 | The app SHALL apply the doubled unimproved rent to any Site in a colour group owned in full by one player with no buildings on that Site — even if one or two other Sites of the group are built on; the app SHALL NOT apply the double rent when ANY Site of the group is mortgaged. [Rules: Rent] | — |
| FR-F3 | The app SHALL compute Utility rent as 4× the dice total of the roll that landed the paying player on the Utility, or 10× if a single player owns both Utilities. [Rules: Rent — open OQ1 for card-moved landings] | OQ1 |
| FR-F4 | The app SHALL scale Station rent by the total number of Stations owned by the landlord (one rent value per count from 1 to 4). [Rules: Rent] | — |
| FR-F5 | The app SHALL never charge rent for a mortgaged property. [Rules: Rent] | L-group |
| FR-F6 | The app SHALL present the computed rent to the owner for collection at landing and SHALL block the next roll command until the rent is paid or the owner waives it (see UI-6). Collection is engine-enforced, not left to players. [Rules: Settlement — clarified interaction] | OQ2 |

### 4.7 G — Cards (Chance & Community Chest)

| ID | Requirement | Trace |
|---|---|---|
| FR-G1 | The app SHALL draw cards from the top of the correct deck, resolve each card fully, then return it to the bottom of the same deck. [Rules: Cards] | — |
| FR-G2 | For "advance to named space" cards, the app SHALL move the player there and pay the £200 GO salary if the path crosses or lands on GO; movement to Jail or backwards in board order yields no salary. [Rules: Cards, GO] | D4 |
| FR-G3 | The app SHALL support card effects that pay the Bank, pay the player from the Bank, and collect a fixed amount from each other player (via the structured payment flow, UI-5). [Rules: Cards] | N-group |
| FR-G4 | The app SHALL support "Go To Jail" cards: the player goes directly to Jail, the turn ends, no GO salary is collected. [Rules: Cards, Jail] | I-group |
| FR-G5 | The app SHALL support Get Out Of Jail Free (GOOJF) cards: the owner keeps the card until used to leave Jail or sold to another player at a mutually agreed price (via the trade flow, UI-4). [Rules: GOOJF] | K-group |
| FR-G6 | The app SHALL resolve both decks in one fixed deterministic order fixed at game start (see FR-C3); the same deck order SHALL be reproduced identically on every peer and on resume. | [[adr-0001-network-architecture]] |

### 4.8 H — Tax spaces

| ID | Requirement | Trace |
|---|---|---|
| FR-H1 | The app SHALL transfer the fixed stated amount from a player landing on an Income Tax or Luxury Tax space to the Bank. [Rules: Tax] | — |

### 4.9 I — Free Parking & Jail

| ID | Requirement | Trace |
|---|---|---|
| FR-I1 | Nothing SHALL happen when a player lands on Free Parking; buying, selling, building, rent collection and trading remain available as normal. The app SHALL implement **no** jackpot variant (see [[decisions]] D3). [Rules: Free Parking] | D3 |
| FR-I2 | The app SHALL send a player to Jail for exactly three causes: landing on Go To Jail, drawing a Go To Jail card, or rolling the third consecutive double. In each case the current turn ends immediately and no GO salary is collected for the jailing move. [Rules: Jail] | D3, G4 |
| FR-I3 | To leave Jail the app SHALL accept exactly three release methods, chosen at the start of the jailed player's subsequent turns: (a) pay £50 to the Bank before rolling; (b) surrender a GOOJF card, own or bought at an agreed price; (c) roll — doubles release the player and that same roll moves the token. [Rules: Jail] | UI-7 |
| FR-I4 | If the jailed player fails to roll doubles on each of three consecutive jailed turns, the app SHALL deduct the £50 fine automatically and move the token by that final roll. [Rules: Jail — clarified sequencing] | UI-7 |
| FR-I5 | While in Jail, a player SHALL still be able to collect rent, build, sell and trade as usual (except collecting rent for mortgaged property per FR-F5). [Rules: Jail, Building] | — |
| FR-I6 | Landing on the Jail corner while not imprisoned SHALL mark the player Just Visiting with no penalty and no rent. [Rules: Jail] | — |

### 4.10 J — Building

| ID | Requirement | Trace |
|---|---|---|
| FR-J1 | The app SHALL permit building only on Sites of a colour group owned entirely by the player, and only while no Site of that group is mortgaged. [Rules: Building] | L5 |
| FR-J2 | The app SHALL enforce even building across a colour group: to add house number N+1 to a Site, every Site of the group must already have N houses; no Site may hold more than 4 Houses or more than 1 Hotel. [Rules: Building] | UI-2 |
| FR-J3 | Players SHALL be allowed to buy houses/hotels at any moment — during their own turn or between other players' turns — subject to cash and Bank stock; cost is the Title Deed house/hotel price. [Rules: Building] | UI-2 |
| FR-J4 | The app SHALL convert a fully built Site (4 Houses) into 1 Hotel: the 4 Houses return to the Bank's stock, the player pays the Title Deed hotel price. [Rules: Building] | — |
| FR-J5 | The app SHALL track the finite stock of 32 Houses / 12 Hotels and refuse building when the Bank is out of stock; the player must wait for returns to the Bank. | D7 |
| FR-J6 | The app SHALL implement the building-shortage auction — when demand for the remaining Houses or Hotels exceeds Bank stock, the Bank auctions that remaining stock to the highest bidders, bidding starting at the lowest house/hotel price — implemented with the standard auction flow (UI-1). **Call by ba: implement in v1, priority P2** (after core loop + selling are stable). [Rules: Building shortage] | OQ3 |

### 4.11 K — Selling & trading

| ID | Requirement | Trace |
|---|---|---|
| FR-K1 | The app SHALL allow selling buildings only to the Bank at half the printed price — never to other players — enforcing even selling (the mirror of FR-J2), at any time, and before any Site of the group can be mortgaged (FR-L1). [Rules: Selling] | UI-2 |
| FR-K2 | The app SHALL implement hotel sell-back: a Hotel is sold to the Bank for half its price; when breaking a Hotel down while Houses are in stock, the owner receives 4 Houses plus half the hotel price; if no Houses are in stock, the app SHALL refuse to replace the Hotel with Houses. [Rules: Selling, Building shortage] | D7 |
| FR-K3 | The app SHALL allow undeveloped Sites, Stations and Utilities to be sold privately (or traded) to any other player at any mutually agreed price at any time; a Site belonging to a group with any buildings standing SHALL NOT be transferable until every building of that group is sold. [Rules: Selling, Trading] | UI-3 |
| FR-K4 | The app SHALL allow mortgaged property to be transferred to a player only — never sold back to the Bank — with the special pricing of FR-L4. [Rules: Mortgages] | L-group |
| FR-K5 | The app SHALL support player-to-player trade offers at any time, composed of cash, properties, and GOOJF cards, confirmed by both parties before executing (UI-3, UI-4). [Rules: Trading] | — |

### 4.12 L — Mortgages

| ID | Requirement | Trace |
|---|---|---|
| FR-L1 | The app SHALL mortgage a property at the mortgage value printed on its Title Deed, requiring all buildings on it (and, for Sites, on every Site of its colour group — see FR-K3) to be sold first; ownership stays with the mortgagor and the deed is shown face-down. [Rules: Mortgages] | — |
| FR-L2 | The app SHALL lift a mortgage for the mortgage amount plus 10% interest; other players SHALL NOT be able to pay off someone else's mortgage directly. [Rules: Mortgages] | — |
| FR-L3 | No rent SHALL be collectable on a mortgaged property (also FR-F5). [Rules: Mortgages] | F-group |
| FR-L4 | When a mortgaged property transfers to a new player for an agreed price, the app SHALL require the buyer to either (a) lift immediately: pay the agreed price + mortgage value + 10%, or (b) pay the agreed price + 10% now and keep it mortgaged, owing a **further additional 10%** when later lifting it. [Rules: Mortgages — documented precisely] | — |
| FR-L5 | Once every Site of a colour group is unmortgaged, the app SHALL again allow building at full prices. [Rules: Mortgages, Building] | J-group |

### 4.13 M — Bankruptcy & winning

| ID | Requirement | Trace |
|---|---|---|
| FR-M1 | When a player's debt exceeds their ability to pay (cash plus forced-sale value of assets — see *Assumption A1*), the app SHALL declare that player bankrupt and remove them from the game. [Rules: Bankruptcy] | UI-8 |
| FR-M2 | If the bankrupt player owes the Bank, the app SHALL transfer all their cash and Title Deeds to the Bank and auction each property to the highest bidder (standard auction flow); GOOJF cards return to the bottom of their deck. [Rules: Bankruptcy] | UI-1 |
| FR-M3 | If the bankrupt player owes another player, the app SHALL transfer buildings to the Bank at half their printed cost, and give the creditor all the debtor's cash, Title Deeds and GOOJF cards; mortgaged properties transfer too — the creditor immediately pays the 10% interest, then either lifts the mortgage fully (paying off the amount; plus the additional 10% if the property was received under FR-L4(b)) or keeps it mortgaged. [Rules: Bankruptcy] | — |
| FR-M4 | The app SHALL end the game as soon as one player remains un-bankrupt, show a winner screen, and offer to close the room. | [[adr-0001-network-architecture]] |
| FR-M5 | A bankrupt player's device SHALL leave the mesh without disturbing the other players' state (their token is removed from all replicas consistently). | [[adr-0001-network-architecture]] |

### 4.14 N — Debt settlement

| ID | Requirement | Trace |
|---|---|---|
| FR-N1 | The app SHALL allow a creditor to accept settlement of a debt as part cash plus part property at mutually agreed values; Sites included in such a settlement MUST be building-free. [Rules: Settlement] | UI-5 |
| FR-N2 | The app SHALL provide a structured debt-settlement proposal ( debtor proffers cash / properties @ agreed valuations; creditor accepts, rejects, or counter-offers) instead of free-form chat promises. | UI-5 |
| FR-N3 | The app SHALL NOT implement private loans between players; the Bank lends only through mortgages. Rent collection is automatic/enforced (FR-F6), never a player-to-player side deal. [Rules: Settlement] | D3 |

---

## 5. User interaction requirements

Physical-game rules of the form "at any time…" or "…may bid" become explicit
app flows. Each interaction must work with the P2P model: every accepted
interaction becomes one or more commands in the log (ADR-0001).

| ID | Requirement |
|---|---|
| UI-1 | **Auction overlay.** Declining a purchase (FR-E2), receiving an auctioned property after another player's bankruptcy (FR-M2), and building-stock shortage (FR-J6) SHALL open the same auction UI: current highest bid + bidder, players act in turn order (bid any higher amount or pass), the decliner may bid, no minimum. On one standing bidder left, the app executes the sale automatically (payment → deed transfer). A player eliminated during the same turn cannot win subsequent auctions. |
| UI-2 | **Build & sell panel.** Available to the player at any moment (own turn, other turns, between turns; ok from Jail per FR-I5): eligible colour groups highlighted, even-build/even-sell and Bank-stock feedback inline, cost and refund preview. Because "any time" actions from non-active players create commands outside their own turn, the turn-lock check SHALL whitelist building/selling/trade acceptance commands for their legitimate owner (see [[adr-0001-network-architecture]]; requires an explicit action-ownership model in command validation). |
| UI-3 | **Trade offer composer.** Either side initiates: select cash amount, properties (only transferable per FR-K3), GOOJF cards; optionally attach mortgaged properties where the mortgage-handling choice is offered per FR-L4. Both parties confirm; execution is atomic (all-or-nothing). |
| UI-4 | **GOOJF transfer.** Selling a GOOJF card happens through UI-3 at an agreed price; using it happens from the Jail exit UI. |
| UI-5 | **Debt settlement dialog.** When a payment due exceeds cash, a structured proposal appears (part cash + part property valuations); creditor accepts/rejects/counters (FR-N1/N2); if no settlement is reachable, the insolvency check (FR-M1) resolves the debt by bankruptcy. "Collect from each player" card effects render as N invisible mini-settlements with each debtor's pay or its settlement flow. |
| UI-6 | **Rent collection.** Engine computes rent at landing and shows the owner a claim prompt with the amount and payer; pending rent blocks the next roll at the sequencer (FR-D5, FR-F6). Owner action: claim (payer auto-debits unless the settlement dialog opens). |
| UI-7 | **Jail turn dialog.** At the start of each of a jailed player's three turns: pay £50 / use GOOJF / roll for doubles; after three failed roll turns auto-charge £50 and move (FR-I3, FR-I4). |
| UI-8 | **Insolvency wizard.** Before declaring bankruptcy the app lists forced-sale options (sell buildings, mortgage, trade offers) and, once truly insolvent, walks the M-group resolution (to Bank → per-property auctions; to player → settlement/handover per FR-M3). |

---

## 6. Non-functional requirements

All traceable to [[adr-0001-network-architecture]]:

| ID | Requirement | ADR anchor |
|---|---|---|
| NFR-1 | Offline-of-server capable: full mesh WebRTC data channels; the public relay is only used for the SDP handshake; expose a clear "connection failed" retry path (STUN-only failures are expected). | Signaling / limitations |
| NFR-2 | Deterministic framework-free TypeScript rules engine: `state = commands.reduce(applyCommand, initial)`; unit-testable without Angular; Angular (TS strict) as presentation only. | Sync model / platforms |
| NFR-3 | All randomness lives in the command log (dice totals, deck seed in the initial state, FR-C3); replay SHALL be exact on every peer and after resume. | Design point 2 |
| NFR-4 | Seamless resume: a joining/reconnecting player recovers via snapshot + log tail while ≥1 peer remains; declared limitation — a game ends permanently when all tabs close. | Reconnect / limitations |
| NFR-5 | No server-side anti-cheat in v1: the only validation is the turn-lock / command-ownership check (`command.playerId == currentPlayer`, plus whitelisted any-time actions per UI-2). | Cheating |
| NFR-6 | Responsive UI for 2–6 players across mobile and desktop; sequencer rotation invisible to players. | Platform |
| NFR-7 | Legal/IP: neutral naming (working title "Property Trading", [[decisions]] D4); no trademarked brand as product name; all rule text in-app paraphrased, never quoted. | — |
| NFR-8 | State-hash consistency check on peers with self-healing via missing-log-segment requests. | Design point 3 |

---

## 7. Traceability

| Req. group | ADR-0001 anchor | 2026-10-19 decision ([[decisions]]) |
|---|---|---|
| A1–A3, B, C1 | P2P mesh 2–6; gameplay touches no server | D1 (standard only), D4 (naming) |
| C2, D1–D4, G6 | Commands carry their own randomness | D6 (seeded decks) — *proposal, confirm* |
| D3 | — (rules posture) | strict-classic D3 |
| E | — | D2 (full auction rule) |
| F, H, I | Deterministic engine | D3 |
| J5–J6, K2 | — | D7 (finite stock) |
| K, L, N | Turn lock + command log | D3, user emphasised enforcement |
| M4 | No persistence after all tabs closed | v1 limitation accepted |
| NFR-1–8 | ad loc. | — |

---

## 8. Assumptions

- **A1 (forced-sale value).** For the insolvency check (FR-M1) assets are
  valued as: cash + mortgage value of each property (buildings must be sold to
  the Bank at half price before their owner can be declared insolvent).
  Inferred from the "debts exceed total assets" phrasing; confirm with user.
- **A2 (auction timing).** An auction triggered by decline runs immediately and
  is not interruptible by other "any time" actions (building/trading are
  paused until the auction resolves).
- **A3 (seat order).** Turn order = join order of the room (FR-C4).

## 9. Deferred variants

Not in v1; candidates for the backlog (keep the rule prose paraphrased there too):

- **Short Game:** all players start with pre-dealt Title Deeds (pay the print price immediately), 3 house groups enable hotels on one house, and the game ends when the second player goes bankrupt; the winner is the richest player by a stated wealth formula (cash + printed prices of owned property, hotels counting as 5 house-equivalents — verify exact formula against the rule set before implementation).
- **Time Limit Game:** an agreed timer; richest player wins when time expires.
- **House rules:** any optional variants (Free Parking jackpot, double salary on GO, etc.) — explicitly rejected for v1 and deliberately unimplemented ([[decisions]] D3).

## 10. Open questions

1. **OQ1 — Utility rent after a card-moved landing.** How is the 4× utility rent computed when a card (not a dice roll) lands the player on a Utility, especially if the card roll's dice are no longer "current"? Proposal: charge against the last dice roll that actually moved that player's token; confirm with user.
2. **OQ2 — Rent collection interaction.** Automatic engine-computed prompt to the owner, or a manual "claim rent" button the owner must hit inside the window? Proposal (FR-F6): auto-compute + owner prompt, blocking the next roll. Confirm.
3. **OQ3 — Building-shortage auction mechanics.** Distribution beyond rules text: does the Bank auction *all* remaining stock at once in order, or per player request? Confirm before implementing FR-J6. My call so far: auction on demand, when a player's build attempt fails due to stock.
4. **OQ4 — even-build insolvency edge case.** Can a player hold a colour group whose buildings are uneven at the moment of paying rent (a mid-sale state)? If not, unevenness only exists transiently and we can assert evenness as an invariant.
