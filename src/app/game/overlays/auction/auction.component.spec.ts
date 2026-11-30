import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuctionComponent } from './auction.component';
import { gameScreenProviders } from '../../testing/game-screen.providers';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import type { SpaceId } from '../../../../domain/board/space';
import type { GameSnapshot } from '../../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../../domain/game/player';

describe('AuctionComponent (US-F4.2)', () => {
  let fixture: ComponentFixture<AuctionComponent>;
  let sink: { submit: (id: string, payload?: { amount?: number }) => void };
  let push: (snapshot: GameSnapshot) => void;
  let sourceSnapshot: GameSnapshot;

  beforeEach(async () => {
    const { providers, source } = gameScreenProviders();
    sink = { submit: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [AuctionComponent],
      providers: [
        ...providers,
        { provide: COMMAND_SINK, useValue: sink },
      ],
    }).compileComponents();

    sourceSnapshot = source.snapshot();
    push = (s: GameSnapshot) => source.publish(s);

    fixture = TestBed.createComponent(AuctionComponent);
  });

  function setupAuction(options: {
    space?: SpaceId;
    slot?: number;
    currentBid?: number;
    highBidder?: number | null;
    passed?: readonly number[];
    cash0?: number;
    cash1?: number;
  } = {}) {
    const space = options.space ?? (3 as SpaceId);
    const slot = options.slot ?? 0;
    const currentBid = options.currentBid ?? 0;
    const highBidder = options.highBidder ?? null;
    const passed = options.passed ?? [];
    const cash0 = options.cash0 ?? 1500;
    const cash1 = options.cash1 ?? 1500;

    const state: GameSnapshot = {
      ...sourceSnapshot,
      flow: {
        kind: 'auction',
        space,
        slot,
        currentBid,
        highBidder,
        passed,
        cause: 'decline',
      },
      players: sourceSnapshot.players.map((p: PlayerState) => {
        if (p.id === 0) return { ...p, cash: cash0 };
        if (p.id === 1) return { ...p, cash: cash1 };
        return p;
      }),
    };
    push(state);
    fixture.detectChanges();
  }

  it('renders property name, printed price, and no bids initially (AC-1)', () => {
    setupAuction({ space: 3 as SpaceId, currentBid: 0, highBidder: null });

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Pivo Microbrewery');
    expect(el.textContent).toContain('Printed price: £60');
    expect(el.textContent).toContain('No bids placed yet (£0)');
    expect(el.textContent).toContain('It is your turn to bid or pass.');
  });

  it('renders highest bid and bidder when bid exists (AC-1)', () => {
    setupAuction({ space: 3 as SpaceId, currentBid: 25, highBidder: 1 });

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Current highest bid: £25');
    expect(el.textContent).toContain('Highest bidder: Ben');
  });

  it('submits bid with amount on clicking Place Bid (AC-2, AC-3)', () => {
    setupAuction({ currentBid: 0, slot: 0 }); // viewer is seat 0

    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('.auction__input');
    expect(input?.value).toBe('10'); // fast-play default

    const bidBtn = el.querySelector<HTMLButtonElement>('.auction__btn--bid');
    expect(bidBtn?.disabled).toBe(false);
    bidBtn?.click();

    expect(sink.submit).toHaveBeenCalledWith('bid', { amount: 10 });
  });

  it('allows manual edit down to minimum £1 opening bid (AC-2, AC-3)', () => {
    setupAuction({ currentBid: 0, slot: 0 });

    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('.auction__input');
    if (input) {
      input.value = '1';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    const bidBtn = el.querySelector<HTMLButtonElement>('.auction__btn--bid');
    expect(bidBtn?.disabled).toBe(false);
    bidBtn?.click();

    expect(sink.submit).toHaveBeenCalledWith('bid', { amount: 1 });
  });

  it('quick increment buttons increase the bid amount (AC-3)', () => {
    setupAuction({ currentBid: 10, slot: 0 });

    const el = fixture.nativeElement as HTMLElement;
    const quick10 = el.querySelectorAll<HTMLButtonElement>('.auction__btn-quick')[0];
    const quick50 = el.querySelectorAll<HTMLButtonElement>('.auction__btn-quick')[1];

    quick10.click();
    fixture.detectChanges();

    const input = el.querySelector<HTMLInputElement>('.auction__input');
    expect(input?.value).toBe('30'); // (10+10 default) + 10 = 30

    quick50.click();
    fixture.detectChanges();
    expect(input?.value).toBe('80'); // 30 + 50 = 80

    const bidBtn = el.querySelector<HTMLButtonElement>('.auction__btn--bid');
    bidBtn?.click();
    expect(sink.submit).toHaveBeenCalledWith('bid', { amount: 80 });
  });

  it('submits pass on clicking Pass (AC-2)', () => {
    setupAuction({ slot: 0 });

    const el = fixture.nativeElement as HTMLElement;
    const passBtn = el.querySelector<HTMLButtonElement>('.auction__btn--pass');
    passBtn?.click();

    expect(sink.submit).toHaveBeenCalledWith('pass');
  });

  it('shows waiting indicator and hides controls when not viewer turn', () => {
    setupAuction({ slot: 1 }); // viewer is seat 0, slot is seat 1

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Waiting for Ben to bid…');
    expect(el.querySelector('.auction__controls')).toBeNull();
  });

  it('shows passed status when viewer has already passed', () => {
    setupAuction({ slot: 1, passed: [0] });

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('You have passed this auction.');
    expect(el.querySelector('.auction__controls')).toBeNull();
  });

  it('disables Place Bid when amount is <= currentBid or > cash', () => {
    setupAuction({ currentBid: 50, slot: 0, cash0: 100 });

    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('.auction__input');

    // Amount <= currentBid
    if (input) {
      input.value = '50';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    const bidBtn = el.querySelector<HTMLButtonElement>('.auction__btn--bid');
    expect(bidBtn?.disabled).toBe(true);

    // Amount > cash
    if (input) {
      input.value = '150';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    expect(bidBtn?.disabled).toBe(true);

    // Fractional amount
    if (input) {
      input.value = '75.5';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    expect(bidBtn?.disabled).toBe(true);
  });

  it('renders building shortage title, item name, and clamps opening bid to floor (US-F8.5 AC-1)', () => {
    const state: GameSnapshot = {
      ...sourceSnapshot,
      flow: {
        kind: 'auction',
        cause: 'stock-shortage',
        buildingType: 'house',
        floor: 50,
        currentBid: 0,
        highBidder: null,
        slot: 0,
        passed: [],
      },
    };
    push(state);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Building Shortage Auction');
    expect(el.textContent).toContain('House');
    expect(el.textContent).toContain('Bid floor: £50');

    const input = el.querySelector<HTMLInputElement>('.auction__input');
    expect(input?.value).toBe('50'); // default clamped to floor
    expect(input?.min).toBe('50');
  });

  it('constrains .auction__input with min-width: 0 and box-sizing: border-box (US-F13.17 AC-2)', () => {
    setupAuction();
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const rule = css.match(/\.auction__input(\[[^\]]*\])?\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('min-width: 0');
    expect(rule).toContain('box-sizing: border-box');
  });
});
