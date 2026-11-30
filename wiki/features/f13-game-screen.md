# F13 — Game screen: layout, board, notifications & controls

Cross-cutting game-screen feature: where things live on screen, how the board
renders, how events surface, and **which controls exist in which game state**.
Owns the *container* the F1–F12 flows render into; the flows themselves (buy
offer, auction, trade, settlement, jail, insolvency) stay in their own feature
pages — cross-referenced, not duplicated.

Added 2026-10-19 (user discussion; all ba proposals confirmed via Q&A —
[[decisions]] D16 layout/presentation, D17 mortgage timing). Requirements:
[[business-requirements]] §5.1 UI-9–UI-14.

Traces: [[business-requirements]] FR-B1–B3, FR-D5, FR-E1, FR-I2..I6, FR-L1/L2,
NFR-2, NFR-3, NFR-5, NFR-6, NFR-7 · UI-1…UI-8 (pointers), §5.1 UI-9–14 ·
[[decisions]] D2, D3, D5, D9, D13, D16, D17, D43, D44, D45 · [[adr-0001-network-architecture]]
(Angular presentation only; any-time command whitelisting).

Related: [[f01-create-share-room]] (connection/retry UI), [[f02-setup-first-turn]]
(room→game transition), [[f04-buying-auctions]] (buy offer + auction overlay),
[[f05-rent]] (UI-6 notifications), [[f07-taxes-free-parking-jail]] (jail
dialog), [[f08-building-selling]] (build/sell panel), [[f09-trading]] (trade
composer), [[f10-mortgages]] (mortgage actions), [[f11-debt-bankruptcy-win]]
(settlement/insolvency/winner), [[f14-design-typography]] (restyle),
[[f15-localization]] (string channel), [[glossary]].

