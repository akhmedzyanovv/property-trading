# US-F13.5 — Mortgage / lift are whitelisted any-time controls

**Feature:** [[f13-game-screen]] · **Traces:** FR-L1, FR-L2, UI-2, [[decisions]] D17, NFR-5, [[adr-0001-network-architecture]], [[f10-mortgages]]
**Depends on:** [[us-f10.1-mortgage-property]] · [[us-f10.2-lift-mortgage]] · [[us-f08.2-build-sell-panel-any-time]] — mortgage actions + whitelist pattern
**Status:** Ready · **Manual check:** n/a

**As a** property owner
**I want** to mortgage or lift a mortgage at any moment — including during
other players' turns — **so that** I can raise or spend cash exactly as the
any-time family of rules intends (user decision [[decisions]] D17,
amending UI-2/NFR-5's whitelist alongside build/sell/trade).

**Context for the architect (rules in force):** property-level guards
unchanged and shown inline: mortgaging requires all buildings on the property
(and its whole colour group, FR-K3/FR-L1) sold first; lifting costs mortgage
amount + 10% (FR-L2); mortgaged property collects no rent (FR-F5/FR-L3) and
renders face-down (UI-10). Commands are engine-validated by command
ownership, not merely current player (NFR-5). Presentation-wise this story
completes the "any-time" family of the [[us-f13.3-state-controls-mapping]]
table (rows 1, 6, 12) — the mortgage/lift controls must never be
state-impossible outside the auction (A2) and escalated-debt (D13)
suspensions; the lift price arithmetic and the FR-L4 transfer variant live in
[[f10-mortgages]] ([[us-f10.2-lift-mortgage]],
[[us-f10.3-mortgaged-transfer-l4]]).

**Acceptance criteria:**
- [ ] Mortgage/lift controls appear for the owner in any game state, including
  during other players' turns and from Jail (FR-I5, D17).
- [ ] Mortgage is refused with a visible reason when any building stands on
  the property or its colour group (FR-L1/K3).
- [ ] Lift charges mortgage value + 10%, from cash, with the FR-L4
  "additional 10%" added when the property was taken over mortgaged
  (cross-ref [[us-f10.2-lift-mortgage]] / [[us-f10.3-mortgaged-transfer-l4]]).
- [ ] A mortgage/lift command from owner ≠ current player is accepted by the
  engine (whitelisted category) and rejected from any other player (NFR-5).

**Testing use cases:**

### TC-F13.5.1 — Mortgage outside my turn and from Jail; lifting costs +10% (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game where A owns
an unbuilt Site and one Station, has no buildings anywhere, and B is the
current player; the Jail state available for A in a second run
**Preconditions:** note A's cash, the Site's mortgage value and the Station's
mortgage value; it is B's turn.
**Steps:**
1. (2 tabs) On A's tab during B's turn → Mortgage/Lift controls are active for
   A's properties (AC-1).
2. A mortgages the unbuilt Site → A's cash rises by exactly the printed
   mortgage value; the deed flips to its face-down/greyed state on both tabs
   (AC-1).
3. (2 tabs) B, on their own tab, tries to mortgage one of A's properties →
   refused with a reason; A's ownership state is unchanged (AC-4).
4. A lifts the mortgage → the lift costs mortgage value + 10% and is deducted
   from A's cash (AC-3).
5. Second run: place A in Jail and repeat the mortgage/lift on the Station →
   both commands are accepted while A is jailed (AC-1).
**Expected:** mortgage timing behaves as the any-time family requires —
anywhere on the board, but only for your own deeds.
**Proves:** AC-1, AC-3, AC-4; UI-2, FR-L1, FR-L2, FR-I5, D17, NFR-5.
**Status:** pending

### TC-F13.5.2 — Refused while buildings stand; L4 "additional 10%" on a taken-over mortgage (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game seeded with
A owning a full colour group where one Site has 1 house, plus a mortgaged
property that A acquired through a trade under the FR-L4(b) option
**Preconditions:** it is B's turn; A's cash noted; the mortgaged property was
received mortgaged (a further 10% is owed on lifting).
**Steps:**
1. (2 tabs) On A's tab, press Mortgage on the built group's unbuilt Site →
   refused with a visible reason naming the standing buildings (AC-2).
2. Sell every building of that group, then press Mortgage again → the mortgage
   succeeds (AC-2).
3. On the FR-L4 property, press Lift → the charge is mortgage value + 10% +
   the additional 10% owing from the takeover; the cash deduction matches
   (AC-3).
4. Check the deed and the log → the property is unmortgaged again and the lift
   is logged with its amount (AC-3).
5. Check that the group's rent falls back to normal after lifting, and was
   suppressed while mortgaged (cross-ref [[us-f05.4-mortgaged-no-rent]])
   (AC-3).
**Expected:** the property-level guards are visible and exact, including the
double-interest case inherited from a mortgaged transfer.
**Proves:** AC-2, AC-3; FR-L1, FR-K3, FR-L2, FR-L4, FR-F5.
**Status:** pending

**Resolutions / notes:**
- *Source decision:* [[decisions]] D17 — mortgage/lift added to the NFR-5
  command-ownership whitelist next to build/sell/trade; property-level guards
  unchanged. Recorded from the F13 mapping session (2026-10-19).
- *Coverage note:* the "+10% / additional 10%" arithmetic is also proven
  automatically by the FR-L2/FR-L4 engine tests in [[f10-mortgages]]; the
  journeys above cover the any-time timing and the visible refusal reason.
