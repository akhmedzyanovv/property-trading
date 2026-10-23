import { describe, expect, it } from 'vitest';

import {
  InvalidTopicError,
  createTopicFromBytes,
  parseTopic,
  topicValue,
  TOPIC_ALPHABET,
  TOPIC_LENGTH,
} from './topic';

const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);

describe('createTopicFromBytes', () => {
  it('encodes 10 random bytes into a 16-character topic', () => {
    // 0x00… is the smallest value: all digits are the alphabet's own '0'.
    expect(createTopicFromBytes(bytes(0, 0, 0, 0, 0, 0, 0, 0, 0, 0))).toBe(
      TOPIC_ALPHABET[0].repeat(TOPIC_LENGTH),
    );
    expect(
      createTopicFromBytes(bytes(0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x12, 0x34)),
    ).toHaveLength(TOPIC_LENGTH);
  });

  it('uses only the unambiguous URL-safe alphabet', () => {
    const topic = createTopicFromBytes(
      bytes(0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x12, 0x34),
    );
    for (const char of topic) expect(TOPIC_ALPHABET).toContain(char);
  });

  it('is deterministic for the same bytes and distinct for different bytes', () => {
    const first = bytes(0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a);
    const second = bytes(0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0b);
    expect(createTopicFromBytes(first)).toBe(createTopicFromBytes(first));
    expect(createTopicFromBytes(first)).not.toBe(createTopicFromBytes(second));
  });

  it('rejects the wrong amount of randomness', () => {
    expect(() => createTopicFromBytes(bytes(0, 0))).toThrow(RangeError);
    expect(() => createTopicFromBytes(new Uint8Array(11))).toThrow(RangeError);
  });
});

describe('parseTopic', () => {
  it('accepts any generated topic (round trip)', () => {
    const topic = createTopicFromBytes(
      bytes(0xde, 0xad, 0xbe, 0xef, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06),
    );
    expect(parseTopic(topic)).toBe(topic);
  });

  it('rejects empty, wrong-length, uppercase and confusable inputs', () => {
    expect(parseTopic('')).toBeNull();
    expect(parseTopic('0123456789abcde')).toBeNull(); // 15 chars
    expect(parseTopic('0123456789abcdefg')).toBeNull(); // 17 chars
    expect(parseTopic('0123456789ABCDEF')).toBeNull(); // not lowercase
    expect(parseTopic('0123456789abcdei')).toBeNull(); // i excluded
    expect(parseTopic('0123456789abcdel')).toBeNull(); // l excluded
    expect(parseTopic('0123456789abcdeo')).toBeNull(); // o excluded
    expect(parseTopic('0123456789abcdeu')).toBeNull(); // u excluded
    expect(parseTopic('0123456789abcdefgh-')).toBeNull(); // hyphen not in alphabet
    expect(parseTopic(' 0123456789abcde ')).toBeNull(); // whitespace
  });
});

describe('topicValue (US-F2.4 — the ADR-0005 deck-seed input)', () => {
  it('is the exact inverse of createTopicFromBytes: round-trip over 80 bits', () => {
    const byteVectors: readonly (readonly number[])[] = [
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // all-zero: the smallest 80-bit value
      [0x01, 0x23, 0x45, 0x67, 0x89, 0xab, 0xcd, 0xef, 0x12, 0x34],
      [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff], // max
      [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01], // high bit boundaries
      [0xde, 0xad, 0xbe, 0xef, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06],
    ];
    for (const vector of byteVectors) {
      const topic = createTopicFromBytes(new Uint8Array(vector));
      // Recompose the same 80-bit value byte-wise and require equality.
      let expected = 0n;
      for (const byte of vector) expected = (expected << 8n) | BigInt(byte);
      expect(topicValue(topic), topic).toBe(expected);
      expect(
        createTopicFromBytesBytes(topicValue(topic)),
        topic, // decode → encode stays lossless
      ).toBe(topic);
    }
  });

  it('rejects a digit outside the topic alphabet', () => {
    expect(() => topicValue('0123456789abcdei')).toThrow(InvalidTopicError); // i excluded
    expect(() => topicValue('0123456789ABCDEF')).toThrow(InvalidTopicError); // not lowercase
  });

  it.each(['', '0123456789abcde', '0123456789abcdefg', '0123456789abcdefgh-'])(
    'rejects length ≠ 16: %p',
    (bad) => {
      expect(() => topicValue(bad)).toThrow(InvalidTopicError);
    },
  );
});

/** Re-encodes an 80-bit value through the createTopicFromBytes digit loop. */
function createTopicFromBytesBytes(value: bigint): string {
  let rest = value;
  let digits = '';
  for (let i = 0; i < TOPIC_LENGTH; i += 1) {
    digits = TOPIC_ALPHABET[Number(rest % 32n)] + digits;
    rest /= 32n;
  }
  return digits;
}
