import { createTopicFromBytes, TOPIC_LENGTH, TOPIC_ALPHABET } from './topic';

export type ReconnectToken = string;

export interface PlayerSessionRecord {
  readonly topic: string;
  readonly seat: number;
  readonly totalPlayers: number;
  readonly token: ReconnectToken;
  readonly peerId: string;
}

const TOKEN_PATTERN = new RegExp(`^[${TOPIC_ALPHABET}]{${TOPIC_LENGTH}}$`);

export function isValidReconnectToken(token: unknown): token is ReconnectToken {
  return typeof token === 'string' && token.length === TOPIC_LENGTH && TOKEN_PATTERN.test(token);
}

export function createReconnectToken(bytes: Uint8Array): ReconnectToken {
  return createTopicFromBytes(bytes);
}
