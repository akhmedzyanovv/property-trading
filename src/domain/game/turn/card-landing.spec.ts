import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyCardLanding, drawCard, resolveActiveCard } from './card-landing';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';

const TOPIC = '0123456789abcdef';

function testState(): GameSnapshot {
  const base = createInitialGameState(defaultRoster(3), TOPIC);
  return {
    ...base,
    turn: {
      player: 0,
      phase: 'awaiting-roll',
      doublesRollAgain: false,
      doublesCount: 0,
    },
    rollOff: null,
  };
}

describe('US-F6.1 card landing reducer', () => {
  it('landing on Chance (space 7) draws top card in seeded sequence, logs draw, returns card to bottom, and concludes landing', () => {
    const initial = testState();
    const initialWithCard6: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chance: [6, ...initial.decks!.chance.filter((c) => c !== 6)],
      },
    };
    const expectedFirstCard = initialWithCard6.decks!.chance[0];

    const result = applyCardLanding(initialWithCard6, 7 as SpaceId, false);

    // Active card cleared after routine resolution
    expect(result.activeCard).toBeNull();

    // Log contains card draw entry
    const cardLog = result.log.find((l) => l.kind === 'card');
    expect(cardLog).toBeDefined();
    expect(cardLog?.payload).toEqual({
      kind: 'card',
      playerId: 0,
      deck: 'chance',
      cardNumber: expectedFirstCard,
    });
    expect(cardLog?.players).toEqual([0]);

    // Card returned to bottom: 16 cards present, last card is drawn card
    expect(result.decks?.chance).toHaveLength(16);
    expect(result.decks?.chance[15]).toBe(expectedFirstCard);

    // Turn rotated to player 1 (rolledDoubles: false)
    expect(result.turn?.player).toBe(1);
  });

  it('landing on Community Chest (space 2) draws top card from chest deck in seeded sequence', () => {
    const initial = testState();
    const initialWithCard2: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chest: [2, ...initial.decks!.chest.filter((c) => c !== 2)],
      },
    };
    const expectedFirstCard = initialWithCard2.decks!.chest[0];

    const result = applyCardLanding(initialWithCard2, 2 as SpaceId, false);

    expect(result.activeCard).toBeNull();
    const cardLog = result.log.find((l) => l.kind === 'card');
    expect(cardLog?.payload).toEqual({
      kind: 'card',
      playerId: 0,
      deck: 'chest',
      cardNumber: expectedFirstCard,
    });
    expect(result.decks?.chest).toHaveLength(16);
    expect(result.decks?.chest[15]).toBe(expectedFirstCard);
  });

  it('second landing draws card 2 in seeded order', () => {
    const initial = testState();
    const initialWithCard6: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chance: [6, ...initial.decks!.chance.filter((c) => c !== 6)],
      },
    };
    const chanceOrder = initialWithCard6.decks!.chance;
    const firstDraw = applyCardLanding(initialWithCard6, 7 as SpaceId, false);

    // Reset turn to player 1
    const secondLanding = applyCardLanding(firstDraw, 7 as SpaceId, false);
    const cardLogs = secondLanding.log.filter(
      (l) => l.kind === 'card' && 'cardNumber' in l.payload,
    );
    expect(cardLogs).toHaveLength(2);
    expect(cardLogs[1].payload).toEqual({
      kind: 'card',
      playerId: 1,
      deck: 'chance',
      cardNumber: chanceOrder[1],
    });
  });

  it('doubles roll keeps turn for active player (doublesRollAgain: true)', () => {
    const initial = testState();
    const initialWithCard6: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chance: [6, ...initial.decks!.chance.filter((c) => c !== 6)],
      },
    };
    const result = applyCardLanding(initialWithCard6, 7 as SpaceId, true);

    expect(result.turn?.player).toBe(0);
    expect(result.turn?.doublesRollAgain).toBe(true);
    expect(result.turn?.doublesCount).toBe(1);
  });

  it('drawCard leaves card in flight (activeCard !== null, 15 cards in deck) until resolveActiveCard is called', () => {
    const initial = testState();
    const topChance = initial.decks!.chance[0];

    const inFlight = drawCard(initial, 'chance');
    expect(inFlight.activeCard).toEqual({
      deck: 'chance',
      cardNumber: topChance,
      cardId: `chance-${topChance}`,
      drawer: 0,
    });
    expect(inFlight.decks?.chance).toHaveLength(15);
    expect(inFlight.decks?.chance.includes(topChance)).toBe(false);

    const resolved = resolveActiveCard(inFlight, false);
    expect(resolved.activeCard).toBeNull();
    expect(resolved.decks?.chance).toHaveLength(16);
    expect(resolved.decks?.chance[15]).toBe(topChance);
  });

  it('throws when applying card landing to a non-card space', () => {
    const initial = testState();
    expect(() => applyCardLanding(initial, 1 as SpaceId, false)).toThrow(/neither chance nor chest/);
  });
});

