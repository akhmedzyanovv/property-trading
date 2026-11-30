# Features — v1 "Property Trading"

Feature index for v1. Future roadmap and backlogs are tracked in [[roadmap]]. Each feature page below is an overview with a story
table; **one file per story** lives in `wiki/features/stories/`
(`us-fNN.M-<slug>.md`), authored from [[business-requirements]] (FR/UI/NFR),
[[decisions]] D1–D27, [[adr-0001-network-architecture]] and
[[adr-0004-i18n-strategy]]. Every story file carries its own acceptance
criteria and testing use cases (`TC-FN.M.K`).

**Status legend:** feature is `Ready` when all its stories are `Ready`;
`Done` when all its stories are `Done`; `Draft` when any story is `Blocked on
OQ-…` (see [[business-requirements]] §10) or on an unconfirmed assumption.
Story `Status` / `Manual check` values are recorded per story file and
summarised in each feature page's story table.

**Ordering convention:** **F0 precedes all other features.** It is the
enabling/infrastructure feature (app init & project scaffold) and maps to no
FR/UI/NFR requirement — no story of F1–F14 starts implementation before F0
is `Done` ([[f00-app-init]]). **F14 is independent of the wave model:** as a
cross-cutting presentation restyle it has no wave position and may slot at
any point after F0 (see "Story dependencies" below).

| ID | Feature | Purpose (one line) | Traces | Status | Page |
|---|---|---|---|---|---|
| F0 | App initialization & project scaffold | Enabling feature: Angular workspace, Clean Architecture layer homes, verified build/test commands — no FR/UI/NFR traces | [[adr-0001-network-architecture]], NFR-2, NFR-7, D4 | Ready | [[f00-app-init]] |
| F1 | Create & share room | Create room, share link, join live game, resume, connection-retry, IP posture | FR-A3, FR-C1, NFR-1, NFR-4, NFR-6, NFR-7 | Done | [[f01-create-share-room]] |
| F2 | Game setup & first turn | Room → game transition: board/data, £1,500, seat order, first player, seeded decks, system Bank | FR-A1, FR-A2, FR-B1–B3, FR-C1–C4, NFR-3, D5, D19, D20, D23–D25 | Done | [[f02-setup-first-turn]] |
| F3 | Turn & movement | Roll/move loop, doubles, third-doubles jailing, GO salary, turn-end barrier | FR-D1–D5, NFR-3, NFR-5, D6 | Done | [[f03-turn-movement]] |
| F4 | Buying & auctions | Buy offer at deed price; mandatory immediate auction on decline | FR-E1, FR-E2, UI-1 | Done | [[f04-buying-auctions]] |
| F5 | Rent | Site/utilities/stations rent computation and automatic non-blocking collection | FR-F1–F6, UI-6, D8, D9 | Done | [[f05-rent]] |
| F6 | Cards | Chance & Community Chest draw/resolve/return, all effect types, GOOJF | FR-G1–G6, UI-5, D4, D6 | Done | [[f06-cards]] |
| F7 | Taxes, Free Parking, Jail | Tax spaces, no-effect Free Parking, the 3 jail causes/3 exits/auto-fine, visiting | FR-H1, FR-I1–I6, UI-7, D3 | In progress (US-F7.1, US-F7.2, US-F7.3, US-F7.4, US-F7.5 Done; US-F7.6 Ready) | [[f07-taxes-free-parking-jail]] |
| F8 | Building & selling | Even building, hotel conversion, finite stock + shortage auction, sell-back to Bank | FR-J1–J6, FR-K1–K2, UI-1, UI-2, NFR-5, D7, D10 | Done (reviewed 2026-11-03) | [[f08-building-selling]] |
| F9 | Trading | Player-to-player trades: cash, properties, GOOJF, mortgaged property handling | FR-K3–K5, UI-3, UI-4 | Done (US-F9.1, US-F9.2, US-F9.3 Done 2026-11-01) | [[f09-trading]] |
| F10 | Mortgages | Mortgage, lift (+10%), transfer pricing (L4), re-enable building | FR-L1–L5, FR-K4 | Done (US-F10.1, US-F10.2, US-F10.3, US-F10.4 Done 2026-11-03) | [[f10-mortgages]] |
| F11 | Debt, bankruptcy & win | Structured settlement, insolvency wizard, bankruptcy resolution, win screen, mesh exit | FR-M1–M5, FR-N1–N3, UI-5, UI-8 | Done | [[f11-debt-bankruptcy-win]] |
| F12 | Connection robustness | State-hash consistency check, self-heal via log-tail requests, sequencer continuity | NFR-2, NFR-8, NFR-4 | Done | [[f12-connection-robustness]] |
| F13 | Game screen: layout, board, notifications, controls | Cross-cutting screen: board centre + roster/log side panel + controls bar, vector board, token animation, deed views, event log + state→controls mapping, mortgage whitelisting, responsive scaling, compact invite, collapsible deeds, always-scroll log, togglable panel, v1.1 macro app-shell, mint center HUD, players accordion, elastic feed, ergonomic controls, icon-only special tiles, right-edge alignment & snackbar retirement, mobile modal fit & non-jumping 2-row controls bar | §5.1 UI-9–UI-14, NFR-2/3/5/6/7, D16, D17, D19, D44, D45 | In progress (US-F13.1–F13.4, US-F13.6–F13.17 Done; US-F13.5 Ready) | [[f13-game-screen]] |
| F14 | Design system & typography | Cross-cutting presentation restyle: "Paper / Warm Editorial" tokens, self-hosted Fraunces/Inter/IBM Plex Mono, figures in mono, three-token depth model — no behaviour change | [[adr-0003-visual-design-typography]], D4, D16 | Done | [[f14-design-typography]] |
| F15 | Localization: v1 i18n prep & ru UI enablement (v2) | Typed runtime catalogs, structured engine output, bilingual static data, fixed formatGBP; Russian UI enablement with full parity, user-approved card/board prose, Playfair Display Cyrillic headings, and auto-detect/manual locale switch | NFR-9, FR-B1 (£), NFR-2, NFR-7, D19, D20, D21, D22, [[adr-0004-i18n-strategy]] | In progress (US-F15.1 Done, US-F15.2 Ready) | [[f15-localization]] |

---

## Coverage — requirement → story

Every requirement ID of [[business-requirements]] appears in ≥1 story trace.
**F0 is excluded from this table by design:** as the enabling/infrastructure
feature it owns no requirement ([[f00-app-init]]) — its traces are to
[[adr-0001-network-architecture]] (Angular TS strict; framework-free engine)
and the repo's Clean Architecture convention. **F14 is likewise excluded by
design:** it is a cross-cutting presentation restyle owning no new
requirement — its traces live in [[adr-0003-visual-design-typography]] and
D4/D16 ([[f14-design-typography]]). **F15 is not excluded:** it owns
NFR-9 ([[adr-0004-i18n-strategy]]); its F15.2 ru-UI bullet is v2 scope
(D20) and is noted in the coverage row as such
([[f15-localization]]).

