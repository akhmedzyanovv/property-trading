import { Injectable, signal } from '@angular/core';
import type { LocalizedText } from '../../domain/localized-text';
import { MESSAGES_EN, type MessageId } from './messages.en';

export type AppLocale = 'en' | 'ru';
export const DEFAULT_LOCALE: AppLocale = 'en';

@Injectable({ providedIn: 'root' })
export class TranslateService {
  readonly locale = signal<AppLocale>(DEFAULT_LOCALE);

  /**
   * Translates a message id with optional named parameter replacements.
   * - Fallback to English if a key is missing from a secondary catalog.
   * - Unmatched `{param}` placeholders remain intact.
   * - Numeric 0 and empty strings format properly.
   * - Unknown message id falls back to returning the key.
   */
  t(id: MessageId, params?: Record<string, string | number>): string {
    const catalog = this.getCatalog(this.locale());
    const template = catalog[id] ?? MESSAGES_EN[id] ?? id;
    if (!params) return template;

    return template.replace(/\{(\w+)\}/g, (match, key) => {
      if (key in params) {
        const val = params[key];
        return val !== undefined && val !== null ? String(val) : match;
      }
      return match;
    });
  }

  /**
   * Selects the localized string from domain static data (`names: LocalizedText`)
   * using the active locale, with guaranteed fallback to English (D20, D22).
   */
  select(text: LocalizedText | undefined | null): string {
    if (!text) return '';
    const loc = this.locale();
    const candidate = text[loc];
    return candidate !== undefined && candidate !== '' ? candidate : text.en;
  }

  private getCatalog(locale: AppLocale): Partial<Record<MessageId, string>> {
    // In v1, messages.ru is absent and falls back to en (D2)
    return locale === 'ru' ? MESSAGES_EN : MESSAGES_EN;
  }
}
