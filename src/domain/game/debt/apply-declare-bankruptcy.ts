import type { DeclareBankruptcyCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import type { LogEntry } from '../log-entry';
import { calculateForcedSaleValue, canDeclareBankruptcy } from './insolvency-rules';
import { concludeDebtResolution, getOtherPlayersClockwise } from './conclude-debt-resolution';
import { returnCardToBottom } from '../cards/deck-state';
import { chargePlayerToBank } from '../bank';
import { GOOJF_CARD_NUMBERS } from '../jail/use-goojf';
import { TITLE_DEEDS } from '../../board/board-data';
import { numericBuildingLevel } from '../building/building-rules';

export function applyDeclareBankruptcy(
  state: GameSnapshot,
  command: DeclareBankruptcyCommand,
): GameSnapshot {
  const check = canDeclareBankruptcy(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot declare bankruptcy: ${check.reason}`);
  }

  const flow = state.flow as DebtResolutionFlow;
  const debtorId = flow.debtor;
  const creditorId = flow.creditor;
  const amount = flow.amount;

  const valuation = calculateForcedSaleValue(state, debtorId);
  const debtor = state.players.find((p) => p.id === debtorId)!;

  // FR-M5: token removed from positions (bankrupt tokens never appear on board)
  const nextPositions = { ...state.positions };
  delete nextPositions[debtorId];

  // Identify all deeds owned by debtor, sorted ascending by SpaceId
  const debtorDeeds: SpaceId[] = (Object.keys(state.ownership).map(Number) as SpaceId[])
    .filter((id): id is SpaceId => state.ownership[id] === debtorId)
    .sort((a, b) => a - b);

  if (creditorId === 'bank') {
    // US-F11.3: Bankruptcy to Bank
    const nextPlayers = state.players.map((p) => {
      if (p.id === debtorId) {
        return { ...p, cash: 0, bankrupt: true, goojfCards: 0, goojfHeld: [] };
      }
      return p;
    });

    // Debtor deeds become unowned in Bank custody; mortgaged and doubleInterestPending cleared
    const nextOwnership = { ...state.ownership };
    const nextMortgaged = { ...state.mortgaged };
    const nextDoubleInterestPending = { ...state.doubleInterestPending };
    const nextBuildings = { ...state.buildings };
    let returnedHouses = 0;
    let returnedHotels = 0;

    for (const spaceId of debtorDeeds) {
      delete nextOwnership[spaceId];
      delete nextMortgaged[spaceId];
      delete nextDoubleInterestPending[spaceId];
      const level = numericBuildingLevel(nextBuildings[spaceId]);
      if (level === 5) returnedHotels += 1;
      else if (level > 0) returnedHouses += level;
      delete nextBuildings[spaceId];
    }

    const nextStock = {
      houses: state.buildingStock.houses + returnedHouses,
      hotels: state.buildingStock.hotels + returnedHotels,
    };

    // Return debtor's held GOOJF cards to bottom of respective decks
    let nextDecks = state.decks;
    if (nextDecks !== null) {
      for (const deckId of debtor.goojfHeld) {
        const cardNum = GOOJF_CARD_NUMBERS[deckId];
        nextDecks = returnCardToBottom(nextDecks, deckId, cardNum);
      }
    }

    const entry: LogEntry = {
      id: `debt-bankrupt-${state.log.length}-p${debtorId}`,
      kind: 'debt',
      players: [debtorId],
      payload: {
        kind: 'debt',
        event: 'bankrupt',
        debtorId,
        creditorId: 'bank',
        amount,
        forcedSaleValue: valuation.forcedSaleValue,
        cash: valuation.cash,
        mortgageTotal: valuation.mortgageTotal,
      },
    };

    const activePlayers = nextPlayers.filter((p) => !p.bankrupt);

    // If >= 2 active players remain and debtor owned deeds: queue sequential auctions
    if (activePlayers.length >= 2 && debtorDeeds.length > 0) {
      const [firstDeed, ...restDeeds] = debtorDeeds;
      const nextActiveSlot =
        getOtherPlayersClockwise(nextPlayers, debtorId)[0] ?? activePlayers[0].id;

      return {
        ...state,
        players: nextPlayers,
        positions: nextPositions,
        ownership: nextOwnership,
        mortgaged: nextMortgaged,
        doubleInterestPending: nextDoubleInterestPending,
        buildings: nextBuildings,
        buildingStock: nextStock,
        decks: nextDecks,
        flow: {
          kind: 'auction',
          space: firstDeed,
          highBidder: null,
          slot: nextActiveSlot,
          passed: [],
          currentBid: 0,
          cause: 'bankruptcy',
          remainingSpaces: restDeeds,
        },
        log: [...state.log, entry],
      };
    }

    const stateBankrupt: GameSnapshot = {
      ...state,
      players: nextPlayers,
      positions: nextPositions,
      ownership: nextOwnership,
      mortgaged: nextMortgaged,
      doubleInterestPending: nextDoubleInterestPending,
      buildings: nextBuildings,
      buildingStock: nextStock,
      decks: nextDecks,
      flow: null,
      log: [...state.log, entry],
    };

    return concludeDebtResolution(stateBankrupt, flow);
  } else {
    // US-F11.4: Bankruptcy to Player Creditor
    const nextBuildings = { ...state.buildings };
    let returnedHouses = 0;
    let returnedHotels = 0;
    for (const spaceId of debtorDeeds) {
      const level = numericBuildingLevel(nextBuildings[spaceId]);
      if (level === 5) returnedHotels += 1;
      else if (level > 0) returnedHouses += level;
      delete nextBuildings[spaceId];
    }

    const nextStock = {
      houses: state.buildingStock.houses + returnedHouses,
      hotels: state.buildingStock.hotels + returnedHotels,
    };

    const totalHandoverCash = debtor.cash + valuation.buildingRefundTotal;

    const nextPlayers = state.players.map((p) => {
      if (p.id === debtorId) {
        return { ...p, cash: 0, bankrupt: true, goojfCards: 0, goojfHeld: [] };
      }
      if (p.id === creditorId) {
        const combinedGoojf = [...p.goojfHeld, ...debtor.goojfHeld];
        return {
          ...p,
          cash: p.cash + totalHandoverCash,
          goojfHeld: combinedGoojf,
          goojfCards: combinedGoojf.length,
        };
      }
      return p;
    });

    // Transfer deeds to creditor
    const nextOwnership = { ...state.ownership };
    for (const spaceId of debtorDeeds) {
      nextOwnership[spaceId] = creditorId;
    }

    let intermediateState: GameSnapshot = {
      ...state,
      players: nextPlayers,
      positions: nextPositions,
      ownership: nextOwnership,
      buildings: nextBuildings,
      buildingStock: nextStock,
      flow: null,
      log: [
        ...state.log,
        {
          id: `debt-bankrupt-${state.log.length}-p${debtorId}`,
          kind: 'debt',
          players: [debtorId, creditorId],
          payload: {
            kind: 'debt',
            event: 'bankrupt',
            debtorId,
            creditorId,
            amount,
            forcedSaleValue: valuation.forcedSaleValue,
            cash: valuation.cash,
            mortgageTotal: valuation.mortgageTotal,
          },
        },
      ],
    };

    // For each mortgaged deed delivered, charge creditor 10% interest immediately (D38)
    for (const spaceId of debtorDeeds) {
      if (state.mortgaged[spaceId] === true) {
        const deed = TITLE_DEEDS[spaceId];
        if (deed) {
          const interest = Math.round(deed.mortgageValue * 0.1);
          intermediateState = chargePlayerToBank(intermediateState, creditorId, interest);
        }
      }
    }

    return concludeDebtResolution(intermediateState, flow);
  }
}
