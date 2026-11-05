import type { PlayerId } from './player';
import type { SpaceId } from '../board/space';
import type { CardNumber } from '../board/cards';
import type { BuildingLevel, TradeItems } from './game-snapshot';

/**
 * US-F13.4: the engine-authored family of a log entry (UI-13). One kind per
 * event category the log records; the presentation may style by kind but must
 * not reinterpret it (NFR-2).
 */
export type LogKind =
  | 'roll' // dice result (FR-D1–D3)
  | 'rent' // routine rent charge (UI-6, D9 — auto-collected, non-blocking)
  | 'tax' // tax charge (FR-E3)
  | 'salary' // GO salary (FR-G2)
  | 'card' // Chance/Community Chest draw (FR-G1–G4)
  | 'buy' // estate purchase (FR-E1)
  | 'auction' // open/concluded auction (UI-1, A2)
  | 'trade' // open/accepted trade (UI-3, FR-K5)
  | 'jail' // jailing, jailed turn start/end, auto-fine (FR-I1–I4)
  | 'debt' // escalated debt state changes (UI-5, D13)
  | 'setup' // game start — the deterministic initial arrangement (US-F2.2)
  | 'connection' // join/leave/reconnect/self-heal (NFR-1, F1/F12)
  | 'build' // building on site (US-F8.1, US-F8.2)
  | 'sell' // selling building back to Bank (US-F8.6)
  | 'mortgage' // mortgaging property to Bank (US-F10.1)
  | 'lift-mortgage'; // lifting mortgage from Bank (US-F10.2)

export interface RollLogTurnRollPayload {
  readonly kind: 'roll';
  readonly event?: 'turn-roll';
  readonly context?: 'turn' | 'roll-off';
  readonly playerId: PlayerId;
  readonly dice?: readonly [number, number];
  readonly total?: number;
  readonly destination?: SpaceId;
}

export interface RollLogTiePayload {
  readonly kind: 'roll';
  readonly event: 'tie';
  readonly context: 'roll-off-tie';
  readonly tiedPlayers: readonly PlayerId[];
  readonly total: number;
}

export interface RollLogTurnEndedPayload {
  readonly kind: 'roll';
  readonly event: 'turn-ended';
  readonly playerId: PlayerId;
}

export type RollLogPayload = RollLogTurnRollPayload | RollLogTiePayload | RollLogTurnEndedPayload;

export interface RentLogPayload {
  readonly kind: 'rent';
  readonly payerId: PlayerId;
  readonly recipientId: PlayerId;
  readonly amount: number;
  readonly mortgaged?: boolean;
  readonly spaceId?: SpaceId;
  readonly spaceName?: string;
  readonly exemptReason?: 'mortgaged';
}

export interface TaxLogPayload {
  readonly kind: 'tax';
  readonly playerId: PlayerId;
  readonly amount: number;
}

export interface SalaryLogPayload {
  readonly kind: 'salary';
  readonly playerId: PlayerId;
  readonly amount: number;
}

export interface CardLogDrawPayload {
  readonly kind: 'card';
  readonly event?: 'draw';
  readonly playerId: PlayerId;
  readonly deck: 'chance' | 'chest';
  readonly cardNumber: CardNumber;
}

export interface CardLogMoneyPayload {
  readonly kind: 'card';
  readonly event: 'receive-from-bank' | 'pay-bank' | 'repairs';
  readonly playerId: PlayerId;
  readonly amount: number;
  readonly houses?: number;
  readonly hotels?: number;
}

export interface CardLogPlayerTransferPayload {
  readonly kind: 'card';
  readonly event: 'player-transfer';
  readonly fromId: PlayerId;
  readonly toId: PlayerId;
  readonly amount: number;
}

export type CardLogPayload =
  | CardLogDrawPayload
  | CardLogMoneyPayload
  | CardLogPlayerTransferPayload;

export interface BuyLogPayload {
  readonly kind: 'buy';
  readonly playerId: PlayerId;
  readonly spaceName: string;
  readonly amount: number;
}

export interface AuctionWonPayload {
  readonly kind: 'auction';
  readonly event: 'won';
  readonly winnerId: PlayerId;
  readonly spaceName: string;
  readonly amount: number;
}

export interface AuctionDeclinedPayload {
  readonly kind: 'auction';
  readonly event: 'declined';
  readonly playerId: PlayerId;
  readonly spaceName: string;
}

export interface AuctionBidPayload {
  readonly kind: 'auction';
  readonly event: 'bid';
  readonly bidderId: PlayerId;
  readonly amount: number;
}

export interface AuctionPassAndBidPayload {
  readonly kind: 'auction';
  readonly event: 'pass-and-bid';
  readonly passerId: PlayerId;
  readonly bidderId: PlayerId;
  readonly amount: number;
}

export interface AuctionPassPayload {
  readonly kind: 'auction';
  readonly event: 'pass';
  readonly passerId: PlayerId;
}

export interface AuctionShortageOpenedPayload {
  readonly kind: 'auction';
  readonly event: 'shortage-opened';
  readonly playerId: PlayerId;
  readonly buildingType: 'house' | 'hotel';
  readonly floor: number;
}

export type AuctionLogPayload =
  | AuctionWonPayload
  | AuctionDeclinedPayload
  | AuctionBidPayload
  | AuctionPassPayload
  | AuctionPassAndBidPayload
  | AuctionShortageOpenedPayload;

/**
 * US-F9.3/F10.3/D37 — one buyer's FR-L4 settlement line under one accepted
 * trade. Interest always goes to the Bank (D38); only the agreed price
 * reaches the seller.
 */
