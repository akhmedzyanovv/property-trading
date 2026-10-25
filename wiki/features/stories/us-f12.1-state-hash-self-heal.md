# US-F12.1 — State-hash consistency check with self-healing

**Feature:** [[f12-connection-robustness]] · **Traces:** NFR-8, NFR-2, NFR-3,
[[business-requirements]] FR-C4/D29, FR-C1, NFR-9, NFR-6, [[decisions]]
D23 (name carriage), D29–D33, [[adr-0001-network-architecture]] (design
point 3)
**Depends on:** [[us-f01.1-create-room-share-link]] / [[us-f01.2-join-room]] · [[us-f02.4-seeded-decks]] — mesh traffic + deterministic log
**Status:** Done (reviewed 2026-10-25) · **Manual check:** passed 2026-10-25

**As a** player on the mesh
**I want** peers to compare state hashes and self-heal by requesting missing log
segments
**so that** divergent replicas are detected and repaired without a server.

**Context for the architect (rules in force):** every snapshot/checkpoint
carries a state hash; peers compare on heartbeat and repair by requesting the
missing log segment(s) (ADR-0001 design point 3). Because state is purely
`state = commands.reduce(applyCommand, initial)` (NFR-2), an identical log
suffix always yields the identical state — the engine's determinism is the
repair precondition (NFR-3). No server is involved in any step (FR-A3). A
divergence that cannot be repaired by any peer's log is not played around: it
surfaces as the F1 connection-failure state
([[us-f01.3-reconnect-resume]] / [[us-f01.4-connection-retry]]), never as silent
divergence.

**Roster/seat-number agreement (scoped in by the ba, 2026-10-23 re-scope from
US-F2.2's failed manual check; ordering fixed by D29, 2026-10-25):** the
message surface must also carry the cross-peer seat/order agreement. Today
each peer numbers seats from its own join-event arrival order — join events
are connection-establishment events carrying no join-time fact, and the
transport exposes no self peer id (`room-session.ts`, `SELF_PEER_ID`
"REPLACED-BY F12.1") — so two tabs can derive disagreeing "Player N"
placeholders (observed 2026-10-23: both tabs self-labelled "Player 1"), and
their D24 local derivations then yield non-identical initial states —
precisely what this story's own hash check would flag. Per D29 the seat order
is the **deterministic lexicographic peer-id ordering** (FR-C4/A3 amended:
literal temporal join order is not transport-derivable and is not promised —
"Player 1" is not guaranteed to be the room creator, and a joining member
with a low-sorted id may renumber existing members' seat labels; the
renumbering is global and agreed, never divergent). This is also the delivery
vehicle for D23's cross-peer name carriage (US-F1.2's resolution parked
join-order agreement here from day one). The ordering RULE is fixed; the
announcing protocol (who sends what) remains the architect's design decision;
the requirement is the cross-peer agreement itself (FR-C4/D23/D29).

