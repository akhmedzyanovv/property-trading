/**
 * US-F1.1 / adr-0001: the room topic is the URL-borne room identity —
 * URL = topic = room, with no registry. Topics are generated here from
 * injected random bytes and validated anywhere one enters from a URL.
 * Per ADR-0005 (US-F2.4) the topic is also the deck-seed source: its
 * 80-bit value folds deterministically into the two deck seeds.
 */

/** A validated room topic: 16 characters from the room alphabet. */
export type Topic = string;

/** Random bytes a topic is generated from (80 bits of entropy). */
export const TOPIC_BYTES = 10;

/** Encoded topic length (10 bytes = 80 bits = 16 base-32 digits). */
export const TOPIC_LENGTH = 16;

/**
 * Unambiguous URL-safe alphabet: base-32 digits without `i`/`l`/`o`/`u`
 * (visually confusable or vowel-sensitive) — safe to read off a screen,
 * copy by hand, and type in a URL.
 */
export const TOPIC_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz';

const TOPIC_PATTERN = new RegExp(`^[${TOPIC_ALPHABET}]{${TOPIC_LENGTH}}$`);

export class InvalidTopicError extends Error {
  constructor(value: string) {
    super(`not a valid room topic: "${value}"`);
    this.name = 'InvalidTopicError';
  }
}

/** Validates a raw string (e.g. a URL segment) as a Topic; null if malformed. */
export function parseTopic(value: string): Topic | null {
  return TOPIC_PATTERN.test(value) ? value : null;
}

/**
 * Decodes a Topic back to its 80-bit value — the exact inverse of
 * {@link createTopicFromBytes}: the base-32 digits map one-to-one onto the
 * 10 random bytes, big-endian first byte leftmost (ADR-0005 deck-seed input).
 * Pure and validated like every other topic entry point (NFR-2).
 *
 * @throws InvalidTopicError when `topic` is not `{@link TOPIC_LENGTH}` long
 *   over {@link TOPIC_ALPHABET} (mirrors the parseTopic posture — a topic
 *   that cannot be trusted refuses loudly rather than mutating games).
 */
export function topicValue(topic: Topic): bigint {
  if (topic.length !== TOPIC_LENGTH) throw new InvalidTopicError(topic);
  let value = 0n;
  for (const char of topic) {
    const digit = TOPIC_ALPHABET.indexOf(char);
    if (digit === -1) throw new InvalidTopicError(topic);
    value = (value * 32n) + BigInt(digit);
  }
  return value;
}

/**
 * Encodes exactly `TOPIC_BYTES` random bytes into a Topic. Pure: the caller
 * injects randomness (NFR-2-style testability — no global crypto here).
 *
 * @throws RangeError when `bytes` is not exactly {@link TOPIC_BYTES} long.
 */
export function createTopicFromBytes(bytes: Uint8Array): Topic {
  if (bytes.length !== TOPIC_BYTES) {
    throw new RangeError(
      `a topic needs exactly ${TOPIC_BYTES} bytes of randomness, got ${bytes.length}`,
    );
  }
  let value = 0n;
  for (const byte of bytes) {
    if (byte > 0xff) throw new RangeError(`byte out of range: ${byte}`);
    value = (value << 8n) | BigInt(byte);
  }
  let digits = '';
  for (let i = 0; i < TOPIC_LENGTH; i += 1) {
    digits = TOPIC_ALPHABET[Number(value % 32n)] + digits;
    value /= 32n;
  }
  return digits;
}
