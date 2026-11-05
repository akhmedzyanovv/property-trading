import type { LogEntry } from '../../domain/game/log-entry';
import type { PlayerId } from '../../domain/game/player';
import { CARD_DECKS } from '../../domain/board/cards';
import { BOARD_SPACES } from '../../domain/board/board-data';
import type { TranslateService } from './translate.service';
import { formatGBP } from './format-gbp';

export interface PlayerReference {
  readonly id: PlayerId;
  readonly name: string;
}

/**
 * Formats a structured domain LogEntry into user-facing text via the translation catalog.
 */
export function formatLogEntry(
  entry: LogEntry,
  players: readonly PlayerReference[],
  t: TranslateService['t'],
): string {
  const nameOf = (id: PlayerId): string =>
    players.find((p) => p.id === id)?.name ?? `player ${id}`;

  const payload = entry.payload;

  switch (payload.kind) {
    case 'setup': {
      if (payload.event === 'started') {
        return t('log.setup_started');
      }
      if (payload.event === 'deck-seeds') {
        return t('log.setup_deck_seeds', {
          chance: payload.chanceSeed,
          chest: payload.chestSeed,
        });
      }
      if (payload.event === 'roll-off-winner') {
        return payload.round === 1
          ? t('log.setup_roll_off_winner_r1', {
              name: nameOf(payload.winnerId),
              total: payload.total,
            })
          : t('log.setup_roll_off_winner_rn', {
              name: nameOf(payload.winnerId),
              round: payload.round,
              total: payload.total,
            });
      }
      break;
    }

    case 'roll': {
      if (payload.event === 'turn-ended') {
        return t('log.roll_turn_ended', { name: nameOf(payload.playerId) });
      }
      if (payload.event === 'tie') {
        const names = payload.tiedPlayers.map(nameOf).join(' and ');
        return t('log.roll_off_tie', { names, total: payload.total });
      }
      if (payload.context === 'roll-off' && payload.dice) {
        return t('log.roll_off', {
          name: nameOf(payload.playerId),
          a: payload.dice[0],
          b: payload.dice[1],
          total: payload.total ?? payload.dice[0] + payload.dice[1],
        });
      }
      if (payload.destination === 0 && !payload.dice && payload.total !== undefined) {
        return t('log.roll_move_go', {
          name: nameOf(payload.playerId),
          total: payload.total,
        });
      }
      if (payload.dice) {
        return t('log.roll_dice', {
          name: nameOf(payload.playerId),
          a: payload.dice[0],
          b: payload.dice[1],
          total: payload.total ?? payload.dice[0] + payload.dice[1],
        });
      }
      break;
    }

    case 'salary':
      return t('log.salary', {
        name: nameOf(payload.playerId),
        amount: formatGBP(payload.amount),
      });

    case 'buy':
      return t('log.buy', {
        name: nameOf(payload.playerId),
        space: payload.spaceName,
        amount: formatGBP(payload.amount),
      });

    case 'rent':
      if (payload.mortgaged || payload.exemptReason === 'mortgaged' || payload.amount === 0) {
        return t('log.rent_mortgaged', {
          payer: nameOf(payload.payerId),
          recipient: nameOf(payload.recipientId),
          space: payload.spaceName ?? 'Property',
        });
      }
      return t('log.rent', {
        payer: nameOf(payload.payerId),
        recipient: nameOf(payload.recipientId),
        amount: formatGBP(payload.amount),
      });

    case 'tax':
      return t('log.tax', {
        name: nameOf(payload.playerId),
        amount: formatGBP(payload.amount),
      });

    case 'card': {
      if ('deck' in payload) {
        const card = CARD_DECKS[payload.deck].find(
          (c) => c.id === `${payload.deck}-${payload.cardNumber}`,
        );
        const title = card ? card.title.en : '';
        return payload.deck === 'chance'
          ? t('log.card_chance', { name: nameOf(payload.playerId), title })
          : t('log.card_chest', { name: nameOf(payload.playerId), title });
      }
      if (payload.event === 'receive-from-bank') {
        return t('log.card_receive_bank', {
          name: nameOf(payload.playerId),
          amount: formatGBP(payload.amount),
        });
      }
      if (payload.event === 'pay-bank') {
        return t('log.card_pay_bank', {
          name: nameOf(payload.playerId),
          amount: formatGBP(payload.amount),
        });
      }
      if (payload.event === 'repairs') {
        return t('log.card_repairs', {
          name: nameOf(payload.playerId),
          amount: formatGBP(payload.amount),
          houses: payload.houses ?? 0,
          hotels: payload.hotels ?? 0,
        });
      }
      if (payload.event === 'player-transfer') {
        return t('log.card_player_transfer', {
          from: nameOf(payload.fromId),
          to: nameOf(payload.toId),
          amount: formatGBP(payload.amount),
        });
      }
      return '';
    }

    case 'debt':
      if (payload.event === 'bankrupt') {
        return t('log.debt_bankrupt', {
          debtor: nameOf(payload.debtorId),
          creditor: payload.creditorId === 'bank' ? t('common.bank') : nameOf(payload.creditorId),
          amount: formatGBP(payload.amount),
          forcedSaleValue: formatGBP(payload.forcedSaleValue),
          cash: formatGBP(payload.cash),
          mortgageTotal: formatGBP(payload.mortgageTotal),
        });
      }
      return payload.event === 'settled'
        ? t('log.debt_settled', {
            name: nameOf(payload.debtorId),
            amount: formatGBP(payload.amount),
          })
        : t('log.debt_pending', {
            debtor: nameOf(payload.debtorId),
            creditor: payload.creditorId === 'bank' ? t('common.bank') : nameOf(payload.creditorId),
            amount: formatGBP(payload.amount),
          });

    case 'auction':
      if (payload.event === 'shortage-opened') {
        return t('log.auction_shortage_opened', {
          name: nameOf(payload.playerId),
          building: payload.buildingType === 'hotel' ? 'hotel' : 'house',
          floor: formatGBP(payload.floor),
        });
      }
      if (payload.event === 'won') {
        return t('log.auction_won', {
          name: nameOf(payload.winnerId),
          space: payload.spaceName,
          amount: formatGBP(payload.amount),
        });
      }
      if (payload.event === 'declined') {
        return t('log.auction_declined', {
          name: nameOf(payload.playerId),
          space: payload.spaceName,
        });
      }
      if (payload.event === 'bid') {
        return t('log.auction_bid', {
          name: nameOf(payload.bidderId),
          amount: formatGBP(payload.amount),
        });
      }
      if (payload.event === 'pass') {
        return t('log.auction_pass', {
          name: nameOf(payload.passerId),
        });
      }
      if (payload.event === 'pass-and-bid') {
        return t('log.auction_pass_and_bid', {
          passer: nameOf(payload.passerId),
          bidder: nameOf(payload.bidderId),
          amount: formatGBP(payload.amount),
        });
      }
      break;

    case 'trade':
      if (payload.event === 'accepted') {
        const base = t('log.trade_accepted', {
          playerA: nameOf(payload.playerA),
          playerB: nameOf(payload.playerB),
        });
        // US-F9.3/F10.3: one composite accepted entry, the FR-L4 settlement
        // lines appended in execution order (D37/D38/D40).
        const annexes = payload.l4 ?? [];
        const rendered = annexes.map((annex) =>
          annex.variant === 'lifted'
            ? t('log.trade_l4_annex_lifted', {
                buyer: nameOf(annex.buyerId),
                space: BOARD_SPACES[annex.spaceId]?.names.en ?? '',
                amount: formatGBP(annex.interestCharged),
              })
            : t('log.trade_l4_annex_kept', {
                buyer: nameOf(annex.buyerId),
                space: BOARD_SPACES[annex.spaceId]?.names.en ?? '',
                amount: formatGBP(annex.interestCharged),
                liftTotal: formatGBP(annex.liftTotal ?? 0),
              }),
        );
        return [base, ...rendered].join(' ');
      }
      if (payload.event === 'rejected') {
        return t('log.trade_rejected', {
          name: nameOf(payload.playerId),
        });
      }
      return t('log.trade_offered', {
        from: nameOf(payload.fromId),
        to: nameOf(payload.toId),
      });

    case 'jail':
      if (payload.event === 'use-goojf') {
        return t('log.jail_goojf', { name: nameOf(payload.playerId) });
      }
      if (payload.event === 'turn-start') {
        return t('log.jail_turn_start', { name: nameOf(payload.playerId) });
      }
      if (payload.event === 'fine') {
        return t('log.jail_fine', {
          name: nameOf(payload.playerId),
          amount: formatGBP(payload.amount ?? 50),
        });
      }
      return t('log.jail_sent', { name: nameOf(payload.playerId) });

    case 'connection':
      if (payload.event === 'joined') {
        return t('log.conn_joined', { name: nameOf(payload.playerId) });
      }
      if (payload.event === 'reconnected') {
        return t('log.conn_reconnected', { name: nameOf(payload.playerId) });
      }
      if (payload.event === 'left') {
        return t('log.conn_left', { name: nameOf(payload.playerId) });
      }
      if (payload.event === 'winner') {
        return t('log.conn_winner', { name: nameOf(payload.winnerId) });
      }
      break;

    case 'build':
      return payload.level === 'hotel'
        ? t('log.build_hotel', {
            name: nameOf(payload.playerId),
            space: payload.spaceName,
            amount: formatGBP(payload.amount),
          })
        : t('log.build_house', {
            name: nameOf(payload.playerId),
            space: payload.spaceName,
            amount: formatGBP(payload.amount),
          });

    case 'sell':
      return payload.level === 4
        ? t('log.sell_hotel', {
            name: nameOf(payload.playerId),
            space: payload.spaceName,
            amount: formatGBP(payload.amount),
          })
        : t('log.sell_house', {
            name: nameOf(payload.playerId),
            space: payload.spaceName,
            amount: formatGBP(payload.amount),
          });

    case 'mortgage':
      return t('log.mortgage', {
        name: nameOf(payload.playerId),
        space: payload.spaceName,
        amount: formatGBP(payload.amount),
      });

    case 'lift-mortgage':
      return payload.variant === 'l4-double'
        ? t('log.lift_mortgage_double', {
            name: nameOf(payload.playerId),
            space: payload.spaceName,
            amount: formatGBP(payload.amount),
          })
        : t('log.lift_mortgage', {
            name: nameOf(payload.playerId),
            space: payload.spaceName,
            amount: formatGBP(payload.amount),
          });
  }

  return entry.id;
}
