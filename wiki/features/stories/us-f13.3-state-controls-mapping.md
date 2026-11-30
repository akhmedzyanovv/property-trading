# US-F13.3 — State → available-controls mapping (binding)

**Feature:** [[f13-game-screen]] · **Traces:** UI-14, NFR-5, UI-2, UI-1, UI-7, UI-3, UI-5, UI-8, FR-D5, FR-D2, FR-E1, FR-I3, FR-I5, FR-L1/L2, [[business-requirements]] A2, [[decisions]] D3, D13, D16, D17, [[adr-0001-network-architecture]]
**Depends on:** — (no hard predecessor; controls bar of the [[us-f13.1-layout-roster-deeds]] layout — see the story-dependency table in [[features]])
**Status:** Done (reviewed 2026-10-21) · **Manual check:** pending

*Forward note (2026-10-21, [[adr-0004-i18n-strategy]]):* US-F15.1
([[f15-localization]] / [[us-f15.1-i18n-prep-typed-catalogs]]) rechannels this
mapping's rendered strings — control labels and reasons/status — into typed
ids (`ControlId`, `ReasonCode`, `{ code, params? }`) formatted from the i18n
catalog. States, controls and availability are unchanged; this table stays
normative.

**As a** player
**I want** the controls area to offer exactly the actions the rules allow me
*right now*, with unavailable-but-applicable controls disabled *with the
reason* and impossible controls hidden **so that** the UI never lies about
what the engine would accept (NFR-5).

**Context for the architect (rules in force):** the controls bar is one of the
three F13 regions ([[us-f13.1-layout-roster-deeds]]), and the table below is the
binding presentation contract: it must match the engine's turn-lock /
command-ownership model (NFR-5), accept any-time commands only from their
legitimate owner, and never offer an active control the sequencer would reject.
v1 has exactly two roll gates — an outstanding landing resolution (FR-D5) and
escalated debt resolution (D13); routine rent is never a gate (D9). Any-time
controls are build (FR-J3), sell (FR-K1), trade (FR-K5) and mortgage/lift
(FR-L1/L2, D17), usable during others' turns and from Jail (FR-I5) but
suspended during auctions (A2) and escalated debt (D13).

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

**Testing use cases:**

### TC-F13.3.1 — Own turn: roll, doubles, automatic turn end, waiting indicator (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; any-time
controls available (build/sell, trade, mortgage)
**Preconditions:** it is A's turn, awaiting the first roll; B is waiting.
**Steps:**
1. (2 tabs) On A's tab → Roll is active together with Build/Sell, Trade and
   Mortgage/Lift (row 1). On B's tab → a waiting indicator plus the active
   any-time controls (row 12).
2. A rolls a non-double → the landing resolves and, with nothing left to do,
   the turn ends without any button; B's Roll becomes active (rows 11 → 1,
   AC-1, AC-8).
3. A rolls doubles → after the landing resolves, Roll is offered to A again
   while B keeps waiting (row 4, AC-1).
4. Watch B's tab during A's turn → B's Roll is never active; any control that
   is applicable but not B's shows disabled with a reason naming A (AC-2).
5. Scan both control bars → no control appears that the rules do not allow in
   that state (no End-turn, no Bid with no auction, no Pay £50 outside jail)
   (AC-1, AC-2).
**Expected:** the controls tell the truth about whose turn it is, with no
End-turn button and no dead ends.
**Proves:** AC-1, AC-2, AC-8; UI-14, FR-D2, FR-D5, D16(5).
**Status:** pending

### TC-F13.3.2 — Buy/decline, then an auction that suspends everyone's any-time actions (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game; an
unowned property ahead of A; each player holding enough cash to bid and at
least one buildable/mortgageable property for the any-time controls
**Preconditions:** it is A's turn; note the deed price of the property A will
land on.
**Steps:**
1. (3 tabs) A lands on an unowned property → A sees only Buy (deed price, cash
   checked) and Decline; B and C see a waiting indicator with their any-time
   controls still active (row 2, AC-4).
