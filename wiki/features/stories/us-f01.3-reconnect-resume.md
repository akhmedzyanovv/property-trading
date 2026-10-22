# US-F1.3 — Reconnect and resume after a drop or reload

**Feature:** [[f01-create-share-room]] · **Traces:** NFR-4, NFR-3, [[business-requirements]] FR-M4 (limited), [[adr-0001-network-architecture]]
**Depends on:** [[us-f01.2-join-room]] · [[us-f12.1-state-hash-self-heal]] — joined room to resume; AC verified by the F12 state-hash check
**Status:** Ready · **Manual check:** n/a

**As a** JIP player whose tab reloaded or connection dropped
**I want** to rejoin from the same link and find the game exactly where it was
**so that** a transient network issue never destroys a session.

**Context for the architect:** resume is "snapshot + log tail while at least
one peer is online" (NFR-4; [[adr-0001-network-architecture]] *Reconnect*,
design point 4 checkpoints ~100 commands). Replay must be exact (NFR-3) and the
reconstructed state must equal the peers' state, which is what the F12
state-hash consistency check proves (NFR-8). The accepted v1 limitation must
be surfaced honestly: there is no persistence anywhere, so a game ends
permanently when **all** tabs close ([[adr-0001-network-architecture]]
consequences, FR-M4) — the UI must not pretend a later link open can continue.

**Acceptance criteria:**
- [ ] While at least one peer is online, a reconnecting player recovers via
  snapshot + log tail and continues play without any re-setup input.
- [ ] After resume, the player's reconstructed state matches the peers' state
  (verified by the state-hash check of [[f12-connection-robustness]]).
- [ ] The declared limitation is surfaced honestly: if all tabs close, the
  game ends permanently — the UI communicates this rather than pretending a
  later link open can continue.

**Testing use cases:**

### TC-F1.3.1 — Reload mid-game and continue without re-setup (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room with a running game
([[us-f02.2-start-game]]); [[us-f12.1-state-hash-self-heal]] / [[us-f12.2-sequencer-rotation]] in place
(snapshot + log tail and the state-hash check)
**Preconditions:** a few turns played, so the log is non-trivial; both peers
online; note the current cash, token positions and active player.
**Steps:**
1. (2 tabs) In tab B, reload the page from the same invite link → tab B
   rejoins the room automatically (AC-1).
2. Watch tab B after load → the game is restored at the peers' current point,
   with no name entry, lobby or start prompt (AC-1).
3. Compare tab B against tab A → same token positions, cash balances, deed
   ownership and active player (AC-1, AC-2).
4. Read the state hash exposed by the F12 consistency check on both tabs →
   identical (AC-2).
5. In tab B, perform the next legal action of the active player (or wait for
   the turn) → the command is accepted and appears on tab A like any other
   peer's (AC-1).
**Expected:** a reload costs nothing but the reconnect — same game, same
state, no re-setup, hash-verified.
**Proves:** AC-1, AC-2; NFR-3, NFR-4, NFR-8.
**Status:** pending

### TC-F1.3.2 — All tabs closed: the limitation is stated, not hidden
**Kind:** manual · **Needs:** two tabs in one room; a started game
**Preconditions:** a running game with at least two seats; no other peer
stays online.
**Steps:**
1. (2 tabs) Start a game and play one turn → the game is running (AC-3).
2. Close **both** tabs → every peer is gone, so nothing holds the log any
   more.
3. Re-open the invite link → the UI communicates that the game has ended and
   that opening the link cannot continue it — no resumed board is offered
   (AC-3).
4. Confirm the same message when opening the link in a second device → no
   fake "reconnecting" state, no partially rebuilt game (AC-3).
**Expected:** the declared no-persistence limitation is visible to the player
instead of producing a silent hang or a corrupted half-game.
**Proves:** AC-3; NFR-4, FR-M4 (limited), [[adr-0001-network-architecture]].
**Status:** pending
