# US-F12.1 — State-hash consistency check with self-healing

**Feature:** [[f12-connection-robustness]] · **Traces:** NFR-8, NFR-2, NFR-3,
[[decisions]] D23 (cross-peer name carriage), [[adr-0001-network-architecture]]
(design point 3)
**Depends on:** [[us-f01.1-create-room-share-link]] / [[us-f01.2-join-room]] · [[us-f02.4-seeded-decks]] — mesh traffic + deterministic log
**Status:** Ready · **Manual check:** n/a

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

**Roster/seat-number agreement (scoped in by the ba, 2026-10-23 re-scope
from US-F2.2's failed manual check):** the message surface must also carry
the cross-peer seat/order agreement. Today each peer numbers seats from its
own join-event arrival order — join events are connection-establishment
events carrying no join-time fact, and the transport exposes no self peer
id (`room-session.ts`, `SELF_PEER_ID` "REPLACED-BY F12.1") — so two tabs can
derive disagreeing "Player N" placeholders (observed 2026-10-23: both tabs
self-labelled "Player 1"), and their D24 local derivations then yield
non-identical initial states — precisely what this story's own hash check
would flag. Seats can only agree once some peer-known, message-carried fact
exists; this is also the delivery vehicle for D23's cross-peer name
carriage (US-F1.2's resolution parked join-order agreement here from day
one). Exact mechanism (who announces what) is the architect's design
decision; the requirement is the cross-peer agreement itself (FR-C4/D23).

**Acceptance criteria:**
- [ ] Peers exchange state hashes on heartbeat and detect divergence.
- [ ] On mismatch, the behind peer requests and replays the missing log
  segment from a peer that has it, arriving at the same hash again.
- [ ] A repair leaves the repaired peer with the identical state as before,
  without manual reconfiguration of the game session.
- [ ] A persistently unrepairable divergence surfaces as the F1
  connection-failure state rather than silent play.
- [ ] On the message surface, seat numbers agree cross-peer: every member
  of a room derives the same seat numbers for all members (FR-C4/D23
  join-order placeholders), so the D24 initial-state derivation yields an
  identical state on every tab and D23's name carriage can replace the
  placeholders. *(Added 2026-10-23 — re-scope from US-F2.2's failed manual
  check; mechanism is the architect's call.)*

**Testing use cases:**

### TC-F12.1.1 — Seat-order placeholders agree on every tab (2–3 tabs)
**Kind:** manual · **Needs:** `npm start`; two to three tabs in one room
(2 tabs; a third tab for step 2); the invite link from US-F1.1
**Preconditions:** no game started; tab A created the room, tab B joined
after it.
**Steps:**
1. (2 tabs) Check the lobby roster on both tabs after tab B joins → tab A
   is listed as "Player 1" and tab B as "Player 2" on BOTH tabs — the same
   member holds the same seat number everywhere (new seat-agreement AC,
   FR-C4/D23).
2. (3 tabs) Open the link in a third tab → every tab appends it as
   "Player 3"; all three tabs agree on the full numbering (new AC).
3. Press Start on any seated tab → every tab's roster lists the same
   members under the same seat numbers before and at start — the D24 local
   derivations now arrive at one identical initial state (new AC; also
   what the state-hash check requires).
**Expected:** the join-order placeholder numbering agrees across all tabs
before and at start — no tab labels two members with the same "Player N",
and no two tabs disagree on which member is which seat.
**Proves:** seat-agreement AC; FR-C4, D23, D24.
**Status:** pending

**Coverage note — hash/log ACs `n/a (fully automated)`; one manual journey
(TC-F12.1.1) for the seat-agreement AC.** The four hash/log acceptance
criteria are internal mesh/engine invariants: hash exchange on heartbeat, segment request + replay, hash equality after repair, and surfacing
an unrepairable divergence as the F1 connection-failure state. Provoking a
divergence or withholding a log segment is not reachable from the documented
game setup (it needs instrumented peers), so no user journey is authored here;
the criteria are proven by automated transport/engine tests over a seeded
command log. The end-user-visible consequence — nothing diverges, nothing needs
manual reconfiguration — is exercised by the multi-tab journeys in
[[us-f12.2-sequencer-rotation]] (TC-F12.2.1) and by the resume stories
([[us-f01.3-reconnect-resume]] / [[us-f01.4-connection-retry]]).
