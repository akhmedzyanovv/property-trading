import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi, describe, beforeEach, it, expect } from 'vitest';
import { TradeOfferComposerComponent } from './trade-offer-composer.component';
import { gameScreenProviders } from '../../testing/game-screen.providers';
import { COMMAND_SINK, MY_PLAYER_ID } from '../../../core/game/game-state.token';
import type { GameSnapshot } from '../../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../../domain/game/player';

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 1,
  goojfHeld: ['chance'],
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

const CHARLIE: PlayerState = {
  id: 2,
  name: 'Charlie',
  mark: { colour: 'green', glyph: 'C' },
  cash: 1000,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

describe('TradeOfferComposerComponent (US-F9.1)', () => {
  let fixture: ComponentFixture<TradeOfferComposerComponent>;
  let sink: { submit: ReturnType<typeof vi.fn> };
  let push: (snapshot: GameSnapshot) => void;
  let sourceSnapshot: GameSnapshot;

  beforeEach(async () => {
    const { providers, source } = gameScreenProviders();
    sink = { submit: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [TradeOfferComposerComponent],
      providers: [
        ...providers,
        { provide: COMMAND_SINK, useValue: sink },
        { provide: MY_PLAYER_ID, useValue: () => 0 }, // Alice is viewer
      ],
    }).compileComponents();

    sourceSnapshot = {
      ...source.snapshot(),
      players: [ALICE, BOB, CHARLIE],
      ownership: { 1: 0, 3: 0, 5: 1 },
      positions: { 0: 0, 1: 0, 2: 0 },
      buildings: {},
      mortgaged: {},
      flow: null,
    };
    push = (s: GameSnapshot) => source.publish(s);
    source.publish(sourceSnapshot);

    fixture = TestBed.createComponent(TradeOfferComposerComponent);
    fixture.detectChanges();
  });

  it('renders composer mode with partners and owned properties (AC-1)', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.trade-composer__header')?.textContent).toContain('Trade Offer');
    const partnerBtns = el.querySelectorAll('.trade-composer__partner-btn');
    expect(partnerBtns.length).toBe(2); // Bob and Charlie

    const propItems = el.querySelectorAll('.trade-composer__panel:first-child .trade-composer__prop-item');
    expect(propItems.length).toBe(2); // Alice owns 1 and 3
  });

  it('disables property transfer with reason when buildings stand in colour group (AC-2, FR-K3)', () => {
    // 1 and 3 are Brown group; put 1 house on 3
    const builtSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      buildings: { 3: 1 },
    };
    push(builtSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const items = el.querySelectorAll('.trade-composer__panel:first-child .trade-composer__prop-item');
    expect(items[0].classList.contains('trade-composer__prop-item--disabled')).toBe(true);
    expect(items[0].querySelector('input')?.disabled).toBe(true);
    expect(items[0].querySelector('.trade-composer__reason')?.textContent).toContain(
      'Buildings stand on this colour group',
    );
  });

  it('displays mortgaged badge and note for mortgaged property (AC-3)', () => {
    const mortgagedSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      mortgaged: { 5: true },
    };
    push(mortgagedSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const targetPropItems = el.querySelectorAll('.trade-composer__panel:nth-child(2) .trade-composer__prop-item');
    expect(targetPropItems.length).toBe(1); // Bob owns 5
    expect(targetPropItems[0].querySelector('.trade-composer__badge--mortgaged')?.textContent).toContain('Mortgaged');
    expect(targetPropItems[0].querySelector('.trade-composer__l4-note')?.textContent).toContain('FR-L4');
  });

  it('submits propose-trade command when Send Offer is clicked (AC-1, AC-4)', () => {
    const comp = fixture.componentInstance;
    // Offer £100 + Space 1
    (comp as unknown as { offeredCash: { set: (n: number) => void } }).offeredCash.set(100);
    (comp as unknown as { toggleOfferedProperty: (id: number) => void }).toggleOfferedProperty(1);
    // Request £50
    (comp as unknown as { requestedCash: { set: (n: number) => void } }).requestedCash.set(50);
    fixture.detectChanges();

    const sendBtn = fixture.nativeElement.querySelector('.trade-composer__btn--primary') as HTMLButtonElement;
    expect(sendBtn.disabled).toBe(false);
    sendBtn.click();

    expect(sink.submit).toHaveBeenCalledWith('trade', {
      to: 1,
      offer: { cash: 100, properties: [1], goojf: [] },
      request: { cash: 50, properties: [], goojf: [] },
    });
  });

  it('treats empty or cleared cash input as 0', () => {
    const comp = fixture.componentInstance;
    (comp as unknown as { toggleOfferedProperty: (id: number) => void }).toggleOfferedProperty(1);
    // Simulate user clearing the cash input (passing null/NaN)
    (comp as unknown as { onOfferedCashChange: (val: unknown) => void }).onOfferedCashChange(null);
    (comp as unknown as { onRequestedCashChange: (val: unknown) => void }).onRequestedCashChange('');
    fixture.detectChanges();

    const sendBtn = fixture.nativeElement.querySelector('.trade-composer__btn--primary') as HTMLButtonElement;
    expect(sendBtn.disabled).toBe(false);
    sendBtn.click();

    expect(sink.submit).toHaveBeenCalledWith('trade', {
      to: 1,
      offer: { cash: 0, properties: [1], goojf: [] },
      request: { cash: 0, properties: [], goojf: [] },
    });
  });

  it('renders review mode when incoming offer received and submits accept-trade / reject-trade (AC-4, AC-5)', () => {
    // Bob sends offer to Alice
    const reviewSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      flow: {
        kind: 'trade-offer',
        from: 1,
        to: 0,
        offered: { cash: 50, properties: [5], goojf: [] },
        requested: { cash: 200, properties: [1], goojf: [] },
        stage: 'proposed',
      },
    };
    push(reviewSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.trade-composer__title')?.textContent).toContain('Reviewing offer from Bob');

    const acceptBtn = el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement;
    expect(acceptBtn.textContent).toContain('Accept');
    acceptBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('accept-trade');

    const rejectBtn = el.querySelector('.trade-composer__btn--danger') as HTMLButtonElement;
    expect(rejectBtn.textContent).toContain('Reject');
    rejectBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('reject-trade');
  });

  it('renders confirm mode when recipient accepted and initiator must confirm (AC-4)', () => {
    // Alice's offer to Bob was accepted by Bob; now Alice confirms
    const confirmSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 200, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [5], goojf: [] },
        stage: 'awaiting-confirmation',
      },
    };
    push(confirmSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.trade-composer__title')?.textContent).toContain('Offer accepted by Bob — confirm execution');

    const confirmBtn = el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement;
    expect(confirmBtn.textContent).toContain('Confirm Trade');
    confirmBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('accept-trade');
  });
});
