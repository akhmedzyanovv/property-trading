import { Component, computed, inject } from '@angular/core';
import { GameScreenStore } from '../../core/game/game-screen-store';
import { RoomSessionStore } from '../../core/room/room-session-store';
import { SituationOverlayService } from '../../core/game/overlay/situation-overlay.service';
import { COMMAND_SINK } from '../../core/game/game-state.token';
import { SituationKind } from '../../../domain/game/game-snapshot';
import { ControlId, ControlView, ReasonView, StatusView } from '../../../domain/game/view/controls-mapping';
import { TranslateService } from '../../i18n/translate.service';
import { formatGBP } from '../../i18n/format-gbp';
import type { MessageId } from '../../i18n/messages.en';

/**
 * Controls bar (US-F13.3, UI-14/NFR-5): renders EXACTLY the control set the
 * binding state→controls mapping emits. Labels, reasons, and status are
 * resolved through the i18n TranslateService.
 */
@Component({
  selector: 'app-controls-bar',
  templateUrl: './controls-bar.html',
  styleUrl: './controls-bar.css',
})
export class ControlsBar {
  protected readonly store = inject(GameScreenStore);
  protected readonly room = inject(RoomSessionStore);
  private readonly overlays = inject(SituationOverlayService);
  private readonly sink = inject(COMMAND_SINK);
  protected readonly translate = inject(TranslateService);

  /** What pressing each mapped control does; the mapping owns existence/availability. */
  private static readonly PRESS: Readonly<Record<ControlId, { readonly overlay?: SituationKind; readonly submits: boolean }>> = {
    'roll': { submits: true },
    'buy': { submits: true },
    'decline-buy': { submits: true },
    'bid': { overlay: 'auction', submits: false },
    'pass': { overlay: 'auction', submits: true },
    'pay-jail': { overlay: 'jail', submits: true },
    'use-goojf': { submits: true },
    'build-sell': { submits: false },
    'build': { submits: false },
    'sell': { submits: false },
    'trade': { overlay: 'trade', submits: false },
    'mortgage-lift': { submits: false },
    'mortgage': { submits: false },
    'lift-mortgage': { submits: false },
    'accept-trade': { overlay: 'trade', submits: true },
    'reject-trade': { overlay: 'trade', submits: true },
    'settlement': { overlay: 'settlement', submits: false },
    'insolvency': { overlay: 'insolvency', submits: false },
    'declare-bankruptcy': { submits: true },
    'accept-settlement': { overlay: 'settlement', submits: true },
    'reject-settlement': { overlay: 'settlement', submits: true },
    'counter-settlement': { overlay: 'settlement', submits: false },
    'pay-debt': { submits: true },
    'winner-screen': { submits: false },
    'close-room': { submits: false },
  };

  protected readonly statusText = computed<string | null>(() => {
    const status = this.store.controlsStatus();
    return status ? this.formatStatus(status) : null;
  });

  protected controlLabel(view: ControlView): string {
    if (view.id === 'roll') {
      const snap = this.store.snapshot();
      if (snap.rollOff) {
        const me = this.store.meId();
        if (snap.rollOff.rolls[me] !== undefined) {
          return this.translate.t('control.roll');
        }
        return this.translate.t(
          snap.rollOff.round === 1 ? 'control.roll_first_turn' : 'control.roll_tie_break',
        );
      }
      if (snap.turn?.doublesRollAgain) {
        return this.translate.t('control.roll_again');
      }
      return this.translate.t('control.roll');
    }
    return this.translate.t(`control.${view.id}` as MessageId);
  }

  protected formatReason(reason?: ReasonView): string | null {
    if (!reason) return null;
    const params: Record<string, string | number> = reason.params ? { ...reason.params } : {};
    if (reason.code === 'not-enough-cash' && typeof params['amount'] === 'number') {
      params['amount'] = formatGBP(params['amount']);
    }
    return this.translate.t(`reason.${reason.code}` as MessageId, params);
  }

  protected formatStatus(status: StatusView): string {
    const params: Record<string, string | number> = status.params ? { ...status.params } : {};
    if (status.code === 'auction-highest-bid' && typeof params['amount'] === 'number') {
      params['amount'] = formatGBP(params['amount']);
    }
    return this.translate.t(`status.${status.code}` as MessageId, params);
  }

  protected press(id: ControlId): void {
    if (id === 'build-sell') {
      this.store.openBuildSell();
      return;
    }
    if (id === 'mortgage-lift') {
      this.store.openMortgageLift();
      return;
    }
    if (id === 'winner-screen') {
      this.store.openWinnerModal();
      return;
    }
    if (id === 'close-room') {
      this.room.closeRoom();
      return;
    }
    const action = ControlsBar.PRESS[id];
    if (action.overlay) this.overlays.open(action.overlay);
    if (action.submits) this.sink.submit(id);
  }
}
