import { describe, expect, it } from 'vitest';
import { stateHash, canonicalize, fnv1a64 } from './state-hash';
import type { GameSnapshot } from './game-snapshot';
import type { GameCommand } from './commands';

function createLobbySnapshot(): GameSnapshot {
  return {
    deckSeeds: null,
    decks: null,
    activeCard: null,
    players: [],
    ownership: {},
    turn: null,
    flow: null,
    outcome: null,
    log: [],
    positions: {},
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
  };
}

describe('stateHash (US-F12.1)', () => {
  it('is deterministic: repeated calls return the same 16-hex hash', () => {
    const snap = createLobbySnapshot();
    const h1 = stateHash(snap);
    const h2 = stateHash(snap);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{16}$/);
  });

  it('computes a consistent lobby state hash', () => {
    const snap = createLobbySnapshot();
    const hash = stateHash(snap);
    expect(typeof hash).toBe('string');
    expect(hash.length).toBe(16);
  });

  it('is invariant to map/object key insertion order', () => {
    const snap1: GameSnapshot = {
      ...createLobbySnapshot(),
      ownership: { 1: 0, 3: 1 },
      positions: { 0: 0, 1: 5 },
    };

    const snap2: GameSnapshot = {
      ...createLobbySnapshot(),
      ownership: { 3: 1, 1: 0 },
      positions: { 1: 5, 0: 0 },
    };

    expect(stateHash(snap1)).toBe(stateHash(snap2));
  });

  it('handles BigInt deckSeeds cleanly without throwing', () => {
    const snapWithSeeds: GameSnapshot = {
      ...createLobbySnapshot(),
      deckSeeds: {
        chance: 0xdeadbeefcafebabef00dn,
        chest: 0xcafebabedeadbeefn,
      },
    };

    const hash = stateHash(snapWithSeeds);
    expect(hash).toMatch(/^[0-9a-f]{16}$/);
    expect(hash).not.toBe(stateHash(createLobbySnapshot()));
  });

  it('is sensitive to dice changes (in rollOff and lastMovement)', () => {
    const base = createLobbySnapshot();
    const withRollOff1: GameSnapshot = {
      ...base,
      rollOff: {
        round: 1,
        eligible: [0, 1],
        rolls: { 0: [3, 4] },
      },
    };
    const withRollOff2: GameSnapshot = {
      ...base,
      rollOff: {
        round: 1,
        eligible: [0, 1],
        rolls: { 0: [3, 5] },
      },
    };

    expect(stateHash(withRollOff1)).not.toBe(stateHash(base));
    expect(stateHash(withRollOff1)).not.toBe(stateHash(withRollOff2));

    const withMove1: GameSnapshot = {
      ...base,
      lastMovement: {
        id: 'mov-1',
        kind: 'roll',
        playerId: 0,
        path: [0, 1, 2],
        dice: [1, 2],
      },
    };
    const withMove2: GameSnapshot = {
      ...base,
      lastMovement: {
        id: 'mov-1',
        kind: 'roll',
        playerId: 0,
        path: [0, 1, 2],
        dice: [2, 2],
      },
    };
    expect(stateHash(withMove1)).not.toBe(stateHash(withMove2));
  });

  it('is sensitive to token position changes', () => {
    const base = createLobbySnapshot();
    const posA: GameSnapshot = { ...base, positions: { 0: 0 } };
    const posB: GameSnapshot = { ...base, positions: { 0: 5 } };

    expect(stateHash(posA)).not.toBe(stateHash(base));
    expect(stateHash(posA)).not.toBe(stateHash(posB));
  });

  it('is sensitive to ownership changes', () => {
    const base = createLobbySnapshot();
    const own1: GameSnapshot = { ...base, ownership: { 1: 0 } };
    const own2: GameSnapshot = { ...base, ownership: { 1: 1 } };

    expect(stateHash(own1)).not.toBe(stateHash(base));
    expect(stateHash(own1)).not.toBe(stateHash(own2));
  });

  it('is sensitive to player goojfHeld changes (US-F6.5)', () => {
    const base = createLobbySnapshot();
    const snap1: GameSnapshot = {
      ...base,
      players: [
        {
          id: 0,
          name: 'Alice',
          mark: { colour: 'red', glyph: 'A' },
          cash: 1500,
          inJail: false,
          jailTurns: 0,
          goojfCards: 0,
          goojfHeld: [],
          bankrupt: false,
        },
      ],
    };
    const snap2: GameSnapshot = {
      ...base,
      players: [
        {
          id: 0,
          name: 'Alice',
          mark: { colour: 'red', glyph: 'A' },
          cash: 1500,
          inJail: false,
          jailTurns: 0,
          goojfCards: 1,
          goojfHeld: ['chance'],
          bankrupt: false,
        },
      ],
    };
    expect(stateHash(snap1)).not.toBe(stateHash(snap2));
  });

  it('is sensitive to FR-L4 double-interest marker changes (US-F10.3/D37)', () => {
    const base = createLobbySnapshot();
    const marked: GameSnapshot = { ...base, doubleInterestPending: { 1: true } };

    expect(stateHash(marked)).not.toBe(stateHash(base));

    // The canonicalization must not treat the marker as `undefined`-skip noise
    // on reducer-originated states either way round.
    expect(stateHash(base)).not.toBe(stateHash({ ...base, doubleInterestPending: { 5: true } }));
  });

  it('supports optional commands log sensitivity', () => {
    const snap = createLobbySnapshot();
    const cmd1: GameCommand = { kind: 'roll', playerId: 0, dice: [3, 4] };
    const cmd2: GameCommand = { kind: 'roll', playerId: 1, dice: [6, 6] };

    const hEmpty = stateHash(snap);
    const hCmd1 = stateHash(snap, [cmd1]);
    const hCmd12 = stateHash(snap, [cmd1, cmd2]);

    expect(hCmd1).not.toBe(hEmpty);
    expect(hCmd12).not.toBe(hCmd1);
  });
});

describe('canonicalize', () => {
  it('formats bigints as hex strings', () => {
    expect(canonicalize(255n)).toBe('ff');
  });

  it('sorts object keys', () => {
    const obj = { z: 1, a: 2, m: 3 };
    expect(Object.keys(canonicalize(obj) as Record<string, unknown>)).toEqual(['a', 'm', 'z']);
  });
});

describe('fnv1a64', () => {
  it('hashes an empty string to offset basis in hex', () => {
    const hash = fnv1a64('');
    expect(hash).toBe('cbf29ce484222325');
  });
});
