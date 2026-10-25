/**
 * US-F12.2 / ADR-0001: Sequencer rotation and collision resolution.
 *
 * Collision rule:
 * 1. Higher seq wins
 * 2. Higher state hash wins (lexicographical string comparison)
 * 3. Lower player id wins
 * 4. Lower peer id wins
 */

export interface SequencerClaim {
  readonly seq: number;
  readonly hash: string;
  readonly playerId: number;
  readonly peerId: string;
}

/**
 * Evaluates whether `candidate` claim beats `current` claim deterministically under ADR-0001:
 * 1. candidate.seq > current.seq
 * 2. candidate.hash > current.hash
 * 3. candidate.playerId < current.playerId
 * 4. candidate.peerId < current.peerId
 */
export function isBetterClaim(candidate: SequencerClaim, current: SequencerClaim): boolean {
  if (candidate.seq !== current.seq) {
    return candidate.seq > current.seq;
  }
  if (candidate.hash !== current.hash) {
    return candidate.hash > current.hash;
  }
  if (candidate.playerId !== current.playerId) {
    return candidate.playerId < current.playerId;
  }
  if (candidate.peerId !== current.peerId) {
    return candidate.peerId < current.peerId;
  }
  return false;
}

/**
 * Calculates cyclic clockwise rotation (departedPlayerId + i) mod totalPlayerCount
 * for i = 1 ... totalPlayerCount - 1 to find the first connected player.
 *
 * @returns the successor player ID, or null if no connected player is available.
 */
export function nextSequencerPlayer(
  departedPlayerId: number,
  connectedPlayerIds: readonly number[],
  totalPlayerCount: number,
): number | null {
  if (connectedPlayerIds.length === 0 || totalPlayerCount <= 0) {
    return null;
  }
  const connectedSet = new Set(connectedPlayerIds);
  for (let i = 1; i < totalPlayerCount; i++) {
    const candidate = (((departedPlayerId + i) % totalPlayerCount) + totalPlayerCount) % totalPlayerCount;
    if (connectedSet.has(candidate)) {
      return candidate;
    }
  }
  return null;
}
