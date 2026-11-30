import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { SituationKind } from '../../../domain/game/game-snapshot';
import { OverlayHost } from './overlay-host';
import { gameScreenProviders } from '../testing/game-screen.providers';

const ALL_KINDS: readonly SituationKind[] = [
  'auction',
  'buy-offer',
  'jail',
  'trade',
  'settlement',
  'insolvency',
];

/** AC-4: all six situation overlays open modally and close cleanly. */
describe('OverlayHost', () => {
  let fixture: ComponentFixture<OverlayHost>;
  let overlay: SituationOverlayService;
  let patched = false;

  function dialog(): HTMLDialogElement {
    const el = fixture.nativeElement.querySelector('dialog');
    expect(el).toBeTruthy();
    return el;
  }

  function ticked(): void {
    fixture.detectChanges();
  }

  beforeEach(async () => {
    // jsdom lacks showModal; give it a recording implementation for both worlds.
    if (!HTMLDialogElement.prototype.showModal) {
      patched = true;
      Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
        value: function showModal(this: HTMLDialogElement) {
          this.open = true;
        },
        configurable: true,
        writable: true,
      });
    }
    const { providers } = gameScreenProviders();
    await TestBed.configureTestingModule({
      imports: [OverlayHost],
      providers,
    }).compileComponents();
    fixture = TestBed.createComponent(OverlayHost);
    overlay = TestBed.inject(SituationOverlayService);
    ticked();
  });

  afterEach(() => {
    // Only clean up our own patch; a future jsdom with a native (possibly
    // non-configurable) showModal binding must not make afterEach throw.
    if (patched) {
      delete (HTMLDialogElement.prototype as { showModal?: unknown }).showModal;
      patched = false;
    }
  });

  function openAndTicked(kind: SituationKind): void {
    overlay.open(kind);
    ticked();
  }

  it('opens each of the six situations modally in a dialog', () => {
    for (const kind of ALL_KINDS) {
      openAndTicked(kind);
      expect(dialog().open, kind).toBe(true);
      expect(dialog().textContent, kind).toContain('Overlay placeholder');
      overlay.close();
      ticked();
      expect(dialog().open, kind).toBe(false);
    }
  });

  it('closes via the close button and restores focus', async () => {
    const target = document.createElement('button');
    document.body.append(target);
    target.focus();
    expect(document.activeElement).toBe(target);

    openAndTicked('jail');
    expect(dialog().open).toBe(true);

    const closeButton: HTMLElement | null = dialog().querySelector('[aria-label="Close overlay"]');
    expect(closeButton).toBeTruthy();
    closeButton!.click();

    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(target);
    target.remove();
  });

  it('closes via ESC', async () => {
    openAndTicked('trade');
    expect(dialog().open).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog().open).toBe(false);
  });

  it('enforces border-box sizing and mobile min(26rem, calc(100vw - 2.5rem)) width (US-F13.17 AC-1)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    expect(css).toContain('box-sizing: border-box');
    expect(css).toMatch(/min\(26rem,\s*(calc\(100vw - 2\.5rem\)|-2\.5rem \+ 100vw)\)/);
    expect(css).toContain('max-inline-size: calc(100vw - 2.5rem)');
  });

  it('suppresses focus border on .overlay__close (US-F13.17 AC-8)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const closeFocusRule = css.match(/\.overlay__close(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(closeFocusRule).toMatch(/outline:\s*none/);
    expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
  });
});
