/**
 * US-F12.1: Timer abstraction port.
 *
 * Inner layers (Application/Domain) depend on this port rather than global
 * window.setInterval / window.setTimeout, ensuring testability without
 * relying on real timers or globals.
 */

export type CancelTimer = () => void;

export interface TimerSource {
  setInterval(callback: () => void, ms: number): CancelTimer;
  setTimeout(callback: () => void, ms: number): CancelTimer;
}
