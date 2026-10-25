import { InjectionToken } from '@angular/core';
import type { TimerSource } from '../../../application/common/timer-source';

/** Port token for TimerSource (US-F12.1). */
export const TIMER_SOURCE = new InjectionToken<TimerSource>('TIMER_SOURCE');
