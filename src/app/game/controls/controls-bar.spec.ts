import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { ControlsBar } from './controls-bar';
import { gameScreenProviders } from '../testing/game-screen.providers';

const DEV_KINDS = ['auction', 'buy-offer', 'jail', 'trade', 'settlement', 'insolvency'] as const;

/**
 * TEMP dev buttons open exactly the registered overlay stubs and issue no
 * game commands (UI-14/NFR-5 untouched until US-F13.3 removes them).
 */
describe('ControlsBar', () => {
  let fixture: ComponentFixture<ControlsBar>;
  let overlay: SituationOverlayService;

  beforeEach(async () => {
    const { providers } = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [ControlsBar],
      providers,
    }).compileComponents();
    overlay = TestBed.inject(SituationOverlayService);
    fixture = TestBed.createComponent(ControlsBar);
    fixture.detectChanges();
  });

  function buttonFor(kind: string): HTMLButtonElement | null {
    return [...fixture.nativeElement.querySelectorAll('button')].find((el) =>
      (el.textContent ?? '').includes(`Dev: ${kind}`),
    ) ?? null;
  }

  it('shows the empty controls placeholder and six temporary dev buttons', () => {
    expect(fixture.nativeElement.querySelector('.controls__placeholder')).toBeTruthy();
    for (const kind of DEV_KINDS) {
      expect(buttonFor(kind), kind).toBeTruthy();
    }
  });

  it('opens the matching registered overlay stub without issuing commands', () => {
    for (const kind of DEV_KINDS) {
      buttonFor(kind)?.click();
      fixture.detectChanges();
      expect(overlay.kind(), kind).toBe(kind);
      overlay.close();
      fixture.detectChanges();
      expect(overlay.kind()).toBeNull();
    }
  });
});
