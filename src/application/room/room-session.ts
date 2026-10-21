import { createTopicFromBytes, parseTopic, TOPIC_BYTES, type Topic } from '../../domain/room/topic';
import { buildInvite, type Invite } from '../../domain/room/invite';
import type { PeerListener, RoomTransport, StatusListener, Unsubscribe } from './room-transport';
import type { RandomSource } from './random-source';

/**
 * Use case: the local player's room presence (US-F1.1). Create turns injected
 * randomness into a topic + invite without touching the network; open joins
 * the mesh for a URL topic; leave tears the presence down. Listener plumbing
 * just forwards to the transport so Presentation can stay port-only.
 */
export class RoomSession {
  private topic: Topic | null = null;

  constructor(
    private readonly transport: RoomTransport,
    private readonly random: RandomSource,
  ) {}

  /** Generates a fresh invite: 80-bit randomness → topic → canonical path. */
  create(): Invite {
    return buildInvite(createTopicFromBytes(this.random.bytes(TOPIC_BYTES)));
  }

  /**
   * Joins the mesh for a URL-borne topic. Idempotent for the current topic;
   * today any URL visitor joins as room opener — F1.2 refines into seats.
   *
   * @throws InvalidTopicError-like Error when `topic` is not a valid Topic.
   */
  open(topic: Topic): void {
    if (parseTopic(topic) === null) throw new Error(`invalid room topic: "${topic}"`);
    if (this.topic === topic) return;
    if (this.topic !== null) this.transport.leave();
    this.topic = topic;
    this.transport.join(topic);
  }

  /** Leaves the mesh (no-op when not in one). */
  leave(): void {
    if (this.topic === null) return;
    this.topic = null;
    this.transport.leave();
  }

  onStatus(listener: StatusListener): Unsubscribe {
    return this.transport.onStatus(listener);
  }

  onPeerJoin(listener: PeerListener): Unsubscribe {
    return this.transport.onPeerJoin(listener);
  }

  onPeerLeave(listener: PeerListener): Unsubscribe {
    return this.transport.onPeerLeave(listener);
  }
}
