import type { CancelTimer, TimerSource } from '../../application/common/timer-source';

/**
 * Infrastructure adapter: wraps the browser/node timers (setInterval, setTimeout).
 */
export class BrowserTimerSource implements TimerSource {
  setInterval(callback: () => void, ms: number): CancelTimer {
    const handle = setInterval(callback, ms);
    return () => clearInterval(handle);
  }

  setTimeout(callback: () => void, ms: number): CancelTimer {
    const handle = setTimeout(callback, ms);
    return () => clearTimeout(handle);
  }
}
