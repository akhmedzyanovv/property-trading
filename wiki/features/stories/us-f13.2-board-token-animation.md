# US-F13.2 — Board rendering and token animation

**Feature:** [[f13-game-screen]] · **Traces:** UI-10, UI-11, FR-B1, FR-L1, FR-J2, FR-I2, FR-I6, FR-M5, NFR-2, NFR-3, NFR-7, [[decisions]] D5, D16, D18, D19
**Depends on:** — (no hard predecessor; the board region of the [[us-f13.1-layout-roster-deeds]] layout — see the story-dependency table in [[features]])
**Status:** Done (reviewed 2026-10-20) · **Manual check:** pending

**As a** player
**I want** an original flat vector board that reflects all state — ownership,
buildings, mortgages, jail/visiting, token positions, animated movement —
**so that** the board is a live picture of the deterministic state (NFR-2).

**Context for the architect (rules in force):** one fixed classic 40-space
board (FR-B1, D5) rendered as original CSS/SVG flat vector art with
colour-group bands and space names from the named board set ([[decisions]] D19
— UI-10 amended 2026-10-21; D4/NFR-7 IP posture unchanged: no trademarked
board-game brand, no quoted rule prose). Ownership is shown in the owner's
player colour; house/hotel markers match the group's building model (FR-J2
states); a mortgaged property renders visibly face-down/greyed (FR-L1); the
Jail corner distinguishes imprisoned from Just Visiting tokens (FR-I2/FR-I6).
Tokens animate **step-by-step along the movement path**, identically on all
peers (UI-11); card advances and back-moves walk the board-order path, a
jailing move slides directly to the Jail corner (D18); the dice result is
visible with the movement. A bankrupt player's token is removed from every
peer's board (FR-M5). Animation is presentation-only — it never gates command
submission/processing and replay derives the final space regardless (NFR-3).
Rendering derives from engine state only (NFR-2): the board is never stateful.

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
  ([[us-f11.6-bankrupt-mesh-exit]]).
- [ ] Animation delay never delays command processing; interactions work while
  an animation is in flight (UI-11).

**Testing use cases:**

### TC-F13.2.1 — The board mirrors engine state: 40 spaces, owners, mortgage, buildings, jail (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded with
A owning a Site in a full colour group with 2/3 Sites built (houses on one,
none on another), one mortgaged Station, one mortgaged Site, and one player in
Jail while another sits on Just Visiting
**Preconditions:** game screen open in both tabs; note the seeded ownership and
building counts.
**Steps:**
1. (2 tabs) Count the board spaces and check the colour bands → 40 spaces, 8
   colour groups, 4 Stations, 2 Utilities, corners and card/tax spaces, with
   names from the named board set (AC-1).
2. Scan the board art and any deed text for brand or rule prose → no
   trademarked board-game brand and no quoted rule text appears (AC-1).
3. Look at the owned properties → each carries its owner's player colour
   (AC-2).
4. Look at the mortgaged Station and Site → both render face-down/greyed
   (AC-2).
5. Compare the built Sites with the seeded counts → the house/hotel markers
   match exactly (0–4 houses / hotel) (AC-3).
6. Look at the Jail corner → the imprisoned token and the Just Visiting token
   are visually distinct (AC-4).
7. (2 tabs) Change cash/ownership in tab B (e.g. buy an unowned property) →
   tab A's board repaints the same ownership without a reload (AC-2).
**Expected:** the board is a faithful, non-trademarked picture of the
deterministic state, identical on both peers.
**Proves:** AC-1, AC-2, AC-3, AC-4; UI-10, FR-B1, FR-J2, FR-L1, FR-I2/I6,
NFR-7, D19.
**Status:** pending

### TC-F13.2.2 — A dice roll walks the token step-by-step on both peers (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a player
positioned a few spaces before a known corner
**Preconditions:** it is A's turn; note A's start space.
**Steps:**
1. (2 tabs) Read the dice area → the two dice are visible before/with the
   movement (AC-5).
2. (2 tabs) A rolls → on both tabs the token moves space by space (not jumping)
   from its start space to a space exactly `sum` steps ahead (AC-5).
3. Compare the destination on both tabs with the space the log names → they
   agree, including a land-on-GO crossing (AC-5).
4. Reload tab B at that moment → the token re-renders on the same final space
   (replay-derived), never one step off (AC-5).
**Expected:** every peer watches the same step-by-step move and ends on the
replay-derived space.
**Proves:** AC-5; UI-11, NFR-3.
**Status:** pending

