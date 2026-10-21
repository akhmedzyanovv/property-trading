# F15 — Localization: v1 i18n prep & ru UI (v2)

Cross-cutting localization feature: fixes the technical i18n approach and
makes v1 English-only-but-prepared per NFR-9/D20; the Russian UI is a v2
deliverable that this feature tracks but does not implement in v1.

Added 2026-10-21 (after D20; technical approach owned by the architect,
recorded in [[adr-0004-i18n-strategy]]).

Traces: [[business-requirements]] NFR-9, FR-B1 (£), NFR-2, NFR-7 ·
[[decisions]] D4, D19, D20 · [[adr-0004-i18n-strategy]] ·
[[f02-setup-first-turn]] US-F2.1 (bilingual static data),
[[f13-game-screen]] US-F13.3/US-F13.4 (string channels).

Related: [[f14-design-typography]] (Cyrillic font coverage),
[[f01-create-share-room]] (room UI strings), [[features]].

## US-F15.1 — v1 i18n prep: typed catalogs, structured engine output, bilingual plumbing
Trace: NFR-9, FR-B1, NFR-2, NFR-7, §5.1 UI-9–UI-14, [[decisions]] D19, D20, [[adr-0004-i18n-strategy]], [[f02-setup-first-turn]] US-F2.1, [[f13-game-screen]] US-F13.3, US-F13.4
Depends on: US-F2.1 ([[f02-setup-first-turn]]) — localized data shape authored there
Status: Ready

Purpose: make "no hard-coded UI text" true and enforceable in v1 without
touching engine logic: presentation-exclusive locale handling through typed
catalogs, and rechannel the domain read models' English strings into typed
ids/payloads so the engine is locale-agnostic by construction (NFR-2). No
behaviour change: the US-F13.3 state→controls mapping and US-F13.4 log
semantics stay normative — only the transport channel changes.

Acceptance criteria:
- [ ] `src/app/i18n/` provides `messages.en.ts` (typed `MessageId` union), a signal-based `TranslateService` with `DEFAULT_LOCALE = 'en'`; `messages.ru.ts` is absent in v1 and its absence breaks nothing (en fallback).
- [ ] No user-facing hard-coded strings remain in `src/app` presentation templates/classes — control labels, reasons/status, toasts, deed-card field labels, room/trade/settlement/jail/insolvency/winner UI all render through the catalog (except the `APP_TITLE` constant, identical in both locales).
- [ ] `src/domain` read models emit no UI prose: `LogEntry` carries discriminated payloads per `LogKind` (no `text`); controls mapping emits `ReasonCode`/`{ code, params? }` status (no `label`); deed-list group headings are presentation-mapped. Plain-Node engine test suite passes (`npm run test:unit`, NFR-2).
- [ ] US-F13.3 mapping semantics verified by id-keyed tests, identical state/availability to the current table.
- [ ] Board/deed/deck rendering selects `names: {en, ru}` from the US-F2.1 data by current locale with en fallback; the D19 en set renders exactly as today.
- [ ] One `formatGBP` helper (fixed `en-GB` digits, £ sign — FR-B1) replaces all per-component currency formatting across locales.
- [ ] No new npm dependency, no `angular.json` locale configuration, single production build.
- [ ] Standing rule from this story onward: new user-facing strings may only enter via the catalog (applies to all later stories).

## Deferred to v2 — not authored, not in v1 waves

### F15.2 — Russian UI enablement (v2)
Purpose: ship the ru locale: author `messages.ru.ts` (catalog parity test `keys(messages.ru) ⊇ keys(messages.en)`), quality-pass the ru static-data names from D19/D20 (ru prose is user-authored per D22), add locale selection per D21 (auto-detect + persistent manual override) feeding the `locale` signal, and resolve the Fraunces-Cyrillic display decision ([[adr-0004-i18n-strategy]] item 6; note [[adr-0003-visual-design-typography]]). Out of v1 scope by D20. Depends on: US-F15.1 (this page).
