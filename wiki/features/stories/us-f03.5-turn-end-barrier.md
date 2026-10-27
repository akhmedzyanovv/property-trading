# US-F3.5 — Turn ends only when the landing is fully resolved; next roll is refused

**Feature:** [[f03-turn-movement]] · **Traces:** FR-D5, FR-F6, FR-E2, NFR-5, [[decisions]] D9, [[glossary]] Turn lock, [[adr-0001-network-architecture]]
**Depends on:** [[us-f03.2-doubles-extra-roll]] / [[us-f03.4-go-salary]] — sequencer turn-barrier gate; its blockers come from successors (F4.1, F6.1, F11.1), no hard forward dep
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player waiting for my turn
**I want** the game to forbid the next roll until the previous player's
landing is completely resolved **so that** auctions or debt settlement can
never be skipped or raced.

**Context for the architect (rules in force):** *amended 2026-10-19
([[decisions]] D9, user decision resolving OQ2):* routine rent collection is
automatic and **non-blocking** — it no longer counts as an unresolved landing
for FR-D5. *Resolved 2026-10-19 ([[decisions]] D13, closing the OQ6
follow-on):* only an escalated debt — when the payer cannot pay in full and
the flow enters settlement/bankruptcy ([[f11-debt-bankruptcy-win]]) — holds
the next roll until its resolution completes; routine rent never does.

The enforced check is the v1 turn lock (NFR-5, [[glossary]] Turn lock):
`command.playerId == currentPlayer`, with any-time actions whitelisted per
UI-2/D17. UI-14 requires the *disabled-with-reason* presentation so that a
rejected control is never shown as active.

**Acceptance criteria:**
- [x] A turn for the active player ends only after the landing space's
  blocking resolution completes: any auction, any escalated debt settlement,
  any card resolution (FR-D5, [[decisions]] D9).
- [x] Routine automatic rent collection completes without holding the turn —
  it never triggers the FR-D5 barrier on its own (D9, FR-F6 as amended).
- [x] A roll command arriving from the *next* player while a *blocking*
  resolution is outstanding is rejected by the engine/sequencer (turn lock,
  `command.playerId == currentPlayer`, NFR-5).
- [x] Rejection is visible: the acting player sees their interface still
  waiting, not an error storm; no silent divergence is possible.
- [x] Turn-blocker state (e.g. "debt pending") is derived from state on all
  peers identically.

**Testing use cases:**

### TC-F3.5.1 — An open buy/auction decision holds the next roll (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; the buy
offer and auction ([[us-f04.1-buy-offer]], [[us-f04.2-auction-on-decline]])
**Preconditions:** player A is active and about to land on an unowned property.
**Steps:**
1. (2 tabs) A lands on an unowned property → the buy offer opens for A (AC-1).
2. Inspect B's controls → Roll is disabled with a reason saying the current
   player's landing is unresolved (AC-3, AC-4).
3. Try to make B roll (disabled control; engine would reject the command) →
   no error storm, both screens stay coherent (AC-4).
4. A declines → the auction opens and runs to completion → only then does the
   turn end and B's Roll become enabled (AC-1).
5. Compare both peers' blocker indicator (e.g. "auction open") → identical on
   both tabs (AC-5).
**Expected:** an auction or purchase decision is never skipped by the next
player's roll, and the wait is legible rather than an error.
**Proves:** AC-1, AC-3, AC-4, AC-5; FR-D5, FR-E2, NFR-5, D9.
**Status:** passed 2026-10-27

### TC-F3.5.2 — Routine rent never blocks; an escalated debt does (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with
[[f05-rent]], the insolvency/settlement flow
([[us-f11.1-structured-debt-settlement]]) and a way to raise cash
([[f08-building-selling]] / [[f10-mortgages]])
**Preconditions:** A owns no property; B owns a property A can land on; note
A's cash.
**Steps:**
1. (2 tabs) A lands on B's property and can pay the rent in full → the rent is
   collected automatically, A's turn ends normally and B's Roll is enabled
   immediately (AC-2).
2. Later, A lands on a property whose rent exceeds A's cash on hand → the
   settlement dialog opens instead of an auto-collection (AC-1).
3. Inspect B's controls while the debt is unresolved → Roll is disabled with
   the "debt pending"-style reason; an attempted roll is refused by the turn
   lock (AC-3).
4. Resolve the debt (raise cash via sell/mortgage, or complete the insolvency
   flow) → B's Roll becomes enabled once the resolution completes (AC-1).
5. Compare the blocker indicator on both tabs during the debt → the same
   "debt pending" state on both peers (AC-5).
**Expected:** the two gate conditions behave exactly as decided — routine rent
is invisible to the barrier, escalated debt holds it until resolved.
**Proves:** AC-1, AC-2, AC-3, AC-5; FR-D5, FR-F6, NFR-5, D9, D13.
**Status:** passed 2026-10-27