| Req. group | Covered by |
|---|---|
| FR-A1 | F2 US-F2.2 |
| FR-A2 | F2 US-F2.2 (+ cross-cutting in F4/F8/F10) |
| FR-A3 | F1 US-F1.1 |
| FR-B1–B3 | F2 US-F2.1 |
| FR-C1 | F1 US-F1.2, F2 US-F2.2 |
| FR-C2 | F2 US-F2.3 |
| FR-C3 | F2 US-F2.4 |
| FR-C4 | F2 US-F2.2 · F12 US-F12.1 (cross-peer seat-number agreement, 2026-10-23 re-scope) |
| FR-D1–D5 | F3 US-F3.1–F3.5 |
| FR-E1, E2 | F4 US-F4.1, US-F4.2 |
| FR-F1, F2 | F5 US-F5.1 |
| FR-F3 | F5 US-F5.3 |
| FR-F4 | F5 US-F5.2 |
| FR-F5 | F5 US-F5.4, F7 US-F7.6 |
| FR-F6 | F5 US-F5.5 |
| FR-G1, G6 | F6 US-F6.1 |
| FR-G2 | F6 US-F6.2 |
| FR-G3 | F6 US-F6.3 |
| FR-G4 | F6 US-F6.4 |
| FR-G5 | F6 US-F6.5, F9 US-F9.2 |
| FR-H1 | F7 US-F7.1 |
| FR-I1 | F7 US-F7.2 |
| FR-I2 | F7 US-F7.3 |
| FR-I3 | F7 US-F7.4 |
| FR-I4 | F7 US-F7.5 |
| FR-I5 | F7 US-F7.6 |
| FR-I6 | F7 US-F7.6 |
| FR-J1, J2 | F8 US-F8.1 |
| FR-J3 | F8 US-F8.2 |
| FR-J4 | F8 US-F8.3 |
| FR-J5 | F8 US-F8.4 |
| FR-J6 | F8 US-F8.5 |
| FR-K1, K2 | F8 US-F8.6 |
| FR-K3 | F9 US-F9.1 |
| FR-K4 | F10 US-F10.3 |
| FR-K5 | F9 US-F9.1 |
| FR-L1 | F10 US-F10.1 |
| FR-L2 | F10 US-F10.2 |
| FR-L3 | F5 US-F5.4 |
| FR-L4 | F10 US-F10.3 |
| FR-L5 | F10 US-F10.4 |
| FR-M1 | F11 US-F11.2 |
| FR-M2 | F11 US-F11.3 |
| FR-M3 | F11 US-F11.4 |
| FR-M4 | F11 US-F11.5 |
| FR-M5 | F11 US-F11.6 |
| FR-N1, N2 | F11 US-F11.1 |
| FR-N3 | F11 US-F11.1, F11 US-F11.2 |
| UI-1 | F4 US-F4.2, F8 US-F8.5, F11 US-F11.3 (presented in F13 US-F13.1/13.3) |
| UI-2 | F8 US-F8.2, US-F8.6, F13 US-F13.3 |
| UI-3 | F9 US-F9.1 (presented in F13 US-F13.1/13.3) |
| UI-4 | F9 US-F9.2 |
| UI-5 | F6 US-F6.3, F11 US-F11.1 (presented in F13 US-F13.1/13.3) |
| UI-6 | F5 US-F5.5, F13 US-F13.4 |
| UI-7 | F7 US-F7.4, US-F7.5 (presented in F13 US-F13.1/13.3) |
| UI-8 | F11 US-F11.2 (presented in F13 US-F13.1/13.3) |
| UI-9 | F13 US-F13.1, US-F13.11, US-F13.17 |
| UI-10 | F13 US-F13.2, US-F13.16, US-F13.17 |
| UI-11 | F13 US-F13.2 |
| UI-12 | F13 US-F13.1 |
| UI-13 | F13 US-F13.4, US-F13.16 |
| UI-14 | F13 US-F13.3, US-F13.15, US-F13.17 |
| NFR-1 | F1 US-F1.4 |
| NFR-2 | F12 US-F12.1 (also assumed by all stories — engine everywhere) |
| NFR-3 | F2 US-F2.4, F3 US-F3.1, F12 US-F12.1 |
| NFR-4 | F1 US-F1.3, F12 US-F12.2 |
| NFR-5 | F3 US-F3.5, F8 US-F8.2 |
| NFR-6 | F1 US-F1.2, F13 US-F13.1, US-F13.11, US-F13.17 |
| NFR-7 | F1 US-F1.1, F13 US-F13.1, US-F13.2 |
| NFR-8 | F12 US-F12.1 |
| NFR-9 | F15 US-F15.1 (prep); bilingual data authored by F2 US-F2.1; F15 US-F15.2 (ru UI enablement) |

**Result: no unmapped requirements.** FR-L3 is covered once (in F5, where the
behaviour naturally lives) and referenced from F10's mortgage pages. §5.1
UI-9–UI-14 (F13, added 2026-10-19) are mapped above; UI-1…UI-8 keep their
behaviour-owning stories and gain F13 cross-references (where each overlay
presents). FR-L1/L2 additionally trace into F13 US-F13.5 (D17 whitelisting).

## Story dependencies

**Hard predecessor** = a story cannot be implemented end-to-end without it;
only hard dependencies are recorded. Each story lists its predecessors via a
`Depends on:` line in its own story file (directly below its `Traces:` line);
successors are derived from the table here — never duplicated in
stories. Multi-entry notation:
`US-F10.3 ⇄ US-F9.3` = co-delivered pair, no order between the two;
`‡` = hard for end-to-end, fixture-testable earlier. Feature IDs are **not**
a valid implementation order — use the waves below. No renumbering.

| Story | Hard predecessors | Rationale |
|---|---|---|
| F0.1 | — | root (Done) |
| F0.2 | F0.1 | layer homes on workspace |
| F0.3 | F0.2 | commands documented after layout |
| F1.1 | F0 ✅ | scaffold only; Done 2026-10-21 |
| F1.2 | F1.1 ✅ | room + share link must exist; Done 2026-10-21 |
| F1.3 | F1.2, F12.1 | joined room to resume; AC verified "by the state-hash check of F12" |
| F1.4 | F1.1, F1.2 | retry on initial join (F1.1) and mid-game reconnect (F1.2) |
| F2.1 | F0.2 ✅ | layer homes for static data; Done 2026-10-21 |
| F2.2 | F2.1, F1.2 | deed/data model; seat order = join order; Done 2026-10-21 |
| F2.3 | F2.2 | rolls in a started game; Done 2026-10-22 |
| F2.4 | F2.2 | seeds live in the initial state; Done 2026-10-23 |
| F3.1 | F2.3, F2.2 | turn order + started game |
| F3.2 | F3.1 | doubles extend the roll; Done 2026-10-23 |
| F3.3 | F3.2 | doubles counter |
| F3.4 | F3.1 | crossing GO is a movement outcome |
| F3.5 | F3.2/F3.4 | sequencer turn-barrier gate; its blockers come from successors (F4.1, F6.1, F11.1) — no hard forward dep |
| F4.1 | F2.1, F3.1 | deed data + landing |
| F4.2 | F4.1 | decline triggers the auction |
| F5.1 | F2.1, F3.1 | rent schedules + landing; Done 2026-10-26 |
| F5.2 | F2.1, F3.1 | ibid; Done 2026-10-26 |
| F5.3 | F2.1, F3.1 | "last roll that moved the payer" is movement state; Done 2026-10-26 |
| F5.4 | F10.1 | zero rent only exists for a mortgaged deed (F10 is numbered after F5) |
| F5.5 | F5.1–F5.3, F11.1 | insufficient-cash handover to the settlement dialog |
| F6.1 | F2.4 ✅ | seeded decks; Done 2026-10-26 |
| F6.2 | F6.1, F3.4, F13.2 ✅ | advance card + GO-salary rules + D18 animation read model; Done 2026-10-26 |
| F6.3 | F6.1, F11.1 | "collect from each" = N mini-settlements in the UI-5 dialog |
| F6.4 | F6.1, F7.3 | jailing-cause coherence |
| F6.5 | F6.1 | GOOJF exists only in the decks |
| F7.1 | F3.1, F11.1 | landing; insufficient-cash escalation to settlement |
| F7.2 | F3.1 | landing |
| F7.3 | F3.3, F6.4 | third-doubles cause + Go-To-Jail card cause |
| F7.4 | F7.3, F6.5, F9.2 | jail state; surrender own/bought GOOJF (engine half of TC-F7.4.2 step 3's deferred coverage to [[us-f09.2-goojf-trade-transfer]] CLOSED 2026-11-01; live-composer manual half owned by that story's TC-F9.2.1) |
| F7.5 | F7.4, F11.1 | auto-fine; unpaid fine → settlement |
| F7.6 | F7.3 | jail/visiting state |
| F8.1 | F2.1/F2.2, F10.1 ‡ | deed data + Bank stock; "none mortgaged" interlock (fixture-testable earlier) |
| F8.2 | F8.1 | panel enforces build rules |
| F8.3 | F8.1, F8.4 | conversion + stock |
| F8.4 | F2.2, F8.1 | stock counters; refusals |
| F8.5 | F8.4, F4.2, F8.6 (D7 P2) | exhausted stock; shared auction UI; scheduled after selling is stable |
| F8.6 | F8.1, F8.2 | even-sell mirror; panel |
| F9.1 | F8.1 | built-up-group transfer guard reads buildings state |
| F9.2 | F9.1, F6.5 | composer + GOOJF holdings |
| F9.3 | F9.1, F10.3 ⇄ | L4 choice prompt ⇄ L4 state — co-delivered pair |
| F10.1 | F8.6 | "buildings sold first" |
| F10.2 | F10.1 | lift exists only for a mortgage |
| F10.3 | F10.1, F9.3 ⇄ | mortgage + trade/creditor path |
| F10.4 | F10.2, F8.1, F5.1 | building re-enabled; doubled rent resumes |
| F11.1 | F5.5 (entry), F8.6, F3.5 | handover point; building-free offers; D13 roll gate |
| F11.2 | F11.1, F8.6, F10.1 | wizard; forced-sale sell/mortgage options |
| F11.3 | F11.2, F4.2, F6.5 | bankruptcy declared; auction reuse; GOOJF → deck |
| F11.4 | F11.2, F10.3, F8.4 | lift/keep-mortgaged choices; stock accounting |
| F11.5 | F11.3/F11.4, F1.1 | last-standing; close room |
| F11.6 | F11.2/F11.3, F12.2 | elimination; sequencer rotation |
| F12.1 | F1.1/F1.2, F2.4 | mesh traffic + deterministic log; cross-peer seat-number agreement via deterministic peer-id ordering + `refused-started`/newcomer-refused admission (2026-10-23 re-scope; D29–D33 2026-10-25); Done 2026-10-25 |
| F12.2 | F12.1, F1.2 | seq numbering on a full-log mesh |
| F13.1–F13.4 | — | Done 2026-10-20/21 |
| F13.5 | F10.1, F10.2, F8.2 | mortgage actions + whitelist pattern |
| F13.6 | F13.1, F13.2 | board surface + layout regions |
| F13.7 | F13.1 | side panel layout |
| F13.8 | F13.1 | deed list in side panel |
| F13.9 | F13.4 | log rendering |
| F13.10 | F13.1 | three-region layout |
| F13.11 | F13.1, F13.6 | Macro layout & responsive breakpoints (app shell restructuring) |
| F13.12 | F13.11, F13.2 | Center board viewport with mint stage, top pill HUD, and inline deed/buy card |
| F13.13 | F13.11, F13.1 | Players accordion panel with collapsed summary, expanded drawer, net worth, and mini color pips |
| F13.14 | F13.11, F13.4, F13.9 | Elastic scrollable action feed filling HUD sidebar with turn accents and monospace metadata |
| F13.15 | F13.11, F13.3 | Primary ergonomic action bar with 4-button responsive grid and warm-sage primary button |
| F13.16 | F13.2, F13.4, F13.11, F13.12 | Icon-only special tiles, right-column col 13 alignment, and retirement of `<app-toasts />` |
| F13.17 | F13.3, F13.11, F13.12, F13.15, F13.16 | Mobile modal viewport containment, legible button labels, and fixed 2-row non-jumping primary control slots |
| F14.1 | — | F0 ✅ and F13.1 ✅ set the :root token pattern |
| F14.2 | F14.1 | tokens/families must exist; all surfaces live since F13.4 ✅ |
| F14.3 | F14.1 | shadow tokens applied to existing surfaces |
| F15.1 | F2.1 | localized static-data shape for name selection |
| F15.2 | F15.1 | typed catalogs and bilingual static data infrastructure in place |

