import type { AcceptTradeCommand } from '../commands';
import type { GameSnapshot, TradeOfferFlow } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canAcceptTrade } from './trade-rules';

export function applyAcceptTrade(state: GameSnapshot, command: AcceptTradeCommand): GameSnapshot {
  const check = canAcceptTrade(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot accept trade: ${check.reason}`);
  }

  const flow = state.flow;
  if (!flow || flow.kind !== 'trade-offer') {
    throw new Error('no trade offer active');
  }

  const stage = flow.stage ?? 'proposed';
  if (stage === 'proposed') {
    const updatedFlow: TradeOfferFlow = {
      ...flow,
      stage: 'awaiting-confirmation',
    };
    return {
      ...state,
      flow: updatedFlow,
    };
  }

  // stage === 'awaiting-confirmation': atomic double-confirmed execution (AC-4, FR-K5)
  const from = flow.from;
  const to = flow.to;
  const offered = flow.offered ?? { cash: 0, properties: [], goojf: [] };
  const requested = flow.requested ?? { cash: 0, properties: [], goojf: [] };

  const nextPlayers = state.players.map((p) => {
    if (p.id === from) {
      const remainingHeld = [...p.goojfHeld];
      for (const card of offered.goojf) {
        const idx = remainingHeld.indexOf(card);
        if (idx >= 0) remainingHeld.splice(idx, 1);
      }
      const updatedHeld = [...remainingHeld, ...requested.goojf];
      return {
        ...p,
        cash: p.cash - offered.cash + requested.cash,
        goojfCards: updatedHeld.length,
        goojfHeld: updatedHeld,
      };
    }
    if (p.id === to) {
      const remainingHeld = [...p.goojfHeld];
      for (const card of requested.goojf) {
        const idx = remainingHeld.indexOf(card);
        if (idx >= 0) remainingHeld.splice(idx, 1);
      }
      const updatedHeld = [...remainingHeld, ...offered.goojf];
      return {
        ...p,
        cash: p.cash - requested.cash + offered.cash,
        goojfCards: updatedHeld.length,
        goojfHeld: updatedHeld,
      };
    }
    return p;
  });

  const nextOwnership = { ...state.ownership };
  for (const spaceId of offered.properties) {
    nextOwnership[spaceId] = to;
  }
  for (const spaceId of requested.properties) {
    nextOwnership[spaceId] = from;
  }

  const entry: LogEntry = {
    id: `trade-accepted-${state.log.length}-p${command.playerId}`,
    kind: 'trade',
    payload: {
      kind: 'trade',
      event: 'accepted',
      playerA: from,
      playerB: to,
      offered,
      requested,
    },
    players: [from, to],
  };

  return {
    ...state,
    players: nextPlayers,
    ownership: nextOwnership,
    flow: null,
    log: [...state.log, entry],
  };
}
