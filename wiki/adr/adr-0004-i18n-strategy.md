# ADR-0004: i18n strategy — runtime translation catalogs & locale-agnostic engine output

**Status:** Accepted (2026-10-21)
**Date:** 2026-10-21
**Context:** Decisions [[decisions]] D20 and [[business-requirements]] §6
NFR-9 fixed the requirement scope — exactly two locales (en + ru); v1 is
English-only but *prepared* (all user-facing strings extracted, locale-ready
static data, £ per FR-B1 unchanged across locales), and the Russian UI ships
in v2 — while the *technical means* was explicitly left to the architect.
Three structural facts in `src/` constrain the choice: the engine and its
read models are framework-free pure TS (NFR-2,
[[adr-0002-project-structure]]); several domain read models
(`game/view/controls-mapping.ts`, `game/view/deed-view.ts`,
`game/log-entry.ts`) currently emit **English strings** consumed verbatim by
presentation — which Angular-template-focused build-time i18n cannot extract
and which is at odds with the locale-agnostic engine; and room peers may
prefer different languages, making locale a per-device property, not a
per-deployment one. Related: [[adr-0001-network-architecture]],
[[adr-0003-visual-design-typography]] (font/locale interplay),
[[f02-setup-first-turn]] (bilingual static data AC),
[[f13-game-screen]] (message surfaces).

## Decision

1. **Runtime translation catalogs, not build-time `$localize`/locale
   builds.** One typed catalog per locale in presentation —
   `src/app/i18n/messages.en.ts` (source of truth for the `MessageId` union)
   and `messages.ru.ts` (authored in v2, typed `Record<MessageId, string>`)
   — consumed through a signal-based `TranslateService`
   (`src/app/i18n/translate.service.ts`) exposing a `locale` signal and
   `t(id, params?)`. v1 pins `DEFAULT_LOCALE = 'en'`: no browser detection,
   no switch UI, no locale in URLs or the command log. Rejected: Angular
   build-time i18n — one build ships one locale (v2 would need dual
   deployments or a build picker), `ng extract-i18n` cannot see strings
   produced in pure-TS domain code (a second mechanism would be needed
   anyway), and `$localize` yields no benefit for an en-only v1. No
   `@angular/localize` dependency and no `i18n`/`localize` build
   configurations are added.
2. **Locale-awareness is a presentation concern only.** `src/domain/`,
   `src/application/` and `src/infrastructure/` contain no locale
   identifiers, catalogs or translation calls; the `AppLocale`/`LocalizedText`
   concepts live in `src/app/i18n/` and domain *data shape* respectively
   (item 4). No Application port is introduced — no non-presentation
   consumer exists today; add one only if such a consumer appears.
3. **Engine and read models emit structure, not sentences.** Every
   user-visible text channel in the domain read models becomes a typed
   discriminator so hard-coding prose is structurally impossible, and the
   `Record<MessageId, string>` (or `ReasonCode`→catalog) typing is compiled
   in:
   - `log-entry.ts`: `text: string` is replaced by a discriminated `payload`
     per `LogKind` (e.g. `'rent'` → `{ payerId, ownerId, amount }`); the
     message-log and toasts format payloads from the catalog
     ([[us-f13.4-notifications-messages]] semantics unchanged).
   - `controls-mapping.ts`: `ControlView.label` is dropped (labels map from
     the stable `ControlId` in the catalog); `reason` becomes a
     `ReasonCode` (e.g. `waiting-for-roll`, `auction-in-progress`,
     `debt-resolution`) with name/amount params; `status` becomes a
     `{ code, params? }` view. The US-F13.3 mapping table stays normative —
     same states, same controls, same availability.
   - `deed-view.ts`: `DeedListGroup.label` is removed; the component maps
     `DeedListGroupId` → catalog heading (`Stations & Utilities` is UI
     chrome, not board data).
   Presentation components render text only via the catalog and select
   localized *data* names by the current locale with an **en fallback**
   (missing `ru` copy renders the en value — robustness rule standing until
   v2 completes the ru data set).
4. **Static data carries both locales inline (D20), in the same data files.**
   `BoardSpace.name: string` becomes `names: LocalizedText` where
   `type LocalizedText = { readonly en: string; readonly ru: string }` (pure
   data shape, `src/domain/`); the same shape applies to card titles/text and
   per the US-F2.1 acceptance criteria (authored there, incl. the D19 ru
   station/utility names). UI-chrome strings (deed-card field labels,
   control/reason/status copies, room UI, toasts) live in the catalog, never
   in domain data.
5. **£ / number formatting is fixed and locale-independent (FR-B1).** A
   single presentation helper `formatGBP(amount)` renders
   `en-GB`-style digit grouping with the `£` sign regardless of UI locale;
   it replaces the three duplicated `£${…toLocaleString('en-GB')}` sites
   (deed-card, roster, side-panel). Cyrillic ru copy wraps fixed-`£`
   figures; no per-locale currency/number formatting.
6. **Typography posture for v2 (recorded early).** Inter and IBM Plex Mono
   ship Cyrillic subsets via `@fontsource`; **Fraunces has no Cyrillic
   coverage**, so v2 must decide a display fallback (stack fallback or a
   ru-specific display face — a per-locale token override in `styles.css`,
   e.g. `:root[lang=ru]`, is compatible with
   [[adr-0003-visual-design-typography]]) before F15.2 ships. Nothing
   changes for en in v1.
7. **v2 shape (fixed now so v1 prep heads to it, not authored/v1-tracked):**
   the ru work is exactly — author `messages.ru.ts` and the ru static-data
   values' quality pass, add locale detection/switch input exposing the
   `locale` signal, the Fraunces display decision (item 6), and a
   catalog-parity test (`keys(messages.ru) ⊇ keys(messages.en)`).

## Consequences

**Positives:** per-device locale fits mixed-language rooms and keeps the
engine replayable without stored prose (NFR-2/3 — log text is formatted at
render, so a replayed session can render in any locale); typed ids make
missing translations compile-time-visible; one build for both locales,
small runtime cost (static record lookups); extraction is a
single consistent mechanism covering templates *and* engine-derived
text; no new dependencies or build configurations.

**Negatives / accepted trade-offs:** no automatically extracted template
coverage (`ng extract-i18n`) — extraction correctness rests on typing plus
review, mitigated by the `MessageId`/`ReasonCode` structural rule; catalogs
are a manual sync surface between en and ru (guarded by the v2 parity test);
control labels leave the domain read models, so binding tests for
[[us-f13.3-state-controls-mapping]] must key off ids/availability — semantics
remain identical, test wording changes once (F15.1).

Deferred with owner: none for v1 — the F15.1 story ships the whole
mechanism; v2 items (ru catalog, detection/switch, Fraunces fallback) are
out of v1 scope by D20 and owned by candidate feature F15.2 (locale
selection per D21: auto-detect + manual override).

## Traceability

Implements NFR-9 ([[business-requirements]] §6, [[decisions]] D20): v1
extraction/no-hard-coded-string and locale-ready static data are enforceable
by types, not convention; NFR-2 preserved (engine stays framework-free and
locale-agnostic, plain-Node testable); FR-B1 £ posture unchanged;
NFR-7 paraphrase/IP posture applies to ru copies too (D19/D20). Affects the
string channels of [[us-f13.3-state-controls-mapping]]/[[us-f13.4-notifications-messages]] (semantics
unchanged, channel restructured) and consumes the bilingual data authorized
by [[us-f02.1-board-domain-data]]. Recorded as feature F15 in
[[features]] (F15.1 v1 prep in v1 waves; F15.2 ru UI = v2).
