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
    const cardLogs = secondLanding.log.filter((l) => l.kind === 'card');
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
