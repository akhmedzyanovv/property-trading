import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WaitingLobby, START_GATE_REASON } from './waiting-lobby';
import {
  gameScreenProviders,
  SpyGameStart,
  StubRoomSession,
} from '../testing/game-screen.providers';
import type { Seat } from '../../../domain/room/seats';

/**
 * US-F2.2 — waiting lobby (Angular lane): live join-order seat list with
 * "You" badge, the D25 disabled-with-reason Start gate at 1 seat, the press
 * wiring to the GameStart port (exactly one start per press, D24), the AC-4
 * absence of any variant selection, and the D24 absence of an owner gate.
 */
describe('WaitingLobby (US-F2.2)', () => {
  let room: StubRoomSession;
  let gameStart: SpyGameStart;
  let fixture: ComponentFixture<WaitingLobby>;

  /** seat ledger builder: join order, self at the given seat (SELF_PEER_ID). */
  function ledger(count: number, selfAt = 0): Seat[] {
    return Array.from({ length: count }, (_, seat) => ({
      seat,
      peerId: seat === selfAt ? 'self' : `peer-${seat}`,
    }));
  }

  beforeEach(async () => {
    const harness = gameScreenProviders(undefined, undefined, undefined, 0, new SpyGameStart());
    gameStart = harness.gameStart as SpyGameStart;
    room = harness.room;
    await TestBed.configureTestingModule({
      imports: [WaitingLobby],
      providers: harness.providers,
    }).compileComponents();
    fixture = TestBed.createComponent(WaitingLobby);
  });

  function render(): void {
    fixture.detectChanges();
  }

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function rows(): HTMLElement[] {
    return [...el().querySelectorAll<HTMLElement>('.lobby__seat')];
  }

  function startButton(): HTMLButtonElement {
    const btn = el().querySelector('[data-test="start-game"]') as HTMLButtonElement;
    expect(btn, 'start button').toBeTruthy();
    return btn;
  }

  function reason(): string | null {
    return el().querySelector('[data-test="start-reason"]')?.textContent?.trim() ?? null;
  }

  it('renders the live join-order seat list: seat number, token mark, D23 name, You badge', () => {
    room.emitSeats(ledger(3));
    render();
    expect(rows()).toHaveLength(3);
    // Join order back-to-front: row per ledger entry in ledger order.
    expect(rows()[0].textContent).toContain('Turn 1');
    expect(rows()[1].textContent).toContain('Turn 2');
    expect(rows()[2].textContent).toContain('Turn 3');
    // Deterministic marks (A–C) and D23 placeholder names.
    expect(rows()[0].textContent).toContain('A');
    expect(rows()[0].textContent).toContain('Player 1');
    expect(rows()[2].textContent).toContain('C');
    expect(rows()[2].textContent).toContain('Player 3');
    // Self badge on the dedicated seat only.
    expect(rows()[0].querySelector('.lobby__you')).toBeTruthy();
    expect(rows()[1].querySelector('.lobby__you')).toBeNull();
  });

  it('keeps the seat list live: it grows as join emits arrive', () => {
    room.emitSeats(ledger(1));
    render();
    expect(rows()).toHaveLength(1);
    room.emitSeats(ledger(2, 1)); // the local peer joined last
    render();
    expect(rows()).toHaveLength(2);
    expect(rows()[1].querySelector('.lobby__you')).toBeTruthy();
  });

  it('at 1 seat: Start disabled with the exact D25 reason copy', () => {
    room.emitSeats(ledger(1));
    render();
    expect(startButton().disabled).toBe(true);
    expect(reason()).toBe(START_GATE_REASON);
    expect(START_GATE_REASON).toBe('Waiting for at least 2 players');
  });

  it('at 2 seats: Start enabled and every press submits exactly once (D24)', () => {
    room.emitSeats(ledger(2));
    render();
    expect(startButton().disabled).toBe(false);
    expect(reason()).toBeNull(); // no reason once enabled
    startButton().click();
    render();
    expect(gameStart.starts).toBe(1);
    startButton().click();
    expect(gameStart.starts).toBe(2); // each press is one start attempt
  });

  it('no variant selection exists anywhere in the lobby (AC-4, FR-A1/D1)', () => {
    room.emitSeats(ledger(4));
    render();
    expect(el().querySelectorAll('select')).toHaveLength(0);
    expect(el().querySelectorAll('[data-test="variant"]')).toHaveLength(0);
    expect(el().textContent?.toLowerCase() ?? '').not.toContain('short game');
    expect(el().textContent?.toLowerCase() ?? '').not.toContain('time limit');
  });

  it('no room-owner gate exists: Start renders enabled for any seated roster (D24)', () => {
    // Even with the local peer at a non-zero seat, the only gate is the count.
    room.emitSeats(ledger(2, 1));
    render();
    expect(startButton().disabled).toBe(false);
  });

  it('clicks with an empty room are prevented by the disabled gate', () => {
    render();
    expect(startButton().disabled).toBe(true);
    expect(gameStart.starts).toBe(0);
  });

  it('hides roster and start button when not admitted (D31, D32)', () => {
    room.emitSeats(ledger(2));
    room.emitAdmission('refused-started');
    render();

    expect(el().querySelector('.lobby__seats')).toBeNull();
    expect(el().querySelector('.lobby__start')).toBeNull();
    // Invite card is still rendered with refusal banner
    expect(el().querySelector('app-invite-card')).toBeTruthy();
  });

  it('pressing start initiates room.startGame() across peers', () => {
    room.emitSeats(ledger(2));
    render();
    startButton().click();
    expect(room.isGameStarted()).toBe(true);
    expect(gameStart.starts).toBe(1);
  });

  it('US-F1.3: renders abandoned room notice when no other peers are online', () => {
    room.emitSeats(ledger(1));
    render();
    expect(el().querySelector('[data-test="abandoned-notice"]')).toBeTruthy();

    room.emitSeats(ledger(2));
    render();
    expect(el().querySelector('[data-test="abandoned-notice"]')).toBeNull();
  });
});
