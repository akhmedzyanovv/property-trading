import type { GameSnapshot, Outcome, TurnInfo } from '../game-snapshot';
import type { PlayerId } from '../player';
import { TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';

/**
 * US-F13.3 — binding state → available-controls mapping (UI-14, NFR-5).
 *
 * Pure, framework-free projection: the ONLY inputs are the engine snapshot and
 * the viewer's seat id. Presentation may not add, enable or suppress anything
 * the mapping does not emit (NFR-2: no client-side hidden state).
 *
 * Semantics per UI-14/D16:
 * - A control simply absent from the result is state-impossible → hidden.
 * - `disabled: true` controls stay visible and MUST render `reason` (an
 *   unavailable-but-applicable control is disabled with its reason).
 * - `status` is the waiting/blocking indicator line shown to this viewer.
 * - Player-name interpolations use snapshot names only; all text is plain
 *   paraphrase (NFR-7 — no trademarked rule prose).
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
  | 'trade'
  | 'mortgage-lift'
  | 'accept-trade'
  | 'reject-trade'
  | 'settlement'
  | 'insolvency'
  | 'accept-settlement'
  | 'reject-settlement'
  | 'counter-settlement'
  | 'winner-screen'
  | 'close-room';

/** One renderable control in the controls bar. */
export interface ControlView {
  readonly id: ControlId;
  readonly label: string;
  readonly disabled: boolean;
  /** Required when `disabled` (UI-14: reason visible); undefined when enabled. */
  readonly reason?: string;
}

/** Mapping output for one viewer. */
export interface ControlsView {
  readonly controls: readonly ControlView[];
  /** Waiting/blocking indicator text, or null (UI-14/D16). */
  readonly status: string | null;
}

const ALL: ReadonlySet<ControlId> = new Set<ControlId>([
  'roll', 'buy', 'decline-buy', 'bid', 'pass', 'pay-jail', 'use-goojf',
  'build-sell', 'trade', 'mortgage-lift', 'accept-trade', 'reject-trade',
  'settlement', 'insolvency', 'accept-settlement', 'reject-settlement',
  'counter-settlement', 'winner-screen', 'close-room',
]);

/** Small builder that hard-fails on unknown ids (keeps the table honest). */
function control(id: ControlId, label: string, reason?: string): ControlView {
  if (!ALL.has(id)) throw new Error(`Unknown control id: ${id}`);
  return { id, label, disabled: reason !== undefined, reason };
}

/** Deed price of a purchasable space, or null (non-deed spaces). */
function deedPriceOf(space: number): number | null {
  return TITLE_DEEDS[space as SpaceId]?.price ?? null;
}

/** Suspends the any-time family during open auctions (A2) / D13 debt. */
function suspensionReason(state: GameSnapshot): string | null {
  switch (state.flow?.kind) {
    case 'auction':
      return 'Auction in progress';
    case 'debt-resolution':
      return 'Debt resolution in progress';
    default:
      return null;
  }
}

/** Blocks the next roll while landing/auction/debt resolution is outstanding (FR-D5, D13). */
function rollBlockReason(state: GameSnapshot): string | null {
  switch (state.flow?.kind) {
    case 'buy-decision':
      return 'Landing not resolved yet';
    case 'auction':
      return 'Auction in progress';
    case 'debt-resolution':
      return 'Debt resolution in progress';
    default:
      return null;
  }
}

/**
 * Any-time family (UI-2, UI-3, D17, FR-I5): build (FR-J3), sell (FR-K1),
 * trade (FR-K5), mortgage/lift (FR-L1/L2 + D17). Usable during others' turns
 * and from jail; suspended during auctions (A2) and debt resolution (D13).
 * Build/Sell and Mortgage/Lift panels are authored by F8/F10 — until them the
 * controls stay visible-disabled so the whitelist shape is already truthful.
 * REMOVE-IN F8.2/F10.1 (deferred reasons below): once the panels land they
 * become mapping-normal any-time controls.
 */
function anyTimeControls(state: GameSnapshot, suspendedReason: string | null): ControlView[] {
  const result: ControlView[] = [
    control('build-sell', 'Build / Sell', suspendedReason ?? 'Building panel arrives with US-F8.2'),
    control('trade', 'Trade', suspendedReason ?? undefined),
    control('mortgage-lift', 'Mortgage / Lift', suspendedReason ?? 'Mortgage panel arrives with US-F10.1'),
  ];
  return result;
}

function nameOf(state: GameSnapshot, id: PlayerId): string {
  return state.players.find((p) => p.id === id)?.name ?? 'the player';
}

/** Row 13 (FR-M4): winner screen; only the winner may close the room. */
function outcomeControls(state: GameSnapshot, outcome: Outcome, me: PlayerId): ControlsView {
  const controls: ControlView[] = [
    control('winner-screen', 'Winner screen', 'Winner screen opens with US-F11.5'),
  ];
  let status: string | null = `${nameOf(state, outcome.winner)} has won the game`;
  if (me === outcome.winner) {
    controls.push(control('close-room', 'Close room'));
    status = 'You have won the game — close the room to end it.';
  }
  return { controls, status };
}

/** Rows 1, 4, 6, 7: styles of the active player's own turn. */
function awaitingRollControls(state: GameSnapshot, me: PlayerId, turn: TurnInfo): ControlsView {
  if (me === turn.player) {
    // Jailed turn start (UI-7, FR-I3): exactly Pay £50 / Use GOOJF / Roll.
    const mePlayer = state.players.find((p) => p.id === me);
    const jailed = mePlayer?.inJail ?? false;
    if (jailed) {
      const cards = mePlayer?.goojfCards ?? 0;
      const controls: ControlView[] = [
        // Pressing Pay *is* the £50 attempt: insufficient cash routes the
        // attempt into the debt machinery (F7 US-F7.5 pattern) — the control
        // itself is available whenever the £50 is owed, cash or not.
        control('pay-jail', 'Pay £50'),
      ];
      // Hidden while no GOOJF card is owned (FR-I3); never shown disabled.
      if (cards > 0) controls.push(control('use-goojf', 'Use GOOJF'));
      controls.push(control('roll', 'Roll'));
      return { controls: [...controls, ...anyTimeControls(state, null)], status: null };
    }
    const label = turn.doublesRollAgain ? 'Roll again' : 'Roll';
    return {
      controls: [control('roll', label), ...anyTimeControls(state, null)],
      status: null,
    };
  }
  // Row 12 / row 2 & 6 other-column: waiting indicator + any-time family.
  return {
    controls: anyTimeControls(state, null),
    status: `Waiting for ${nameOf(state, turn.player)}'s roll`,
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
    const status = isJailFine
      ? `${nameOf(state, player)} is fined £50 automatically — the final roll follows.`
      : `${nameOf(state, player)} lies here while the event resolves automatically.`;
    return { controls: anyTime(), status };
  }

  // Row 11: the turn ends automatically — no End-turn button (FR-D5, D16/5).
  if (turn !== null && turn.phase === 'turn-ended') {
    return {
      controls: anyTime(),
      status: `Turn ended — ${nameOf(state, turn.player)} passes the dice on.`,
    };
  }

  switch (flow?.kind) {
    // Row 2 (FR-E1): only Buy/Decline to the landing player; Decline → auction (D2).
    // "Buy (deed price, cash checked)": the mapping refuses the press when cash
    // cannot cover the deed price — the dialog re-checks on submission (F4).
    case 'buy-decision': {
      if (me === flow.player) {
        const blocked = rollBlockReason(state) as string;
        const price = deedPriceOf(flow.space);
        const cash = state.players.find((p) => p.id === me)?.cash ?? 0;
        return {
          controls: [
            control(
              'buy',
              'Buy',
              price !== null && cash < price ? `Not enough cash for £${price}` : undefined,
            ),
            control('decline-buy', 'Decline'),
            control('roll', 'Roll', blocked),
            ...anyTime(),
          ],
          status: null,
        };
      }
      return {
        controls: anyTime(),
        status: `Waiting for ${nameOf(state, flow.player)} to decide the purchase`,
      };
    }

    // Row 3 (UI-1, A2, FR-D5): bidding slots in turn order; any-time suspended.
    // The blocked Roll is only offered to the turn holder — for everyone else
    // Roll is state-impossible and stays hidden (UI-14).
    case 'auction': {
      const slotName = nameOf(state, flow.slot);
      const turnPlayer = state.turn?.player ?? null;
      const controls: ControlView[] = [];
      if (turnPlayer === me) {
        controls.push(control('roll', 'Roll', 'Auction in progress'));
      }
      if (me === flow.slot) {
        const cash = state.players.find((p) => p.id === me)?.cash ?? 0;
        controls.unshift(
          control('bid', 'Bid', cash > flow.currentBid ? undefined : 'Bid would exceed your cash'),
          control('pass', 'Pass'),
        );
      } else if (flow.passed.includes(me)) {
        controls.unshift(
          control('bid', 'Bid', 'You passed this auction'),
          control('pass', 'Pass', 'You passed this auction'),
        );
      } else {
        controls.unshift(
          control('bid', 'Bid', `Waiting for ${slotName} to bid`),
          control('pass', 'Pass', `Waiting for ${slotName} to bid`),
        );
      }
      const status = `Auction in progress — next roll blocked (highest bid £${flow.currentBid})`;
      controls.push(...anyTime());
      return { controls, status };
    }

    // Row 9 (UI-5/UI-8, D13): participants keep dialog controls; all rolls blocked.
    case 'debt-resolution': {
      const meIsDebtor = me === flow.debtor;
      const meIsCreditor = me === flow.creditor;
      const controls: ControlView[] = [];
      if (meIsDebtor) {
        controls.push(control('settlement', 'Settlement'), control('insolvency', 'Insolvency'));
      } else if (meIsCreditor) {
        controls.push(
          control('accept-settlement', 'Accept'),
          control('reject-settlement', 'Reject'),
          control('counter-settlement', 'Counter'),
        );
      }
      if (turn !== null && me === turn.player) {
        controls.push(control('roll', 'Roll', 'Debt resolution in progress'));
      }
      // Any-time stays suspended for everyone; participants work in their dialog.
      controls.push(...anyTimeControls(state, 'Debt resolution in progress'));
      const status = meIsDebtor
        ? 'You owe a debt — propose a settlement or open the insolvency wizard.'
        : meIsCreditor
          ? `${nameOf(state, flow.debtor)} owes you — accept, reject or counter.`
          : 'Debt resolution in progress — next roll blocked';
      return { controls, status };
    }

    // Row 10 (UI-3): only the target answers; everyone else waits; any-time on.
    case 'trade-offer': {
      if (me === flow.to) {
        return {
          controls: [control('accept-trade', 'Accept'), control('reject-trade', 'Reject'), ...anyTime()],
          status: null,
        };
      }
      return {
        controls: anyTime(),
        status: `Waiting for ${nameOf(state, flow.to)} to answer ${nameOf(state, flow.from)}'s trade offer`,
      };
    }
  }

  if (turn !== null && turn.phase === 'awaiting-roll') {
    return awaitingRollControls(state, me, turn);
  }

  // US-F2.3 row 0: the opening roll-off is live — before any turn exists.
  // No any-time family here: nothing can be traded or built before the first
  // turn begins.
  const rollOff = state.rollOff;
  if (rollOff !== null) {
    const status =
      rollOff.round === 1
        ? 'Opening roll-off — roll two dice; the highest total takes the first turn.'
        : `Tie-break round ${rollOff.round} — only the tied players roll again; the highest total takes the first turn.`;
    const mine = rollOff.rolls[me];
    if (mine !== undefined) {
      // D16(4): already rolled — the control stays visible but disabled, with
      // the reason naming exactly who is still owed a roll.
      const waiting = rollOff.eligible
        .filter((seat) => rollOff.rolls[seat] === undefined)
        .map((seat) => nameOf(state, seat));
      return {
        controls: [
          control('roll', 'Roll', `You rolled ${mine[0]} + ${mine[1]} — waiting for ${waiting.join(' and ')} to roll`),
        ],
        status,
      };
    }
    if (rollOff.eligible.includes(me)) {
      return {
        controls: [control('roll', rollOff.round === 1 ? 'Roll for first turn' : 'Roll for tie-break')],
        status,
      };
    }
    // Tie round: untied seats sit out (AC-2) — visible-disabled with the rule.
    return {
      controls: [control('roll', 'Roll for tie-break', 'Only the tied players roll again')],
      status,
    };
  }

  // Engine-unreachable defensive render: a started snapshot always carries an
  // active rollOff while the turn is undecided (US-F2.3), so this only covers
  // hand-built snapshots; an empty roster is the pre-start lobby (US-F2.2).
  return {
    controls: [],
    status: state.players.length > 0
      ? 'Waiting for the opening roll-off'
      : 'Waiting for the game to begin',
  };
}
