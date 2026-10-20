import { describe, expect, it } from 'vitest';

// US-F0.3 smoke test: proves the plain-Node Vitest lane runs green on the
// Domain layer before any game data exists (FR-B1–B3 land in F2). Deliberately
// mirrors the NFR-2 reducer shape and contains no Angular/RxJS/DOM/timer code
// (eslint.config.js would reject any violation).
describe('domain lane (smoke)', () => {
  it('executes pure TypeScript commands through a reduce in plain Node', () => {
    const applyCommand = (state: number, command: number) => state + command;
    const state = [1, 2, 3].reduce(applyCommand, 0);
    expect(state).toBe(6);
  });
});
