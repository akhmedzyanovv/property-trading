import type { ControlId } from '../../domain/game/view/controls-mapping';
import type { PlayerId } from '../../domain/game/player';
import type { GameSnapshot, PropertySettlementOffer, TradeItems, TradeMortgageOption } from '../../domain/game/game-snapshot';
import type { SpaceId } from '../../domain/board/space';
import type { GameCommand } from '../../domain/game/commands';
import { applyCommand } from '../../domain/game/apply-command';
import { createInitialGameState, LOBBY_STATE } from '../../domain/game/start/initial-state';
import type { StartRosterEntry } from '../../domain/game/start/roster';
import type { Topic } from '../../domain/room/topic';
import type { GameStateSource, Unsubscribe } from '../game-state-source';
import type { CommandSink } from '../command-sink';
import type { DiceSource } from './dice-source';

type SnapshotListener = (snapshot: GameSnapshot) => void;

/**
 * Use case: the local engine store for one game (US-F2.2/F2.3). Holds the
 * engine snapshot in a private signal-free field (RoomSession pattern: no
 * Angular/RxJS) and pushes it to listeners:
 * - Before `start()`, `snapshot()` is LOBBY_STATE (the pre-game list view).
 * - `start(roster, viewerId, topic)` derives the deterministic initial state
 *   (createInitialGameState: tokens/cash/seat-order/Bank) and pushes it
 *   synchronously to every listener. The roster is frozen into the state at
 *   start — D23 placeholder names stay what every peer sees until F12.1
 *   transports real names; any seated player may trigger start locally (D24).
 *   US-F2.4 (ADR-0005): start also records the topic-derived `deckSeeds`
 *   before the first turn — the deck order itself projects purely from the
 *   seeds and is never stored.
 * - `submit('roll')` (US-F2.3 roll-off, US-F3.1 turn rolls) reads two faces
 *   from the injected DiceSource, builds a RollCommand carrying its own dice
 *   (NFR-3/ADR-0001), applies it through the pure engine dispatcher, records
 *   it in `commands()` and pushes. The command list is the NFR-3 ledger:
 *   replaying it on any peer with `applyCommand` derives the identical state —
 *   roll-off decisions and turn movement alike. Rejected commands throw —
 *   nothing is silently dropped, and nothing is recorded for a command that
 *   did not apply. Other control ids stay honest throws until their stories
 *   land (F4/…).
 */
export class GameSession implements GameStateSource, CommandSink {
  private current: GameSnapshot = LOBBY_STATE;
  private readonly listeners = new Set<SnapshotListener>();
  private readonly applied: GameCommand[] = [];
  private started = false;
  /** The acting seat for local submissions; assigned at start (D24). */
  private viewerId: PlayerId | null = null;
  private commandInterceptor: ((command: GameCommand) => void) | null = null;

  constructor(private readonly diceSource: DiceSource) {}

  snapshot(): GameSnapshot {
    return this.current;
  }

  subscribe(listener: SnapshotListener): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The NFR-3 command ledger: the applied rolls in submission order (AC-3). */
  commands(): readonly GameCommand[] {
    return this.applied;
  }

  /** Configures an interceptor for outgoing command submissions (used by MeshSync). */
  setCommandInterceptor(interceptor: ((command: GameCommand) => void) | null): void {
    this.commandInterceptor = interceptor;
  }

  /**
   * Directly applies an engine-validated command to the current snapshot,
   * records it in the command log, and pushes the snapshot to listeners.
   */
  apply(command: GameCommand): void {
    const next = applyCommand(this.current, command);
    this.applied.push(command);
    this.current = next;
    for (const listener of this.listeners) listener(this.current);
  }

  /**
   * Starts the game with `roster` (ordered by seat / room join order) for the
   * viewer seat `viewerId`, folding the room `topic` into the recorded deck
   * seeds (US-F2.4/ADR-0005). Validates once, derives synchronously, pushes.
   *
   * @throws Error already started, the roster is outside FR-A1's 2–6 range,
   * the topic is malformed (InvalidTopicError via the seed derivation — a
   * game cannot start on a room it cannot derive), or `viewerId` is not a
   * roster seat (0 ≤ viewerId < players.length).
   */
  start(roster: readonly StartRosterEntry[], viewerId: PlayerId, topic: Topic): void {
    if (this.started) throw new Error('the game has already started');
    const initial = createInitialGameState(roster, topic);
    if (!Number.isInteger(viewerId) || viewerId < 0 || viewerId >= initial.players.length) {
      throw new Error(`viewer id ${viewerId} is not a started-game seat`);
    }
    this.current = initial;
    this.started = true;
    this.viewerId = viewerId;
    for (const listener of this.listeners) listener(this.current);
  }

