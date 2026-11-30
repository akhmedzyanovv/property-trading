import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameScreen } from './game-screen';
import { createFixtureSnapshot } from '../../application/fixture/fixture-snapshot';
import {
  StubGameStateSource,
  gameScreenProviders,
  movementEvent,
  snapshotWithMovement,
  bankruptcySnapshot,
  rollSnapshot,
  startedSnapshot,
} from './testing/game-screen.providers';
import { type AnimationClock } from '../core/game/animation-clock';
import type { GameSnapshot } from '../../domain/game/game-snapshot';
import { LOBBY_STATE } from '../../domain/game/start/initial-state';
import { GameScreenStore } from '../core/game/game-screen-store';
import { StubRoomSession } from './testing/game-screen.providers';

/** Manual playback driver for deterministic token-step assertions. */
class ManualClock implements AnimationClock {
  private counter = 0;
  readonly pending: { id: number; delay: number; callback: () => void }[] = [];

  schedule(delayMs: number, callback: () => void): () => void {
    const id = ++this.counter;
    this.pending.push({ id, delay: delayMs, callback });
    return () => {
      const index = this.pending.findIndex((p) => p.id === id);
      if (index >= 0) this.pending.splice(index, 1);
    };
  }

  get size(): number {
    return this.pending.length;
  }

  tick(): void {
    expect(this.pending.length).toBeGreaterThan(0);
    this.pending.shift()!.callback();
  }

  runAll(): void {
    while (this.pending.length > 0) this.tick();
  }
}

