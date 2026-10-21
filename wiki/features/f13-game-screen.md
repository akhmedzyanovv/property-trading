# F13 — Game screen: layout, board, notifications & controls

Cross-cutting game-screen feature: where things live on screen, how the board
renders, how events surface, and **which controls exist in which game state**.
Owns the *container* the F1–F12 flows render into; the flows themselves (buy
offer, auction, trade, settlement, jail, insolvency) stay in their own feature
pages — cross-referenced, not duplicated.

Added 2026-10-19 (user discussion; all ba proposals confirmed via Q&A —
[[decisions]] D16 layout/presentation, D17 mortgage timing). Requirements:
[[business-requirements]] §5.1 UI-9–UI-14.

Traces: [[business-requirements]] FR-B1–B3, FR-D5, FR-E1, FR-I2..I6, FR-L1/L2,
NFR-2, NFR-3, NFR-5, NFR-6, NFR-7 · UI-1…UI-8 (pointers), §5.1 UI-9–14 ·
[[decisions]] D2, D3, D5, D9, D13, D16, D17 · [[adr-0001-network-architecture]]
(Angular presentation only; any-time command whitelisting).

Related: [[f01-create-share-room]] (connection/retry UI), [[f02-setup-first-turn]]
(room→game transition), [[f04-buying-auctions]] (buy offer + auction overlay),
[[f05-rent]] (UI-6 notifications), [[f07-taxes-free-parking-jail]] (jail
dialog), [[f08-building-selling]] (build/sell panel), [[f09-trading]] (trade
composer), [[f10-mortgages]] (mortgage actions), [[f11-debt-bankruptcy-win]]
(settlement/insolvency/winner), [[glossary]].

## US-F13.1 — Game screen layout with roster and deed views
Trace: UI-9, UI-12, NFR-6, FR-B2, NFR-7, [[decisions]] D4, D16, [[adr-0001-network-architecture]]
Status: Done (reviewed 2026-10-20)

Clarification (2026-10-20, all five via user Q&A — defaults confirmed):
- **Space names:** F13.1 ships neutral placeholder names ("Brown Site 1",
  "Station 2", …) on deed cards/deed list/minimal board; the real name set —
  the named board set ([[decisions]] D19, confirmed 2026-10-21, replacing the
  earlier D4 paraphrase recipe) — is authored once at data level in
  [[f02-setup-first-turn]] US-F2.1. F13.2's board naming UI-10 AC stays the
  render-side owner.
- **GOOJF in roster:** shown as a per-player count badge (e.g. "GOOJF ×2");
  styling/representation otherwise free.
- **Log fixtures:** the message-log region renders a few placeholder fixture
  entries with no normative ordering; nothing here binds US-F13.4 (ordering,
  semantics, fixtures replaced there).
- **Dev buttons:** the controls bar is an empty placeholder plus temporary
  dev buttons opening the six overlay stubs (no commands issued — UI-14/NFR-5
  untouched); file-marked for removal when US-F13.3 lands.
- **Mobile floor:** support down to **360 px** width; the three-region
  collapse (board pans, roster → summary, feed + controls fixed) applies at
  ≤767 px breakpoints per UI-9/D16; portrait + landscape usable (NFR-6).

**As a** player on desktop or mobile
**I want** one fixed screen with the board centre, a side panel (roster +
message log) and a controls bar at the bottom, plus deed views by tapping
board spaces **so that** I always know cash balances, board state and what is
asked of me, on any device.