### Suggested implementation order (waves)

| Wave | Theme | Stories | Status |
|---|---|---|---|
| 0 | Done already | [[f00-app-init]] (all) · [[f13-game-screen]] US-F13.1–F13.4 | ✅ Done |
| 1 | Core loop + mesh backbone | [[f01-create-share-room]] F1.1, F1.2 · [[f02-setup-first-turn]] F2.1–F2.4 (done 2026-10-23) · [[f03-turn-movement]] F3.1 (done 2026-10-23), F3.2 (done 2026-10-23), F3.3 (done 2026-10-24), F3.4 (done 2026-10-24) · [[f12-connection-robustness]] F12.1 (done 2026-10-25), F12.2 (done 2026-10-25) | ✅ Done |
| 2 | Landing economy | [[f15-localization]] F15.1 (done 2026-10-25) · [[f04-buying-auctions]] F4.1 (done 2026-10-25), F4.2 (done 2026-10-26) · [[f05-rent]] F5.1 (done 2026-10-26), F5.2 (done 2026-10-26), F5.3 (done 2026-10-26) · [[f06-cards]] F6.1 (done 2026-10-26), F6.2 (done 2026-10-26), F6.4 (done 2026-10-27), F6.5 (done 2026-10-27) · [[f07-taxes-free-parking-jail]] F7.2 (done 2026-10-27), F7.3 (done 2026-10-27) · [[f08-building-selling]] F8.1 (done 2026-10-27), F8.2 (done 2026-10-27), F8.4 (done 2026-10-27), F8.6 (done 2026-10-27) · [[f03-turn-movement]] F3.5 (done 2026-10-27) · [[f01-create-share-room]] F1.3 (done 2026-10-27), F1.4 (done 2026-10-27) · [[f14-design-typography]] F14.1 (done 2026-10-27) | ✅ Done |
| 3 | Asset transactions | [[f10-mortgages]] F10.1 (done 2026-10-27), F10.2 (done 2026-10-27) · [[f09-trading]] F9.1 (done 2026-10-27) · [[f05-rent]] F5.4 (done 2026-10-27) · [[f11-debt-bankruptcy-win]] F11.1 (done 2026-10-27) · then [[f14-design-typography]] F14.2 (done 2026-10-28), F14.3 (done 2026-10-28) | ✅ Done |
| 4 | Completing dependent flows | [[f05-rent]] F5.5 (done 2026-10-28) · [[f06-cards]] F6.3 (done 2026-10-28) · [[f07-taxes-free-parking-jail]] F7.1 (done 2026-10-30), F7.4 (done 2026-10-30), F7.5 (done 2026-10-30) · [[f09-trading]] F9.2 (done 2026-11-01), F9.3 (done 2026-11-01) ⇄ [[f10-mortgages]] F10.3 (done 2026-11-01) pair · [[f08-building-selling]] F8.3 (done 2026-11-02) · [[f10-mortgages]] F10.4 (done 2026-11-03) · [[f11-debt-bankruptcy-win]] F11.2 (done 2026-11-03) · [[f13-game-screen]] F13.6–F13.10 (done 2026-11-03) | ✅ Done |
| 5 | Elimination & P2 | [[f08-building-selling]] F8.5 (P2 per D7; done 2026-11-03) · [[f11-debt-bankruptcy-win]] F11.3–F11.6 (done 2026-11-05) | ✅ Done |
| 6 | UI Ergonomics & Responsive Board Overhaul (v1.1) | [[f13-game-screen]] US-F13.11–F13.15 (done 2026-11-08) | ✅ Done |
| 7 | Board Tile Ergonomics, Snackbar Retirement & Mobile/Controls Polish (v1.2) | [[f13-game-screen]] US-F13.16 (done 2026-11-30), US-F13.17 (done 2026-11-30) | ✅ Done |

Note: F14.1 may also slot before Wave 1 (tokens first = less restyle churn);
its dependency block permits it at any point. F15.1 may likewise run late in
Wave 1 once US-F2.1 lands ([[f02-setup-first-turn]]), but must complete
before Wave 2's string-heavy flows harden English text — after F15.1, the
catalog-only standing rule applies to every later story
([[adr-0004-i18n-strategy]]).

## Open questions affecting stories

The register now lives in one place: [[business-requirements]] §10. Resolutions
are recorded in [[decisions]] (D8–D11 and D13–D14 for the OQs, D15 for A1 — all
2026-10-19). Current state:

- **F13.17 close-out (2026-11-30, reviewer APPROVE):** [[us-f13.17-mobile-modals-stable-controls|US-F13.17]] implemented, reopened for mobile polish, and re-reviewed (verdict APPROVE) → **Done (reviewed 2026-11-30)**; manual checks TC-F13.17.1–TC-F13.17.4 passed 2026-11-30 (`Manual check: passed 2026-11-30`). Delivers `box-sizing: border-box` and `min(26rem, calc(100vw - 2.5rem))` mobile modal containment across `OverlayHost` children and standalone dialogs (`DeedCard`, `BuildSellPanel`, `MortgageLiftPanel`, `WinnerModal`) with `Auction` bid-input `min-width: 0`, nested-padding cleanup, single-row `Build / Sell` 2-column button grid on `≤959px` (`build-sell-panel.css`), `MortgageLiftPanel` mobile wrap guards, and `:focus`/`:focus-visible` outline suppression across all 7 modal close-button selectors; fixed 2-row `<app-controls-bar>` backed by pure `deriveControlsLayout` alongside untouched `deriveControls` (Slot 1 `Roll` / `Roll again` / `Buy` / muted off-turn waiting state + Slot 2 paired decision + 3-column `Build / Sell` · `Trade` · `Mortgage / Lift` + Band 3B contextual/status/reason readout incl. non-jailed `awaiting-roll` `roll.reason`) with `0.78rem / 1.12` mobile button typography (`≤959px`) preserving desktop `0.95rem / 1.25`; and single-line `.hud-pill` (`flex-wrap: nowrap`) atop an enlarged `.centre-well` (`grid-area: 3 / 3 / span 9 / span 9; inset: 4%;`, expanding from `47.9%` to `63.7%` of `.board` clear of all `2×2` corners and perimeter tiles). Wave 7 is now **✅ Done**.

