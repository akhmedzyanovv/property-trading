# US-F1.4 — Connection-failure retry path

**Feature:** [[f01-create-share-room]] · **Traces:** NFR-1, [[adr-0001-network-architecture]]
**Depends on:** [[us-f01.1-create-room-share-link]] · [[us-f01.2-join-room]] — retry on initial join and mid-game reconnect
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player attempting to join or reconnect
**I want** a clear "connection failed" screen with a retry action
**so that** an expected STUN-only NAT failure doesn't look like a broken game.

**Context for the architect:** STUN-only NAT traversal will occasionally fail
([[adr-0001-network-architecture]] accepted limitations; NFR-1) — this is an
expected condition, not an error state of the game. The failure surfaces when
the relay/SDP handshake fails, and retry must re-attempt the handshake against
the **same room topic**; identity comes from the URL path, so nothing may
recreate the room ([[glossary]] Topic / room). The path must work both on the
initial join and on a mid-game reconnect (NFR-4).

**Acceptance criteria:**
- [x] When the handshake (relay/SDP) fails, the player sees an explicit
  connection-failed state, not a silent hang.
- [x] The retry action re-attempts the handshake against the same room topic
  without recreating the room (identity preserved).
- [x] The retry path works both on initial join and mid-game reconnect.

**Testing use cases:**

### TC-F1.4.1 — Failed initial join shows "connection failed" and retries
**Kind:** manual · **Needs:** `npm start`; two tabs; a way to block the public
relay / simulate a STUN-only NAT failure (DevTools request blocking or the
browser's offline throttling)
**Preconditions:** tab A created a room and holds the invite link; tab B has
the relay/signaling endpoint blocked.
**Steps:**
1. In tab B, open the invite link with the relay blocked → an explicit
   "connection failed" state appears, not a silent hang (AC-1).
2. Confirm the retry action is offered on that screen → it does not require
   reloading or re-creating the room (AC-1).
3. Unblock the relay, then press Retry → the handshake is re-attempted against
   the same room topic and tab B joins (AC-2).
4. Compare tab B's URL with the link from tab A → the topic is unchanged, so
   no new room was minted (AC-2).
**Expected:** a NAT failure reads as a connection problem with an obvious
recovery, and the recovery keeps the same room identity.
**Proves:** AC-1, AC-2; NFR-1, [[adr-0001-network-architecture]].
**Status:** passed 2026-10-27

### TC-F1.4.2 — Mid-game drop offers the same retry path (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room with a running game; a way
to cut one tab's connectivity (DevTools offline / network reset)
**Preconditions:** a game in progress ([[us-f02.2-start-game]]) on both tabs.
**Steps:**
1. (2 tabs) Cut tab B's connectivity → tab B shows the connection-failed
   state while tab A keeps playing, no error storm (AC-1).
2. Restore tab B's connectivity and press Retry → the handshake is re-attempted
   against the same room topic and tab B rejoins (AC-2, AC-3).
3. Check tab B → the game state matches tab A (resume per
   [[us-f01.3-reconnect-resume]]) with no re-setup input (AC-3).
4. Check tab A → its state was untouched by tab B's failure and retry (AC-3).
**Expected:** a transient drop mid-game yields the same clear failure and
retry experience as an initial join, and recovery lands in the unchanged game.
**Proves:** AC-1, AC-2, AC-3; NFR-1, NFR-4.
**Status:** passed 2026-10-27
