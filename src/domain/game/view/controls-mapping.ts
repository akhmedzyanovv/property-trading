import type { GameSnapshot, Outcome, TurnInfo } from '../game-snapshot';
import type { PlayerId } from '../player';
import { TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import { canDeclareBankruptcy } from '../debt/insolvency-rules';

/**
 * US-F13.3 — binding state → available-controls mapping (UI-14, NFR-5).
 * US-F15.1 / ADR-0004: prose-free domain read model emitting structured
 * ReasonView and StatusView without hardcoded UI strings.
 *
 * Pure, framework-free projection: the ONLY inputs are the engine snapshot and
 * the viewer's seat id. Presentation may not add, enable or suppress anything
 * the mapping does not emit (NFR-2: no client-side hidden state).
 */

/** Stable control ids; ControlsBar owns the press behaviour for each. */
export type ControlId =
  | 'roll'
  | 'buy'
  | 'decline-buy'
  | 'bid'
  | 'pass'
  | 'pay-jail'
  | 'use-goojf'
  | 'build-sell'
  | 'build'
  | 'sell'
  | 'trade'
  | 'mortgage-lift'
  | 'mortgage'
  | 'lift-mortgage'
  | 'accept-trade'
  | 'reject-trade'
  | 'settlement'
  | 'insolvency'
  | 'declare-bankruptcy'
  | 'accept-settlement'
  | 'reject-settlement'
  | 'counter-settlement'
  | 'pay-debt'
  | 'winner-screen'
  | 'close-room';

export type ReasonCode =
  | 'auction-in-progress'
  | 'debt-resolution-in-progress'
  | 'landing-not-resolved'
  | 'building-panel-deferred'
  | 'mortgage-panel-deferred'
  | 'winner-screen-deferred'
  | 'not-enough-cash'
  | 'bid-exceeds-cash'
  | 'auction-passed'
  | 'auction-waiting-slot'
  | 'roll-off-already-rolled'
  | 'roll-off-tied-only'
  | 'buildings-must-be-liquidated'
  | 'not-insolvent';

export interface ReasonView {
  readonly code: ReasonCode;
  readonly params?: Readonly<Record<string, string | number>>;
}

export type StatusCode =
  | 'winner-other'
  | 'winner-self'
  | 'auto-resolving-fine'
  | 'auto-resolving-event'
  | 'turn-ended'
  | 'waiting-purchase-decision'
  | 'auction-highest-bid'
  | 'debt-debtor'
  | 'debt-creditor'
  | 'debt-other'
  | 'trade-waiting'
  | 'waiting-turn-roll'
  | 'opening-roll-off'
  | 'tie-break-round'
  | 'waiting-opening-roll-off'
  | 'waiting-game-begin';

export interface StatusView {
  readonly code: StatusCode;
  readonly params?: Readonly<Record<string, string | number>>;
}

/** One renderable control in the controls bar (no prose; labels mapped in presentation). */
export interface ControlView {
  readonly id: ControlId;
  readonly disabled: boolean;
  /** Required when `disabled` (UI-14: reason visible); undefined when enabled. */
  readonly reason?: ReasonView;
}

/** Mapping output for one viewer. */
export interface ControlsView {
  readonly controls: readonly ControlView[];
  /** Structured waiting/blocking indicator, or null (UI-14/D16). */
  readonly status: StatusView | null;
}

const ALL: ReadonlySet<ControlId> = new Set<ControlId>([
  'roll', 'buy', 'decline-buy', 'bid', 'pass', 'pay-jail', 'use-goojf',
  'build-sell', 'build', 'sell', 'trade', 'mortgage-lift', 'mortgage', 'lift-mortgage',
  'accept-trade', 'reject-trade',
  'settlement', 'insolvency', 'declare-bankruptcy', 'accept-settlement', 'reject-settlement',
  'counter-settlement', 'pay-debt', 'winner-screen', 'close-room',
]);

/** Small builder that hard-fails on unknown ids (keeps the table honest). */
function control(id: ControlId, reason?: ReasonView): ControlView {
  if (!ALL.has(id)) throw new Error(`Unknown control id: ${id}`);
  return { id, disabled: reason !== undefined, reason };
}

/** Deed price of a purchasable space, or null (non-deed spaces). */
function deedPriceOf(space: number): number | null {
  return TITLE_DEEDS[space as SpaceId]?.price ?? null;
}

/** The fixed £50 jail fine (US-F7.4/D35): the pay-exit control's price. */
const JAIL_FINE = 50;

/** Suspends the any-time family during open auctions (A2) / D13 debt. */
function suspensionReason(state: GameSnapshot): ReasonView | null {
  switch (state.flow?.kind) {
    case 'auction':
      return { code: 'auction-in-progress' };
    case 'debt-resolution':
      return { code: 'debt-resolution-in-progress' };
    default:
      return null;
  }
}

/** Blocks the next roll while landing/auction/debt resolution is outstanding (FR-D5, D13). */
function rollBlockReason(state: GameSnapshot): ReasonView | null {
  if (state.activeCard !== null) {
    return { code: 'landing-not-resolved' };
  }
  switch (state.flow?.kind) {
    case 'buy-decision':
      return { code: 'landing-not-resolved' };
    case 'auction':
      return { code: 'auction-in-progress' };
    case 'debt-resolution':
      return { code: 'debt-resolution-in-progress' };
    default:
      return null;
  }
}

/**
 * Any-time family (UI-2, UI-3, D17, FR-I5): build (FR-J3), sell (FR-K1),
 * trade (FR-K5), mortgage/lift (FR-L1/L2 + D17). Usable during others' turns
 * and from jail; suspended during auctions (A2) and debt resolution (D13).
 */
function anyTimeControls(state: GameSnapshot, suspendedReason: ReasonView | null): ControlView[] {
  const result: ControlView[] = [
    control('build-sell', suspendedReason ?? undefined),
    control('trade', suspendedReason ?? undefined),
    control('mortgage-lift', suspendedReason ?? undefined),
  ];
  return result;
}

function nameOf(state: GameSnapshot, id: PlayerId): string {
  return state.players.find((p) => p.id === id)?.name ?? 'the player';
}

/** Row 13 (FR-M4): winner screen; only the winner may close the room. */
function outcomeControls(state: GameSnapshot, outcome: Outcome, me: PlayerId): ControlsView {
  const controls: ControlView[] = [
    control('winner-screen', { code: 'winner-screen-deferred' }),
  ];
  let status: StatusView = {
    code: 'winner-other',
    params: { name: nameOf(state, outcome.winner) },
  };
  if (me === outcome.winner) {
    controls.push(control('close-room'));
    status = { code: 'winner-self' };
  }
  return { controls, status };
}

/** Rows 1, 4, 6, 7: styles of the active player's own turn. */
function awaitingRollControls(state: GameSnapshot, me: PlayerId, turn: TurnInfo): ControlsView {
  if (me === turn.player) {
    const blocked = rollBlockReason(state);
    // Jailed turn start (UI-7, FR-I3): exactly Pay £50 / Use GOOJF / Roll.
    const mePlayer = state.players.find((p) => p.id === me);
    const jailed = mePlayer?.inJail ?? false;
    if (jailed) {
      const cards = mePlayer?.goojfCards ?? 0;
      const cash = mePlayer?.cash ?? 0;
      // D35 (US-F7.4 AC-6): the pay exit never leads a cash-poor player into
      // debt — when cash < the £50 fine the control renders disabled with the
      // same not-enough-cash reason the Buy control uses (UI-14). The engine
      // keeps its release-then-escalate guard in `applyPayJailFine` purely as
      // defense-in-depth.
      const controls: ControlView[] = [
        control(
          'pay-jail',
          cash < JAIL_FINE
            ? { code: 'not-enough-cash', params: { amount: JAIL_FINE } }
            : undefined,
        ),
      ];
      // Hidden while no GOOJF card is owned (FR-I3); never shown disabled.
      if (cards > 0) controls.push(control('use-goojf'));
      controls.push(control('roll', blocked ?? undefined));
      return { controls: [...controls, ...anyTimeControls(state, null)], status: null };
    }
    return {
      controls: [control('roll', blocked ?? undefined), ...anyTimeControls(state, null)],
      status: null,
    };
  }
  // Row 12 / row 2 & 6 other-column: waiting indicator + any-time family.
  return {
    controls: anyTimeControls(state, null),
    status: { code: 'waiting-turn-roll', params: { name: nameOf(state, turn.player) } },
  };
}

/**
 * The controls mapping. `me` is the viewer's seat id (presentation-provided
 * identity; the snapshot itself stays identity-free).
 */
export function deriveControls(state: GameSnapshot, me: PlayerId): ControlsView {
  if (state.outcome) return outcomeControls(state, state.outcome, me);

  const flow = state.flow;
  const anyTime = () => anyTimeControls(state, suspensionReason(state));

  // Row 5/8-like auto-resolving events: nothing for the turn player, log + toast show it.
  const turn = state.turn;
  if (turn !== null && turn.phase === 'auto-resolving') {
    const player = turn.player;
    const isJailFine = state.players.find((p) => p.id === player)?.inJail ?? false;
    const status: StatusView = isJailFine
      ? { code: 'auto-resolving-fine', params: { name: nameOf(state, player) } }
      : { code: 'auto-resolving-event', params: { name: nameOf(state, player) } };
    return { controls: anyTime(), status };
  }

  // Row 11: the turn ends automatically — no End-turn button (FR-D5, D16/5).
  if (turn !== null && turn.phase === 'turn-ended') {
    return {
      controls: anyTime(),
      status: { code: 'turn-ended', params: { name: nameOf(state, turn.player) } },
    };
  }

  switch (flow?.kind) {
    // Row 2 (FR-E1): only Buy/Decline to the landing player; Decline → auction (D2).
    case 'buy-decision': {
      if (me === flow.player) {
        const blocked = rollBlockReason(state) as ReasonView;
        const price = deedPriceOf(flow.space);
        const cash = state.players.find((p) => p.id === me)?.cash ?? 0;
        return {
          controls: [
            control(
              'buy',
              price !== null && cash < price
                ? { code: 'not-enough-cash', params: { amount: price } }
                : undefined,
            ),
            control('decline-buy'),
            control('roll', blocked),
            ...anyTime(),
          ],
          status: null,
        };
      }
      return {
        controls: anyTime(),
        status: {
          code: 'waiting-purchase-decision',
          params: { name: nameOf(state, flow.player) },
        },
      };
    }

    // Row 3 (UI-1, A2, FR-D5): bidding slots in turn order; any-time suspended.
    case 'auction': {
      const slotName = nameOf(state, flow.slot);
      const turnPlayer = state.turn?.player ?? null;
      const controls: ControlView[] = [];
      if (turnPlayer === me) {
        controls.push(control('roll', { code: 'auction-in-progress' }));
      }
      if (me === flow.slot) {
        const cash = state.players.find((p) => p.id === me)?.cash ?? 0;
        const minBid =
          flow.cause === 'stock-shortage' && flow.currentBid === 0
            ? (flow.floor ?? 50)
            : flow.currentBid + 1;
        controls.unshift(
          control('bid', cash >= minBid ? undefined : { code: 'bid-exceeds-cash' }),
          control('pass'),
        );
      } else if (flow.passed.includes(me)) {
        controls.unshift(
          control('bid', { code: 'auction-passed' }),
          control('pass', { code: 'auction-passed' }),
        );
      } else {
        controls.unshift(
          control('bid', { code: 'auction-waiting-slot', params: { name: slotName } }),
          control('pass', { code: 'auction-waiting-slot', params: { name: slotName } }),
        );
      }
      const status: StatusView = {
        code: 'auction-highest-bid',
        params: { amount: flow.currentBid },
      };
      controls.push(...anyTime());
      return { controls, status };
    }

    // Row 9 (UI-5/UI-8, D13): participants keep dialog controls; all rolls blocked.
    case 'debt-resolution': {
      const meIsDebtor = me === flow.debtor;
      const meIsCreditor = me === flow.creditor;
      const controls: ControlView[] = [];
      if (meIsDebtor) {
        controls.push(control('settlement'), control('insolvency'));
        const check = canDeclareBankruptcy(state, me);
        controls.push(
          control(
            'declare-bankruptcy',
            check.allowed ? undefined : { code: check.reason as ReasonCode },
          ),
        );
      } else if (meIsCreditor) {
        controls.push(
          control('accept-settlement'),
          control('reject-settlement'),
          control('counter-settlement'),
        );
      }
      if (turn !== null && me === turn.player) {
        controls.push(control('roll', { code: 'debt-resolution-in-progress' }));
      }
      // Trade stays suspended; build-sell and mortgage-lift remain accessible to raise cash (TC-F11.1.2)
      controls.push(
        control('build-sell'),
        control('trade', { code: 'debt-resolution-in-progress' }),
        control('mortgage-lift'),
      );
      const status: StatusView = meIsDebtor
        ? { code: 'debt-debtor' }
        : meIsCreditor
          ? { code: 'debt-creditor', params: { name: nameOf(state, flow.debtor) } }
          : { code: 'debt-other' };
      return { controls, status };
    }

    // Row 10 (UI-3): only the target answers; everyone else waits; any-time on.
    case 'trade-offer': {
      if (flow.stage === 'awaiting-confirmation') {
        if (me === flow.from) {
          return {
            controls: [control('accept-trade'), control('reject-trade'), ...anyTime()],
            status: null,
          };
        }
        return {
          controls: anyTime(),
          status: {
            code: 'trade-waiting',
            params: { to: nameOf(state, flow.to), from: nameOf(state, flow.from) },
          },
        };
      }
      if (me === flow.to) {
        return {
          controls: [control('accept-trade'), control('reject-trade'), ...anyTime()],
          status: null,
        };
      }
      return {
        controls: anyTime(),
        status: {
          code: 'trade-waiting',
          params: { to: nameOf(state, flow.to), from: nameOf(state, flow.from) },
        },
      };
    }
  }

  if (turn !== null && turn.phase === 'awaiting-roll') {
    return awaitingRollControls(state, me, turn);
  }

  // US-F2.3 row 0: the opening roll-off is live — before any turn exists.
  const rollOff = state.rollOff;
  if (rollOff !== null) {
    const status: StatusView =
      rollOff.round === 1
        ? { code: 'opening-roll-off' }
        : { code: 'tie-break-round', params: { round: rollOff.round } };
    const mine = rollOff.rolls[me];
    if (mine !== undefined) {
      const waiting = rollOff.eligible
        .filter((seat) => rollOff.rolls[seat] === undefined)
        .map((seat) => nameOf(state, seat));
      return {
        controls: [
          control('roll', {
            code: 'roll-off-already-rolled',
            params: { a: mine[0], b: mine[1], waiting: waiting.join(' and ') },
          }),
        ],
        status,
      };
    }
    if (rollOff.eligible.includes(me)) {
      return {
        controls: [control('roll')],
        status,
      };
    }
    // Tie round: untied seats sit out (AC-2) — visible-disabled with the rule.
    return {
      controls: [control('roll', { code: 'roll-off-tied-only' })],
      status,
    };
  }

  // Defensive render: pre-start lobby or waiting opening roll-off.
  return {
    controls: [],
    status: state.players.length > 0
      ? { code: 'waiting-opening-roll-off' }
      : { code: 'waiting-game-begin' },
  };
}