- **F13.16 close-out (2026-11-30, reviewer APPROVE):** [[us-f13.16-board-ergonomics-toast-retirement|US-F13.16]] implemented and reviewed (verdict APPROVE with `npm run test:unit` 68 files / 756 tests, `npm run test:once` 100 files / 1,044 tests, `npm run lint`, and `npm run build` green) → **Done (reviewed 2026-11-30)**; manual checks TC-F13.16.1–TC-F13.16.3 passed 2026-11-30 (`Manual check: passed 2026-11-30`). Delivers full retirement of `<app-toasts />`, `GameEventsService` toast queue/timers, and unused `toast.*` catalog keys (preserving overlay auto-open, persistent feed, center stage, and controls bar; jail dialog close `aria-label` updated from `toast.dismiss` to `overlay.close`), enlarged icon-only special tiles without `.space__name` or `.space__band` for Chance, Community Chest, Income Tax (`£200`, `data-icon="income-tax"`), Luxury Tax (`£100`, `data-icon="luxury-tax"` diamond/gem), Electric Company (`data-icon="electric"` lightning), and Waterworks (`data-icon="water"` droplet) with localized `aria-label` and hover `title` tooltips while preserving Stations/Corners, and right-column (`31–39`) `col: 13` outer-edge alignment on the 13×13 grid. Wave 7 is now **✅ Done**.

- **F13.11–F13.15 close-out (2026-11-08, reviewer APPROVE):** US-F13.11, US-F13.12, US-F13.13, US-F13.14, and US-F13.15 implemented and reviewed (verdict APPROVE with unit vitest 756 tests, Angular karma shell 1,051 tests, lint, and build checks green) → **Done (reviewed 2026-11-08)**; manual checks TC-F13.11.1–TC-F13.11.4, TC-F13.12.1–TC-F13.12.8, TC-F13.13.1–TC-F13.13.4, TC-F13.14.1–TC-F13.14.3, and TC-F13.15.1–TC-F13.15.4 passed 2026-11-30 (`Manual check: passed 2026-11-30`). Delivers macro layout restructuring into `.app-shell` with desktop 2-column grid and mobile 1-column flex layout scaling board to `min(98vw, 50vh)` (US-F13.11), center board viewport with enlarged mint stage (`#CBE0D3`, expanded `div.centre-well` to ~82.3% of board with `inset: calc(115% / 13)` and layer priority), top pill turn/dice HUD, idle watermark, in-place unowned property purchase flow without modal popups and with expanded deed card (`max-width: min(340px, 96%)`, `max-height: 96%`) and responsive rent schedule font clamp (`clamp(0.6rem, 1.6cqi, 0.72rem)`) fitting all 8 rows without mobile truncation (US-F13.12, D43), players accordion bar with net worth derivation, mini color pips with Station (`#3D4A41`) and Utility (`#B45309`) tokens, active turn indicator dot, and direct GOOJF redemption (US-F13.13), gap-free elastic action feed with prominent turn banners, monospace metadata, and automatic scroll (US-F13.14), and docked ergonomic controls bar with 4-button responsive grid, warm-sage primary turn action button, mobile controls visibility fix (TC-F13.15.4), and preserved disabled-with-reason feedback (US-F13.15). Wave 6 is now **✅ Done**.

- **F11.3–F11.6 close-out (2026-11-05, reviewer APPROVE):** US-F11.3, US-F11.4, US-F11.5, and US-F11.6 implemented and reviewed (verdict APPROVE with unit, Angular karma, lint, and build checks green) → **Done (reviewed 2026-11-05)**; manual checks TC-F11.3.1, TC-F11.4.1, TC-F11.5.1, and TC-F11.6.1 passed 2026-11-07 (`Manual check: passed 2026-11-07`).
  - US-F11.3 delivers transfer of bankrupt debtor's cash and deeds to the Bank, sequential auctioning of Bank-held deeds to surviving players at the cleared moment (UI-1), GOOJF cards returned to originating decks (FR-M2), and seat participation termination.
  - US-F11.4 delivers surrender of buildings to the Bank at half printed cost with stock counter return, transfer of debtor's cash, deeds, and GOOJF cards to the creditor player, immediate 10% interest charged per mortgaged deed received (to Bank, D38), per-deed lift or keep-mortgaged prompt (FR-L2/FR-L4(b)/D37), and atomic reproducible event set logging.
  - US-F11.5 delivers automatic game conclusion upon exactly one un-bankrupt player remaining (FR-M4, FR-A1), winner announcement on all peers, rejection of subsequent gameplay commands, and winner close-room action disconnecting the mesh session (NFR-4).
  - US-F11.6 delivers clean mesh exit for eliminated players with token removal (not greyed, D18) across all peers without state disruption (FR-M5), and seamless sequencer failover rotation to the next active player without stall (US-F12.2).
  All stories of Feature F11 are now Done → **Feature F11 is Done**. Wave 5 is now **✅ Done**.
- **F8.5 close-out (2026-11-03, reviewer APPROVE):** US-F8.5 implemented and reviewed (verdict APPROVE) → **Done (reviewed 2026-11-03)**; manual check TC-F8.5.1 passed 2026-11-05 (`Manual check: passed 2026-11-05`). Delivers building-shortage auction triggered on demand when a player's build attempt fails due to exhausted Bank stock (FR-J6, D10), bid floor derived from the lowest house/hotel price across Title Deeds (D7), shared auction overlay reuse (UI-1), immediate payment to the Bank and stock unit award to the winning bidder, and deterministic peer replay. All stories of Feature F8 are now Done → **Feature F8 is Done**.
- **F10.4 close-out (2026-11-03, reviewer APPROVE):** US-F10.4 implemented and reviewed (verdict APPROVE with zero findings) → **Done (reviewed 2026-11-03)**; manual check TC-F10.4.1 passed 2026-11-03 (`Manual check: passed 2026-11-03`). Delivers unmortgaging the last Site of a colour group immediately re-enabling building at full printed deed prices with stock and evenness invariants, and restoring doubled unimproved rent across the group (FR-L5, FR-J1, FR-F2). All stories of Feature F10 are now Done → **Feature F10 is Done**.
- **F8.3 close-out (2026-11-02, reviewer APPROVE):** US-F8.3 implemented and reviewed (verdict APPROVE; gates all exit 0: vitest unit 60 files/721 tests, Angular shell 90 files/982 tests, lint, build) → **Done (reviewed 2026-11-02)**; manual check TC-F8.3.1 passed 2026-11-03 (`Manual check: passed 2026-11-03`). Delivers hotel conversion from 4 houses at deed's printed hotel price, returning 4 houses to Bank stock (FR-J4), even-build invariant and stock availability enforcement (FR-J5, D11), and round-trip consistency with hotel breakdown (US-F8.6).
- **OQ1 ✅ resolved 2026-10-19** (last-moving-roll; D8) → cleared F5 US-F5.3.
- **OQ2 ✅ resolved 2026-10-19** (auto-collect non-blocking; D9) → cleared F5
  US-F5.5; FR-F6/FR-D5 wording amended. Spawned the follow-up **OQ6** below.
- **OQ3 ✅ resolved 2026-10-19** (auction on demand on a failed build; D10) →
  cleared F8 US-F8.5.
- **OQ4 ✅ resolved 2026-10-19** (evenness is an invariant; D11) → cleared the
  evenness criterion of F11 US-F11.2.
- **OQ5 ✅ resolved 2026-10-19** ("ownership still counts"; D14) → a mortgaged
  Station still counts toward the FR-F4 rent scale; the mortgage only zeroes
  that Station's own rent (FR-F5). Cleared F5 US-F5.2.
- **OQ6 ✅ resolved 2026-10-19** ("yes — block", confirming the ba proposal;
  D13) → escalated debt settlement/bankruptcy blocks the next roll until
  resolved; routine collection stays non-blocking (D9). Cleared F5 US-F5.5
  and [[us-f11.1-structured-debt-settlement]]; FR-D5/FR-F6/UI-5/UI-6/UI-8
  amended.
- **Assumption A1 ✅ confirmed 2026-10-19** (valuation rule confirmed as
  proposed; D15) → forced-sale value = cash + mortgage values after buildings
  are sold to the Bank at half price. Cleared F11 US-F11.2; F11 is now
  `Ready`.
- With OQ5/OQ6 resolved and A1 confirmed, **no open question or unconfirmed
  assumption remains** that blocks any v1 story.
- Also flagged: decisions D6 framing ("ba proposal — confirm with user" per
  [[decisions]]) — treated as decided for story purposes per orchestrator
  instruction; F2 US-F2.4 notes this. Assumptions A2 (auction timing) and A3
  (seat order) are carried as rules-in-force in F4 US-F4.2 and F1 US-F1.2.
- **F13 session (2026-10-19):** no new open questions — all nine ba
  proposals confirmed by the user (layout, board style, feed, disabled-with-
  reason, auto turn-end, mortgage timing, animation, deeds, mobile) and
  recorded as [[decisions]] D16 and D17; F13 authored `Ready` directly.
