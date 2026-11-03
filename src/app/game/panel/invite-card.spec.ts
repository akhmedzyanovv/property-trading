import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, type WritableSignal } from '@angular/core';
import { vi } from 'vitest';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { INVITE_HANDOFF, ROOM_SESSION } from '../../core/room/room.token';
import { SELF_PEER_ID } from '../../../application/room/room-session';
import type { InviteHandoff } from '../../../application/room/invite-handoff';
import type { Admission } from '../../../application/room/room-session';
import type { Seat } from '../../../domain/room/seats';
import type {
  RoomStatus,
  StatusListener,
  Unsubscribe,
} from '../../../application/room/room-transport';
import { InviteCard } from './invite-card';

const TOPIC = '0123456789abcdef';
const TEST_URL = `https://test.example/game/${TOPIC}`;

/** Fake session: records opens and lets specs push status/peer/seat events. */
class FakeRoomSession {
  readonly selfPeerId = SELF_PEER_ID;
  opens: string[] = [];
  startGame(): void {
    void 0;
  }
  onGameStart(): Unsubscribe {
    return () => undefined;
  }
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();
  private readonly seatsListeners = new Set<(seats: readonly Seat[]) => void>();
  private readonly admissionListeners = new Set<(admission: Admission) => void>();

  open(topic: string): void {
    this.opens.push(topic);
  }

  leave(): void {
    /* lifecycle asserted in RoomSession's own spec */
  }

  seats(): readonly Seat[] {
    return [];
  }

  admission(): Admission {
    return 'admitted';
  }

  emitStatus(status: RoomStatus): void {
    for (const listener of this.statusListeners) listener(status);
  }

  emitJoin(peerId: string): void {
    for (const listener of this.joinListeners) listener(peerId);
  }

  emitLeave(peerId: string): void {
    for (const listener of this.leaveListeners) listener(peerId);
  }

  emitSeats(seats: readonly Seat[]): void {
    for (const listener of this.seatsListeners) listener(seats);
  }

  emitAdmission(admission: Admission): void {
    for (const listener of this.admissionListeners) listener(admission);
  }

