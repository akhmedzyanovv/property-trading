import { InjectionToken } from '@angular/core';
import type { RoomSession } from '../../../application/room/room-session';
import type { InviteHandoff } from '../../../application/room/invite-handoff';

/**
 * US-F1.1 ports for Presentation (adr-0002): components depend on these
 * tokens only; the concrete Infrastructure adapters are wired exclusively
 * in ./app.config.ts (composition root).
 */
export const ROOM_SESSION = new InjectionToken<RoomSession>('ROOM_SESSION');

export const INVITE_HANDOFF = new InjectionToken<InviteHandoff>('INVITE_HANDOFF');