- **F0 session (2026-10-20):** no *user* open questions — the scaffold has no
  FR traces and the framework choice is already fixed in
  [[adr-0001-network-architecture]]. One **decision request forwarded to the
  architect**, not to the user: the concrete Clean Architecture slice layout
  (layer directory names/paths) is not codified by adr-0001 or D1–D17 and
  should be recorded as `adr-0002-project-structure` once chosen
  ([[us-f00.2-clean-architecture-scaffold]]). F0 `Ready`; F0 → Done is the gate for starting
  any F1–F13 implementation.
- **F14 session (2026-10-21):** no new open questions — the design session
  confirmed via user Q&A: visual direction "Paper / Warm Editorial" (from 4
  candidates; existing palette already matches), IBM Plex Mono 500 chosen
  over JetBrains Mono for numeric figures, and self-hosted delivery via npm
  `@fontsource` (no Google-Fonts/CDN dependency). All recorded in
  [[adr-0003-visual-design-typography]]; F14 authored `Ready` directly
  ([[f14-design-typography]] — restyling only, no behaviour change, owns no
  new requirement, so it is excluded from the coverage table like F0).
  F0 → Done remains the gate for starting any F1–F14 implementation.
- **Naming & i18n session (2026-10-21):** two user decisions resolved via
  Q&A — (1) the board naming set ([[decisions]] D19: FR-B1/UI-10 amended;
  names are static data + presentation only, engine terms unchanged);
  (2) localization scope ([[decisions]] D20 → NFR-9: en-only v1 with i18n
  prep, ru UI in v2, bilingual static data). The architect then resolved the
  technical i18n approach — runtime typed catalogs + structured engine
  output, recorded as [[adr-0004-i18n-strategy]]; feature F15 authored from
  it as `Ready` (US-F15.1 in v1 waves; F15.2 = v2 deferred bullet,
  [[f15-localization]]). Two further user answers recorded the same day:
  D21 (v2 locale selection = auto-detect + persistent manual override) and
  D22 (ru prose in v1 static data is user-authored, en as first-pass
  fallback). No open questions remain.
- **F2 start-gate session (2026-10-21):** the architect raised four
  requirement questions for US-F2.2 via the ba; all answered through user Q&A
  and recorded as [[decisions]] **D23–D25** — auto seat placeholders
  "Player 1…6" in F2.2 with real names arriving at F12.1 (D23); **any seated
  player** may press Start (D24); start is a **local derivation** from the
  peer's own seat ledger with no pre-message-surface start protocol —
  handshake/roster broadcast is F12.1 work (D24); start requires **≥2 seated
  players**, disabled-with-reason "Waiting for at least 2 players" at 1 seat
  (D25). US-F2.2 stays `Ready`, nothing blocks design. No open questions
  remain.
- **F2.4 seed-provenance session (2026-10-22):** during US-F2.4 design the
  architect picked seed provenance — splitmix64 expansion of the room topic
  into two 64-bit seeds, recorded as [[adr-0005-deck-seed-provenance]] — and
  raised two requirement questions via the ba; both answered by user Q&A and
  recorded as [[decisions]] **D27** — raw hex seed values stay **player
  visible** in the plain-text `setup` log line (structured ids at F15/
  US-F15.1), and the **same-room restart** deck-identity consequence is
  accepted for the record with no v1 action (no restart flow exists in v1;
  NFR-4/M4). TC-F2.4.1's full journey is deferred until US-F6.1 is Done
  (draw flow) and the F1.3/F12 resume path exist; AC-1/2/4 stay covered by
  automated tests per the story's coverage note. US-F2.4 stays `Ready`, no
  other story status changed. No open questions remain.
- **F2.2 manual-check session (2026-10-23, ba classification):** the first
  manual two-tab check failed TC-F2.2.1 step 1 — tab B's roster listed both
  members as "Player 1" (D23 placeholders / AC-3). Verdict: cross-peer
  seat-number agreement is **not derivable locally** — join events are
  per-device connection-establishment events and the transport exposes no
  self peer id (`room-session.ts` "REPLACED-BY F12.1") — so cross-tab seat
  numbering is **re-scoped to [[us-f12.1-state-hash-self-heal]]** (its
  message surface, alongside D23's name carriage); US-F2.2 stays `Done`
  with `Manual check: failed`, no reopen. The "Start in tab A doesn't open
  tab B's board" observation is the documented D24 interim, not a defect.
  US-F2.4's then-pending TC-F2.4.1 step 1 was unaffected by this: it compares
  deck-seed hex values, which derive from the room topic and are independent
  of seat labels (step 1 passed later the same day — see the story's
  close-out). No open questions added.
- **F3.1 manual-check close-out (2026-10-23, ba classification):** the user
  ran TC-F3.1.1 and reported the turn-roll flow working ("works fine", no
  defect) → US-F3.1 `Manual check: passed`. The D24 limitation stands on
  the record: until [[us-f12.1-state-hash-self-heal]] transports roll
  commands the full cross-tab live half of the scenario is formally
  unrunnable, so the verdict covers the flow as shipped (the engine/UI
  suites were reviewer-verified green the same day). No open questions
  added.
- **F3.2 manual-check close-out (2026-10-23, ba classification):** the user
  ran the runnable single-tab halves of TC-F3.2.1 (doubles → token moves +
  "Roll again" label + no doubles log line; Roll again → same player rolls
  again, no rotation) and reported no defect → US-F3.2 `Manual check:
  passed`. The D24/deferred-coverage note stands on the record: steps 2–3/5
  and the two-tab live halves formally await F4.1/F5/F12.1; those halves
  were covered by reviewer-verified automated tests (green 2026-10-23).
  No open questions added.
- **F3.3 manual-check close-out (2026-10-24, ba classification):** the user
  ran TC-F3.3.1 (third consecutive doubles → no movement, straight to Jail,
  turn over, no salary, counter reset) and reported no defect → US-F3.3
  `Manual check: passed`. The standing limitations remain on the record:
  step 6's live half formally awaits [[us-f07.4-jail-exit-options]] (a
  jailed player has no next turn until F7.4) and the two-tab live halves
  carry the D24 limitation ([[us-f12.1-state-hash-self-heal]]); those halves
  were covered by reviewer-verified automated tests (green 2026-10-24). No
  open questions added.
- **F12.1 design session (2026-10-25, architect questions via ba):** during
  US-F12.1 design the architect raised seven requirement questions; all
  answered by user Q&A and recorded as [[decisions]] **D29–D33** —
  (1) FR-C4/assumption A3 amended: seat order is the deterministic
  **lexicographic peer-id ordering**; temporal join order is not
  transport-derivable and no longer promised (D29). (2) D23 name carriage in
  F12.1 is **enabling-only** — no name-entry UI in v1, placeholders persist
  until a future story (D30). (3) A join into a started room gets a new
  admission outcome **`refused-started`** with its own extracted English
  banner (D31). (4) Over-capacity admission: the **newcomer is always the
  refused party** (not the highest-sorted id), excluded from seat ordering —
  the admission protocol itself is the architect's design decision (D32).
  (5) Feedback posture: v1 stays **silent** for rejected intents and for the
  repairing state; unrepairable divergence shows the F1 failure state with
  no auto-leave; minimal cues are a **v2 feature**
  ([[f12-connection-robustness]]); the interim **sequencer-stall
  limitation** ("sequencer tab closed mid-game blocks further rolls until
  US-F12.2") is recorded D26-style (D33). US-F12.1 stays `Ready`; the
  story's context/ACs/TCs were amended to match (deterministic-order
  phrasing, enabling-only parenthetical, new admission ACs, sequencer-stall
  note). No open questions remain.
