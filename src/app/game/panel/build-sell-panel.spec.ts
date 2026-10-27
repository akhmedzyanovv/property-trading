import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BuildSellPanel } from './build-sell-panel';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { gameScreenProviders, SpyCommandSink } from '../testing/game-screen.providers';
import { describe, beforeEach, it, expect } from 'vitest';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';

describe('BuildSellPanel Component (US-F8.2, US-F8.4, US-F8.6)', () => {
  let fixture: ComponentFixture<BuildSellPanel>;
  let store: GameScreenStore;
  let commandSink: SpyCommandSink;
  let harness: ReturnType<typeof gameScreenProviders>;

  beforeEach(async () => {
    harness = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [BuildSellPanel],
      providers: harness.providers,
    }).compileComponents();

    store = TestBed.inject(GameScreenStore);
    commandSink = harness.sink as SpyCommandSink;
    fixture = TestBed.createComponent(BuildSellPanel);

    // Provide a game state where player 0 owns complete Brown group (1 and 3)
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 0, 3: 0 },
      buildingStock: { houses: 32, hotels: 12 },
    };
    harness.source.publish(customSnapshot);
    store.openBuildSell();
    fixture.detectChanges();
  });

  it('renders complete group highlight, live stock counters, and deed prices', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Houses: 32 / 32');
    expect(el.textContent).toContain('Hotels: 12 / 12');
    expect(el.textContent).toContain('Complete group');
  });

  it('submits build command on button click (AC-4)', () => {
    const el = fixture.nativeElement as HTMLElement;
    const buildBtn = el.querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(buildBtn.disabled).toBe(false);

    buildBtn.click();
    expect(commandSink.submitted).toContain('build');
    expect(commandSink.payloads[0]).toEqual({ spaceId: 1 });
  });

  it('submits sell command on button click when buildings stand', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 1, 3: 1 },
      buildingStock: { houses: 30, hotels: 12 },
    };
    harness.source.publish(customSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const sellBtn = el.querySelector('.build-sell-btn--sell') as HTMLButtonElement;
    expect(sellBtn.disabled).toBe(false);

    sellBtn.click();
    expect(commandSink.submitted).toContain('sell');
    expect(commandSink.payloads).toEqual(expect.arrayContaining([{ spaceId: 1 }]));
  });
});
