/**
 * Port (US-F2.2, D24): starts the game. The composition root supplies the
 * closure that reads the room's seat ledger, builds the interim D23 roster
 * and derives the deterministic initial state from it; no cross-peer
 * protocol exists here (the F12.1 message surface is peer-agnostic work).
 */
export interface GameStart {
  start(): void;
}