- **F12.1 close-out (2026-10-25, reviewer APPROVE):** US-F12.1 implemented and reviewed (verdict APPROVE with 378 unit tests passing) → **Done (reviewed 2026-10-25)**; manual checks TC-F12.1.1, TC-F12.1.2, TC-F12.1.3 pending user verification. Delivers pure-TS FNV-1a 64-bit state hashing, symmetric admission protocol with D29 lexicographic peer-id ordering, D31 refused-started banner, D32 newcomer over-capacity refusal, and D33 silent consistency posture with log segment replay.
- **F12.2 close-out (2026-10-25, reviewer APPROVE):** US-F12.2 implemented and reviewed (verdict APPROVE) → **Done (reviewed 2026-10-25)**; manual check TC-F12.2.1 passed 2026-10-25. Delivers sequencer failover rotation to next player in turn order claiming seq N+1, tie-breaking by highest state hash then lowest player id, presentation-invisible role handover, and command log replica continuity.
- **F15.1 close-out (2026-10-25, reviewer APPROVE):** US-F15.1 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-25)**; manual checks TC-F15.1.1, TC-F15.1.2 passed 2026-10-25. Delivers typed `messages.en.ts` catalog + signal-based `TranslateService` (`DEFAULT_LOCALE = 'en'`), zero hardcoded user strings in presentation, domain read models emitting structured payloads (`LogKind`, `ReasonCode`), locale-aware static data selection with en fallback, unified `formatGBP`, and standing catalog-only rule for subsequent stories.
- **F4.1 close-out (2026-10-25, reviewer APPROVE):** US-F4.1 implemented and reviewed (verdict APPROVE with unit and Angular tests green) → **Done (reviewed 2026-10-25)**; manual checks TC-F4.1.1 and TC-F4.1.2 passed 2026-10-25. Delivers buy offer at printed price for landing player, atomic debit to Bank, deed ownership transfer, and decline transition triggering mandatory auction (with `AuctionStub` placeholder prior to US-F4.2).
- **F4.2 close-out (2026-10-26, reviewer APPROVE):** US-F4.2 implemented and reviewed (verdict APPROVE with unit, component, lint, and build checks green) → **Done (reviewed 2026-10-26)**; manual checks TC-F4.2.1, TC-F4.2.2, TC-F4.2.3 passed 2026-10-26. Delivers shared auction UI (`AuctionComponent`) replacing interim `AuctionStub`, strict turn order with £1 minimum quantum and no price ceiling, fast-play default (`max(1, currentBid + 10)` clamped to cash) with +£10/+£50 shortcuts and free numeric input, decliner bidding eligibility (D2), automatic Bank debit and deed transfer upon one standing bidder, zero-bid Bank retention on universal pass with standard `concludeLanding` progression, "any time" action suspension during open auction, and deterministic replay of logged `bid` and `pass` commands. Feature F4 is now **Done**.
- **F5.1 close-out (2026-10-26, reviewer APPROVE):** US-F5.1 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-26)**; manual check TC-F5.1.1 passed 2026-10-26. Delivers pure Site rent calculation (`calculateSiteRent`) from Title Deed schedules, unimproved doubling for complete colour groups, suppression of doubling if any site in the colour group is mortgaged, invariant preservation on constructed partial-build states, pure landing rent reducer `applySiteRentLanding` transferring cash and logging structured `rent` event, and catalog translation.
- **F5.2 close-out (2026-10-26, reviewer APPROVE):** US-F5.2 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-26)**; manual check TC-F5.2.1 passed 2026-10-26. Delivers pure Station rent calculation (`calculateStationRent`) scaling with landlord's total station count (1→£25, 2→£50, 3→£100, 4→£200), D14 inclusion of mortgaged stations in landlord scale count while mortgaged station earns £0, pure landing rent reducer `applyStationRentLanding` transferring cash, appending structured `rent` log event, and preserving doubles extra roll, and dispatcher wiring in `turn-roll.ts`.
- **F5.3 close-out (2026-10-26, reviewer APPROVE):** US-F5.3 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-26)**; manual check TC-F5.3.1 pending user verification (TC-F5.3.2 manual verification deferred until F6 Cards lands). Delivers pure Utility rent calculation (`calculateUtilityRent`) applying 4× (single utility) or 10× (both utilities owned by landlord) to the last dice roll that moved the payer (`getLastMovingDiceTotal`), pure landing rent reducer `applyUtilityRentLanding` transferring cash, appending structured `rent` log event, preserving doubles extra roll, and state determinism across replays.
- **F6.1 close-out (2026-10-26, reviewer APPROVE):** US-F6.1 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-26)**; manual check TC-F6.1.1 passed 2026-10-26. Delivers deterministic card drawing from the top of the seeded deck, execution of card resolution, and returning the drawn card to the bottom of the same deck (FR-G1/FR-C3/D6), immediate auto-resolve for routine baseline cards with turn-end barrier preservation (FR-D5/D16(5)), message log publication on all peers and informational toast to the active player without modal dialogs (UI-9/UI-13), and state determinism across reconnect/resume (FR-G6/NFR-3).
- **F6.2 close-out (2026-10-26, reviewer APPROVE):** US-F6.2 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-26)**; manual checks TC-F6.2.1 and TC-F6.2.2 passed 2026-10-26. Delivers advance-to-named-space and advance-to-nearest card movements with D18 step-by-step path animation, £200 GO salary evaluation on forward crossing or landing on GO (FR-G2/D4), zero salary on backwards movement (FR-D4) and direct jailing moves (FR-G4/FR-I2), unified landing resolution across dice rolls and cards (`resolveSpaceLanding`), and seamless trigger of buy-offer/auction or rent collection on the destination space.
- **F6.4 close-out (2026-10-27, reviewer APPROVE):** US-F6.4 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-27)**; manual check TC-F6.4.1 passed 2026-10-27. Delivers direct slide to Jail corner with no GO salary (FR-G4, FR-I2, D18), immediate turn termination and doubles state clearing, uniform jail log entry `"{name} is sent to Jail."` (D28), and standard release options enablement on subsequent turn ([[us-f07.4-jail-exit-options]]).
- **F6.5 close-out (2026-10-27, reviewer APPROVE):** US-F6.5 implemented and reviewed (verdict APPROVE with unit and engine tests green) → **Done (reviewed 2026-10-27)**; manual checks TC-F6.5.1 and TC-F6.5.3 passed 2026-10-27 (TC-F6.5.2 deferred to [[us-f09.2-goojf-trade-transfer]]). Delivers GOOJF card retention in owner holdings (`player.goojfHeld`, `player.goojfCards`) instead of returning to deck bottom (FR-G5), originating deck provenance tracking (`chance` vs `chest`), FIFO consumption on controls bar activation, and recirculation to bottom of originating deck upon redemption. *Update 2026-11-01: TC-F6.5.2's deferred engine half CLOSED by US-F9.2's reviewer-verified `use-goojf.spec.ts` chain; the live-composer manual half is now owned by US-F9.2's TC-F9.2.1 manual run.*
- **F7.2 close-out (2026-10-27, reviewer APPROVE):** US-F7.2 implemented and reviewed (verdict APPROVE with unit and component tests green) → **Done (reviewed 2026-10-27)**; manual check TC-F7.2.1 pending user verification. Delivers pure no-effect Free Parking landing with zero cash movement, preservation of full any-time economy access (buying, selling, building, rent collection, trading), and strict classic rules posture with no jackpot pool or house-rule toggles (FR-I1, D3).
- **F7.3 close-out (2026-10-27, reviewer APPROVE):** US-F7.3 implemented and reviewed (verdict APPROVE with unit and component tests green) → **Done (reviewed 2026-10-27)**; manual check TC-F7.3.1 pending user verification. Delivers closure of jailing causes to exactly three (Go To Jail space landing, Go To Jail card draw, 3rd consecutive doubles roll), immediate turn termination, £0 GO salary bypass on direct slide to Jail, and Just Visiting immunity on standard space 10 landing (FR-I2, FR-D3, FR-G4, D18).
- **F8.1, F8.2, F8.4, F8.6 close-out (2026-10-27, reviewer APPROVE):** US-F8.1, US-F8.2, US-F8.4, and US-F8.6 implemented and reviewed (verdict APPROVE with unit and component tests green) → **Done (reviewed 2026-10-27)**; manual checks TC-F8.1.1, TC-F8.2.1, TC-F8.2.2, TC-F8.4.1, TC-F8.6.1, TC-F8.6.2 passed 2026-10-27. Delivers even building on complete unmortgaged colour groups, 5th house refusal and hotel redirect (FR-J1, FR-J2, FR-J4, D3), "any time" build/sell panel with owner command whitelisting outside turn and from Jail (FR-J3, FR-I5, UI-2, NFR-5), Bank finite stock enforcement (32 houses / 12 hotels) with immediate return availability (FR-B3, FR-J5, D7), and even selling to the Bank at half printed price with hotel breakdown and mortgage interlocks (FR-K1, FR-K2, FR-L1).
- **F3.5 close-out (2026-10-27, reviewer APPROVE):** US-F3.5 implemented and reviewed (verdict APPROVE with unit, engine, and component tests green) → **Done (reviewed 2026-10-27)**; manual checks TC-F3.5.1 and TC-F3.5.2 passed 2026-10-27. Delivers turn-end barrier enforcement where the active player's turn concludes only after blocking landing resolutions (auctions, escalated debt settlement, pending card choices) complete (FR-D5, D9), routine automatic rent collection remains non-blocking (D9, FR-F6), roll commands from next player while landing is unresolved are rejected by the turn lock (`command.playerId == currentPlayer`, NFR-5), presentation reflects waiting state with disabled-with-reason button without error storm (UI-14), and turn-blocker state is deterministically derived on all peers. All stories of Feature F3 are now Done → **Feature F3 is Done**.
- **F1.3 & F1.4 close-out (2026-10-27, reviewer APPROVE):** US-F1.3 and US-F1.4 implemented and reviewed (verdict APPROVE with unit and component tests green) → **Done (reviewed 2026-10-27)**; manual checks TC-F1.3.1, TC-F1.3.2, TC-F1.4.1, TC-F1.4.2 passed 2026-10-27. Delivers snapshot + log tail recovery mid-game, state-hash consistency validation, game-ended limitation screen on zero peers with informational lobby banner for clean sessions, and connection failure retry preserving room topic on join and mid-game. All stories of Feature F1 are now Done → **Feature F1 is Done**.
- **F14.1 close-out (2026-10-27, reviewer APPROVE):** US-F14.1 implemented and reviewed (verdict APPROVE with unit, lint, and build checks green) → **Done (reviewed 2026-10-27)**; manual checks TC-F14.1.1 and TC-F14.1.2 passed 2026-10-27. Delivers "Paper / Warm Editorial" visual design token foundation with self-hosted Fraunces 600/700, Inter 400/500/600, and IBM Plex Mono 500 served via build-time `@fontsource` imports, zero external runtime font requests, `--font-*` and `--shadow-*` tokens defined once in `src/styles.css` `:root`, and complete preservation of engine, command log, and read models with no behaviour change.
- **F10.1 & F10.2 close-out (2026-10-27, reviewer APPROVE):** US-F10.1 and US-F10.2 implemented and reviewed (verdict APPROVE with unit, component, lint, and build checks green) → **Done (reviewed 2026-10-27)**; manual checks TC-F10.1.1 and TC-F10.2.1 passed 2026-10-27. Delivers "any time" mortgaging at printed deed value requiring all colour-group buildings to be sold first, face-down deed rendering on all peers with preserved ownership, owner-only mortgage lifting charging printed value + 10% interest without silent rounding loss, restoration of face-up deed and normal rent/building rules upon redemption, and catalog translation.
- **F9.1 close-out (2026-10-27, reviewer APPROVE):** US-F9.1 implemented and reviewed (verdict APPROVE with unit and component tests green) → **Done (reviewed 2026-10-27)**; manual checks TC-F9.1.1 and TC-F9.1.2 passed 2026-10-27. Delivers trade offer composer with cash, transferable property, and GOOJF card selection, built-up-group transfer guard refusing sites with standing buildings, FR-L4 mortgage choice prompt for mortgaged deeds, double-confirmed atomic execution with composite command logging, and any-time turn-lock whitelist validation.
- **F5.4 close-out (2026-10-27, reviewer APPROVE):** US-F5.4 implemented and reviewed (verdict APPROVE with unit, karma, lint, and build checks green) → **Done (reviewed 2026-10-27)**; manual check TC-F5.4.1 passed 2026-10-27. Delivers zero rent on mortgaged properties across Sites, Stations, and Utilities (FR-F5, FR-L3), preserves plain deed-schedule rent on unmortgaged neighbours while suppressing group doubling (US-F5.1), renders clear "mortgaged — no rent due" presentation toast and log entry on landing without cash transfer or turn blocking, and retains full peer determinism.
- **F11.1 close-out (2026-10-27, reviewer APPROVE):** US-F11.1 implemented and reviewed (verdict APPROVE with unit, karma, lint, and build checks green) → **Done (reviewed 2026-10-27)**; manual checks TC-F11.1.1 and TC-F11.1.2 passed 2026-10-28. Delivers structured settlement dialog when cash is insufficient (FR-N1, UI-5), building-free property and cash combination offers with agreed valuations (FR-N2), direct pay-debt cash settlement when cash is raised through mortgages or building sales (TC-F11.1.2), atomic accept/reject/counter creditor negotiation flows, prohibition of private loans/IOUs (FR-N3, D3), and escalated debt turn-barrier blocking preventing next player rolls until resolution (FR-D5, D9, D13).
- **F14.2 close-out (2026-10-28, reviewer APPROVE):** US-F14.2 implemented and reviewed (verdict APPROVE with unit, karma, lint, and build checks green) → **Done (reviewed 2026-10-28)**; manual checks TC-F14.2.1 and TC-F14.2.2 pending user verification. Delivers IBM Plex Mono 500 tabular figures across all monetary and numerical surfaces (roster cash balances, Title Deed print prices/rents/house costs/mortgage values, auction bids and buy offers, dice results read-out, message log and toast amounts), strict three-family font system (Fraunces display, Inter body, IBM Plex Mono numeric), and complete preservation of engine state derivation (NFR-2) and F1–F13 acceptance criteria.
- **F14.3 close-out (2026-10-28, reviewer APPROVE):** US-F14.3 implemented and reviewed (verdict APPROVE with unit, karma, lint, and build checks green) → **Done (reviewed 2026-10-28)**; manual checks TC-F14.3.1 and TC-F14.3.2 pending user verification. Delivers unified depth language across component stylesheets using three shadow tokens exclusively (`--shadow-raised` with borders on side-panel cards, deeds, dice, and controls bar; `--shadow-overlay` on modal dialogs and toasts; flat `--shadow-flat` with hairline borders on board spaces and centre well), with zero layout, routing, or mobile collapse changes. All stories of Feature F14 are now Done → **Feature F14 is Done**.
- **F5.5 close-out (2026-10-28, reviewer APPROVE):** US-F5.5 implemented and reviewed (verdict APPROVE with unit, karma, lint, and build checks green) → **Done (reviewed 2026-10-28)**; manual checks TC-F5.5.1 and TC-F5.5.2 passed 2026-10-28. Delivers automatic exact rent computation and charging on landing on owned unmortgaged property, unified notification to owner and payer without manual claim/waive gates, non-blocking routine rent collection preserving turn flow, and seamless handover to structured settlement dialog ([[us-f11.1-structured-debt-settlement]]) with escalated-debt turn-barrier blocking when cash is insufficient. All stories of Feature F5 are now Done → **Feature F5 is Done**.
- **F6.3 close-out (2026-10-28, reviewer APPROVE):** US-F6.3 implemented and reviewed (verdict APPROVE with unit, karma, lint, and build checks green) → **Done (reviewed 2026-10-28)**; manual checks TC-F6.3.1, TC-F6.3.2, TC-F6.3.3, TC-F6.3.4, and TC-F6.3.5 passed 2026-10-28. Delivers Bank cash credits/debits, per-building street-repair debit calculation from drawer holdings, sequential mini-settlement resolution for multi-debtor (Community Chest 9) and multi-creditor (Chance 14) cards with automatic debit or seamless escalation to structured settlement ([[us-f11.1-structured-debt-settlement]]), turn-end barrier locking until all mini-settlements resolve, and pre-F11.2 hard error on unpayable Bank card debts. All stories of Feature F6 are now Done → **Feature F6 is Done**.
- **F7.1/F7.4/F7.5 close-out (2026-10-30, reviewer APPROVE):** US-F7.1, US-F7.4 and US-F7.5 implemented and reviewed (verdict APPROVE with engine 676 tests / 60 files, Angular shell 926 tests / 90 files, lint incl. Clean-Architecture boundary, and build green) → **Done (reviewed 2026-10-30)**; manual checks TC-F7.1.1, TC-F7.1.2, TC-F7.4.1, TC-F7.4.2, TC-F7.4.3, TC-F7.4.4, TC-F7.5.1 and TC-F7.5.2 passed 2026-10-30 (user verification; deferred-coverage annotations stand — TC-F7.4.2 step 3's live trade-composer half to [[us-f09.2-goojf-trade-transfer]], TC-F7.1.2 step 4 / TC-F7.5.2 step 4 bankruptcy alternatives to [[us-f11.3-bankruptcy-to-bank]]). Delivers flat automatic tax transfers to the Bank with the "{name} paid {amount} tax to the Bank." log wording, the three jail exits with the D35 disabled-with-reason Pay-£50 control ("Not enough cash for £50") and a fully catalog-only jail dialog (`jail.*` keys), a trade-acquired-GOOJF engine regression (FIFO surrender + return-to-originating-deck), and the D36 unpayable auto-fine behaviour — released from Jail anyway, token moved by the third roll immediately, fine withheld in full, GO salary retained even when insolvent, and the destination landing resolved via `resumeLanding` only after the fine settles. US-F7.6 remains Ready → **Feature F7 is In progress**. *Update 2026-11-01: TC-F7.4.2 step 3's deferred engine half CLOSED by US-F9.2's extended `use-goojf.spec.ts` chain; its live-composer manual half is now owned by US-F9.2's TC-F9.2.1 manual run.*
- **F9.2 / F9.3 / F10.3 close-out (2026-11-01, reviewer APPROVE):** US-F9.2, US-F9.3 and US-F10.3 implemented and reviewed (verdict APPROVE; gates all exit 0: engine vitest 60 files/719 tests, Angular shell 90 files/977 tests, lint incl. Clean-Architecture boundary, build) → **Done (reviewed 2026-11-01)**; manual checks TC-F9.2.1, TC-F9.3.1, TC-F9.3.2, TC-F10.3.1, TC-F10.3.2, TC-F10.3.3 pending user verification (deadline-free; see the story files). Delivers: GOOJF deck ids validated as actually held at propose/accept/confirm (`goojf-not-held-offered`/`-requested`, duplicates refused; free-priced item, no engine-suggested price — pinned at £1/£1499; cataloged deck labels in the composer) with the trade-acquired-GOOJF engine chain (FIFO across drawn+bought, return to ORIGINATING deck) closing the engine halves deferred from TC-F6.5.2 and TC-F7.4.2; mortgaged-transfer L4 as a co-delivered pair — recipient choice at accept, initiator's at confirm (one batch radio per buyer, D39/D40), (a) lift-now Σ `round(m×1.1)` (or `round(m×1.2)` on a re-traded deed already carrying the (b) marker — canonical D37 cost from marker state), (b) keep-mortgaged Σ `round(m×0.1)` now with per-deed `doubleInterestPending` markers and a later ONE-charge `round(m×1.2)` lift logging `l4-double`, D41 race guard `mortgage-state-changed` plus the restored building-race refusal `offered/requested-property-no-longer-transferable` (failing-first race regression tests), execution-mirroring L4 budget checks (`cash + in − out ≥ Σ charges` at both stages, `insufficient-cash-l4`), FR-K4/FR-L2 pinned by tests, "Double interest pending" badge with state-aware lift price, and same-turn lift after transfer allowed (D17). **Feature F9 is now Done** (all F9 stories complete); F10 has one story remaining (US-F10.4 Ready) → F10 stays In progress. *Addendum 2026-11-02: the user ran the manual verification (2 tabs) and reported a pass — `Manual check: passed 2026-11-02` on all three stories; TCs passed: TC-F9.2.1, TC-F9.3.1, TC-F9.3.2, TC-F10.3.1, TC-F10.3.2, TC-F10.3.3. The deferred-coverage annotations on TC-F6.5.2 and TC-F7.4.2 step 3 are marked resolved by this pass.*
- Note for the backlog: the build emits the pre-existing 500 kB initial-budget warning — HEAD alone is already ~24.7 kB over, and this feature adds ~8.1 kB. Not a defect of these stories; recorded as a separate engineering concern in [[roadmap]].
- **F9.3/F10.3 design session (2026-10-30, architect questions via ba):**
  during the FR-L4 mortgaged-transfer / GOOJF trade design the architect
  raised seven requirement questions; two resolved from the wiki/code with no
  rule change (no rounding-to-zero exists — the smallest printed mortgage
  value is £30; a same-turn re-lift by the new owner is allowed per the D17
  any-time whitelist) and one derived from the wiki without a user round —
  **L4 interest is paid to the Bank** ([[decisions]] D38, from FR-A2/FR-M3 and
  the delivered FR-L2 lift precedent). Four went to user Q&A and are recorded
  as [[decisions]] **D37, D39, D40, D41**: the (b) lift charge is **one
  canonical charge of the mortgage amount + 20%, rounded once from the
  printed value** (total variant interest 30%, settling the FR-L4/FR-M3
  wording tension — D37); mortgaged deeds may travel **both directions** in
  one trade with each buyer choosing independently (recipient at accept,
  initiator at confirm — D39); the choice is **one batch choice per buyer per
  trade** covering every mortgaged deed that buyer receives (D40); and a
  **mortgage-state change between accept and confirm refuses the
  confirmation** (`mortgage-state-changed`, offer re-composed — D41).
  [[us-f09.3-mortgaged-transfer-l4]] and [[us-f10.3-mortgaged-transfer-l4]]
  amended in place (context + new ACs; TC-F10.3.2 race and TC-F10.3.3 batch
  and TC-F9.3.2 two-way added; TC-F9.3.1 amounts pinned to D37/D38);
  [[us-f09.2-goojf-trade-transfer]] is unaffected by all seven questions and
  stands unchanged. All three stories stay `Ready`. No open questions remain.
- **F9.2/F9.3/F10.3 manual-check close-out (2026-11-02, user verification —
  implementation reviewed APPROVE 2026-11-01):** the user ran the 2-tab manual
  verification and reported a pass → `Manual check: passed 2026-11-02` on
  [[us-f09.2-goojf-trade-transfer]], [[us-f09.3-mortgaged-transfer-l4]] and
  [[us-f10.3-mortgaged-transfer-l4]]. Testing use cases passed:
  TC-F9.3.1, TC-F9.3.2, TC-F10.3.1, TC-F10.3.2, TC-F10.3.3, TC-F9.2.1
  (composer deck labels, no engine-suggested price, atomic GOOJF move,
  jail-exit use of the bought card, both FR-L4 paths with per-deed Σ
  rounding, batch (a)/(b) choice, D41 race refusal, restored building-race
  refusal). By this pass the deferred-coverage annotations on TC-F6.5.2
  ([[us-f06.5-goojf-holdings]]) and TC-F7.4.2 step 3
  ([[us-f07.4-jail-exit-options]]) are marked resolved — engine halves
  closed 2026-11-01, live-composer manual halves passed 2026-11-02. Feature
  F9 Done; F10 In progress (US-F10.4 Ready remains). No open questions
  added.
- **F11.2 close-out (2026-11-03, reviewer APPROVE):** US-F11.2 implemented and reviewed
  (verdict APPROVE with unit, karma, lint, and build checks green) →
  **Done (reviewed 2026-11-03)**; manual checks TC-F11.2.1 and TC-F11.2.2 passed 2026-11-03.
  Delivers pure domain D15 forced-sale valuation (`calculateForcedSaleValue`: cash + mortgage values,
  buildings convertible only at half printed price per FR-K1/D15), atomic `declare-bankruptcy` command
  with strict insolvency/building-free guards, token removal from board (FR-M5), structured log with D15
  breakdown, turn clockwise progression skipping bankrupt seats with single active player win derivation (FR-M4),
  Bank-debt direct auto-open posture vs player debt settlement toggle (D42), and standalone `InsolvencyWizardComponent` (UI-8).
  F11 In progress (US-F11.1, US-F11.2 Done; US-F11.3–US-F11.6 Ready). No open questions added.
- **F13.6–F13.10 close-out (2026-11-03, reviewer APPROVE):** US-F13.6, US-F13.7, US-F13.8, US-F13.9, and US-F13.10 implemented and reviewed (verdict APPROVE with unit, karma Angular shell, lint, and build checks green) → **Done (reviewed 2026-11-03)**; manual checks TC-F13.6.1, TC-F13.6.2, TC-F13.7.1, TC-F13.7.2, TC-F13.8.1, TC-F13.8.2, TC-F13.9.1, TC-F13.9.2, TC-F13.10.1, TC-F13.10.2, TC-F13.10.3 passed 2026-11-03 (verified by user). Delivers global removal of board min-inline-size and space min-* constraints for fluid responsive scaling without scrollbars (US-F13.6), invite card restricted to lobby and hidden during gameplay (US-F13.7), collapsible deed list collapsed by default and hidden on mobile (US-F13.8), unconditional message log scroll-to-bottom on new events (US-F13.9), and desktop collapsible side panel with board expansion and centre-well live player roster fallback (US-F13.10). Wave 4 is now **Done**. Feature F13 In progress (US-F13.1–F13.4, US-F13.6–F13.10 Done; US-F13.5 Ready). No open questions added.
- **Version 1.1 UI Overhaul & Wave 6 Planning (2026-11-08, BA triage):** Authored architect-ready user stories [[us-f13.11-app-shell-restructuring]], [[us-f13.12-centre-board-viewport]], [[us-f13.13-players-accordion-panel]], [[us-f13.14-elastic-action-feed]], and [[us-f13.15-ergonomic-controls-bar]] under Wave 6 (Milestone v1.1) to modernize desktop/mobile ergonomics. Delivers responsive `.app-shell` (2-column desktop grid scaling board up to 88% height; 1-column mobile flex `100dvh`), center board viewport with mint stage (`#CBE0D3`), top pill turn/dice HUD, and inline deed/buy card, players accordion bar with net worth derivation and interactive property pips, gap-free elastic action feed with styled turn boundaries, and bottom ergonomic 4-button action bar with warm-sage primary button emphasis. All 5 stories are authored as `Ready`.

