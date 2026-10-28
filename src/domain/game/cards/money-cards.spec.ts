import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import { applyCardLanding } from '../turn/card-landing';
import { applyCommand } from '../apply-command';
import { countPlayerBuildings, calculateStreetRepairs } from './street-repairs';

const TOPIC = '0123456789abcdef';

function testState(overrides: Partial<GameSnapshot> = {}): GameSnapshot {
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
    ...overrides,
  };
}

describe('US-F6.3 Money Cards: Pure Street Repairs Calculator', () => {
  it('correctly counts houses and hotels owned by player (AC-6)', () => {
    const state = testState({
      ownership: { 1: 0, 3: 0, 6: 1 },
      buildings: { 1: 3, 3: 'hotel', 6: 2 },
    });

    const player0Counts = countPlayerBuildings(state, 0);
    expect(player0Counts).toEqual({ houses: 3, hotels: 1 });

    const player1Counts = countPlayerBuildings(state, 1);
    expect(player1Counts).toEqual({ houses: 2, hotels: 0 });

    const player2Counts = countPlayerBuildings(state, 2);
    expect(player2Counts).toEqual({ houses: 0, hotels: 0 });
  });

  it('calculates street repair costs accurately for Chance and Community Chest (AC-6, TC-F6.3.3)', () => {
    const state = testState({
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 3, 3: 'hotel' }, // 3 houses, 1 hotel
    });

    // Chance 10: £25/house, £100/hotel -> 3*25 + 1*100 = 175
    const chanceRepairs = calculateStreetRepairs(state, 0, 25, 100);
    expect(chanceRepairs).toEqual({ amount: 175, houses: 3, hotels: 1 });

    // Community Chest 14: £40/house, £110/hotel -> 3*40 + 1*110 = 230
    const chestRepairs = calculateStreetRepairs(state, 0, 40, 110);
    expect(chestRepairs).toEqual({ amount: 230, houses: 3, hotels: 1 });

    // Player with 0 buildings charges £0
    const zeroRepairs = calculateStreetRepairs(state, 1, 25, 100);
    expect(zeroRepairs).toEqual({ amount: 0, houses: 0, hotels: 0 });
  });
});

describe('US-F6.3 TC-F6.3.1: Pay Bank and Receive from Bank (2 tabs / automated)', () => {
  it('pay-the-Bank debits card amount to the Bank and logs entry (AC-1)', () => {
    const initial = testState({
      decks: {
        ...testState().decks!,
        chest: [3, ...testState().decks!.chest.filter((c) => c !== 3)], // Chest 3 = Doctor's bill (£50)
      },
    });

    const result = applyCardLanding(initial, 2 as SpaceId, false);

    expect(result.players[0].cash).toBe(1500 - 50);
    expect(result.activeCard).toBeNull();
    expect(result.decks?.chest).toHaveLength(16);
    expect(result.decks?.chest[15]).toBe(3);

    const moneyLog = result.log.find((l) => l.payload.kind === 'card' && l.payload.event === 'pay-bank');
    expect(moneyLog).toBeDefined();
    expect(moneyLog?.payload).toEqual({
      kind: 'card',
      event: 'pay-bank',
      playerId: 0,
      amount: 50,
    });
  });

  it('receive-from-the-Bank credits card amount to drawer and logs entry (AC-2)', () => {
    const initial = testState({
      decks: {
        ...testState().decks!,
        chest: [2, ...testState().decks!.chest.filter((c) => c !== 2)], // Chest 2 = Bank refund (£200)
      },
    });

    const result = applyCardLanding(initial, 2 as SpaceId, false);

    expect(result.players[0].cash).toBe(1500 + 200);
    expect(result.activeCard).toBeNull();
    expect(result.decks?.chest).toHaveLength(16);
    expect(result.decks?.chest[15]).toBe(2);

    const moneyLog = result.log.find((l) => l.payload.kind === 'card' && l.payload.event === 'receive-from-bank');
    expect(moneyLog).toBeDefined();
    expect(moneyLog?.payload).toEqual({
      kind: 'card',
      event: 'receive-from-bank',
      playerId: 0,
      amount: 200,
    });
  });
});

