import { describe, expect, it, vi } from 'vitest';
import { BrowserTimerSource } from './browser-timer.source';

describe('BrowserTimerSource', () => {
  it('schedules and cancels setTimeout', () => {
    vi.useFakeTimers();
    try {
      const source = new BrowserTimerSource();
      const fn = vi.fn();
      const cancel = source.setTimeout(fn, 100);

      expect(fn).not.toHaveBeenCalled();
      cancel();
      vi.advanceTimersByTime(150);
      expect(fn).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('schedules and cancels setInterval', () => {
    vi.useFakeTimers();
    try {
      const source = new BrowserTimerSource();
      const fn = vi.fn();
      const cancel = source.setInterval(fn, 100);

      vi.advanceTimersByTime(250);
      expect(fn).toHaveBeenCalledTimes(2);

      cancel();
      vi.advanceTimersByTime(200);
      expect(fn).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
