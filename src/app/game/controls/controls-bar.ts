import { Component, inject } from '@angular/core';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { SituationKind } from '../../../domain/game/game-snapshot';

/**
 * Controls bar (UI-14): an empty placeholder area — state→available-controls
 * mapping lands in US-F13.3.
 *
 * REMOVE-IN F13.3: the temporary dev buttons below open the six situation
 * overlay stubs and issue no game commands (UI-14/NFR-5 untouched).
 */
@Component({
  selector: 'app-controls-bar',
  templateUrl: './controls-bar.html',
  styleUrl: './controls-bar.css',
})
export class ControlsBar {
  private readonly overlays = inject(SituationOverlayService);

  /** TEMP dev hook (REMOVE-IN F13.3). */
  protected readonly devKinds: readonly SituationKind[] = [
    'auction',
    'buy-offer',
    'jail',
    'trade',
    'settlement',
    'insolvency',
  ];

  protected open(kind: SituationKind): void {
    this.overlays.open(kind);
  }
}
