import { Injectable, Type, computed, inject, signal } from '@angular/core';
import { SituationKind } from '../../../../domain/game/game-snapshot';
import { SITUATION_OVERLAYS } from './situation-overlay.token';

/**
 * Registry-driven state channel for situation overlays: `open(kind)` selects
 * the registered stub/real component, `close()` clears it; the OverlayHost
 * owns the native `<dialog>` and modal behaviours (focus, ESC, backdrop).
 */
@Injectable({ providedIn: 'root' })
export class SituationOverlayService {
  private readonly overlays = inject(SITUATION_OVERLAYS);

  private readonly activeKind = signal<SituationKind | null>(null);

  /** Kind of the open overlay, or null when none is open. */
  readonly kind = computed(() => this.activeKind());

  /** Component registered for the open overlay, or null. */
  readonly component = computed<Type<unknown> | null>(() => {
    const kind = this.activeKind();
    return kind ? (this.overlays[kind] ?? null) : null;
  });

  /** Opens the overlay registered for `kind`; unknown kinds are ignored. */
  open(kind: SituationKind): void {
    if (this.overlays[kind]) this.activeKind.set(kind);
  }

  /** Closes whatever overlay is open (also invoked on dialog close events). */
  close(): void {
    this.activeKind.set(null);
  }
}