describe('US-F6.4 Go To Jail card', () => {
  it('sending player directly to Jail corner, clearing doubles, and ending turn with no salary', () => {
    const initial = testState();
    // Seed Chance top card with 9 (Go to Jail)
    const stateWithJailCard: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chance: [9, ...initial.decks!.chance.filter((c) => c !== 9)],
      },
      positions: { 0: 36, 1: 0, 2: 0 }, // Chance 36 is past GO relative to space 10
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: true,
        doublesCount: 1,
      },
    };
    const initialCash = stateWithJailCard.players[0].cash;

    // Land on space 36 with rolledDoubles = true
    const result = applyCardLanding(stateWithJailCard, 36 as SpaceId, true);

    // 1. Direct slide to Jail, inJail = true
    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.lastMovement).toEqual({
      id: expect.stringMatching(/^mvt-jail-/),
      kind: 'jail',
      playerId: 0,
      path: [36, 10],
      dice: null,
    });

    // 2. Cash unchanged — no salary even though crossing GO (FR-G4, FR-I2)
    expect(result.players[0].cash).toBe(initialCash);

    // 3. Turn ends immediately and doubles cleared: rotated to next player
    expect(result.turn?.player).toBe(1);
    expect(result.turn?.doublesRollAgain).toBe(false);
    expect(result.turn?.doublesCount).toBe(0);

    // 4. Card returned to bottom of Chance deck
    expect(result.decks?.chance).toHaveLength(16);
    expect(result.decks?.chance[15]).toBe(9);

    // 5. Log includes card draw and uniform jail entry (D28)
    const jailLog = result.log.find((l) => l.kind === 'jail');
    expect(jailLog).toBeDefined();
    expect(jailLog?.payload).toEqual({
      kind: 'jail',
      playerId: 0,
      source: 'card',
    });
  });

  it('Chest card #6 sends player directly to jail', () => {
    const initial = testState();
    const stateWithChest6: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chest: [6, ...initial.decks!.chest.filter((c) => c !== 6)],
      },
      positions: { 0: 2, 1: 0, 2: 0 },
    };

    const result = applyCardLanding(stateWithChest6, 2 as SpaceId, false);

    expect(result.positions[0]).toBe(10);
    expect(result.players[0].inJail).toBe(true);
    expect(result.turn?.player).toBe(1);
    expect(result.decks?.chest).toHaveLength(16);
    expect(result.decks?.chest[15]).toBe(6);
  });
});

describe('US-F6.5 GOOJF holdings and deck retention', () => {
  it('drawing Chance GOOJF (#7) retains card in player holdings and leaves deck with 15 cards', () => {
    const initial = testState();
    const stateWithGoojf: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chance: [7, ...initial.decks!.chance.filter((c) => c !== 7)],
      },
    };

    const result = applyCardLanding(stateWithGoojf, 7 as SpaceId, true);

    // Held in player's holdings
    const player0 = result.players[0];
    expect(player0.goojfCards).toBe(1);
    expect(player0.goojfHeld).toEqual(['chance']);

    // Deck retains 15 cards (out of circulation)
    expect(result.decks?.chance).toHaveLength(15);
    expect(result.decks?.chance.includes(7)).toBe(false);

    // Doubles roll respected: player 0 still active
    expect(result.turn?.player).toBe(0);
    expect(result.turn?.doublesRollAgain).toBe(true);
  });

  it('drawing Chest GOOJF (#5) retains card in player holdings and leaves deck with 15 cards', () => {
    const initial = testState();
    const stateWithChestGoojf: GameSnapshot = {
      ...initial,
      decks: {
        ...initial.decks!,
        chest: [5, ...initial.decks!.chest.filter((c) => c !== 5)],
      },
    };

    const result = applyCardLanding(stateWithChestGoojf, 2 as SpaceId, false);

    const player0 = result.players[0];
    expect(player0.goojfCards).toBe(1);
    expect(player0.goojfHeld).toEqual(['chest']);
    expect(result.decks?.chest).toHaveLength(15);
    expect(result.decks?.chest.includes(5)).toBe(false);

    // Turn rotates when rolledDoubles is false
    expect(result.turn?.player).toBe(1);
  });
});
