import { describe, expect, it } from 'vitest';

import { createTopicFromBytes, parseTopic, TOPIC_ALPHABET, TOPIC_LENGTH } from './topic';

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
