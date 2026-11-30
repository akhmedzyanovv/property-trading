# US-F13.4 — Notifications & messages area

**Feature:** [[f13-game-screen]] · **Traces:** UI-13, UI-6, NFR-1, [[decisions]] D9, D13, D16
**Depends on:** — (no hard predecessor; the side-panel log region of the [[us-f13.1-layout-roster-deeds]] layout — see the story-dependency table in [[features]])
**Status:** Done (reviewed 2026-10-21) · **Manual check:** pending

*Forward note (2026-10-21, [[adr-0004-i18n-strategy]]):* US-F15.1
([[f15-localization]] / [[us-f15.1-i18n-prep-typed-catalogs]]) rechannels the
log's rendered `text` into discriminated payloads per `LogKind`, formatted from
the i18n catalog — *what* is logged and when it toasts/blocks is unchanged;
this story's semantics stay normative.

**As a** player
**I want** a persistent, scrolling message log of every game event plus
toasts for what needs my action, with blocking situations visibly marked
**so that** nothing is missed and the blocking/non-blocking distinction is
understandable at a glance.

**Context for the architect (rules in force):** the log records dice results,
routine rent charges (amount + payer, auto-collected and non-blocking per
UI-6/D9), card draws, trades, auction bids/results, taxes, GO salary, jail
events and connection/join/leave/reconnect messages (NFR-1, F1) — each entry
correlating with the engine command(s) behind it (replay/audit posture,
NFR-3). Events that require *this player's* action also surface as toasts
and open their overlay (UI-5 settlement, UI-7 jail). Blocking situations —
open auction (A2) or escalated debt resolution (D13) — are marked as
blocking so players know the next roll is held; routine rent entries are
not marked blocking (D9/D13 distinction visible). Placing the area in the
side panel is US-F13.1's job; which controls each state offers stays
US-F13.3's.

**Acceptance criteria:**
- [x] Every logged command's user-visible effect appears in the log, on all
  peers; the log survives resume (state replay, NFR-3).
- [x] Routine rent entries show payer, owner and amount and carry no blocking
  indication (UI-6, D9).
- [x] Escalated debt and open-auction entries are visibly marked as blocking
  ("next roll blocked", D13/A2).
- [x] Events requiring player action additionally toast and open their
  overlay; toasts never replace the permanent log entry.
- [x] Connection events (peer join/leave, reconnection, state self-heal) appear
  in the log (NFR-1, [[f12-connection-robustness]]).

**Testing use cases:**

### TC-F13.4.1 — Every game event lands in the log on all peers and survives resume (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a trade
between the players and an auction available; a way to reload one tab
**Preconditions:** both tabs show the same log at the start; note its last
entry.
**Steps:**
1. (2 tabs) A rolls → a dice-result entry appears on both tabs, identical in
   wording and amount (AC-1).
2. A lands on B's property → one rent entry with payer, owner and amount
   appears on both tabs (AC-1, AC-2).
3. Draw a card, pay a tax, collect GO salary, open and settle an auction and
   complete a trade → each event produces its own entry on both tabs (AC-1).
4. (2 tabs) Close tab B, re-join/reload it → the log restored from replay ends
   with the same sequence and entries as tab A (AC-1).
5. Join and leave with a third peer → join/leave and reconnection entries
   appear in the log on the remaining tabs (AC-5).
**Expected:** the log is a complete, replay-consistent audit trail of the game
on every device.
**Proves:** AC-1, AC-2, AC-5; UI-13, NFR-1, NFR-3, UI-6, D9.
**Status:** pending

### TC-F13.4.2 — Routine rent is unmarked; auctions and escalated debt are marked blocking (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game so that (a)
a routine rent is collected and (b) an auction and an escalated debt can be
opened
**Preconditions:** both tabs share the same log; note the ordering of entries.
**Steps:**
1. (2 tabs) A lands on B's property and pays rent automatically → the rent
   entry carries no blocking indication on either tab (AC-2).
2. Watch the turn state right after → the next player can roll immediately,
   confirming the entry's non-blocking meaning (AC-2).
3. Trigger an auction → its entry is visibly marked as blocking ("next roll
   blocked") on both tabs (AC-3).
4. Let a debt escalate → its entry is marked blocking too, and the marking
   clears once the debt is resolved (AC-3).
5. Compare the three entry types side by side → routine rent, auction and
   escalated debt are distinguishable at a glance (AC-2, AC-3).
**Expected:** the log makes the D9/D13 split legible: routine collection never
holds the table, blocking situations say so.
**Proves:** AC-2, AC-3; UI-6, UI-13, D9, D13, A2.
**Status:** pending

### TC-F13.4.3 — Actionable events toast and open their overlay for participants only (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so
that a settlement debt and a jail turn can be triggered for one player, while a
third player is a bystander
**Preconditions:** all three tabs on the game screen; note which player will be
the debtor and which the creditor.
**Steps:**
1. (3 tabs) B's debt escalates → a toast appears on B's and A's tabs and the
   settlement overlay opens for them; C gets no toast, only the log entry
   (AC-4).
2. Check the permanent log on all three tabs → the same settlement entry
   remains after the toast disappears (AC-4).
3. (3 tabs) A's jailed turn starts → A gets a toast plus the jail overlay;
   bystanders get no toast (AC-4).
4. Open an auction and let a third player's debt escalate → bystanders still
   receive no toast, and blocking visibility comes from the log's "next roll
   blocked" tag (AC-3, AC-4).
5. Land on an unowned property → no toast-and-open fires for the buy offer; it
   is presented by the state→controls mapping ([[us-f13.3-state-controls-mapping]])
   (AC-4).
**Expected:** toasts are a nudge for the player who must act, never a broadcast
and never a substitute for the log.
**Proves:** AC-3, AC-4; UI-13, UI-5, UI-7, D13.
**Status:** pending

**Resolutions / notes:**
- *Clarification (2026-10-21, all three via user Q&A — architect-raised gaps,
  defaults confirmed):*
  - **Auto-open scope:** the area auto-opens only the overlays the
    state→controls mapping cannot express — settlement (UI-5) and jail (UI-7).
    The buy offer (FR-E1) and the "my bidding slot" auction view stay owned by
    US-F13.3's mapping (rows 2–3) and do **not** toast-and-open from the
    notification area.
  - **Informational toast scope (F13.3 row 5):** routine auto-resolving events
    — rent (UI-6/D9), taxes, card draws, GO salary, jail turn starts/ends —
    toast **only the affected participants** (`entry.players` contains me;
    FR-F6 notifies owner and payer). The permanent log entry is still visible
    to everyone; no broadcast toasts.
  - **Blocking visibility for bystanders:** non-participants get **no toast**
    when an auction opens or debt escalates (D13/A2); blocking visibility for
    them is the log entry's visible "Next roll blocked" tag (AC-4). Toast +
    overlay remain participant-only.
- *Coverage note:* connection entries (AC-5) are exercised in
  [[f12-connection-robustness]] as well; TC-F13.4.1 step 5 covers the log half.
- *Amended 2026-11-30 ([[decisions]] D44, [[us-f13.16-board-ergonomics-toast-retirement]]):* Transient toast/snackbar bubbles are retired; persistent log entries, blocking tags, and automatic overlay opening remain active.
