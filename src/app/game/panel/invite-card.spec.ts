import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { INVITE_HANDOFF, ROOM_SESSION } from '../../core/room/room.token';
import type { InviteHandoff } from '../../../application/room/invite-handoff';
import type {
  RoomStatus,
  StatusListener,
  Unsubscribe,
} from '../../../application/room/room-transport';
import { InviteCard } from './invite-card';

const TOPIC = '0123456789abcdef';
const TEST_URL = `https://test.example/game/${TOPIC}`;

/** Fake session: records opens and lets specs push status/peer events. */
class FakeRoomSession {
  opens: string[] = [];
  private readonly statusListeners = new Set<StatusListener>();
  private readonly joinListeners = new Set<(peerId: string) => void>();
  private readonly leaveListeners = new Set<(peerId: string) => void>();

  open(topic: string): void {
    this.opens.push(topic);
  }

  leave(): void {
    /* lifecycle asserted in RoomSession's own spec */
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

  beforeEach(async (): Promise<void> => {
    session = new FakeRoomSession();
    handoff = {
      ...BASE_HANDOFF,
      share: vi.fn(BASE_HANDOFF.share),
      copy: vi.fn(BASE_HANDOFF.copy),
    };
    await TestBed.configureTestingModule({
      imports: [InviteCard],
      providers: [
        { provide: ROOM_SESSION, useValue: session },
        { provide: INVITE_HANDOFF, useValue: handoff },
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

  it('counts remote peers, self excluded, on the status line (shown once >1)', async () => {
    await openRoom();

    session.emitJoin('p1');
    fixture.detectChanges();
    expect(el().querySelector('.invite__status')?.textContent).toContain('Room open');

    session.emitJoin('p2');
    session.emitJoin('p3');
    session.emitLeave('p2');
    fixture.detectChanges();
    expect(el().querySelector('.invite__status')?.textContent).toContain('2 players connected');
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