2. A declines → the auction opens immediately for all three tabs (row 3,
   AC-4).
3. On all three tabs check Build/Sell, Trade and Mortgage/Lift → each is
   disabled with the reason "Auction in progress" (AC-5).
4. Check B's and C's Bid/Pass while it is A's slot → disabled with "Waiting
   for … to bid"; when their slot comes, Bid/Pass become active (AC-5).
5. Bid, pass and let one standing bidder remain → the sale executes
   automatically and the any-time controls re-enable on every tab (AC-5).
6. Try to roll from any tab while the auction is open → refused with an
   explanation, no error storm (AC-3).
**Expected:** the auction is an exclusive, ordered interlude; outside it the
any-time family works for everyone.
**Proves:** AC-3, AC-4, AC-5; UI-1, FR-E1, FR-E2, FR-D5, A2.
**Status:** pending

### TC-F13.3.3 — Jailed turn: three options, hidden GOOJF, auto-fine on the third failure (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded with
A in Jail and no GOOJF card, then a second run with A holding one GOOJF card;
enough cash for the £50 fine
**Preconditions:** it is the start of A's first jailed turn.
**Steps:**
1. (2 tabs) A's jailed turn start → exactly Pay £50 / Roll are offered, with
   Use GOOJF hidden because none is owned; B sees a waiting indicator with
   any-time controls active (row 6, AC-6).
2. A fails to roll doubles twice → each of the next jailed turn starts
   re-offers the same three-option choice without the fine being charged
   (row 7, AC-6).
3. On the third failed jailed turn → the £50 is charged automatically and the
   final roll moves the token, with no confirmation step (row 8, AC-6).
4. In the second run (A holds a GOOJF card) → Use GOOJF is visible at the
   jailed turn start and surrendering it releases A without a fine (AC-6).
5. Try a jail-invalid action (e.g. Roll for B while A is jailed) → refused at
   the sequencer with the reason shown, and A's any-time build/sell/trade
   remains usable from Jail (AC-2, FR-I5).
**Expected:** jail offers exactly the rule's three exits and closes itself
after three failed turns, with no hidden extra choices.
**Proves:** AC-2, AC-6; UI-7, FR-I3, FR-I4, FR-I5.
**Status:** pending

### TC-F13.3.4 — Escalated debt blocks the roll; bystanders are suspended, then the game ends (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so
that B lands on A's property with less cash than the rent, and C is solvent
with buildable property
**Preconditions:** it is B's turn; A is the creditor; C is a bystander.
**Steps:**
1. (3 tabs) B lands and cannot pay in full → the settlement dialog opens for B
   and A (proposer / acceptor), while C gets the log entry only (row 9,
   AC-7).
2. On C's tab, check Roll and the any-time controls → Roll is blocked and
   Build/Sell, Trade, Mortgage/Lift are suspended with "Debt resolution in
   progress" (AC-7).
3. Attempt to roll from C's tab and from B's tab → both refused with the
   reason, no error storm (AC-3, AC-7).
4. On B's and A's tabs → B has the settlement/insolvency actions and A has
   Accept / Reject / Counter; no other player has those controls (AC-7).
5. Resolve the debt (settlement accepted, or the insolvency flow ends in
   bankruptcy) → the block lifts and the next Roll becomes active (AC-3,
   AC-7).
6. If the bankruptcy leaves one player standing → the winner screen plus
   Close room replace the controls on every tab (row 13, AC-1).
**Expected:** a pending escalated debt is the one routine-looking event that
visibly holds the table, and only its participants can act.
**Proves:** AC-1, AC-3, AC-7; UI-5, UI-8, FR-D5, D13.
**Status:** pending

### TC-F13.3.5 — Trade offer and any-time command ownership outside my turn (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with A on
their own turn and B holding a property A wants; both players owning a
property they could mortgage
**Preconditions:** it is A's turn; B's trade composer is available.
**Steps:**
1. (2 tabs) B composes and sends a trade offer → A sees Accept / Reject and
   nothing more for that offer; B sees a waiting indicator for it while B's
   any-time controls stay active (row 10, AC-1, AC-2).
