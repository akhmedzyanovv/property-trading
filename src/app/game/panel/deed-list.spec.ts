import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeedList } from './deed-list';
import { gameScreenProviders } from '../testing/game-screen.providers';

describe('DeedList (US-F13.8)', () => {
  let fixture: ComponentFixture<DeedList>;

  beforeEach(async () => {
    const { providers } = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [DeedList],
      providers,
    }).compileComponents();
    fixture = TestBed.createComponent(DeedList);
    fixture.detectChanges();
  });

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('is collapsed by default and displays toggle header with Properties ▼ (AC-1, AC-2)', () => {
    const toggle = el().querySelector<HTMLButtonElement>('[data-test="deed-list-toggle"]');
    expect(toggle).not.toBeNull();
    expect(toggle?.textContent).toContain('Properties');
    expect(toggle?.textContent).toContain('▼');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(el().querySelector('.deeds')).toBeNull();
    expect(el().classList.contains('deeds--is-collapsed')).toBe(true);
  });

  it('expands deed list on click and changes header to Properties ▲ (AC-1, AC-3, AC-5)', () => {
    const toggle = el().querySelector<HTMLButtonElement>('[data-test="deed-list-toggle"]')!;
    toggle.click();
    fixture.detectChanges();

    expect(toggle.textContent).toContain('▲');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el().classList.contains('deeds--is-collapsed')).toBe(false);

    const deeds = el().querySelector('.deeds');
    expect(deeds).not.toBeNull();
    const groups = el().querySelectorAll('.deeds__group');
    expect(groups.length).toBeGreaterThan(0);
    const entries = el().querySelectorAll('.deeds__entry');
    expect(entries.length).toBeGreaterThan(0);
  });

  it('collapses deed list on second click (AC-3)', () => {
    const toggle = el().querySelector<HTMLButtonElement>('[data-test="deed-list-toggle"]')!;
    toggle.click();
    fixture.detectChanges();
    expect(el().querySelector('.deeds')).not.toBeNull();

    toggle.click();
    fixture.detectChanges();
    expect(el().querySelector('.deeds')).toBeNull();
    expect(toggle.textContent).toContain('▼');
    expect(el().classList.contains('deeds--is-collapsed')).toBe(true);
  });
});
