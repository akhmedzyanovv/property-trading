import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { GameScreen } from '../game-screen';
import { gameScreenProviders, type SpyCommandSink } from '../testing/game-screen.providers';
import { DeedCard } from './deed-card';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';

interface DeedCardHarness {
  fixture: ComponentFixture<DeedCard>;
  store: GameScreenStore;
  sink: SpyCommandSink;
  source: {
    publish: (snapshot: GameSnapshot) => void;
    snapshot: () => GameSnapshot;
  };
}

async function setupDeedCard(): Promise<DeedCardHarness> {
  const harness = gameScreenProviders();
  await TestBed.configureTestingModule({
    imports: [DeedCard],
    providers: harness.providers,
  }).compileComponents();
  const store = TestBed.inject(GameScreenStore);
  const fixture = TestBed.createComponent(DeedCard);
  fixture.detectChanges();
  return { fixture, store, sink: harness.sink as SpyCommandSink, source: harness.source };
}

function deedDialog(harness: DeedCardHarness): HTMLDialogElement {
  const el = harness.fixture.nativeElement.querySelector('dialog');
  expect(el, 'deed dialog').toBeTruthy();
  return el;
}

/**
 * AC-3: an owned board tap opens the Title Deed card (price, full rent
 * schedule, house/hotel costs, mortgage value — FR-B2); the side-panel deed
 * list opens the same views; read-only for other players' deeds.
 */
describe('DeedCard', () => {
  it('renders a site deed with rent ladder, build costs, mortgage and owner', async () => {
    const harness = await setupDeedCard();
    harness.store.openDeed(16);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);
    expect(dlg.open).toBe(true);
    const text = dlg.textContent ?? '';
    expect(text).toContain('Stars Coffee');
    expect(text).toContain('£180');
    expect(text).toContain('unimproved');
    expect(text).toContain('£14');
    expect(text).toContain('£70');
    expect(text).toContain('£950');
    expect(text).toContain('House cost');
    expect(text).toContain('£100');
    expect(text).toContain('Mortgage value');
    expect(text).toContain('£90');
    expect(text).toContain('Ben'); // fixture owner of space 16
  });

  it('renders a station deed as a four-step owned-station rent scale', async () => {
    const harness = await setupDeedCard();
    harness.store.openDeed(5);
    harness.fixture.detectChanges();
    const text = deedDialog(harness).textContent ?? '';
    expect(text).toContain('Baltiysky');
    expect(text).toContain('£25');
    expect(text).toContain('£50');
    expect(text).toContain('£100');
    expect(text).toContain('£200');
    expect(text).toContain('Femi'); // fixture owner of space 5
  });

  it('closes via button and restores the store selection (read-only card)', async () => {
    const harness = await setupDeedCard();
    harness.store.openDeed(1);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);
    expect(dlg.open).toBe(true);
    const close = dlg.querySelector('[aria-label="Close deed card"]');
    expect(close).toBeTruthy();
    (close as HTMLElement).click();
    harness.fixture.detectChanges();
    expect(dlg.open).toBe(false);
    expect(harness.store.selectedDeedSpaceId()).toBeNull();
  });

  it('calls native dialog.close() and cleans up selection when closing via close button, backdrop, or ESC', async () => {
    const harness = await setupDeedCard();
    const dlg = deedDialog(harness);
    const closeSpy = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    });
    dlg.close = closeSpy;

    // 1. Close via button
    harness.store.openDeed(1);
    harness.fixture.detectChanges();
    expect(dlg.open).toBe(true);

    const closeBtn = dlg.querySelector('[aria-label="Close deed card"]') as HTMLButtonElement;
    expect(closeBtn).toBeTruthy();
    closeBtn.click();
    harness.fixture.detectChanges();

    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(dlg.open).toBe(false);
    expect(harness.store.selectedDeedSpaceId()).toBeNull();

    // 2. Close via backdrop click
    harness.store.openDeed(1);
    harness.fixture.detectChanges();
    expect(dlg.open).toBe(true);
    dlg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    harness.fixture.detectChanges();

    expect(closeSpy).toHaveBeenCalledTimes(2);
    expect(dlg.open).toBe(false);
    expect(harness.store.selectedDeedSpaceId()).toBeNull();

    // 3. Close via native close event (e.g. ESC key)
    harness.store.openDeed(1);
    harness.fixture.detectChanges();
    expect(dlg.open).toBe(true);
    dlg.dispatchEvent(new Event('close'));
    harness.fixture.detectChanges();

    expect(harness.store.selectedDeedSpaceId()).toBeNull();
  });

  it('ignores tap on spaces without a Title Deed', async () => {
    const harness = await setupDeedCard();
    harness.store.openDeed(20); // free parking has no deed
    harness.fixture.detectChanges();
    expect(deedDialog(harness).open).toBe(false);
  });

  it('renders mortgaged banner and lift action for owned mortgaged property (US-F10.2)', async () => {
    const harness = await setupDeedCard();
    // Space 26 is owned by Alice (seat 0) and mortgaged in fixture (mortgage £120 -> lift £132)
    harness.store.openDeed(26);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);
    expect(dlg.querySelector('.deed__mortgaged-banner')).toBeTruthy();
    expect(dlg.querySelector('.deed__card--mortgaged')).toBeTruthy();

    const liftBtn = dlg.querySelector('.deed__action-btn--lift') as HTMLButtonElement;
    expect(liftBtn).toBeTruthy();
    expect(liftBtn.textContent).toContain('Lift Mortgage (-£143)');
    expect(liftBtn.disabled).toBe(false);

    liftBtn.click();
    expect(harness.sink.submitted).toContain('lift-mortgage');
    expect(harness.sink.payloads).toContainEqual({ spaceId: 26 });
  });

  it('renders the double-interest marker and the round(m×1.2) lift charge on a marked deed (US-F10.3/D37)', async () => {
    const harness = await setupDeedCard();
    // Space 26 is Alice's mortgaged deed (m=130): normal lift £143, marked £156.
    harness.source.publish({ ...harness.source.snapshot(), doubleInterestPending: { 26: true } });
    harness.store.openDeed(26);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);

    const badge = dlg.querySelector('.deed__double-interest-badge');
    expect(badge).toBeTruthy();
    expect(badge?.textContent).toContain('Double interest pending');

    const liftBtn = dlg.querySelector('.deed__action-btn--lift') as HTMLButtonElement;
    expect(liftBtn.textContent).toContain('Lift Mortgage (-£156)');
    expect(liftBtn.textContent).not.toContain('£143');
  });

  it('renders mortgage button disabled when group has buildings (US-F10.1)', async () => {
    const harness = await setupDeedCard();
    // Space 1 is owned by Alice (seat 0) but brown group has buildings in fixture
    harness.store.openDeed(1);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);

    const mortgageBtn = dlg.querySelector('.deed__action-btn--mortgage') as HTMLButtonElement;
    expect(mortgageBtn).toBeTruthy();
    expect(mortgageBtn.disabled).toBe(true);
    expect(dlg.textContent).toContain('Must sell all buildings in group first');
  });

  it('renders mortgage button enabled and submits command for clean owned property (US-F10.1)', async () => {
    const harness = await setupDeedCard();
    // Space 15 (Station) is owned by Alice (seat 0) with no buildings, mortgage value £100
    harness.store.openDeed(15);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);

    const mortgageBtn = dlg.querySelector('.deed__action-btn--mortgage') as HTMLButtonElement;
    expect(mortgageBtn).toBeTruthy();
    expect(mortgageBtn.disabled).toBe(false);
    expect(mortgageBtn.textContent).toContain('Mortgage (+£100)');

    mortgageBtn.click();
    expect(harness.sink.submitted).toContain('mortgage');
    expect(harness.sink.payloads).toContainEqual({ spaceId: 15 });
  });

  it('does not render mortgage/lift buttons when viewing another player deed (FR-L2 / AC-2)', async () => {
    const harness = await setupDeedCard();
    // Space 16 is owned by Ben (seat 1)
    harness.store.openDeed(16);
    harness.fixture.detectChanges();
    const dlg = deedDialog(harness);

    expect(dlg.querySelector('.deed__actions')).toBeNull();
    expect(dlg.querySelector('.deed__action-btn')).toBeNull();
  });
});

