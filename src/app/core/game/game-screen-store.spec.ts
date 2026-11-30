import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { GameScreenStore } from './game-screen-store';
import { GAME_STATE_SOURCE, MY_PLAYER_ID } from './game-state.token';
import type { GameStateSource } from '../../../application/game-state-source';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';
import { LOBBY_STATE } from '../../../domain/game/start/initial-state';
import type { PlayerState } from '../../../domain/game/player';

describe('GameScreenStore', () => {
  const alice: PlayerState = {
    id: 0,
    name: 'Alice',
    mark: { colour: '#3b82f6', glyph: '🎩' },
    cash: 1500,
    inJail: false,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  };

  const bob: PlayerState = {
    id: 1,
    name: 'Bob',
    mark: { colour: '#ef4444', glyph: '🚗' },
    cash: 1500,
    inJail: false,
    jailTurns: 0,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  };

  function setup(snapshot: GameSnapshot, myId: number | null = 0) {
    const snapSignal = signal(snapshot);
    const mockSource: GameStateSource = {
      snapshot: () => snapSignal(),
      subscribe: (cb: (s: GameSnapshot) => void) => {
        cb(snapSignal());
        return () => undefined;
      },
    };

    TestBed.configureTestingModule({
      providers: [
        GameScreenStore,
        { provide: GAME_STATE_SOURCE, useValue: mockSource },
        { provide: MY_PLAYER_ID, useValue: signal(myId) },
      ],
    });

    return TestBed.inject(GameScreenStore);
  }

  it('computes currentPlayer and isViewerTurn when turn is active', () => {
    const snap: GameSnapshot = {
      ...LOBBY_STATE,
      players: [alice, bob],
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesCount: 0,
        doublesRollAgain: false,
      },
    };

    const store = setup(snap, 0);
    expect(store.currentPlayer()?.name).toBe('Alice');
    expect(store.isViewerTurn()).toBe(true);
  });

  it('computes activeBuyOffer and routes it to centerStageDeedView without opening modal (selectedDeedView remains null)', () => {
    const snap: GameSnapshot = {
      ...LOBBY_STATE,
      players: [alice, bob],
      flow: {
        kind: 'buy-decision',
        player: 0,
        space: 8, // The Angel, Islington
      },
    };

    const store = setup(snap, 0);
    expect(store.activeBuyOffer()).toEqual({ player: 0, space: 8 });
    // TC-F13.12.3: landing buy-decision must NOT populate selectedDeedView (which triggers modal dialog)
    expect(store.selectedDeedView()).toBeNull();
    // Center stage receives the deed view directly
    expect(store.centerStageDeedView()?.spaceId).toBe(8);
    expect(store.centerStageDeedView()?.name).toBe('Anua');
  });

  it('computes netWorthByPlayer map', () => {
    const snap: GameSnapshot = {
      ...LOBBY_STATE,
      players: [alice, bob],
      ownership: { 1: 0 }, // Old Kent Road £60
    };

    const store = setup(snap, 0);
    const map = store.netWorthByPlayer();
    expect(map.get(0)).toBe(1560);
    expect(map.get(1)).toBe(1500);
  });

  it('exposes controlsLayout and updates when snapshots change', () => {
    let listener: ((s: GameSnapshot) => void) | null = null;
    const initial: GameSnapshot = {
      ...LOBBY_STATE,
      players: [alice, bob],
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesCount: 0,
        doublesRollAgain: false,
      },
    };
    const mockSource: GameStateSource = {
      snapshot: () => initial,
      subscribe: (cb: (s: GameSnapshot) => void) => {
        listener = cb;
        cb(initial);
        return () => {
          listener = null;
        };
      },
    };

    TestBed.configureTestingModule({
      providers: [
        GameScreenStore,
        { provide: GAME_STATE_SOURCE, useValue: mockSource },
        { provide: MY_PLAYER_ID, useValue: signal(0) },
      ],
    });

    const store = TestBed.inject(GameScreenStore);
    expect(store.controlsLayout().slot1).toMatchObject({
      kind: 'action',
      isPrimaryTurn: true,
      control: { id: 'roll' },
    });
    expect(store.controlsLayout().slot2).toEqual({ kind: 'empty' });
    expect(store.controlsLayout().management.map((c) => c.id)).toEqual([
      'build-sell',
      'trade',
      'mortgage-lift',
    ]);

    listener!({
      ...initial,
      flow: { kind: 'buy-decision', player: 0, space: 1 },
    });
    expect(store.controlsLayout().slot1).toMatchObject({
      kind: 'action',
      isPrimaryTurn: true,
      control: { id: 'buy' },
    });
    expect(store.controlsLayout().slot2).toMatchObject({
      kind: 'action',
      control: { id: 'decline-buy' },
    });

    listener!({
      ...initial,
      turn: { player: 1, phase: 'awaiting-roll', doublesCount: 0, doublesRollAgain: false },
    });
    expect(store.controlsLayout().slot1).toEqual({
      kind: 'waiting',
      label: { code: 'waiting-player', params: { name: 'Bob' } },
    });
    expect(store.controlsLayout().slot2).toEqual({ kind: 'empty' });
  });
});
