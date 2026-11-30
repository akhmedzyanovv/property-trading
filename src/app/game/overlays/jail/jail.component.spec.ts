import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi, describe, beforeEach, it, expect } from 'vitest';
import { JailComponent } from './jail.component';
import { gameScreenProviders } from '../../testing/game-screen.providers';
import { COMMAND_SINK, MY_PLAYER_ID } from '../../../core/game/game-state.token';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import type { GameSnapshot } from '../../../../domain/game/game-snapshot';
import type { PlayerState } from '../../../../domain/game/player';

const ALICE: PlayerState = {
  id: 0,
  name: 'Alice',
  mark: { colour: 'red', glyph: 'A' },
  cash: 1500,
  inJail: true,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

const BOB: PlayerState = {
  id: 1,
  name: 'Bob',
  mark: { colour: 'blue', glyph: 'B' },
  cash: 1500,
  inJail: false,
  jailTurns: 0,
  goojfCards: 0,
  goojfHeld: [],
  bankrupt: false,
};

describe('JailComponent (US-F7.4, US-F7.5, UI-7)', () => {
  let fixture: ComponentFixture<JailComponent>;
  let sink: { submit: ReturnType<typeof vi.fn> };
  let push: (snapshot: GameSnapshot) => void;
  let sourceSnapshot: GameSnapshot;
  let overlay: SituationOverlayService;
  let mySeat = signal<number>(0);

  beforeEach(async () => {
    const { providers, source } = gameScreenProviders();
    sink = { submit: vi.fn() };
    mySeat = signal<number>(0);

    await TestBed.configureTestingModule({
      imports: [JailComponent],
      providers: [
        ...providers,
        { provide: COMMAND_SINK, useValue: sink },
        { provide: MY_PLAYER_ID, useValue: mySeat },
      ],
    }).compileComponents();

    overlay = TestBed.inject(SituationOverlayService);
    vi.spyOn(overlay, 'close');

    sourceSnapshot = {
      ...source.snapshot(),
      players: [ALICE, BOB],
      positions: { 0: 10, 1: 0 },
      turn: {
        player: 0,
        phase: 'awaiting-roll',
        doublesRollAgain: false,
        doublesCount: 0,
      },
    };
    push = (s: GameSnapshot) => source.publish(s);
    source.publish(sourceSnapshot);

    fixture = TestBed.createComponent(JailComponent);
    fixture.detectChanges();
  });

  it('renders UI-7 with turn 1 counter and action options', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.jail-title')?.textContent).toContain('Jail');
    expect(el.querySelector('.jail-turn-badge')?.textContent).toContain('Jailed turn 1 of 3');
    // Catalog strings (ADR-0004): description text resolves through the en catalog.
    expect(el.querySelector('.btn-pay-fine')?.textContent).toContain('Pay £50 to the Bank and roll normally');
    expect(el.querySelector('.btn-roll')?.textContent).toContain('Doubles release and move');

    // Pay £50 and Roll are rendered; GOOJF is hidden since Alice holds 0 cards
    expect(el.querySelector('.btn-pay-fine')).not.toBeNull();
    expect(el.querySelector('.btn-roll')).not.toBeNull();
    expect(el.querySelector('.btn-goojf')).toBeNull();
  });

  it('renders GOOJF button when player holds at least 1 GOOJF card', () => {
    push({
      ...sourceSnapshot,
      players: [{ ...ALICE, goojfCards: 1, goojfHeld: ['chance'] }, BOB],
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const goojfBtn = el.querySelector('.btn-goojf');
    expect(goojfBtn).not.toBeNull();
    expect(goojfBtn?.textContent).toContain('1 held');
  });

  it('submits pay-jail and closes overlay on clicking Pay £50', () => {
    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector('.btn-pay-fine') as HTMLButtonElement;
    btn.click();

    expect(sink.submit).toHaveBeenCalledWith('pay-jail');
    expect(overlay.close).toHaveBeenCalled();
  });

  it('submits use-goojf and closes overlay on clicking Use GOOJF', () => {
    push({
      ...sourceSnapshot,
      players: [{ ...ALICE, goojfCards: 1, goojfHeld: ['chance'] }, BOB],
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector('.btn-goojf') as HTMLButtonElement;
    btn.click();

    expect(sink.submit).toHaveBeenCalledWith('use-goojf');
    expect(overlay.close).toHaveBeenCalled();
  });

  it('submits roll and closes overlay on clicking Roll for doubles', () => {
    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector('.btn-roll') as HTMLButtonElement;
    btn.click();

    expect(sink.submit).toHaveBeenCalledWith('roll');
    expect(overlay.close).toHaveBeenCalled();
  });

  it('displays Turn 3 hint on final jailed turn', () => {
    push({
      ...sourceSnapshot,
      players: [{ ...ALICE, jailTurns: 2 }, BOB],
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.jail-turn-badge')?.textContent).toContain('Jailed turn 3 of 3');
    expect(el.querySelector('.btn-roll')?.textContent).toContain(
      'Final attempt: failure will auto-charge £50 and move by this roll',
    );
  });

  it('disables Pay £50 with the not-enough-cash reason when cash < £50 (D35/AC-6)', () => {
    push({
      ...sourceSnapshot,
      players: [{ ...ALICE, cash: 30 }, BOB],
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector('.btn-pay-fine') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.classList.contains('btn-action--disabled')).toBe(true);

    // TC-F7.4.4: the reason stays visible, resolved through the en catalog —
    // the same key the controls bar's disabled pay control uses (UI-14).
    const translate = TestBed.inject(TranslateService);
    const expected = translate.t('reason.not-enough-cash', { amount: formatGBP(50) });
    expect(el.querySelector('.action-reason')?.textContent?.trim()).toBe(expected);
  });

  it('enables Pay £50 with no reason line at the £50 boundary (D35/AC-6)', () => {
    push({
      ...sourceSnapshot,
      players: [{ ...ALICE, cash: 50 }, BOB],
    });
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    const btn = el.querySelector('.btn-pay-fine') as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    expect(el.querySelector('.action-reason')).toBeNull();
  });

  it('removes nested outer padding on .jail-dialog (US-F13.17 AC-2)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const rule = css.match(/\.jail-dialog[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/padding:\s*0(px)?\s*;/);
    expect(rule).toContain('box-sizing: border-box');
  });

  it('suppresses focus border on .close-button (US-F13.17 AC-8)', () => {
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => {
        try {
          return Array.from(sheet.cssRules).map((r) => r.cssText);
        } catch {
          return [];
        }
      })
      .join('\n');
    const closeFocusRule = css.match(/\.close-button(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
    expect(closeFocusRule).toMatch(/outline:\s*none/);
    expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
  });
});
