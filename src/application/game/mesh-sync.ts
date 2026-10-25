import type { GameCommand } from '../../domain/game/commands';
import { stateHash } from '../../domain/game/state-hash';
import { isBetterClaim, nextSequencerPlayer, type SequencerClaim } from '../../domain/game/sequencer-claim';
import type { CancelTimer, TimerSource } from '../common/timer-source';
import type { MeshChannel, RoomTransport, Unsubscribe } from '../room/room-transport';
import type { RoomSession } from '../room/room-session';
import type { GameSession } from './game-session';

/** Messages exchanged on the game-mesh-sync channel (US-F12.1, US-F12.2). */
export type MeshSyncMessage =
  | {
      readonly type: 'heartbeat';
      readonly hash: string;
      readonly seq: number;
      readonly peerId: string;
    }
  | {
      readonly type: 'claim-sequencer';
      readonly seq: number;
      readonly hash: string;
      readonly playerId: number;
      readonly peerId: string;
    }
  | {
      readonly type: 'command-intent';
      readonly command: GameCommand;
    }
  | {
      readonly type: 'command-broadcast';
      readonly seq: number;
      readonly command: GameCommand;
    }
  | {
      readonly type: 'log-req';
      readonly fromSeq: number;
      readonly toSeq: number;
    }
  | {
      readonly type: 'log-res';
      readonly fromSeq: number;
      readonly toSeq: number;
      readonly commands: readonly GameCommand[];
    };

/**
 * US-F12.1 / US-F12.2: Mesh state consistency check with self-healing, sequenced command execution,
 * and automatic sequencer rotation on loss.
 *
 * Responsibilities:
 * - Sequencer role: Seat 0 initially; rotates clockwise upon loss to the next connected player.
 * - Command sequencing: Sequencer stamps monotonic `seq` and broadcasts commands.
 *   Non-sequencers send command intents to current sequencer.
 * - Heartbeat consistency: Periodically exchanges state hashes.
 * - Self-healing: Automatically detects log gaps and replays missing commands via log segments.
 * - Sequencer rotation (US-F12.2): On sequencer departure, successor announces claim for N+1.
 *   Collisions resolve deterministically by highest state hash then lowest player id (ADR-0001).
 * - Silent consistency posture (D33): Raced engine-rejected intents drop silently.
 *   Persistent unrepairable divergence transitions room to 'error' status without leaving.
 */
export class MeshSync {
  private seq = 0;
  private readonly remoteHashes = new Map<string, { hash: string; seq: number }>();
  private readonly channel: MeshChannel<MeshSyncMessage>;
  private readonly cancelHeartbeat: CancelTimer;
  private readonly cancelChannel: Unsubscribe;
  private readonly cancelPeerLeave: Unsubscribe;
  private readonly cancelSeats: Unsubscribe;

  private currentSequencerPeerId: string | null = null;
  private currentSequencerPlayerId = 0;
  private activeClaim: SequencerClaim | null = null;

  constructor(
    private readonly gameSession: GameSession,
    private readonly roomSession: RoomSession,
    private readonly transport: RoomTransport,
    private readonly timerSource: TimerSource,
    heartbeatIntervalMs = 1000,
  ) {
    this.channel = this.transport.createChannel<MeshSyncMessage>('game-mesh-sync');
    this.cancelChannel = this.channel.onMessage((msg, sender) => this.handleMessage(msg, sender));

    // Route all outgoing local command submissions through MeshSync
    this.gameSession.setCommandInterceptor((cmd) => this.dispatchCommand(cmd));

    this.cancelHeartbeat = this.timerSource.setInterval(
      () => this.onHeartbeatTick(),
      heartbeatIntervalMs,
    );

    this.cancelPeerLeave = this.roomSession.onPeerLeave((peerId) => this.handlePeerLeave(peerId));
    this.cancelSeats = this.roomSession.onSeats(() => this.syncInitialSequencer());
    this.syncInitialSequencer();
  }

  /** Current monotonic sequence number of executed commands. */
  get sequence(): number {
    return this.seq;
  }

  /** Tears down timers, subscriptions, and intercepts. */
  destroy(): void {
    this.cancelHeartbeat();
    this.cancelChannel();
    this.cancelPeerLeave();
    this.cancelSeats();
    this.gameSession.setCommandInterceptor(null);
  }

  /** The peerId of the current Sequencer. */
  getSequencerPeerId(): string | null {
    if (this.currentSequencerPeerId !== null) {
      return this.currentSequencerPeerId;
    }
    const seats = this.roomSession.seats();
    const seat0 = seats.find((s) => s.seat === 0);
    if (seat0) {
      this.currentSequencerPeerId = seat0.peerId;
      this.currentSequencerPlayerId = 0;
      return seat0.peerId;
    }
    return null;
  }

  /** True when the local peer is the current Sequencer. */
  isSequencer(): boolean {
    const sequencerId = this.getSequencerPeerId();
    return sequencerId !== null && sequencerId === this.roomSession.selfPeerId;
  }

  /** Routes a locally created command. */
  dispatchCommand(command: GameCommand): void {
    if (this.isSequencer()) {
      try {
        this.gameSession.apply(command);
        this.seq += 1;
        this.channel.send({
          type: 'command-broadcast',
          seq: this.seq,
          command,
        });
      } catch {
        // D33: Engine-rejected raced intents drop silently
      }
    } else {
      const sequencerId = this.getSequencerPeerId();
      if (sequencerId !== null) {
        this.channel.send(
          {
            type: 'command-intent',
            command,
          },
          sequencerId,
        );
      }
    }
  }

