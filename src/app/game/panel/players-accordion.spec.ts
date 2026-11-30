import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { PlayersAccordion } from './players-accordion';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { TranslateService } from '../../i18n/translate.service';
import { COMMAND_SINK, GAME_STATE_SOURCE, MY_PLAYER_ID } from '../../core/game/game-state.token';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';
import { LOBBY_STATE } from '../../../domain/game/start/initial-state';
import type { PlayerState } from '../../../domain/game/player';
import { StubGameStateSource, SpyCommandSink } from '../testing/game-screen.providers';

describe('PlayersAccordion (US-F13.13)', () => {
  let fixture: ComponentFixture<PlayersAccordion>;
  let component: PlayersAccordion;
  let store: GameScreenStore;
  let source: StubGameStateSource;
  let sink: SpyCommandSink;

  const alice: PlayerState = {
    id: 0,
    name: 'Alice',
    mark: { colour: '#3b82f6', glyph: '🎩' },
    cash: 1500,
    inJail: false,
    jailTurns: 0,
    goojfCards: 1,
    goojfHeld: ['chest'],
    bankrupt: false,
  };

  const bob: PlayerState = {
    id: 1,
    name: 'Bob',
    mark: { colour: '#ef4444', glyph: '🚗' },
    cash: 1400,
    inJail: true,
    jailTurns: 1,
    goojfCards: 0,
    goojfHeld: [],
    bankrupt: false,
  };

  const initialSnapshot: GameSnapshot = {
    ...LOBBY_STATE,
    players: [alice, bob],
    ownership: { 1: 0, 5: 0, 12: 1 }, // 1: Old Kent Rd (group brown), 5: Reading Stn (station), 12: Electric Co (utility)
    mortgaged: { 5: true },
    turn: {
      player: 0,
      phase: 'awaiting-roll',
      doublesCount: 0,
      doublesRollAgain: false,
    },
  };

  beforeEach(async () => {
    source = new StubGameStateSource();
    sink = new SpyCommandSink();
    source.publish(initialSnapshot);

    await TestBed.configureTestingModule({
      imports: [PlayersAccordion],
      providers: [
        GameScreenStore,
        TranslateService,
        { provide: GAME_STATE_SOURCE, useValue: source },
        { provide: MY_PLAYER_ID, useValue: signal(0) },
        { provide: COMMAND_SINK, useValue: sink },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PlayersAccordion);
    component = fixture.componentInstance;
    store = TestBed.inject(GameScreenStore);
    fixture.detectChanges();
  });

  it('renders summary bar with active turn indicator dot and player cash (TC-F13.13.1 step 1)', () => {
    const summary = fixture.nativeElement.querySelector('[data-test="players-summary"]');
    expect(summary).toBeTruthy();

    const turnDot = fixture.nativeElement.querySelector('[data-test="active-turn-dot"]');
    expect(turnDot).toBeTruthy();

    const keyIcon = fixture.nativeElement.querySelector('[data-test="goojf-key"]');
    expect(keyIcon).toBeTruthy();
    expect(keyIcon.textContent).toBe('🔑');
  });

  it('toggles drawer expansion when clicking summary bar (TC-F13.13.1 step 2)', () => {
    const summary = fixture.nativeElement.querySelector('[data-test="players-summary"]');
    expect(component.expanded()).toBe(false);
    expect(fixture.nativeElement.querySelector('[data-test="players-drawer"]')).toBeNull();

    summary.click();
    fixture.detectChanges();

    expect(component.expanded()).toBe(true);
    const drawer = fixture.nativeElement.querySelector('[data-test="players-drawer"]');
    expect(drawer).toBeTruthy();
  });

  it('renders mini color pips for owned properties and mortgaged hatched styling (TC-F13.13.3)', () => {
    component.toggle();
    fixture.detectChanges();

    const pipsContainer = fixture.nativeElement.querySelectorAll('[data-test="player-pips"]');
    expect(pipsContainer.length).toBe(2);

    const alicePips = pipsContainer[0].querySelectorAll('.pip');
    expect(alicePips.length).toBe(2); // space 1 (Old Kent Rd) and space 5 (Reading Stn)

    // Space 5 is mortgaged -> has pip--mortgaged
    const stnPip = Array.from(alicePips).find(
      (p) => (p as HTMLElement).getAttribute('data-space-id') === '5',
    ) as HTMLElement;
    expect(stnPip.classList.contains('pip--mortgaged')).toBe(true);
  });

  it('clicking a pip calls store.openDeed to inspect in center stage (TC-F13.13.3 step 2)', () => {
    component.toggle();
    fixture.detectChanges();

    const pip = fixture.nativeElement.querySelector('.pip[data-space-id="1"]') as HTMLElement;
    expect(pip).toBeTruthy();

    pip.click();
    fixture.detectChanges();

    expect(store.selectedDeedSpaceId()).toBe(1);
  });

  it('dispatches use-goojf when jailed player clicks Use Card button (TC-F13.13.4)', () => {
    source.publish({
      ...initialSnapshot,
      players: [
        { ...alice, inJail: true, goojfCards: 1 },
        bob,
      ],
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesCount: 0,
        doublesRollAgain: false,
      },
    });
    component.toggle();
    fixture.detectChanges();

    const useCardBtn = fixture.nativeElement.querySelector('[data-test="btn-use-goojf"]') as HTMLButtonElement;
    expect(useCardBtn).toBeTruthy();
    useCardBtn.click();
    expect(sink.submitted).toEqual(['use-goojf']);
  });
});
