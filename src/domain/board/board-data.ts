import type { BoardSpace, SpaceId } from './space';
import type { ColourGroupId } from './colour-group';
import type { SiteDeed, StationDeed, TitleDeed, UtilityDeed } from './title-deed';
import { same } from '../localized-text';

/**
 * The fixed board set of US-F2.1 (FR-B1–B3, D5/D19/D20/D22): canonical
 * money values — user-confirmed 2026-10-21 (see
 * [[f02-setup-first-turn]] US-F2.1) — plus the D19 named board set authored
 * bilingually per NFR-9/D20. Names are pure static-data content; the D19/D22
 * ru prose posture holds (en value in both slots until the user's ru copy
 * lands for neutral spaces and card text).
 */

/** Salary collected when passing GO (£, FR-B3). */
export const GO_SALARY = 200;

/** Starting cash for every player (£). */
export const START_CASH = 1500;

/** Building stock the system Bank starts with (FR-B3). */
export const BUILDING_STOCK = { houses: 32, hotels: 12 } as const;

/**
 * Minimum house/hotel cost across all board deeds (£50 on brown and light-blue groups).
 * Serves as the opening bid floor for building shortage auctions (US-F8.5, AC-1).
 */
export const MIN_BUILDING_BID_FLOOR = 50;

/** The board-order id of the Jail corner ("Just Visiting" space, FR-B1); the D18 direct-jail slide destination. */
export const JAIL_SPACE_ID = 10 as SpaceId;

/** The game's dice equipment (FR-B3): two six-sided dice. */
export const DICE_SPEC = { count: 2, sides: 6 } as const;

const BROWN: ColourGroupId = 'brown';
const LIGHT_BLUE: ColourGroupId = 'light-blue';
const PINK: ColourGroupId = 'pink';
const ORANGE: ColourGroupId = 'orange';
const RED: ColourGroupId = 'red';
const YELLOW: ColourGroupId = 'yellow';
const GREEN: ColourGroupId = 'green';
const DARK_BLUE: ColourGroupId = 'dark-blue';

/** The fixed 40-space ring in classic order (FR-B1, D19 named set). */
export const BOARD_SPACES: readonly BoardSpace[] = [
  { id: 0, kind: 'start', names: same('GO') },
  { id: 1, kind: 'site', names: same('Golem Brewhouse'), groupId: BROWN },
  { id: 2, kind: 'chest', names: same('Community Chest') },
  { id: 3, kind: 'site', names: same('Pivo Microbrewery'), groupId: BROWN },
  { id: 4, kind: 'tax', names: same('Income Tax') },
  { id: 5, kind: 'station', names: { en: 'Baltiysky', ru: 'Балтийский вокзал' } },
  { id: 6, kind: 'site', names: same('Pyunkang Yul'), groupId: LIGHT_BLUE },
  { id: 7, kind: 'chance', names: same('Chance') },
  { id: 8, kind: 'site', names: same('Anua'), groupId: LIGHT_BLUE },
  { id: 9, kind: 'site', names: same('COSRX'), groupId: LIGHT_BLUE },
  { id: 10, kind: 'jail-visiting', names: same('Jail (Just Visiting)') },
  { id: 11, kind: 'site', names: same('Canyon'), groupId: PINK },
  { id: 12, kind: 'utility', names: { en: 'Electric Company', ru: 'Электрокомпания' } },
  { id: 13, kind: 'site', names: same('Trek'), groupId: PINK },
  { id: 14, kind: 'site', names: same('GIANT'), groupId: PINK },
  { id: 15, kind: 'station', names: { en: 'Finlyandsky', ru: 'Финляндский вокзал' } },
  { id: 16, kind: 'site', names: same('Stars Coffee'), groupId: ORANGE },
  { id: 17, kind: 'chest', names: same('Community Chest') },
  { id: 18, kind: 'site', names: same('Dub'), groupId: ORANGE },
  { id: 19, kind: 'site', names: same('Ecru'), groupId: ORANGE },
  { id: 20, kind: 'free-parking', names: same('Free Parking') },
  { id: 21, kind: 'site', names: same('Maag'), groupId: RED },
  { id: 22, kind: 'chance', names: same('Chance') },
  { id: 23, kind: 'site', names: same("Rostic's"), groupId: RED },
  { id: 24, kind: 'site', names: { en: 'Vkusno & tochka', ru: 'Вкусно и точка' }, groupId: RED },
  { id: 25, kind: 'station', names: { en: 'Ladozhsky', ru: 'Ладожский вокзал' } },
  { id: 26, kind: 'site', names: { en: 'Lada', ru: 'Лада' }, groupId: YELLOW },
  { id: 27, kind: 'site', names: same('Geely'), groupId: YELLOW },
  { id: 28, kind: 'utility', names: { en: 'Waterworks', ru: 'Водоканал' } },
  { id: 29, kind: 'site', names: same('Zeekr'), groupId: YELLOW },
  { id: 30, kind: 'go-to-jail', names: same('Go To Jail') },
  { id: 31, kind: 'site', names: same('Christian Dior'), groupId: GREEN },
  { id: 32, kind: 'site', names: same('Louis Vuitton'), groupId: GREEN },
  { id: 33, kind: 'chest', names: same('Community Chest') },
  { id: 34, kind: 'site', names: same('Gucci'), groupId: GREEN },
  { id: 35, kind: 'station', names: { en: 'Moskovsky', ru: 'Московский вокзал' } },
  { id: 36, kind: 'chance', names: same('Chance') },
  { id: 37, kind: 'site', names: same('NVIDIA'), groupId: DARK_BLUE },
  { id: 38, kind: 'tax', names: same('Luxury Tax') },
  { id: 39, kind: 'site', names: same('Apple'), groupId: DARK_BLUE },
] as const satisfies readonly BoardSpace[];

