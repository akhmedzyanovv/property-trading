# US-F5.3 — Utility rent as multiple of the last roll that moved the payer

**Feature:** [[f05-rent]] · **Traces:** FR-F3, FR-B2, NFR-3, [[decisions]] D8, [[glossary]] Utility
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f03.1-roll-and-move]] — last roll that moved the payer is movement state
**Status:** Done (reviewed 2026-10-26) · **Manual check:** passed 2026-10-26

**As a** payer landing on a Utility
**I want** the rent to be 4× (or 10× with both Utilities owned) of the dice
total of the roll that moved me onto the Utility **so that** the utility
multiplier is applied correctly regardless of landlord consolidation.

**Context for the architect (rules in force):** 4× the dice total of the roll
that landed the payer on the Utility; 10× if a single player owns both
Utilities. **Resolved (OQ1, [[decisions]] D8, user answer 2026-10-19):** when a
*card* lands the player on a Utility, the dice reference is the **last roll
that actually moved that player's token** — not the earlier landing roll that
led to the card space, and not a synthetic roll. The rent base is therefore
movement state ([[us-f03.1-roll-and-move]]) and must be replay-identical
(NFR-3, [[adr-0001-network-architecture]]). The 10× tier requires sole
ownership of both Utilities; no other consolidation rule applies.

**Acceptance criteria:**
- [x] Normal dice landing → rent = multiplier × sum of that roll.
- [x] Card-moved landing → rent = multiplier × the last dice roll that
  actually moved the payer's token (D8) — including when that roll was earlier
  in the movement chain than the card draw.
- [x] Both Utilities owned by one player → 10×; otherwise 4×.
- [x] The base roll is deterministic state (NFR-3): every peer recomputes the
  same rent after replay.

**Testing use cases:**

*Coverage note:* AC-2's card-moved landings and multi-card chains require seeded
decks and card resolution from [[f06-cards]] (not yet implemented in Wave 2); they
are currently covered by automated engine tests (`calculateUtilityRent`, `applyUtilityRentLanding`).
TC-F5.3.1 is the active manual check for this story. TC-F5.3.2 manual execution is deferred
until F6 lands.

### TC-F5.3.1 — Utility rent is 4× then 10× on dice landings (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A owns one
Utility and can afford the second; B positioned to land on a Utility with a
known dice total
**Preconditions:** A owns exactly one Utility; note A's and B's cash.
**Steps:**
1. (2 tabs) B rolls a known total and lands on A's Utility → the charge equals
   4 × that roll's total (AC-1, AC-3).
2. A acquires the second Utility → the deed view shows both Utilities owned by
   A (AC-3 baseline).
3. B rolls a different known total and lands on either Utility → the charge
   equals 10 × that roll's total (AC-3).
4. Compare the two tabs' rent entries → the same amounts and the same base
   rolls (AC-4).
**Expected:** the utility multiplier is always applied to the dice total that
moved the payer, with 10× only under sole ownership of both Utilities.
**Proves:** AC-1, AC-3, AC-4; FR-F3, D8.
**Status:** passed 2026-10-26

### TC-F5.3.2 — A card-moved Utility landing uses the last moving roll (2 tabs)
**Kind:** automated (manual verification deferred until F6 Cards lands) · **Needs:** two tabs in one room; a started game; a seeded
deck whose top card advances the player to a Utility; A owns both Utilities
**Preconditions:** B is positioned to land on the card space with a known dice
total; no other movement has occurred since that roll.
**Steps:**
1. (2 tabs) B rolls a known total (e.g. 7) onto the card space and draws the
   advance-to-nearest-Utility card → the token moves to a Utility (AC-2).
2. Check the rent → it equals 10 × 7, the dice total of the roll that moved
   B's token (AC-2, AC-3).
3. Confirm no fresh dice were rolled for the card move → the base shown is
   still that roll, not a synthetic value (AC-2).
4. Compare both tabs' rent entries → identical amount and base (AC-4).
**Expected:** a card landing never invents a dice value — the multiplier uses
the last real roll that moved the payer.
**Proves:** AC-2, AC-3, AC-4; FR-F3, D8, NFR-3.
**Status:** pending (automated tests green; manual run deferred to F6)

**Resolutions / notes:**
- *OQ1 resolved 2026-10-19* (user answer): card-moved Utility rent uses the
  last dice roll that actually moved the payer's token — recorded as
  [[decisions]] D8. The v2 alternative flow (fresh throw for the multiplier,
  fixed 10×) is deferred (D12) and is **not** part of this story.
