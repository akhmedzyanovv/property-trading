# F15 — Localization: v1 i18n prep & ru UI (v2)

Cross-cutting localization feature: fixes the technical i18n approach and
makes v1 English-only-but-prepared per NFR-9/D20; the Russian UI is a v2
deliverable that this feature tracks but does not implement in v1.

Added 2026-10-21 (after D20; technical approach owned by the architect,
recorded in [[adr-0004-i18n-strategy]]).

Traces: [[business-requirements]] NFR-9, FR-B1 (£), NFR-2, NFR-7 ·
[[decisions]] D4, D19, D20 · [[adr-0004-i18n-strategy]] ·
[[us-f02.1-board-domain-data]] (bilingual static data) ·
[[us-f13.3-state-controls-mapping]] / [[us-f13.4-notifications-messages]]
(string channels).

Related: [[f14-design-typography]] (Cyrillic font coverage),
[[f01-create-share-room]] (room UI strings), [[features]].

**Cross-story context:** the whole v1 deliverable is one story —
[[us-f15.1-i18n-prep-typed-catalogs]] — because the mechanism only works as a
whole: one typed catalog, a signal-based `TranslateService` pinned to `en`, and
domain read models that emit ids/payloads instead of English sentences. It
consumes the bilingual data shape authored in
[[us-f02.1-board-domain-data]] and restructures — without changing the semantics of — the string
channels of [[us-f13.3-state-controls-mapping]] and
[[us-f13.4-notifications-messages]]. After it lands, the standing rule applies:
new user-facing strings enter only through the catalog. Everything ru-side
(second catalog, locale selection per D21, user-authored ru prose per D22,
Fraunces Cyrillic display decision) is v2 and owned by the deferred F15.2
bullet below.

## Stories

One file per story under `wiki/features/stories/`.

| Story | Behaviour | Status | Manual check |
|---|---|---|---|
| [[us-f15.1-i18n-prep-typed-catalogs\|US-F15.1]] | Typed `messages.en.ts` catalog + `TranslateService` (`DEFAULT_LOCALE = 'en'`, no `messages.ru.ts`); no hard-coded UI strings; domain read models emit `LogKind` payloads / `ReasonCode` instead of prose; locale-ready board/deed/deck names with en fallback; one `formatGBP`; no new dependency, single build | Done (reviewed 2026-10-25) | passed 2026-10-25 |

## Deferred to v2 — not authored, not in v1 waves

### F15.2 — Russian UI enablement (v2)
Purpose: ship the ru locale: author `messages.ru.ts` (catalog parity test `keys(messages.ru) ⊇ keys(messages.en)`), quality-pass the ru static-data names from D19/D20 (ru prose is user-authored per D22), add locale selection per D21 (auto-detect + persistent manual override) feeding the `locale` signal, and resolve the Fraunces-Cyrillic display decision ([[adr-0004-i18n-strategy]] item 6; note [[adr-0003-visual-design-typography]]). Out of v1 scope by D20. Depends on: US-F15.1 ([[us-f15.1-i18n-prep-typed-catalogs]]).
