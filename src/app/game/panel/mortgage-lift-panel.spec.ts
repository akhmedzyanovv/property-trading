import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MortgageLiftPanel } from './mortgage-lift-panel';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { gameScreenProviders, SpyCommandSink } from '../testing/game-screen.providers';
import { describe, beforeEach, it, expect } from 'vitest';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';

describe('MortgageLiftPanel Component (US-F10.1, US-F10.2)', () => {
  let fixture: ComponentFixture<MortgageLiftPanel>;
  let store: GameScreenStore;
  let commandSink: SpyCommandSink;
  let harness: ReturnType<typeof gameScreenProviders>;

  beforeEach(async () => {
    harness = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [MortgageLiftPanel],
      providers: harness.providers,
    }).compileComponents();

    store = TestBed.inject(GameScreenStore);
    commandSink = harness.sink as SpyCommandSink;
    fixture = TestBed.createComponent(MortgageLiftPanel);
  });

  it('renders properties grouped by colour group and stations/utilities', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0, 15: 0 },
      buildings: {},
      mortgaged: {},
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Brown');
    expect(el.textContent).toContain('Stations & Utilities');
    expect(el.textContent).toContain('Mortgage (+£30)');
    expect(el.textContent).toContain('Mortgage (+£100)');
  });

  it('submits mortgage command when clicking Mortgage button on clean property (US-F10.1)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: {},
      mortgaged: {},
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const mortgageBtn = el.querySelector('.mortgage-lift-btn--mortgage') as HTMLButtonElement;
    expect(mortgageBtn.disabled).toBe(false);

    mortgageBtn.click();
    expect(commandSink.submitted).toContain('mortgage');
    expect(commandSink.payloads[0]).toEqual({ spaceId: 1 });
  });

  it('disables mortgage button with reason when colour group has buildings (US-F10.1)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0, 3: 0 },
      buildings: { 3: 1 },
      mortgaged: {},
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const mortgageBtn = el.querySelector('.mortgage-lift-btn--mortgage') as HTMLButtonElement;
    expect(mortgageBtn.disabled).toBe(true);
    expect(el.textContent).toContain('Must sell all buildings in group first');
  });

  it('renders Lift button and submits lift-mortgage command when clicking Lift (US-F10.2)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0 },
      buildings: {},
      mortgaged: { 1: true },
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const liftBtn = el.querySelector('.mortgage-lift-btn--lift') as HTMLButtonElement;
    expect(liftBtn.disabled).toBe(false);
    expect(liftBtn.textContent).toContain('Lift (-£33)');

    liftBtn.click();
    expect(commandSink.submitted).toContain('lift-mortgage');
    expect(commandSink.payloads[0]).toEqual({ spaceId: 1 });
  });

  it('renders a double-interest badge and the round(m×1.2) lift charge on a marked deed (US-F10.3/D37)', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: { 1: 0 },
      buildings: {},
      mortgaged: { 1: true },
      doubleInterestPending: { 1: true },
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const badge = el.querySelector('.mortgage-lift-property__badge--double-interest');
    expect(badge).toBeTruthy();
    expect(badge?.textContent).toContain('Double interest pending');

    const liftBtn = el.querySelector('.mortgage-lift-btn--lift') as HTMLButtonElement;
    expect(liftBtn.textContent).toContain('Lift (-£36)');
    expect(liftBtn.textContent).not.toContain('£33');
  });

  it('disables Lift button when player has insufficient cash (US-F10.2)', () => {
    const current = store.snapshot();
    const poorPlayers = current.players.map((p) => (p.id === 0 ? { ...p, cash: 10 } : p));
    const customSnapshot: GameSnapshot = {
      ...current,
      players: poorPlayers,
      ownership: { 1: 0 },
      buildings: {},
      mortgaged: { 1: true },
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const liftBtn = el.querySelector('.mortgage-lift-btn--lift') as HTMLButtonElement;
    expect(liftBtn.disabled).toBe(true);
    expect(el.textContent).toContain('Not enough cash to lift mortgage');
  });

  it('displays empty state when viewer owns no properties', () => {
    const current = store.snapshot();
    const customSnapshot: GameSnapshot = {
      ...current,
      ownership: {},
      buildings: {},
      mortgaged: {},
    };
    harness.source.publish(customSnapshot);
    store.openMortgageLift();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('You do not own any properties yet.');
  });

  it('constrains mobile action wrappers and suppresses focus border on .mortgage-lift-card__close (US-F13.17 AC-2, AC-8)', () => {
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
    expect(mobileBlock).toContain('.mortgage-lift-property__actions');
    expect(mobileBlock).toContain('.mortgage-lift-property__btn-wrap');
    expect(mobileBlock).toContain('.mortgage-lift-property__reason');
    expect(mobileBlock).toMatch(/min-width:\s*0/);
    expect(mobileBlock).toMatch(/max-width:\s*100%/);

    const closeFocusRule = css.match(/\.mortgage-lift-card__close(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(closeFocusRule).toMatch(/outline:\s*none/);
    expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
  });
});
