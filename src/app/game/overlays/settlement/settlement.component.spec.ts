import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi, describe, beforeEach, it, expect } from 'vitest';
import { SettlementComponent } from './settlement.component';
import { gameScreenProviders } from '../../testing/game-screen.providers';
import { COMMAND_SINK, MY_PLAYER_ID } from '../../../core/game/game-state.token';
import type { GameSnapshot } from '../../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../../domain/game/player';

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 50,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

const BOB: PlayerState = {
  id: 1,
  name: 'Bob',
  mark: { colour: 'blue', glyph: 'B' },
  cash: 500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

describe('SettlementComponent (US-F11.1)', () => {
  let fixture: ComponentFixture<SettlementComponent>;
  let sink: { submit: ReturnType<typeof vi.fn> };
  let push: (snapshot: GameSnapshot) => void;
  let sourceSnapshot: GameSnapshot;
  let mySeat = signal<number>(0);

  beforeEach(async () => {
    const { providers, source } = gameScreenProviders();
    sink = { submit: vi.fn() };
    mySeat = signal<number>(0); // Default Alice (debtor)

    await TestBed.configureTestingModule({
      imports: [SettlementComponent],
      providers: [
        ...providers,
        { provide: COMMAND_SINK, useValue: sink },
        { provide: MY_PLAYER_ID, useValue: mySeat },
      ],
    }).compileComponents();

    sourceSnapshot = {
      ...source.snapshot(),
      players: [ALICE, BOB],
      ownership: { 1: 0, 3: 0, 5: 1 }, // Alice owns spaces 1 and 3 (Brown group)
      positions: { 0: 0, 1: 0 },
      buildings: {},
      mortgaged: {},
      flow: {
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 1,
        amount: 100,
        rolledDoubles: false,
      },
    };
    push = (s: GameSnapshot) => source.publish(s);
    source.publish(sourceSnapshot);

    fixture = TestBed.createComponent(SettlementComponent);
    fixture.detectChanges();
  });

  it('renders debtor view with debt amount and owned properties (AC-1, AC-2)', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.debt-amount')?.textContent).toContain('£100');
    expect(el.querySelector('.debtor-name')?.textContent).toContain('Alice');
    expect(el.querySelector('.creditor-name')?.textContent).toContain('Bob');

    // Properties owned by Alice
    const propRows = el.querySelectorAll('.property-row');
    expect(propRows.length).toBe(2);
  });

  it('disables property transfer with reason when buildings stand in colour group (AC-6, FR-N1)', () => {
    const builtSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      buildings: { 3: 1 }, // House on space 3
    };
    push(builtSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const propRows = el.querySelectorAll('.property-row');
    expect(propRows[0].classList.contains('disabled')).toBe(true);
    expect(propRows[0].querySelector('input')?.disabled).toBe(true);
    expect(propRows[0].querySelector('.refusal-reason')?.textContent).toContain('Buildings stand on this colour group');
  });

  it('allows debtor to submit settlement proposal (AC-2, AC-3)', () => {
    const comp = fixture.componentInstance;
    comp.cashInput.set(20);
    // Select property 1 with valuation 80
    const props = comp.debtorProperties();
    comp.toggleProperty(props[0]);
    comp.updateValuation(props[0].spaceId, 80);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const submitBtn = el.querySelector('.btn-submit') as HTMLButtonElement;
    expect(submitBtn).toBeTruthy();
    submitBtn.click();

    expect(sink.submit).toHaveBeenCalledWith('settlement', {
      cash: 20,
      properties: [{ spaceId: 1, valuation: 80 }],
    });
  });

  it('creditor review view shows proposal terms and action buttons (AC-5)', () => {
    mySeat.set(1); // Bob (creditor)
    const proposedSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      flow: {
        kind: 'debt-resolution',
        debtor: 0,
        creditor: 1,
        amount: 100,
        rolledDoubles: false,
        proposal: {
          cash: 25,
          properties: [{ spaceId: 1, valuation: 75 }],
          proposedBy: 0,
        },
      },
    };
    push(proposedSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.cash-row')?.textContent).toContain('£25');
    expect(el.querySelector('.total-banner')?.textContent).toContain('£100');

    const acceptBtn = el.querySelector('.btn-accept') as HTMLButtonElement;
    const rejectBtn = el.querySelector('.btn-reject') as HTMLButtonElement;
    const counterBtn = el.querySelector('.btn-counter') as HTMLButtonElement;

    expect(acceptBtn).toBeTruthy();
    expect(rejectBtn).toBeTruthy();
    expect(counterBtn).toBeTruthy();

    acceptBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('accept-settlement');

    rejectBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('reject-settlement');
  });

  it('renders direct pay-debt button when debtor has sufficient cash (AC-4, TC-F11.1.2 step 4)', () => {
    const richSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      players: [
        { ...ALICE, cash: 150 }, // Alice now has £150 >= £100
        BOB,
      ],
    };
    push(richSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const payFullBtn = el.querySelector('.btn-pay-full') as HTMLButtonElement;
    expect(payFullBtn).toBeTruthy();
    expect(payFullBtn.textContent).toContain('Pay in Full (£100)');

    payFullBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('pay-debt');
  });

  it('wraps .settlement-header and .header-actions cleanly on narrow mobile viewports (US-F13.17 AC-2)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const headerRule = css.match(/\.settlement-header[^{]*\{[^}]*\}/)?.[0] ?? '';
    const actionsRule = css.match(/\.header-actions[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(headerRule).toContain('flex-wrap: wrap');
    expect(actionsRule).toContain('flex-wrap: wrap');
  });

  it('suppresses focus border on .close-button (US-F13.17 AC-8)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const closeFocusRule = css.match(/\.close-button(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(closeFocusRule).toMatch(/outline:\s*none/);
    expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
  });
});