**Rules in force:** desktop regions per UI-9: board centre; side panel with
the player roster — name, token mark, **cash balance**, Jail/GOOJF/
bankrupt status, for *all* players — above the persistent message log; fixed
bottom controls bar. Situation flows open as modal overlays on top:
auction (UI-1), buy offer (FR-E1), trade (UI-3), settlement (UI-5),
jail turn (UI-7), insolvency (UI-8). Mobile per NFR-6/D16: the board
pans/scrolls, the roster collapses into a compact summary tap-target, feed +
controls stay fixed at the bottom; portrait and landscape both work.
Deed cards (price, rent schedule, house/hotel cost, mortgage value — FR-B2)
open by tapping an owned board space (read-only for others' deeds) and from a
side-panel deed list grouped by colour group; text paraphrased (NFR-7).

**Acceptance criteria:**
- [x] Desktop shows exactly the three regions (board / roster+log / controls
  bar); no flow-specific layout changes.
- [x] The roster shows every player's name, token mark, cash balance, and
  Jail/GOOJF/bankrupt status, updating from engine state only.
- [x] Tapping any owned board space opens the Title Deed card for that
  property; the side-panel deed list opens the same views.
- [x] All six situation overlays open modally above this layout.
- [x] On a phone viewport the board pans/scrolls, the roster collapses to a
  summary, feed and controls bar remain fixed; portrait and landscape both
  usable (NFR-6).

## US-F13.2 — Board rendering and token animation
Trace: UI-10, UI-11, FR-B1, FR-L1, FR-J2, FR-I2, FR-I6, FR-M5, NFR-2, NFR-3,
NFR-7, [[decisions]] D5, D16, D18, D19
Status: Done (reviewed 2026-10-20)

Clarification (2026-10-20, two via user Q&A — architect-raised gaps):
- **Non-dice movement pacing ([[decisions]] D18):** card/teleport moves
  (Chance/Community Chest "go back 3", "advance to <space>") animate
  **step-by-step along the board-order path** exactly like a dice roll — the
  engine read model emits the ordered space list for these events. A **jailing**
  move (Go-To-Jail corner, Go-To-Jail card, third consecutive doubles —
  FR-I2 causes, FR-D3) is the single exception: it plays **one direct slide**
  to the Jail corner, never walking the path (visually consistent with "no GO
  salary for jailing", FR-G4/FR-I2). UI-11's "moved token" is read as this
  split; D16/6 confirmed for dice + card moves.
- **Bankrupt token (FR-M5 confirmed):** when a player goes bankrupt, their
  token is **removed** from every peer's board — never rendered greyed or
  marked. This restates FR-M5 ("token removed from all replicas consistently")
  and [[f11-debt-bankruptcy-win]] US-F11.6 for the board renderer; the
  transient "bankrupt status" wording in UI-9's roster refers to engine state
  during the bankruptcy flow, not a persistent boarded ghost.

**As a** player
**I want** an original flat vector board that reflects all state — ownership,
buildings, mortgages, jail/visiting, token positions, animated movement —
**so that** the board is a live picture of the deterministic state (NFR-2).

**Rules in force:** one fixed classic 40-space board (FR-B1, D5) rendered as
original CSS/SVG flat vector art with colour-group bands and space names from
the named board set ([[decisions]] D19 — UI-10 amended 2026-10-21; D4/NFR-7
IP posture unchanged: no trademarked board-game brand, no quoted rule prose).
Ownership is shown in the owner's player colour; house/hotel markers match
the group's building model (FR-J2 states); a mortgaged property renders
visibly face-down/greyed (FR-L1); the Jail corner distinguishes imprisoned
from Just Visiting tokens (FR-I2/FR-I6). Tokens animate **step-by-step
along the movement path**, identically on all peers (UI-11); card advances
and back-moves walk the board-order path, a jailing move slides directly
to the Jail corner (D18); the dice result is visible with the movement.
A bankrupt player's token is removed from every peer's board (FR-M5).
Animation is presentation-only — it
never gates command submission/processing and replay derives the final
space regardless (NFR-3).

**Acceptance criteria:**
- [ ] The board renders 40 spaces per FR-B1 data with colour-group bands and
  names from the named board set (D19); no trademarked board-game brand or
  quoted rule text anywhere in the graphics (NFR-7).
- [ ] Every owned property displays its owner's player colour; a mortgaged
  property displays a face-down/greyed state (FR-L1).
- [ ] House/hotel markers on Sites match engine state exactly (0–4 houses /
  hotel, FR-J2 model).
- [ ] The Jail corner shows imprisoned vs Just Visiting tokens distinctly
  (FR-I2/FR-I6).
- [ ] A dice roll animates the token step-by-step to the destination on every
  peer; the final space equals the replay-derived space (NFR-3).
- [ ] A card advance ("advance to <space>") or back-move ("go back 3")
  animates the token step-by-step along the board-order path the engine read
  model emits, on every peer (D18).
- [ ] A jailing move (Go-To-Jail corner/card, third consecutive doubles)
  animates as one direct slide of the token to the Jail corner,
  without walking intervening spaces (D18, FR-I2).
- [ ] When a player goes bankrupt (FR-M5), their token is removed from every
  peer's board render — no greyed or marked remnant remains
  ([[f11-debt-bankruptcy-win]] US-F11.6).
- [ ] Animation delay never delays command processing; interactions work while
  an animation is in flight (UI-11).

## US-F13.3 — State → available-controls mapping (binding)
Trace: UI-14, NFR-5, UI-2, UI-1, UI-7, UI-3, UI-5, UI-8, FR-D5, FR-D2, FR-E1, FR-I3, FR-I5, FR-L1/L2, [[business-requirements]] A2, [[decisions]] D3, D13, D16, D17, [[adr-0001-network-architecture]]
Status: Done (reviewed 2026-10-21)

*Forward note (2026-10-21, [[adr-0004-i18n-strategy]]):* US-F15.1
([[f15-localization]]) rechannels this mapping's rendered strings — control
labels and reasons/status — into typed ids (`ControlId`, `ReasonCode`,
`{ code, params? }`) formatted from the i18n catalog. States, controls and
availability are unchanged; this table stays normative.

Clarification (2026-10-21, delivery scope — mapped against deterministic
fixture scenarios; the real networked engine F1–F12 has not landed):
- Sequencer-rejection (AC-1) and any-time command ownership (AC-9) are
  enforced **mapping-side** now; engine-side enforcement is owned by
  [[f02-setup-first-turn]] F2/F3.
- Buy's "cash checked" is enforced mapping-side against the authoritative
  deed price data; the dialog re-checks at submission when
  [[f04-buying-auctions]] F4 lands.
- Pay £50 stays enabled with insufficient cash — pressing routes the
  attempt into the debt machinery ([[f07-taxes-free-parking-jail]]
  US-F7.5 pattern).
- Build/Sell + Mortgage/Lift remain visible-disabled pending
  [[f08-building-selling]] US-F8.2 / [[f10-mortgages]] US-F10.1;
  Winner screen pending [[f11-debt-bankruptcy-win]] US-F11.5
  (REMOVE-IN markers).

**As a** player
**I want** the controls area to offer exactly the actions the rules allow me
*right now*, with unavailable-but-applicable controls disabled *with the
reason* and impossible controls hidden **so that** the UI never lies about
what the engine would accept (NFR-5).

**The mapping (normative for presentation):**

| # | Game state | Active / involved player | Every other player |
|---|---|---|---|
| 1 | My turn, awaiting roll (not jailed) | **Roll**. Plus any-time: Build/Sell, Trade, Mortgage/Lift. | — |
| 2 | I landed on an unowned property; buy decision pending (FR-E1) | **Buy** (deed price, cash checked) / **Decline** (→ immediate auction, D2). Any-time controls remain (A2 pauses them only once the auction opens). | Waiting indicator; any-time controls available *until the auction opens* (A2). |
| 3 | Auction open (UI-1: decline FR-E2 / post-bankruptcy FR-M2 / stock shortage FR-J6) | *My bidding slot:* **Bid** (any amount > current) / **Pass**. *Not my slot:* Bid/Pass disabled ("Waiting for N to bid"). *Passed or cannot outbid:* controls disabled with reason. | Bid/Pass disabled unless their slot; **any-time actions (build/sell/trade/mortgage) suspended for all** with reason "Auction in progress" (A2). Roll blocked until resolution (FR-D5). |
| 4 | Away from controls: my turn, landed space resolved, rolled doubles (FR-D2) | **Roll** (again). | Waiting indicator. |
| 5 | Card drawn / tax / routine rent (UI-6, D9): auto-resolving | No action — event auto-resolves; log + toast show it. | Same. |
| 6 | My jailed turn start (UI-7): | **Pay £50** / **Use GOOJF** (hidden if none owned) / **Roll** (doubles release; non-doubles fails this jailed turn). Insufficient cash for £50 → routes to the debt machinery (F7 US-F7.5 pattern). Plus any-time controls (FR-I5). | Waiting indicator; any-time controls available. |
| 7 | Jailed, failed roll turn 1–2 | Next jailed turn re-offers the three options (FR-I3). | — |
| 8 | Jailed turn 3 failed | No control — £50 auto-charged, final roll moves the token (FR-I4). | Same (log shows auto-fine). |
| 9 | Escalated debt pending (UI-5; **blocking** per D13) | *Debtor:* structured settlement proposal (cash + properties @ agreed values), insolvency-wizard actions (sell buildings / mortgage / trade offers, UI-8). *Creditor:* **Accept** / **Reject** / **Counter**. | Rolls blocked; **any-time actions suspended** with reason "Debt resolution in progress" — transfers/auctions must not be raced (D13 rationale). Participants keep their dialog controls. |
| 10 | Open trade offer awaiting me (UI-3) | **Accept** / **Reject** (whitelisted owner-only command, NFR-5); FR-L4 mortgage-choice prompt if a mortgaged property is in the offer (F9 US-F9.3). | Waiting indicator for that offer; any-time controls available. |
| 11 | My landed space fully resolved, no doubles | No control — turn ends **automatically**; next player's state 1 begins (FR-D5, D16/5: no End-turn button). | — |
| 12 | Other player's turn (default ambient state) | — | Waiting indicator; **any-time controls active**: Build/Sell (UI-2), Trade (UI-3), Mortgage/Lift (D17, FR-I5). |
| 13 | Game over (FR-M4) | **Winner screen** + **Close room**. | Winner screen. |

**Standing rules for every row:** an unavailable-but-applicable control is
disabled with its reason visible; a state-impossible control is hidden
(UI-14/D16). The UI never activates a control whose command class the
sequencer would reject (NFR-5; any-time commands accepted only from their
legitimate owner). Any-time controls = build (FR-J3), sell (FR-K1), trade
initiate/accept (FR-K5), mortgage/lift (FR-L1/L2 + D17) — usable during
others' turns and from Jail (FR-I5), suspended during auctions (A2) and
escalated debt resolution (D13). Spectator mode does not exist in v1
([[business-requirements]] §2).

**Acceptance criteria:**
- [x] Every state above presents exactly its mapped controls; no state offers
  an active control the engine's turn-lock would reject (NFR-5).
- [x] A control unavailable to this player but applicable to the state is
  visible-disabled with the reason ("Waiting for Anna's roll", "Auction in
  progress"); state-impossible controls are hidden (UI-14).
- [x] Roll is refused-and-explained while landing resolution or escalated
  debt resolution is outstanding (FR-D5, D13); routine rent never triggers
  the block (D9).
- [x] The buy decision offers only Buy/Decline to the landing player; Decline
  immediately opens the auction for all (D2).
- [x] During any open auction, all any-time actions are suspended for all
  players with the reason visible (A2); bidding slots enforce turn order.
- [x] The jailed player sees exactly Pay £50 / Use GOOJF / Roll at each jailed
  turn start (FR-I3); Use-GOOJF is hidden while none is owned; the third
  failed turn needs no confirmation (FR-I4).
- [x] During escalated debt resolution only the participants have dialog
  controls; other players' any-time actions are suspended with the blocking
  reason shown (D13).
- [x] Turn end requires no button: once the landing is resolved and no
  doubles roll remains, the next player's Roll state appears (FR-D5, D16/5).
- [x] During other players' turns, any-time commands issue successfully and
  are accepted only from the command's legitimate owner (whitelisting, NFR-5).
- [x] The mapping derives from engine state only — no client-side hidden state
  (NFR-2).

## US-F13.4 — Notifications & messages area
Trace: UI-13, UI-6, NFR-1, [[decisions]] D9, D13, D16
Status: Done (reviewed 2026-10-21)

*Forward note (2026-10-21, [[adr-0004-i18n-strategy]]):* US-F15.1
([[f15-localization]]) rechannels the log's rendered `text` into
discriminated payloads per `LogKind`, formatted from the i18n catalog —
*what* is logged and when it toasts/blocks is unchanged; this story's
semantics stay normative.

Clarification (2026-10-21, all three via user Q&A — architect-raised gaps,
defaults confirmed):
- **Auto-open scope:** the area auto-opens only the overlays the state→controls
  mapping cannot express — settlement (UI-5) and jail (UI-7). The buy offer
  (FR-E1) and the "my bidding slot" auction view stay owned by US-F13.3's
  mapping (rows 2–3) and do **not** toast-and-open from the notification area.
- **Informational toast scope (F13.3 row 5):** routine auto-resolving events —
  rent (UI-6/D9), taxes, card draws, GO salary, jail turn starts/ends — toast
  **only the affected participants** (`entry.players` contains me; FR-F6
  notifies owner and payer). The permanent log entry is still visible to
  everyone; no broadcast toasts.
- **Blocking visibility for bystanders:** non-participants get **no toast**
  when an auction opens or debt escalates (D13/A2); blocking visibility for
  them is the log entry's visible "Next roll blocked" tag (AC-4). Toast +
  overlay remain participant-only.

**As a** player
**I want** a persistent, scrolling message log of every game event plus
toasts for what needs my action, with blocking situations visibly marked
**so that** nothing is missed and the blocking/non-blocking distinction is
understandable at a glance.

**Rules in force:** the log records dice results, routine rent charges
(amount + payer, auto-collected and non-blocking per UI-6/D9), card draws,
trades, auction bids/results, taxes, GO salary, jail events and
connection/join/leave/reconnect messages (NFR-1, F1) — each entry
correlating with the engine command(s) behind it (replay/audit posture,
NFR-3). Events that require *this player's* action also surface as toasts
and open their overlay (UI-5 settlement, UI-7 jail). Blocking situations —
open auction (A2) or escalated debt resolution (D13) — are marked as
blocking so players know the next roll is held; routine rent entries are
not marked blocking (D9/D13 distinction visible).

**Acceptance criteria:**
- [x] Every logged command's user-visible effect appears in the log, on all
  peers; the log survives resume (state replay, NFR-3).
- [x] Routine rent entries show payer, owner and amount and carry no blocking
  indication (UI-6, D9).
- [x] Escalated debt and open-auction entries are visibly marked as blocking
  ("next roll blocked", D13/A2).
- [x] Events requiring player action additionally toast and open their
  overlay; toasts never replace the permanent log entry.
- [x] Connection events (peer join/leave, reconnection, state self-heal) appear
  in the log (NFR-1, [[f12-connection-robustness]]).

## US-F13.5 — Mortgage / lift are whitelisted any-time controls
Trace: FR-L1, FR-L2, UI-2, D17, NFR-5, [[adr-0001-network-architecture]], [[f10-mortgages]]
Depends on: US-F10.1 ([[f10-mortgages]]) · US-F10.2 · US-F8.2 ([[f08-building-selling]]) — mortgage actions + whitelist pattern
Status: Ready

**As a** property owner
**I want** to mortgage or lift a mortgage at any moment — including during
other players' turns — **so that** I can raise or spend cash exactly as the
any-time family of rules intends (user decision [[decisions]] D17,
amending UI-2/NFR-5's whitelist alongside build/sell/trade).

**Rules in force:** property-level guards unchanged and shown inline:
mortgaging requires all buildings on the property (and its whole colour
group, FR-K3/FR-L1) sold first; lifting costs mortgage amount + 10%
(FR-L2); mortgaged property collects no rent (FR-F5/FR-L3) and renders
face-down (UI-10). Commands are engine-validated by command ownership, not
merely current player (NFR-5).

**Acceptance criteria:**
- [ ] Mortgage/lift controls appear for the owner in any game state, including
  during other players' turns and from Jail (FR-I5, D17).
- [ ] Mortgage is refused with a visible reason when any building stands on
  the property or its colour group (FR-L1/K3).
- [ ] Lift charges mortgage value + 10%, from cash, with the FR-L4
  "additional 10%" added when the property was taken over mortgaged
  (cross-ref [[f10-mortgages]] US-F10.2/10.3).
- [ ] A mortgage/lift command from owner ≠ current player is accepted by the
  engine (whitelisted category) and rejected from any other player (NFR-5).
