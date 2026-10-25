/**
 * US-F12.1: pure deterministic state hash.
 *
 * Computes an FNV-1a 64-bit hash over the canonical JSON projection of
 * GameSnapshot (and optional command log).
 *
 * Domain-only: pure function, no framework, no IO, no timers.
 */
import type { GameSnapshot } from './game-snapshot';
import type { GameCommand } from './commands';

/**
 * Recursively canonicalizes data:
 * - BigInts are converted to hex strings (`0x...`).
 * - Object keys are sorted lexicographically.
 * - Arrays preserve order, canonicalizing their elements.
 */
export function canonicalize(val: unknown): unknown {
  if (val === null || typeof val !== 'object') {
    if (typeof val === 'bigint') {
      return val.toString(16);
    }
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(canonicalize);
  }
  const obj = val as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  const result: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    const prop = obj[key];
    if (prop !== undefined) {
      result[key] = canonicalize(prop);
    }
  }
  return result;
}

/** FNV-1a 64-bit hash returning a 16-character lowercase hex string. */
export function fnv1a64(input: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = (hash * prime) & mask;
  }
  return hash.toString(16).padStart(16, '0');
}

/**
 * Computes a deterministic 64-bit hex hash over the canonical projection of
 * the snapshot and optional commands.
 */
export function stateHash(snapshot: GameSnapshot, commands?: readonly GameCommand[]): string {
  const canonical = canonicalize(snapshot);
  const baseJson = JSON.stringify(canonical);
  if (commands && commands.length > 0) {
    const cmdJson = JSON.stringify(canonicalize(commands));
    return fnv1a64(`${baseJson}|commands:${cmdJson}`);
  }
  return fnv1a64(baseJson);
}