**Durable admission surface (D31/D32, 2026-10-25):** with the message surface
in place, admission becomes a first-class outcome on every peer:
- A join into a room whose game has already started cannot get an active view
  (a fresh replica does not reconverge; durable resume is
  [[us-f01.3-reconnect-resume]]'s story) and is refused with the new
  **`refused-started`** outcome and its own extracted English banner text —
  not the "room is full" text of `refused-full` (which keeps exactly its
  [[us-f01.2-join-room]] semantics). NFR-9 catalog-prep: no hard-coded
  banner text.
- An over-capacity join (beyond the 6 seats, FR-C1) is refused
  (`refused-full`), and per D32 the **newcomer is always the refused party**
  — even though under bare peer-id sorting the newcomer could sort ahead of
  seated members: the refused joiner is **excluded from the seat ordering**,
  so seated members' numbers and the D24 initial-state derivation are
  unaffected, and every peer computes the same refusal. How incumbents
  distinguish a knocking peer from a seated one is the architect's design
  decision. (This supersedes the interim self-eject/dissolve behaviour of
  [[us-f01.2-join-room]]'s resolutions at the durable protocol layer.)

**Feedback posture (D33, 2026-10-25):** v1 keeps the consistency layer
silent — command intents the sequencer's engine rejects on a race are
dropped silently and consistently on all peers (no toast/log), and the
transient `repairing` state is player-invisible unless it escalates. An
unrepairable divergence surfaces as the F1 connection-failure state
([[us-f01.3-reconnect-resume]] / [[us-f01.4-connection-retry]]) with peers
staying connected — never silent play, never an auto-leave; retry is
US-F1.4's story. Recorded interim limitation (D26/D27 pattern): until
[[us-f12.2-sequencer-rotation]] rotation lands, a **sequencer tab closed
mid-game blocks further rolls** for the remaining peers; accepted as a known
v1 limitation, no recovery built now. (Minimal rejection/repairing cues are
a v2 feature — [[f12-connection-robustness]].)

**Acceptance criteria:**
- [x] Peers exchange state hashes on heartbeat and detect divergence.
- [x] On mismatch, the behind peer requests and replays the missing log
  segment from a peer that has it, arriving at the same hash again.
- [x] A repair leaves the repaired peer with the identical state as before,
  without manual reconfiguration of the game session.
- [x] A persistently unrepairable divergence surfaces as the F1
  connection-failure state rather than silent play.
- [x] On the message surface, seat numbers agree cross-peer: every member of
  a room derives the same seat numbers for all members under the fixed
  deterministic ordering (lexicographic peer-id order — FR-C4 as amended by
  D29; not literal join order), so the D24 initial-state derivation yields
  an identical state on every tab. *(Added 2026-10-23 — re-scope from
  US-F2.2's failed manual check; ordering rule fixed by D29
  2026-10-25.)*
- [x] D23's name carriage is **enabling-only** (D30): the message surface can
  carry peer names, but no name-entry UI ships in v1 — the "Player 1…6"
  auto placeholders persist until a future name-entry story. *(Clarified
  2026-10-25.)*
- [x] A join attempt into a room whose game has already started is refused
  with the new `refused-started` outcome and its own extracted English
  banner text — not the "room is full" text (D31). *(Added 2026-10-25.)*
- [x] An over-capacity join is refused on every peer, and the refusing peers
  always refuse **the newcomer** (never an incumbent seat): the refused
  joiner is excluded from the seat ordering, seated members' numbers and
  the D24 initial-state derivation are unaffected, and the qualified
  `refused-full` banner is shown to the refused joiner (D32).
  *(Added 2026-10-25.)*
- [x] Consistency layer stays silent in v1 (D33): no cue on
  engine-rejected raced intents, no repairing indicator; an unrepairable
  divergence shows the F1 connection-failure state with peers staying
  connected (no auto-leave). *(Added 2026-10-25 — negative/posture AC;
  covered by automated posture tests.)*

**Testing use cases:**

### TC-F12.1.1 — Seat-order placeholders agree on every tab (2–3 tabs)
**Kind:** manual · **Needs:** `npm start`; two to three tabs in one room
(2 tabs; a third tab for step 2); the invite link from US-F1.1
**Preconditions:** no game started; tab A created the room, tab B joined
after it.
**Steps:**
1. (2 tabs) Check the lobby roster on both tabs after tab B joins → the
   same member holds the same seat number on BOTH tabs (under the D29
   deterministic peer-id ordering, which member is "Player 1" is not
   necessarily the room creator — that is accepted, not a defect).
2. (3 tabs) Open the link in a third tab → all three tabs agree on the full
   numbering: each member appears under exactly one seat number, the same
   number on every tab (numbering follows the deterministic ordering and
   may renumber earlier members — agreed everywhere, never divergent).
3. Press Start on any seated tab → every tab's roster lists the same
   members under the same seat numbers before and at start — the D24 local
   derivations now arrive at one identical initial state (also what the
   state-hash check requires).
**Expected:** the placeholder numbering is identical across all tabs before
and at start — no tab labels two members with the same "Player N", and no
two tabs disagree on which member is which seat, regardless of join order.
**Proves:** seat-agreement AC; FR-C4 (D29), D23, D24.
**Status:** passed

### TC-F12.1.2 — A late joiner to a started room is refused-started (3 tabs)
**Kind:** manual · **Needs:** `npm start`; three tabs in one room (2 tabs to
start, a third tab to try joining); the invite link from US-F1.1
**Preconditions:** tabs A and B have joined; the game is started and at
least one roll has been played.
**Steps:**
1. (2 tabs) A and B join and press Start; A rolls once so the game is
   running (per [[us-f02.2-start-game]]).
2. Open the invite link in the third tab → the joiner is NOT given a
   seat/roster view; instead a refusal banner appears.
3. Read the banner → its text is the started-room wording (D31), NOT the
   "room is full" wording of `refused-full`.
4. (2 tabs) Check tabs A and B → their rosters still list exactly the two
   seated members with unchanged seat numbers — the refused join never
   perturbed the seats (D32 exclusion principle at started-room refusal).
**Expected:** a fresh joiner to a running game gets an honest
`refused-started` refusal and existing members are untouched; the durable
resume path stays US-F1.3's story.
**Proves:** `refused-started` AC (D31); D32 exclusion; FR-C1, NFR-9.
**Status:** passed

### TC-F12.1.3 — A seventh join is refused on the newcomer, seats untouched (7 tabs)
**Kind:** manual · **Needs:** `npm start`; seven tabs or devices in one room
(6 seated + 1 joiner); the invite link from US-F1.1
**Preconditions:** no game started (the cheapest case to run); six seats
occupied under the D29 ordering.
**Steps:**
1. Open the invite link in a seventh tab while six seats are occupied → the
   seventh tab is shown the clear room-full refusal (`refused-full`), not
   admitted.
2. (6 tabs) Check the six seated tabs → all six still list exactly the same
   six members under the same seat numbers — no seat was ejected and the
   room did not dissolve: the newcomer alone was refused (D32, supersedes
   the interim dissolve behaviour of TC-F1.2.2 step 3).
3. (6 tabs) Cross-check numbering → every seated tab agrees on the six
   members' seat numbers (seat-agreement AC intact).
**Expected:** capacity is enforced consistently with the newcomer always the
refused party and zero impact on incumbents — the honest deterministic rule,
no dissolve.
**Proves:** over-capacity AC (D32); FR-C1, FR-A1; seat-agreement AC.
**Status:** passed

**Coverage note — the four hash/log ACs plus the D33 posture AC are
`n/a (fully automated)`; manual journeys cover the seat-agreement (TC-F12.1.1)
and admission (TC-F12.1.2, TC-F12.1.3) ACs.** The four hash/log acceptance
criteria and the silence/no-auto-leave posture are internal mesh/engine
invariants: hash exchange on heartbeat, segment request + replay, hash
equality after repair, surfacing an unrepairable divergence as the F1
connection-failure state, silent dropping of raced intents, and no
repairing-state UI. Provoking a divergence or withholding a log segment is
not reachable from the documented game setup (it needs instrumented peers),
so no user journey is authored here; the criteria are proven by automated
transport/engine tests over a seeded command log. The end-user-visible
consequence — nothing diverges, nothing needs manual reconfiguration — is
exercised by the multi-tab journeys in [[us-f12.2-sequencer-rotation]]
(TC-F12.2.1) and by the resume stories
([[us-f01.3-reconnect-resume]] / [[us-f01.4-connection-retry]]).

## Session notes (2026-10-25) — close-out

Implemented and reviewed:

- **Review verdict:** APPROVED 2026-10-25 with 378 unit tests passing (`npm run test:unit`), clean Angular shell tests (`npm run test:once`), clean lint with Clean Architecture boundary checks (`npm run lint`), and successful build (`npm run build`). Status → **Done (reviewed 2026-10-25)**.
- **Delivery summary:** Pure-TS FNV-1a 64-bit state hashing across replicas, symmetric admission protocol with deterministic lexicographic peer-id ordering (D29), `refused-started` admission outcome with extracted English banner (D31), newcomer-only over-capacity refusal excluding unadmitted peers from the roster (D32), and silent consistency posture (D33) with log segment replay and unrepairable divergence escalating to the F1 connection-failure state.
- **Manual check status:** `passed 2026-10-25` — manual test checklist (`TC-F12.1.1`, `TC-F12.1.2`, `TC-F12.1.3`) verified passed across multiple tabs by user.
