# US-F14.1 — Design-token & typography foundation

**Feature:** [[f14-design-typography]] · **Traces:** [[adr-0003-visual-design-typography]], [[decisions]] D4, D16, NFR-2, NFR-4, NFR-7, [[us-f13.1-layout-roster-deeds]]
**Depends on:** — (no hard predecessor; F0 and [[us-f13.1-layout-roster-deeds]] set the `:root` token pattern — see the story-dependency table in [[features]])
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player
**I want** the app to render with the decided Paper/Warm Editorial system —
its own self-hosted fonts plus the font-family and shadow tokens defined once
globally, with zero external font requests **so that** the game looks
consistent everywhere and stays fully usable offline.

**Context for the architect:** palette stays as-is in `src/styles.css`
([[adr-0003-visual-design-typography]] — surface/ink/hairline/semantic pairs
and the eight `--group-*` band tokens unchanged, D4). Define in
`src/styles.css` `:root` (global, per the US-F13.1/13.2 token pattern —
anyComponentStyle budgets forbid shared token definitions in component
styles): `--font-display`, `--font-body`, `--font-numeric` and the three
shadow tokens (`--shadow-raised`, `--shadow-overlay`, `--shadow-flat: none`).
Families via npm `@fontsource` packages imported at build time:
Fraunces variable 600–700 (display), Inter 400/500/600 (body — declared
today but never served), IBM Plex Mono 500 (numeric). No Google-Fonts/CDN
link, no runtime font fetch. Presentation-only: the engine, command log and
read models are untouched (NFR-2); all text stays paraphrased (NFR-7).
Consumers of these tokens are [[us-f14.2-numeric-typography]] and
[[us-f14.3-depth-model]]; the shadow tokens themselves are applied in the
latter.

**Acceptance criteria:**
- [x] All three families serve self-hosted from build-time `@fontsource`
  imports; no font request leaves the app's own assets (zero external font
  URLs — works with network-dependent font sources unavailable, NFR-4,
  [[f12-connection-robustness]] posture).
- [x] `--font-display` / `--font-body` / `--font-numeric` and
  `--shadow-raised` / `--shadow-overlay` / `--shadow-flat` are defined once
  in `src/styles.css`; component stylesheets consume tokens only.
- [x] Imported weights are exactly Fraunces 600/700 (variable), Inter
  400/500/600, IBM Plex Mono 500 — no unscoped weight sets bundled.
- [x] No behaviour, state or command change: every F1–F13 story's ACs still
  hold unchanged, and UI-14/D16 control semantics are not affected (NFR-2).

**Testing use cases:**

### TC-F14.1.1 — All three families render self-hosted with no external font request
**Kind:** manual · **Needs:** a built/served app; browser DevTools (Network
panel, request blocking); one tab (a second tab optional for the peer view)
**Preconditions:** the app is loaded on the game screen; the Network panel is
open with the Font filter applied.
**Steps:**
1. Reload the page with the Font filter on → every font response comes from
   the app's own origin; no request goes to a fonts CDN or Google-Fonts
   (AC-1).
2. Inspect a heading, a body paragraph and a cash figure → they resolve to
   Fraunces, Inter and IBM Plex Mono respectively, not to a system fallback
   (AC-1).
3. Add a DevTools request-blocking rule for external font hosts (e.g.
   `fonts.googleapis.com`, `fonts.gstatic.com`) and reload → all three families
   still render identically (AC-1).
4. Walk the main surfaces (room entry, lobby, game screen, one overlay) →
   headings/buttons are consistent with the display face and body text with
   the body face everywhere (AC-1).
**Expected:** the decided typography ships inside the app — no network
dependency for text to look right.
**Proves:** AC-1; [[adr-0003-visual-design-typography]] items 2–3, NFR-4.
**Status:** passed 2026-10-27

### TC-F14.1.2 — The restyle changes no behaviour (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a property
to buy and a rent to collect
**Preconditions:** both tabs on the game screen with the new tokens in place.
**Steps:**
1. (2 tabs) Play one full turn: roll, buy a property, then let the other
   player land on it and pay rent → every action behaves as before the
   restyle (AC-4).
2. Check the controls bar → the same controls are active/disabled with the
   same reasons as the [[us-f13.3-state-controls-mapping]] table requires
   (AC-4).
3. Open a deed card and an overlay → figures and labels are unchanged in
   content, only their typeface differs (AC-4).
4. Compare the log on both tabs → the same entries with the same amounts as
   before the restyle (AC-4).
**Expected:** a purely visual change: nothing about state, commands or control
semantics moved.
**Proves:** AC-4; NFR-2, UI-14, D16.
**Status:** passed 2026-10-27

**Resolutions / notes:**
- *Implementation & review close-out (2026-10-27, reviewer APPROVE):*
  - Implementation verified green by Reviewer with unit tests, Angular tests, lint, and production build passing.
  - Self-hosted scoped `@fontsource` packages installed: Fraunces 600/700 variable, Inter 400/500/600, IBM Plex Mono 500 with zero runtime external font requests.
  - Global `--font-*` and `--shadow-*` tokens defined once in `src/styles.css` `:root`.
  - TC-F14.1.1 and TC-F14.1.2 verified passed by user. `Manual check: passed 2026-10-27`.
- *Coverage note — AC-2 and AC-3 are structural:* "tokens defined once in
  `src/styles.css`, component stylesheets consume tokens only" and "imported
  weights are exactly Fraunces 600/700, Inter 400/500/600, IBM Plex Mono 500"
  are proven by the global stylesheet and the build's `@fontsource` imports
  (an automated stylesheet/`@font-face` audit), not by a user journey.
- Direction, family choice (IBM Plex Mono over JetBrains Mono) and
  self-hosting were confirmed by the user in the 2026-10-21 design session —
  [[adr-0003-visual-design-typography]]; dark mode is out of v1 scope.
