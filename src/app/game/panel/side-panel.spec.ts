import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidePanel } from './side-panel';
import { gameScreenProviders } from '../testing/game-screen.providers';

/** AC-5 (structural): mobile collapse toggle classes; expanded roster full. */
describe('SidePanel', () => {
  let fixture: ComponentFixture<SidePanel>;

  beforeEach(async () => {
    const { providers } = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [SidePanel],
      providers,
    }).compileComponents();
    fixture = TestBed.createComponent(SidePanel);
    fixture.detectChanges();
  });

  function summary(): HTMLButtonElement {
    const el = fixture.nativeElement.querySelector('.panel__summary');
    expect(el, 'summary tap-target').toBeTruthy();
    return el;
  }

  function roster(): HTMLElement {
    return fixture.nativeElement.querySelector('#roster-full');
  }

  it('pairs the full roster with deed list and message log', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('app-player-roster')).toBeTruthy();
    expect(el.querySelector('app-deed-list')).toBeTruthy();
    expect(el.querySelector('app-message-log')).toBeTruthy();
  });

  it('starts collapsed on mobile: summary aria-expanded=false, roster collapsed class', () => {
    expect(summary().getAttribute('aria-expanded')).toBe('false');
    expect(roster().classList.contains('panel__roster--collapsed')).toBe(true);
  });

  it('toggles the roster with the summary tap-target', () => {
    summary().click();
    fixture.detectChanges();
    expect(summary().getAttribute('aria-expanded')).toBe('true');
    expect(roster().classList.contains('panel__roster--collapsed')).toBe(false);
    const names = fixture.nativeElement.querySelectorAll('.roster__row');
    expect(names.length).toBeGreaterThan(0);

    summary().click();
    fixture.detectChanges();
    expect(summary().getAttribute('aria-expanded')).toBe('false');
    expect(roster().classList.contains('panel__roster--collapsed')).toBe(true);
  });

  it('summarises every player in the collapsed tap-target', () => {
    const text = summary().textContent ?? '';
    expect(text).toContain('A £1,500');
    expect(text).toContain('B £0');
  });

  it('adjusts grid rows when deed list is collapsed to free space for message log (US-F13.8, AC-4)', () => {
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
      } catch {
        // Skip cross-origin sheets
      }
    }
    const hasRule = rules.find((r) => r.includes('app-deed-list.deeds--is-collapsed'));
    expect(hasRule).toBeDefined();
    expect(hasRule).toContain('grid-template-rows: auto auto minmax(0, 1fr)');
  });

  it('hides deed list completely on mobile viewport', () => {
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
      } catch {
        // Skip cross-origin sheets
      }
    }
    const hasMediaRule = rules.find(
      (r) => r.includes('max-width: 767px') && r.includes('app-deed-list') && r.includes('display: none'),
    );
    expect(hasMediaRule).toBeDefined();
  });
});
