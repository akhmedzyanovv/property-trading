# US-F8.2 — Build/sell panel available at any time with owner-whitelisted commands

**Feature:** [[f08-building-selling]] · **Traces:** FR-J3, FR-I5, UI-2, NFR-5, [[adr-0001-network-architecture]], [[glossary]] Turn lock
**Depends on:** [[us-f08.1-even-build-complete-group]] — panel enforces build rules
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player
**I want** my build & sell panel available at any moment — during my turn,
during others' turns, between turns, even from Jail — **so that** the "any
time" physical rule survives the turn-based app.

**Context for the architect (rules in force):** "any time" commands issued by a
non-active player must pass the turn lock by explicit whitelist: the engine
validates `command.playerId == owner of the action` for these whitelisted
categories (build/sell/trade acceptance), not merely `== current player` (UI-2,
NFR-5, [[adr-0001-network-architecture]]). Stock and cash are still checked
normally. The panel is the UI-2 surface presented on the [[f13-game-screen]]
layout ([[us-f13.3-state-controls-mapping]]); it shows eligible groups, even-build/even-
sell state and Bank stock inline, with cost/refund previews from the printed
deed prices (FR-J3). The same whitelist family covers mortgage/lift per
[[decisions]] D17.

**Acceptance criteria:**
- [x] The build & sell panel opens from any game state for its owner.
- [x] Eligible colour groups are highlighted; even-build/even-sell rules and
  Bank stock counters are shown inline, before submitting.
- [x] Cost/refund previews use the deed's printed price (house/hotel cost)
  (FR-J3).
- [x] A build command from owner ≠ current player is accepted by the engine
  because its category is whitelisted, and is rejected for any other player
  than the legitimate owner (NFR-5, UI-2) — no one else can build on my
  sites.
- [x] Buildable from Jail (FR-I5).

**Testing use cases:**

### TC-F8.2.1 — Build during another player's turn with inline previews and stock (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A owning a
complete buildable colour group; B the active player; Bank stock available
**Preconditions:** B's turn is active (not between rolls); A has enough cash;
note A's cash and the house stock counter.
**Steps:**
1. (2 tabs) While B is mid-turn, A opens the build & sell panel → it opens for
   A with no turn restriction (AC-1).
2. Inspect the panel → A's eligible colour groups are highlighted, and the
   even-build state plus Bank stock counters are visible before submitting
   (AC-2).
3. Read the cost preview for one house → it equals the deed's printed house
   price, and a sell preview equals half that price (AC-3).
4. Submit a legal build → it is accepted although A is not the active player;
   A's cash drops by the printed price and the house appears on both tabs
   (AC-4).
5. Check B's view → B sees the new building, and B's turn continues normally
   (AC-4 baseline).
**Expected:** the panel is genuinely "any time", with all enforcement
information visible before a command is sent and an accepted owner command
landing on every peer.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-J3, UI-2, NFR-5.
**Status:** passed

### TC-F8.2.2 — No one else can build on my Sites; I can build from Jail (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; A owning a
complete group; a way to jail A (any cause)
**Preconditions:** A owns the group; B has enough cash; no buildings yet.
**Steps:**
1. (2 tabs) B opens the build panel and looks at A's group → the group is not
   buildable for B; an attempted command is rejected, so B cannot build on A's
   Sites (AC-4).
2. A is sent to Jail → A opens the build panel from Jail → it opens normally
   (AC-5).
3. A builds a legal house from Jail → the build succeeds; cash and stock
   update on both tabs (AC-5).
4. Confirm A remains in Jail after building and that no turn was consumed
   (AC-5).
**Expected:** ownership — not turn position — decides who may build, and Jail
does not remove the right.
**Proves:** AC-4, AC-5; UI-2, NFR-5, FR-I5.
**Status:** passed
