# US-F10.2 — Lift a mortgage for the amount + 10%; only the owner pays

**Feature:** [[f10-mortgages]] · **Traces:** FR-L2, UI-2, NFR-5, [[decisions]] D17
**Depends on:** [[us-f10.1-mortgage-property]] — lift exists only for a mortgage
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed

**As an** owner of a mortgaged property
**I want** to lift the mortgage by paying the mortgage amount plus 10%
interest, myself and not paid by others
**so that** the redemption cost is exact and not transferable to peers.

**Context for the architect (rules in force):** lifting costs exactly the
printed mortgage amount + 10% (FR-L2) — no rounding loss, no discount; the
charge is computed in the engine's money representation so every peer and every
replay shows the same figure. There is no command by which another player pays
off someone else's mortgage (FR-L2): the lift command is owned by the deed's
owner only, inside the same "any time" whitelist as mortgage/build/sell (UI-2,
NFR-5, [[decisions]] D17). Lifting restores the deed face-up and the
rental/building rules (see [[us-f10.4-unmortgage-reenables-building]]); a
mortgage that arrived under FR-L4(b) is tracked by
[[us-f10.3-mortgaged-transfer-l4]] and costs the further 10% at lift time.

**Acceptance criteria:**
- [x] Lifting costs exactly mortgage amount + 10% (rounded per the engine's
  money representation; no silent truncation).
- [x] Other players cannot pay off someone else's mortgage directly — no
  command path exists for it (FR-L2).
- [x] On lifting, the deed is shown face-up again and rental/building rules
  resume (see [[us-f10.4-unmortgage-reenables-building]]).

**Testing use cases:**

### TC-F10.2.1 — Lift costs amount + 10%, is owner-only, and restores rent (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded so A
owns a mortgaged, building-free Site and B has enough cash; the property deed
views and the lift action
**Preconditions:** it is B's turn, A's Site is mortgaged; note A's and B's cash
and the Site's printed mortgage value.
**Steps:**
1. (2 tabs) A opens the deed and chooses Lift mortgage → the quoted cost reads
   exactly the printed mortgage value + 10%, with no truncated pennies
   (AC-1).
2. A confirms → A's cash falls by exactly that amount and B's cash is
   unchanged; the deed turns face-up on both tabs (AC-1, AC-3).
3. On B's tab, look for any action that pays off A's mortgage or credits A →
   none exists (AC-2).
4. B lands on A's now-unmortgaged Site → normal deed rent is charged (AC-3).
5. A builds on the Site per the normal group rules → accepted, proving
   building rules resumed (AC-3).
6. Compare both tabs → identical balances, face-up deed and log entries.
**Expected:** redemption is an exact owner-only payment that visibly restores
the property to normal play.
**Proves:** AC-1, AC-2, AC-3; FR-L2, UI-2, NFR-5.
**Status:** passed
