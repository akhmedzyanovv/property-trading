# US-F7.6 — Jail privileges and Just Visiting

**Feature:** [[f07-taxes-free-parking-jail]] · **Traces:** FR-I5, FR-I6, FR-F5, UI-2, NFR-5, [[us-f07.3-three-jail-causes]], [[glossary]] Jail / Just Visiting
**Depends on:** [[us-f07.3-three-jail-causes]] — jail/visiting state
**Status:** Ready · **Manual check:** n/a

**As a** jailed (or merely visiting) player
**I want** the standard rules: full transaction rights from Jail, none of them
penalised, and no penalty when merely passing the corner **so that** being
"imprisoned" matches the physical game.

**Context for the architect (rules in force):** Jail restricts movement only —
the prisoner keeps the full transaction set: collect rent, build, sell and
trade, including during other players' turns (FR-I5). Those are the
"any time" command categories that pass the turn lock through the UI-2/NFR-5
owner whitelist ([[adr-0001-network-architecture]]), so the jailed player is
not a special case for them. Rent collection while jailed is still capped by
FR-F5: nothing is collectable from a mortgaged property
([[us-f05.4-mortgaged-no-rent]]). Landing on the Jail corner while free is
Just Visiting — a harmless stop with no penalty and no rent (FR-I6,
[[us-f07.3-three-jail-causes]] for the distinction).

**Acceptance criteria:**
- [ ] While in Jail the player can still collect rent, build, sell and trade
  as usual — including during others' turns (FR-I5 with UI-2/NFR-5
  whitelisting).
- [ ] Rent collection while jailed is capped by FR-F5: no rent from mortgaged
  property (FR-I5 note).
- [ ] Landing on the Jail corner while not imprisoned marks the token Just
  Visiting: no penalty, no rent (FR-I6).

**Testing use cases:**

### TC-F7.6.1 — A jailed player keeps every transaction right (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; player A in
Jail owning properties (one of them a complete buildable group); B as the
active player; the build & sell panel and trade composer
**Preconditions:** A is in Jail; B's turn is active; A owns an unmortgaged
property and a complete colour group.
**Steps:**
1. (2 tabs) B lands on A's property → the rent is collected by A even though A
   is in Jail (AC-1).
2. With B still active, A opens the build & sell panel and builds → the build
   succeeds from Jail (AC-1).
3. A composes a trade offer to B; B accepts → the trade executes during B's
   turn (AC-1).
4. Check A's status → A is still in Jail, and no fee or penalty was applied
   for any of these actions (AC-1).
5. A mortgages a property (any-time action) and B later lands on it → A
   collects nothing because it is mortgaged (AC-2).
**Expected:** Jail is a movement restriction only; the prisoner's economy and
any-time actions behave exactly as outside Jail.
**Proves:** AC-1, AC-2; FR-I5, FR-F5, UI-2, NFR-5.
**Status:** pending

### TC-F7.6.2 — Just Visiting is harmless (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a player
positioned to land on the Jail corner while not imprisoned
**Preconditions:** A is not in Jail; note A's cash.
**Steps:**
1. (2 tabs) A lands on the Jail corner → the token is marked Just Visiting and
   A is not imprisoned (AC-3).
2. Check A's cash and status → unchanged and unpenalised; no fine or
   restriction is applied (AC-3).
3. Confirm no rent or payment occurs for the visit itself (AC-3).
4. A's next turn proceeds normally, including the normal roll (AC-3).
5. Compare both tabs → the same Just Visiting marker and the same state
   (baseline).
**Expected:** the corner is a harmless stop for a free player; only the three
defined causes imprison.
**Proves:** AC-3; FR-I6, FR-I2.
**Status:** pending
