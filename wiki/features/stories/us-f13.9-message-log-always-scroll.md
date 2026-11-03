# US-F13.9 — Message log always scrolls to bottom

**Feature:** [[f13-game-screen]] · **Traces:** UI-13, [[decisions]] D16
**Depends on:** [[us-f13.4-notifications-messages]] — log rendering
**Status:** Done (reviewed 2026-11-03) · **Manual check:** passed 2026-11-03

**As a** player
**I want** the message log to always auto-scroll to the latest entry
**so that** I never miss the most recent game event, without needing to
manually scroll down.

**Context for the architect (rules in force):** the message log component
(`message-log.ts`) currently tracks a `stuck` signal via an `onScroll`
handler and a `shouldStickToBottom()` function — when the user scrolls up,
auto-scroll pauses. The user reports this is confusing and prefers always
seeing the latest message.

**Replace the conditional scroll logic** with unconditional auto-scroll:
- Remove the `stuck` signal, the `onScroll` handler, and the
  `shouldStickToBottom()` function from `message-log.ts`.
- Remove the `(scroll)` binding from `message-log.html`.
- Always set `scrollTop = scrollHeight` whenever `store.log()` updates
  (i.e. on every new log entry).

The log entries themselves, their content, and their styling are unchanged.
This is a presentation-only simplification — no engine or state impact
(NFR-2).

**Acceptance criteria:**
- [x] The message log always shows the most recent entry at the bottom of the
  visible area after any new log event (AC-1).
- [x] No `stuck` signal, `onScroll` handler, or `shouldStickToBottom()` function
  exists in the message log component (AC-2).
- [x] No `(scroll)` event binding exists in the message log template (AC-3).
- [x] Scrolling up to read history is still possible; upon the next log event,
  the log scrolls back to the bottom (AC-4).
- [x] On mobile, the auto-scroll behaviour works identically (AC-5).

**Testing use cases:**

### TC-F13.9.1 — Message log always auto-scrolls to latest entry (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game
**Preconditions:** Both players seated; several log entries already present.
**Steps:**
1. (2 tabs) In tab A, roll the dice → a new log entry appears and the log
   scrolls to show it at the bottom of the visible area (AC-1).
2. In tab B, observe the log → the same entry appears and the log auto-scrolls
   to show it (AC-1).
3. In tab A, manually scroll the log upward to read earlier entries → older
   entries are visible (AC-4).
4. (2 tabs) In tab B, perform an action that generates a new log entry (e.g.
   buy a property) → in tab A, the log scrolls back to the bottom showing
   the new entry (AC-1, AC-4).
5. Repeat 3–4 several times → every new event always brings the log to the
   bottom (AC-1).
**Expected:** The log is always anchored to the latest event; manual scrolling
is overridden by the next incoming event.
**Proves:** AC-1, AC-4; UI-13, D16.
**Status:** passed 2026-11-03

### TC-F13.9.2 — No conditional scroll logic remains in codebase
**Kind:** automated · **Needs:** n/a
**Preconditions:** n/a
**Steps:**
1. Search `message-log.ts` for `stuck`, `shouldStickToBottom`, `onScroll` →
   none found (AC-2).
2. Search `message-log.html` for `(scroll)` → not found (AC-3).
**Expected:** All conditional auto-scroll code has been removed.
**Proves:** AC-2, AC-3.
**Status:** passed 2026-11-03

**Resolutions / notes:**
- The user explicitly requested removal of the conditional scroll-to-bottom
  logic. Players who want to read history can scroll up; the next event will
  re-anchor the view.
