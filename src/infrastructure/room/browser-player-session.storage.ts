import type { PlayerSessionStorage } from '../../application/room/player-session-storage';
import { isValidReconnectToken, type PlayerSessionRecord } from '../../domain/room/reconnect';

const STORAGE_KEY_PREFIX = 'pt_session_';

export class BrowserPlayerSessionStorage implements PlayerSessionStorage {
  private readonly memory = new Map<string, string>();

  save(record: PlayerSessionRecord): void {
    const data = JSON.stringify(record);
    const key = `${STORAGE_KEY_PREFIX}${record.topic}`;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(key, data);
      }
    } catch {
      // Fallback to in-memory on storage exceptions (e.g. quota/privacy)
    }
    this.memory.set(key, data);
  }

  load(topic: string): PlayerSessionRecord | null {
    const key = `${STORAGE_KEY_PREFIX}${topic}`;
    let raw: string | null = null;
    try {
      if (typeof sessionStorage !== 'undefined') {
        raw = sessionStorage.getItem(key);
      }
    } catch {
      // Fallback
    }
    if (raw === null) {
      raw = this.memory.get(key) ?? null;
    }
    if (raw === null) return null;

    try {
      const parsed = JSON.parse(raw);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        typeof parsed.topic === 'string' &&
        typeof parsed.seat === 'number' &&
        typeof parsed.totalPlayers === 'number' &&
        typeof parsed.peerId === 'string' &&
        isValidReconnectToken(parsed.token)
      ) {
        return {
          topic: parsed.topic,
          seat: parsed.seat,
          totalPlayers: parsed.totalPlayers,
          token: parsed.token,
          peerId: parsed.peerId,
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  clear(topic?: string): void {
    if (topic !== undefined) {
      const key = `${STORAGE_KEY_PREFIX}${topic}`;
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(key);
        }
      } catch {
        // Swallow
      }
      this.memory.delete(key);
    } else {
      try {
        if (typeof sessionStorage !== 'undefined') {
          const keysToRemove: string[] = [];
          for (let i = 0; i < sessionStorage.length; i += 1) {
            const k = sessionStorage.key(i);
            if (k && k.startsWith(STORAGE_KEY_PREFIX)) keysToRemove.push(k);
          }
          for (const k of keysToRemove) sessionStorage.removeItem(k);
        }
      } catch {
        // Swallow
      }
      for (const k of Array.from(this.memory.keys())) {
        if (k.startsWith(STORAGE_KEY_PREFIX)) this.memory.delete(k);
      }
    }
  }
}