  /**
   * US-F2.3/US-F3.1: 'roll' is the viewer seat's dice — the opening roll-off
   * roll while the roll-off is open, the F3.1 turn roll once it is decided
   * (the domain dispatcher picks the reducer from the snapshot). Dice come
   * from the port; the engine validates turn ownership and eligibility and
   * pushes the derived snapshot synchronously.
   *
   * @throws Error before start, for any control other than 'roll', and for
   * every engine guard (bad dice impossible via the port; roll-off:
   * ineligible/duplicate roller per applyRollOffRoll; turn roll: wrong seat,
   * wrong phase, jailed/bankrupt actor per applyTurnRoll).
   */
  submit(
    controlId: ControlId,
    payload?: {
      amount?: number;
      spaceId?: SpaceId;
      to?: PlayerId;
      offer?: TradeItems;
      request?: TradeItems;
      mortgageOption?: TradeMortgageOption;
      cash?: number;
      properties?: readonly PropertySettlementOffer[];
    },
  ): void {
    if (!this.started) {
      throw new Error(`command "${controlId}" cannot be submitted before the game starts`);
    }
    if (this.current.outcome !== null) {
      throw new Error(`cannot submit control "${controlId}": game has ended (FR-M4)`);
    }
    const me = this.viewerId; // assigned at start(); null-guarded for strict honesty
    if (me === null) {
      throw new Error('no viewer seat is set — command submission needs a started game');
    }

    let command: GameCommand;
    if (controlId === 'roll') {
      const dice = this.diceSource.rollPair();
      command = { kind: 'roll', playerId: me, dice };
    } else if (controlId === 'buy') {
      command = { kind: 'buy', playerId: me };
    } else if (controlId === 'decline-buy') {
      command = { kind: 'decline-buy', playerId: me };
    } else if (controlId === 'bid') {
      const amount = payload?.amount;
      if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 1) {
        throw new Error(`bid command requires a positive integer amount, got ${amount}`);
      }
      command = { kind: 'bid', playerId: me, amount };
    } else if (controlId === 'pass') {
      command = { kind: 'pass', playerId: me };
    } else if (controlId === 'use-goojf') {
      command = { kind: 'use-goojf', playerId: me };
    } else if (controlId === 'pay-jail') {
      command = { kind: 'pay-jail-fine', playerId: me };
    } else if (controlId === 'build') {
      const spaceId = payload?.spaceId;
      if (typeof spaceId !== 'number') {
        throw new Error(`build command requires a valid spaceId, got ${spaceId}`);
      }
      command = { kind: 'build', playerId: me, spaceId };
    } else if (controlId === 'sell') {
      const spaceId = payload?.spaceId;
      if (typeof spaceId !== 'number') {
        throw new Error(`sell command requires a valid spaceId, got ${spaceId}`);
      }
      command = { kind: 'sell', playerId: me, spaceId };
    } else if (controlId === 'mortgage') {
      const spaceId = payload?.spaceId;
      if (typeof spaceId !== 'number') {
        throw new Error(`mortgage command requires a valid spaceId, got ${spaceId}`);
      }
      command = { kind: 'mortgage', playerId: me, spaceId };
    } else if (controlId === 'lift-mortgage') {
      const spaceId = payload?.spaceId;
      if (typeof spaceId !== 'number') {
        throw new Error(`lift-mortgage command requires a valid spaceId, got ${spaceId}`);
      }
      command = { kind: 'lift-mortgage', playerId: me, spaceId };
    } else if (controlId === 'trade') {
      const to = payload?.to;
      const offer = payload?.offer;
      const request = payload?.request;
      if (to === undefined || !offer || !request) {
        throw new Error('trade command requires to, offer, and request payloads');
      }
      command = { kind: 'propose-trade', playerId: me, to, offered: offer, requested: request };
    } else if (controlId === 'accept-trade') {
      // US-F10.3/D39: the FR-L4 batch choice rides on the accept payload
      // (absent exactly when the traded deeds are mortgage-free for this
      // buyer); the domain guard refuses an undefined choice when one is due.
      const mortgageOption = payload?.mortgageOption;
      command = {
        kind: 'accept-trade',
        playerId: me,
        ...(mortgageOption !== undefined ? { mortgageOption } : {}),
      };
    } else if (controlId === 'reject-trade') {
      command = { kind: 'reject-trade', playerId: me };
    } else if (controlId === 'settlement') {
      const cash = payload?.cash ?? 0;
      const properties = payload?.properties ?? [];
      command = { kind: 'propose-settlement', playerId: me, cash, properties };
    } else if (controlId === 'counter-settlement') {
      const cash = payload?.cash ?? 0;
      const properties = payload?.properties ?? [];
      command = { kind: 'counter-settlement', playerId: me, cash, properties };
    } else if (controlId === 'accept-settlement') {
      command = { kind: 'accept-settlement', playerId: me };
    } else if (controlId === 'reject-settlement') {
      command = { kind: 'reject-settlement', playerId: me };
    } else if (controlId === 'pay-debt') {
      command = { kind: 'pay-debt', playerId: me };
    } else if (controlId === 'declare-bankruptcy') {
      command = { kind: 'declare-bankruptcy', playerId: me };
    } else {
      throw new Error(`command "${controlId}" is not implemented yet — it lands with its own story (F4/…)`);
    }

    if (this.commandInterceptor) {
      this.commandInterceptor(command);
    } else {
      this.apply(command);
    }
  }
}