**Cross-story context:** F13 owns the frame, not the flows.
[[us-f13.1-layout-roster-deeds]] fixes the three regions, the roster and the
deed views; [[us-f13.2-board-token-animation]] makes the board a live picture
of engine state, with animation that is presentation-only (NFR-3). Everything
interactive then hangs off two dynamic surfaces:
[[us-f13.3-state-controls-mapping]] — normative for every flow feature and for
the NFR-5 command-ownership posture — and
[[us-f13.4-notifications-messages]], which decides what is logged, what toasts
and what is marked blocking (the D9/D13 split made visible).
[[us-f13.5-mortgage-lift-any-time]] completes the D17 any-time family. F13.1–
F13.4 are `Done`; their rendered strings are rechannelled by
[[us-f15.1-i18n-prep-typed-catalogs]] and their surfaces restyled by
[[f14-design-typography]], both without behaviour change — so the mapping table
and the log semantics stay normative.
[[us-f13.6-responsive-board-scaling]] removes the `min-inline-size` override
for global responsive scaling. [[us-f13.7-compact-invite-share-button]] shrinks
the invite card to an icon during gameplay. [[us-f13.8-collapsible-deed-list]]
frees side-panel space with a collapsed-by-default deed list.
[[us-f13.9-message-log-always-scroll]] simplifies auto-scroll to always-bottom.
[[us-f13.10-togglable-panel-centre-info]] adds a desktop panel toggle with
centre-well player info fallback.
Version 1.1 UI Overhaul (Wave 6) modernizes the macro structure and ergonomic hierarchy across the entire screen:
[[us-f13.11-app-shell-restructuring]] refactors the top-level template into `.app-shell`, enforcing a 2-column grid on desktop (scaling board up to 88% viewport height) and a zero-scrollbar 1-column flex layout on mobile.
[[us-f13.12-centre-board-viewport]] reimagines the center well as a mint stage (`#CBE0D3`) framed with outer sand padding, integrating a top pill turn/dice HUD, idle watermark, and in-place deed card inspector with inline Buy/Decline controls.
[[us-f13.13-players-accordion-panel]] organizes players at the top of the HUD sidebar in a collapsible accordion with derived Net Worth and clickable color pips for center-well deed inspection.
[[us-f13.14-elastic-action-feed]] gives the game log an elastic stretch (`flex: 1 1 auto`) eliminating empty gaps, with prominent turn transition banners and muted monospace metadata.
[[us-f13.15-ergonomic-controls-bar]] redesigns the action bar with a 4-button responsive grid, warm-sage primary button emphasis, and preserved disabled-with-reason feedback.
[[us-f13.16-board-ergonomics-toast-retirement]] (Wave 7 / v1.2) retires all transient `<app-toasts />` snackbars from `US-F13.4`, converts special non-street spaces to larger distinct icon-only tiles (with printed tax amounts on Tax spaces and hover tooltips), and aligns the right board column flush to `col: 13`.
[[us-f13.17-mobile-modals-stable-controls]] (Wave 7 / v1.2, [[decisions]] D45) constrains all modals to fit mobile viewports (`min(26rem, calc(100vw - 2.5rem))`, `border-box`, auction flex fix), makes multi-word controls labels (`Mortgage / Lift`, `Build / Sell`) fit cleanly on 360px screens without truncation, and restructures `<app-controls-bar>` into a fixed-coordinate 2-row layout so Slot 1 (`Roll` / `Roll again` / `Buy` / off-turn muted state) never jumps.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f13.1-layout-roster-deeds\|US-F13.1]] | Three fixed regions (board / roster+log / controls bar); roster with name, token, cash, Jail/GOOJF/bankrupt; deed views by tap and from the deed list; six modal overlays; 360 px mobile collapse | Done | passed 2026-10-26 |
| [[us-f13.2-board-token-animation\|US-F13.2]] | Flat vector 40-space board reflecting ownership, mortgage, buildings, jail/visiting; step-by-step token movement for dice and cards, direct slide for jailing; bankrupt token removed; animation never delays commands | Done | pending |
| [[us-f13.3-state-controls-mapping\|US-F13.3]] | Binding 13-state → controls table: disabled-with-reason vs hidden, any-time whitelisting, no End-turn button, D9/D13 roll gating | Done | pending |
| [[us-f13.4-notifications-messages\|US-F13.4]] | Persistent log of every event on all peers (survives resume), participant-only toasts for action, blocking entries marked | Done | pending |
| [[us-f13.5-mortgage-lift-any-time\|US-F13.5]] | Mortgage/lift available in any state incl. others' turns and Jail; building guards inline; +10% lift and FR-L4 extra 10%; owner-only commands | Ready | n/a |
| [[us-f13.6-responsive-board-scaling\|US-F13.6]] | Board scales to fit available space on all viewports; removal of min-inline-size: max-content and space min-* constraints; no scrollbars | Done (reviewed 2026-11-03) | passed 2026-11-03 |
| [[us-f13.7-compact-invite-share-button\|US-F13.7]] | Full invite card in lobby; sharing hidden during active gameplay per user feedback | Done (reviewed 2026-11-03) | passed 2026-11-03 |
| [[us-f13.8-collapsible-deed-list\|US-F13.8]] | Deed list collapsible with toggle header, collapsed by default; hidden on mobile; freed space goes to message log | Done (reviewed 2026-11-03) | passed 2026-11-03 |
| [[us-f13.9-message-log-always-scroll\|US-F13.9]] | Message log always auto-scrolls to bottom on new entries; removal of conditional stuck/scroll logic | Done (reviewed 2026-11-03) | passed 2026-11-03 |
| [[us-f13.10-togglable-panel-centre-info\|US-F13.10]] | Desktop-only collapsible side panel for full-bleed board; centre well shows player info when panel collapsed | Done (reviewed 2026-11-03) | passed 2026-11-03 |
| [[us-f13.11-app-shell-restructuring\|US-F13.11]] | Macro layout & responsive breakpoints (.app-shell, desktop 2-col 88vh board scaling, mobile 1-col 100dvh, no scrollbars) | Done (reviewed 2026-11-08) | passed 2026-11-30 |
| [[us-f13.12-centre-board-viewport\|US-F13.12]] | Center board viewport (mint stage #CBE0D3, top turn/dice pill HUD, idle watermark, inline deed card with Buy/Decline) | Done (reviewed 2026-11-08) | passed 2026-11-30 |
| [[us-f13.13-players-accordion-panel\|US-F13.13]] | Players bar & expandable inventory (accordion summary, expanded drawer with cash + Net Worth, mini color pips, GOOJF use) | Done (reviewed 2026-11-08) | passed 2026-11-30 |
| [[us-f13.14-elastic-action-feed\|US-F13.14]] | Elastic scrollable action feed (flex 1 1 auto, eliminates gaps, styled turn banners, muted monospace metadata, mono figures) | Done (reviewed 2026-11-08) | passed 2026-11-30 |
| [[us-f13.15-ergonomic-controls-bar\|US-F13.15]] | Primary action bar (order 3, responsive 4-button grid, warm-sage primary turn action button, disabled-with-reason UI-14) | Done (reviewed 2026-11-08) | passed 2026-11-30 |
| [[us-f13.16-board-ergonomics-toast-retirement\|US-F13.16]] | Retire all snackbar toasts; icon-only special tiles (distinct Utility/Tax icons, £200/£100 tax amounts, hover tooltips); right column aligned flush to col 13 | Done (reviewed 2026-11-30) | passed 2026-11-30 |
| [[us-f13.17-mobile-modals-stable-controls\|US-F13.17]] | Mobile modal viewport fit (~320px on 360px screens), legible controls labels without clipping, fixed 2-row controls bar keeping Slot 1 (`Roll` / `Roll again` / `Buy`) stationary, single-row Build/Sell disabled pairs, no close-button focus outline, single-line `.hud-pill`, and enlarged `inset: 4%` mint stage | Done (reviewed 2026-11-30) | passed 2026-11-30 |