const site = (
  price: number,
  rentSchedule: SiteDeed['rentSchedule'],
  houseCost: number,
  mortgageValue: number,
): SiteDeed => ({ price, rentSchedule, houseCost, hotelCost: houseCost, mortgageValue });

const station = (rentScale: StationDeed['rentScale']): StationDeed => ({
  price: 200,
  rentScale,
  mortgageValue: 100,
});

const utility = (): UtilityDeed => ({ price: 150, mortgageValue: 75 });

/** Title Deeds for all 28 purchasable spaces, keyed by space id (FR-B2). */
export const TITLE_DEEDS: Readonly<Partial<Record<SpaceId, TitleDeed>>> = {
  1: site(60, [2, 10, 30, 90, 160, 250], 50, 30),
  3: site(60, [4, 20, 60, 180, 320, 450], 50, 30),
  5: station([25, 50, 100, 200]),
  6: site(100, [6, 30, 90, 270, 400, 550], 50, 50),
  8: site(100, [6, 30, 90, 270, 400, 550], 50, 50),
  9: site(120, [8, 40, 100, 300, 450, 600], 50, 60),
  11: site(140, [10, 50, 150, 450, 625, 750], 100, 70),
  12: utility(),
  13: site(140, [10, 50, 150, 450, 625, 750], 100, 70),
  14: site(160, [12, 60, 180, 500, 700, 900], 100, 80),
  15: station([25, 50, 100, 200]),
  16: site(180, [14, 70, 200, 550, 750, 950], 100, 90),
  18: site(180, [14, 70, 200, 550, 750, 950], 100, 90),
  19: site(200, [16, 80, 220, 600, 800, 1000], 100, 100),
  21: site(220, [18, 90, 250, 700, 875, 1050], 150, 110),
  23: site(220, [18, 90, 250, 700, 875, 1050], 150, 110),
  24: site(240, [20, 100, 300, 750, 925, 1100], 150, 120),
  25: station([25, 50, 100, 200]),
  26: site(260, [22, 110, 330, 800, 975, 1150], 150, 130),
  27: site(260, [22, 110, 330, 800, 975, 1150], 150, 130),
  28: utility(),
  29: site(280, [24, 120, 360, 850, 1025, 1200], 150, 140),
  31: site(300, [26, 130, 390, 900, 1100, 1275], 200, 150),
  32: site(300, [26, 130, 390, 900, 1100, 1275], 200, 150),
  34: site(320, [28, 150, 450, 1000, 1200, 1400], 200, 160),
  35: station([25, 50, 100, 200]),
  37: site(350, [35, 175, 500, 1100, 1300, 1500], 200, 175),
  39: site(400, [50, 200, 600, 1400, 1700, 2000], 200, 200),
};
