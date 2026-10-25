import { describe, expect, it } from 'vitest';
import { isBetterClaim, nextSequencerPlayer, type SequencerClaim } from './sequencer-claim';

describe('SequencerClaim collision resolution (US-F12.2 / ADR-0001)', () => {
  const baseClaim: SequencerClaim = {
    seq: 5,
    hash: 'bbbbbbbb',
    playerId: 1,
    peerId: 'peer-b',
  };

  it('favors higher sequence number', () => {
    const higherSeq: SequencerClaim = { ...baseClaim, seq: 6 };
    const lowerSeq: SequencerClaim = { ...baseClaim, seq: 4 };

    expect(isBetterClaim(higherSeq, baseClaim)).toBe(true);
    expect(isBetterClaim(lowerSeq, baseClaim)).toBe(false);
  });

  it('favors higher state hash on equal sequence number', () => {
    const higherHash: SequencerClaim = { ...baseClaim, hash: 'cccccccc' };
    const lowerHash: SequencerClaim = { ...baseClaim, hash: 'aaaaaaaa' };

    expect(isBetterClaim(higherHash, baseClaim)).toBe(true);
    expect(isBetterClaim(lowerHash, baseClaim)).toBe(false);
  });

  it('favors lower player id on equal sequence and state hash', () => {
    const lowerPlayerId: SequencerClaim = { ...baseClaim, playerId: 0 };
    const higherPlayerId: SequencerClaim = { ...baseClaim, playerId: 2 };

    expect(isBetterClaim(lowerPlayerId, baseClaim)).toBe(true);
    expect(isBetterClaim(higherPlayerId, baseClaim)).toBe(false);
  });

  it('favors lower peer id on equal sequence, hash, and player id', () => {
    const lowerPeerId: SequencerClaim = { ...baseClaim, peerId: 'peer-a' };
    const higherPeerId: SequencerClaim = { ...baseClaim, peerId: 'peer-c' };

    expect(isBetterClaim(lowerPeerId, baseClaim)).toBe(true);
    expect(isBetterClaim(higherPeerId, baseClaim)).toBe(false);
  });

  it('returns false for identical claims', () => {
    expect(isBetterClaim(baseClaim, baseClaim)).toBe(false);
  });
});

describe('nextSequencerPlayer cyclic rotation (US-F12.2)', () => {
  it('picks immediate next player in clockwise turn order', () => {
    expect(nextSequencerPlayer(0, [1, 2], 3)).toBe(1);
  });

  it('wraps around to seat 0 when last player departs', () => {
    expect(nextSequencerPlayer(2, [0, 1], 3)).toBe(0);
  });

  it('skips disconnected seats in turn order', () => {
    expect(nextSequencerPlayer(0, [2, 3], 4)).toBe(2);
  });

  it('wraps around while skipping intermediate seats', () => {
    expect(nextSequencerPlayer(2, [1], 4)).toBe(1);
  });

  it('returns null when no connected players remain', () => {
    expect(nextSequencerPlayer(0, [], 3)).toBeNull();
  });

  it('returns null when only departed player is present', () => {
    expect(nextSequencerPlayer(0, [0], 3)).toBeNull();
  });

  it('returns null for zero total players', () => {
    expect(nextSequencerPlayer(0, [1], 0)).toBeNull();
  });
});
