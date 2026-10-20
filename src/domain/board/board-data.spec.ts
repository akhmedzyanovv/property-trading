import { describe, expect, it } from 'vitest';
import { BOARD_SPACES, GO_SALARY, START_CASH, TITLE_DEEDS } from './board-data';
import { COLOUR_GROUPS } from './colour-group';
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

/** Trademark guard (NFR-7): neutral placeholder names only. */
const PLACEHOLDER_PROPERTY_NAME =
  /^(Brown|Light Blue|Pink|Orange|Red|Yellow|Green|Dark Blue) Site \d$|^(Station|Utility) \d$/;
const PLACEHOLDER_NEUTRAL_NAME =
  /^(Start|Community Chest|Income Tax|Chance|Jail \(Just Visiting\)|Free Parking|Go To Jail|Super Tax)$/;

describe('BOARD_SPACES (FR-B1 substrate)', () => {
  it('holds exactly 40 spaces with unique ids 0–39', () => {
    expect(BOARD_SPACES).toHaveLength(40);
    expect(new Set(BOARD_SPACES.map((s) => s.id)).size).toBe(40);
    expect(BOARD_SPACES.map((s) => s.id)).toEqual([...Array(40).keys()]);
  });

  it('matches the FR-B1 kind layout by position', () => {
    expect(BOARD_SPACES.map((s) => s.kind)).toEqual(EXPECTED_KINDS);
  });

  it('carries neutral placeholder names only (NFR-7 guard)', () => {
    for (const space of BOARD_SPACES) {
      const ok =
        space.kind === 'site' || space.kind === 'station' || space.kind === 'utility'
          ? PLACEHOLDER_PROPERTY_NAME.test(space.name)
          : PLACEHOLDER_NEUTRAL_NAME.test(space.name);
      expect(ok, `${space.name} must be a neutral placeholder`).toBe(true);
    }
  });

  it('only Sites carry a colour group, and every group is used', () => {
    for (const space of BOARD_SPACES) {
      if (space.kind === 'site') {
        expect(space.groupId, `${space.name} needs a group`).toBeDefined();
      } else {
        expect(space.groupId, `${space.name} must not have a group`).toBeUndefined();
      }
    }
    const used = new Set(BOARD_SPACES.flatMap((s) => (s.groupId ? [s.groupId] : [])));
    expect([...used]).toEqual(COLOUR_GROUPS.map((g) => g.id));
  });

  it('charges the tax spaces via TAX_AMOUNTS', () => {
    expect(TAX_AMOUNTS.incomeTax).toBe(200);
    expect(TAX_AMOUNTS.superTax).toBe(100);
  });
});

describe('TITLE_DEEDS (FR-B2 substrate)', () => {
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

  it('gives every site deed a 6-entry rent ladder plus house/hotel costs', () => {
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

  it('gives station deeds the four-step rent scale', () => {
    const stations = DEED_SPACE_IDS.map((id) => TITLE_DEEDS[id]).filter(
      (d): d is StationDeed => d !== undefined && 'rentScale' in d,
    );
    expect(stations).toHaveLength(4);
    for (const station of stations) {
      expect(station.rentScale).toEqual([25, 50, 100, 200]);
      expect(station.price).toBe(200);
    }
  });

  it('gives every deed a positive price and mortgage value below the price', () => {
    for (const [id, deed] of Object.entries(TITLE_DEEDS)) {
      expect(deed.price, `space ${id}`).toBeGreaterThan(0);
      expect(deed.mortgageValue, `space ${id}`).toBeGreaterThan(0);
      expect(deed.mortgageValue).toBeLessThan(deed.price);
    }
  });
});

describe('start constants (FR-B3, for F2)', () => {
  it('pins the GO salary and starting cash', () => {
    expect(GO_SALARY).toBe(200);
    expect(START_CASH).toBe(1500);
  });
});
