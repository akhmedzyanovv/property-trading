import { Component, input, output } from '@angular/core';
import { BOARD_SPACES } from '../../../domain/board/board-data';
import { SpaceId, type BoardSpace } from '../../../domain/board/space';

/** CSS grid cell (row, col) of a space on the 11×11 ring. */
function gridRowCol(id: SpaceId): { row: number; col: number } {
  if (id < 10) return { row: 11 - id, col: 11 };
  if (id === 10) return { row: 1, col: 11 };
  if (id < 20) return { row: 1, col: 21 - id };
  if (id === 20) return { row: 1, col: 1 };
  if (id < 30) return { row: id - 19, col: 1 };
  if (id === 30) return { row: 11, col: 1 };
  return { row: 11, col: id - 29 };
}

/**
 * Minimal static board (US-F13.1): 11×11 ring with colour-group bands,
 * neutral names and ownership tint; every space is a ≥44px button emitting
 * its SpaceId. US-F13.2 replaces the internals; this outer contract
 * (owner input + spaceTapped output) stays.
 */
@Component({
  selector: 'app-board-surface',
  templateUrl: './board-surface.html',
  styleUrl: './board-surface.css',
})
export class BoardSurface {
  readonly spaces = BOARD_SPACES;

  /** Space id → owner token colour (provided by the GameScreenStore). */
  readonly ownerColourBySpace = input<ReadonlyMap<SpaceId, string>>(new Map());

  readonly spaceTapped = output<SpaceId>();

  protected gridArea(space: BoardSpace): string {
    const { row, col } = gridRowCol(space.id);
    return `${row} / ${col}`;
  }

  protected ownerColour(space: BoardSpace): string | null {
    return this.ownerColourBySpace().get(space.id) ?? null;
  }
}
