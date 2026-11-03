import { describe, expect, it } from 'vitest';
import { formatLogEntry, type PlayerReference } from './format-log';
import { TranslateService } from './translate.service';
import type { LogEntry } from '../../domain/game/log-entry';

describe('formatLogEntry (US-F15.1, US-F6.1)', () => {
  const translate = new TranslateService();
  const t = (id: Parameters<typeof translate.t>[0], params?: Parameters<typeof translate.t>[1]) =>
    translate.t(id, params);
  const players: readonly PlayerReference[] = [
    { id: 0, name: 'Alice' },
    { id: 1, name: 'Bob' },
  ];

  it('formats Chance card draw with card title (US-F6.1)', () => {
    const entry: LogEntry = {
      id: 'card-1-p0',
      kind: 'card',
      players: [0],
      payload: {
        kind: 'card',
        playerId: 0,
        deck: 'chance',
        cardNumber: 1, // 'Head to GO'
      },
    };
    expect(formatLogEntry(entry, players, t)).toBe('Alice draws a Chance card: "Head to GO".');
  });

  it('formats Community Chest card draw with card title (US-F6.1)', () => {
    const entry: LogEntry = {
      id: 'card-2-p1',
      kind: 'card',
      players: [1],
      payload: {
        kind: 'card',
        playerId: 1,
        deck: 'chest',
        cardNumber: 2, // 'Bank refund'
      },
    };
    expect(formatLogEntry(entry, players, t)).toBe(
      'Bob draws a Community Chest card: "Bank refund".',
    );
  });

  it('formats card money movements (US-F6.3)', () => {
    const receiveEntry: LogEntry = {
      id: 'card-money-1-p0',
      kind: 'card',
      players: [0],
      payload: {
        kind: 'card',
        event: 'receive-from-bank',
        playerId: 0,
        amount: 200,
      },
    };
    expect(formatLogEntry(receiveEntry, players, t)).toBe('Alice collected £200 from the Bank.');

    const payBankEntry: LogEntry = {
      id: 'card-money-2-p1',
      kind: 'card',
      players: [1],
      payload: {
        kind: 'card',
        event: 'pay-bank',
        playerId: 1,
        amount: 50,
      },
    };
    expect(formatLogEntry(payBankEntry, players, t)).toBe('Bob paid £50 to the Bank.');

    const repairsEntry: LogEntry = {
      id: 'card-money-3-p0',
      kind: 'card',
      players: [0],
      payload: {
        kind: 'card',
        event: 'repairs',
        playerId: 0,
        amount: 175,
        houses: 3,
        hotels: 1,
      },
    };
    expect(formatLogEntry(repairsEntry, players, t)).toBe(
      'Alice paid £175 to the Bank for repairs (3 houses, 1 hotels).',
    );

    const transferEntry: LogEntry = {
      id: 'card-transfer-4-p1',
      kind: 'card',
      players: [1, 0],
      payload: {
        kind: 'card',
        event: 'player-transfer',
        fromId: 1,
        toId: 0,
        amount: 10,
      },
    };
    expect(formatLogEntry(transferEntry, players, t)).toBe('Bob paid £10 to Alice.');
  });

  it('formats standard game setup and roll logs', () => {
    const setupEntry: LogEntry = {
      id: 'setup-1',
      kind: 'setup',
      payload: { kind: 'setup', event: 'started' },
    };
    expect(formatLogEntry(setupEntry, players, t)).toContain('Game started');

    const rollEntry: LogEntry = {
      id: 'roll-1-p0',
      kind: 'roll',
      players: [0],
      payload: {
        kind: 'roll',
        event: 'turn-roll',
        context: 'turn',
        playerId: 0,
        dice: [2, 3],
        total: 5,
      },
    };
    expect(formatLogEntry(rollEntry, players, t)).toBe('Alice rolled 2 + 3 = 5.');
  });

  it('formats Go To Jail card log as uniform jail sent entry (US-F6.4 / D28)', () => {
    const jailEntry: LogEntry = {
      id: 'jail-1-p0',
      kind: 'jail',
      players: [0],
      payload: {
        kind: 'jail',
        playerId: 0,
        source: 'card',
      },
    };
    expect(formatLogEntry(jailEntry, players, t)).toBe('Alice is sent to Jail.');
  });

  it('formats Go To Jail corner log as uniform jail sent entry (US-F7.3 / D28)', () => {
    const jailEntry: LogEntry = {
      id: 'jail-1-p0',
      kind: 'jail',
      players: [0],
      payload: {
        kind: 'jail',
        playerId: 0,
        source: 'go-to-jail',
      },
    };
    expect(formatLogEntry(jailEntry, players, t)).toBe('Alice is sent to Jail.');
  });

  it('formats use-goojf log (US-F6.5)', () => {
    const goojfEntry: LogEntry = {
      id: 'jail-2-p1',
      kind: 'jail',
      players: [1],
      payload: {
        kind: 'jail',
        event: 'use-goojf',
        playerId: 1,
      },
    };
    expect(formatLogEntry(goojfEntry, players, t)).toBe(
      'Bob used a Get Out of Jail Free card and was released.',
    );
  });

  it('formats build and sell log entries (US-F8.1, US-F8.6)', () => {
    const buildEntry: LogEntry = {
      id: 'build-1-p0',
      kind: 'build',
      players: [0],
      payload: {
        kind: 'build',
        playerId: 0,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        level: 1,
        amount: 50,
      },
    };
    expect(formatLogEntry(buildEntry, players, t)).toBe('Alice built a house on Old Kent Road for £50.');

    const hotelBuildEntry: LogEntry = {
      id: 'build-2-p0',
      kind: 'build',
      players: [0],
      payload: {
        kind: 'build',
        playerId: 0,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        level: 'hotel',
        amount: 50,
      },
    };
    expect(formatLogEntry(hotelBuildEntry, players, t)).toBe('Alice upgraded to a hotel on Old Kent Road for £50.');

    const sellEntry: LogEntry = {
      id: 'sell-1-p0',
      kind: 'sell',
      players: [0],
      payload: {
        kind: 'sell',
        playerId: 0,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        level: 0,
        amount: 25,
      },
    };
    expect(formatLogEntry(sellEntry, players, t)).toBe('Alice sold a house on Old Kent Road to the Bank for £25.');

    const hotelSellEntry: LogEntry = {
      id: 'sell-2-p0',
      kind: 'sell',
      players: [0],
      payload: {
        kind: 'sell',
        playerId: 0,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        level: 4,
        amount: 25,
      },
    };
    expect(formatLogEntry(hotelSellEntry, players, t)).toBe('Alice sold a hotel on Old Kent Road to the Bank for £25.');
  });

  it('formats mortgage and lift-mortgage log entries (US-F10.1, US-F10.2)', () => {
    const mortgageEntry: LogEntry = {
      id: 'mortgage-1-p0',
      kind: 'mortgage',
      players: [0],
      payload: {
        kind: 'mortgage',
        playerId: 0,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        amount: 30,
      },
    };
    expect(formatLogEntry(mortgageEntry, players, t)).toBe('Alice mortgaged Old Kent Road for £30.');

    const liftEntry: LogEntry = {
      id: 'lift-mortgage-1-p0',
      kind: 'lift-mortgage',
      players: [0],
      payload: {
        kind: 'lift-mortgage',
        playerId: 0,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        amount: 33,
      },
    };
    expect(formatLogEntry(liftEntry, players, t)).toBe('Alice lifted the mortgage on Old Kent Road for £33.');
  });

  it('formats both flat tax spaces as "paid {amount} tax to the Bank." (US-F7.1, Q3 wording)', () => {
    const incomeTax: LogEntry = {
      id: 'tax-1-p0',
      kind: 'tax',
      players: [0],
      payload: {
        kind: 'tax',
        playerId: 0,
        amount: 200, // Income Tax fixed amount
      },
    };
    expect(formatLogEntry(incomeTax, players, t)).toBe('Alice paid £200 tax to the Bank.');

    const luxuryTax: LogEntry = {
      id: 'tax-2-p1',
      kind: 'tax',
      players: [1],
      payload: {
        kind: 'tax',
        playerId: 1,
        amount: 100, // Luxury Tax fixed amount
      },
    };
    expect(formatLogEntry(luxuryTax, players, t)).toBe('Bob paid £100 tax to the Bank.');
  });

  it('formats trade log entries (US-F9.1)', () => {
    const tradeAccepted: LogEntry = {
      id: 'trade-1-p0',
      kind: 'trade',
      players: [0, 1],
      payload: {
        kind: 'trade',
        event: 'accepted',
        playerA: 0,
        playerB: 1,
      },
    };
    expect(formatLogEntry(tradeAccepted, players, t)).toBe('A trade between Alice and Bob was accepted.');

    const tradeOffered: LogEntry = {
      id: 'trade-2-p0',
      kind: 'trade',
      players: [0, 1],
      payload: {
        kind: 'trade',
        event: 'offered',
        fromId: 0,
        toId: 1,
      },
    };
    expect(formatLogEntry(tradeOffered, players, t)).toBe('Alice offers a trade to Bob.');

    const tradeRejected: LogEntry = {
      id: 'trade-3-p1',
      kind: 'trade',
      players: [0, 1],
      payload: {
        kind: 'trade',
        event: 'rejected',
        playerId: 1,
      },
    };
    expect(formatLogEntry(tradeRejected, players, t)).toBe('Bob rejected the trade offer.');
  });

  it('appends FR-L4 settlement annexes to the composite accepted entry (US-F9.3/F10.3)', () => {
    const entry: LogEntry = {
      id: 'trade-l4-1-p0',
      kind: 'trade',
      players: [0, 1],
      payload: {
        kind: 'trade',
        event: 'accepted',
        playerA: 0,
        playerB: 1,
        l4: [
          { spaceId: 1, buyerId: 1, variant: 'kept', interestCharged: 3, liftTotal: 36 },
          // 5 = Kings Cross station; 12 not used here — space 11 (pink) exists? use 5.
          { spaceId: 5, buyerId: 0, variant: 'lifted', interestCharged: 110 },
        ],
      },
    };
    const text = formatLogEntry(entry, players, t);
    expect(text).toContain('A trade between Alice and Bob was accepted.');
    // Space 1 / 5 render their localized board names via the translate service.
    expect(text).toContain(
      'Bob kept Golem Brewhouse mortgaged — £3 interest now; the later lift costs £36 (double interest pending).',
    );
    expect(text).toContain('Alice lifted the mortgage on Baltiysky — £110 interest to the Bank (FR-L4a).');
  });

  it('formats the l4-double lift variant distinctly (US-F10.3/D37)', () => {
    const entry: LogEntry = {
      id: 'lift-mortgage-double-1-p1',
      kind: 'lift-mortgage',
      players: [1],
      payload: {
        kind: 'lift-mortgage',
        playerId: 1,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        amount: 36,
        variant: 'l4-double',
      },
    };
    expect(formatLogEntry(entry, players, t)).toBe(
      'Bob lifted the double-interest mortgage on Old Kent Road for £36 (amount + 20%).',
    );
  });

  it('formats rent log entries including mortgaged zero-rent (US-F5.4, US-F5.1)', () => {
    const normalRent: LogEntry = {
      id: 'rent-1-p0',
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 50,
      },
    };
    expect(formatLogEntry(normalRent, players, t)).toBe(
      'Alice paid £50 rent to Bob — collected automatically, no roll blocked (D9).',
    );

    const mortgagedRent: LogEntry = {
      id: 'rent-2-p0',
      kind: 'rent',
      players: [0, 1],
      payload: {
        kind: 'rent',
        payerId: 0,
        recipientId: 1,
        amount: 0,
        mortgaged: true,
        spaceId: 1,
        spaceName: 'Old Kent Road',
        exemptReason: 'mortgaged',
      },
    };
    const formatted = formatLogEntry(mortgagedRent, players, t);
    expect(formatted).toContain('mortgaged — no rent due');
    expect(formatted).toBe('Old Kent Road is mortgaged — no rent due.');
  });

  it('formats debt events (pending, settled, bankrupt per D15 / US-F11.2)', () => {
    const pendingEntry: LogEntry = {
      id: 'debt-1',
      kind: 'debt',
      players: [0, 1],
      payload: {
        kind: 'debt',
        event: 'pending',
        debtorId: 0,
        creditorId: 1,
        amount: 100,
      },
    };
    expect(formatLogEntry(pendingEntry, players, t)).toBe(
      'Alice owes Bob £100 — settlement pending.',
    );

    const settledEntry: LogEntry = {
      id: 'debt-2',
      kind: 'debt',
      players: [0, 1],
      payload: {
        kind: 'debt',
        event: 'settled',
        debtorId: 0,
        amount: 100,
      },
    };
    expect(formatLogEntry(settledEntry, players, t)).toBe(
      'Alice settled his £100 debt — the claim closed.',
    );

    const bankruptEntry: LogEntry = {
      id: 'debt-3',
      kind: 'debt',
      players: [0, 1],
      payload: {
        kind: 'debt',
        event: 'bankrupt',
        debtorId: 0,
        creditorId: 1,
        amount: 100,
        forcedSaleValue: 40,
        cash: 10,
        mortgageTotal: 30,
      },
    };
    expect(formatLogEntry(bankruptEntry, players, t)).toBe(
      'Alice declared bankruptcy on £100 debt to Bob (forced-sale valuation £40: cash £10, mortgages £30).',
    );
  });
});
