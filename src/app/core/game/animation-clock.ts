import { Injectable, InjectionToken } from '@angular/core';

/**
 * Presentation-only pacing driver for token movement (US-F13.2, D18).
 * Schedules delayed callbacks; tests inject a manual driver so playback
 * cadence is stepped deterministically without fake timers.
 */
export interface AnimationClock {
  /** Runs `callback` after `delayMs`; returns a cancel function. */
  schedule(delayMs: number, callback: () => void): () => void;
}

/** Default implementation for real play: macrotask timers. */
@Injectable({ providedIn: 'root' })
export class TimeoutAnimationClock implements AnimationClock {
  schedule(delayMs: number, callback: () => void): () => void {
    const handle = setTimeout(callback, Math.max(0, delayMs));
    return () => clearTimeout(handle);
  }
}

export const ANIMATION_CLOCK: InjectionToken<AnimationClock> = new InjectionToken<
  AnimationClock
>('AnimationClock', {
  providedIn: 'root',
  factory: () => new TimeoutAnimationClock(),
});
