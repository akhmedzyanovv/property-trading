import type { PlayerSessionRecord } from '../../domain/room/reconnect';

export interface PlayerSessionStorage {
  save(record: PlayerSessionRecord): void;
  load(topic: string): PlayerSessionRecord | null;
  clear(topic?: string): void;
}