  onStatus(listener: StatusListener): Unsubscribe {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onPeerJoin(listener: (peerId: string) => void): Unsubscribe {
    this.joinListeners.add(listener);
    return () => this.joinListeners.delete(listener);
  }

  onPeerLeave(listener: (peerId: string) => void): Unsubscribe {
    this.leaveListeners.add(listener);
    return () => this.leaveListeners.delete(listener);
  }

  onSeats(listener: (seats: readonly Seat[]) => void): Unsubscribe {
    this.seatsListeners.add(listener);
    return () => this.seatsListeners.delete(listener);
  }

  onAdmission(listener: (admission: Admission) => void): Unsubscribe {
    this.admissionListeners.add(listener);
    return () => this.admissionListeners.delete(listener);
  }
}

const BASE_HANDOFF = {
  urlOf: (): string => TEST_URL,
  canShare: (): boolean => true,
  share: async (): Promise<'shared'> => 'shared',
  copy: async (): Promise<'copied'> => 'copied',
};

describe('InviteCard (US-F1.1)', () => {
  let session: FakeRoomSession;
  let store: RoomSessionStore;
  let fixture: ComponentFixture<InviteCard>;
  let handoff: InviteHandoff;
  let fakeGameStore: { started: WritableSignal<boolean> };

  beforeEach(async (): Promise<void> => {
    session = new FakeRoomSession();
    handoff = {
      ...BASE_HANDOFF,
      share: vi.fn(BASE_HANDOFF.share),
      copy: vi.fn(BASE_HANDOFF.copy),
    };
    fakeGameStore = {
      started: signal(false),
    };
    await TestBed.configureTestingModule({
      imports: [InviteCard],
      providers: [
        { provide: ROOM_SESSION, useValue: session },
        { provide: INVITE_HANDOFF, useValue: handoff },
        { provide: GameScreenStore, useValue: fakeGameStore },
      ],
    }).compileComponents();
    store = TestBed.inject(RoomSessionStore);
    fixture = TestBed.createComponent(InviteCard);
    fixture.detectChanges();
  });

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  /** Drives store.open then the fake transport's 'open' status. */
  const openRoom = async (): Promise<void> => {
    store.open(TOPIC);
    session.emitStatus('open');
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('is hidden while no room session is active', () => {
    expect(el().querySelector('.invite')).toBeNull();
  });

  it('appears once the room opens: link, fixed share copy, status line', async () => {
    await openRoom();

    const link = el().querySelector<HTMLAnchorElement>('.invite__link');
    expect(link?.getAttribute('href')).toBe(TEST_URL);
    expect(link?.textContent).toContain(TEST_URL);
    expect(el().querySelector('.invite__sharecopy')?.textContent).toBe(
      `Join my Property Trading room: ${TEST_URL}`,
    );
    expect(el().querySelector('.invite__status')?.textContent).toContain(
      'Room open — share the link to invite players',
    );
    expect(session.opens).toEqual([TOPIC]);
  });

  it('offers the Share button when the browser can share', async () => {
    await openRoom();
    expect(el().querySelector('.invite__btn--primary')).not.toBeNull();
  });

  it('hides the Share button but keeps Copy when sharing is unsupported', async () => {
    await TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [InviteCard],
      providers: [
        { provide: ROOM_SESSION, useValue: new FakeRoomSession() },
        { provide: INVITE_HANDOFF, useValue: { ...BASE_HANDOFF, canShare: () => false } },
      ],
    }).compileComponents();
    TestBed.inject(RoomSessionStore).open(TOPIC);
    const fresh = TestBed.createComponent(InviteCard);
    fresh.detectChanges();

    const freshEl = fresh.nativeElement as HTMLElement;
    expect(freshEl.querySelector('.invite__btn--primary')).toBeNull();
    expect(freshEl.querySelector('.invite__btn')).not.toBeNull();
  });

  it('copies the invite URL and flips the button to the Copied feedback', async () => {
    await openRoom();
    const button = el().querySelector<HTMLButtonElement>('.invite__btn--copy')!;
    button.click();
    await vi.waitFor(() => expect(handoff.copy).toHaveBeenCalledWith(TEST_URL));
    fixture.detectChanges();
    expect(button.textContent).toContain('Copied');
  });

  it('shows seat fill from the ledger on the status line (self included)', async () => {
    await openRoom();

    // No seats yet: the sharing hint stays, no counter is printed.
    expect(el().querySelector('.invite__status')?.textContent).toContain(
      'Room open — share the link to invite players',
    );

    // Seat ledger is the single occupancy source (F-3): self included.
    session.emitSeats([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'p1' },
    ]);
    fixture.detectChanges();
    expect(el().querySelector('.invite__status')?.textContent).toContain(
      'Room open · 2 of 6 seats filled',
    );
    expect(el().querySelector('.invite__status')?.textContent).not.toContain('players connected');
    // Peer-count events alone no longer move the status line (no duelling counters).
    session.emitJoin('p2');
    fixture.detectChanges();
    expect(el().querySelector('.invite__status')?.textContent).toContain(
      '2 of 6 seats filled',
    );
  });

  it('marks the failure state when the join errors', async () => {
    store.open(TOPIC);
    session.emitStatus('error');
    fixture.detectChanges();
    expect(el().querySelector('.invite__status')?.textContent).toContain('Connection failed');
    expect(el().querySelector('.invite__dot')?.getAttribute('data-status')).toBe('error');
  });

  it('renders the failure state without link or actions when the topic is malformed', async () => {
    // store.open surfaces an invalid URL topic as 'error' with no invite URL.
    store.open('not-a-valid-topic');
    fixture.detectChanges();

    expect(el().querySelector('.invite')).not.toBeNull();
    expect(el().querySelector('.invite__link')).toBeNull();
    expect(el().querySelector('.invite__actions')).toBeNull();
    expect(el().querySelector('.invite__status')?.textContent).toContain('Connection failed');
    expect(session.opens).toEqual([]); // malformed topic never reaches the mesh
  });
});

