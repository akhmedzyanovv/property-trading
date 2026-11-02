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

type L4Choice = 'lift-now' | 'keep-mortgaged';

function comp_selectL4(fixture: ComponentFixture<TradeOfferComposerComponent>, option: L4Choice): void {
  (fixture.componentInstance as unknown as { selectL4Choice: (o: L4Choice) => void }).selectL4Choice(option);
}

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
    expect(sink.submit).toHaveBeenCalledWith('accept-trade', undefined);

    const rejectBtn = el.querySelector('.trade-composer__btn--danger') as HTMLButtonElement;
    expect(rejectBtn.textContent).toContain('Reject');
    rejectBtn.click();
    expect(sink.submit).toHaveBeenCalledWith('reject-trade');
  });

  it('renders labeled GOOJF cards from the catalog, not raw deck ids (US-F9.2)', () => {
    const el = fixture.nativeElement as HTMLElement;
    const offeringPanel = el.querySelectorAll('.trade-composer__panel')[0]!;
    const gooItem = offeringPanel.querySelector('.trade-composer__goojf-item')!;
    // Catalog label, not a raw `{{ card }}` interpolation leak.
    expect(gooItem.textContent).toContain('Chance deck');
    expect(gooItem.textContent).not.toContain('(chance)');
  });

  it('review mode: FR-L4 radio pair for the mortgaged deeds the recipient receives; accept disabled until chosen (US-F10.3/D39/D40)', () => {
    // Bob (from 1) offers Alice his mortgaged station 5 (m=100) + £50.
    const reviewSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      ownership: { 1: 1, 5: 0 },
      mortgaged: { 5: true },
      flow: {
        kind: 'trade-offer',
        from: 1,
        to: 0,
        offered: { cash: 50, properties: [5], goojf: [] },
        requested: { cash: 0, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    push(reviewSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const radios = el.querySelectorAll<HTMLInputElement>('.trade-composer__l4-option input[type="radio"]');
    expect(radios.length).toBe(2);

    const optionText = el.querySelector('.trade-composer__l4-question')!.textContent!;
    expect(optionText).toContain('FR-L4');
    // Σ per-deed batch amounts on the labels: lift £110, instalment £10, later lift £120.
    const optionLabels = [...el.querySelectorAll('.trade-composer__l4-option')].map((n) => n.textContent!);
    expect(optionLabels.some((x) => x.includes('£110'))).toBe(true);
    expect(optionLabels.some((x) => x.includes('£10'))).toBe(true);
    expect(optionLabels.some((x) => x.includes('£120'))).toBe(true);

    // Accept is disabled with the cataloged hint until the batch choice is made.
    const acceptBtn = el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement;
    expect(acceptBtn.disabled).toBe(true);
    expect(el.querySelector('.trade-composer__l4-required')?.textContent).toContain('Choose an FR-L4 option');

    (comp_selectL4(fixture, 'lift-now'));
    fixture.detectChanges();
    expect((el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement).disabled).toBe(false);
    (el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement).click();
    expect(sink.submit).toHaveBeenCalledWith('accept-trade', { mortgageOption: 'lift-now' });
  });

  it('review mode: ONE radio pair for a multi-deed batch, Σ per-deed amounts (D40)', () => {
    const reviewSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      ownership: { 5: 1, 15: 1 },
      mortgaged: { 5: true, 15: true },
      flow: {
        kind: 'trade-offer',
        from: 1,
        to: 0,
        offered: { cash: 0, properties: [5, 15], goojf: [] },
        requested: { cash: 0, properties: [], goojf: [] },
        stage: 'proposed',
      },
    };
    push(reviewSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll<HTMLInputElement>('.trade-composer__l4-option input[type="radio"]').length).toBe(2);
    const optionLabels = [...el.querySelectorAll('.trade-composer__l4-option')].map((n) => n.textContent!);
    expect(optionLabels.some((x) => x.includes('£220'))).toBe(true); // Σ round(m×1.1) per deed
    expect(optionLabels.some((x) => x.includes('£20'))).toBe(true); // Σ round(m×0.1) per deed
  });

  it('confirm mode: radios for the deeds the initiator receives + read-only echo of the recorded recipient choice (D39)', () => {
    const confirmSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      ownership: { 1: 0, 5: 1 },
      mortgaged: { 5: true },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 100, properties: [1], goojf: [] },
        requested: { cash: 0, properties: [5], goojf: [] },
        stage: 'awaiting-confirmation',
        offeredMortgageOption: 'keep-mortgaged',
        mortgagedAtAccept: [1, 5],
      },
    };
    push(confirmSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    // Recorded recipient (Bob) choice is echoed read-only — no prompt for it.
    const echo = el.querySelector('.trade-composer__l4-echo')?.textContent ?? '';
    expect(echo).toContain('Bob chose to keep the mortgage with double interest pending');
    expect(el.querySelector('.trade-composer__title')?.textContent).toContain('Offer accepted by Bob — confirm execution');
    // Radios are for Alice's own incoming mortgaged deed (space 5, station).
    expect(el.querySelectorAll<HTMLInputElement>('.trade-composer__l4-option input[type="radio"]').length).toBe(2);

    const confirmBtn = el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement;
    expect(confirmBtn.textContent).toContain('Confirm Trade');
    expect(confirmBtn.disabled).toBe(true);
    (comp_selectL4(fixture, 'lift-now'));
    fixture.detectChanges();
    expect((el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement).disabled).toBe(false);
    (el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement).click();
    expect(sink.submit).toHaveBeenCalledWith('accept-trade', { mortgageOption: 'lift-now' });
  });

  it('confirm mode with mortgage-free requested side: no radios, payload omits mortgageOption (byte-stable plain trade)', () => {
    const confirmSnapshot: GameSnapshot = {
      ...sourceSnapshot,
      ownership: { 1: 0, 5: 1 },
      flow: {
        kind: 'trade-offer',
        from: 0,
        to: 1,
        offered: { cash: 200, properties: [1], goojf: [] },
        requested: { cash: 50, properties: [5], goojf: [] },
        stage: 'awaiting-confirmation',
        mortgagedAtAccept: [],
      },
    };
    push(confirmSnapshot);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.trade-composer__l4-option').length).toBe(0);
    (el.querySelector('.trade-composer__btn--primary') as HTMLButtonElement).click();
    expect(sink.submit).toHaveBeenCalledWith('accept-trade', undefined);
  });
});
