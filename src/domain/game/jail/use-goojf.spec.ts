import { describe, expect, it } from 'vitest';
import { applyUseGoojf } from './use-goojf';
import { applyCommand } from '../apply-command';
import type { GameCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerState } from '../player';
import { START_CASH } from '../../board/board-data';
import { initializeDecks } from '../cards/deck-state';
import { deriveDeckSeeds } from '../deck-seed';
import type { Topic } from '../../room/topic';
import { applyTurnRoll } from '../turn/turn-roll';

function makeState(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
  const seeds = deriveDeckSeeds('0123456789abcdef' as Topic);
  const decks = initializeDecks(seeds);
  const players: PlayerState[] = [
    {
      id: 0,
      name: 'Alice',
      mark: { colour: 'red', glyph: 'A' },
      cash: START_CASH,
      inJail: true,
      jailTurns: 0,
      goojfCards: 1,
      goojfHeld: ['chance'],
      bankrupt: false,
    },
    {
      id: 1,
      name: 'Bob',
      mark: { colour: 'blue', glyph: 'B' },
      cash: START_CASH,
      inJail: false,
      jailTurns: 0,
      goojfCards: 0,
      goojfHeld: [],
      bankrupt: false,
    },
  ];

  return {
    deckSeeds: seeds,
    decks,
    activeCard: null,
    players,
    ownership: {},
    turn: {
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    },
    flow: null,
    outcome: null,
    log: [],
    positions: { 0: 10, 1: 0 },
    buildings: {},
    buildingStock: { houses: 32, hotels: 12 },
    mortgaged: {},
    doubleInterestPending: {},
    lastMovement: null,
    rollOff: null,
    ...overrides,
  };
}

