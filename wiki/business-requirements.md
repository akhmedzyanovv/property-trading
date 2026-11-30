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
| FR-B1 | The app SHALL ship exactly one fixed classic board of 40 spaces matching the rule set: 22 Sites in 8 colour groups, 4 Stations, 2 Utilities, 3 Chance spaces, 3 Community Chest spaces, Go To Jail, Jail/Just Visiting, Free Parking, GO, an Income Tax space and a Luxury Tax space; the board runs clockwise from GO using the user-confirmed named board set recorded in [[decisions]] D19 (names are pure static-data content — no rent/price changes), with starting cash £1,500 and GO salary £200. [Rules: Equipment] | D5, D19 |
| FR-B2 | The app SHALL contain Title Deed data for 28 properties (22 Sites, 4 Stations, 2 Utilities), each with purchase price, rent schedule, mortgage value, and for Sites the house cost and hotel cost. [Rules: Equipment] | D5 |
| FR-B3 | The app SHALL contain the full Chance deck (16 cards) and Community Chest deck (16 cards), finite stock of 32 Houses and 12 Hotels, two six-sided dice (2d6), and one token per player. [Rules: Equipment] | D5 |

*Board content is static domain data; no custom board editor in v1.*

### 4.3 C — Game setup

| ID | Requirement | Trace |
|---|---|---|
| FR-C1 | The app SHALL allow 2–6 players to join a room, each starting on GO with £1,500. [Rules: Setup] | [[adr-0001-network-architecture]] (2–6) |
| FR-C2 | The app SHALL determine the first player by highest combined dice roll, re-rolling ties between players whose rolls are equal. [Rules: Setup] | D6 |
| FR-C3 | The app SHALL define the initial game state deterministically and record the deck shuffle seed(s) for Chance and Community Chest in the initial state so that every peer reproduces the same deck order. | [[adr-0001-network-architecture]] (commands carry randomness) |
| FR-C4 | The app SHALL fix turn order clockwise in a deterministic seat order agreed by all peers (lexicographic peer-id order; literal temporal join order is not transport-derivable from the transport's join events and is not promised). [Rules: Setup] | D29 |

### 4.4 D — Turn & movement

| ID | Requirement | Trace |
|---|---|---|
| FR-D1 | The app SHALL roll two dice, advance the active token clockwise by the sum, and allow two or more tokens to occupy the same space. [Rules: Turn] | D6 |
| FR-D2 | The app SHALL award another roll to a player who rolled doubles, after completing the resolution of the space landed on. [Rules: Turn] | D6 |
| FR-D3 | On a player's third consecutive doubles, the app SHALL cancel the movement that the third roll would produce, send that player straight to Jail, and end the turn immediately. [Rules: Turn — clarified behaviour: the third double's move never happens] | *User clarification 2026-10-19* |
| FR-D4 | The app SHALL pay £200 from the Bank to a player who lands on **or passes** GO, including when a card advances them past GO; it SHALL NOT pay salary when a player is sent to Jail or moved backwards to an earlier space (e.g. the cheapest brown Site). [Rules: GO salary] | D6 |
| FR-D5 | The app SHALL end a player's turn only after the landing space is fully resolved — including auction completion or debt settlement. The engine (sequencer) SHALL refuse the next player's roll command while the current player's landing resolution is incomplete. *Amended 2026-10-19 (user decision, [[decisions]] D9):* routine rent collection is automatic and **non-blocking** (FR-F6) and does not itself hold the turn. *Resolved 2026-10-19 (user decision, [[decisions]] D13):* when that rent cannot be auto-debited in full and the flow escalates to debt settlement (UI-5) / insolvency / bankruptcy (FR-D5 resolution), that **escalated** debt resolution blocks the next roll until it completes. [Rules: Turn] | F-group |

### 4.5 E — Buying property & auctions

| ID | Requirement | Trace |
|---|---|---|
| FR-E1 | When a player lands on an unowned Site, Station or Utility, the app SHALL offer to buy it at its printed Title Deed price. [Rules: Buying Property] | D2 |
| FR-E2 | If the landing player declines, the app SHALL immediately auction that property to the highest bidder: no minimum opening price, any player — including the declining player — may bid (see UI-1). The winner pays the Bank and receives the Title Deed. [Rules: Auction] | D2 |

