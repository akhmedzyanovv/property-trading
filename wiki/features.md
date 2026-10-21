# Features — v1 "Property Trading"

Feature index for v1. Stories live on the per-feature pages below, authored from
[[business-requirements]] (FR/UI/NFR), [[decisions]] D1–D15 and
[[adr-0001-network-architecture]].

**Status legend:** feature is `Ready` when all its stories are `Ready`;
`Draft` when any story is `Blocked on OQ-…` (see [[business-requirements]] §10)
or on an unconfirmed assumption.

**Ordering convention:** **F0 precedes all other features.** It is the
enabling/infrastructure feature (app init & project scaffold) and maps to no
FR/UI/NFR requirement — no story of F1–F13 starts implementation before F0
is `Done` ([[f00-app-init]]).

| ID | Feature | Purpose (one line) | Traces | Status | Page |
|---|---|---|---|---|---|
| F0 | App initialization & project scaffold | Enabling feature: Angular workspace, Clean Architecture layer homes, verified build/test commands — no FR/UI/NFR traces | [[adr-0001-network-architecture]], NFR-2, NFR-7, D4 | Ready | [[f00-app-init]] |
| F1 | Create & share room | Create room, share link, join live game, resume, connection-retry, IP posture | FR-A3, FR-C1, NFR-1, NFR-4, NFR-6, NFR-7 | Ready | [[f01-create-share-room]] |
| F2 | Game setup & first turn | Room → game transition: board/data, £1,500, seat order, first player, seeded decks, system Bank | FR-A1, FR-A2, FR-B1–B3, FR-C1–C4, NFR-3, D5, D6 | Ready | [[f02-setup-first-turn]] |
| F3 | Turn & movement | Roll/move loop, doubles, third-doubles jailing, GO salary, turn-end barrier | FR-D1–D5, NFR-3, NFR-5, D6 | Ready | [[f03-turn-movement]] |
| F4 | Buying & auctions | Buy offer at deed price; mandatory immediate auction on decline | FR-E1, FR-E2, UI-1 | Ready | [[f04-buying-auctions]] |
| F5 | Rent | Site/utilities/stations rent computation and automatic non-blocking collection | FR-F1–F6, UI-6, D8, D9 | Ready | [[f05-rent]] |
| F6 | Cards | Chance & Community Chest draw/resolve/return, all effect types, GOOJF | FR-G1–G6, UI-5, D4, D6 | Ready | [[f06-cards]] |
| F7 | Taxes, Free Parking, Jail | Tax spaces, no-effect Free Parking, the 3 jail causes/3 exits/auto-fine, visiting | FR-H1, FR-I1–I6, UI-7, D3 | Ready | [[f07-taxes-free-parking-jail]] |
| F8 | Building & selling | Even building, hotel conversion, finite stock + shortage auction, sell-back to Bank | FR-J1–J6, FR-K1–K2, UI-1, UI-2, NFR-5, D7, D10 | Ready | [[f08-building-selling]] |
| F9 | Trading | Player-to-player trades: cash, properties, GOOJF, mortgaged property handling | FR-K3–K5, UI-3, UI-4 | Ready | [[f09-trading]] |
| F10 | Mortgages | Mortgage, lift (+10%), transfer pricing (L4), re-enable building | FR-L1–L5, FR-K4 | Ready | [[f10-mortgages]] |
| F11 | Debt, bankruptcy & win | Structured settlement, insolvency wizard, bankruptcy resolution, win screen, mesh exit | FR-M1–M5, FR-N1–N3, UI-5, UI-8 | Ready | [[f11-debt-bankruptcy-win]] |
| F12 | Connection robustness | State-hash consistency check, self-heal via log-tail requests, sequencer continuity | NFR-2, NFR-8, NFR-4 | Ready | [[f12-connection-robustness]] |
| F13 | Game screen: layout, board, notifications, controls | Cross-cutting screen: board centre + roster/log side panel + controls bar, vector board, token animation, deed views, event log + toasts, state→controls mapping, mortgage whitelisting | §5.1 UI-9–UI-14, NFR-2/3/5/6/7, D16, D17 | Ready | [[f13-game-screen]] |
| F14 | Design system & typography | Cross-cutting presentation restyle: "Paper / Warm Editorial" tokens, self-hosted Fraunces/Inter/IBM Plex Mono, figures in mono, three-token depth model — no behaviour change | [[adr-0003-visual-design-typography]], D4, D16 | Ready | [[f14-design-typography]] |

---

## Coverage — requirement → story

Every requirement ID of [[business-requirements]] appears in ≥1 story trace.
**F0 is excluded from this table by design:** as the enabling/infrastructure
feature it owns no requirement ([[f00-app-init]]) — its traces are to
[[adr-0001-network-architecture]] (Angular TS strict; framework-free engine)
and the repo's Clean Architecture convention. **F14 is likewise excluded by
design:** it is a cross-cutting presentation restyle owning no new
requirement — its traces live in [[adr-0003-visual-design-typography]] and
D4/D16 ([[f14-design-typography]]).

| Req. group | Covered by |
|---|---|
| FR-A1 | F2 US-F2.2 |
| FR-A2 | F2 US-F2.2 (+ cross-cutting in F4/F8/F10) |
| FR-A3 | F1 US-F1.1 |
| FR-B1–B3 | F2 US-F2.1 |
| FR-C1 | F1 US-F1.2, F2 US-F2.2 |
| FR-C2 | F2 US-F2.3 |
| FR-C3 | F2 US-F2.4 |
| FR-C4 | F2 US-F2.2 |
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
| FR-L4 | F10 US-F10.3 || FR-L5 | F10 US-F10.4 |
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
| UI-9 | F13 US-F13.1 |
| UI-10 | F13 US-F13.2 |
| UI-11 | F13 US-F13.2 |
| UI-12 | F13 US-F13.1 |
| UI-13 | F13 US-F13.4 |
| UI-14 | F13 US-F13.3 |
| NFR-1 | F1 US-F1.4 |
| NFR-2 | F12 US-F12.1 (also assumed by all stories — engine everywhere) |
| NFR-3 | F2 US-F2.4, F3 US-F3.1, F12 US-F12.1 |
| NFR-4 | F1 US-F1.3, F12 US-F12.2 |
| NFR-5 | F3 US-F3.5, F8 US-F8.2 |
| NFR-6 | F1 US-F1.2, F13 US-F13.1 |
| NFR-7 | F1 US-F1.1, F13 US-F13.1, US-F13.2 |
| NFR-8 | F12 US-F12.1 |

**Result: no unmapped requirements.** FR-L3 is covered once (in F5, where the
behaviour naturally lives) and referenced from F10's mortgage pages. §5.1
UI-9–UI-14 (F13, added 2026-10-19) are mapped above; UI-1…UI-8 keep their
behaviour-owning stories and gain F13 cross-references (where each overlay
presents). FR-L1/L2 additionally trace into F13 US-F13.5 (D17 whitelisting).

## Open questions affecting stories

The register now lives in one place: [[business-requirements]] §10. Resolutions
are recorded in [[decisions]] (D8–D11 and D13–D14 for the OQs, D15 for A1 — all
2026-10-19). Current state:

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
  and [[f11-debt-bankruptcy-win]] US-F11.1; FR-D5/FR-F6/UI-5/UI-6/UI-8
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
  ([[f00-app-init]] US-F0.2). F0 `Ready`; F0 → Done is the gate for starting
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
