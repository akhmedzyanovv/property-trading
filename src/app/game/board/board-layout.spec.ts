import { describe, expect, it } from 'vitest';
import {
  BOARD_GRID,
  CENTRE_END,
  CENTRE_START,
  spaceCentre,
  spaceRect,
  spaceRectCss,
  tokenAnchor,
} from './board-layout';
import type { SpaceId } from '../../../domain/board/space';

describe('spaceRect (13×13 ring geometry)', () => {
  it('places every space inside the 13×13 grid without overlaps', () => {
    const seen = new Set<string>();
    for (let id = 0 as SpaceId; id <= 39; id++) {
      const rect = spaceRect(id as SpaceId);
      expect(rect.row).toBeGreaterThanOrEqual(1);
      expect(rect.col).toBeGreaterThanOrEqual(1);
      expect(rect.row + rect.rowSpan - 1).toBeLessThanOrEqual(BOARD_GRID);
      expect(rect.col + rect.colSpan - 1).toBeLessThanOrEqual(BOARD_GRID);
      for (let r = rect.row; r < rect.row + rect.rowSpan; r++) {
        for (let c = rect.col; c < rect.col + rect.colSpan; c++) {
          const cell = `${r}:${c}`;
          expect(seen.has(cell), `cell ${cell} claimed twice (id ${id})`).toBe(false);
          seen.add(cell);
        }
      }
    }
  });

  it('spans 2×2 cells at the four corners', () => {
    for (const id of [0, 10, 20, 30]) {
      const rect = spaceRect(id as SpaceId);
      expect([rect.rowSpan, rect.colSpan]).toEqual([2, 2]);
    }
    // Ring order: 0 bottom-right, 10 bottom-left, 20 top-left, 30 top-right.
    expect(spaceRect(0)).toMatchObject({ row: 12, col: 12 });
    expect(spaceRect(10)).toMatchObject({ row: 12, col: 1 });
    expect(spaceRect(20)).toMatchObject({ row: 1, col: 1 });
    expect(spaceRect(30)).toMatchObject({ row: 1, col: 12 });
  });

  it('places the nine edge spaces per side and leaves a 9×9 centre well', () => {
    // Bottom side: ids 1–9 run row 13, cols 11→3.
    expect(spaceRect(1)).toMatchObject({ row: 13, col: 11 });
    expect(spaceRect(9)).toMatchObject({ row: 13, col: 3 });
    // Left side: ids 11–19 run col 1, rows 11→3.
    expect(spaceRect(11)).toMatchObject({ row: 11, col: 1 });
    expect(spaceRect(19)).toMatchObject({ row: 3, col: 1 });
    // Top side: ids 21–29 run row 1, cols 3→11.
    expect(spaceRect(21)).toMatchObject({ row: 1, col: 3 });
    expect(spaceRect(29)).toMatchObject({ row: 1, col: 11 });
    // Right side: ids 31–39 run col 13 (outer right edge), rows 3→11.
    expect(spaceRect(31)).toMatchObject({ row: 3, col: 13 });
    expect(spaceRect(39)).toMatchObject({ row: 11, col: 13 });

    const occupied = new Set<string>();
    for (let id = 0 as SpaceId; id <= 39; id++) {
      const rect = spaceRect(id as SpaceId);
      for (let r = rect.row; r < rect.row + rect.rowSpan; r++) {
        for (let c = rect.col; c < rect.col + rect.colSpan; c++) {
          occupied.add(`${r}:${c}`);
        }
      }
    }
    expect(occupied.size).toBe(52); // 36 edge cells + 4 × 2×2 corner blocks
    for (let r = CENTRE_START; r <= CENTRE_END; r++) {
      for (let c = CENTRE_START; c <= CENTRE_END; c++) {
        expect(occupied.has(`${r}:${c}`), `centre cell ${r}:${c} must stay free`).toBe(false);
      }
    }
  });

  it('emits valid grid-area strings', () => {
    expect(spaceRectCss(0)).toBe('12 / 12 / span 2 / span 2');
    expect(spaceRectCss(5)).toBe('13 / 7 / span 1 / span 1');
    expect(spaceRectCss(31)).toBe('3 / 13 / span 1 / span 1');
    expect(spaceRectCss(39)).toBe('11 / 13 / span 1 / span 1');
  });
});

describe('tokenAnchor', () => {
  it('derives anchors from the space centre', () => {
    const anchor = tokenAnchor(5);
    const centre = spaceCentre(5);
    expect(anchor.x).toBe(centre.x);
    expect(anchor.y).toBe(centre.y);
    expect(anchor.x).toBeGreaterThan(0);
    expect(anchor.x).toBeLessThan(100);
    expect(anchor.y).toBeGreaterThan(0);
    expect(anchor.y).toBeLessThan(100);
    expect(tokenAnchor(34).x).toBe(((13 - 0.5) / 13) * 100);
  });

  it('separates imprisoned from Just Visiting tokens on the Jail corner', () => {
    const jailed = tokenAnchor(10, { jailed: true });
    const visiting = tokenAnchor(10, { jailed: false });
    expect(jailed).not.toEqual(visiting);
    expect(Math.abs(jailed.x - visiting.x) + Math.abs(jailed.y - visiting.y)).toBeGreaterThan(1);
  });

  it('keeps both Jail-corner zones clear of neighbouring-space anchors', () => {
    const jailed = tokenAnchor(10, { jailed: true });
    const visiting = tokenAnchor(10);
    for (const neighbor of [spaceCentre(9), spaceCentre(11), spaceCentre(36)]) {
      const minDistance = (p: { x: number; y: number }): number =>
        Math.abs(p.x - neighbor.x) + Math.abs(p.y - neighbor.y);
      expect(minDistance(jailed)).toBeGreaterThan(1);
      expect(minDistance(visiting)).toBeGreaterThan(1);
    }
  });

  it('spreads stacked tokens with deterministic slot offsets', () => {
    for (const id of [7, 10, 22] as SpaceId[]) {
      const slots = [0, 1, 2, 3, 4, 5, 6].map((slot) => JSON.stringify(tokenAnchor(id, { slot })));
      expect(new Set(slots).size, `distinct anchor per slot at id ${id}`).toBe(6); // slot 6 wraps to 0
      expect(tokenAnchor(id, { slot: 6 })).toEqual(tokenAnchor(id, { slot: 0 }));
      expect(tokenAnchor(id, { slot: 2 })).toEqual(tokenAnchor(id, { slot: 2 }));
    }
    expect(tokenAnchor(10, { jailed: true, slot: 3 })).toEqual(tokenAnchor(10, { jailed: true, slot: 3 }));
  });
});