describe('US-F6.3 TC-F6.3.3: Street Repairs Landing Resolution', () => {
  it('charges computed amount for owned houses and hotel (AC-6)', () => {
    const initial = testState({
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 3, 3: 'hotel' },
      decks: {
        ...testState().decks!,
        chance: [10, ...testState().decks!.chance.filter((c) => c !== 10)], // Chance 10 = £25/house, £100/hotel
      },
    });

    const result = applyCardLanding(initial, 7 as SpaceId, false);

    expect(result.players[0].cash).toBe(1500 - 175);
    const repairLog = result.log.find((l) => l.payload.kind === 'card' && l.payload.event === 'repairs');
    expect(repairLog?.payload).toEqual({
      kind: 'card',
      event: 'repairs',
      playerId: 0,
      amount: 175,
      houses: 3,
      hotels: 1,
    });
  });

  it('charges £0 to drawer with no buildings (AC-6)', () => {
    const initial = testState({
      decks: {
        ...testState().decks!,
        chance: [10, ...testState().decks!.chance.filter((c) => c !== 10)],
      },
    });

    const result = applyCardLanding(initial, 7 as SpaceId, false);

    expect(result.players[0].cash).toBe(1500);
    const repairLog = result.log.find((l) => l.payload.kind === 'card' && l.payload.event === 'repairs');
    expect(repairLog?.payload).toEqual({
      kind: 'card',
      event: 'repairs',
      playerId: 0,
      amount: 0,
      houses: 0,
      hotels: 0,
    });
  });
});

describe('US-F6.3 TC-F6.3.5: Pre-F11.2 Bank Debt Invariant', () => {
  it('throws Error when drawer cash is insufficient for pay-the-bank (AC-7)', () => {
    const poorState = testState({
      players: testState().players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
      decks: {
        ...testState().decks!,
        chance: [11, ...testState().decks!.chance.filter((c) => c !== 11)], // Speeding fine £15
      },
    });

    expect(() => applyCardLanding(poorState, 7 as SpaceId, false)).toThrow(
      /player 0 cannot pay £15 to the Bank with £10 — debt flows lift with F11 \(D13\)/,
    );
    expect(poorState.players[0].cash).toBe(10);
  });

  it('throws Error when drawer cash is insufficient for street repairs (AC-7)', () => {
    const poorState = testState({
      players: testState().players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p)),
      ownership: { 1: 0 },
      buildings: { 1: 1 }, // 1 house * £25 = £25
      decks: {
        ...testState().decks!,
        chance: [10, ...testState().decks!.chance.filter((c) => c !== 10)],
      },
    });

    expect(() => applyCardLanding(poorState, 7 as SpaceId, false)).toThrow(
      /player 0 cannot pay £25 to the Bank with £10 — debt flows lift with F11 \(D13\)/,
    );
  });
});

describe('US-F6.3 TC-F6.3.2: Collect from each other player (Chest 9)', () => {
  it('auto-debits all other solvent players in clockwise turn order (AC-3)', () => {
    const state = testState({
      decks: {
        ...testState().decks!,
        chest: [9, ...testState().decks!.chest.filter((c) => c !== 9)], // Birthday: collect £10 from each
      },
    });

    // Player 0 draws: players 1 and 2 owe £10 each
    const result = applyCardLanding(state, 2 as SpaceId, false);

    expect(result.players[0].cash).toBe(1500 + 20);
    expect(result.players[1].cash).toBe(1500 - 10);
    expect(result.players[2].cash).toBe(1500 - 10);
    expect(result.flow).toBeNull();
    expect(result.activeCard).toBeNull();
    expect(result.decks?.chest).toHaveLength(16);
    expect(result.decks?.chest[15]).toBe(9);
  });

  it('escalates insolvent debtor to DebtResolutionFlow and holds turn barrier (AC-3, AC-5, TC-F6.3.2)', () => {
    const state = testState({
      players: testState().players.map((p) => (p.id === 2 ? { ...p, cash: 5 } : p)), // Player 2 has £5 < £10
      decks: {
        ...testState().decks!,
        chest: [9, ...testState().decks!.chest.filter((c) => c !== 9)],
      },
    });

    // Player 0 draws: player 1 is processed first (solvent), player 2 escalates
    const result = applyCardLanding(state, 2 as SpaceId, false);

    // Player 1 auto-debited £10, Player 0 credited £10
    expect(result.players[1].cash).toBe(1490);
    expect(result.players[0].cash).toBe(1510);
    // Player 2 unchanged, flow opens
    expect(result.players[2].cash).toBe(5);
    expect(result.flow).toEqual({
      kind: 'debt-resolution',
      debtor: 2,
      creditor: 0,
      amount: 10,
      rolledDoubles: false,
      pendingQueue: [],
    });

    // In-flight card retention (AC-5, D13)
    expect(result.activeCard).toEqual({
      deck: 'chest',
      cardNumber: 9,
      cardId: 'chest-9',
      drawer: 0,
    });
    expect(result.decks?.chest).toHaveLength(15);

    // Turn roll blocked while debt active
    expect(() => applyCommand(result, { kind: 'roll', playerId: 1, dice: [1, 2] })).toThrow(/blocked/);

    // Player 2 raises cash and pays debt in full
    const stateWithCash: GameSnapshot = {
      ...result,
      players: result.players.map((p) => (p.id === 2 ? { ...p, cash: 15 } : p)),
    };
    const resolved = applyCommand(stateWithCash, { kind: 'pay-debt', playerId: 2 });

    expect(resolved.flow).toBeNull();
    expect(resolved.activeCard).toBeNull();
    expect(resolved.decks?.chest).toHaveLength(16);
    expect(resolved.decks?.chest[15]).toBe(9);
    expect(resolved.players[0].cash).toBe(1520);
    expect(resolved.players[2].cash).toBe(5);
    expect(resolved.turn?.player).toBe(1); // turn rotates
  });
});

