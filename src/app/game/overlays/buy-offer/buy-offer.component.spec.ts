import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BuyOfferComponent } from './buy-offer.component';
import { gameScreenProviders } from '../../testing/game-screen.providers';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import type { SpaceId } from '../../../../domain/board/space';
import type { GameSnapshot } from '../../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../../domain/game/player';

describe('BuyOfferComponent (US-F4.1)', () => {
  let fixture: ComponentFixture<BuyOfferComponent>;
  let overlay: SituationOverlayService;
  let sink: { submit: (id: string) => void };
  let push: (snapshot: GameSnapshot) => void;
  let sourceSnapshot: GameSnapshot;

  beforeEach(async () => {
    const { providers, source } = gameScreenProviders();
    sink = { submit: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [BuyOfferComponent],
      providers: [
        ...providers,
        { provide: COMMAND_SINK, useValue: sink },
      ],
    }).compileComponents();

    overlay = TestBed.inject(SituationOverlayService);
    sourceSnapshot = source.snapshot();
    push = (s: GameSnapshot) => source.publish(s);

    fixture = TestBed.createComponent(BuyOfferComponent);
  });

  function setupBuyDecision(cash = 1500, space = 3 as SpaceId) {
    const state: GameSnapshot = {
      ...sourceSnapshot,
      flow: {
        kind: 'buy-decision',
        player: 0,
        space,
      },
      players: sourceSnapshot.players.map((p: PlayerState) =>
        p.id === 0 ? { ...p, cash } : p,
      ),
    };
    push(state);
    fixture.detectChanges();
  }

  it('renders space name, printed price, and buyer cash (AC-1)', () => {
    setupBuyDecision(1500, 3 as SpaceId); // space 3: Pivo Microbrewery, £60

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Pivo Microbrewery');
    expect(el.textContent).toContain('£60');
    expect(el.textContent).toContain('£1,500');

    const buyBtn = el.querySelector<HTMLButtonElement>('.buy-offer__btn--buy');
    expect(buyBtn?.disabled).toBe(false);
  });

  it('submits "buy" and closes overlay on clicking Buy (AC-2)', () => {
    setupBuyDecision(1500, 3 as SpaceId);
    overlay.open('buy-offer');
    expect(overlay.kind()).toBe('buy-offer');

    const el = fixture.nativeElement as HTMLElement;
    const buyBtn = el.querySelector<HTMLButtonElement>('.buy-offer__btn--buy');
    buyBtn?.click();

    expect(sink.submit).toHaveBeenCalledWith('buy');
    expect(overlay.kind()).toBeNull();
  });

  it('submits "decline-buy" and closes overlay on clicking Decline (AC-3)', () => {
    setupBuyDecision(1500, 3 as SpaceId);
    overlay.open('buy-offer');
    expect(overlay.kind()).toBe('buy-offer');

    const el = fixture.nativeElement as HTMLElement;
    const declineBtn = el.querySelector<HTMLButtonElement>('.buy-offer__btn--decline');
    declineBtn?.click();

    expect(sink.submit).toHaveBeenCalledWith('decline-buy');
    expect(overlay.kind()).toBeNull();
  });

  it('disables Buy button when buyer cannot afford the price', () => {
    setupBuyDecision(40, 3 as SpaceId); // £40 cash < £60 price

    const el = fixture.nativeElement as HTMLElement;
    const buyBtn = el.querySelector<HTMLButtonElement>('.buy-offer__btn--buy');
    expect(buyBtn?.disabled).toBe(true);
    expect(el.textContent).toContain('Not enough cash for £60');
  });
});
