# US-F7.2 — Free Parking is a no-effect space, no jackpot

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-I1, [[decisions]] D3, [[glossary]] Free Parking
**Depends on:** [[us-f03.1-roll-and-move]] — landing
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player landing on Free Parking
**I want** nothing to happen there while all normal transactions remain
available **so that** strict classic play is preserved (D3: no jackpot, no
variant toggles).

**Context for the architect (rules in force):** Free Parking is a pure
no-effect space — no automatic cash movement in either direction (FR-I1). The
"any time" economy stays fully available while any token sits there: building,
selling, rent collection and trading (FR-I1; UI-2 with the NFR-5 whitelist,
[[f08-building-selling]] / [[f09-trading]]). No jackpot pot, accumulation or
house-rule toggle exists anywhere in the UI or engine ([[decisions]] D3) — this
is a strict-classic product posture, not a configurable choice.

**Acceptance criteria:**
- [x] Landing on Free Parking triggers no automatic cash movement, in either
  direction.
- [x] Buying/selling/building, rent collection and trading remain fully
  available while a token is there (FR-I1).
- [x] No jackpot or house-rule toggle exists anywhere in the UI (D3).

**Testing use cases:**

### TC-F7.2.1 — Free Parking does nothing, but the economy keeps running (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game; player B
owning a buildable colour group; the build & sell panel and trade composer
available ([[f08-building-selling]] / [[f09-trading]])
**Preconditions:** A is active; B is positioned to land on Free Parking; C owns
an unmortgaged property.
**Steps:**
1. (3 tabs) B lands on Free Parking → B's cash is unchanged and no payment is
   made in either direction; the log shows only the landing (AC-1).
2. With B's token on Free Parking, open B's build & sell panel → it opens and
   a legal build/sell succeeds (AC-2).
3. Open the trade composer between B and A → it opens and a trade can be
   completed (AC-2).
4. (3 tabs) C lands on A's property while B remains on Free Parking → rent is
   collected normally by A (AC-2).
5. Scan the game screen and any settings for a jackpot pot, accumulated
   fines, or a house-rule toggle → none exists (AC-3).
6. Advance B's turn normally → B rolls and leaves Free Parking with no
   penalty (AC-1 baseline).
**Expected:** the space is inert in both directions, while every transaction
rule behaves exactly as elsewhere on the board.
**Proves:** AC-1, AC-2, AC-3; FR-I1, D3.
**Status:** passed 2026-10-27

**Resolutions / notes:**
- **2026-10-27 Implementation close-out (Reviewer APPROVE):** Implemented in `resolveSpaceLanding` as an inert landing space that concludes landing without cash transfer, popups, or state side effects (FR-I1). UI-2 / NFR-5 any-time actions remain active for all players while on Free Parking. UI confirms no jackpot pool or house-rule toggle exists (D3). Automated engine and component tests verify inertness and transaction availability.
