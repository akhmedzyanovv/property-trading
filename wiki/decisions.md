# Decisions

Requirement decisions and their rationale. Architectural choices are recorded as ADRs.

| Date | Decision | Reference |
|---|---|---|
| 2026-10-19 | Network architecture: WebRTC P2P, command log + turn lock, rotating sequencer; Share-API invite links; cheating not validated (v1) | [[adr-0001-network-architecture]] |
| 2026-10-19 | Standard game only in v1; Short Game and Time Limit Game deferred | [[business-requirements]] D1 |
| 2026-10-19 | Full auction rule implemented (declined property → immediate auction; decliner may bid) | [[business-requirements]] D2 |
| 2026-10-19 | Strict classic rules only: no house-rule toggles in v1 | [[business-requirements]] D3 |
| 2026-10-19 | Neutral working title "Property Trading"; no trademarked brand name as product name; rule text paraphrased | [[business-requirements]] D4 |
| 2026-10-19 | Fixed classic board; board content is static domain data | [[business-requirements]] D5 |
| 2026-10-19 | Deck orders fixed per game via a seed recorded in the initial state | [[business-requirements]] D6 |
| 2026-10-19 | Finite house/hotel stock honoured; building-shortage auction implemented in v1 at priority P2 | [[business-requirements]] D7 |
| 2026-10-19 | Utility rent for a card-moved landing is charged against the last dice roll that actually moved the token (OQ1 resolved) | [[business-requirements]] FR-F3 |
| 2026-10-19 | Rent collection is engine-computed, auto-charged with notification to owner and payer, and NON-blocking — it does not hold the next roll (OQ2 resolved; amends FR-F6/FR-D5) | [[business-requirements]] FR-F6 |
| 2026-10-19 | Building-shortage auction triggers on demand, when a player's build attempt fails due to Bank stock (OQ3 resolved) | [[business-requirements]] FR-J6 |
| 2026-10-19 | Even build across a colour group is an invariant — a player can never hold an uneven colour group at rent-calculation time (OQ4 resolved) | [[business-requirements]] §10 OQ4 |
| 2026-10-19 | Alternative Utility-rent flow (fresh throw for the multiplier, fixed 10×, never stacked) deferred to v2; v1 keeps the standard utility rent | [[business-requirements]] §9 |
| 2026-10-19 | Escalated debt settlement/bankruptcy blocks the next roll until resolved; routine rent collection stays non-blocking (OQ6 resolved) | [[business-requirements]] FR-D5, FR-F6, UI-5/6/8 |
| 2026-10-19 | A mortgaged Station still counts toward the FR-F4 rent scale; the mortgage only zeroes that Station's own rent (OQ5 resolved) | [[business-requirements]] FR-F4, FR-F5 |
| 2026-10-19 | Forced-sale valuation for the insolvency check (FR-M1) confirmed: cash + mortgage value of each property, buildings sold to the Bank at half price first (Assumption A1 confirmed) | [[business-requirements]] FR-M1, §8 A1 |
| 2026-10-19 | Game screen layout fixed: board centre + side panel (roster + persistent log) + bottom controls bar; flat original vector board; log+toasts; step-by-step token animation; disabled-with-reason controls; responsive mobile with pan/scroll (feature F13, §5.1 UI-9…UI-14) | [[business-requirements]] §5.1, [[f13-game-screen]] |
| 2026-10-19 | Mortgage / lift are "any time" actions: added to the NFR-5 command-ownership whitelist next to build/sell/trade (amends UI-2; property-level guards unchanged) — user Q&A confirming ba proposal | [[business-requirements]] UI-2, FR-L1/L2 |
| 2026-10-20 | Non-dice token moves animate step-by-step along the board path except a jailing move, which slides directly to the Jail corner (scopes UI-11/D16/6); bankrupt token removal per FR-M5 confirmed for the board renderer | [[business-requirements]] UI-11, FR-I2, FR-M5, [[us-f13.2-board-token-animation]] |
| 2026-10-20 | Project structure: single Angular app; layers src/domain, src/application, src/infrastructure, Presentation = src/app; ports in Application, composition root in app.config.ts; ESLint boundary enforcement | [[adr-0002-project-structure]] |
| 2026-10-21 | Visual design system "Paper / Warm Editorial": palette unchanged, max 3 font families (Fraunces 600–700 display / Inter 400–600 body / IBM Plex Mono 500 numerics) self-hosted via @fontsource — no CDN; exactly three shadow tokens; dark mode deferred | [[adr-0003-visual-design-typography]] |
| 2026-10-21 | Board naming set (user-curated real-world homage: brand Sites, St. Petersburg termini, default utilities); engine terms Site/Station/Utility unchanged; real-world names acceptable as board flavour — NFR-7 still bars the board game's trademarked brand and quoted rule prose (D4) | [[business-requirements]] FR-B1, UI-10 |
| 2026-10-21 | Languages: exactly en + ru; ru UI ships in v2, v1 is English-only with i18n prep (extracted strings, bilingual static data); currency stays £ per FR-B1; technical i18n approach is an architect/ADR input | [[business-requirements]] NFR-9 |
| 2026-10-21 | i18n approach: runtime typed translation catalogs (no build-time $localize/locale builds); engine/read models emit structured message ids & payloads (NFR-2); static data carries inline en+ru (D20); £ formatting fixed en-GB; ru UI = v2 (F15.2) | [[adr-0004-i18n-strategy]] |
| 2026-10-21 | Locale selection UX for v2: browser/device auto-detect on first launch + persistent manual in-app override (per-device; no v1 action) | [[adr-0004-i18n-strategy]], NFR-9 (D21) |
| 2026-10-21 | ru card/prose text in v1 static data is user-authored — the user writes/approves the ru prose; en copies are the first-pass fallback (narrows D20) | [[business-requirements]] NFR-9, [[f02-setup-first-turn]] (D22) |
| 2026-10-21 | Interim player display names: auto seat placeholders "Player 1…6" in F2.2 — no name entry/transport before F12.1's message surface | [[us-f02.2-start-game]] (D23) |
| 2026-10-21 | Game start: any seated player may press Start; start is a local derivation from the peer's own seat ledger — no pre-message-surface start protocol; cross-peer handshake/roster broadcast is F12.1 work | [[us-f02.2-start-game]], [[adr-0001-network-architecture]] (D24) |
| 2026-10-21 | Start gate: ≥2 seated players required; Start renders disabled-with-reason "Waiting for at least 2 players" at 1 seat | [[us-f02.2-start-game]] (D25) |
| 2026-10-21 | Roll-off stall posture: v1 accepts a stalled opening roll-off (an offline/JIP seat never rolls → first turn blocks) until the F12 connection wave; no re-prompt/seat-release recovery built now | [[us-f02.3-first-player-roll-off]], [[us-f12.1-state-hash-self-heal]], [[business-requirements]] NFR-4/M4 (D26) |
| 2026-10-22 | Deck seed visibility & restart: raw hex seed values stay player-visible in the plain-text `setup` log line (structured ids at F15) — confirmed by user Q&A; same-room restart deck-identity consequence accepted for the record, no v1 action (a future restart flow seeds fresh seeds via the then-existing message surface) | [[us-f02.4-seeded-decks]], [[adr-0005-deck-seed-provenance]] (D27) |
| 2026-10-22 | Deck shuffle seed provenance: seeds derive deterministically from the room topic (splitmix64 expansion of the 80-bit topic value; two independent 64-bit seeds for Chance / Community Chest), recorded in the initial state; deck order is a pure Fisher–Yates projection, never stored; no runtime RNG in replay; dice stay per-command | [[adr-0005-deck-seed-provenance]] |
| 2026-10-23 | F3.3 log wording: v1 emits the uniform "{name} is sent to Jail." jail-family entry for all three jail causes and keeps the standard roll entry on the jailing roll; cause-specific jail text and an explicit seizure wording on the roll entry are v2 plans (user request) | [[us-f03.3-third-doubles-jail]] (D28) |
| 2026-10-25 | Seat order amended: deterministic lexicographic peer-id ordering; literal temporal join order is not transport-derivable and no longer promised (amends FR-C4/A3) | [[business-requirements]] FR-C4, §8 A3 (D29) |
| 2026-10-25 | D23 name carriage in F12.1 is enabling-only: name-carrying message surface ships, no name-entry UI in v1 — placeholders persist until a future name-entry story | [[us-f12.1-state-hash-self-heal]] (D30) |
| 2026-10-25 | New admission outcome `refused-started`: a join to a room whose game already started gets its own extracted English banner, not the "room is full" text | [[us-f12.1-state-hash-self-heal]], NFR-9 (D31) |
| 2026-10-25 | Over-capacity admission: the newcomer is always the refused party — the refused joiner is excluded from seat ordering and seated members' numbering is unaffected | [[us-f12.1-state-hash-self-heal]], FR-C1 (D32) |
| 2026-10-25 | Consistency feedback posture: v1 stays silent — rejected intents drop consistently with no cue, repairing state invisible, unrepairable divergence shows the F1 failure state with no auto-leave; sequencer-stall interim limitation recorded; minimal cues are a v2 feature | [[us-f12.1-state-hash-self-heal]], NFR-6 (D33) |
| 2026-10-26 | Version 2 Scope: 3 pillars (Russian UI, House Rules, Game Modes); v3+ backlog deferred | [[roadmap]], [[features]] (D34) |
| 2026-10-29 | Pay-£50 jail exit with cash < £50 renders disabled-with-reason "not enough cash £50" (UI-14 pattern); engine release-then-escalate guard kept only as defense-in-depth | [[us-f07.4-jail-exit-options]], [[business-requirements]] UI-14/FR-I3 (D35) |
| 2026-10-29 | Unpayable auto-fine sequencing confirmed (FR-I4): release anyway + immediate token move by the third roll; fine withheld in full; destination resolves only after the fine debt settles; GO salary crossing GO retained even if insolvent on the fine | [[us-f07.5-auto-fine-after-three-turns]], [[business-requirements]] FR-I4 (D36) |
| 2026-10-30 | FR-L4(b) canonical lift charge: one amount + 20% charge rounded once from the printed value (`round(m×1.2)`), transfer-time interest `round(m×0.1)` charged separately — total variant interest 30% (user Q&A; resolves the FR-L4/FR-M3 tension) | [[business-requirements]] FR-L4, [[us-f10.3-mortgaged-transfer-l4]] (D37) |
| 2026-10-30 | FR-L4 transfer interest (both variants, both directions) is paid to the **Bank**, never the seller — wiki-derived from FR-A2/FR-M3 + the FR-L2 lift precedent, no user round needed | [[business-requirements]] FR-A2, FR-L4 (D38) |
| 2026-10-30 | Mortgaged deeds may travel both directions in one trade; each buyer makes their own independent FR-L4 choice — recipient at accept, initiator at confirm (user Q&A) | [[business-requirements]] FR-L4, UI-3 (D39) |
| 2026-10-30 | The FR-L4 (a)/(b) choice is one batch choice per buyer per trade covering every mortgaged deed that buyer receives; per-deed separate choices are not offered (user Q&A) | [[business-requirements]] FR-L4, UI-3 (D40) |
| 2026-10-30 | A mortgage-state change between trade accept and confirm refuses the confirmation (`mortgage-state-changed`); the offer must be re-composed (user Q&A) | [[business-requirements]] FR-L4, UI-3, D17 (D41) |
| 2026-11-03 | Bank-debt escalation posture (auto-open insolvency wizard) and bankruptcy boundary (defer deed auctions to F11.3 and asset handover to F11.4) | [[us-f11.2-insolvency-wizard]] (D42) |
| 2026-11-08 | UI Ergonomics & Responsive Board Overhaul v1.1 design specifications (in-place center mint stage purchase primary, station/utility mini pip palette #3D4A41/#B45309, active turn indicator dot placement, deed list retirement) | [[us-f13.11-app-shell-restructuring]], [[us-f13.12-centre-board-viewport]], [[us-f13.13-players-accordion-panel]] (D43) |
| 2026-11-30 | Snackbar/toast retirement, icon-only special board tiles (distinct Utility/Tax icons, £200/£100 tax amounts, no top band, hover tooltips), and right-column outer-edge alignment (col 13) | [[us-f13.16-board-ergonomics-toast-retirement]], [[business-requirements]] UI-10, UI-13 (D44) |
| 2026-11-30 | Mobile modal fit (`min(26rem, calc(100vw - 2.5rem))`, `border-box`), legible control labels without truncation, and fixed 2-row controls bar anchoring Slot 1 (`Roll` / `Roll again` / `Buy` / off-turn muted state) + Slot 2 + 3-col management row | [[us-f13.17-mobile-modals-stable-controls]], [[business-requirements]] UI-9, UI-14 (D45) |

## Decision log — requirements session, 2026-10-19

Answers given by the user via structured Q&A on 2026-10-19. Ids D1–D7 are
referenced from [[business-requirements]].

- **D1 — Standard game only.** v1 implements only the standard game. Short
  Game and Time Limit Game are moved to the deferred-variants backlog.
  *Rationale:* smaller, well-defined scope; variants can be layered later.
- **D2 — Full auction rule.** A property the landing player declines to buy is
  immediately auctioned to the highest bidder — no price floor, and the
  declining player may bid. No simplified "skip auction" option.
  *Rationale:* the rule set's auction rule materially changes play; the user
  wants parity with the physical game.
- **D3 — Strict classic rules.** No configurable house-rule toggles (e.g.
  Free Parking jackpot, double GO salary, private loans). Rules are implemented
  exactly as the rule set states, and exceptions (such as "transactions are
  still possible on Free Parking") are explicit requirements.
  *Rationale:* reduces validation surface in the deterministic engine; keeps v1
  testable; the team can revisit toggles post-v1.
- **D4 — Naming & IP posture.** Working title "Property Trading"; the
  trademarked brand name must never be used as the product name, and the
  copyrighted rule prose must be paraphrased, never quoted. *Rationale:* the
  brand is a registered trademark and the rule text is copyrighted; mechanics
  themselves are not protected.
- **D5 — Fixed classic board.** Exactly one board matching the rule set: 40
  spaces, classic UK set with £1,500 starting cash, £200 GO salary, sites
  ordered from cheapest brown to the top-value site. Board data is static
  domain data; no custom boards in v1. *Rationale:* matching the rule set
  removes configuration ambiguity and keeps the domain model simple.
  *(Aligned 2026-10-21: the space-name set is now the user-confirmed named
  board set — D19; primary phrasing "classic UK set" describes counts
  starting cash/salary only. See D19.)*
- **D6 — Deterministic deck orders.** Both card decks are shuffled at game
  start by the engine; the seed is recorded in the initial state / command log
  so every peer reproduces the same order (fits ADR-0001 "commands carry their
  own randomness"). *Status: ba proposal — confirm with user.*
- **D7 — Finite building stock.** 32 Houses / 12 Hotels are finite as per the
  rule set; building-shortage handling (auction of remaining stock) is
  implemented in v1 at priority P2. *Rationale:* stock scarcity affects rent
  curves; the auction reuses the standard auction UI.
- **D8 — Utility rent base for card-moved landings (OQ1 ✅ 2026-10-19).**
  When a card (not a dice roll) lands the payer on an owned Utility, rent is
  charged against the **last dice roll that actually moved that player's
  token** — the multiplier (4× or 10×) applied to that roll's total. The
  earlier landing that brought the player to the card space is never the rent
  base. *Rationale:* keeps the utility multiplier always a function of a real
  movement roll, deterministic and replay-safe (NFR-3). FR-F3 updated to this
  wording; a v2 variant that replaces this math with a fresh throw and a fixed
  10× multiplier is deferred (D12).
- **D9 — Non-blocking rent collection (OQ2 ✅ 2026-10-19).** The engine
  auto-computes rent at landing, auto-charges the payer and notifies owner and
  payer with the amount; the flow does **not** block the next roll command.
  This supersedes the blocking wording of FR-F6 and the "pending rent" part of
  FR-D5 (both amended 2026-10-19 by user decision). Collection remains
  engine-enforced, never a player-side deal (FR-N3 posture unchanged). *Open
  knock-on OQ6 — resolved by D13 (2026-10-19):* when the payer cannot pay in
  full, the escalation to debt settlement/bankruptcy **does** block the next
  roll; routine collection alone remains non-blocking.
- **D10 — Building-shortage auction trigger (OQ3 ✅ 2026-10-19).** The
  shortage auction triggers **on demand**, when a player's build attempt fails
  because the Bank is out of stock — not by auctioning all remaining stock
  up-front. FR-J6's wording stands; the trigger is now fixed. *Rationale:*
  smallest change to the confirmed "wait for returns" behaviour (FR-J5) and
  reuses the standard auction UI (UI-1).
- **D11 — Even build is an invariant (OQ4 ✅ 2026-10-19).** A player can
  never hold a colour group with uneven building counts at the moment rent is
  calculated — unevenness is not a persistable mid-sale state. The engine may
  assert evenness as an invariant; the insolvency wizard's sell steps
  ([[us-f11.2-insolvency-wizard]]) can rely on it. *Rationale:* matches
  the engine-enforced even-build/even-sell rules (FR-J2/FR-K1); removes a
  whole class of transient states from the deterministic engine.
- **D12 — Alternative Utility-rent flow deferred to v2 (user request
  2026-10-19).** Candidate backlog item, recorded as a deferred variant in
  [[business-requirements]] §9: for cards of the "advance to the nearest
  Utility" family, the affected player makes a fresh dice throw solely to set
  the rent multiplier, and that multiplier is fixed at 10× one-or-both
  Utilities owned — it replaces the standard utility-rent math entirely and
  never stacks. **Out of scope for v1**; v1 implements D8 (last-moving-roll)
  as proposed. No implementation detail specified yet.
- **D13 — Escalated debt collection blocks the next roll (OQ6 ✅
  2026-10-19).** User answer: "yes — block", confirming the ba proposal. Once
  an engine-collected rent cannot be auto-paid in full and the flow escalates
  to the settlement dialog (UI-5) / insolvency / bankruptcy, the next roll is
  **blocked** at the sequencer until that resolution completes. This closes
  the exception to D9: routine collection is non-blocking; escalated debt
  collection is blocking (landing/debt resolution under FR-D5).
  *Rationale:* transfers and auctions during debt resolution cannot be raced
  or skipped; the turn-lock check (NFR-5) now has exactly two gate conditions:
  landing resolution and escalated-debt resolution. FR-D5, FR-F6, UI-5, UI-6
  and UI-8 amended to this wording; [[us-f05.5-auto-rent-collection]] and
  [[f11-debt-bankruptcy-win]] updated.
- **D14 — Mortgaged Stations count toward the FR-F4 scale (OQ5 ✅
  2026-10-19).** User answer: "ownership still counts". A mortgaged Station
  owned by the landlord still **counts** toward the FR-F4 rent scale for their
  unmortgaged Stations; the mortgage only zeroes that Station's own rent
  (FR-F5). The scale reflects total ownership count regardless of mortgage
  status. *Rationale:* keeps the two rules independent (FR-F4 = how much;
  FR-F5 = whether) and avoids a third rent tier. FR-F4 amended;
  [[us-f05.2-station-rent-scale]] updated.
- **D15 — Forced-sale valuation confirmed (Assumption A1 ✅ 2026-10-19).**
  User confirmed the ba proposal exactly as written in
  [[business-requirements]] §8: a player is bankrupt when their debt exceeds
  cash plus the mortgage value of each owned property, and buildings must be
  sold to the Bank at half price before their owner can be declared insolvent.
  *Rationale:* matches the rule set's "debts exceed total assets" phrasing;
  gives the insolvency wizard ([[us-f11.2-insolvency-wizard]]) a
  definite, replayable threshold (NFR-3). FR-M1 updated; the last story
  blocker is lifted.
- **D16 — Game screen layout & presentation choices (F13, 2026-10-19).** All
  ba recommendations confirmed via structured Q&A: (1) layout = board centre
  + side panel (player roster incl. cash + persistent message log) + fixed
  bottom controls bar; situation overlays per UI-1/3/5/7/8 stay modal on top;
  (2) board is an original flat vector graphic (CSS/SVG, D5 board data,
  NFR-7 names — since 2026-10-21 the D19 named board set); (3) notifications = persistent log + toasts for
  actionable events, blocking situations marked (D13/D9 split is visible);
  (4) unavailable-but-applicable controls render disabled with the reason,
  impossible controls are hidden; (5) turn end is automatic once the landing
  is resolved and no doubles roll remains (FR-D5/D2) — no explicit End-turn
  button; (6) tokens animate step-by-step (presentation-only, NFR-3); (7)
  deeds open by tapping a board space and from a side-panel deed list;
  (8) mobile = portrait scroll/pan, roster collapses, both orientations work
  (NFR-6). Requirements recorded as [[business-requirements]] §5.1
  UI-9…UI-14. *(Amended 2026-11-30 by D44 and D45: transient toasts retired; special non-street tiles use icon-only layout; controls bar uses fixed two-row primary/management layout with muted off-turn Slot 1.)*
- **D17 — Mortgage/lift are whitelisted "any time" commands (2026-10-19).**
  Rules gap found while authoring the F13 state→controls mapping: UI-2/NFR-5
  named only build/sell/trade acceptance in the command-ownership whitelist
  and said nothing about mortgage timing. User confirmed the ba proposal:
  mortgaging and lifting a mortgage (FR-L1/FR-L2 guards unchanged —
  buildings must be sold first; lift costs +10%) are available at any
  moment, including during other players' turns and from Jail (FR-I5). The
  UI-2 whitelisted family now includes mortgage/lift. Traces:
  [[us-f13.3-state-controls-mapping]], [[f10-mortgages]], [[business-requirements]]
  UI-2.
- **D18 — Non-dice token movement pacing (2026-10-20).** Architect-raised
  gap in US-F13.2: UI-11/D16(6) said "a moved token animates step-by-step"
  without drafting which non-dice moves it covers, while FR-G2/FR-I2 use
  "moved directly / sent to Jail" (game-effect wording). User answer:
  card/teleport moves (Chance/Community Chest "go back 3", "advance to
  <space>") animate **step-by-step along the board-order path** like a dice
  roll — the engine read model emits the ordered space list for those
  events — while a **jailing move** (Go-To-Jail corner, Go-To-Jail card,
  third consecutive doubles) plays **one direct slide** to the Jail corner
  with no path walk. Rationale: keeps UI-11's literal reading for movement
  cards (makes GO-crossing visible), and a direct slide visually matches
  "sent to Jail" with no GO salary (FR-G4/FR-I2). *Same Q&A confirmed:* FR-M5
  means the bankrupt player's token is **removed** from every peer's board
  (never a greyed remnant) — restates FR-M5/US-F11.6 for the renderer, no
  FR-M5 amendment. Traces: [[us-f13.2-board-token-animation]], [[f06-cards]].
- **D19 — Board property naming set (user decision 2026-10-21).** The board's
  buyable properties carry a user-curated name set — a personal homage to
  brands and places from the user's life. Board structure and all
  prices/rents (FR-B1: 22 Sites in 8 colour groups 2-3-3-3-3-3-3-2, 4
  Stations, 2 Utilities; £1,500 / £200) are unchanged; names are pure
  static-data content + presentation. **Sites (22, 8 groups, ascending value):**
  Golem Brewhouse · Pivo Microbrewery (G1, cheapest); Pyunkang Yul · Anua ·
  COSRX (G2); Canyon · Trek · GIANT (G3); Stars Coffee · Dub · Ecru (G4);
  Maag · Rostic's · Vkusno & tochka (G5); Lada · Geely · Zeekr (G6);
  Christian Dior · Louis Vuitton · Gucci (G7); NVIDIA · Apple (G8, top).
  **Stations (4):** Baltiysky / Finlyandsky / Ladozhsky / Moskovsky Railway
  Stations (real St. Petersburg termini). **Utilities (2):** default
  "Electric Company" / "Waterworks" (ru: «Электрокомпания» / «Водоканал»).
  *Rationale / IP posture:* real-world place and brand names used as homage
  with no affiliation — NFR-7's prohibition covers the board game's
  trademarked brand name and copyrighted rule prose only, which stays
  paraphrased (D4). Engine terms **Site / Station / Utility remain
  unchanged** ([[glossary]]); the UI-labelling choice is a minor F13
  presentation matter (US-F13.1/US-F13.2). FR-B1 / UI-10 amended; FR-B1
  trace extended with D19. Localized names per D20.
- **D20 — Localization: English + Russian; RU UI in v2 (user decision
  2026-10-21).** Exactly two locales: **en + ru**. **v2** ships the Russian
  UI; **v1** is English-only but must *prepare* for i18n: all user-facing
  strings extracted (no hard-coded UI text) and a locale-ready static-data
  model (names/titles addressable per locale); currency/number formatting
  stays £ per FR-B1. Recorded as NFR-9 in [[business-requirements]] §6.
  Static board/deck data (FR-B1–B3) carries **both en and ru names per
  space/card from day one**: proper ru station names («Балтийский»,
  «Финляндский», «Ладожский», «Московский» вокзалы), «Электрокомпания» /
  «Водоканал», «Вкусно и точка», «Лада» as-is — brand names are otherwise
  identical across locales (D19 set). Deck/card *text* (Chance / Community
  Chest) is en in v1 with ru copies defined in the same data file. Rule and
  deed text stays paraphrased in whichever language — the NFR-7 posture
  holds for ru too. The technical i18n approach (Angular i18n vs runtime
  provider) was deliberately **not** fixed in requirements; **resolved
  2026-10-21 by the architect** — see [[adr-0004-i18n-strategy]]. Recorded
  as feature F15 in [[features]] (F15.1 authored `Ready`; F15.2 = v2,
  deferred bullet). *Follow-on user answers the same day:* **D21** (locale
  selection UX) and **D22** (ru prose authorship).
- **D21 — Locale selection UX for v2 (user decision 2026-10-21).** For the
  Russian UI: **auto-detect the device/browser locale on first launch** plus
  a **manual in-app override that persists** (per-device — locale is never a
  per-room property; mixed-language rooms are fine). Pure v2 concern: v1
  stays English-only (D20) with no detection, no switch UI and no locale in
  URLs or the command log ([[adr-0004-i18n-strategy]] item 1; the v2
  detection/switch feeds the `locale` signal, item 7). Traces: F15.2
  (deferred v2 bullet, [[features]]), NFR-9.
- **D22 — ru prose is user-authored (user decision 2026-10-21).** The
  Russian text in v1's bilingual static data — Chance/Community Chest card
  text and similar prose — is **written/approved by the user personally** to
  keep the personal flavour (like the D19 name set); the ba does not draft
  translations. This narrows D20: until the user's ru copy lands, US-F2.1's
  data files carry the **en value in both locale slots** as first-pass
  fallback (forward-compatible with the D20 shape). Traces:
  [[us-f02.1-board-domain-data]] (data authorship), F15.2 (ru quality
  pass), NFR-9/D20.
- **D23 — Interim player display names (user decision 2026-10-21).** Until the
  F12.1 mesh message surface exists, players display as **auto-assigned seat
  placeholders** — "Player 1"…"Player 6" by seat number — in the pre-game
  lobby/roster and at game start. F2.2 builds **no name-entry UI**: a name a
  player types could not reach the other peers before messages exist
  (peer-name transport; see US-F1.2's join-order precedent). Name entry plus
  cross-peer name carriage is F12.1 work. Traces: [[us-f02.2-start-game]],
  [[us-f01.2-join-room]].
- **D24 — Start permission & interim start posture (user decision
  2026-10-21).** **Any seated player** may press "Start game" — no
  room-owner-only gate is introduced (the creator is already framed as a
  non-exclusive "owner (any player)" in FR-A3, and no FR fixes a start gate).
  In F2.2 start is a **local derivation**: each peer enables Start and derives
  the identical initial state from its own seat ledger (adopting US-F1.2's
  local join-order posture to the start signal). **No pre-message-surface
  start protocol** — no handshake, roster or start broadcast — is invented in
  F2.2; the cross-peer start agreement is F12.1 work. Traces:
  [[us-f02.2-start-game]], [[adr-0001-network-architecture]],
  [[us-f01.2-join-room]].
- **D25 — Start gate: minimum 2 seated players (user decision 2026-10-21).**
  FR-A1's 2–6 lower bound (FR-C1) is enforced as a start gate: with fewer
  than 2 seated players the Start control renders **disabled-with-reason**
  "Waiting for at least 2 players" (the D16(4) disabled-with-reason
  convention). No solo (1-player) game start exists in v1. Traces:
  [[us-f02.2-start-game]], [[business-requirements]] FR-A1/FR-C1.
- **D26 — Roll-off stall posture (user decision 2026-10-21).**
  Architect-raised gap during US-F2.3 planning: the opening roll-off blocks
  the first turn until every seated seat rolls, and until the
  [[f12-connection-robustness]] wave (offline/JIP message surface / handshake
  arriving at F12.1) a peer standing on a seat can stall the roll-off
  indefinitely — no re-prompt, seat release or dethreading. User answer
  (structured Q&A, 2026-10-21): v1 **accepts a stalled roll-off as a known
  interim limitation** until the F12 wave; **no recovery is built now** —
  consistent with the already-accepted posture that a game ends when all tabs
  close ([[business-requirements]] NFR-4, M4). Traces:
  [[us-f02.3-first-player-roll-off]], [[us-f12.1-state-hash-self-heal]].
- **D27 — Deck seed visibility & restart posture (user decision
  2026-10-22).** Resolutions of the two requirement questions the architect
  raised during US-F2.4 design (seed provenance itself is the architect's
  decision, recorded as [[adr-0005-deck-seed-provenance]]): (1) the `setup`
  log entry in the initial state keeps the **raw hex seed values
  player-visible** in plain text — `Deck seeds recorded: chance <hex>,
  chest <hex>` — per the existing SETUP_LOG precedent; it is the only
  transport-free way for a manual tester to compare seeds across two tabs
  (TC-F2.4.1 step 1), and the migration to structured catalog-rendered log
  ids stays F15/US-F15.1 work (D20, [[adr-0004-i18n-strategy]]). (2) The
  **same-room restart consequence is accepted for the record with no v1
  action**: because seeds derive purely from the topic, a hypothetical future
  "restart a game in the same room" flow would replay the identical deck
  order; v1 has no restart
  (game ends when all tabs close, NFR-4/M4), and a future restart feature
  must generate/exchange fresh seeds through the then-existing message
  surface. Traces:
  [[us-f02.4-seeded-decks]], [[business-requirements]] FR-C3, NFR-3.

- **D28 — F3.3 log wording: v1 uniform; cause-specific wording = v2 (user
  decision 2026-10-23).** Resolutions of the two log-wording questions the
  architect raised during US-F3.3 design: (1) the jailing log entry in v1 is
  **uniform** — "{name} is sent to Jail." for all three jail causes
  (Go-To-Jail corner, Go-To-Jail card, third consecutive doubles), emitted on
  the already-enumerated "jail" LogKind family
  ([[us-f13.4-notifications-messages]],
  [[us-f15.1-i18n-prep-typed-catalogs]]) — matching FR-I2's uniform
  post-condition. (2) The jailing roll's **standard** roll entry "{name}
  rolled a + b = total." is kept before the jail entry — the roll did happen;
  the cancelled movement shows as no move followed by the jail entry.
  *v2 plans recorded (user request, no v1 action):* cause-specific jail text
  ("rolled three consecutive doubles — sent to Jail." style) and an explicit
  seizure wording on the roll entry. Both land as typed
  [[f15-localization]]/US-F15.1 catalog variants (D20,
  [[adr-0004-i18n-strategy]]). No automated test pins depend on the v1
   wording. Traces: [[us-f03.3-third-doubles-jail]].

- **D29 — Seat order amended: deterministic peer-id ordering (user decision
  2026-10-25).** Architect-raised during US-F12.1 design: the transport
  delivers no literal temporal join order (trystero join events carry no
  join-time fact; no peer can know it), so no mechanism can promise "turn
  order = the order players joined in time". User amended FR-C4 / assumption
  A3 (2026-10-25): the substantive requirement is a **deterministic seat
  order agreed by all peers**, fixed as **lexicographic peer-id ordering**;
  literal temporal join order is not transport-derivable and is no longer
  promised. Visible consequence, accepted: "Player 1" is not guaranteed to
  be the room creator or the first tab that joined, and joining a member
  with a low-sorted id can renumber existing members' seat labels
  (renumbering is global and agreed, never divergent). FR-C4 and §8 A3
  amended; the cross-peer agreement duty itself stays on the F12.1 message
  surface (FR-C4/D23). Traces: [[us-f12.1-state-hash-self-heal]],
  [[business-requirements]] FR-C4/§8 A3.

- **D30 — D23 name carriage is enabling-only in F12.1 (user decision
  2026-10-25).** Architect asked whether US-F12.1 also ships a name-entry UI
  and per-peer name messages, or only the enabling surface. User answer:
  **enabling-only** — F12.1 ships the message surface that *can* carry names
  (AC-5's parenthetical now reads accordingly); the D23 auto placeholders
  "Player 1…6" persist in v1 until a future name-entry story lands on that
  surface. No v1 name entry, no name prompt at join (the D23/F1.2
  no-name-prompt posture is unchanged). Traces:
  [[us-f12.1-state-hash-self-heal]], [[us-f02.2-start-game]] (D23).

- **D31 — New admission outcome `refused-started` (user decision
  2026-10-25).** A player opening the invite link into a room whose game has
  already started cannot be given an active view (a fresh replica does not
  reconverge; durable resume is [[us-f01.3-reconnect-resume]]'s story).
  Instead of mislabelling them "room is full" (`refused-full`), F12.1 adds a
  distinct durable admission outcome **`refused-started`** with its **own v1
  English banner text** (extracted string — NFR-9 catalog-prep rule applies;
  no hard-coded text). `refused-full` semantics remain exactly as shipped
  ([[us-f01.2-join-room]]). Traces: [[us-f12.1-state-hash-self-heal]],
  [[business-requirements]] NFR-9.

- **D32 — Over-capacity admission: the newcomer is always refused (user
  decision 2026-10-25).** With lexicographic peer-id seat ordering (D29) a
  plain "eject the highest sorted id beyond position 6" rule could eject a
  seated member instead of the newcomer; the architect flagged that keeping
  the newcomer off requires a regime beyond bare id sorting. User answer:
  the **newcomer is always the refused party** — requirement in force, not
  the sorted-eject consequence. Required outcomes on an over-capacity join:
  (a) the refused joiner gets the `refused-full` outcome; (b) the refused
  joiner is **excluded from the seat ordering**, so seated members' numbers
  and the D24 initial-state derivation are **unaffected**; (c) every peer
  computes the same refusal. How incumbents distinguish a knocking peer from
  a seated one on the message surface (the admission protocol, e.g.
  incumbent-roster confirmation before renumbering) is the **architect's
  design decision**; the requirement fixes only the outcomes above. Traces:
  [[us-f12.1-state-hash-self-heal]], [[business-requirements]] FR-C1, FR-A1;
  supersedes the interim self-eject/dissolve posture of
  [[us-f01.2-join-room]] at the durable protocol layer.

- **D33 — Consistency feedback posture: v1 silent; minimal cues v2 (user
  decision 2026-10-25).** Three folded architect questions, one posture
  answer: (a) command intents rejected by the sequencer's engine on a race
  (e.g. two seats roll at the same instant) are **dropped silently and
  consistently on all peers** — no rejection toast or log entry in v1;
  (b) the transient `repairing` state is **player-invisible** unless it
  escalates to the F1 connection-failure state (NFR-6 minimal posture);
  (c) on unrepairable divergence peers **stay connected showing the F1
  connection-failure state** ([[us-f01.4-connection-retry]]) — no auto-leave;
  retry remains US-F1.4's story. *Minimal player-visible cues (rejection
  toast/log per UI-2 conventions; subtle repairing indicator) are recorded
  as a **v2 feature** — see [[f12-connection-robustness]].* *Recorded
  interim limitation (D26/D27 pattern):* until
  [[us-f12.2-sequencer-rotation]] rotation lands, a **sequencer tab closed
  mid-game blocks further rolls** for the remaining peers; accepted as a
  known v1 limitation, no recovery built now. Traces:
  [[us-f12.1-state-hash-self-heal]], [[business-requirements]] NFR-6, UI-2.

- **D34 — Version 2 Scope & Future Versions Backlog (user decision 2026-10-26).**
  Version 2 scope is confirmed around three pillars: (1) Russian UI Enablement
  ([[f15-localization]]); (2) Configurable House Rules & Toggles (Free Parking pot,
  double GO salary, decline auction skip, jail rent freeze); (3) Alternative Game
  Modes (Short Game, Time Limit Game). All other candidate proposals (same-room
  restart, custom player names, spectator mode, all-tabs persistence, AI bots,
  audio, chat, custom board editor, anti-cheat, dark mode) are cataloged into
  the future versions backlog in [[roadmap]] to serve as the planning pool for
  Version 3. Traces: [[roadmap]], [[features]].

- **D35 — Pay-£50 exit with insufficient cash: disabled control, never
  debt-led (user decision 2026-10-29).** Architect-raised gap in US-F7.4
  design: the story never fixed the sub-£50 posture for the "Pay £50 to leave
  Jail" control. User chose posture (a), the ba recommendation: a jailed player
  with less than £50 gets the Pay-£50 control **rendered disabled with the
  reason "not enough cash £50"** — the UI-14 disabled-with-reason rule, the
  same pattern as the Buy control. The UI never leads the player into debt via
  the pay exit in v1. The engine keeps its internal release-then-escalate guard
  (release from jail, escalate the £50 into the settlement/insolvency
  machinery) purely as **defense-in-depth**; no user flow is expected to reach
  it. Posture (b) (enabled button, immediate release + escalated debt) was
  offered and declined. Traces: [[us-f07.4-jail-exit-options]],
  [[business-requirements]] UI-14, FR-I3.

- **D36 — Unpayable auto-fine sequencing confirmed (user decision
  2026-10-29).** Architect asked confirmation of the FR-I4 flow when the
  automatic £50 fine after the third consecutive failed jail roll cannot be
  paid (cash < £50). All four points **confirmed as stated**: (1) the player is
  **released from Jail anyway** — D13 blocks further rolls only while the fine
  debt stays open — and the token moves immediately by that third roll; (2) the
  fine is **withheld in full** — no partial debit, balance stays ≥ 0; (3) the
  destination space resolves (rent/buy/etc.) **only after** the fine debt is
  settled or bankruptcy completes; (4) any **GO salary earned crossing GO by
  that roll is retained** even if the player goes insolvent on the fine.
  Traces: [[us-f07.5-auto-fine-after-three-turns]],
  [[business-requirements]] FR-I4, [[decisions]] D13.

- **D37 — FR-L4(b) canonical lift charge: one amount + 20% charge (user
  decision 2026-10-30).** Architect-raised during the F9.3/F10.3 co-delivery
  design: FR-L4(b) wording ("a further additional 10% when later lifting") and
  FR-M3's "lift = paying off the amount; plus the additional 10%" read as a
  20%-total-interest model, while the co-delivered stories state "lift costs
  amount + 20% in total". User confirmed the **story-in-force model**: under
  (b) the transfer-time payment is only the first interest instalment —
  `round(m × 0.1)` — charged now, and the later lift is **one canonical charge
  of `round(m × 1.2)`** (mortgage amount + 20%), rounded once from the printed
  mortgage value. Total variant interest is **30% of the amount**, i.e. the
  extra 10% deliberately stacks on top of the normal FR-L2 lift; the two
  instalments are never reconciled as split sums (£175 mortgage: £18 now,
  £210 at lift — the split `round(m×1.1) + round(m×0.1) = £211` total is not a
  rule). Rounding follows the per-charge rule already in force for FR-L2
  lifts (`round(m × 1.1)`, £75 → £83, £175 → £193; see
  [[us-f10.2-lift-mortgage]] and the mortgage-rules domain note). The same
  canonical charge applies whenever a (b) variant is inherited via bankruptcy
  ([[us-f11.4-bankruptcy-to-player]]) — the marker belongs to the mortgage
  state, not to who received it. Traces: [[business-requirements]] FR-L4,
  [[us-f10.3-mortgaged-transfer-l4]], [[us-f09.3-mortgaged-transfer-l4]].

- **D38 — FR-L4 interest recipient is the Bank (ba derived 2026-10-30,
  wiki-based).** FR-L4's "+ 10% / + 20%" never names a recipient; FR-A2 fixes
  the Bank as the collector of all mortgage-process money, FR-M3's creditor
  sentence ("the creditor immediately pays the 10% interest") works only
  against the Bank (the bankrupt debtor cannot receive it), and the identical
  FR-L2 lift figure is charged player→Bank in [[us-f10.2-lift-mortgage]]
  (Done, manual check passed). **Ruling:** in every FR-L4 transfer — both
  (a) and (b), both trade directions and the FR-M3 creditor path — the
  interest reaches the **Bank** (`chargePlayerToBank`); only the agreed price
  reaches the seller. The user may override this derived ruling if intended
  otherwise; no prior [[decisions]] entry covered the recipient. Traces:
  [[business-requirements]] FR-A2, FR-L2, FR-L4.

- **D39 — Both-direction mortgaged trades: per-buyer independence (user
  decision 2026-10-30).** A trade may contain mortgaged deeds in **both**
  directions. Each buyer of a mortgaged deed makes their own independent
  FR-L4 (a)/(b) choice: the **recipient at accept**, the **initiator at
  confirm**. The composer therefore allows such trades (no refusal posture);
  testing coverage must include a two-way mortgaged trade. Traces:
  [[business-requirements]] FR-L4, UI-3.

- **D40 — FR-L4 choice is one batch choice per buyer per trade (user
  decision 2026-10-30).** When one buyer receives several mortgaged deeds in
  the same trade, a **single (a)/(b) choice (per trade direction) covers every
  mortgaged deed that buyer receives**; each chosen-(b) deed is still recorded
  and marked individually. Separate per-deed choices are not offered. This
  matches what the composer prompt naturally supports. Traces:
  [[business-requirements]] FR-L4, UI-3.

- **D41 — Stale-mortgage race between accept and confirm refuses the
  confirmation (user decision 2026-10-30).** If the mortgage state of any
  traded deed changes between the recipient's accept and the initiator's
  confirm (e.g. the owner lifts per the D17 any-time whitelist), the
  confirmation is **refused** as `mortgage-state-changed`; both parties must
  re-compose the offer against the deed's new state. The executed pricing is
  never silently re-based on a post-negotiation state, and no balances move.
  Traces: [[business-requirements]] FR-L4, UI-3, D17.

- **D42 — Bank-debt escalation posture and bankruptcy boundary (2026-11-03).**
  1. Escalated debts owed to the Bank (`creditor === 'bank'`, e.g. taxes, auto-fine)
  auto-open the insolvency wizard (UI-8) directly; property proposals cannot be
  negotiated with the Bank (FR-N1, FR-K4). Player debts open the settlement dialog
  (UI-5) with a switch to the insolvency wizard.
  2. Declaring bankruptcy validates `forced-sale value < debt` (D15), sets
  `debtor.bankrupt = true`, logs the D15 valuation, and clears the debt flow.
  Post-declaration Bank deed auctions are owned by US-F11.3 and player creditor
  asset transfer (with 10% mortgage fee and lift choice) is owned by US-F11.4.
  Traces: [[us-f11.2-insolvency-wizard]], [[us-f11.3-bankruptcy-to-bank]],
  [[us-f11.4-bankruptcy-to-player]], UI-8, FR-M1, D13, D15.

- **D43 — UI Ergonomics & Responsive Board Overhaul v1.1 design specifications (2026-11-08).**
  1. *Primary purchase flow:* when the active player lands on an unowned property, the center mint stage Title Deed card with inline "Buy" and "Decline" buttons is the primary purchase flow. `GameEventsService` suppresses auto-opening the modal `<app-buy-offer>` dialog; the top-layer modal overlay remains solely as an accessible fallback.
  2. *Station and Utility mini color pips:* Stations use Dark Slate/Charcoal (`#3D4A41`), Utilities use Warm Bronze/Amber (`#B45309`), harmonizing with the "Paper / Warm Editorial" visual design system ([[adr-0003-visual-design-typography]]). Mortgaged deeds display a diagonal hatched pattern.
  3. *Active turn indicator dot:* the active turn dot (`#F59E0B`/`#EA580C`, 8px diameter) renders immediately preceding the active player's individual glyph/token mark in the collapsed players summary bar.
  4. *Deed list coexistence:* standalone `<app-deed-list>` is retired from `.hud-sidebar`, superseded by interactive mini color pips in the players accordion drawer and board space center-stage inspection.
  Traces: [[us-f13.11-app-shell-restructuring]], [[us-f13.12-centre-board-viewport]], [[us-f13.13-players-accordion-panel]], [[us-f13.14-elastic-action-feed]], [[us-f13.15-ergonomic-controls-bar]], UI-9, UI-10, UI-12, UI-13, UI-14.

- **D44 — Snackbar retirement, icon-only special tiles & right-column board alignment (user decision 2026-11-30).**
  1. *Snackbar/toast retirement (amends D16(3), UI-13):* ALL transient `<app-toasts />` snackbar notifications (both informational `rent`/`tax`/`card`/`salary`/`jail` and actionable `buy-offer`/`auction`/`trade`/`settlement`/`jail`/`insolvency` toasts) are removed completely. The persistent action feed (`<app-message-log />`), center mint stage, controls bar status/actions (including trade `Accept`/`Reject`), and automatic modal overlays (`auction`, `jail`, `settlement`, `insolvency`) provide all feedback without floating toast popups.
  2. *Icon-only special tiles (amends D16(2), UI-10):* Chance (`7`, `22`, `36`), Community Chest (`2`, `17`, `33`), Income Tax (`4`), Luxury Tax (`38`), Electric Company (`12`), and Waterworks (`28`) omit visible `.space__name` text and their grey `.space__band`, centering larger SVG icons instead. Electric Company (lightning) and Waterworks (water icon) use distinct icons; Income Tax and Luxury Tax use distinct tax icons and keep their printed amounts (`£200` / `£100`) visible on the tile. Localized `aria-label` and native hover `title` tooltips are retained (`NFR-9`). Stations (`5`, `15`, `25`, `35`) and Corners (`0`, `10`, `20`, `30`) keep their visible names.
  3. *Right-column board alignment (amends UI-10):* On the 13×13 board grid, right-column spaces `31–39` move from `col: 12` to `col: 13` (`BOARD_GRID`) as `1×1` tiles so all four perimeter sides align flush to the outer board border symmetrically with top (`row: 1`), left (`col: 1`), and bottom (`row: 13`).
  Traces: [[us-f13.16-board-ergonomics-toast-retirement]], [[business-requirements]] UI-10, UI-13, [[us-f13.2-board-token-animation]], [[us-f13.4-notifications-messages]].

- **D45 — Mobile modal fit, legible control labels & stable primary control slots (user decision 2026-11-30).**
  1. *Mobile modal width & overflow containment (amends UI-9):* All modal overlays (`<app-overlay-host>` children `Auction`, `BuyOffer`, `TradeOffer`, `Jail`, `Settlement`, `Insolvency`, plus standalone `DeedCard`, `BuildSellPanel`, `MortgageLiftPanel`, `WinnerModal`) enforce `box-sizing: border-box` and fit within `min(26rem, calc(100vw - 2.5rem))` (~320px on 360px screens) on mobile viewports (`≤959px`), removing redundant nested horizontal padding (`Jail`/`Settlement`/`Insolvency`) and fixing flex/input overflow (`min-width: 0` on Auction bid input alongside `+£10`/`+£50`).
  2. *Fixed two-row controls bar & non-jumping primary slots (amends D16(4), UI-9, UI-14, [[us-f13.3-state-controls-mapping]], [[us-f13.15-ergonomic-controls-bar]]):* `<app-controls-bar>` uses two fixed rows plus a constant-height contextual/status band so coordinates never shift on mobile or desktop:
     - **Row 1 (Primary Zone):** Fixed 2-slot geometry. **Slot 1** holds the single main turn action (`Roll` → `Roll again` → `Buy` on `buy-decision`, keeping center-stage inline `Buy`/`Decline` per D43 in parallel), and off-turn / auto-resolving / waiting states render a muted/disabled waiting label inside Slot 1's exact same box rather than collapsing it. **Slot 2** holds the paired decision (`Decline`, `Pay £50`, `Accept`, `Bid`, `Settlement`/`Accept`, `Close room`) or an empty reserved track.
     - **Row 2 (Management Row):** Fixed 3-column grid (`Build / Sell`, `Trade`, `Mortgage / Lift`) with compact mobile typography and controlled wrapping (`≥44px` touch targets) so multi-word titles like `"Mortgage / Lift"` fit completely without ellipsis truncation on 360px screens.
     - **Contextual / Status Strip:** Additional contextual actions (`Use GOOJF`, `Reject`, `Pass`, `Insolvency`, `Declare Bankruptcy`, `Counter`) and status/disabled-reason readouts render without changing Row 1 or Row 2 coordinates.
  3. *Build/Sell mobile button row, modal close-button focus outline & center HUD pill / mint stage (amended 2026-11-30):*
     - In `BuildSellPanel` on mobile (`≤959px`), `Build` and `Sell` buttons stay side-by-side on one row even when both are disabled with reason text underneath.
     - Suppress `:focus` / `:focus-visible` focus outline/border on all modal close `<button>` elements (`.overlay__close`, `.build-sell-card__close`, `.mortgage-lift-card__close`, `.winner-dialog__close`, `.deed__close`, `.close-button`, `.center-deed__close`) while keeping `aria-label` and `44px` hit targets.
     - Inside `.hud-pill` on the board center stage, `[D1][D2] = Sum` stays strictly single-row (`flex-wrap: nowrap; white-space: nowrap; flex-shrink: 0;`), and `.centre-well` uses `grid-area: 3 / 3 / span 9 / span 9; inset: 4%;` (expanding `.center-mint-stage` from `47.9%` to `63.7%` of `.board` inside the `9×9` well without overlapping or being clipped by `2×2` corners or perimeter tiles; amends [[us-f13.12-centre-board-viewport]]).
  Traces: [[us-f13.17-mobile-modals-stable-controls]], [[us-f13.3-state-controls-mapping]], [[us-f13.15-ergonomic-controls-bar]], [[us-f13.12-centre-board-viewport]], [[business-requirements]] UI-9, UI-10, UI-14.

Related open questions are tracked in [[business-requirements]] §10
(OQ1–OQ6 are all resolved as of 2026-10-19; assumption A1 confirmed as D15).
Note: decision D6 remains flagged "*ba proposal — confirm with user*" in its
log entry, but was addressed by orchestrator instruction on 2026-10-19 and is
treated as decided (see [[features]], open-questions register).
