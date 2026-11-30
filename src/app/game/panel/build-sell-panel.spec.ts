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

  it('renders "Build Hotel" button and cost when site has 4 houses (US-F8.3)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 4, 3: 4 },
      buildingStock: { houses: 24, hotels: 12 },
    };
    harness.source.publish(customSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const buildBtn = el.querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(buildBtn.textContent).toContain('Build Hotel (+£50)');
    expect(buildBtn.disabled).toBe(false);

    buildBtn.click();
    expect(commandSink.submitted).toContain('build');
    expect(commandSink.payloads).toEqual(expect.arrayContaining([{ spaceId: 1 }]));
  });

  it('enables build button when Bank is out of hotels to trigger shortage auction (US-F8.5, D10)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 4, 3: 4 },
      buildingStock: { houses: 24, hotels: 0 },
    };
    harness.source.publish(customSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const buildBtn = el.querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(buildBtn.disabled).toBe(false);

    buildBtn.click();
    expect(commandSink.submitted).toContain('build');
    expect(commandSink.payloads).toEqual(expect.arrayContaining([{ spaceId: 1 }]));
  });

  it('renders "Place Won House (Free)" button with cost £0 when player holds unplaced won unit (US-F8.5 AC-3)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      players: current.players.map((p) => (p.id === 0 ? { ...p, unplacedHouses: 1 } : p)),
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 0, 3: 0 },
      buildingStock: { houses: 0, hotels: 12 },
    };
    harness.source.publish(customSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const buildBtn = el.querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(buildBtn.textContent).toContain('Place Won House (Free)');
    expect(buildBtn.disabled).toBe(false);

    buildBtn.click();
    expect(commandSink.submitted).toContain('build');
  });

  it('disables hotel build on uneven group (US-F8.3 AC-2)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: { 1: 4, 3: 3 },
      buildingStock: { houses: 24, hotels: 12 },
    };
    harness.source.publish(customSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const siteRows = el.querySelectorAll('.build-sell-site');
    const site1BuildBtn = siteRows[0].querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(site1BuildBtn.disabled).toBe(true);
    expect(siteRows[0].querySelector('.build-sell-site__reason')?.textContent).toContain(
      'Must build evenly across the group',
    );
  });

  it('disables build button and displays reason when a site in group is mortgaged (US-F10.4 AC-1)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      mortgaged: { 1: true },
      buildings: {},
      buildingStock: { houses: 32, hotels: 12 },
    };
    harness.source.publish(customSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const siteRows = el.querySelectorAll('.build-sell-site');
    const site1BuildBtn = siteRows[0].querySelector('.build-sell-btn--build') as HTMLButtonElement;
    const site3BuildBtn = siteRows[1].querySelector('.build-sell-btn--build') as HTMLButtonElement;

    expect(site1BuildBtn.disabled).toBe(true);
    expect(site3BuildBtn.disabled).toBe(true);
    expect(siteRows[0].querySelector('.build-sell-site__reason')?.textContent).toContain(
      'A site in this group is mortgaged',
    );
    expect(siteRows[1].querySelector('.build-sell-site__reason')?.textContent).toContain(
      'A site in this group is mortgaged',
    );
  });

  it('enables build button immediately when mortgage is lifted in snapshot (US-F10.4 AC-2)', () => {
    // 1. Initial state: site 1 is mortgaged
    const current = store.snapshot();
    const mortgagedSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      mortgaged: { 1: true },
      buildings: {},
      buildingStock: { houses: 32, hotels: 12 },
    };
    harness.source.publish(mortgagedSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const site1BuildBtnBefore = el.querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(site1BuildBtnBefore.disabled).toBe(true);

    // 2. Snapshot update: mortgage lifted
    const unmortgagedSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      mortgaged: {},
      buildings: {},
      buildingStock: { houses: 32, hotels: 12 },
    };
    harness.source.publish(unmortgagedSnapshot);
    fixture.detectChanges();

    const site1BuildBtnAfter = el.querySelector('.build-sell-btn--build') as HTMLButtonElement;
    expect(site1BuildBtnAfter.disabled).toBe(false);
    expect(site1BuildBtnAfter.textContent).toContain('Build House (+£50)');

    site1BuildBtnAfter.click();
    expect(commandSink.submitted).toContain('build');
    expect(commandSink.payloads).toEqual(expect.arrayContaining([{ spaceId: 1 }]));
  });

  it('caps mobile .build-sell-dialog width at min(26rem, calc(100vw - 2.5rem)) without width: auto override (US-F13.17 AC-1)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const mobileRule = css.match(/@media \(max-width:\s*959px\)\s*\{[\s\S]*?\.build-sell-dialog[^}]*\{[^}]*\}/)?.[0] ?? '';
    expect(mobileRule).toMatch(/min\(26rem,\s*(calc\(100vw - 2\.5rem\)|-2\.5rem \+ 100vw)\)/);
    expect(mobileRule).not.toContain('width: auto');
  });

  it('uses symmetric 2-column action grid and wraps site rows cleanly on mobile (US-F13.17 AC-2, AC-7)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const mobileBlock = css.match(/@media \(max-width:\s*959px\)\s*\{([\s\S]*?\})\s*\}/)?.[0] ?? '';
    expect(mobileBlock).toMatch(/\.build-sell-site(?:\[[^\]]*\])?\s*\{[^}]*flex-direction:\s*column/);
    expect(mobileBlock).toMatch(/\.build-sell-site__actions(?:\[[^\]]*\])?\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0(?:px)?,\s*1fr\)\)/);
    expect(mobileBlock).toMatch(/\.build-sell-btn(?:\[[^\]]*\])?\s*\{[^}]*width:\s*100%[^}]*min-block-size:\s*44px/);
    expect(mobileBlock).toMatch(/\.build-sell-site__reason(?:\[[^\]]*\])?\s*\{[^}]*max-width:\s*100%/);
    const btnRule = css.match(/\.build-sell-btn(?:\[[^\]]*\])?\s*\{[^}]*\}/)?.[0] ?? '';
    expect(btnRule).toContain('box-sizing: border-box');
  });

  it('renders both Build and Sell disabled reasons inside one .build-sell-site__actions container (US-F13.17 AC-7)', () => {
    const current = store.snapshot();
    harness.source.publish({
      ...current,
      players: current.players.map((p) => (p.id === 0 ? { ...p, cash: 0 } : p)),
      ownership: { 1: 0, 3: 0 },
      buildings: {},
      buildingStock: { houses: 32, hotels: 12 },
    });
    fixture.detectChanges();

    const firstSite = fixture.nativeElement.querySelector('.build-sell-site') as HTMLElement;
    const actions = firstSite.querySelector('.build-sell-site__actions') as HTMLElement;
    expect(actions).toBeTruthy();
    const buttons = actions.querySelectorAll<HTMLButtonElement>('.build-sell-btn');
    const reasons = actions.querySelectorAll<HTMLElement>('.build-sell-site__reason');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);
    expect(reasons).toHaveLength(2);
  });

  it('suppresses focus border on .build-sell-card__close (US-F13.17 AC-8)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const closeFocusRule = css.match(/\.build-sell-card__close(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(closeFocusRule).toMatch(/outline:\s*none/);
    expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
  });
});
