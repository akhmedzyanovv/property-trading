import { describe, expect, it } from 'vitest';
import { createFixtureSnapshot, FIXTURE_SCENARIOS, scenarioKeyOf, type FixtureScenarioKey } from './fixture-snapshot';
import { BOARD_SPACES } from '../../domain/board/board-data';
import type { SpaceId } from '../../domain/board/space';

const BOARD_IDS = new Set(BOARD_SPACES.map((s) => s.id));

/** Board-order predecessor on the 40-space ring (id 0 follows id 39). */
function boardPredecessor(id: SpaceId): SpaceId {
  return ((id - 1 + 40) % 40) as SpaceId;
}

/** Every scenario key the dev switcher and the command table rely on. */
const ALL_SCENARIOS = FIXTURE_SCENARIOS.map((s) => s.key);

describe('createFixtureSnapshot', () => {
  it('creates six players', () => {
    expect(createFixtureSnapshot().players).toHaveLength(6);
  });

  it('ambient roster: one jailed, one bankrupt player, Chiara holds two GOOJF cards', () => {
    const players = createFixtureSnapshot('ambient').players;
    expect(players.filter((p) => p.inJail)).toHaveLength(1);
    expect(players.filter((p) => p.bankrupt)).toHaveLength(1);
    expect(players.some((p) => p.goojfCards === 2)).toBe(true);
    expect(createFixtureSnapshot('game-over').outcome).toEqual({ winner: 0 });
  });

  it('keeps bankrupt players at £0 cash', () => {
    const bankrupt = createFixtureSnapshot('ambient').players.find((p) => p.bankrupt);
    expect(bankrupt?.cash).toBe(0);
  });

  it('covers every colour group and stations/utilities in ownership', () => {
    const owned = Object.keys(createFixtureSnapshot('ambient').ownership).map(Number);
    const groups = [
      [1, 3], [6, 9], [11], [16, 19], [21], [26, 29], [31], [37, 39],
      [5, 15], [12, 28],
    ].flat();
    expect(owned).toEqual(expect.arrayContaining(groups));
  });

  it('has a log with distinct entry ids in every scenario', () => {
    for (const { key } of FIXTURE_SCENARIOS) {
      const log = createFixtureSnapshot(key).log;
      expect(log.length, key).toBeGreaterThan(0);
      expect(new Set(log.map((e) => e.id)).size, key).toBe(log.length);
    }
  });

  it('US-F13.4 seed: chronological push order with ascending monotonic ids', () => {
    const log = createFixtureSnapshot('ambient').log;
    expect(log.map((e) => e.id)).toEqual([
      'f-log-1', 'f-log-2', 'f-log-3', 'f-log-4', 'f-log-5', 'f-log-6',
      'f-log-7', 'f-log-8', 'f-log-9', 'f-log-10', 'f-log-11', 'f-log-12',
      'f-log-13',
    ]);
    expect(log.map((e) => Number(e.id.replace('f-log-', '')))).toEqual(
      [...log.keys()].map((n) => n + 1),
    );
  });

  it('US-F13.4 seed: covers every UI-13 event family in the ambient log', () => {
    const kinds = createFixtureSnapshot('ambient').log.map((e) => e.kind);
    for (const kind of ['roll', 'rent', 'tax', 'salary', 'card', 'buy', 'auction', 'trade', 'jail', 'debt', 'connection'] as const) {
      expect(kinds, kind).toContain(kind);
    }
  });

  it('US-F13.4: routine rent entry shows payer + owner and is never blocking (UI-6, D9)', () => {
    const rent = createFixtureSnapshot('ambient').log.find((e) => e.kind === 'rent');
    expect(rent?.players).toEqual([2, 0]); // [payer, owner]
    expect(rent?.blocking).toBeUndefined();
    expect(rent?.payload).toEqual({
      kind: 'rent',
      payerId: 2,
      recipientId: 0,
      amount: 20,
    });
  });

  it('is deterministic for the same scenario and seed variant', () => {
    expect(createFixtureSnapshot('ambient', 3)).toEqual(createFixtureSnapshot('ambient', 3));
  });

  it('changes cash deterministically with the seed variant for active players', () => {
    const base = createFixtureSnapshot('ambient', 0);
    const shifted = createFixtureSnapshot('ambient', 2);
    const drift = shifted.players.filter((p) => !p.bankrupt);
    expect(drift.every((p) => p.cash === base.players[p.id].cash + 20)).toBe(true);
    expect(drift.length).toBeGreaterThan(0);
  });

  describe('US-F13.3: turn/flow/outcome wiring per scenario', () => {
    it('ambient targets another player’s roll; my-roll targets the viewer', () => {
      expect(createFixtureSnapshot('ambient').turn).toEqual({
        player: 2,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      });
      expect(createFixtureSnapshot('my-roll').turn).toEqual({
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      });
      expect(createFixtureSnapshot('doubles-again').turn?.doublesRollAgain).toBe(true);
    });

    it('buy decision belongs to the landing player (FR-E1)', () => {
      expect(createFixtureSnapshot('buy-decision').flow).toEqual({
        kind: 'buy-decision',
        player: 0,
        space: 1,
      });
    });

    it('auction scenarios vary slot and passed by viewer seat (A2)', () => {
      expect(createFixtureSnapshot('auction-my-slot').flow).toMatchObject({
        kind: 'auction',
        slot: 0,
        passed: [],
      });
      expect(createFixtureSnapshot('auction-waiting').flow).toMatchObject({ kind: 'auction', slot: 2 });
      expect(createFixtureSnapshot('auction-passed').flow).toMatchObject({
        kind: 'auction',
        passed: [0],
      });
    });

    it('debt names debtor and creditor; trade names from/to (D13/UI-3)', () => {
      expect(createFixtureSnapshot('debt-debtor').flow).toEqual({
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 2,
        amount: 220,
        rolledDoubles: false,
      });
      expect(createFixtureSnapshot('debt-creditor').flow).toEqual({
        kind: 'debt-resolution',
        debtor: 2,
        creditor: 0,
        amount: 220,
        rolledDoubles: false,
      });
      expect(createFixtureSnapshot('trade-offer').flow).toEqual({
        kind: 'trade-offer',
        from: 2,
        to: 0,
      });
    });

    it('auto-resolving has no flow; turn-ended/outcome variants carry no flow (D9/D16/FR-M4)', () => {
      expect(createFixtureSnapshot('resolving').flow).toBeNull();
      expect(createFixtureSnapshot('turn-ended').turn?.phase).toBe('turn-ended');
      expect(createFixtureSnapshot('game-over').turn).toBeNull();
      expect(createFixtureSnapshot('game-over').flow).toBeNull();
    });

    it('round-trips every scenario through scenarioKeyOf', () => {
      for (const key of ALL_SCENARIOS) {
        // Both jailed-turn GOOJF variants converge to the same demo key; the
        // command table below covers both button sets.
        const expected = key === 'jailed-turn-no-goojf' ? 'jailed-turn' : key;
        expect(scenarioKeyOf(createFixtureSnapshot(key)), key).toBe(expected);
      }
    });

    it('blocking log entries accompany blocking flows only (A2/D13 markers)', () => {
      expect(
        createFixtureSnapshot('auction-my-slot').log.some((e) => e.blocking === true),
      ).toBe(true);
      expect(
        createFixtureSnapshot('resolving').log.every((e) => e.blocking !== true),
      ).toBe(true);
      // US-F13.4: blocking tags mark exactly the open-auction and escalated-debt
      // scenario entries; every other scenario (and the seed) stays unmarked.
      const blockingScenarios: readonly FixtureScenarioKey[] = [
        'auction-my-slot',
        'auction-waiting',
        'auction-passed',
        'debt-creditor',
        'debt-debtor',
      ];
      for (const { key } of FIXTURE_SCENARIOS) {
        const blocked = blockingScenarios.includes(key);
        for (const entry of createFixtureSnapshot(key).log) {
          if (entry.blocking === true) expect(blocked, `${key}: ${entry.id}`).toBe(true);
        }
        // Even in blocking scenarios only the appended flow entry carries it.
        expect(
          createFixtureSnapshot(key).log.filter((e) => e.blocking === true).length,
          key,
        ).toBe(blocked ? 1 : 0);
      }
    });
  });

  describe('read-model invariants (US-F13.2)', () => {
    it('seeds positions for every non-bankrupt player and none for bankrupt ones (FR-M5)', () => {
      const snapshot = createFixtureSnapshot('ambient');
      const bankruptIds = snapshot.players.filter((p) => p.bankrupt).map((p) => p.id);
      expect(bankruptIds).toEqual([1]);
      for (const player of snapshot.players) {
        if (player.bankrupt) {
          expect(snapshot.positions[player.id]).toBeUndefined();
        } else {
          expect(snapshot.positions[player.id]).toBeDefined();
          expect(BOARD_IDS.has(snapshot.positions[player.id] as SpaceId)).toBe(true);
        }
      }
    });

    it('contrasts imprisoned (Alice) vs Just Visiting (Eva) on space 10', () => {
      const snapshot = createFixtureSnapshot('ambient');
      expect(snapshot.positions[0]).toBe(10);
      expect(snapshot.players[0].inJail).toBe(true);
      expect(snapshot.positions[4]).toBe(10);
      expect(snapshot.players[4].inJail).toBe(false);
    });

    it('seeds a default lastMovement whose path ends at the player\'s position', () => {
      const snapshot = createFixtureSnapshot('ambient');
      const movement = snapshot.lastMovement;
      expect(movement).not.toBeNull();
      expect(movement?.kind).toBe('roll');
      expect(movement?.dice).toEqual([5, 4]);
      expect(movement?.path.length).toBeGreaterThanOrEqual(4);
      for (let i = 1; i < movement!.path.length; i++) {
        expect(boardPredecessor(movement!.path[i] as SpaceId)).toBe(movement!.path[i - 1]);
      }
      const destination = movement!.path.at(-1) as SpaceId;
      expect(snapshot.positions[movement!.playerId]).toBe(destination);
    });

    it('keeps building values within the FR-J2 BuildingLevel model', () => {
      const snapshot = createFixtureSnapshot('ambient');
      const levels: unknown[] = [0, 1, 2, 3, 4, 'hotel'];
      for (const [spaceId, level] of Object.entries(snapshot.buildings)) {
        expect(levels).toContain(level);
        expect(BOARD_IDS.has(Number(spaceId) as SpaceId)).toBe(true);
      }
      expect(snapshot.buildings[21]).toBe('hotel');
    });

    it('reports a Bank building stock consistent with the seeded builds (US-F2.2, FR-B3)', () => {
      const snapshot = createFixtureSnapshot('ambient');
      // BUILDINGS_SEED stands 10 houses + 1 hotel; stock must be the remainder
      // of the full 32/12 (US-F2.1 canon stock).
      expect(snapshot.buildingStock).toEqual({ houses: 22, hotels: 11 });
      const housesBuilt = Object.values(snapshot.buildings)
        .filter((level) => level !== undefined && level !== 'hotel')
        .reduce<number>((total, level) => total + (level as number), 0);
      const hotelsBuilt = Object.values(snapshot.buildings).filter(
        (level) => level === 'hotel',
      ).length;
      expect(snapshot.buildingStock.houses + housesBuilt).toBe(32);
      expect(snapshot.buildingStock.hotels + hotelsBuilt).toBe(12);
    });

    it('marks every mortgaged space as owned (FR-L1/L3)', () => {
      const snapshot = createFixtureSnapshot('ambient');
      Object.entries(snapshot.mortgaged).forEach(([spaceId]) => {
        expect(snapshot.ownership[Number(spaceId) as SpaceId]).toBeDefined();
      });
      expect(snapshot.mortgaged[26]).toBe(true);
    });

    it('stays presence-static across seed variants (tokens don\'t thrash on demo pushes)', () => {
      const base = createFixtureSnapshot('ambient', 0);
      const shifted = createFixtureSnapshot('ambient', 1);
      expect(shifted.positions).toEqual(base.positions);
      expect(shifted.buildings).toEqual(base.buildings);
      expect(shifted.mortgaged).toEqual(base.mortgaged);
      expect(shifted.lastMovement).toEqual(base.lastMovement);
    });
  });
});
