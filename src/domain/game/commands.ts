import type { PlayerId } from './player';
import type { CardDeckId } from '../board/cards';
import type { SpaceId } from '../board/space';
import type { PropertySettlementOffer, TradeItems, TradeMortgageOption } from './game-snapshot';

/**
 * US-F2.3 — engine commands carry their own randomness (NFR-3, ADR-0001
 * "commands carry their own randomness"): every peer replaying the same command
 * sequence derives the identical state, first player included.
 */

/** One 2d6 roll for the acting seat — dice are part of the command itself. */
export interface RollCommand {
  readonly kind: 'roll';
  readonly playerId: PlayerId;
  readonly dice: readonly [number, number];
}

/** US-F4.1 — buying the landed unowned property at printed price (FR-E1). */
export interface BuyCommand {
  readonly kind: 'buy';
  readonly playerId: PlayerId;
}

/** US-F4.1 — declining to buy triggers mandatory auction (FR-E2, D2). */
export interface DeclineBuyCommand {
  readonly kind: 'decline-buy';
  readonly playerId: PlayerId;
}

/** US-F4.2 — placing a bid in an open auction (FR-E2, UI-1). */
export interface BidCommand {
  readonly kind: 'bid';
  readonly playerId: PlayerId;
  readonly amount: number;
}

/** US-F4.2 — passing one's slot in an open auction (FR-E2, UI-1). */
export interface PassCommand {
  readonly kind: 'pass';
  readonly playerId: PlayerId;
}

/** US-F6.5 — using a held Get Out Of Jail Free card (FR-G5, UI-4, UI-7). */
export interface UseGoojfCommand {
  readonly kind: 'use-goojf';
  readonly playerId: PlayerId;
  readonly deck?: CardDeckId;
}

/** US-F7.4 — paying £50 to the Bank to exit Jail (FR-I3, UI-7). */
export interface PayJailFineCommand {
  readonly kind: 'pay-jail-fine';
  readonly playerId: PlayerId;
}

/** US-F8.1/F8.2 — building on an owned site. */
export interface BuildCommand {
  readonly kind: 'build';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
}

/** US-F8.6 — selling a building back to the Bank at half price. */
export interface SellCommand {
  readonly kind: 'sell';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
}

/** US-F10.1 — mortgaging a clean property for its deed mortgage value. */
export interface MortgageCommand {
  readonly kind: 'mortgage';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
}

/** US-F10.2 — lifting a mortgage by paying the deed mortgage value + 10%. */
export interface LiftMortgageCommand {
  readonly kind: 'lift-mortgage';
  readonly playerId: PlayerId;
  readonly spaceId: SpaceId;
}

/** US-F9.1 — proposing a trade offer with cash, properties, and GOOJF cards. */
export interface ProposeTradeCommand {
  readonly kind: 'propose-trade';
  readonly playerId: PlayerId;
  readonly to: PlayerId;
  readonly offered: TradeItems;
  readonly requested: TradeItems;
}

/**
 * US-F9.1 — accepting a trade offer (recipient in 'proposed', initiator in
 * 'awaiting-confirmation'). US-F10.3/D39: when the flow's traded deeds are
 * mortgaged for this buyer, the accept command carries the FR-L4 batch
 * choice; it travels on the command ledger (NFR-3) so replays stay exact.
 */
export interface AcceptTradeCommand {
  readonly kind: 'accept-trade';
  readonly playerId: PlayerId;
  readonly mortgageOption?: TradeMortgageOption;
}

/** US-F9.1 — rejecting or cancelling an open trade offer. */
export interface RejectTradeCommand {
  readonly kind: 'reject-trade';
  readonly playerId: PlayerId;
}

/** US-F11.1 — debtor proffers cash and building-free property at agreed values (FR-N1, FR-N2). */
export interface ProposeSettlementCommand {
  readonly kind: 'propose-settlement';
  readonly playerId: PlayerId;
  readonly cash: number;
  readonly properties: readonly PropertySettlementOffer[];
}

/** US-F11.1 — creditor counter-offers terms to the debtor (FR-N1, FR-N2, AC-5). */
export interface CounterSettlementCommand {
  readonly kind: 'counter-settlement';
  readonly playerId: PlayerId;
  readonly cash: number;
  readonly properties: readonly PropertySettlementOffer[];
}

/** US-F11.1 — counterparty accepts the active settlement proposal (FR-N1, FR-N2). */
export interface AcceptSettlementCommand {
  readonly kind: 'accept-settlement';
  readonly playerId: PlayerId;
}

/** US-F11.1 — counterparty rejects the active settlement proposal (FR-N1, FR-N2). */
export interface RejectSettlementCommand {
  readonly kind: 'reject-settlement';
  readonly playerId: PlayerId;
}

/** US-F11.1 — debtor pays the full original debt in cash after raising funds (TC-F11.1.2 step 4). */
export interface PayDebtCommand {
  readonly kind: 'pay-debt';
  readonly playerId: PlayerId;
}

/** US-F11.2 — debtor declares bankruptcy when forced-sale value cannot cover debt (FR-M1, D15). */
export interface DeclareBankruptcyCommand {
  readonly kind: 'declare-bankruptcy';
  readonly playerId: PlayerId;
}

/**
 * The full engine command family. Dispatch is state-based (`applyCommand`
 * inspects the snapshot, not the kind): the same 'roll' family already serves
 * the F2.3 roll-off and the F3.1 turn rolls, and stays valid as the game grows.
 */
export type GameCommand =
  | RollCommand
  | BuyCommand
  | DeclineBuyCommand
  | BidCommand
  | PassCommand
  | UseGoojfCommand
  | PayJailFineCommand
  | BuildCommand
  | SellCommand
  | MortgageCommand
  | LiftMortgageCommand
  | ProposeTradeCommand
  | AcceptTradeCommand
  | RejectTradeCommand
  | ProposeSettlementCommand
  | CounterSettlementCommand
  | AcceptSettlementCommand
  | RejectSettlementCommand
  | PayDebtCommand
  | DeclareBankruptcyCommand;
