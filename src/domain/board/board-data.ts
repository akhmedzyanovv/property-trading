import type { BoardSpace, SpaceId } from './space';
import { COLOUR_GROUPS, type ColourGroupId } from './colour-group';
import type { SiteDeed, StationDeed, TitleDeed, UtilityDeed } from './title-deed';

// Validated by F2 US-F2.1 — F13.1 ships neutral placeholder names only; the
// real paraphrased name set (D4) replaces the `name` fields in F2 without
// changing any other data here.

/** Salary collected when passing Start (£, FR-B3). */
export const GO_SALARY = 200;

/** Starting cash for every player (£). */
export const START_CASH = 1500;

const BROWN: ColourGroupId = 'brown';
const LIGHT_BLUE: ColourGroupId = 'light-blue';
const PINK: ColourGroupId = 'pink';
const ORANGE: ColourGroupId = 'orange';
const RED: ColourGroupId = 'red';
const YELLOW: ColourGroupId = 'yellow';
const GREEN: ColourGroupId = 'green';
const DARK_BLUE: ColourGroupId = 'dark-blue';

const siteName = (groupId: ColourGroupId, nth: number): string => {
  const label = COLOUR_GROUPS.find((g) => g.id === groupId)?.label ?? groupId;
  return `${label} Site ${nth}`;
};

/** The fixed 40-space ring in classic order (FR-B1). */
export const BOARD_SPACES: readonly BoardSpace[] = [
  { id: 0, kind: 'start', name: 'Start' },
  { id: 1, kind: 'site', name: siteName(BROWN, 1), groupId: BROWN },
  { id: 2, kind: 'chest', name: 'Community Chest' },
  { id: 3, kind: 'site', name: siteName(BROWN, 2), groupId: BROWN },
  { id: 4, kind: 'tax', name: 'Income Tax' },
  { id: 5, kind: 'station', name: 'Station 1' },
  { id: 6, kind: 'site', name: siteName(LIGHT_BLUE, 1), groupId: LIGHT_BLUE },
  { id: 7, kind: 'chance', name: 'Chance' },
  { id: 8, kind: 'site', name: siteName(LIGHT_BLUE, 2), groupId: LIGHT_BLUE },
  { id: 9, kind: 'site', name: siteName(LIGHT_BLUE, 3), groupId: LIGHT_BLUE },
  { id: 10, kind: 'jail-visiting', name: 'Jail (Just Visiting)' },
  { id: 11, kind: 'site', name: siteName(PINK, 1), groupId: PINK },
  { id: 12, kind: 'utility', name: 'Utility 1' },
  { id: 13, kind: 'site', name: siteName(PINK, 2), groupId: PINK },
  { id: 14, kind: 'site', name: siteName(PINK, 3), groupId: PINK },
  { id: 15, kind: 'station', name: 'Station 2' },
  { id: 16, kind: 'site', name: siteName(ORANGE, 1), groupId: ORANGE },
  { id: 17, kind: 'chest', name: 'Community Chest' },
  { id: 18, kind: 'site', name: siteName(ORANGE, 2), groupId: ORANGE },
  { id: 19, kind: 'site', name: siteName(ORANGE, 3), groupId: ORANGE },
  { id: 20, kind: 'free-parking', name: 'Free Parking' },
  { id: 21, kind: 'site', name: siteName(RED, 1), groupId: RED },
  { id: 22, kind: 'chance', name: 'Chance' },
  { id: 23, kind: 'site', name: siteName(RED, 2), groupId: RED },
  { id: 24, kind: 'site', name: siteName(RED, 3), groupId: RED },
  { id: 25, kind: 'station', name: 'Station 3' },
  { id: 26, kind: 'site', name: siteName(YELLOW, 1), groupId: YELLOW },
  { id: 27, kind: 'site', name: siteName(YELLOW, 2), groupId: YELLOW },
  { id: 28, kind: 'utility', name: 'Utility 2' },
  { id: 29, kind: 'site', name: siteName(YELLOW, 3), groupId: YELLOW },
  { id: 30, kind: 'go-to-jail', name: 'Go To Jail' },
  { id: 31, kind: 'site', name: siteName(GREEN, 1), groupId: GREEN },
  { id: 32, kind: 'site', name: siteName(GREEN, 2), groupId: GREEN },
  { id: 33, kind: 'chest', name: 'Community Chest' },
  { id: 34, kind: 'site', name: siteName(GREEN, 3), groupId: GREEN },
  { id: 35, kind: 'station', name: 'Station 4' },
  { id: 36, kind: 'chance', name: 'Chance' },
  { id: 37, kind: 'site', name: siteName(DARK_BLUE, 1), groupId: DARK_BLUE },
  { id: 38, kind: 'tax', name: 'Super Tax' },
  { id: 39, kind: 'site', name: siteName(DARK_BLUE, 2), groupId: DARK_BLUE },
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
