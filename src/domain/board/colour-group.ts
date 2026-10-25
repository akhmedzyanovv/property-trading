/**
 * Colour groups of the fixed board (FR-B1). Eight groups, brown first.
 * The group labels are UI chrome for the deed-list heading — per adr-0004
 * (item 3) they are mapped in the presentation catalog, not in domain.
 */
export type ColourGroupId =
  | 'brown'
  | 'light-blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark-blue';

export interface ColourGroup {
  readonly id: ColourGroupId;
}

/** All eight colour groups in ring data order (brown → dark-blue). */
export const COLOUR_GROUPS: readonly ColourGroup[] = [
  { id: 'brown' },
  { id: 'light-blue' },
  { id: 'pink' },
  { id: 'orange' },
  { id: 'red' },
  { id: 'yellow' },
  { id: 'green' },
  { id: 'dark-blue' },
];