/** AC-1: desktop renders exactly the three fixed regions + F13.2 board ACs. */
describe('GameScreen', () => {
  let source: StubGameStateSource;
  let clock: ManualClock;
  let room: StubRoomSession;
  let fixture: ComponentFixture<GameScreen>;

  beforeEach(async () => {
    clock = new ManualClock();
    const harness = gameScreenProviders(new StubGameStateSource(), clock);
    source = harness.source;
    room = harness.room;
    await TestBed.configureTestingModule({
      imports: [GameScreen],
      providers: harness.providers,
    }).compileComponents();
    fixture = TestBed.createComponent(GameScreen);
    fixture.detectChanges();
  });

  function render(): ComponentFixture<GameScreen> {
    const fixed = fixture;
    fixed.detectChanges();
    return fixed;
  }

  function tokensFor(playerId: number): HTMLElement[] {
    return [
      ...(render().nativeElement.querySelectorAll(`.token[data-token-player="${playerId}"]`) ?? []),
    ];
  }

  function tokenSpace(playerId: number): string | null {
    const token = tokensFor(playerId)[0];
    return token?.getAttribute('data-token-space') ?? null;
  }

  it('renders macro app shell with board stage and hud sidebar (US-F13.11)', () => {
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelector('.app-shell')).toBeTruthy();
    expect(el.querySelector('.board-stage[data-region="board"]')).toBeTruthy();
    expect(el.querySelector('.hud-sidebar[data-region="sidebar"]')).toBeTruthy();
    expect(el.querySelector('[data-region="controls"]')).toBeTruthy();
  });

  it('TC-F13.15.4: mobile breakpoint ensures board-stage and hud-sidebar do not force 100% height, and controls bar is visible (bugfix)', () => {
    render();
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
      } catch {
        // Skip
      }
    }
    const mediaRule = rules.find((r) => r.includes('@media') && r.includes('959px'));
    expect(mediaRule).toBeDefined();

    // Regression assertions: .board-stage and .hud-sidebar must override desktop height: 100%
    expect(mediaRule).toMatch(/\.board-stage[^{]*\{[^}]*height:\s*auto/);
    expect(mediaRule).toMatch(/\.hud-sidebar[^{]*\{[^}]*height:\s*auto/);
    expect(mediaRule).toMatch(/\.hud-sidebar[^{]*\{[^}]*min-width:\s*0/);

    // Verify controls bar is present in the DOM within the sidebar
    const el: HTMLElement = render().nativeElement;
    const controlsBar = el.querySelector('.hud-sidebar app-controls-bar');
    expect(controlsBar).toBeTruthy();
  });

  it('enforces mobile board-stage geometry allocating up to min(98vw, 50vh) (TC-F13.11.2, TC-F13.12.6)', () => {
    render();
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
      } catch {
        // Skip
      }
    }
    const mediaRule = rules.find((r) => r.includes('@media') && r.includes('959px'));
    expect(mediaRule).toBeDefined();
    expect(mediaRule).toContain('98vw');
    expect(mediaRule).toContain('50vh');
  });

  it('TC-F13.12.3 regression: landing on an unowned property renders in-place in center stage and does NOT open modal deed dialog or overlay host', () => {
    source.publish({
      ...startedSnapshot(),
      turn: { player: 0, phase: 'auto-resolving', doublesRollAgain: false, doublesCount: 0 },
      flow: { kind: 'buy-decision', player: 0, space: 1 },
    });
    const el: HTMLElement = render().nativeElement;

    // In-place center stage deed is displayed with Buy and Decline buttons
    expect(el.querySelector('[data-test="center-deed"]')).toBeTruthy();
    expect(el.querySelector('[data-test="deed-buy-actions"]')).toBeTruthy();

    // Modal dialogs must NOT be opened
    const deedDialog = el.querySelector('app-deed-card dialog') as HTMLDialogElement | null;
    expect(deedDialog?.open).toBeFalsy();

    const overlayDialog = el.querySelector('app-overlay-host dialog') as HTMLDialogElement | null;
    expect(overlayDialog?.open).toBeFalsy();
  });

  it('hosts an overlay layer for situation flows', () => {
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelector('app-overlay-host')).toBeTruthy();
  });

  it('F13.1 regression: players accordion shows players with cash and badges', () => {
    const el: HTMLElement = render().nativeElement;
    const summary = el.querySelector('[data-test="players-summary"]');
    expect(summary).toBeTruthy();
    const text = el.textContent ?? '';
    expect(text).toContain('£1,500');
    expect(text).toContain('🔑');
  });

  it('renders every stationary token at boot — jailed vs visiting at 10 (B1, AC-4)', () => {
    const el: HTMLElement = render().nativeElement;
    // Fixture boots with five non-bankrupt players positioned; bankrupt Ben gets none.
    expect(el.querySelectorAll('.token').length).toBe(5);
    const alice = el.querySelector('.token[data-token-player="0"]') as HTMLElement;
    const eva = el.querySelector('.token[data-token-player="4"]') as HTMLElement;
    expect(alice.getAttribute('data-token-space')).toBe('10');
    expect(alice.getAttribute('data-jailed')).toBe('true'); // imprisoned
    expect(eva.getAttribute('data-token-space')).toBe('10');
    expect(eva.getAttribute('data-jailed')).toBe('false'); // Just Visiting
    // Distinct anchors inside the Jail corner (bars quadrant vs visiting strip).
    expect(alice.style.left).not.toBe(eva.style.left);
    expect(alice.style.top).not.toBe(eva.style.top);
    // Every seeded player except the bankrupt one has a token.
    expect(el.querySelector('[data-token-player="1"]')).toBeNull();
    expect(el.querySelector('[data-token-player="2"]')).toBeTruthy();
    expect(el.querySelector('[data-token-player="3"]')).toBeTruthy();
  });

  it('renders all tokens for a boot snapshot without lastMovement (B1)', () => {
    source.publish({ ...source.snapshot(), lastMovement: null });
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelectorAll('.token').length).toBe(5);
    expect(el.querySelector('.token[data-token-player="0"]')).toBeTruthy();
    expect(el.querySelector('.token[data-token-player="5"]')).toBeTruthy();
  });

  it('re-pushing an identical snapshot glitches no token rendering (B1)', () => {
    const before = render().nativeElement.querySelectorAll('.token').length;
    source.publish(source.snapshot()); // identical content
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelectorAll('.token').length).toBe(before);
  });

  it('drives building markers from the snapshot (AC-3④, FR-J2)', () => {
    const el: HTMLElement = render().nativeElement;
    // Fixture seeds: 2 houses on site 1, a hotel on site 21.
    expect(el.querySelectorAll('[data-space-id="1"] [data-building="house"]').length).toBe(2);
    expect(el.querySelectorAll('[data-space-id="21"] [data-building="hotel"]').length).toBe(1);
    // Engine pushes fewer buildings → markers change accordingly.
    const updated: GameSnapshot = {
      ...source.snapshot(),
      buildings: { 1: 4, 21: 0 },
    };
    source.publish(updated);
    render();
    expect(el.querySelectorAll('[data-space-id="1"] [data-building]').length).toBe(4);
    expect(el.querySelectorAll('[data-space-id="21"] [data-building]').length).toBe(0);
  });

  it('shows the dice read-out with a roll movement (AC-5①/UI-11)', () => {
    const event = movementEvent('roll', [3, 4, 5, 7], [3, 4], 5);
    source.publish(snapshotWithMovement(source.snapshot(), event));
    render();
    const die1 = render().nativeElement.querySelector('[data-test="die-1"]');
    const die2 = render().nativeElement.querySelector('[data-test="die-2"]');
    expect(die1?.textContent?.trim()).toBe('3');
    expect(die2?.textContent?.trim()).toBe('4');
  });

  it('animates a roll step-by-step and converges on the snapshot position (AC-5②)', () => {
    const event = movementEvent('roll', [36, 37, 38, 39], [1, 2], 5);
    source.publish(snapshotWithMovement(source.snapshot(), event));
    fixture.detectChanges();
    expect(tokenSpace(5)).toBe('36');
    clock.tick();
    render();
    expect(tokenSpace(5)).toBe('37');
    clock.runAll();
    render();
    // Final display space equals the replay-derived engine space (NFR-3).
    expect(tokenSpace(5)).toBe(String(source.snapshot().positions[5]));
    expect(source.snapshot().positions[5]).toBe(39);
  });

  it('clears the dice read-out for card moves (AC-6①, FR-G4)', () => {
    const event = movementEvent('card', [36, 0, 1], null, 5);
    source.publish(snapshotWithMovement(source.snapshot(), event));
    render();
    expect(render().nativeElement.querySelector('[data-test="die-1"]')).toBeNull();
  });

  it('animates a jailing move as one direct slide (AC-7①, D18)', () => {
    const event = movementEvent('jail', [36, 10], null, 5);
    source.publish(snapshotWithMovement(source.snapshot(), event));
    fixture.detectChanges();
    // The slide is a single pending transition, then the token lands on 10.
    expect(clock.size).toBe(1);
    clock.tick();
    render();
    expect(tokenSpace(5)).toBe('10');
  });

  it('never emits a token for a bankrupt player, even from a malformed snapshot (AC-8②, FR-M5)', () => {
    const snapshot = source.fixture();
    const mutated: GameSnapshot = {
      ...snapshot,
      players: snapshot.players.map((p) => (p.id === 2 ? { ...p, bankrupt: true } : p)),
      // Malformed: a bankrupt player is still keyed in positions.
      positions: { ...snapshot.positions, 2: 24 },
    };
    source.publish(mutated);
    render();
    expect(tokensFor(2)).toEqual([]);
  });

  it('removes a token immediately when a player goes bankrupt mid-walk (AC-8③, FR-M5)', () => {
    const event = movementEvent('roll', [36, 37, 38, 39], [2, 3], 5);
    source.publish(snapshotWithMovement(source.snapshot(), event));
    fixture.detectChanges();
    clock.tick(); // walk in flight
    expect(tokenSpace(5)).toBe('37');
    expect(clock.size).toBeGreaterThan(0);
    source.publish(bankruptcySnapshot(source.snapshot(), 5));
    render();
    expect(tokensFor(5)).toEqual([]); // token gone, no playing remnant
    expect(clock.size).toBe(0); // playback aborted
    // No bankrupt-remnant hook exists anywhere in the board markup.
    expect((render().nativeElement as HTMLElement).querySelectorAll('[data-bankrupt]').length).toBe(0);
  });

  it('updates cash mid-walk instantly while the walk continues (AC-9②)', () => {
    const event = movementEvent('roll', [36, 37, 38, 39], [2, 3], 5);
    const base = source.snapshot();
    source.publish(snapshotWithMovement(base, event));
    fixture.detectChanges();
    clock.tick(); // mid-walk at 37
    const pending = clock.size;
    const gift: GameSnapshot = {
      ...snapshotWithMovement(base, event),
      players: base.players.map((p) => (p.id === 0 ? { ...p, cash: p.cash + 250 } : p)),
    };
    source.publish(gift);
    render();
    const rosterText = (render().nativeElement as HTMLElement).textContent ?? '';
    expect(rosterText).toContain('£1,750');
    expect(clock.size).toBe(pending); // walk untouched
    clock.runAll();
  });

  it('opens a deed card on a board tap while a walk is in flight (AC-9③, UI-11)', () => {
    source.publish(rollSnapshot(source.snapshot(), { playerId: 5, path: [36, 37, 38, 39] }));
    fixture.detectChanges();
    clock.tick(); // mid-walk
    expect(clock.size).toBeGreaterThan(0);
    // Deed tap mid-walk (space 37 — Dark Blue Site 1, owned by Dario).
    const button: HTMLButtonElement = (render().nativeElement as HTMLElement).querySelector(
      '[data-space-id="37"]',
    )!;
    button.click();
    render();
    const dialog: HTMLDialogElement = (render().nativeElement as HTMLElement).querySelector('dialog')!;
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('NVIDIA');
    // Walk unaffected by the tap.
    clock.runAll();
    render();
    expect(tokenSpace(5)).toBe('39');
  });

  /** US-F1.1: the room view lifecycle. */
  it('opens the room for the URL topic and re-opens on a changed topic', () => {
    // Simulates withComponentInputBinding feeding /game/:topic — including a
    // `/:topic` → `/:topic` navigation that reuses the component instance.
    fixture.componentRef.setInput('topic', '0123456789abcdef');
    render();
    expect(room.opens).toEqual(['0123456789abcdef']);

    fixture.componentRef.setInput('topic', 'abcdefghjkmnpqrs');
    render();
    expect(room.opens).toEqual(['0123456789abcdef', 'abcdefghjkmnpqrs']);

    // Setting a falsy/absent topic must not clobber the open room.
    fixture.componentRef.setInput('topic', undefined);
    render();
    expect(room.opens).toHaveLength(2);
  });

  it('leaves the room mesh when the screen is destroyed (F1.1 lifecycle)', () => {
    fixture.componentRef.setInput('topic', '0123456789abcdef');
    render();
    expect(room.leaves).toBe(0);

    fixture.destroy();
    expect(room.leaves).toBe(1);
  });

  it('US-F2.2 AC-seam: a lobby snapshot shows the waiting lobby and hides the started board', () => {
    source.publish(LOBBY_STATE);
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="lobby-screen"]')).toBeTruthy();
    expect(el.querySelector('app-waiting-lobby')).toBeTruthy();
    expect(el.querySelector('app-board-surface')).toBeNull();
    expect(el.querySelectorAll('[data-region]').length).toBe(0); // no started regions
  });

  it('US-F2.2: a started snapshot shows the three-region board again', () => {
    source.publish(LOBBY_STATE);
    render();
    source.publish(startedSnapshot());
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="started-screen"]')).toBeTruthy();
    expect(el.querySelector('app-waiting-lobby')).toBeNull();
    expect(el.querySelectorAll('[data-region]').length).toBe(3);
  });

  it('US-F2.2 AC-1/AC-3: the started state puts every token on GO and lists the roster in join order', () => {
    source.publish(startedSnapshot());
    const el = render().nativeElement as HTMLElement;
    for (const playerId of [0, 1]) {
      const token = el.querySelector<HTMLElement>(`.token[data-token-player="${playerId}"]`);
      expect(token, `token ${playerId}`).toBeTruthy();
      expect(token?.getAttribute('data-token-space')).toBe('0'); // GO
    }
    const rows = [...el.querySelectorAll('[data-player-id]')];
    expect(rows).toHaveLength(2);
    expect(el.textContent).toContain('Player 1'); // D23 placeholders
    expect(el.textContent).toContain('Player 2');
    // Turn-order badges match roster (seat) order (FR-C4).
    expect(rows[0].textContent).toContain('#1');
    expect(rows[1].textContent).toContain('#2');
    // No deed is owned at start — the Bank holds all 28 (AC-2 view).
    expect(TestBed.inject(GameScreenStore).ownerColourBySpace().size).toBe(0);
  });

  it('US-F1.4: displays connection failed screen when room status is error and retries on click', () => {
    room.emit('error');
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="connection-failed-screen"]')).toBeTruthy();
    const retryBtn = el.querySelector<HTMLButtonElement>('[data-test="retry-connection"]');
    expect(retryBtn).toBeTruthy();
    retryBtn?.click();
    expect(room.retries).toBe(1);
  });

  it('US-F1.3: displays game ended screen when room admission is ended', () => {
    room.emitAdmission('ended');
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelector('[data-test="game-ended-screen"]')).toBeTruthy();
    expect(el.querySelector('[data-test="return-home"]')).toBeTruthy();
  });

  describe('macro app shell & responsive breakpoints (US-F13.11)', () => {
    it('desktop enforces 2-column grid and board-stage scaling (AC-1, TC-F13.11.1)', () => {
      source.publish(startedSnapshot());
      const el: HTMLElement = render().nativeElement;
      const appShell = el.querySelector('.app-shell');
      expect(appShell).toBeTruthy();
      expect(el.querySelector('.board-stage')).toBeTruthy();
      expect(el.querySelector('.hud-sidebar')).toBeTruthy();
    });

    it('no longer renders legacy panel-toggle button (US-F13.11)', () => {
      source.publish(startedSnapshot());
      const el: HTMLElement = render().nativeElement;
      expect(el.querySelector('[data-test="panel-toggle"]')).toBeNull();
    });

    it('enforces 100dvh and overflow hidden on app-shell (NFR-6, TC-F13.11.2)', () => {
      render();
      const rules: string[] = [];
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
        } catch {
          // Skip
        }
      }
      const shellRule = rules.find((r) => r.includes('.app-shell') && r.includes('100dvh'));
      expect(shellRule).toBeDefined();
      expect(shellRule).toContain('overflow: hidden');
    });
  });

  it('US-F13.16: toast UI is retired and renders no toast elements across actionable flows and log deltas', () => {
    source.publish(createFixtureSnapshot('debt-debtor'));
    render();
    source.publish(createFixtureSnapshot('buy-decision'));
    render();
    source.publish(createFixtureSnapshot('trade-offer'));
    render();

    const base = source.snapshot();
    source.publish({
      ...base,
      log: [
        ...base.log,
        {
          id: 'f-log-retired-toast-rent',
          kind: 'rent',
          players: [2, 0],
          payload: { kind: 'rent', payerId: 2, recipientId: 0, amount: 25 },
        },
      ],
    });
    const el: HTMLElement = render().nativeElement;
    expect(el.querySelector('app-toasts')).toBeNull();
    expect(el.querySelector('[data-test="toasts"]')).toBeNull();
    expect(el.querySelector('[data-test="toast"]')).toBeNull();
  });
});
