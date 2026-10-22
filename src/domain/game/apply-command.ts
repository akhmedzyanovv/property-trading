import type { GameCommand } from './commands';
import type { GameSnapshot } from './game-snapshot';
import { applyRollOffRoll } from './start/roll-off';

/**
 * US-F2.3 — the engine command dispatcher, state-based: the same 'roll' family
 * is reused by the F3.1 turn rolls later, so dispatch inspects the snapshot
 * (roll-off actively open or not), not the command kind alone. Pure —
 * the input state is never mutated.
 *
 * @throws Error on unknown command kinds, on a roll while no roll-off is open
 * (that 'roll' belongs to US-F3.1 turn game play), and on every
 * `applyRollOffRoll` guard (bad dice, ineligible/duplicate roller).
 */
export function applyCommand(state: GameSnapshot, command: GameCommand): GameSnapshot {
  switch (command.kind) {
    case 'roll':
      if (state.rollOff !== null) return applyRollOffRoll(state, command);
      // The roll-off is over or never opened — the future turn-game roll.
      throw new Error(
        state.players.length === 0
          ? 'no started game is on the table yet — a "roll" command needs the US-F2.3 opening roll-off or the US-F3.1 turn game'
          : 'a "roll" command cannot be applied to this state — the turn roll depends on US-F3.1',
      );
    default: {
      // Exhaustiveness reminder: a new command kind must land here explicitly
      // (single-member unions do not narrow to `never`, hence the peek).
      const kind = (command as { readonly kind: string }).kind;
      throw new Error(`unknown command kind: ${kind}`);
    }
  }
}
