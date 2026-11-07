import type { GameCommand } from './commands';
import type { GameSnapshot } from './game-snapshot';
import { applyRollOffRoll } from './start/roll-off';
import { applyTurnRoll } from './turn/turn-roll';
import { applyBuy, applyDeclineBuy } from './turn/buy-offer';
import { applyBid, applyPass } from './turn/auction';
import { applyUseGoojf } from './jail/use-goojf';
import { applyPayJailFine } from './jail/pay-jail-fine';
import { applyBuild } from './building/apply-build';
import { applySell } from './building/apply-sell';
import { applyMortgage } from './mortgage/apply-mortgage';
import { applyLiftMortgage } from './mortgage/apply-lift-mortgage';
import { applyProposeTrade } from './trade/apply-propose-trade';
import { applyAcceptTrade } from './trade/apply-accept-trade';
import { applyRejectTrade } from './trade/apply-reject-trade';
import { applyProposeSettlement } from './debt/apply-propose-settlement';
import { applyCounterSettlement } from './debt/apply-counter-settlement';
import { applyAcceptSettlement } from './debt/apply-accept-settlement';
import { applyRejectSettlement } from './debt/apply-reject-settlement';
import { applyPayDebt } from './debt/apply-pay-debt';
import { applyDeclareBankruptcy } from './debt/apply-declare-bankruptcy';

/**
 * US-F2.3/F3.1/F4.1/F4.2 — the engine command dispatcher, state-based: the same 'roll'
 * family serves both the opening roll-off (roll-off actively open) and the
 * F3.1 turn rolls (roll-off already decided), so dispatch inspects the
 * snapshot (roll-off active or not), not the command kind alone. Pure —
 * the input state is never mutated.
 *
 * @throws Error on unknown command kinds and on every routing-target guard
 * (roll-off: bad dice, ineligible/duplicate roller — turn roll: wrong seat,
 * bad dice, no active awaiting-roll turn, jailed/bankrupt/corrupt position —
 * buy/decline: no active buy-decision, wrong seat, insufficient cash —
 * bid/pass: no active auction, wrong slot, amount <= currentBid, insufficient cash).
 */
export function applyCommand(state: GameSnapshot, command: GameCommand): GameSnapshot {
  if (state.outcome !== null) {
    throw new Error('cannot apply command: game has ended (FR-M4)');
  }

  switch (command.kind) {
    case 'roll':
      if (state.rollOff !== null) return applyRollOffRoll(state, command);
      if (state.players.length === 0) {
        throw new Error(
          'no started game is on the table yet — a "roll" command needs the US-F2.3 opening roll-off first',
        );
      }
      return applyTurnRoll(state, command);
    case 'buy':
      return applyBuy(state, command);
    case 'decline-buy':
      return applyDeclineBuy(state, command);
    case 'bid':
      return applyBid(state, command);
    case 'pass':
      return applyPass(state, command);
    case 'use-goojf':
      return applyUseGoojf(state, command);
    case 'pay-jail-fine':
      return applyPayJailFine(state, command);
    case 'build':
      return applyBuild(state, command);
    case 'sell':
      return applySell(state, command);
    case 'mortgage':
      return applyMortgage(state, command);
    case 'lift-mortgage':
      return applyLiftMortgage(state, command);
    case 'propose-trade':
      return applyProposeTrade(state, command);
    case 'accept-trade':
      return applyAcceptTrade(state, command);
    case 'reject-trade':
      return applyRejectTrade(state, command);
    case 'propose-settlement':
      return applyProposeSettlement(state, command);
    case 'counter-settlement':
      return applyCounterSettlement(state, command);
    case 'accept-settlement':
      return applyAcceptSettlement(state, command);
    case 'reject-settlement':
      return applyRejectSettlement(state, command);
    case 'pay-debt':
      return applyPayDebt(state, command);
    case 'declare-bankruptcy':
      return applyDeclareBankruptcy(state, command);
    default: {
      const kind = (command as { readonly kind: string }).kind;
      throw new Error(`unknown command kind: ${kind}`);
    }
  }
}
