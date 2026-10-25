/**
 * US-F1.2, US-F12.1: Room admission outcomes and extracted banner copy.
 *
 * Domain layer: pure constants and types. No framework or IO dependencies.
 */

/**
 * Admission outcome for the local peer:
 * - `admitted` — peer holds a valid seat in the room.
 * - `refused-full` — room already seats 6 players (D32).
 * - `refused-started` — game in room has already started (D31).
 */
export type Admission = 'admitted' | 'refused-full' | 'refused-started';

/** Extracted copy for room-full refusal banner (D32). */
export const REFUSED_FULL_BANNER = 'This room is full — 6 players max. You left the room.';

/** Extracted copy for game-started refusal banner (D31). */
export const REFUSED_STARTED_BANNER = 'This game has already started. You left the room.';