### 4.6 F — Rent

| ID    | Requirement                                                                                                                                                                                                                                                                                         | Trace   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| FR-F1 | The app SHALL compute Site rent from the owner's Title Deed according to the number of buildings on the Site. [Rules: Rent]                                                                                                                                                                         | —       |
| FR-F2 | The app SHALL apply the doubled unimproved rent to any Site in a colour group owned in full by one player with no buildings on that Site — even if one or two other Sites of the group are built on; the app SHALL NOT apply the double rent when ANY Site of the group is mortgaged. [Rules: Rent] | —       |
| FR-F3 | The app SHALL compute Utility rent as 4× the dice total of the roll that landed the paying player on the Utility, or 10× if a single player owns both Utilities. For a landing produced by a card, the dice reference is the **last roll that actually moved that player's token** (resolved 2026-10-19, OQ1). [Rules: Rent] | D8 |
| FR-F4 | The app SHALL scale Station rent by the total number of Stations owned by the landlord (one rent value per count from 1 to 4). *Resolved 2026-10-19 (user decision, [[decisions]] D14):* the ownership count includes mortgaged Stations; a mortgaged Station still counts toward the scale of the landlord's unmortgaged Stations, and the mortgage only zeroes that Station's own rent (FR-F5). [Rules: Rent]                        | D14     |
| FR-F5 | The app SHALL never charge rent for a mortgaged property. [Rules: Rent]                                                                                                                                                                                                                             | L-group |
| FR-F6 | The app SHALL automatically compute the rent at landing, charge the payer and notify **owner and payer** with the amount and payer; collection is engine-enforced, never left to players (see UI-6). *Per user decision 2026-10-19 ([[decisions]] D9, resolving OQ2):* routine collection is **non-blocking** — it does NOT hold the next roll command. If the payer cannot pay in full, the structured debt-settlement flow (UI-5, N-group) takes over; *resolved 2026-10-19 ([[decisions]] D13):* that escalated settlement/bankruptcy flow blocks the next roll until the debt is resolved. [Rules: Settlement] | D9, D13 |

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
| FR-J6 | The app SHALL implement the building-shortage auction — when demand for the remaining Houses or Hotels exceeds Bank stock, the Bank auctions that remaining stock to the highest bidders, bidding starting at the lowest house/hotel price — implemented with the standard auction flow (UI-1). **Call by ba: implement in v1, priority P2** (after core loop + selling are stable). [Rules: Building shortage] | OQ3 → D10 |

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
| FR-L4 | When a mortgaged property transfers to a new player for an agreed price, the app SHALL require the buyer to either (a) lift immediately: pay the agreed price + mortgage value + 10%, or (b) pay the agreed price + 10% now and keep it mortgaged, owing a **further additional 10%** when later lifting it. *Amended 2026-10-30 (user decisions [[decisions]] D37–D41):* the (b) variant's total interest is **30% of the mortgage amount** — the transfer-time payment is only the first instalment (`round(m×0.1)`, paid to the Bank) and the later lift is **one canonical charge of `round(m×1.2)`** (amount + 20%), rounded once from the printed value (D37); every FR-L4 interest payment goes to the **Bank**, only the agreed price to the seller (D38); a trade may carry mortgaged deeds both ways, and each buyer makes their own independent (a)/(b) choice — recipient at accept, initiator at confirm (D39); the choice is **one batch choice per buyer per trade**, covering every mortgaged deed that buyer receives (D40); and a mortgage-state change between accept and confirm **refuses the confirmation** (`mortgage-state-changed`), with the offer re-composed (D41). [Rules: Mortgages — documented precisely] | D37–D41 || FR-L5 | Once every Site of a colour group is unmortgaged, the app SHALL again allow building at full prices. [Rules: Mortgages, Building] | J-group |

### 4.13 M — Bankruptcy & winning

