# US-F10.1 — Mortgage a property at its deed value, buildings sold first

**Feature:** [[f10-mortgages]] · **Traces:** FR-L1, FR-K1, FR-K3, UI-2, NFR-5, [[decisions]] D17, [[us-f08.6-sell-buildings-to-bank]]
**Depends on:** [[us-f08.6-sell-buildings-to-bank]] — "buildings sold first"
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed

**As a** player needing liquidity
**I want** to mortgage a property for its printed mortgage value, after selling
every building on it — and on any other Site of its group for group Sites —
**so that** the mortgage is only ever possible in a clean free-development
state.

**Context for the architect (rules in force):** buildings come off first via
the selling rules (FR-K1, [[f08-building-selling]] [[us-f08.6-sell-buildings-to-bank]],
which already forces even selling); for a Site, all buildings across the whole
colour group must be gone (FR-K3/FR-L1) — because group Sites cannot transfer
or mortgage individually with any buildings standing. Ownership does not change
and the deed is shown face-down while mortgaged. Mortgage is an "any time"
action, whitelisted for its owner next to build/sell/trade (UI-2, NFR-5,
[[decisions]] D17).

**Acceptance criteria:**
- [x] The mortgage action is refused while the property (or, for a Site, any
  Site in its group) still has buildings, with a visible reason pointing at
  selling first.
- [x] Mortgaging pays the player the deed's mortgage value from the Bank.
- [x] Ownership stays with the mortgagor; all peers see the deed face-down.
- [x] Mortgage is available to its owner at any time (whitelisted "any time"
  action per UI-2, like selling).

**Testing use cases:**

### TC-F10.1.1 — Buildings block mortgaging; the clean deed pays its value at any time (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so A
owns a complete colour group with one house on every Site plus a second,
undeveloped property; the build & sell panel and the property deed views
**Preconditions:** it is B's turn, so A is non-active; note A's cash, the
group's building counts and each deed's printed mortgage value.
**Steps:**
1. (2 tabs) A selects a Site of the built group and attempts to mortgage it →
   refused with a visible reason pointing at selling the buildings first
   (AC-1).
2. A sells every house of the group evenly
   ([[us-f08.6-sell-buildings-to-bank]]) → the group is building-free
   (AC-1 baseline).
3. A mortgages one Site of the group → A's cash rises by exactly the printed
   mortgage value, the deed shows face-down on both tabs, and the owner name
   is unchanged (AC-2, AC-3).
4. While B is still the active player, A mortgages the second, undeveloped
   property → accepted, proving the any-time whitelist (AC-4).
5. Check A's control surface in B's turn → mortgage is offered with the
   disabled-with-reason convention applied to ineligible deeds only (AC-4).
6. Compare both tabs' board and deed list → the same two deeds are face-down
   (AC-3).
**Expected:** mortgaging is a clean-state, any-time owner action that pays the
deed value and is visible to every peer.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-L1, FR-K1, UI-2, NFR-5, D17.
**Status:** passed
