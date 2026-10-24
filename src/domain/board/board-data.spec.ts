import { describe, expect, it } from 'vitest';
import {
  BOARD_SPACES,
  BUILDING_STOCK,
  DICE_SPEC,
  GO_SALARY,
  JAIL_SPACE_ID,
  START_CASH,
  TITLE_DEEDS,
} from './board-data';
import { COLOUR_GROUPS, type ColourGroupId } from './colour-group';
import { TAX_AMOUNTS, type SpaceId, type SpaceKind } from './space';
import type { SiteDeed, StationDeed } from './title-deed';

/** FR-B1 kind layout: the fixed classic ring. */
const EXPECTED_KINDS: readonly SpaceKind[] = [
  'start',
  'site', 'chest', 'site', 'tax', 'station', 'site', 'chance', 'site', 'site',
  'jail-visiting',
  'site', 'utility', 'site', 'site', 'station', 'site', 'chest', 'site', 'site',
  'free-parking',
  'site', 'chance', 'site', 'site', 'station', 'site', 'site', 'utility', 'site',
  'go-to-jail',
  'site', 'site', 'chest', 'site', 'station', 'chance', 'site', 'tax', 'site',
];

const DEED_SPACE_IDS: readonly SpaceId[] = [
  1, 3, 5, 6, 8, 9, 11, 12, 13, 14, 15, 16, 18, 19,
  21, 23, 24, 25, 26, 27, 28, 29,
  31, 32, 34, 35, 37, 39,
];

/** Site ids per colour group, cheap → top value within the group. */
const GROUP_SITES: Readonly<Record<ColourGroupId, readonly SpaceId[]>> = {
  brown: [1, 3],
  'light-blue': [6, 8, 9],
  pink: [11, 13, 14],
  orange: [16, 18, 19],
  red: [21, 23, 24],
  yellow: [26, 27, 29],
  green: [31, 32, 34],
  'dark-blue': [37, 39],
};

/** House-cost band per group, brown → dark-blue (50,50,100,100,150,150,200,200). */
const EXPECTED_HOUSE_BANDS: readonly number[] = [50, 50, 100, 100, 150, 150, 200, 200];

/** D19 proper-noun ru names, content-exact (user-confirmed 2026-10-21). */
const RU_PROPER_NOUNS: Readonly<Record<number, string>> = {
  5: 'Балтийский вокзал',
  15: 'Финляндский вокзал',
  25: 'Ладожский вокзал',
  35: 'Московский вокзал',
  12: 'Электрокомпания',
  28: 'Водоканал',
  24: 'Вкусно и точка',
  26: 'Лада',
};

/** Full canon deed table (user sign-off 2026-10-21) — anchor for AC-2. */
const siteD = (
  price: number,
  rentSchedule: [number, number, number, number, number, number],
  houseCost: number,
  mortgageValue: number,
) => ({ price, rentSchedule, houseCost, hotelCost: houseCost, mortgageValue });
const stationD = (rentScale: [number, number, number, number]) => ({
  price: 200,
  rentScale,
  mortgageValue: 100,
});
const utilityD = () => ({ price: 150, mortgageValue: 75 });

const CANON_DEEDS: Readonly<Record<number, unknown>> = {
  1: siteD(60, [2, 10, 30, 90, 160, 250], 50, 30),
  3: siteD(60, [4, 20, 60, 180, 320, 450], 50, 30),
  5: stationD([25, 50, 100, 200]),
  6: siteD(100, [6, 30, 90, 270, 400, 550], 50, 50),
  8: siteD(100, [6, 30, 90, 270, 400, 550], 50, 50),
  9: siteD(120, [8, 40, 100, 300, 450, 600], 50, 60),
  11: siteD(140, [10, 50, 150, 450, 625, 750], 100, 70),
  12: utilityD(),
  13: siteD(140, [10, 50, 150, 450, 625, 750], 100, 70),
  14: siteD(160, [12, 60, 180, 500, 700, 900], 100, 80),
  15: stationD([25, 50, 100, 200]),
  16: siteD(180, [14, 70, 200, 550, 750, 950], 100, 90),
  18: siteD(180, [14, 70, 200, 550, 750, 950], 100, 90),
  19: siteD(200, [16, 80, 220, 600, 800, 1000], 100, 100),
  21: siteD(220, [18, 90, 250, 700, 875, 1050], 150, 110),
  23: siteD(220, [18, 90, 250, 700, 875, 1050], 150, 110),
  24: siteD(240, [20, 100, 300, 750, 925, 1100], 150, 120),
  25: stationD([25, 50, 100, 200]),
  26: siteD(260, [22, 110, 330, 800, 975, 1150], 150, 130),
  27: siteD(260, [22, 110, 330, 800, 975, 1150], 150, 130),
  28: utilityD(),
  29: siteD(280, [24, 120, 360, 850, 1025, 1200], 150, 140),
  31: siteD(300, [26, 130, 390, 900, 1100, 1275], 200, 150),
  32: siteD(300, [26, 130, 390, 900, 1100, 1275], 200, 150),
  34: siteD(320, [28, 150, 450, 1000, 1200, 1400], 200, 160),
  35: stationD([25, 50, 100, 200]),
  37: siteD(350, [35, 175, 500, 1100, 1300, 1500], 200, 175),
  39: siteD(400, [50, 200, 600, 1400, 1700, 2000], 200, 200),
};