| ID | Requirement | Trace |
|---|---|---|
| FR-M1 | When a player's debt exceeds their ability to pay (cash plus forced-sale value of assets — valuation rule **confirmed 2026-10-19** as user-confirmed, *Assumption A1*, [[decisions]] D15: cash + mortgage value of each property, with buildings sold to the Bank at half price first), the app SHALL declare that player bankrupt and remove them from the game. [Rules: Bankruptcy] | UI-8 |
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
| UI-2 | **Build & sell panel.** Available to the player at any moment (own turn, other turns, between turns; ok from Jail per FR-I5): eligible colour groups highlighted, even-build/even-sell and Bank-stock feedback inline, cost and refund preview. Because "any time" actions from non-active players create commands outside their own turn, the turn-lock check SHALL whitelist building/selling/trade acceptance commands for their legitimate owner (see [[adr-0001-network-architecture]]; requires an explicit action-ownership model in command validation). *Amended 2026-10-19 ([[decisions]] D17):* mortgaging and lifting a mortgage are part of the same "any time" whitelisted family — see §5.1 UI-14 / FR-L1/L2 for the property-level guards. |
| UI-3 | **Trade offer composer.** Either side initiates: select cash amount, properties (only transferable per FR-K3), GOOJF cards; optionally attach mortgaged properties where the mortgage-handling choice is offered per FR-L4. Both parties confirm; execution is atomic (all-or-nothing). |
| UI-4 | **GOOJF transfer.** Selling a GOOJF card happens through UI-3 at an agreed price; using it happens from the Jail exit UI. |
| UI-5 | **Debt settlement dialog.** When a payment due exceeds cash, a structured proposal appears (part cash + part property valuations); creditor accepts/rejects/counters (FR-N1/N2); if no settlement is reachable, the insolvency check (FR-M1) resolves the debt by bankruptcy. While an escalated settlement — or the insolvency/bankruptcy resolution that follows it — is in progress, the sequencer blocks the next roll (FR-D5, [[decisions]] D13; routine auto-collection per UI-6 stays non-blocking). "Collect from each player" card effects render as N invisible mini-settlements with each debtor's pay or its settlement flow. |
| UI-6 | **Rent collection.** Engine computes rent at landing, auto-charges the payer and notifies owner and payer with the amount and payer; routine collection is **non-blocking** and does not hold the next roll at the sequencer (FR-F6/FR-D5 as amended by user decision 2026-10-19, [[decisions]] D9). If the payer cannot pay in full, the settlement dialog (UI-5) opens — that escalation, unlike routine collection, **blocks** the next roll until resolved ([[decisions]] D13). |
| UI-7 | **Jail turn dialog.** At the start of each of a jailed player's three turns: pay £50 / use GOOJF / roll for doubles; after three failed roll turns auto-charge £50 and move (FR-I3, FR-I4). |
| UI-8 | **Insolvency wizard.** Before declaring bankruptcy the app lists forced-sale options (sell buildings, mortgage, trade offers) and, once truly insolvent, walks the M-group resolution (to Bank → per-property auctions; to player → settlement/handover per FR-M3). The insolvency/bankruptcy resolution blocks the next roll until it completes (FR-D5, [[decisions]] D13). |

### 5.1 Game screen layout, board, notifications & controls (added 2026-10-19)

Cross-cutting game-screen requirements behind new feature **F13**
([[features]], [[f13-game-screen]]). They define *where* things live and
*which controls exist when*; they do not re-define the flows UI-1…UI-8 own —
where an overlay opens is restated as a pointer only. The engine stays
framework-free (NFR-2); everything below is Angular presentation.

