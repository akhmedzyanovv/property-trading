import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameScreen } from './game-screen';
import { gameScreenProviders } from './testing/game-screen.providers';

/** AC-1: desktop renders exactly the three fixed regions. */
describe('GameScreen', () => {
  beforeEach(async () => {
    const { providers } = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [GameScreen],
      providers,
    }).compileComponents();
  });

  function render(): ComponentFixture<GameScreen> {
    const fixture = TestBed.createComponent(GameScreen);
    fixture.detectChanges();
    return fixture;
  }

  it('renders exactly three regions: board, panel, controls bar', () => {
    const el: HTMLElement = render().nativeElement;
    const regions = el.querySelectorAll('[data-region]');
    expect(regions.length).toBe(3);
    expect(el.querySelector('[data-region="board"]')).toBeTruthy();
    expect(el.querySelector('[data-region="panel"]')).toBeTruthy();
    expect(el.querySelector('[data-region="controls"]')).toBeTruthy();
  });

  it('hosts an overlay layer for situation flows', () => {
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelector('app-overlay-host')).toBeTruthy();
  });
});
