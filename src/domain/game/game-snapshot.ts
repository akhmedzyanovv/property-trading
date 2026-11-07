import type { SpaceId } from '../board/space';
import type { CardDeckId } from '../board/cards';
import type { PlayerId, PlayerState } from './player';
import type { LogEntry } from './log-entry';
import type { DecksState, ActiveCard } from './cards/deck-state';

export type { DecksState, ActiveCard } from './cards/deck-state';

/** The six situation flows that open as modal overlays (UI-1/FR-E1/UI-3/UI-5/UI-7/UI-8). */
export type SituationKind = 'auction' | 'buy-offer' | 'trade' | 'settlement' | 'jail' | 'insolvency';

/** FR-J2 building model, exactly as the engine persists it on Site halves. */
export type BuildingLevel = 0 | 1 | 2 | 3 | 4 | 'hotel'; // 'hotel' replaces the 4 houses

/** D18 pacing: walk the path (roll/card) or slide directly (jailing). */
export type MovementKind = 'roll' | 'card' | 'jail';

/** One engine-authored movement, replayed identically on every peer (UI-11/D18). */
export interface MovementEvent {
  /** Monotonic event id — dedupes re-pushed identical snapshots (heartbeats). */
  readonly id: string;
  readonly kind: MovementKind;
  readonly playerId: PlayerId;
  /**
   * Ordered traversal STARTING at the token's pre-move space.
   * kind 'roll'|'card': every traversed space in board order, ending at the destination.
   * kind 'jail' (D18): exactly [from, 10] — the renderer slides directly.
   */
  readonly path: readonly SpaceId[];
  /**
   * Both die faces when dice produced/informed the move (roll; third-doubles
   * jailing); null for card moves and corner/card jailing slides (FR-G4).
   */
  readonly dice: readonly [number, number] | null;
}

/** UI-14/D16 turn phases, derived by the engine read model (no client state, NFR-2). */
export type TurnPhase = 'awaiting-roll' | 'auto-resolving' | 'turn-ended';

/** Whose turn it is and what the engine is waiting for (FR-D1–D5, D16). */
export interface TurnInfo {
  readonly player: PlayerId;
  readonly phase: TurnPhase;
  /** True when this player rolled doubles and rolls again (FR-D2). */
  readonly doublesRollAgain: boolean;
  /** Consecutive-doubles counter (US-F3.2/F3.3 headroom): +1 on a doubles roll that grants the extra roll, reset to 0 whenever the turn rotates. */
  readonly doublesCount: number;
}

/**
 * Detailed pending situation flow, engine-authored (UI-1/FR-E1/UI-3/UI-5(UI-8)/UI-7).
 * This is the state the US-F13.3 controls mapping binds to; the six modal
 * overlay kinds are presentation projections of it (see app/game).
 */
export type ActiveFlow =
  /** FR-E1: buy decision pending for the landing player. */
  | { readonly kind: 'buy-decision'; readonly player: PlayerId; readonly space: SpaceId }
  /** UI-1 auction (decline FR-E2 / bankruptcy FR-M2 / stock shortage FR-J6). */
  | {
      readonly kind: 'auction';
      readonly space?: SpaceId;
      /** Current highest bidder; null if no bids placed yet. */
      readonly highBidder?: PlayerId | null;
      /** Whose bidding slot is active (turn order enforced, A2). */
      readonly slot: PlayerId;
      /** Players who already passed. */
      readonly passed: readonly PlayerId[];
      /** Current standing bid (£); 0 when the opening bid has not been made. */
      readonly currentBid: number;
      readonly cause: 'decline' | 'bankruptcy' | 'stock-shortage';
      readonly buildingType?: 'house' | 'hotel';
      readonly floor?: number;
      readonly remainingSpaces?: readonly SpaceId[];
    }
  /** UI-5/UI-8 escalated debt resolution — blocking per D13. */
  | DebtResolutionFlow
  /** UI-3 open trade offer awaiting counterparty response or initiator confirmation. */
  | TradeOfferFlow;

/** A single property offer with its agreed valuation in a debt settlement proposal. */
export interface PropertySettlementOffer {
  readonly spaceId: SpaceId;
  readonly valuation: number;
}

/** Active structured proposal in a debt settlement flow (FR-N1, FR-N2). */
export interface DebtProposal {
  readonly cash: number;
  readonly properties: readonly PropertySettlementOffer[];
  readonly proposedBy: PlayerId;
}

/** One pending mini-settlement obligation in a multi-player card queue (US-F6.3). */
export interface PendingObligation {
  readonly debtor: PlayerId;
  readonly creditor: PlayerId;
  readonly amount: number;
}

/** UI-5/UI-8 escalated debt resolution flow — blocking per D13. */
export interface DebtResolutionFlow {
  readonly kind: 'debt-resolution';
  readonly debtor: PlayerId;
  readonly creditor: PlayerId | 'bank';
  readonly amount: number;
  readonly rolledDoubles: boolean;
  readonly proposal?: DebtProposal | null;
  readonly spaceId?: SpaceId;
  readonly pendingQueue?: readonly PendingObligation[];
  /**
   * US-F7.5/D36: set only by the escalated jail auto-fine branch — the
   * destination space and dice total of the third roll whose landing may not
   * resolve until this fine debt settles (`conclude-debt-resolution` resumes
   * it). Optional and additive; canonicalization skips `undefined`, so the
   * state hash stays stable for every other debt flow (NFR-3).
   */
  readonly resumeLanding?: { readonly spaceId: SpaceId; readonly diceTotal: number };
}