describe('BOARD_SPACES (FR-B1, AC-1)', () => {
  it('holds exactly 40 spaces with unique ids 0–39', () => {
    expect(BOARD_SPACES).toHaveLength(40);
    expect(new Set(BOARD_SPACES.map((s) => s.id)).size).toBe(40);
    expect(BOARD_SPACES.map((s) => s.id)).toEqual([...Array(40).keys()]);
  });

  it('matches the FR-B1 kind layout by position', () => {
    expect(BOARD_SPACES.map((s) => s.kind)).toEqual(EXPECTED_KINDS);
  });

  it('carries the FR-B1 corner/tax renames (GO, Luxury Tax)', () => {
    expect(BOARD_SPACES[0].names.en).toBe('GO');
    expect(BOARD_SPACES[38].names.en).toBe('Luxury Tax');
  });

  it('only Sites carry a colour group, and every group is used', () => {
    for (const space of BOARD_SPACES) {
      if (space.kind === 'site') {
        expect(space.groupId, `${space.names.en} needs a group`).toBeDefined();
      } else {
        expect(space.groupId, `${space.names.en} must not have a group`).toBeUndefined();
      }
    }
    const used = new Set(BOARD_SPACES.flatMap((s) => (s.groupId ? [s.groupId] : [])));
    expect([...used]).toEqual(COLOUR_GROUPS.map((g) => g.id));
  });

  it('orders site prices cheap within each group (D19 group order)', () => {
    for (const groupId of COLOUR_GROUPS.map((g) => g.id)) {
      const prices = (GROUP_SITES[groupId] ?? []).map((id) => {
        const deed = TITLE_DEEDS[id];
        return deed && 'price' in deed ? deed.price : Number.NaN;
      });
      for (let i = 1; i < prices.length; i++) {
        expect(prices[i], `group ${groupId}`).toBeGreaterThanOrEqual(prices[i - 1]);
      }
    }
  });

  it('orders the groups cheap → top-value Site across the ring (AC-1)', () => {
    const flat = COLOUR_GROUPS.flatMap((g) =>
      (GROUP_SITES[g.id] ?? []).map((id) => {
        const deed = TITLE_DEEDS[id];
        return deed && 'price' in deed ? deed.price : 0;
      }),
    );
    [...flat].sort((a, b) => a - b).forEach((price, i) => expect(flat[i], `index ${i}`).toBe(price));
    expect(flat.at(-1)).toBe(400);
  });
});