### TC-F13.2.3 — Card moves walk the path, a jailing move slides straight to Jail (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded with
the "advance to <space>" card and the "go back 3" card reachable, and a
Go-To-Jail card / third-doubles situation reachable
**Preconditions:** it is A's turn; note A's position and the card-space
position.
**Steps:**
1. (2 tabs) A draws "advance to <space>" → the token walks the board-order
   path step-by-step to the named space on both tabs (AC-6).
2. A draws "go back 3" → the token walks backwards through the intervening
   spaces on both tabs (AC-6).
3. (2 tabs) A is sent to Jail by a Go-To-Jail card → the token plays one direct
   slide to the Jail corner, never walking the intervening spaces (AC-7).
4. Repeat with the Go-To-Jail corner and then with the third consecutive
   doubles → both jailing causes slide directly as well (AC-7).
5. Compare the end state after each move on both tabs → the final space is the
   same everywhere and matches the log entry (AC-6, AC-7).
**Expected:** movement cards stay readable as paths, while jailing reads as a
single direct move — consistently on every peer.
**Proves:** AC-6, AC-7; UI-11, FR-G2, FR-I2, D18.
**Status:** pending

### TC-F13.2.4 — Animation never delays commands or blocks interactions (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; any-time
controls available (build/sell, trade, mortgage)
**Preconditions:** it is A's turn and an animation is about to start.
**Steps:**
1. (2 tabs) A rolls and, while the token is still walking, open the trade
   composer / a deed card → the control responds immediately; the animation
   keeps playing (AC-9).
2. While the same animation runs, resolve the landing outcome on A's tab (buy
   or decline) → the command is accepted without waiting for the animation to
   finish (AC-9).
3. Watch tab B during a rapid second roll (doubles) → the next movement starts
   on both peers without the previous animation holding it back (AC-9).
4. Compare the log with the board after the animations settle → the logged
   result matches the rendered destination, so the animation was cosmetic
   only (AC-9, NFR-3).
**Expected:** presentation never drives the engine — players are never made to
wait for an animation.
**Proves:** AC-9; UI-11, NFR-3.
**Status:** pending

### TC-F13.2.5 — A bankrupt player's token disappears from every board (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so
that B is one unpayable debt away from bankruptcy while A and C stay solvent
**Preconditions:** B's token is on the board in all three tabs.
**Steps:**
1. (3 tabs) B's debt escalates and B is declared bankrupt → in all three tabs
   B's token is removed from the board (AC-8).
2. Scan the board on each tab → no greyed, marked or ghost remnant of B's
   token remains anywhere on the track or in the Jail corner (AC-8).
3. Continue play (C rolls, A buys) → the board updates normally with B absent
   (AC-8).
4. Reload a tab and resume → the board derives from replay with B absent, no
   transient token re-appearing (AC-8).
**Expected:** bankruptcy visibly removes the player from every board, exactly
as FR-M5 states, leaving no half-rendered ghost.
**Proves:** AC-8; FR-M5, D18.
**Status:** pending

**Resolutions / notes:**
- *Clarification (2026-10-20, two via user Q&A — architect-raised gaps):*
  - **Non-dice movement pacing ([[decisions]] D18):** card/teleport moves
    (Chance/Community Chest "go back 3", "advance to <space>") animate
    **step-by-step along the board-order path** exactly like a dice roll — the
    engine read model emits the ordered space list for these events. A
    **jailing** move (Go-To-Jail corner, Go-To-Jail card, third consecutive
    doubles — FR-I2 causes, FR-D3) is the single exception: it plays **one
    direct slide** to the Jail corner, never walking the path (visually
    consistent with "no GO salary for jailing", FR-G4/FR-I2). UI-11's "moved
    token" is read as this split; D16/6 confirmed for dice + card moves.
  - **Bankrupt token (FR-M5 confirmed):** when a player goes bankrupt, their
    token is **removed** from every peer's board — never rendered greyed or
    marked. This restates FR-M5 ("token removed from all replicas
    consistently") and [[us-f11.6-bankrupt-mesh-exit]] for the board
    renderer; the transient "bankrupt status" wording in UI-9's roster refers
    to engine state during the bankruptcy flow, not a persistent boarded
    ghost.
- *Coverage note:* AC-1's "no trademarked brand / no quoted rule prose" half
  is walked in TC-F13.2.1 step 2; the data-side proof (names/prices/rents per
  FR-B1/D19) is automated in [[us-f02.1-board-domain-data]].
- *Amended 2026-11-30 ([[decisions]] D44, [[us-f13.16-board-ergonomics-toast-retirement]]):* Chance, Community Chest, Taxes, and Utilities render as icon-only tiles without visible space names or top bands (Tax tiles keep printed `£200`/`£100` amounts), and right-column spaces `31–39` align flush to `col: 13`.
