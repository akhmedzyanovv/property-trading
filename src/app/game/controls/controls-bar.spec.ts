import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Provider } from '@angular/core';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { ControlsBar } from './controls-bar';
import { gameScreenProviders, rollOffSnapshot, SpyCommandSink } from '../testing/game-screen.providers';
import { createFixtureSnapshot, type FixtureScenarioKey } from '../../../application/fixture/fixture-snapshot';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';

/**
 * US-F13.3 — state → available-controls mapping rendered in the controls bar.
 * The mapping derivation itself is thoroughly unit-tested engine-side
 * (src/domain/game/view/controls-mapping.spec.ts); these specs cover the
 * binding: rendering, disabled-with-reason, hidden-not-rendered and press
 * wiring (overlay open + command submission).
 *
 * Snapshots are pushed through the StubGameStateSource using the application
 * fixture scenarios; presentation never imports concrete Infrastructure
 * (adr-0002).
 */
describe('ControlsBar (US-F13.3)', () => {
  let source: ReturnType<typeof gameScreenProviders>['source'];
  let sink: SpyCommandSink;
  let fixture: ComponentFixture<ControlsBar>;
  let overlay: SituationOverlayService;
  let store: GameScreenStore;
  let room: RoomSessionStore;

  function providers(): Provider[] {
    // gameScreenProviders wires the viewer seat signal (default 0) itself.
    return gameScreenProviders(source, undefined, sink).providers;
  }

  function boot(): void {
    TestBed.configureTestingModule({ imports: [ControlsBar], providers: providers() });
    overlay = TestBed.inject(SituationOverlayService);
    store = TestBed.inject(GameScreenStore);
    room = TestBed.inject(RoomSessionStore);
    fixture = TestBed.createComponent(ControlsBar);
    fixture.detectChanges();
  }

  beforeEach(() => {
    const wired = gameScreenProviders();
    source = wired.source;
    sink = wired.sink as SpyCommandSink;
    boot();
  });

  function scenario(key: FixtureScenarioKey): void {
    source.publish(createFixtureSnapshot(key));
    fixture.detectChanges();
  }

  function status(): string | null {
    return fixture.nativeElement.querySelector('[data-test="status"]')?.textContent?.trim() ?? null;
  }

  function button(label: string): HTMLButtonElement {
    const el = [...fixture.nativeElement.querySelectorAll('button')].find(
      (el) => el.textContent?.trim() === label,
    );
    expect(el, `button "${label}"`).toBeTruthy();
    return el as HTMLButtonElement;
  }

  function buttonIf(label: string): HTMLButtonElement | null {
    return (
      [...fixture.nativeElement.querySelectorAll('button')].find(
        (el) => el.textContent?.trim() === label,
      ) ?? null
    );
  }

  function reason(label: string): string | null {
    const slot = [...fixture.nativeElement.querySelectorAll('.controls__slot')].find(
      (el) => el.querySelector('button')?.textContent?.trim() === label,
    );
    return slot?.querySelector('[data-test="reason"]')?.textContent?.trim() ?? null;
  }

  function labels(): string[] {
    return [...fixture.nativeElement.querySelectorAll('.controls__slot button')].map(
      (el) => el.textContent?.trim() ?? '',
    );
  }

  it('row 0 (US-F2.3): roll-off active — exactly one enabled Roll button wired to the sink', () => {
    source.publish(rollOffSnapshot('round-1-fresh'));
    fixture.detectChanges();
    expect(status()).toContain('Opening roll-off');
    expect(labels()).toEqual(['Roll for first turn']); // no any-time family yet
    button('Roll for first turn').click();
    expect(sink.submitted).toEqual(['roll']);
  });

  it('row 0 (US-F2.3): I already rolled — Roll stays visible-disabled with my pair and the debt', () => {
    source.publish(rollOffSnapshot('round-1-rolled'));
    fixture.detectChanges();
    expect(buttonIf('Roll')).toBeTruthy();
    expect(button('Roll').disabled).toBe(true);
    expect(reason('Roll')).toBe('You rolled 3 + 4 — waiting for Player 2 to roll');
  });

  it('row 0 (US-F2.3): tie-break — tied seat re-rolls; others see the tie-break status', () => {
    source.publish(rollOffSnapshot('tie-break'));
    fixture.detectChanges();
    expect(status()).toContain('Tie-break round 2');
    expect(labels()).toEqual(['Roll for tie-break']);
    button('Roll for tie-break').click();
    expect(sink.submitted).toEqual(['roll']);
  });

  it("row 12: ambient — other player's roll, waiting status, no Roll, any-time present", () => {
    scenario('ambient');
    expect(status()).toContain("Waiting for Chiara's roll");
    expect(labels()).toContain('Build / Sell');
    expect(labels()).toContain('Trade');
    expect(labels()).toContain('Mortgage / Lift');
    expect(buttonIf('Roll')).toBeNull(); // hidden: state-impossible (UI-14/NFR-5)
    expect(button('Trade').disabled).toBe(false);
    expect(button('Build / Sell').disabled).toBe(false);
    expect(button('Mortgage / Lift').disabled).toBe(false);
    expect(reason('Mortgage / Lift')).toBeNull();
  });

  it('row 1: my roll — Roll active; pressing submits via the CommandSink', () => {
    scenario('my-roll');
    expect(button('Roll').disabled).toBe(false);
    button('Roll').click();
    expect(sink.submitted).toEqual(['roll']);
  });

  it('row 4: doubles — the label reads "Roll again" (FR-D2)', () => {
    scenario('doubles-again');
    expect(labels()).toContain('Roll again');
  });

  it('row 2: buy decision — Buy/Decline active, Roll blocked with reason; Decline submits (D2)', () => {
    scenario('buy-decision');
    expect(button('Buy').disabled).toBe(false);
    expect(button('Decline').disabled).toBe(false);
    expect(button('Roll').disabled).toBe(true);
    expect(reason('Roll')).toContain('Landing not resolved yet');

    button('Decline').click();
    expect(sink.submitted).toEqual(['decline-buy']);
    expect(overlay.kind()).toBeNull();
  });

  it('row 2: Buy directly submits buy without reopening overlay', () => {
    scenario('buy-decision');
    button('Buy').click();
    expect(overlay.kind()).toBeNull();
    expect(sink.submitted).toEqual(['buy']);
  });

  it('row 3: auction slot rules with visible reasons (A2/FR-D5)', () => {
    scenario('auction-waiting');
    expect(status()).toContain('Auction in progress');
    expect(button('Bid').disabled).toBe(true);
    expect(reason('Bid')).toContain('Waiting for Chiara to bid');
    expect(reason('Pass')).toContain('Waiting for Chiara to bid');

    scenario('auction-passed');
    expect(reason('Bid')).toContain('You passed this auction');
    expect(reason('Pass')).toContain('You passed this auction');

    scenario('auction-my-slot');
    expect(button('Bid').disabled).toBe(false);
    expect(button('Pass').disabled).toBe(false);
    expect(reason('Bid')).toBeNull();
  });

  it('row 3: during an auction the any-time family is suspended with the reason (A2)', () => {
    scenario('auction-my-slot');
    expect(button('Trade').disabled).toBe(true);
    expect(reason('Trade')).toContain('Auction in progress');
    expect(reason('Build / Sell')).toContain('Auction in progress');
  });

  it('row 5: auto-resolving — no action for the turn player (D9)', () => {
    scenario('resolving');
    expect(status()).toContain('resolves automatically');
    expect(buttonIf('Roll')).toBeNull();
    expect(labels()).not.toContain('Bid');
  });

  it('rows 6/7: jailed turn offers exactly Pay £50 / Use GOOJF / Roll', () => {
    scenario('jailed-turn');
    expect(labels()).toEqual(expect.arrayContaining(['Pay £50', 'Use GOOJF', 'Roll']));
    expect(button('Pay £50').disabled).toBe(false);
    expect(button('Use GOOJF').disabled).toBe(false);
  });

  it('row 6: Use GOOJF is hidden while no GOOJF card is owned (FR-I3)', () => {
    scenario('jailed-turn-no-goojf');
    expect(labels()).toContain('Pay £50');
    expect(labels()).not.toContain('Use GOOJF');
  });

  it('row 8: third failed jail turn — no action, auto-fine status (FR-I4)', () => {
    scenario('jailed-fine');
    expect(status()).toContain('fined £50');
    expect(buttonIf('Roll')).toBeNull();
    expect(labels()).not.toContain('Pay £50');
  });

  it('row 9a: debt with me as creditor — Accept/Reject/Counter; any-time suspended (UI-5/D13)', () => {
    scenario('debt-creditor');
    expect(labels()).toEqual(expect.arrayContaining(['Accept', 'Reject', 'Counter']));
    expect(status()).toContain('Chiara owes you');
    expect(reason('Trade')).toContain('Debt resolution in progress');
  });

  it('row 9b: debt with me as debtor — Settlement/Insolvency; rolls blocked (D13)', () => {
    scenario('debt-debtor');
    expect(labels()).toEqual(expect.arrayContaining(['Settlement', 'Insolvency']));
    expect(button('Roll').disabled).toBe(true);
    button('Settlement').click();
    expect(overlay.kind()).toBe('settlement');
    expect(sink.submitted).toEqual([]);
  });

  it('row 10: trade offer awaiting me — Accept/Reject active; pressing opens the trade dialog', () => {
    scenario('trade-offer');
    expect(button('Accept').disabled).toBe(false);
    expect(button('Reject').disabled).toBe(false);
    button('Accept').click();
    expect(overlay.kind()).toBe('trade');
  });

  it('ambient: any-time Trade opens the composer without submitting a command (future engine check, F9)', () => {
    scenario('ambient');
    button('Trade').click();
    expect(overlay.kind()).toBe('trade');
    expect(sink.submitted).toEqual([]); // trade opening never fakes acceptance
  });

  it('ambient: any-time Mortgage / Lift opens the panel without submitting a command (US-F10.1, US-F10.2)', () => {
    scenario('ambient');
    button('Mortgage / Lift').click();
    expect(store.isMortgageLiftOpen()).toBe(true);
    expect(sink.submitted).toEqual([]);
  });

  it('row 10 b: trade offer for another player — waiting status for me', () => {
    scenario('ambient');
    const offer = {
      ...source.snapshot(),
      flow: { kind: 'trade-offer', from: 2, to: 3 } as const,
    } as GameSnapshot;
    source.publish(offer);
    fixture.detectChanges();
    expect(status()).toContain('Waiting for');
    expect(buttonIf('Accept')).toBeNull();
  });

  it('row 11: turn ended automatically — no Roll, no End-turn button (D16/5)', () => {
    scenario('turn-ended');
    expect(status()).toContain('Turn ended');
    expect(buttonIf('Roll')).toBeNull();
    expect(labels()).not.toContain('End turn');
  });

  it('row 13: game over — Winner screen + Close room for the winner (US-F11.5)', () => {
    scenario('game-over');
    expect(button('Winner screen').disabled).toBe(false);
    expect(button('Close room').disabled).toBe(false);
    expect(status()).toContain('You have won');
    button('Close room').click();
    expect(sink.submitted).toEqual([]); // room-level close, not engine command
    expect(room.admission()).toBe('ended');
  });
});
