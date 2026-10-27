import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { createTopicFromBytes, TOPIC_BYTES } from '../../domain/room/topic';
import { RoomSession } from '../../application/room/room-session';
import type { RoomTransport } from '../../application/room/room-transport';
import { INVITE_HANDOFF, ROOM_SESSION } from '../core/room/room.token';
import type { InviteHandoff } from '../../application/room/invite-handoff';
import { RoomEntry } from './room-entry';

/** Fixed 80-bit pull: the domain encoder turns it into one known topic. */
const FAKE_BYTES = Uint8Array.of(0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x12, 0x34);
const EXPECTED_TOPIC = createTopicFromBytes(FAKE_BYTES);

/** Offline port-only fakes (adr-0002): no Infrastructure in component specs. */
const NOOP_TRANSPORT: RoomTransport = {
  selfPeerId: 'noop-self',
  join: () => undefined,
  retry: () => undefined,
  leave: () => undefined,
  createChannel: () => ({
    send: () => undefined,
    onMessage: () => () => undefined,
  }),
  onStatus: () => () => undefined,
  onPeerJoin: () => () => undefined,
  onPeerLeave: () => () => undefined,
};

const STUB_HANDOFF: InviteHandoff = {
  urlOf: (topic) => `https://test.example/game/${topic}`,
  canShare: () => false,
  share: async () => 'unsupported',
  copy: async () => 'unsupported',
};

describe('RoomEntry (US-F1.1)', () => {
  let fixture: ComponentFixture<RoomEntry>;
  let navigateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async (): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [RoomEntry],
      providers: [
        provideRouter([]),
        {
          provide: ROOM_SESSION,
          useValue: new RoomSession(NOOP_TRANSPORT, { bytes: (count) => {
            expect(count).toBe(TOPIC_BYTES);
            return FAKE_BYTES;
          } }),
        },
        { provide: INVITE_HANDOFF, useValue: STUB_HANDOFF },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(RoomEntry);
    fixture.detectChanges();
  });

  it('shows the neutral working title (NFR-7, D4)', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.entry__title')?.textContent).toContain('Property Trading');
  });

  it('creates a room: fresh topic, then navigates to /game/{topic}', (): void => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.entry__create')!.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/game', EXPECTED_TOPIC]);
  });

  it('does not join anything from the home screen (create is offline)', (): void => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.entry__create')!.click();

    // The RoomSession fake above only produces invites; nothing subscribed
    // to a transport exists on `/`. Lack of transport calls is asserted by
    // RoomSession's own spec (create never touches the transport).
    expect(navigateSpy).toHaveBeenCalledTimes(1);
  });
});
