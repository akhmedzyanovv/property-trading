import { beforeEach, describe, expect, it } from 'vitest';
import { BrowserPlayerSessionStorage } from './browser-player-session.storage';
import type { PlayerSessionRecord } from '../../domain/room/reconnect';

describe('BrowserPlayerSessionStorage', () => {
  let storage: BrowserPlayerSessionStorage;

  beforeEach(() => {
    storage = new BrowserPlayerSessionStorage();
    storage.clear();
  });

  it('saves and loads a player session record', () => {
    const record: PlayerSessionRecord = {
      topic: '0123456789abcdef',
      seat: 1,
      totalPlayers: 3,
      token: '0123456789abcdef',
      peerId: 'peer-abc',
    };
    storage.save(record);
    const loaded = storage.load('0123456789abcdef');
    expect(loaded).toEqual(record);
  });

  it('returns null when no record exists', () => {
    expect(storage.load('nonexistenttopic1')).toBeNull();
  });

  it('clears specific record by topic', () => {
    const record: PlayerSessionRecord = {
      topic: '0123456789abcdef',
      seat: 0,
      totalPlayers: 2,
      token: '0123456789abcdef',
      peerId: 'peer-1',
    };
    storage.save(record);
    storage.clear('0123456789abcdef');
    expect(storage.load('0123456789abcdef')).toBeNull();
  });
});