describe('TITLE_DEEDS (FR-B2, AC-2)', () => {
  it('defines exactly 28 deeds: 22 site / 4 station / 2 utility', () => {
    const deeds = Object.entries(TITLE_DEEDS);
    expect(deeds).toHaveLength(28);
    const sites = deeds.filter(([, d]) => 'rentSchedule' in d).length;
    const stations = deeds.filter(([, d]) => 'rentScale' in d).length;
    const utilities = deeds.filter(([, d]) => !('rentSchedule' in d) && !('rentScale' in d)).length;
    expect(sites).toBe(22);
    expect(stations).toBe(4);
    expect(utilities).toBe(2);
  });

  it('keys every deed to a real board space, and every purchasable space has one', () => {
    expect(Object.keys(TITLE_DEEDS).map(Number).sort((a, b) => a - b)).toEqual(
      [...DEED_SPACE_IDS].sort((a, b) => a - b),
    );
    const deedSpaces = new Set(
      BOARD_SPACES.filter(
        (s) => s.kind === 'site' || s.kind === 'station' || s.kind === 'utility',
      ).map((s) => s.id),
    );
    expect(deedSpaces).toEqual(new Set(DEED_SPACE_IDS));
  });

  it('gives every site deed a 6-entry positive rent ladder plus house/hotel costs', () => {
    for (const [id, deed] of Object.entries(TITLE_DEEDS)) {
      if (!('rentSchedule' in deed)) continue;
      const site = deed as SiteDeed;
      expect(site.rentSchedule, `space ${id}`).toHaveLength(6);
      expect(site.rentSchedule[0]).toBeGreaterThan(0);
      expect(site.rentSchedule.every((r) => r > 0), `space ${id}`).toBe(true);
      expect(site.houseCost).toBeGreaterThan(0);
      expect(site.hotelCost).toBeGreaterThan(0);
      expect(site.price).toBeGreaterThan(0);
    }
  });

  it('pins the station deeds: £200 price, [25,50,100,200] scale (canon)', () => {
    const stations = DEED_SPACE_IDS.map((id) => TITLE_DEEDS[id]).filter(
      (d): d is StationDeed => d !== undefined && 'rentScale' in d,
    );
    expect(stations).toHaveLength(4);
    for (const station of stations) {
      expect(station.rentScale).toEqual([25, 50, 100, 200]);
      expect(station.price).toBe(200);
    }
  });

  it('pins the utility deeds at £150 (canon)', () => {
    for (const id of [12, 28]) {
      const deed = TITLE_DEEDS[id as SpaceId];
      expect(deed, `space ${id}`).toBeDefined();
      expect(deed!.price).toBe(150);
    }
  });

  it('pins mortgage value at exactly half the price for all 28 deeds (canon)', () => {
    for (const [id, deed] of Object.entries(TITLE_DEEDS)) {
      expect(deed.mortgageValue, `space ${id}`).toBe(deed.price / 2);
      expect(deed.mortgageValue).toBeGreaterThan(0);
    }
  });

  it('pins the house-cost bands brown → dark-blue (canon)', () => {
    EXPECTED_HOUSE_BANDS.forEach((band, index) => {
      const groupId = COLOUR_GROUPS[index].id;
      for (const id of GROUP_SITES[groupId]) {
        const deed = TITLE_DEEDS[id];
        expect(deed && 'houseCost' in deed ? deed.houseCost : 0, `space ${id}`).toBe(band);
        expect(deed && 'hotelCost' in deed ? deed.hotelCost : 0, `space ${id}`).toBe(band);
      }
    });
  });

  it('charges the two tax spaces flat canon amounts (FR-H1, AC-2)', () => {
    expect(TAX_AMOUNTS).toEqual({ incomeTax: 200, luxuryTax: 100 });
  });

  it('matches the fixed 28-deed canon table value for value (anchor)', () => {
    expect(TITLE_DEEDS).toEqual(CANON_DEEDS);
  });
});

describe('equipment & start constants (FR-B3, AC-3)', () => {
  it('pins the building stock the Bank starts with', () => {
    expect(BUILDING_STOCK).toEqual({ houses: 32, hotels: 12 });
  });

  it('pins the dice equipment as two six-sided dice', () => {
    expect(DICE_SPEC).toEqual({ count: 2, sides: 6 });
  });

  it('pins the GO salary and starting cash', () => {
    expect(GO_SALARY).toBe(200);
    expect(START_CASH).toBe(1500);
  });

  it('pins the Jail corner space id to the FR-B1 jail-visiting space (US-F3.3/D18)', () => {
    expect(JAIL_SPACE_ID).toBe(10);
    expect(BOARD_SPACES[JAIL_SPACE_ID].kind).toBe('jail-visiting');
  });
});

describe('bilingual board data (NFR-9/D20, AC-5)', () => {
  it('gives every space non-empty en and ru names (D22 fallback allowed)', () => {
    for (const space of BOARD_SPACES) {
      expect(space.names.en, `space ${space.id} en`).toBeTruthy();
      expect(space.names.ru, `space ${space.id} ru`).toBeTruthy();
    }
  });

  it('carries the D19 proper-noun ru names content-exact', () => {
    for (const [id, ru] of Object.entries(RU_PROPER_NOUNS)) {
      expect(BOARD_SPACES[Number(id)].names.ru, `space ${id}`).toBe(ru);
    }
  });

  it('keeps neutral-space ru slots on the en first-pass fallback (D22)', () => {
    for (const space of BOARD_SPACES) {
      if (space.id in RU_PROPER_NOUNS) continue;
      expect(space.names.ru, `space ${space.id}`).toBe(space.names.en);
    }
  });
});
