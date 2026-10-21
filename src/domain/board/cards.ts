import { same, type LocalizedText } from '../localized-text';

/**
 * Fixed Chance / Community Chest decks of US-F2.1 (FR-B3, D5/D20/D22): the
 * classic 16 + 16 composition — user-confirmed canon 2026-10-21 (see
 * [[f02-setup-first-turn]] US-F2.1) — with every text and title
 * rule-paraphrased in our own words (NFR-7). Card text carries the en value
 * in both locale slots as the D22 first-pass fallback until the user's
 * authored ru prose lands. NO effect modelling here — F6 owns that.
 */

/** Which of the two fixed decks a card belongs to. */
export type CardDeckId = 'chance' | 'chest';

/** Stable card ordinal within a deck (1–16). */
export type CardNumber =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  | 10 | 11 | 12 | 13 | 14 | 15 | 16;

/** Stable unique card id: deck prefix + ordinal (NFR-2 — no runtime ids). */
export type CardId = `chance-${CardNumber}` | `chest-${CardNumber}`;

/** One static card of a fixed deck. */
export interface GameCard {
  readonly id: CardId;
  readonly deck: CardDeckId;
  /** Short denomination of the card, authored in both locales per D20. */
  readonly title: LocalizedText;
  /** Paraphrased rule instruction, en in both slots until the user's ru copy. */
  readonly text: LocalizedText;
}

type Deck = CardDeckId;
const card = (deck: Deck, ordinal: CardNumber, title: string, text: string): GameCard => ({
  id: `${deck}-${ordinal}` as CardId,
  deck,
  title: same(title),
  text: same(text),
});

/** The chance deck: classic 16, canon composition (one GOOJF, one repair £25/£100). */
const CHANCE: readonly GameCard[] = [
  card('chance', 1, 'Head to GO', 'Move directly to GO and collect your £200 salary.'),
  card('chance', 2, 'Head to Vkusno & tochka', 'Move your token directly to Vkusno & tochka.'),
  card('chance', 3, 'Head to Canyon', 'Move your token directly to Canyon.'),
  card(
    'chance',
    4,
    'Nearest utility',
    'Move to the nearest utility. If it is unowned you may buy it from the Bank; otherwise pay its owner ten times the amount you rolled.',
  ),
  card(
    'chance',
    5,
    'Nearest station',
    'Move to the nearest railway station. If it is unowned you may buy it from the Bank; otherwise pay its owner double the rent due.',
  ),
  card('chance', 6, 'Bank dividend', 'The Bank pays you a dividend of £50.'),
  card(
    'chance',
    7,
    'Get Out of Jail Free',
    'Keep this card. It frees you from jail, and you may hold it, sell it or trade it until you use it.',
  ),
  card('chance', 8, 'Back three', 'Move your token back three spaces.'),
  card('chance', 9, 'Go to Jail', 'Go straight to Jail. Do not collect the GO salary on this move.'),
  card(
    'chance',
    10,
    'General repairs',
    'Repair work falls due: pay £25 for every house and £100 for every hotel you own.',
  ),
  card('chance', 11, 'Speeding fine', 'A speeding charge: pay the Bank a £15 fine.'),
  card('chance', 12, 'Trip to Baltiysky', 'Travel directly to Baltiysky railway station.'),
  card('chance', 13, 'Stroll to Apple', 'Take a stroll to Apple at the top of the board.'),
  card(
    'chance',
    14,
    'Elected chair',
    'The players elect you chair of the board: pay each of them £50.',
  ),
  card('chance', 15, 'Building loan', 'Your building loan matures: collect £150 from the Bank.'),
  card('chance', 16, 'Competition prize', 'You win a competition prize: collect £100 from the Bank.'),
];

/** The community-chest deck: classic 16 (one GOOJF, one repair £40/£110). */
const CHEST: readonly GameCard[] = [
  card('chest', 1, 'Head to GO', 'Move directly to GO and collect your £200 salary.'),
  card('chest', 2, 'Bank refund', 'A bank error works in your favour: collect £200.'),
  card('chest', 3, "Doctor's bill", 'Settle your doctor’s fees: pay the Bank £50.'),
  card('chest', 4, 'Stock sale', 'You profit from the sale of some stock: collect £50 from the Bank.'),
  card(
    'chest',
    5,
    'Get Out of Jail Free',
    'Keep this card. It frees you from jail, and you may hold it, sell it or trade it until you use it.',
  ),
  card('chest', 6, 'Go to Jail', 'Go straight to Jail. Do not collect the GO salary on this move.'),
  card('chest', 7, 'Holiday fund', 'Your holiday fund has matured: collect £100.'),
  card('chest', 8, 'Tax refund', 'The Bank refunds you £20 of tax.'),
  card('chest', 9, 'Birthday', 'It is your birthday: every other player pays you £10.'),
  card('chest', 10, 'Insurance payout', 'Your life insurance matures: collect £100.'),
  card('chest', 11, 'Hospital bill', 'Pay the hospital a £100 fee.'),
  card('chest', 12, 'School bill', 'Pay the school a £50 fee.'),
  card('chest', 13, 'Consultancy fee', 'A consultancy fee is paid to you: collect £25.'),
  card(
    'chest',
    14,
    'Street repairs',
    'Street works fall due: pay £40 for every house and £110 for every hotel you own.',
  ),
  card('chest', 15, 'Beauty contest', 'You take second prize in a beauty contest: collect £10.'),
  card('chest', 16, 'Inheritance', 'You inherit £100.'),
];

/** The two fixed decks (FR-B3): 16 cards each in canon composition. */
export const CARD_DECKS: Readonly<Record<CardDeckId, readonly GameCard[]>> = {
  chance: CHANCE,
  chest: CHEST,
};
