# US-F1.1 — Create room and share invite link

**Feature:** [[f01-create-share-room]] · **Traces:** FR-A3, NFR-7, [[decisions]] D4, [[adr-0001-network-architecture]]
**Depends on:** — (root of F1; F0 is done)
**Status:** Done (reviewed 2026-10-21) · **Manual check:** pending

*Post-merge user check:* the manual two-tab WebRTC e2e (runtime half of
AC-3) remains to be verified per the reviewer's note.

**As a** room owner (any player)
**I want** to create a room with one action and get a shareable link
**so that** friends can join directly, with no signup and no server account.

**Context for the architect:** the invite link is `…/game/{topic}` — the URL
path **is** the room identity, there is no room registry, and "create game" /
"join game" collapse into "create → share" vs "open link"
([[adr-0001-network-architecture]] *Game invite UX*; [[glossary]] Topic /
room). The public relay carries only the SDP handshake; no gameplay command
may traverse a server (FR-A3, NFR-1). Naming posture (NFR-7, D4): every
user-visible name uses the neutral working title "Property Trading"; the
trademarked brand name never appears.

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

**Testing use cases:**

### TC-F1.1.1 — Create a room with one action and hand the link on
**Kind:** manual · **Needs:** `npm start`; two browser tabs (or a second
device); a browser with the Share API for step 4
**Preconditions:** the app root is open; no room exists yet. Per the
user-confirmed resolution the pre-game screen is the fixture game screen with
the invite card / share status overlaid.
**Steps:**
1. Open the app root → a create-room action is offered with no signup or
   account step (AC-1).
2. Trigger create → the URL becomes `…/game/{topic}` and the invite card with
   the share status appears over the fixture screen (AC-1).
3. Use the copy action → the clipboard holds the invite link with the same
   `{topic}` (AC-2).
4. Use the Share action → the browser share sheet offers that same link
   (AC-2).
5. Paste the link into a second tab → the same room opens, with no registry
   lookup and no new topic minted (AC-1).
6. Reload the first tab → the same room (same topic) is restored from the URL
   alone (AC-1).
7. Check the app title, invite text and share message → all read "Property
   Trading"; the trademarked brand name appears nowhere (AC-4).
**Expected:** one action yields a room whose URL is its identity; the link is
copyable/shareable; all visible naming is the neutral working title.
**Proves:** AC-1, AC-2, AC-4; FR-A3, NFR-7, D4.
**Status:** pending

### TC-F1.1.2 — Gameplay traffic stays browser-to-browser (2 tabs)
**Kind:** manual · **Needs:** two tabs joined to the same room
([[us-f01.2-join-room]]); browser DevTools *Network* + the peers/WebRTC
internals view on both tabs; a message surface that emits gameplay
([[us-f12.1-state-hash-self-heal]]) — without it AC-3's runtime half cannot
be shown (reviewer note 2026-10-21)
**Preconditions:** both tabs are in the same room (`…/game/{topic}`).
**Steps:**
1. (2 tabs) Open the invite link in tab B → both tabs show the peer as
   connected (AC-1).
2. Open DevTools → the peer-to-peer data channel between the two tabs is
   established (AC-3).
3. Trigger one gameplay message (a join/roll-level action once F12.1 exists)
   → the payload crosses on the data channel, not on the relay connection
   (AC-3).
4. Watch the relay/signaling traffic in both tabs → only the SDP handshake
   appears there; no gameplay payload traverses a server (AC-3).
**Expected:** gameplay is strictly browser-to-browser; the public relay
carries the handshake only.
**Proves:** AC-3; FR-A3, NFR-1, [[adr-0001-network-architecture]].
**Status:** pending

**Resolutions (user-confirmed, 2026-10-21):**
- *Pre-game screen state:* until F2's game-start flow lands, `/game/{topic}`
  keeps the existing fixture game screen — an explicit dev stand-in (per
  [[f13-game-screen]]) — with the invite card / share status overlaid. The real
  waiting/lobby state is F2 scope; this story does not build one.
- *Share message copy:* the default share text is
  `Join my Property Trading room: {link}` (neutral title per NFR-7, D4).