  /** Periodic heartbeat execution: broadcasts local state hash. */
  onHeartbeatTick(): void {
    const hash = stateHash(this.gameSession.snapshot());
    this.channel.send({
      type: 'heartbeat',
      hash,
      seq: this.seq,
      peerId: this.roomSession.selfPeerId,
    });
  }

  private syncInitialSequencer(): void {
    if (!this.roomSession.isGameStarted() || this.currentSequencerPeerId === null) {
      const seat0 = this.roomSession.seats().find((s) => s.seat === 0);
      if (seat0) {
        this.currentSequencerPeerId = seat0.peerId;
        this.currentSequencerPlayerId = 0;
      }
    }
  }

  private handlePeerLeave(departedPeerId: string): void {
    if (departedPeerId !== this.getSequencerPeerId()) {
      return;
    }

    this.activeClaim = null;
    const departedPlayerId = this.currentSequencerPlayerId;
    const connectedSeats = this.roomSession.seats();
    const connectedPlayerIds = connectedSeats.map((s) => s.seat);
    const totalPlayers =
      this.gameSession.snapshot().players.length || connectedPlayerIds.length + 1;

    const nextPlayer = nextSequencerPlayer(departedPlayerId, connectedPlayerIds, totalPlayers);
    if (nextPlayer === null) {
      this.currentSequencerPeerId = null;
      return;
    }

    const mySeat = connectedSeats.find((s) => s.peerId === this.roomSession.selfPeerId);
    if (mySeat !== undefined && mySeat.seat === nextPlayer) {
      const claim: SequencerClaim = {
        seq: this.seq + 1,
        hash: stateHash(this.gameSession.snapshot()),
        playerId: mySeat.seat,
        peerId: this.roomSession.selfPeerId,
      };
      this.activeClaim = claim;
      this.currentSequencerPeerId = claim.peerId;
      this.currentSequencerPlayerId = claim.playerId;
      this.channel.send({
        type: 'claim-sequencer',
        seq: claim.seq,
        hash: claim.hash,
        playerId: claim.playerId,
        peerId: claim.peerId,
      });
    } else {
      const successorSeat = connectedSeats.find((s) => s.seat === nextPlayer);
      this.currentSequencerPlayerId = nextPlayer;
      this.currentSequencerPeerId = successorSeat ? successorSeat.peerId : null;
    }
  }

  private handleMessage(msg: MeshSyncMessage, sender: string): void {
    if (sender === this.roomSession.selfPeerId) return;

    switch (msg.type) {
      case 'claim-sequencer': {
        const candidateClaim: SequencerClaim = {
          seq: msg.seq,
          hash: msg.hash,
          playerId: msg.playerId,
          peerId: msg.peerId,
        };
        if (this.activeClaim === null || isBetterClaim(candidateClaim, this.activeClaim)) {
          this.activeClaim = candidateClaim;
          this.currentSequencerPeerId = candidateClaim.peerId;
          this.currentSequencerPlayerId = candidateClaim.playerId;
        }
        break;
      }

      case 'command-intent': {
        if (!this.isSequencer()) return;
        try {
          this.gameSession.apply(msg.command);
          this.seq += 1;
          this.channel.send({
            type: 'command-broadcast',
            seq: this.seq,
            command: msg.command,
          });
        } catch {
          // D33: Engine-rejected raced intents drop silently
        }
        break;
      }

      case 'command-broadcast': {
        if (msg.seq === this.seq + 1) {
          try {
            this.gameSession.apply(msg.command);
            this.seq = msg.seq;
          } catch {
            this.reportDivergence();
          }
        } else if (msg.seq > this.seq + 1) {
          // Local replica is behind; request missing segment
          this.channel.send(
            {
              type: 'log-req',
              fromSeq: this.seq,
              toSeq: msg.seq,
            },
            sender,
          );
        }
        break;
      }

      case 'heartbeat': {
        this.remoteHashes.set(msg.peerId, { hash: msg.hash, seq: msg.seq });
        const localHash = stateHash(this.gameSession.snapshot());

        if (msg.seq === this.seq) {
          if (msg.hash !== localHash) {
            // Divergence at the same sequence: unrepairable
            this.reportDivergence();
          }
        } else if (msg.seq > this.seq) {
          // Peer is ahead; request missing segment
          this.channel.send(
            {
              type: 'log-req',
              fromSeq: this.seq,
              toSeq: msg.seq,
            },
            msg.peerId,
          );
        }
        break;
      }

      case 'log-req': {
        const commands = this.gameSession.commands();
        const slice = commands.slice(msg.fromSeq, msg.toSeq);
        this.channel.send(
          {
            type: 'log-res',
            fromSeq: msg.fromSeq,
            toSeq: msg.toSeq,
            commands: slice,
          },
          sender,
        );
        break;
      }

      case 'log-res': {
        if (msg.fromSeq === this.seq) {
          if (msg.commands.length < msg.toSeq - msg.fromSeq) {
            this.reportDivergence();
            return;
          }
          try {
            for (const cmd of msg.commands) {
              this.gameSession.apply(cmd);
              this.seq += 1;
            }
            const currentHash = stateHash(this.gameSession.snapshot());
            const remote = this.remoteHashes.get(sender);
            if (remote !== undefined && remote.seq === this.seq && currentHash !== remote.hash) {
              this.reportDivergence();
            }
          } catch {
            this.reportDivergence();
          }
        }
        break;
      }
    }
  }

  private reportDivergence(): void {
    // D33: Unrepairable divergence surfaces as connection failure without auto-leave
    this.roomSession.reportError();
  }
}
