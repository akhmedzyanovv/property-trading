import { InjectionToken } from '@angular/core';
import type { RoomSession } from '../../../application/room/room-session';
import type { RoomTransport } from '../../../application/room/room-transport';
import type { InviteHandoff } from '../../../application/room/invite-handoff';
import type { MeshSync } from '../../../application/game/mesh-sync';

/**
 * US-F1.1 ports for Presentation (adr-0002): components depend on these
 * tokens only; the concrete Infrastructure adapters are wired exclusively
 * in ./app.config.ts (composition root).
 */
export const ROOM_SESSION = new InjectionToken<RoomSession>('ROOM_SESSION');

export const ROOM_TRANSPORT = new InjectionToken<RoomTransport>('ROOM_TRANSPORT');

export const INVITE_HANDOFF = new InjectionToken<InviteHandoff>('INVITE_HANDOFF');

export const MESH_SYNC = new InjectionToken<MeshSync>('MESH_SYNC');

