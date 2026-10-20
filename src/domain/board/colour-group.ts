/**
 * Colour groups of the fixed board (FR-B1). Eight groups, brown first.
 * Final paraphrased group labels are authored once in F2 US-F2.1; F13.1
 * ships neutral labels only.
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
  /** Neutral label for F13.1; replaced by the paraphrased set in F2 US-F2.1. */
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
