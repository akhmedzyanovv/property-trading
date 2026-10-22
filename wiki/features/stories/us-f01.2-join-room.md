# US-F1.2 — Open link and join a room on any device

**Feature:** [[f01-create-share-room]] · **Traces:** FR-C1, FR-A1, NFR-6, [[adr-0001-network-architecture]], [[business-requirements]] A3
**Depends on:** [[us-f01.1-create-room-share-link]] — room + share link must exist
**Status:** Done (reviewed 2026-10-21) · **Manual check:** pending

**As a** joining player
**I want** to open the shared link on a phone or desktop and join the game —
even mid-game — **so that** I can play with 2–6 people without installing
anything.

**Context for the architect:** opening the link joins the mesh as the next
seat; the room carries 2–6 human players (FR-A1, FR-C1) and the roster order
is the join order, which is also the clockwise turn order (FR-C4, assumption
A3). A joiner of a running game must reconstruct the current state before
being shown an active view — this story delivers only the join-completes →
active-view precondition; the replay mechanism itself is
[[f12-connection-robustness]] / [[us-f01.3-reconnect-resume]] work. The UI
must stay responsive and usable on mobile and desktop (NFR-6).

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

**Testing use cases:**

### TC-F1.2.1 — Join from a second device and see the roster in join order (2 tabs)
**Kind:** manual · **Needs:** `npm start`; two tabs, one of them resized to a
phone viewport (or a real phone on the same network); the invite link from
TC-F1.1.1
**Preconditions:** tab A has created the room; no game started.
**Steps:**
1. Open the invite link in tab B → tab B joins as the next seat with no
   install, signup or name prompt (AC-2).
2. Check tab A's roster → both players are listed, tab A's peer first, then
   tab B's (AC-3).
3. Open the same link in a third tab → the third seat is appended after the
   second (AC-3).
4. At mobile width, check the screen → the board pans/scrolls, the roster
   collapses to a compact summary, the feed and controls stay reachable, and
   both portrait and landscape are usable (AC-4).
5. Return tab A to desktop width → the three-region layout is intact (AC-4).
**Expected:** a shared link joins any device as the next seat, roster order
equals join order, and the UI works on phone and desktop viewports.
**Proves:** AC-2, AC-3, AC-4; FR-C1, FR-C4, NFR-6, A3.
**Status:** pending

### TC-F1.2.2 — A seventh join is refused with a clear message
**Kind:** manual · **Needs:** the invite link; enough tabs/devices for 7
peers (or 6 peers plus one extra tab)
**Preconditions:** six seats already occupied in the same room; the interim
capacity posture from the resolutions applies (no message surface yet).
**Steps:**
1. (2 tabs) Fill the room by opening the link until six seats are occupied →
   the roster lists exactly six players (AC-1).
2. Open the link in a seventh tab → a clear room-full message appears instead
   of a silent hang or an extra seat (AC-1).
3. Observe the existing tabs (documented interim consequence) → with no
   admission protocol, the over-capacity observation makes every observing
   peer self-eject, so the room dissolves; re-open the link in 1–6 tabs →
   the room re-forms (AC-1, resolution).
**Expected:** capacity is enforced at six with a legible refusal; the
dissolve-on-overflow behaviour is the accepted interim limitation, not a
bug.
**Proves:** AC-1; FR-A1, FR-C1.
**Status:** pending

### TC-F1.2.3 — Open the link into a game already in progress (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game
([[us-f02.2-start-game]]) with at least one move played
**Preconditions:** the game is running; the state-reconstruction gate of this
story is the join-completes → active-view precondition (full replay is
[[us-f01.3-reconnect-resume]] / F12 scope).
**Steps:**
1. (2 tabs) A created the room and B joined; press Start so the game is
   running (AC-2).
2. A rolls and moves once → the board shows the moved token (AC-2).
3. Open the invite link in a third tab → the joiner is admitted as the next
   seat rather than being dropped into a half-built view (AC-2).
4. Watch the joiner's screen before it becomes active → it is gated on state
   reconstruction, not shown an active view with empty state (AC-2).
5. Check the roster on all tabs → the joiner is appended in join order (AC-3).
**Expected:** a late joiner enters the mesh as the next seat and only becomes
active once the reconstruct-before-active gate is satisfied.
**Proves:** AC-2 (replay mechanism itself is F1.3/F12 scope), AC-3.
**Status:** pending

**Resolutions (user-confirmed, 2026-10-21):**
- *State reconstruction on joining a running game:* this story delivers only
  the join-completes → active-view precondition; it does not implement replay.
  The log/snapshot replay mechanism is [[f12-connection-robustness]] /
  [[us-f01.3-reconnect-resume]] work (see the `Depends on:` line on F1.3);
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
