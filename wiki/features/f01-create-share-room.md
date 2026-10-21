# F1 — Create & share room, join, resume

Room lifecycle outside gameplay: create, share-link invites, joining, resume
and connection failure handling.

Traces: [[business-requirements]] FR-A3, FR-C1, NFR-1, NFR-4, NFR-6, NFR-7 ·
[[adr-0001-network-architecture]] · [[decisions]] D4.

Related: [[glossary]] (Topic / room), [[f02-setup-first-turn]] (game start).

## US-F1.1 — Create room and share invite link
Trace: FR-A3, NFR-7, [[decisions]] D4, [[adr-0001-network-architecture]]
Status: Done (reviewed 2026-10-21)

*Post-merge user check:* the manual two-tab WebRTC e2e (runtime half of
AC-3) remains to be verified per the reviewer's note.

**As a** room owner (any player)
**I want** to create a room with one action and get a shareable link
**so that** friends can join directly, with no signup and no server account.

**Acceptance criteria:**
- [ ] Creating a room produces the invite link `…/game/{topic}`; the URL path is
  the room identity (topic) and no room registry exists.
- [ ] The link can be handed off via the browser Share API or copied.
- [ ] All gameplay traffic flows browser-to-browser (WebRTC data channels);
  the public relay is used only for the SDP handshake — no gameplay command
  ever traverses a server.
- [ ] Every user-visible name (app title, invite text, share message) uses the
  neutral working title "Property Trading"; the trademarked brand name never
  appears anywhere in the product (NFR-7, D4).

**Resolutions (user-confirmed, 2026-10-21):**
- *Pre-game screen state:* until F2's game-start flow lands, `/game/{topic}`
  keeps the existing fixture game screen — an explicit dev stand-in (per
  [[f13-game-screen]]) — with the invite card / share status overlaid. The real
  waiting/lobby state is F2 scope; this story does not build one.
- *Share message copy:* the default share text is
  `Join my Property Trading room: {link}` (neutral title per NFR-7, D4).

## US-F1.2 — Open link and join a room on any device
Trace: FR-C1, FR-A1, NFR-6, [[adr-0001-network-architecture]], [[business-requirements]] A3
Depends on: US-F1.1 ([[f01-create-share-room]]) — room + share link must exist
Status: Done (reviewed 2026-10-21)

**As a** joining player
**I want** to open the shared link on a phone or desktop and join the game —
even mid-game — **so that** I can play with 2–6 people without installing
anything.

**Acceptance criteria:**
- [ ] The room supports 2–6 human players; a join beyond 6 is refused with a
  clear message (FR-A1, FR-C1).
- [ ] Opening the link joins the mesh as the next seat; on joining a running
  game the joiner reconstructs the current state (log/snapshot replay) before
  being shown an active view.
- [ ] Players appear in the roster in join order, and join order is the
  clockwise turn order (assumption A3, FR-C4).
- [ ] The UI is responsive and usable on mobile and desktop viewports
  (NFR-6).

**Resolutions (user-confirmed, 2026-10-21):**
- *State reconstruction on joining a running game:* this story delivers only
  the join-completes → active-view precondition; it does not implement replay.
  The log/snapshot replay mechanism is [[f12-connection-robustness]] /
  [[f01-create-share-room#US-F1.3]] work (see the `Depends on:` link on F1.3);
  until then, the replay gate here stands as an extension point.
- *Cross-peer agreement on join order:* the mesh carries no messages until
  [[f12-connection-robustness]], so in this story each peer derives join order
  locally from peer-connect events (opener = seat 0); the canonical
  turn-order instantiation is [[f02-setup-first-turn]]. Cross-peer agreement
  on join order arrives with F12.1's message surface.
- *Room-full refusal (interim):* with no message surface before
  [[f12-connection-robustness]], each peer applies the 2–6 capacity rule
  locally, and incumbent vs newcomer is indistinguishable — the consequence is
  that any over-capacity observation makes **every** observing peer
  self-eject, so an attempt to open a full room's link dissolves the room and
  recovery is re-opening the link. The window matters mainly after game start
  arrives (F2): the durable admission protocol belongs to F12.1's message
  surface.

## US-F1.3 — Reconnect and resume after a drop or reload
Trace: NFR-4, NFR-3, [[business-requirements]] FR-M4 (limited), [[adr-0001-network-architecture]]
Depends on: US-F1.2 ([[f01-create-share-room]]) · US-F12.1 ([[f12-connection-robustness]]) — joined room to resume; AC verified by the F12 state-hash check
Status: Ready

**As a** JIP player whose tab reloaded or connection dropped
**I want** to rejoin from the same link and find the game exactly where it was
**so that** a transient network issue never destroys a session.

**Acceptance criteria:**
- [ ] While at least one peer is online, a reconnecting player recovers via
  snapshot + log tail and continues play without any re-setup input.
- [ ] After resume, the player's reconstructed state matches the peers' state
  (verified by the state-hash check of [[f12-connection-robustness]]).
- [ ] The declared limitation is surfaced honestly: if all tabs close, the
  game ends permanently — the UI communicates this rather than pretending a
  later link open can continue.

## US-F1.4 — Connection-failure retry path
Trace: NFR-1, [[adr-0001-network-architecture]]
Depends on: US-F1.1 ([[f01-create-share-room]]) · US-F1.2 — retry on initial join and mid-game reconnect
Status: Ready

**As a** player attempting to join or reconnect
**I want** a clear "connection failed" screen with a retry action
**so that** an expected STUN-only NAT failure doesn't look like a broken game.

**Acceptance criteria:**
- [ ] When the handshake (relay/SDP) fails, the player sees an explicit
  connection-failed state, not a silent hang.
- [ ] The retry action re-attempts the handshake against the same room topic
  without recreating the room (identity preserved).
- [ ] The retry path works both on initial join and mid-game reconnect.
