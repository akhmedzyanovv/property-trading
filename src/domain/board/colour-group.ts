/**
 * Colour groups of the fixed board (FR-B1). Eight groups, brown first.
 * The group `label` is UI chrome for the deed-list heading — per adr-0004
 * (item 3) it is rechanneled to the presentation catalog by F15.1, not
 * authored here in F2.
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
  /** UI-chrome heading for the deed list; catalog-mapped by F15.1 (adr-0004). */
  readonly label: string;
}

/** All eight colour groups in ring data order (brown → dark-blue). */
export const COLOUR_GROUPS: readonly ColourGroup[] = [
  { id: 'brown', label: 'Brown' },
  { id: 'light-blue', label: 'Light Blue' },
  { id: 'pink', label: 'Pink' },
  { id: 'orange', label: 'Orange' },
  { id: 'red', label: 'Red' },
  { id: 'yellow', label: 'Yellow' },
  { id: 'green', label: 'Green' },
  { id: 'dark-blue', label: 'Dark Blue' },
];