describe('US-F6.5 applyUseGoojf', () => {
  it('throws on invalid turn state or non-jailed player', () => {
    const base = makeState();

    expect(() => applyUseGoojf({ ...base, turn: null }, { kind: 'use-goojf', playerId: 0 })).toThrow(
      /no active turn/,
    );

    expect(() =>
      applyUseGoojf(
        { ...base, turn: { ...base.turn!, player: 1 } },
        { kind: 'use-goojf', playerId: 0 },
      ),
    ).toThrow(/not player 0/);

    expect(() =>
      applyUseGoojf(
        { ...base, turn: { ...base.turn!, phase: 'auto-resolving' } },
        { kind: 'use-goojf', playerId: 0 },
      ),
    ).toThrow(/phase is auto-resolving/);

    expect(() =>
      applyUseGoojf(
        {
          ...base,
          players: base.players.map((p) => (p.id === 0 ? { ...p, inJail: false } : p)),
        },
        { kind: 'use-goojf', playerId: 0 },
      ),
    ).toThrow(/not in jail/);

    expect(() =>
      applyUseGoojf(
        {
          ...base,
          players: base.players.map((p) => (p.id === 0 ? { ...p, goojfHeld: [], goojfCards: 0 } : p)),
        },
        { kind: 'use-goojf', playerId: 0 },
      ),
    ).toThrow(/holds no GOOJF/);
  });

  it('releases jailed player and returns card to originating deck bottom', () => {
    const base = makeState();
    // Simulate Chance deck having 15 cards before return
    const decksWithHeldCard = {
      ...base.decks!,
      chance: base.decks!.chance.filter((c) => c !== 7),
    };
    expect(decksWithHeldCard.chance).toHaveLength(15);

    const next = applyUseGoojf(
      { ...base, decks: decksWithHeldCard },
      { kind: 'use-goojf', playerId: 0 },
    );

    const alice = next.players.find((p) => p.id === 0)!;
    expect(alice.inJail).toBe(false);
    expect(alice.goojfCards).toBe(0);
    expect(alice.goojfHeld).toEqual([]);

    // Returned to Chance deck bottom
    expect(next.decks!.chance).toHaveLength(16);
    expect(next.decks!.chance[15]).toBe(7);

    // Emits jail log
    const lastLog = next.log[next.log.length - 1];
    expect(lastLog.kind).toBe('jail');
    expect(lastLog.payload).toEqual({
      kind: 'jail',
      event: 'use-goojf',
      playerId: 0,
    });
  });

  it('consumes first card in FIFO order when multiple GOOJF cards are held (US-F6.5 AC-3)', () => {
    const base = makeState();
    const decksWithHeldCards = {
      ...base.decks!,
      chance: base.decks!.chance.filter((c) => c !== 7),
      chest: base.decks!.chest.filter((c) => c !== 5),
    };
    const multiHolderState: GameSnapshot = {
      ...base,
      decks: decksWithHeldCards,
      players: base.players.map((p) =>
        p.id === 0 ? { ...p, goojfHeld: ['chance', 'chest'], goojfCards: 2 } : p,
      ),
    };

    // First use: defaults to FIFO (Chance)
    const afterFirst = applyUseGoojf(multiHolderState, { kind: 'use-goojf', playerId: 0 });
    const aliceFirst = afterFirst.players.find((p) => p.id === 0)!;
    expect(aliceFirst.inJail).toBe(false);
    expect(aliceFirst.goojfCards).toBe(1);
    expect(aliceFirst.goojfHeld).toEqual(['chest']);
    expect(afterFirst.decks!.chance[afterFirst.decks!.chance.length - 1]).toBe(7);
    expect(afterFirst.decks!.chest).toHaveLength(15); // chest still not returned

    // Jail Alice again and use second card
    const jailedAgain: GameSnapshot = {
      ...afterFirst,
      players: afterFirst.players.map((p) => (p.id === 0 ? { ...p, inJail: true } : p)),
    };
    const afterSecond = applyUseGoojf(jailedAgain, { kind: 'use-goojf', playerId: 0 });
    const aliceSecond = afterSecond.players.find((p) => p.id === 0)!;
    expect(aliceSecond.inJail).toBe(false);
    expect(aliceSecond.goojfCards).toBe(0);
    expect(aliceSecond.goojfHeld).toEqual([]);
    expect(afterSecond.decks!.chest[afterSecond.decks!.chest.length - 1]).toBe(5);
  });

  it('allows immediate subsequent roll once released from jail on same turn', () => {
    const base = makeState();
    const released = applyUseGoojf(base, { kind: 'use-goojf', playerId: 0 });

    expect(released.turn?.phase).toBe('awaiting-roll');
    expect(released.players[0].inJail).toBe(false);

    // Roll succeeds and moves from Jail (space 10) to space 15
    const rolled = applyTurnRoll(released, {
      kind: 'roll',
      playerId: 0,
      dice: [2, 3],
    });
    expect(rolled.positions[0]).toBe(15);
  });

  it('a GOOJF acquired through the US-F9.1 trade execution is usable exactly like a drawn one (US-F7.4 AC-4)', () => {
    const base = makeState();
    // Bob (seat 1) holds a drawn Community Chest GOOJF; both deck halves miss
    // the circulating card until it returns (Chance #7 is still with Alice).
    const cardsExDecks = {
      ...base.decks!,
      chance: base.decks!.chance.filter((c) => c !== 7),
      chest: base.decks!.chest.filter((c) => c !== 5),
    };
    // Trade the chest GOOJF from Bob to Alice via the two-phase atomic flow.
    const tradedState: GameSnapshot = {
      ...base,
      decks: cardsExDecks,
      players: base.players.map((p) => {
        if (p.id === 1) return { ...p, goojfCards: 1, goojfHeld: ['chest'] as const };
        return p;
      }),
    };

    const script: readonly GameCommand[] = [
      { kind: 'propose-trade', playerId: 1, to: 0, offered: { cash: 0, properties: [], goojf: ['chest'] }, requested: { cash: 150, properties: [], goojf: [] } },
      { kind: 'accept-trade', playerId: 0 }, // recipient answers 'proposed' → awaiting-confirmation
      { kind: 'accept-trade', playerId: 1 }, // initiator confirms → atomic execution
    ];
    const afterExecution = script.reduce(applyCommand, tradedState);

    // US-F9.2 (TC-F6.5.2/TC-F7.4.2-step-3, engine level): the card moved at a
    // freely agreed £150 price — pure player↔player cash, no engine price.
    expect(afterExecution.players[0].cash).toBe(1500 - 150);
    expect(afterExecution.players[1].cash).toBe(1500 + 150);

    // The bought card now sits in Alice's hand behind her drawn card (US-F9.2).
    expect(afterExecution.players[0].goojfHeld).toEqual(['chance', 'chest']);
    expect(afterExecution.players[0].goojfCards).toBe(2);
    expect(afterExecution.players[1].goojfHeld).toEqual([]);
    expect(afterExecution.players[0].inJail).toBe(true); // still jailed; the card awaits her exit

    // FIFO (US-F6.5 AC-3): the first-used card is the drawn one…
    const afterFirst = applyUseGoojf(afterExecution, { kind: 'use-goojf', playerId: 0 });
    expect(afterFirst.players[0].inJail).toBe(false);
    expect(afterFirst.players[0].goojfHeld).toEqual(['chest']);
    expect(afterFirst.decks!.chance.at(-1)).toBe(7); // drawn card returned to Chance bottom
    expect(afterFirst.decks!.chest).toHaveLength(15); // bought card remains held

    // …then — jailed again — the trade-acquired card releases and returns to its own deck.
    const jailedAgain: GameSnapshot = {
      ...afterFirst,
      players: afterFirst.players.map((p) => (p.id === 0 ? { ...p, inJail: true } : p)),
    };
    const afterSecond = applyUseGoojf(jailedAgain, { kind: 'use-goojf', playerId: 0 });
    expect(afterSecond.players[0].inJail).toBe(false);
    expect(afterSecond.players[0].goojfHeld).toEqual([]);
    expect(afterSecond.players[0].goojfCards).toBe(0);
    expect(afterSecond.decks!.chest.at(-1)).toBe(5); // bought card returned to Chest bottom (FR-G5)
    expect(afterSecond.decks!.chance).toHaveLength(16);
  });
});
