import { describe, expect, it } from 'vitest';
import { BUILDING_STOCK, DICE_SPEC, GO_SALARY, START_CASH } from './board-data';
import { CARD_DECKS, type CardDeckId, type CardId } from './cards';

/** The banned board-game brand, assembled so this file may contain it (NFR-7). */
const BRAND = ['Mon', 'opoly'].join('');

const DECK_IDS: readonly CardDeckId[] = ['chance', 'chest'];

describe('CARD_DECKS (FR-B3, AC-3)', () => {
  it('holds exactly 16 cards per deck, ordinals 1–16 in order', () => {
    for (const deck of DECK_IDS) {
      const cards = CARD_DECKS[deck];
      expect(cards, deck).toHaveLength(16);
      expect(cards.filter((c) => c.deck !== deck), deck).toEqual([]);
      expect(
        cards.map((c) => c.id).every((id) => id.startsWith(`${deck}-`)),
        deck,
      ).toBe(true);
      for (let i = 0; i < 16; i++) {
        expect(cards[i].id, deck).toBe(`${deck}-${i + 1}`);
      }
    }
  });

  it('keeps every card id unique across both decks', () => {
    const all = DECK_IDS.flatMap((deck) => CARD_DECKS[deck].map((c) => c.id as CardId));
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(32);
  });

  it('carries exactly one Get-Out-Of-Jail-Free card per deck (canon)', () => {
    for (const deck of DECK_IDS) {
      const goojf = CARD_DECKS[deck].filter((c) => c.title.en === 'Get Out of Jail Free');
      expect(goojf, deck).toHaveLength(1);
      expect(goojf[0].text.en, deck).toContain('frees you from jail');
    }
  });

  it('carries exactly one street-repair card per deck with the canon amounts', () => {
    const chanceRepairs = CARD_DECKS.chance.filter((c) => c.title.en.includes('epair'));
    const chestRepairs = CARD_DECKS.chest.filter((c) => c.title.en.includes('epair'));
    expect(chanceRepairs).toHaveLength(1);
    expect(chestRepairs).toHaveLength(1);
    expect(chanceRepairs[0].text.en).toContain('£25');
    expect(chanceRepairs[0].text.en).toContain('£100');
    expect(chestRepairs[0].text.en).toContain('£40');
    expect(chestRepairs[0].text.en).toContain('£110');
  });
});

describe('card text posture (NFR-7/D22, AC-4)', () => {
  const ALL = DECK_IDS.flatMap((deck) => CARD_DECKS[deck]);

  it('is original prose: non-empty sentences, never the banned brand', () => {
    for (const card of ALL) {
      for (const slot of [card.title, card.text]) {
        expect(slot.en, card.id).toBeTruthy();
        expect(slot.en.length, card.id).toBeGreaterThan(5);
        expect(slot.en.toLowerCase(), card.id).not.toContain(BRAND.toLowerCase());
      }
      expect(card.text.en, card.id).toMatch(/[.!?]$/);
    }
  });
});

describe('bilingual card data (NFR-9/D20, AC-5)', () => {
  it('gives every card non-empty en and ru title/text (D22 fallback allowed)', () => {
    for (const deck of DECK_IDS) {
      for (const card of CARD_DECKS[deck]) {
        expect(card.title.en, `${card.id} title en`).toBeTruthy();
        expect(card.title.ru, `${card.id} title ru`).toBeTruthy();
        expect(card.text.en, `${card.id} text en`).toBeTruthy();
        expect(card.text.ru, `${card.id} text ru`).toBeTruthy();
      }
    }
  });

  it('keeps card title/text on the en first-pass ru fallback (D22)', () => {
    for (const deck of DECK_IDS) {
      for (const card of CARD_DECKS[deck]) {
        expect(card.title.ru, `${card.id} title`).toBe(card.title.en);
        expect(card.text.ru, `${card.id} text`).toBe(card.text.en);
      }
    }
  });
});

describe('equipment & start constants (FR-B3, AC-3 adjacent pin)', () => {
  it('pins building stock, dice, salary and start cash alongside the decks', () => {
    expect(BUILDING_STOCK).toEqual({ houses: 32, hotels: 12 });
    expect(DICE_SPEC).toEqual({ count: 2, sides: 6 });
    expect(GO_SALARY).toBe(200);
    expect(START_CASH).toBe(1500);
  });
});