/** Items swapped in a trade offer (US-F9.1). */
export interface TradeItems {
  readonly cash: number;
  readonly properties: readonly SpaceId[];
  readonly goojf: readonly CardDeckId[];
}

/** US-F10.3/D39 — one FR-L4 batch choice: (a) lift now or (b) keep mortgaged. */
export type TradeMortgageOption = 'lift-now' | 'keep-mortgaged';

/** Two-phase atomic trade offer flow (US-F9.1, AC-4, FR-K5). */
export interface TradeOfferFlow {
  readonly kind: 'trade-offer';
  readonly from: PlayerId;
  readonly to: PlayerId;
  readonly offered?: TradeItems;
  readonly requested?: TradeItems;
  readonly stage?: 'proposed' | 'awaiting-confirmation';
  /**
   * US-F10.3/D39: the FR-L4 batch choice the recipient (buyer of the offered
   * deeds) recorded at accept, replayed read-only to the initiator at confirm.
   */
  readonly offeredMortgageOption?: TradeMortgageOption;
  /**
   * US-F10.3/D41: the mortgaged deeds traded at accept time. At confirm the
   * recomputed set must still match, else the confirmation is refused as
   * `mortgage-state-changed`.
   */
  readonly mortgagedAtAccept?: readonly SpaceId[];
}

/** FR-M4: the game is over; replay/summary flows own the details. */
export interface Outcome {
  readonly winner: PlayerId;
}

/**
 * US-F2.3 opening roll-off state: who still owes a deciding 2d6 roll this
 * round and what has been recorded so far (NFR-3 — dice travel on the
 * command, so this only mirrors what commands already carried).
 */
export interface RollOffState {
  /** 1-based; round 1 = every seat rolls, later = the top-tied seats only. */
  readonly round: number;
  /** Seats allowed to roll this round (all seats in round 1, top ties after). */
  readonly eligible: readonly PlayerId[];
  /** Recorded (die, die) pairs per seat that already rolled this round. */
  readonly rolls: Readonly<Partial<Record<PlayerId, readonly [number, number]>>>;
}

/**
 * FR-B3 building stock the system Bank holds during play (houses/hotels left);
 * US-F2.2 starts it at the full static stock (D5/D7: finite, engine-owned).
 */
export interface BuildingStock {
  readonly houses: number;
  readonly hotels: number;
}

/**
 * US-F2.4 (ADR-0005 item 2): the recorded 64-bit deck shuffle seeds, one for
 * Chance and one for Community Chest — derived once from the room topic at
 * game start and fixed for the whole game; deck order is a pure projection of
 * each seed (never stored) and dice never derive from these values
 * (ADR-0001).
 */
export interface DeckSeeds {
  readonly chance: bigint;
  readonly chest: bigint;
}

/** Read-only engine state pushed to the presentation layer (NFR-2). */
export interface GameSnapshot {
  /** US-F2.4 — 64-bit deck shuffle seeds, one per deck (ADR-0005). */
  readonly deckSeeds: DeckSeeds | null;
  /** US-F6.1 — Chance and Community Chest circulating deck states. */
  readonly decks: DecksState | null;
  /** US-F6.1 — Active card being resolved, null when no card is in-flight. */
  readonly activeCard: ActiveCard | null;
  readonly players: readonly PlayerState[];
  /** Space id → owning player id for currently owned properties. */
  readonly ownership: Readonly<Partial<Record<SpaceId, PlayerId>>>;
  /** Current turn, or null before the first turn begins (F2). */
  readonly turn: TurnInfo | null;
  /** The pending situation flow, if any (auction, buy decision, debt, trade). */
  readonly flow: ActiveFlow | null;
  /** FR-M4 game outcome, or null while the game runs. */
  readonly outcome: Outcome | null;
  readonly log: readonly LogEntry[];
  /** Tokens' current spaces; bankrupt players NEVER appear here (FR-M5 invariant). */
  readonly positions: Readonly<Partial<Record<PlayerId, SpaceId>>>;
  /** Buildings standing on Sites (FR-J2); absent = 0. */
  readonly buildings: Readonly<Partial<Record<SpaceId, BuildingLevel>>>;
  /** Houses/hotels remaining with the system Bank (FR-B3/D7; US-F2.2). */
  readonly buildingStock: BuildingStock;
  /** A mortgaged property stays owned (FR-L1/L3); this marks its visible state. */
  readonly mortgaged: Readonly<Partial<Record<SpaceId, true>>>;
  /**
   * US-F10.3/D37 — the "double interest pending" FR-L4(b) marker: mirrors
   * `mortgaged` for every deed whose later lift costs one round(m×1.2)
   * charge instead of round(m×1.1). Set per chosen-(b) deed at trade
   * execution, cleared at that deed's lift.
   */
  readonly doubleInterestPending: Readonly<Partial<Record<SpaceId, true>>>;
  /** Last engine-authored movement, replayed identically on every peer (UI-11/D18). */
  readonly lastMovement: MovementEvent | null;
  /**
   * US-F2.3 opening roll-off while the first turn is undecided; `null` in the
   * lobby and once a unique highest roller has taken the first turn.
   */
  readonly rollOff: RollOffState | null;
}