export interface TradeL4Annex {
  readonly spaceId: SpaceId;
  /** The player who bought the deed (recipient at accept / initiator at confirm, D39). */
  readonly buyerId: PlayerId;
  /** (a) lifted now — deed face-up; (b) kept mortgaged with a marker. */
  readonly variant: 'lifted' | 'kept';
  /** The interest this buyer charged to the Bank for this deed now. */
  readonly interestCharged: number;
  /** Only when variant 'kept': the canonical later lift charge round(m×1.2) (D37). */
  readonly liftTotal?: number;
}

export interface TradeAcceptedPayload {
  readonly kind: 'trade';
  readonly event: 'accepted';
  readonly playerA: PlayerId;
  readonly playerB: PlayerId;
  readonly offered?: TradeItems;
  readonly requested?: TradeItems;
  /** One composite entry per buyer batch; absent for mortgaged-free trades (byte-stable). */
  readonly l4?: readonly TradeL4Annex[];
}

export interface TradeOfferedPayload {
  readonly kind: 'trade';
  readonly event: 'offered';
  readonly fromId: PlayerId;
  readonly toId: PlayerId;
}

export interface TradeRejectedPayload {
  readonly kind: 'trade';
  readonly event: 'rejected';
  readonly playerId: PlayerId;
}

export type TradeLogPayload = TradeAcceptedPayload | TradeOfferedPayload | TradeRejectedPayload;

export interface JailLogPayload {
  readonly kind: 'jail';
  readonly event?: 'sent' | 'turn-start' | 'fine' | 'use-goojf';
  readonly playerId: PlayerId;
  readonly source?: 'go-to-jail' | 'doubles' | 'card';
  readonly amount?: number;
}

export interface DebtSettledPayload {
  readonly kind: 'debt';
  readonly event: 'settled';
  readonly debtorId: PlayerId;
  readonly amount: number;
}

export interface DebtPendingPayload {
  readonly kind: 'debt';
  readonly event: 'pending';
  readonly debtorId: PlayerId;
  readonly creditorId: PlayerId | 'bank';
  readonly amount: number;
}

export interface DebtBankruptcyPayload {
  readonly kind: 'debt';
  readonly event: 'bankrupt';
  readonly debtorId: PlayerId;
  readonly creditorId: PlayerId | 'bank';
  readonly amount: number;
  readonly forcedSaleValue: number;
  readonly cash: number;
  readonly mortgageTotal: number;
}

export type DebtLogPayload = DebtSettledPayload | DebtPendingPayload | DebtBankruptcyPayload;

export interface SetupStartedPayload {
  readonly kind: 'setup';
  readonly event: 'started';
}

export interface SetupDeckSeedsPayload {
  readonly kind: 'setup';
  readonly event: 'deck-seeds';
  readonly chanceSeed: string;
  readonly chestSeed: string;
}

export interface SetupRollOffDecisionPayload {
  readonly kind: 'setup';
  readonly event: 'roll-off-winner';
  readonly winnerId: PlayerId;
  readonly total: number;
  readonly round: number;
}

export type SetupLogPayload =
  | SetupStartedPayload
  | SetupDeckSeedsPayload
  | SetupRollOffDecisionPayload;

export interface ConnectionEventPayload {
  readonly kind: 'connection';
  readonly event: 'joined' | 'reconnected' | 'left';
  readonly playerId: PlayerId;
}

export interface ConnectionWinnerPayload {
  readonly kind: 'connection';
  readonly event: 'winner';
  readonly winnerId: PlayerId;
}

export type ConnectionLogPayload = ConnectionEventPayload | ConnectionWinnerPayload;

export interface BuildLogPayload {
  readonly kind: 'build';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
  readonly spaceName: string;
  readonly level: BuildingLevel;
  readonly amount: number;
}

export interface SellLogPayload {
  readonly kind: 'sell';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
  readonly spaceName: string;
  readonly level: BuildingLevel;
  readonly amount: number;
}

export interface MortgageLogPayload {
  readonly kind: 'mortgage';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
  readonly spaceName: string;
  readonly amount: number;
}

export interface LiftMortgageLogPayload {
  readonly kind: 'lift-mortgage';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
  readonly spaceName: string;
  readonly amount: number;
  /** US-F10.3/D37: 'l4-double' when the FR-L4(b) marker raised this to round(m×1.2). */
  readonly variant?: 'l4-double';
}

export type LogPayload =
  | RollLogPayload
  | RentLogPayload
  | TaxLogPayload
  | SalaryLogPayload
  | CardLogPayload
  | BuyLogPayload
  | AuctionLogPayload
  | TradeLogPayload
  | JailLogPayload
  | DebtLogPayload
  | SetupLogPayload
  | ConnectionLogPayload
  | BuildLogPayload
  | SellLogPayload
  | MortgageLogPayload
  | LiftMortgageLogPayload;

/** One entry of the game message log (no prose, structured discriminated payload). */
export interface LogEntry {
  readonly id: string;
  readonly kind: LogKind;
  readonly payload: LogPayload;
  /**
   * Participant seats the entry concerns (e.g. rent = [payer, owner],
   * salary = [receiver], card = [drawer], trade = [from, to]); absent for
   * room-wide messages. Drives participant-only toasts (UI-6).
   */
  readonly players?: readonly PlayerId[];
  /** Marks blocking situations (open auction / escalated debt — D13, A2). */
  readonly blocking?: boolean;
}
