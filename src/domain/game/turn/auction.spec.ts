import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../start/initial-state';
import { defaultRoster } from '../start/roster';
import { applyCommand } from '../apply-command';
import type { GameCommand, RollCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { SpaceId } from '../../board/space';
import { deriveControls } from '../view/controls-mapping';

const TOPIC_A = '0123456789abcdef';

function started(count = 2): GameSnapshot {
  return createInitialGameState(defaultRoster(count), TOPIC_A);
}

function roll(id: number, a: number, b: number): RollCommand {
  return { kind: 'roll', playerId: id, dice: [a, b] };
}

function decidedGame(): GameSnapshot {
  // 2 seats: seat 0 rolls 3+2=5, seat 1 rolls 1+1=2 -> seat 0 takes turn
  const cmds: readonly GameCommand[] = [roll(0, 3, 2), roll(1, 1, 1)];
  return cmds.reduce(applyCommand, started(2));
}

function landAndDecline(doubles = false): GameSnapshot {
  const base = decidedGame();
  // Seat 0 rolls: if non-doubles 1+2=3 -> space 3. If doubles: 2+2=4 -> space 4 is Income Tax, so let's use space 1 (no doubles) or space 6 (doubles 3+3=6 -> The Angel, Islington, £100).
  const dice: [number, number] = doubles ? [3, 3] : [1, 2];
  const afterRoll = applyCommand(base, roll(0, dice[0], dice[1]));
  return applyCommand(afterRoll, { kind: 'decline-buy', playerId: 0 });
}

describe('US-F4.2 — Immediate auction on decline (Domain)', () => {
  it('TC-F4.2.1: two-player auction: bid, higher bid, pass, automatic sale to winner', () => {
    const auctionState = landAndDecline(false);

    // Initial auction state after decline
    expect(auctionState.flow).toEqual({
      kind: 'auction',
      space: 3,
      highBidder: null,
      slot: 0,
      passed: [],
      currentBid: 0,
      cause: 'decline',
    });

    // During auction, any-time controls and rolls are blocked (AC-7)
    const p0Controls = deriveControls(auctionState, 0);
    const p1Controls = deriveControls(auctionState, 1);
    expect(p0Controls.controls.find((c) => c.id === 'trade')?.disabled).toBe(true);
    expect(p0Controls.controls.find((c) => c.id === 'trade')?.reason?.code).toBe('auction-in-progress');
    expect(p0Controls.controls.find((c) => c.id === 'roll')?.disabled).toBe(true);
    expect(p1Controls.controls.find((c) => c.id === 'trade')?.disabled).toBe(true);

    // Step 2 & 3: First bidder (Player 0) bids £1 (AC-2: no opening minimum beyond £1 quantum)
    const afterBid1 = applyCommand(auctionState, { kind: 'bid', playerId: 0, amount: 1 });
    expect(afterBid1.flow).toMatchObject({
      kind: 'auction',
      highBidder: 0,
      currentBid: 1,
      slot: 1,
      passed: [],
    });

    // Step 4: Player 1 bids £11 (strictly higher amount in turn order)
    const afterBid2 = applyCommand(afterBid1, { kind: 'bid', playerId: 1, amount: 11 });
    expect(afterBid2.flow).toMatchObject({
      kind: 'auction',
      highBidder: 1,
      currentBid: 11,
      slot: 0,
      passed: [],
    });

    // Step 5: Player 0 passes -> only Player 1 standing -> automatic sale executes! (AC-5)
    const p1CashBefore = afterBid2.players[1].cash;
    const finalState = applyCommand(afterBid2, { kind: 'pass', playerId: 0 });

    // Flow resolved
    expect(finalState.flow).toBeNull();
    // Player 1 won the deed
    expect(finalState.ownership[3 as SpaceId]).toBe(1);
    // Player 1 debited exactly £11 to Bank
    expect(finalState.players[1].cash).toBe(p1CashBefore - 11);
    // Player 0 not charged
    expect(finalState.players[0].cash).toBe(1500);

    // Won log entry present
    const wonLog = finalState.log.find(
      (l) => l.payload.kind === 'auction' && l.payload.event === 'won',
    );
    expect(wonLog?.payload).toMatchObject({
      kind: 'auction',
      event: 'won',
      winnerId: 1,
      amount: 11,
    });

    // Turn concludes normally (rotated to player 1)
    expect(finalState.turn?.player).toBe(1);
    expect(finalState.turn?.phase).toBe('awaiting-roll');
  });

  it('TC-F4.2.2: the declining player can bid and win (decliner bids, other passes)', () => {
    const auctionState = landAndDecline(false);

    // Player 0 (the decliner) bids £10
    const afterBid = applyCommand(auctionState, { kind: 'bid', playerId: 0, amount: 10 });
    expect(afterBid.flow).toMatchObject({
      highBidder: 0,
      currentBid: 10,
      slot: 1,
    });

    // Player 1 passes
    const finalState = applyCommand(afterBid, { kind: 'pass', playerId: 1 });

    // Player 0 wins at £10 instead of printed price £60
    expect(finalState.flow).toBeNull();
    expect(finalState.ownership[3 as SpaceId]).toBe(0);
    expect(finalState.players[0].cash).toBe(1500 - 10);
    expect(finalState.players[1].cash).toBe(1500);

    const wonLog = finalState.log.find(
      (l) => l.payload.kind === 'auction' && l.payload.event === 'won',
    );
    expect(wonLog?.payload).toMatchObject({
      winnerId: 0,
      amount: 10,
    });

    // Non-doubles roll -> turn rotated to player 1
    expect(finalState.turn?.player).toBe(1);
  });

  it('TC-F4.2.3: all players pass: property remains unsold with the Bank and turn concludes normally', () => {
    // 1) Test non-doubles roll
    const auctionNonDoubles = landAndDecline(false);
    const p0Pass = applyCommand(auctionNonDoubles, { kind: 'pass', playerId: 0 });
    expect(p0Pass.flow).toMatchObject({
      highBidder: null,
      passed: [0],
      slot: 1,
    });
    const finalNonDoubles = applyCommand(p0Pass, { kind: 'pass', playerId: 1 });

    expect(finalNonDoubles.flow).toBeNull();
    // Deed remains unowned
    expect(finalNonDoubles.ownership[3 as SpaceId]).toBeUndefined();
    // No player cash debited
    expect(finalNonDoubles.players[0].cash).toBe(1500);
    expect(finalNonDoubles.players[1].cash).toBe(1500);
    // Non-doubles -> advances to player 1
    expect(finalNonDoubles.turn?.player).toBe(1);
    expect(finalNonDoubles.turn?.phase).toBe('awaiting-roll');

    // 2) Test doubles roll: doubles 3+3=6 lands on space 6 (The Angel, Islington, £100)
    const auctionDoubles = landAndDecline(true);
    expect(auctionDoubles.positions[0]).toBe(6 as SpaceId);
    expect(auctionDoubles.turn?.doublesRollAgain).toBe(true);

    const p0DoublesPass = applyCommand(auctionDoubles, { kind: 'pass', playerId: 0 });
    const finalDoubles = applyCommand(p0DoublesPass, { kind: 'pass', playerId: 1 });

    expect(finalDoubles.flow).toBeNull();
    expect(finalDoubles.ownership[6 as SpaceId]).toBeUndefined();
    // Doubles -> player 0 retains turn with Roll again
    expect(finalDoubles.turn?.player).toBe(0);
    expect(finalDoubles.turn?.phase).toBe('awaiting-roll');
    expect(finalDoubles.turn?.doublesRollAgain).toBe(true);
  });

  it('handles multi-player turn rotation and passed players skipped', () => {
    // 3 players: seat 0 takes turn, lands on space 3, declines
    const base3 = createInitialGameState(defaultRoster(3), TOPIC_A);
    const decided3 = [roll(0, 4, 3), roll(1, 1, 1), roll(2, 1, 2)].reduce(applyCommand, base3);
    const landed3 = applyCommand(decided3, roll(0, 1, 2));
    const auction3 = applyCommand(landed3, { kind: 'decline-buy', playerId: 0 });

    expect(auction3.flow).toMatchObject({ slot: 0, passed: [] });

    // P0 bids £20 -> slot becomes P1
    const s1 = applyCommand(auction3, { kind: 'bid', playerId: 0, amount: 20 });
    expect(s1.flow).toMatchObject({ slot: 1, highBidder: 0, currentBid: 20 });

    // P1 passes -> slot becomes P2
    const s2 = applyCommand(s1, { kind: 'pass', playerId: 1 });
    expect(s2.flow).toMatchObject({ slot: 2, passed: [1], highBidder: 0, currentBid: 20 });

    // P2 bids £30 -> slot rotates back to P0 (skipping passed P1!)
    const s3 = applyCommand(s2, { kind: 'bid', playerId: 2, amount: 30 });
    expect(s3.flow).toMatchObject({ slot: 0, highBidder: 2, currentBid: 30 });

    // P0 passes -> P2 is only standing bidder -> P2 wins for £30
    const final3 = applyCommand(s3, { kind: 'pass', playerId: 0 });
    expect(final3.flow).toBeNull();
    expect(final3.ownership[3 as SpaceId]).toBe(2);
    expect(final3.players[2].cash).toBe(1500 - 30);
  });

  it('rejects invalid bids and out-of-order actions', () => {
    const auction = landAndDecline(false);

    // Out of turn bid
    expect(() => applyCommand(auction, { kind: 'bid', playerId: 1, amount: 10 })).toThrow(
      /it is player 0's bidding slot/,
    );

    // Out of turn pass
    expect(() => applyCommand(auction, { kind: 'pass', playerId: 1 })).toThrow(
      /it is player 0's bidding slot/,
    );

    // Zero or negative bid
    expect(() => applyCommand(auction, { kind: 'bid', playerId: 0, amount: 0 })).toThrow(
      /must be a positive integer/,
    );
    expect(() => applyCommand(auction, { kind: 'bid', playerId: 0, amount: -5 })).toThrow(
      /must be a positive integer/,
    );

    // Non-integer bid
    expect(() => applyCommand(auction, { kind: 'bid', playerId: 0, amount: 10.5 })).toThrow(
      /must be a positive integer/,
    );

    // Player 0 bids £50
    const after50 = applyCommand(auction, { kind: 'bid', playerId: 0, amount: 50 });

    // Player 1 bids <= currentBid
    expect(() => applyCommand(after50, { kind: 'bid', playerId: 1, amount: 50 })).toThrow(
      /strictly greater than current bid £50/,
    );
    expect(() => applyCommand(after50, { kind: 'bid', playerId: 1, amount: 40 })).toThrow(
      /strictly greater than current bid £50/,
    );

    // Player bids more than cash
    expect(() => applyCommand(after50, { kind: 'bid', playerId: 1, amount: 99999 })).toThrow(
      /cannot bid £99999 with cash balance £1500/,
    );

    // Already passed player cannot bid or pass
    const p1Pass = applyCommand(after50, { kind: 'pass', playerId: 1 });
    // P0 won because P1 was the only other player, so auction is already closed
    expect(p1Pass.flow).toBeNull();
  });

  it('AC-8: deterministic command replay reproduces exact auction outcome', () => {
    const auction = landAndDecline(false);
    const cmds: readonly GameCommand[] = [
      { kind: 'bid', playerId: 0, amount: 5 },
      { kind: 'bid', playerId: 1, amount: 15 },
      { kind: 'pass', playerId: 0 },
    ];

    const finalA = cmds.reduce(applyCommand, auction);
    const finalB = cmds.reduce(applyCommand, auction);

    expect(finalA).toEqual(finalB);
    expect(finalA.ownership[3 as SpaceId]).toBe(1);
    expect(finalA.players[1].cash).toBe(1500 - 15);
  });

  describe('US-F8.5 — Shortage auction resolution', () => {
    function shortageAuctionState(): GameSnapshot {
      const base = decidedGame();
      return {
        ...base,
        flow: {
          kind: 'auction',
          cause: 'stock-shortage',
          buildingType: 'house',
          floor: 50,
          currentBid: 0,
          highBidder: null,
          slot: 0,
          passed: [],
        },
      };
    }

    it('rejects opening bids below floor, accepts bids >= floor (AC-1)', () => {
      const state = shortageAuctionState();
      expect(() => applyCommand(state, { kind: 'bid', playerId: 0, amount: 49 })).toThrow(
        /opening bid £49 must be at least the floor £50/,
      );

      const afterBid = applyCommand(state, { kind: 'bid', playerId: 0, amount: 50 });
      expect(afterBid.flow).toMatchObject({
        currentBid: 50,
        highBidder: 0,
        slot: 1,
      });
    });

    it('winner pays bid to Bank, receives unplacedHouses, and preserves turn state (AC-3)', () => {
      const state = shortageAuctionState();
      const p1Bid = applyCommand(state, { kind: 'bid', playerId: 0, amount: 60 });
      const p1Pass = applyCommand(p1Bid, { kind: 'pass', playerId: 1 });

      expect(p1Pass.flow).toBeNull();
      expect(p1Pass.players[0].cash).toBe(1500 - 60);
      expect(p1Pass.players[0].unplacedHouses).toBe(1);
      expect(p1Pass.turn?.phase).toBe('awaiting-roll');
      expect(p1Pass.turn?.player).toBe(0);
    });

    it('closes quietly without charges or stock changes when all pass (zero bids)', () => {
      const state = shortageAuctionState();
      const pass0 = applyCommand(state, { kind: 'pass', playerId: 0 });
      const pass1 = applyCommand(pass0, { kind: 'pass', playerId: 1 });

      expect(pass1.flow).toBeNull();
      expect(pass1.players[0].cash).toBe(1500);
      expect(pass1.players[1].cash).toBe(1500);
      expect(pass1.players[0].unplacedHouses).toBeUndefined();
      expect(pass1.turn?.phase).toBe('awaiting-roll');
    });
  });
});