2. A accepts → the trade executes atomically and the offer controls disappear
   from both tabs (row 10).
3. (2 tabs) While it is A's turn, B mortgages a property and builds on a full
   colour group → both commands are accepted from B, the non-current player
   (AC-9).
4. Attempt the same any-time command for A's property from B's tab → refused
   as not the legitimate owner, with the reason shown (AC-9, NFR-5).
5. Look at the control bar on both tabs during A's turn → A's Roll is active,
   B's Roll is disabled with "Waiting for A's roll" while B's any-time actions
   stay live (row 12, AC-2).
**Expected:** any-time actions work from outside your own turn, but only for
your own assets — the UI and the sequencer agree.
**Proves:** AC-1, AC-2, AC-9; UI-2, UI-3, NFR-5, D17.
**Status:** pending

**Resolutions / notes:**
- *Forward note (2026-10-21):* the string channel changes under US-F15.1 but
  the states, controls and availability above stay normative
  ([[adr-0004-i18n-strategy]]).
- *AC-2 example wording (clarified 2026-10-23, user-confirmed during
  [[us-f03.1-roll-and-move]] TC review):* AC-2's "Waiting for Anna's roll" is
  the row-12 **waiting-indicator status** text, not a disabled Roll control —
  in row 12 the non-active player gets **no Roll control** (as shipped, see
  the controls-bar row-12 contract). Disabled-with-reason applies to a
  control applicable to but blocked for *its own owner* (e.g. a roll-off
  seat's already-rolled Roll, D16(4)), never to another player's roll.
- *Clarification (2026-10-21, delivery scope — mapped against deterministic
  fixture scenarios; the real networked engine F1–F12 has not landed):*
  - Sequencer-rejection (AC-1) and any-time command ownership (AC-9) are
    enforced **mapping-side** now; engine-side enforcement is owned by
    [[f02-setup-first-turn]] F2/F3.
  - Buy's "cash checked" is enforced mapping-side against the authoritative
    deed price data; the dialog re-checks at submission when
    [[f04-buying-auctions]] F4 lands.
  - Pay £50 stays enabled with insufficient cash — pressing routes the
    attempt into the debt machinery ([[us-f07.5-auto-fine-after-three-turns]]
    pattern).
  - Build/Sell + Mortgage/Lift remain visible-disabled pending
    [[us-f08.2-build-sell-panel-any-time]] / [[us-f10.1-mortgage-property]];
    Winner screen pending [[us-f11.5-winner-screen]]
    (REMOVE-IN markers).
- *Coverage note:* multi-tab journeys above carry the user-observable half of
  every row; "the mapping derives from engine state only" (AC-10) is
  structural and proven by the mapping's unit tests over seeded engine states.
- The mortgage/lift family added by D17 has its own story:
  [[us-f13.5-mortgage-lift-any-time]].
- *Amended 2026-11-30 ([[decisions]] D45, [[us-f13.17-mobile-modals-stable-controls]]):* For mobile and desktop click-target stability, `<app-controls-bar>` renders into a fixed-coordinate 2-row layout where **Row 1 Slot 1** stays reserved in place across all states (displaying `Roll` / `Roll again` / `Buy` when active, or a disabled/muted waiting state off-turn — refining the 2026-10-23 row-12 "no Roll control" layout note purely for spatial stability while preserving NFR-5 disabled truthfulness), **Row 1 Slot 2** holds the paired primary decision (`Decline`, `Pay £50`, `Accept`, `Bid`, `Settlement`/`Accept`, `Close room`), **Row 2** holds the fixed 3-column any-time actions (`Build / Sell`, `Trade`, `Mortgage / Lift`), and extra contextual actions (`Use GOOJF`, `Reject`, `Pass`, `Insolvency`, `Declare Bankruptcy`, `Counter`) plus status/reason readouts render in a non-shifting contextual band/modals.
