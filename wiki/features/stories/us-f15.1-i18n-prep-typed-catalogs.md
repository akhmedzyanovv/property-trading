# US-F15.1 — v1 i18n prep: typed catalogs, structured engine output, bilingual plumbing

**Feature:** [[f15-localization]] · **Traces:** NFR-9, FR-B1, NFR-2, NFR-7, §5.1 UI-9–UI-14, [[decisions]] D19, D20, [[adr-0004-i18n-strategy]], [[us-f02.1-board-domain-data]], [[us-f13.3-state-controls-mapping]], [[us-f13.4-notifications-messages]]
**Depends on:** [[us-f02.1-board-domain-data]] — localized data shape authored there
**Status:** Done (reviewed 2026-10-25) · **Manual check:** passed 2026-10-25

**Purpose: make "no hard-coded UI text" true and enforceable in v1 without
touching engine logic:** presentation-exclusive locale handling through typed
catalogs, and rechannel the domain read models' English strings into typed
ids/payloads so the engine is locale-agnostic by construction (NFR-2). No
behaviour change: the US-F13.3 state→controls mapping and US-F13.4 log
semantics stay normative — only the transport channel changes.

**As a** player
**I want** every word and figure the app shows me to come from one English
catalog and one fixed £ formatter, with the board's names read from
locale-ready data
**so that** the interface can be fully translated later without touching the
rules engine or changing what any screen does.

**Context for the architect:** the approach is fixed by
[[adr-0004-i18n-strategy]] (runtime catalogs, not build-time
`$localize`/locale builds). Scope boundaries the implementation must respect:
`src/domain/`, `src/application/` and `src/infrastructure/` stay free of
locale identifiers, catalogs and translation calls; `AppLocale`/`LocalizedText`
live in `src/app/i18n/` and the domain data shape respectively. v1 pins
`DEFAULT_LOCALE = 'en'`: no browser detection, no switch UI, no locale in URLs
or the command log (v2 = D21). The two string channels already normative
elsewhere are [[us-f13.3-state-controls-mapping]] (`ControlId`, `ReasonCode`,
`{ code, params? }`) and [[us-f13.4-notifications-messages]]
(`LogKind`-discriminated payloads) — this story changes only how they are
rendered, never which state offers which control or what is logged.

**Acceptance criteria:**
- [x] `src/app/i18n/` provides `messages.en.ts` (typed `MessageId` union), a
  signal-based `TranslateService` with `DEFAULT_LOCALE = 'en'`;
  `messages.ru.ts` is absent in v1 and its absence breaks nothing (en
  fallback).
- [x] No user-facing hard-coded strings remain in `src/app` presentation
  templates/classes — control labels, reasons/status, toasts, deed-card field
  labels, room/trade/settlement/jail/insolvency/winner UI all render through
  the catalog (except the `APP_TITLE` constant, identical in both locales).
- [x] `src/domain` read models emit no UI prose: `LogEntry` carries
  discriminated payloads per `LogKind` (no `text`); controls mapping emits
  `ReasonCode`/`{ code, params? }` status (no `label`); deed-list group
  headings are presentation-mapped. Plain-Node engine test suite passes
  (`npm run test:unit`, NFR-2).
- [x] US-F13.3 mapping semantics verified by id-keyed tests, identical
  state/availability to the current table.
- [x] Board/deed/deck rendering selects `names: {en, ru}` from the US-F2.1
  data by current locale with en fallback; the D19 en set renders exactly as
  today.
- [x] One `formatGBP` helper (fixed `en-GB` digits, £ sign — FR-B1) replaces
  all per-component currency formatting across locales.
- [x] No new npm dependency, no `angular.json` locale configuration, single
  production build.
- [x] Standing rule from this story onward: new user-facing strings may only
  enter via the catalog (applies to all later stories).

**Testing use cases:**

### TC-F15.1.1 — Every surface renders complete catalog text with one £ format (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a way to
reach every surface: room entry, lobby, game screen (roster, log, toasts,
controls, deed card), buy offer, auction, trade, settlement, jail turn,
insolvency, winner screen; DevTools network panel
**Preconditions:** both tabs on the game screen, `messages.ru.ts` absent in the
build; note a cash amount and a deed price.
**Steps:**
1. (2 tabs) Walk every surface listed above → all text renders in complete
   English: no blank labels, no raw ids (e.g. `waiting-for-roll`), no
   placeholder tokens and no `undefined` anywhere (AC-2).
2. Read the control reasons and statuses on both tabs → they are readable
   sentences naming the waiting player/situation, not codes (AC-3, AC-4).
3. Check every money figure (roster, deed, auction/buy, log, toast) → all use
   the same £ format with `en-GB` digit grouping and no locale-dependent
   separators (AC-6).
4. Open the log and a toast → amounts and participant names are formatted from
   payload data (no sentence fragments with missing values) (AC-3, AC-6).
5. Reload both tabs and repeat steps 1–3 → identical text with no error from
   the missing `messages.ru.ts` (AC-1).
6. Ask the developer (test rig) to change one catalog entry and rebuild →
   the changed wording appears on that surface, proving the string came from
   the catalog (AC-2).
**Expected:** the whole UI is English by data, not by scattered literals, and
every figure has one identical format.
**Proves:** AC-1, AC-2, AC-3, AC-6; NFR-9, FR-B1, [[adr-0004-i18n-strategy]]
items 1–3, 5.
**Status:** passed 2026-10-25

### TC-F15.1.2 — Board, deed and deck names come from the locale-ready data (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with the
D19 named board set seeded; a deed card and a card draw reachable
**Preconditions:** both tabs on the game screen; the en name set of the D19
board is known.
**Steps:**
1. (2 tabs) Read the board spaces → all names match the D19 en set exactly as
   they did before the change (AC-5).
2. Open a deed card and the side-panel deed list → headings and property names
   come out as the same en names, grouped as before (AC-5).
3. Draw a Chance/Community Chest card → its title and text render from the
   data model (en copy), unchanged in wording (AC-5).
4. Compare both tabs → identical names on every surface (AC-5).
**Expected:** board content is data-driven and locale-ready while rendering
exactly today's English set — no visual or naming drift.
**Proves:** AC-5; NFR-9, D19, D20, [[adr-0004-i18n-strategy]] item 4.
**Status:** passed 2026-10-25

**Resolutions / notes:**
- *Coverage note — the remaining criteria are structural/automated:* AC-1
  (catalog file + `MessageId` union + `TranslateService` with
  `DEFAULT_LOCALE = 'en'`, absence of `messages.ru.ts` harmless), AC-3
  (no prose in `src/domain` read models, engine suite green via
  `npm run test:unit`), AC-4 (id-keyed mapping tests), AC-7 (no new
  dependency, no locale build configuration, one production build) and AC-8
  (the standing catalog-only rule) are proven by types, tests and build
  inspection — a human journey cannot observe them. The user-visible
  consequence is covered by TC-F15.1.1/TC-F15.1.2.
- *Scope:* v2 items (ru catalog, locale detection/switch per D21, Fraunces
  Cyrillic decision, parity test) are deferred and recorded on
  [[f15-localization]]; ru prose is user-authored per [[decisions]] D22.
