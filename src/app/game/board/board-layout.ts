import type { SpaceId } from '../../../domain/board/space';

/**
 * Classic board geometry for US-F13.2 (UI-10, D16): a 13×13 CSS grid —
 * corner spaces span 2×2 cells, each side carries 9 edge spaces, and the
 * 9×9 centre well hosts the dice read-out (UI-11).
 */
export const BOARD_GRID = 13;

/** First/last grid line of the centre well (rows and cols 3…11). */
export const CENTRE_START = 3;
export const CENTRE_END = 11;

/** Static rect of one board space in grid coordinates (1-based). */
export interface SpaceRect {
  readonly row: number;
  readonly col: number;
  readonly rowSpan: number;
  readonly colSpan: number;
}

/** Percentage point on the board (0–100), for the absolute token layer. */
export interface BoardPoint {
  readonly x: number;
  readonly y: number;
}

/** The four classic corners span one 2×2 block each. */
const CORNER_SIZE = 2;

const isCorner = (id: SpaceId): boolean =>
  id === 0 || id === 10 || id === 20 || id === 30;

/** Rect of space `id` in the 13×13 ring: corners 2×2, edges 1×1. */
export function spaceRect(id: SpaceId): SpaceRect {
  if (isCorner(id)) {
    // Ring order: 0 bottom-right, 10 bottom-left, 20 top-left, 30 top-right.
    const row = id === 0 || id === 10 ? BOARD_GRID - CORNER_SIZE + 1 : 1;
    const col = id === 10 || id === 20 ? 1 : BOARD_GRID - CORNER_SIZE + 1;
    return { row, col, rowSpan: CORNER_SIZE, colSpan: CORNER_SIZE };
  }
  // Edge sides sit between the corner blocks: lines 3…11 (9 spaces each).
  if (id < 10) return { row: BOARD_GRID, col: BOARD_GRID - CORNER_SIZE - (id - 1), rowSpan: 1, colSpan: 1 };
  if (id < 20) return { row: BOARD_GRID - CORNER_SIZE - (id - 11), col: 1, rowSpan: 1, colSpan: 1 };
  if (id < 30) return { row: 1, col: CENTRE_START + (id - 21), rowSpan: 1, colSpan: 1 };
  return { row: CENTRE_START + (id - 31), col: BOARD_GRID - CORNER_SIZE + 1, rowSpan: 1, colSpan: 1 };
}

/** CSS `grid-area` value placing a space on the 13×13 board. */
export function spaceRectCss(id: SpaceId): string {
  const { row, col, rowSpan, colSpan } = spaceRect(id);
  return `${row} / ${col} / span ${rowSpan} / span ${colSpan}`;
}

/** Percentage centre of the space's first cell on the board. */
function cellCentre(row: number, col: number): BoardPoint {
  return {
    x: ((col - 0.5) / BOARD_GRID) * 100,
    y: ((row - 0.5) / BOARD_GRID) * 100,
  };
}

/** Percentage centre of the space rect (its first cell, corners included). */
export function spaceCentre(id: SpaceId): BoardPoint {
  const { row, col } = spaceRect(id);
  return cellCentre(row, col);
}

/** Six deterministic token slots around an anchor (2 rows × 3 cols, centred). */
const SLOT_COUNT = 6;
const SLOT_DX = 1.5; // percentage of board width per column step
const SLOT_DY = 1.5; // percentage of board height per row step

/** Slot 0 sits exactly on the anchor; the other five spread around it. */
const SLOT_OFFSETS: readonly BoardPoint[] = [
  { x: 0, y: 0 },
  { x: -SLOT_DX, y: 0 },
  { x: SLOT_DX, y: 0 },
  { x: 0, y: -SLOT_DY },
  { x: -SLOT_DX, y: -SLOT_DY },
  { x: SLOT_DX, y: -SLOT_DY },
];

function slotOffset(slot: number): BoardPoint {
  const index = ((slot % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
  return SLOT_OFFSETS[index];
}

/**
 * Token anchor on the board, in board percentages.
 * - Any space: rect centre (corners: own upper-left cell centre) plus a
 *   deterministic slot offset so stacked tokens never overlap exactly.
 * - Space 10 (Jail corner, FR-I2/FR-I6): imprisoned tokens stand inside the
 *   bars quadrant, Just Visiting tokens on the visiting strip.
 */
export function tokenAnchor(
  id: SpaceId,
  options: { readonly jailed?: boolean; readonly slot?: number } = {},
): BoardPoint {
  const { jailed = false, slot = 0 } = options;
  if (id === 10 && jailed) {
    // Bars quadrant: upper-right cell of the bottom-left 2×2 corner.
    return applySlot(cellCentre(12, 2), slot);
  }
  if (id === 10) {
    // Visiting strip: lower-left cell along the outer edges.
    return applySlot(cellCentre(13, 1), slot);
  }
  return applySlot(spaceCentre(id), slot);
}

/** Centre + fixed slot offset, for imprisoned and visiting tokens alike. */
function applySlot(center: BoardPoint, slot: number): BoardPoint {
  const offset = slotOffset(slot);
  return { x: center.x + offset.x, y: center.y + offset.y };
}
