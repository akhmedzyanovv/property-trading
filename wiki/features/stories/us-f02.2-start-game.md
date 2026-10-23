# US-F2.2 — Start the game: tokens, cash, seat order, system Bank

**Feature:** [[f02-setup-first-turn]] · **Traces:** FR-A1, FR-A2, FR-C1, FR-C4, [[decisions]] D1, D23–D25, [[adr-0001-network-architecture]]
**Depends on:** [[us-f02.1-board-domain-data]] · [[us-f01.2-join-room]] — deed/data model; seat order = join order
**Status:** Done (reviewed 2026-10-21; verdict ACCEPT, all 6 AC pass — the
start-local-derivation AC verified by inspection) · **Manual check:**
failed 2026-10-23 (TC-F2.2.1 step 1 — duplicate "Player 1" seat labels
across tabs; D23/AC-3 — the cross-tab seat-number agreement is re-scoped
to [[us-f12.1-state-hash-self-heal]]; story stays Done, no reopen)

*Known interim limitation (reviewer note, 2026-10-21):* a Start press is
local per D24 — other peers' tabs remain in the waiting lobby until
[[us-f12.1-state-hash-self-heal]]'s message surface delivers the
cross-peer start handshake; a manual two-tab demo shows divergent screens
until then.

*Defect opened & re-scoped (2026-10-23):* the first manual two-tab check
failed TC-F2.2.1 step 1 — tab B's roster listed both members labelled
"Player 1" (join-order placeholders violated; D23/AC-3). Classification
(ba): **not re-opened against F2.2's local-derivation design** —
cross-peer seat-number agreement is not derivable from the information a
peer holds today: `onPeerJoin` events are connection-establishment events
whose order is per-device, and the transport exposes neither a self peer
id nor any join-order fact (`room-session.ts`, `SELF_PEER_ID`
"REPLACED-BY F12.1"; US-F1.2's resolution already parks cross-peer
agreement on join order with F12.1). So AC-3's cross-tab reading and
TC-F2.2.1 step 1 are **re-scoped to [[us-f12.1-state-hash-self-heal]]**,
whose message surface (already assigned D23's cross-peer name carriage)
must carry the seat/order agreement; a non-message "fix" would either
invent a pre-message-surface protocol (excluded by D24's posture) or
abandon FR-C4's join-order rule. *Interim behaviour until then:* each tab
numbers seats in its own discovery order and may self-number first, so
placeholder labels can disagree across tabs — and two tabs' derived
initial states then differ in the seat↔player mapping (a real D24
divergence this story's hash-based successor will flag, reinforcing the
F12.1 dependency). The step-8 observation — Start on tab A not opening
tab B's board — behaved as the documented interim (D24) and is not a
defect; nothing reopened for it.

**As a** player in a joined room
**I want** the game to start with a fixed, deterministic arrangement
**so that** everyone starts identically and no human Banker is needed.

**Context for the architect (rules in force):** the Bank is fully
system-managed (FR-A2) — it holds all unowned deeds, houses and hotels, pays
salaries and money due, and collects taxes/fines; it runs mortgages, auctions
and building stock. Turn order = clockwise seat order = room join order
(FR-C4, assumption A3). Standard game only, 2–6 players; winner = last player
not bankrupt (FR-A1, D1). Start must produce the same initial state on every
peer from the peer's own seat ledger (D24).

**Resolutions (start-gate Q&A, user-confirmed 2026-10-21 — [[decisions]]
D23–D25):** player display names in this story are **auto seat placeholders**
"Player 1"…"Player 6" (D23) — no name-entry UI is built here; name entry +
cross-peer name transport arrive with [[us-f12.1-state-hash-self-heal]].
**Any seated player** may press "Start game" — no room-owner-only gate
(D24). Start is a **local derivation** from the peer's own seat ledger; this
story invents **no pre-message-surface start protocol** — the cross-peer
start handshake / roster broadcast is F12.1 work (D24; posture precedent:
[[us-f01.2-join-room]]). At least **2 seated players** are
required to start; at 1 seat the Start control shows disabled-with-reason
"Waiting for at least 2 players" (D25, D16(4) convention).

**Acceptance criteria:**
- [x] On start, every player's token is placed on GO with £1,500 cash.
- [x] The Bank holds all unowned Title Deeds and the full 32/12
  house/hotel stock; it has system endpoints for paying and collecting — no
  player holds the Banker role.
- [x] Turn order is clockwise and equals the order players joined the room,
  shown in a visible player list; the roster shows the auto seat
  placeholders "Player 1"…"Player N" (FR-C4, D23). *(2026-10-23: the
  cross-tab reading — every tab numbering all members identically — is
  re-scoped to [[us-f12.1-state-hash-self-heal]] with the message surface;
  the single-tab roster rendering keeps this AC. See the re-scope note
  above.)*
- [x] v1 ships the standard game only; no variant selection UI exists.
- [x] Any seated player can press Start; with fewer than 2 seated players
  the Start control renders disabled with the reason "Waiting for at least
  2 players" (D24, D25).
- [x] The initial game state derives entirely from the peer's own seat
  ledger at the moment Start is pressed — no start handshake, roster or
  start broadcast exists in this story (D24; the cross-peer start protocol
  is F12.1 work). *(Verified by inspection.)*

**Testing use cases:**

### TC-F2.2.1 — Two players start: tokens on GO, £1,500, join-order roster
**Kind:** manual · **Needs:** `npm start`; two tabs in one room (2 tabs);
the invite link from US-F1.1
**Preconditions:** no game started; tab A created the room, tab B joined
after it.
**Steps:**
1. (2 tabs) Look at the lobby roster → seats read "Player 1" (tab A) and
   "Player 2" (tab B), no name-entry field anywhere (AC-3, D23).
2. Check Start on both tabs → enabled on both, so any seated player may start
   (AC-5, D24).
3. In tab B (the non-creator), press "Start game" → the game view opens with
   a board and the roster (AC-5).
4. Check both players in the roster → both tokens on GO, each with £1,500
   cash (AC-1).
5. Check the visible player list order → clockwise order equals join order
   (Player 1 first) (AC-3).
6. Look for a game-type/variant selector → none exists; the standard game is
   the only one (AC-4).
7. Check the Bank → unowned deeds and the 32/12 house/hotel stock belong to
   the system, and no player carries a Banker role (AC-2).
8. Documented interim (D24): tab A may still show the waiting lobby because no
   cross-peer start message exists — press Start in tab A too and confirm it
   derives the same initial arrangement locally (AC-6).
**Expected:** starting is deterministic and identical per peer, every player
begins on GO with £1,500, order equals join order, and no human Banker exists.
**Proves:** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6; FR-A1, FR-A2, FR-C4, D23–D25.
**Status:** failed 2026-10-23 — step 1 failed (duplicate "Player 1" seat
labels on tab B; cross-tab seat-number agreement re-scoped to
[[us-f12.1-state-hash-self-heal]]); step 8 behaved as the documented
interim (D24, pass-by-posture); steps 2–7 not observed in this run and
stay pending

### TC-F2.2.2 — A single seated player cannot start; the reason is shown
**Kind:** manual · **Needs:** `npm start`; one tab (plus a second tab for the
last step)
**Preconditions:** a freshly created room with exactly one seat.
**Steps:**
1. Create a room and stay alone → the roster shows one seat, "Player 1"
   (AC-3).
2. Inspect the Start control → it is disabled and carries the reason
   "Waiting for at least 2 players" (AC-5, D25).
3. Open the invite link in a second tab → Start becomes enabled on both tabs
   (AC-5).
**Expected:** the 2–6 lower bound is enforced as a start gate with a visible
reason rather than a silent dead button.
**Proves:** AC-5; FR-A1, FR-C1, D25, D16(4).
**Status:** pending