| ID | Requirement |
|---|---|
| UI-9 | **Game screen layout.** Three fixed regions on one screen: the board centre; a side panel holding the player roster (name, token mark, cash balance, Jail/GOOJF/bankrupt status, with other players' cash visible) plus the persistent message log; and a controls bar fixed along the bottom edge. Transient situations that require interaction (auction UI-1, buy offer FR-E1, trade UI-3, settlement UI-5, jail turn UI-7, insolvency UI-8) open as modal overlays on top of the layout. On mobile (NFR-6) the same three regions collapse responsively: the board pans/scrolls, roster collapses into a compact summary bar, the feed and the controls bar are fixed at the bottom; the screen works in portrait and landscape. *Amended 2026-11-30 ([[decisions]] D45, [[us-f13.17-mobile-modals-stable-controls]]):* modal overlays enforce `box-sizing: border-box` and fit within `min(26rem, calc(100vw - 2.5rem))` on mobile without horizontal overflow; the docked controls bar uses a fixed-coordinate two-row layout. |
| UI-10 | **Board rendering.** The board renders as an original, flat vector graphic (CSS/SVG): 40 spaces per FR-B1 with colour-group bands and space names from the named board set ([[decisions]] D19); rule text stays paraphrased (NFR-7); per-property ownership indication in the owner's player colour; house/hotel markers reflecting building counts (FR-J2 states modelled); mortgage shown as a visibly face-down/greyed deed state (FR-L1); Jail/Just-Visiting indication (FR-I2/FR-I6); and one token mark per player. Rendering derives from the deterministic engine state only (NFR-2) — the board is presentation, never stateful. *Amended 2026-11-30 ([[decisions]] D44, [[us-f13.16-board-ergonomics-toast-retirement]]):* Chance, Community Chest, Income Tax, Luxury Tax, Electric Company, and Waterworks omit visible space-name text and top bands in favour of enlarged distinct icons (with printed £200/£100 amounts visible on the two Tax spaces and localized `aria-label`/hover tooltips); Stations, Sites, and Corners keep visible names; all four perimeter sides (including right-column spaces 31–39 at col 13) align flush to the outer board edge. |
| UI-11 | **Token animation.** A moved token animates step-by-step along the board path to its destination, reproducing the same movement path on all peers. Animation is presentation-only: it never gates command submission or processing, and replay derives the final space regardless (NFR-3). Dice results are displayed before/with the movement. |
| UI-12 | **Title-deed views.** Tapping any owned board space opens that property's Title Deed card — print price, rent schedule, house/hotel cost, mortgage value per FR-B2 — read-only for other players' deeds. A side-panel deed list grouped by colour group provides the same views. Deed text is paraphrased (NFR-7). |
| UI-13 | **Notifications & messages area.** A persistent, scrolling log in the side panel records every game event — dice results, routine rent charges (UI-6/D9), card draws, trades, auction bids/results, taxes, GO salary, jail events, connection/join/leave/reconnect messages (NFR-1, F1) — each correlating with the command(s) that produced it. *Amended 2026-11-30 ([[decisions]] D44, [[us-f13.16-board-ergonomics-toast-retirement]]):* Transient toast/snackbar notifications are retired; events requiring action open their overlay automatically (`UI-1`, `UI-5`, `UI-7`, `UI-8`) or surface via the in-place center stage (`FR-E1`) and controls bar (`UI-3`/`UI-14`), while every game event continues to record in the persistent log with blocking tags per D13/A2. |
| UI-14 | **Controls: disabled-with-reason & state mapping.** A control available to *someone* in the current game state but not to this player right now is rendered **disabled with the reason visible** (e.g. "Waiting for Anna's roll"); a control impossible in the state (e.g. Auction while no auction is open) is hidden. The binding state→controls mapping lives in [[us-f13.3-state-controls-mapping]] and SHALL match the engine's turn-lock / command-ownership model (NFR-5, UI-2): the UI never presents as active a control whose command class the sequencer would reject. Any-time commands available to the player (build/sell UI-2, trade UI-3, mortgage per D17) remain reachable from other players' turns. *Amended 2026-11-30 ([[decisions]] D45, [[us-f13.17-mobile-modals-stable-controls]]):* in `<app-controls-bar>`, Row 1's Slot 1 stays fixed at the same screen coordinates across all states (`Roll` / `Roll again` / `Buy`, or a muted/disabled waiting state off-turn) paired with Slot 2 (`Decline` / `Pay £50` / `Accept`), Row 2 holds the fixed 3-column any-time actions (`Build / Sell`, `Trade`, `Mortgage / Lift`) without mobile label truncation, and contextual/status readouts never shift Row 1 or Row 2. |

---

## 6. Non-functional requirements

All traceable to [[adr-0001-network-architecture]] (NFR-9 traces to
[[decisions]] D20 instead):

| ID | Requirement | ADR anchor |
|---|---|---|
| NFR-1 | Offline-of-server capable: full mesh WebRTC data channels; the public relay is only used for the SDP handshake; expose a clear "connection failed" retry path (STUN-only failures are expected). | Signaling / limitations |
| NFR-2 | Deterministic framework-free TypeScript rules engine: `state = commands.reduce(applyCommand, initial)`; unit-testable without Angular; Angular (TS strict) as presentation only. | Sync model / platforms |
| NFR-3 | All randomness lives in the command log (dice totals, deck seed in the initial state, FR-C3); replay SHALL be exact on every peer and after resume. | Design point 2 |
| NFR-4 | Seamless resume: a joining/reconnecting player recovers via snapshot + log tail while ≥1 peer remains; declared limitation — a game ends permanently when all tabs close. | Reconnect / limitations |
| NFR-5 | No server-side anti-cheat in v1: the only validation is the turn-lock / command-ownership check (`command.playerId == currentPlayer`, plus whitelisted any-time actions per UI-2). | Cheating |
| NFR-6 | Responsive UI for 2–6 players across mobile and desktop; sequencer rotation invisible to players. | Platform |
| NFR-7 | Legal/IP: neutral naming (working title "Property Trading", [[decisions]] D4); no trademarked brand as product name; all rule text in-app paraphrased, never quoted (real-world names as board flavour are acceptable per D19). | — |
| NFR-8 | State-hash consistency check on peers with self-healing via missing-log-segment requests. | Design point 3 |
| NFR-9 | i18n readiness ([[decisions]] D20): exactly two locales — English and Russian. **v1 = English-only but prepared:** every user-facing string extracted (no hard-coded UI text), locale-ready static-data model; static board/deck data (FR-B1–B3) carries both en and ru names per space/card from day one; deck/card text en in v1 with ru copies in the same data file; currency/number formatting stays £ per FR-B1; rule/deed text paraphrased in whichever language (NFR-7 posture). **v2 = Russian UI.** Technical i18n approach (Angular i18n vs runtime provider) is an architect/ADR input, not fixed here. | — (decision D20) |

---

## 7. Traceability

| Req. group | ADR-0001 anchor | 2026-10-19 decision ([[decisions]]) |
|---|---|---|
| A1–A3, B, C1 | P2P mesh 2–6; gameplay touches no server | D1 (standard only), D4 (naming), D19 (board naming set) |
| C2, D1–D4, G6 | Commands carry their own randomness | D6 (seeded decks) — *proposal, confirm* |
| D3 | — (rules posture) | strict-classic D3 |
| E | — | D2 (full auction rule) |
| F, H, I | Deterministic engine | D3 |
| J5–J6, K2 | — | D7 (finite stock) |
| K, L, N | Turn lock + command log | D3, user emphasised enforcement |
| M4 | No persistence after all tabs closed | v1 limitation accepted |
| NFR-1–8 | ad loc. | — |
| NFR-9 (i18n prep) | — | D20 (en v1 prepared; ru UI v2) |

---

## 8. Assumptions

- **A1 (forced-sale value).** For the insolvency check (FR-M1) assets are
  valued as: cash + mortgage value of each property (buildings must be sold to
  the Bank at half price before their owner can be declared insolvent).
  Inferred from the "debts exceed total assets" phrasing; confirm with user.
  ✅ **Confirmed 2026-10-19** (user answer via orchestrator Q&A, exactly as the
  ba proposal above); recorded as [[decisions]] D15. FR-M1 now cites the
  valuation rule as user-confirmed, and the blocker on F11 US-F11.2 is lifted
  ([[f11-debt-bankruptcy-win]] → Ready).
- **A2 (auction timing).** An auction triggered by decline runs immediately and
  is not interruptible by other "any time" actions (building/trading are
  paused until the auction resolves).
- **A3 (seat order).** Turn order = join order of the room (FR-C4).
  ✅ **Amended 2026-10-25** (user confirmed via orchestrator Q&A; recorded as
  [[decisions]] D29): the substantive requirement is a **deterministic seat
  order agreed by all peers** — fixed as lexicographic peer-id ordering, since
  the transport's join events carry no join-time fact and expose no self peer
  id, so literal temporal join order is not derivable and no longer promised
  ("Player 1" is not guaranteed to be the room creator). Cross-peer agreement
  itself is the delivery duty of the F12.1 message surface (FR-C4/D23).

## 9. Deferred variants

Not in v1; candidates for the backlog (keep the rule prose paraphrased there too):

- **Short Game:** all players start with pre-dealt Title Deeds (pay the print price immediately), 3 house groups enable hotels on one house, and the game ends when the second player goes bankrupt; the winner is the richest player by a stated wealth formula (cash + printed prices of owned property, hotels counting as 5 house-equivalents — verify exact formula against the rule set before implementation).
- **Time Limit Game:** an agreed timer; richest player wins when time expires.
- **House rules:** any optional variants (Free Parking jackpot, double salary on GO, etc.) — explicitly rejected for v1 and deliberately unimplemented ([[decisions]] D3).
- **Alternative Utility-rent flow (candidate for v2 — user request 2026-10-19, [[decisions]] D12).** A variant of the "advance to the nearest Utility" card family, reworded in our own words: when this card sends a player to an owned Utility, the rent multiplier is **not** taken from the (stale) roll that brought them to the card space. Instead the player makes a **fresh dice throw used solely to set the multiplier**, and the multiplier is **fixed at 10× / fresh-roll total** regardless of how many Utilities the owner holds — one Utility owned or both still yield 10×, never stacked. This replaces the standard utility-rent math (FR-F3/D8) entirely for this card. **Out of scope for v1** — v1 keeps the standard utility rent per D8; no implementation detail is specified here yet. Traces: OQ1, D8, D12.

## 10. Open questions

Answers recorded in [[decisions]] (D8–D11, D13–D14 for OQ1–OQ6; A1's
confirmation is D15). Resolved items keep their register entry with the answer
and date.

1. **OQ1 — Utility rent after a card-moved landing.** ✅ **Resolved 2026-10-19** (user answer: "now we do as proposed"): charge against the **last dice roll that actually moved that player's token**. Recorded as [[decisions]] D8; FR-F3 updated.
2. **OQ2 — Rent collection interaction.** ✅ **Resolved 2026-10-19** (user answer: "auto-calculate with notification, **without blocking**"): the engine auto-computes rent, notifies owner (and payer), and the flow does **not** block the next roll (D9). This changed the previous blocking wording of FR-F6/FR-D5 — both amended 2026-10-19. **Knock-on open item:** whether the debt escalation for a payer who *cannot pay in full* still blocks the next roll is now **OQ6** below (resolved 2026-10-19 → D13).
3. **OQ3 — Building-shortage auction mechanics.** ✅ **Resolved 2026-10-19** (user answer: "auction on demand, when a player's build attempt fails due to stock") — confirms the ba call; recorded as [[decisions]] D10; FR-J6 unchanged in wording, trigger fixed.
4. **OQ4 — even-build insolvency edge case.** ✅ **Resolved 2026-10-19** (user answer: "no — a player cannot hold an uneven colour group at the moment rent is calculated"): evenness is an **invariant**, not a transient state. Recorded as [[decisions]] D11.
5. **OQ5 — Mortgaged Station and the FR-F4 rent scale.** *(Promoted into this register 2026-10-19 from [[features]], where it was first raised while authoring.)* Does a mortgaged Station held by the landlord still count toward the FR-F4 rent scale of their unmortgaged Stations? Ambiguous at the FR-F4/FR-F5 intersection. ✅ **Resolved 2026-10-19** (user answer: "ownership still counts"): a mortgaged Station **still counts** toward the FR-F4 scale of the landlord's unmortgaged Stations — the scale reflects total ownership count regardless of mortgage status, and the mortgage only zeroes that Station's own rent (FR-F5). Recorded as [[decisions]] D14; FR-F4 amended; F5 US-F5.2 updated.
6. **OQ6 — Debt escalation under non-blocking rent collection.** Follow-on item from the OQ2 answer, raised by ba 2026-10-19: when the payer of engine-collected rent **cannot pay in full**, the settlement/bankruptcy flow (UI-5, UI-8, FR-M1/N-group) takes over (FR-F6). Does that flow **block the next roll** at the sequencer until the debt is resolved, even though routine rent collection does not (D9)? ✅ **Resolved 2026-10-19** (user answer: "yes — block", confirming the ba proposal): once an engine-collected rent cannot be auto-paid in full and the flow escalates to the settlement dialog (UI-5) / insolvency / bankruptcy, the next roll **is blocked** until that resolution completes. This closes the exception to D9: routine collection is non-blocking; **escalated** debt collection is blocking (landing/debt resolution under FR-D5). Recorded as [[decisions]] D13; FR-D5/FR-F6/UI-5/UI-6/UI-8 amended; [[us-f05.5-auto-rent-collection]] and [[us-f11.1-structured-debt-settlement]]/[[us-f11.2-insolvency-wizard]] updated.