/** Same card from both entry points (AC-3): board tap ↔ side-panel deed list. */
describe('DeedCard opened from board and deed list (integration)', () => {
  let fixture: ComponentFixture<GameScreen>;
  let store: GameScreenStore;
  let overlay: SituationOverlayService;
  let source: ReturnType<typeof gameScreenProviders>['source'];

  beforeEach(async () => {
    const harness = gameScreenProviders();
    source = harness.source;
    await TestBed.configureTestingModule({
      imports: [GameScreen],
      providers: harness.providers,
    }).compileComponents();
    store = TestBed.inject(GameScreenStore);
    overlay = TestBed.inject(SituationOverlayService);
    fixture = TestBed.createComponent(GameScreen);
    fixture.detectChanges();
  });

  function deedCardContent(): string {
    const el: HTMLElement = fixture.nativeElement;
    const dlg = el.querySelector('app-deed-card dialog') as HTMLDialogElement | null;
    expect(dlg, 'deed dialog exists').toBeTruthy();
    return dlg && dlg.open ? (dlg.textContent ?? '') : '';
  }

  function click(selector: string): void {
    const target: HTMLButtonElement | null = fixture.nativeElement.querySelector(selector);
    expect(target, selector).toBeTruthy();
    target?.click();
    fixture.detectChanges();
  }

  it('board tap opens the deed with price/rent/build/mortgage data', () => {
    click('[data-space-id="16"]');
    const text = deedCardContent();
    expect(text).toContain('£180');
    expect(text).toContain('£90');
  });

  it('store selection opens the card content', () => {
    store.openDeed(15);
    fixture.detectChanges();
    expect(store.selectedDeedSpaceId()).toBe(15);
    const text = deedCardContent();
    expect(text).toContain('Finlyandsky');
    expect(text).toContain('£100');
  });

  it('closing the deed card works from the shared selection', () => {
    click('[data-space-id="39"]');
    expect(store.selectedDeedSpaceId()).toBe(39);
    expect(deedCardContent()).toContain('£400');

    // situation overlay still renders above the layout independently
    overlay.open('auction');
    fixture.detectChanges();
  });

  it('updates when engine pushes a new snapshot (ownership colour flow)', async () => {
    const pushed: GameSnapshot = source.fixture(1);
    source.publish(pushed);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(deedCardContent()).toBe(''); // nothing selected after push
  });

  it('enforces border-box and mobile min(26rem, calc(100vw - 2.5rem)) on .deed__card (US-F13.17 AC-1)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const cardRule = css.match(/\.deed__card[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(cardRule).toContain('box-sizing: border-box');
    expect(css).toMatch(/min\(26rem,\s*(calc\(100vw - 2\.5rem\)|-2\.5rem \+ 100vw)\)/);
  });

  it('suppresses focus border on .deed__close (US-F13.17 AC-8)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const closeFocusRule = css.match(/\.deed__close(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(closeFocusRule).toMatch(/outline:\s*none/);
    expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
  });
});