describe('US-F6.3 TC-F6.3.4: Pay each other player (Chance 14)', () => {
  it('auto-debits drawer when solvent and credits other players in clockwise order (AC-4)', () => {
    const state = testState({
      decks: {
        ...testState().decks!,
        chance: [14, ...testState().decks!.chance.filter((c) => c !== 14)], // Elected chair: pay each £50
      },
    });

    const result = applyCardLanding(state, 7 as SpaceId, false);

    expect(result.players[0].cash).toBe(1500 - 100);
    expect(result.players[1].cash).toBe(1500 + 50);
    expect(result.players[2].cash).toBe(1500 + 50);
    expect(result.activeCard).toBeNull();
    expect(result.decks?.chance).toHaveLength(16);
    expect(result.decks?.chance[15]).toBe(14);
  });

  it('sequential settlement: first obligation auto-debits, second escalates when drawer runs low on cash (AC-4, AC-5, TC-F6.3.4)', () => {
    // Player 0 has £60 cash. Players 1 and 2 active.
    // Clockwise order: Player 1 (receives £50, leaves Player 0 with £10), then Player 2 (Player 0 owes £50 with £10 -> escalates)
    const state = testState({
      players: testState().players.map((p) => (p.id === 0 ? { ...p, cash: 60 } : p)),
      decks: {
        ...testState().decks!,
        chance: [14, ...testState().decks!.chance.filter((c) => c !== 14)],
      },
    });

    const result = applyCardLanding(state, 7 as SpaceId, false);

    // Player 1 got £50, Player 0 has £10
    expect(result.players[1].cash).toBe(1550);
    expect(result.players[0].cash).toBe(10);
    expect(result.players[2].cash).toBe(1500);

    // Escalated to debt resolution with Player 2 as creditor
    expect(result.flow).toEqual({
      kind: 'debt-resolution',
      debtor: 0,
      creditor: 2,
      amount: 50,
      rolledDoubles: false,
      pendingQueue: [],
    });
    expect(result.activeCard?.cardId).toBe('chance-14');
    expect(result.decks?.chance).toHaveLength(15);

    // Player 0 raises cash and pays debt
    const stateWithCash: GameSnapshot = {
      ...result,
      players: result.players.map((p) => (p.id === 0 ? { ...p, cash: 60 } : p)),
    };
    const resolved = applyCommand(stateWithCash, { kind: 'pay-debt', playerId: 0 });

    expect(resolved.flow).toBeNull();
    expect(resolved.activeCard).toBeNull();
    expect(resolved.players[0].cash).toBe(10);
    expect(resolved.players[2].cash).toBe(1550);
    expect(resolved.decks?.chance).toHaveLength(16);
    expect(resolved.decks?.chance[15]).toBe(14);
    expect(resolved.turn?.player).toBe(1);
  });
});
