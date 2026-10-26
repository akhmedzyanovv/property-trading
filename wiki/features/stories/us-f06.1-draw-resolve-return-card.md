# US-F6.1 — Draw top card, resolve fully, return to bottom

**Feature:** [[f06-cards]] · **Traces:** FR-G1, FR-G6, FR-C3, NFR-3, UI-9, UI-13, [[decisions]] D6, D16, [[adr-0001-network-architecture]]
**Depends on:** [[us-f02.4-seeded-decks]] — seeded decks
**Status:** Done (reviewed 2026-10-26) · **Manual check:** passed 2026-10-26

**As a** player landing on a Chance or Community Chest space
**I want** to draw the top card of the correct deck, have it resolved in full,
and only returned to the bottom afterwards **so that** the deck circulates
exactly like in the physical game.

**Context for the architect (rules in force):** deck order is fixed once at
game start by a recorded seed (FR-C3/D6, [[us-f02.4-seeded-decks]]) and is
replayed identically on every peer (FR-G6, NFR-3,
[[adr-0001-network-architecture]]). "Top" and "bottom" are positions in that
deterministic deck state, never UI bookkeeping. The card stays out of the deck
until its effect (money, movement, jailing, GOOJF, street repair) has fully
resolved; the space's turn-end barrier (FR-D5, [[us-f03.5-turn-end-barrier]])
waits for that resolution. A GOOJF card is the one exception to the
return-to-bottom rule while it is held ([[us-f06.5-goojf-holdings]]).

**Card resolution interaction & presentation (clarified 2026-10-26):**
- **Interaction (Option A — Auto-resolve baseline):** Routine card draws
  auto-resolve immediately within the landing resolution step
  ([[us-f13.3-state-controls-mapping]] Row 5: "auto-resolving | No action —
  event auto-resolves; log + toast show it"). No manual "OK" or "Acknowledge"
  control exists; turn end remains automatic once resolved (FR-D5, D16(5)).
  Only when an effect initiates a blocking follow-on flow (e.g. an advance
  card opens an auction in [[us-f06.2-advance-to-space-cards]], or a money card
  escalates to debt settlement in [[us-f06.3-money-cards]]) does resolution pause
  and hold the turn-end barrier until that interactive flow completes.
- **Presentation:** The drawn card's title and text surface via the persistent
  message log on all peers and an informational toast to the drawing player
  (UI-13, [[us-f13.4-notifications-messages]]). Per UI-9, modal overlays are
  strictly reserved for the six interactive flows (auction, buy offer, trade,
  settlement, jail turn, insolvency); no modal dialog or card inspect overlay
  is rendered for card draws.

**Acceptance criteria:**
- [x] The card drawn is the top card of the correct deck in the seeded order
  fixed at game start (FR-C3/D6, replayed identically on all peers).
- [x] The card is returned to the bottom of the same deck only after its
  effect is fully resolved (FR-G1); routine effects auto-resolve immediately
  without manual acknowledgment controls (US-F13.3 row 5), while the space's
  turn-end barrier (FR-D5) holds if a blocking follow-on flow is active.
- [x] Deck positions ("top", "bottom") are pure state, so a resumed peer
  continues the same sequence (FR-G6/NFR-3).
- [x] Card draw surfaces in the persistent message log on all peers and as an
  informational toast to the drawer (UI-13, US-F13.4); no modal overlay is
  shown (UI-9).

**Testing use cases:**

*Coverage note:* In the US-F6.1 baseline before follow-on card effects
([[us-f06.2-advance-to-space-cards]]–[[us-f06.5-goojf-holdings]]) land,
routine card draws auto-resolve immediately; the non-instantaneous resolving
state where the card is out of play while the turn barrier blocks is verified
via automated unit test fixtures (engine tests). Live multi-tab manual checking
of blocking follow-on card resolution is verified when US-F6.2/US-F6.3 land
(mirroring the [[us-f02.4-seeded-decks]] deferral posture).

### TC-F6.1.1 — Draw from the top, resolve, return to the bottom (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with a
seeded deck whose order is known/fixtured; card spaces reachable; a notepad
for the expected order
**Preconditions:** both peers hold the same seeded deck state; A is the active
player, positioned to land on Chance.
**Steps:**
1. (2 tabs) Land on Chance → the top card of the seeded order is drawn; the
   event appears in the log on both tabs and an informational toast displays
   to player A (AC-1, AC-4, UI-13).
2. For routine cards, the effect auto-resolves immediately without extra
   acknowledgment clicks; while any blocking follow-on effect is resolving,
   the next player's Roll stays blocked/disabled (AC-2, FR-D5).
3. Once resolution completes → the card moves to the bottom of the same deck,
   not to a discard area (AC-2).
4. Land on Chance again → the next card in the seeded order is drawn, not the
   previous one (AC-1).
5. Draw through the rest of the deck → each draw follows the seed, and after
   the last card the first card comes back from the bottom (AC-2).
6. Reload tab B (resume, [[us-f01.3-reconnect-resume]]) and draw the next card
   → it is the same card uninterrupted tab A would draw (AC-3).
7. Repeat the same sequence on the Community Chest deck → same behaviour in
   the other deck (AC-1, AC-2).
**Expected:** each deck circulates top→bottom in one fixed seeded order, with
the card out of play exactly while its effect resolves, announced via log and
toast without modal dialogs.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-G1, FR-G6, FR-C3, NFR-3, UI-9, UI-13, D6.
**Status:** passed 2026-10-26

## Resolutions / notes
- *Clarification (2026-10-26, architect Q&A):*
  - **Card Resolution Interaction (Option A — Auto-resolve baseline confirmed):**
    Routine cards auto-resolve and return to the bottom immediately within the
    turn landing resolution step (US-F13.3 Row 5; D16(5)). No manual
    acknowledgment ("OK" / "Acknowledge") button or command exists. In US-F6.1
    baseline, the intermediate "in-flight / resolving" barrier state is proven
    via unit test fixtures, while live multi-step blocking resolution is
    exercised when US-F6.2 / US-F6.3 land.
  - **Drawn Card Presentation (Log + Toast confirmed):** Rendering the card
    title and prose in the persistent log and displaying an informational
    toast to the drawer is normative (UI-13, US-F13.3, US-F13.4). Per UI-9,
    no modal overlay exists for card draws.
- *Implementation & review close-out (2026-10-26, reviewer APPROVE):*
  - Implementation verified green by Reviewer with full engine and unit test suite passing.
  - Pure card draw, resolution, and deck recirculation mechanics adhere to deterministic seeded order.
  - Presentation conforms to UI-13 (message log + toast notification) and UI-9 (no blocking modal overlays).
  - Story marked `Done (reviewed 2026-10-26)` with `Manual check: passed 2026-10-26` following user verification of TC-F6.1.1.