describe('InviteCard seat strip (US-F1.2)', () => {
  let session: FakeRoomSession;
  let store: RoomSessionStore;
  let fixture: ComponentFixture<InviteCard>;

  beforeEach(async (): Promise<void> => {
    session = new FakeRoomSession();
    await TestBed.configureTestingModule({
      imports: [InviteCard],
      providers: [
        { provide: ROOM_SESSION, useValue: session },
        { provide: INVITE_HANDOFF, useValue: BASE_HANDOFF },
      ],
    }).compileComponents();
    store = TestBed.inject(RoomSessionStore);
    fixture = TestBed.createComponent(InviteCard);
    fixture.detectChanges();
  });

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  const openRoom = async (): Promise<void> => {
    store.open(TOPIC);
    session.emitStatus('open');
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const seatTexts = (): string[] =>
    Array.from(el().querySelectorAll('.invite__seat'), (li) => li.textContent?.trim() ?? '');

  it('renders seats in ledger order with self labelled', async () => {
    await openRoom();

    session.emitSeats([
      { seat: 0, peerId: SELF_PEER_ID },
      { seat: 1, peerId: 'aaaa1111bbbb2222' },
    ]);
    fixture.detectChanges();

    expect(seatTexts()).toEqual(['You (seat 1)', 'Seat 2 · peer ••2222']);
    // First entry is always the local seat ("You"), never a peer label.
    expect(seatTexts()[0]).toContain('You (seat 1)');
  });

  it('shows "6 of 6 seats filled" once the ledger reaches capacity', async () => {
    await openRoom();

    session.emitSeats([
      { seat: 0, peerId: SELF_PEER_ID },
      ...[1, 2, 3, 4, 5].map((seat) => ({ seat, peerId: `peer-${seat}-wxyz` })),
    ]);
    fixture.detectChanges();

    expect(el().querySelector('.invite__status')?.textContent).toContain('6 of 6 seats filled');
    expect(el().querySelectorAll('.invite__seat').length).toBe(6);
  });

  it('keeps the refused-full banner while the status falls back to idle after auto-leave', async () => {
    await openRoom();

    // The local peer could not be seated: sticky refused-full + auto-leave.
    session.emitAdmission('refused-full');
    session.emitSeats([]);
    session.emitStatus('idle');
    fixture.detectChanges();

    const banner = el().querySelector('.invite__refused');
    expect(banner?.textContent?.trim()).toBe(
      'This room is full — 6 players max. You left the room.',
    );
    expect(banner?.getAttribute('aria-live')).toBe('polite');
    // Banner persists while the idle state would otherwise hide the room line.
    expect(el().querySelector('.invite')).not.toBeNull();
  });

  it('renders the refused-started banner when admission is refused-started (D31)', async () => {
    await openRoom();

    session.emitAdmission('refused-started');
    session.emitSeats([]);
    session.emitStatus('idle');
    fixture.detectChanges();

    const banner = el().querySelector('.invite__refused');
    expect(banner?.textContent?.trim()).toBe(
      'This game has already started. You left the room.',
    );
  });

  it('shows no seat strip and no banner for a plain room open', async () => {
    await openRoom();
    expect(el().querySelector('.invite__seats')).toBeNull();
    expect(el().querySelector('.invite__refused')).toBeNull();
  });

  it('aligns margin, padding and border-radius with side panel cards', () => {
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
      } catch {
        // Skip cross-origin sheets
      }
    }
    const inviteRule = rules.find((r) => r.includes('.invite') && !r.includes('.invite__'));
    expect(inviteRule).toBeDefined();
    expect(inviteRule).toMatch(/margin:\s*0px|margin:\s*0;/);
    expect(inviteRule).toMatch(/padding:\s*0\.5rem;/);
    expect(inviteRule).toMatch(/border-radius:\s*10px;/);
    expect(inviteRule).not.toMatch(/margin:\s*0\.75rem/);
    expect(inviteRule).not.toMatch(/border-radius:\s*0\.5rem/);
  });
});

describe('compact invite share button during game (US-F13.7)', () => {
  let session: FakeRoomSession;
  let store: RoomSessionStore;
  let fixture: ComponentFixture<InviteCard>;
  let handoff: InviteHandoff;
  let fakeGameStore: { started: WritableSignal<boolean> };

  beforeEach(async (): Promise<void> => {
    session = new FakeRoomSession();
    handoff = {
      ...BASE_HANDOFF,
      share: vi.fn(BASE_HANDOFF.share),
      copy: vi.fn(BASE_HANDOFF.copy),
    };
    fakeGameStore = {
      started: signal(false),
    };
    await TestBed.configureTestingModule({
      imports: [InviteCard],
      providers: [
        { provide: ROOM_SESSION, useValue: session },
        { provide: INVITE_HANDOFF, useValue: handoff },
        { provide: GameScreenStore, useValue: fakeGameStore },
      ],
    }).compileComponents();
    store = TestBed.inject(RoomSessionStore);
    fixture = TestBed.createComponent(InviteCard);
    fixture.detectChanges();
  });

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  const openRoom = async (): Promise<void> => {
    store.open(TOPIC);
    session.emitStatus('open');
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('renders full invite card in lobby, hidden once game has started', async () => {
    await openRoom();
    expect(el().querySelector('.invite')).not.toBeNull();

    fakeGameStore.started.set(true);
    fixture.detectChanges();

    expect(el().querySelector('.invite')).toBeNull();
  });
});
