/**
 * Bilingual static-data shape (NFR-9, D20, [[adr-0004-i18n-strategy]] item 4):
 * every user-facing string in domain data carries an `en` and a `ru` slot
 * from day one. Pure data types only — the engine stays locale-agnostic
 * (NFR-2); presentation selects the slot (en-only v1, en fallback until the
 * ru copies land per D22).
 */

/** Supported UI locales (D20): exactly en + ru. */
export type LocaleCode = 'en' | 'ru';

/** A string authored in both locales; slots may temporarily hold fallbacks. */
export interface LocalizedText {
  readonly en: string;
  readonly ru: string;
}

/**
 * First-pass bilingual value — same string in both slots: for D19 brands that
 * are identical across locales, or as the D22 en fallback until the user's
 * authored ru copy lands.
 */
export const same = (both: string): LocalizedText => ({ en: both, ru: both });
