import { Component, inject } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { COMMAND_SINK } from '../../core/game/game-state.token';
import { DEV_SCENARIO_SWITCHER } from '../../core/game/dev-scenario.token';
import { SituationKind } from '../../../domain/game/game-snapshot';
import { ControlId } from '../../../domain/game/view/controls-mapping';

/**
 * Controls bar (US-F13.3, UI-14/NFR-5): renders EXACTLY the control set the
 * binding state→controls mapping emits — nothing the engine's turn-lock would
 * reject is ever pressed, unavailable-but-applicable controls render disabled
 * with their reason, state-impossible ones are absent. Press behaviour:
 * overlay-flow controls open their situation dialog, others submit through
 * the CommandSink port (fixture stand-in until the engine lands).
 */
@Component({
  selector: 'app-controls-bar',
  templateUrl: './controls-bar.html',
  styleUrl: './controls-bar.css',
})
export class ControlsBar {
  protected readonly store = inject(GameScreenStore);
  private readonly overlays = inject(SituationOverlayService);
  private readonly sink = inject(COMMAND_SINK);
  protected readonly dev = inject(DEV_SCENARIO_SWITCHER);

  /** What pressing each mapped control does; the mapping owns existence/availability. */
  private static readonly PRESS: Readonly<Record<ControlId, { readonly overlay?: SituationKind; readonly submits: boolean }>> = {
    'roll': { submits: true },
    'buy': { overlay: 'buy-offer', submits: true },
    'decline-buy': { overlay: 'auction', submits: true },
    'bid': { overlay: 'auction', submits: true },
    'pass': { overlay: 'auction', submits: true },
    'pay-jail': { overlay: 'jail', submits: true },
    'use-goojf': { overlay: 'jail', submits: true },
    'build-sell': { submits: false },
    'trade': { overlay: 'trade', submits: false },
    'mortgage-lift': { submits: false },
    'accept-trade': { overlay: 'trade', submits: true },
    'reject-trade': { overlay: 'trade', submits: true },
    'settlement': { overlay: 'settlement', submits: true },
    'insolvency': { overlay: 'insolvency', submits: true },
    'accept-settlement': { overlay: 'settlement', submits: true },
    'reject-settlement': { overlay: 'settlement', submits: true },
    'counter-settlement': { overlay: 'settlement', submits: true },
    'winner-screen': { submits: false },
    'close-room': { submits: true },
  };

  protected press(id: ControlId): void {
    const action = ControlsBar.PRESS[id];
    if (action.overlay) this.overlays.open(action.overlay);
    if (action.submits) this.sink.submit(id);
  }

  /** Dev strip only (REMOVE-IN engine landing, F2/F3). */
  protected onScenarioChange(event: Event): void {
    const key = (event.target as HTMLSelectElement).value;
    this.dev?.select(key);
  }
}
