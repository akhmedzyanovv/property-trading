import { Component, computed, inject } from '@angular/core';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import type { MessageId } from '../../../i18n/messages.en';
import type { ReasonView } from '../../../../domain/game/view/controls-mapping';

/**
 * UI-7 — Jail Turn Dialog (US-F7.4, US-F7.5).
 *
 * Offers the jailed player exactly three release methods each jailed turn:
 * 1. Pay £50 fine to the Bank before rolling.
 * 2. Use a held Get Out Of Jail Free card (hidden if none held).
 * 3. Roll for doubles (doubles release and move; failure advances jailed turn count,
 *    and 3rd failed roll auto-fines £50 and moves).
 */
@Component({
  selector: 'app-jail',
  templateUrl: './jail.component.html',
  styleUrl: './jail.component.css',
})
export class JailComponent {
  private readonly store = inject(GameScreenStore);
  private readonly sink = inject(COMMAND_SINK);
  private readonly overlay = inject(SituationOverlayService);
  protected readonly translate = inject(TranslateService);

  protected readonly me = computed(() => this.store.playerById(this.store.meId() ?? -1));
  protected readonly isMyTurn = computed(() => this.store.snapshot().turn?.player === this.store.meId());
  protected readonly currentTurnNumber = computed(() => Math.min(3, (this.me()?.jailTurns ?? 0) + 1));
  protected readonly hasCash = computed(() => (this.me()?.cash ?? 0) >= 50);
  protected readonly goojfCount = computed(() => this.me()?.goojfCards ?? 0);

  /**
   * D35 (US-F7.4 AC-6): the pay exit is disabled when cash < £50 and the reason
   * stays visible (UI-14). Prefer the reason the binding controls mapping
   * already attaches to the `pay-jail` control (same `not-enough-cash` reason
   * the Buy control uses); fall back to the same catalog key locally.
   */
  protected readonly payReason = computed<ReasonView | null>(() => {
    if (this.hasCash()) return null;
    const mapped = this.store.controls().find((c) => c.id === 'pay-jail');
    return (mapped?.disabled && mapped.reason) ? mapped.reason : { code: 'not-enough-cash', params: { amount: 50 } };
  });

  protected readonly payReasonText = computed<string | null>(() => {
    const reason = this.payReason();
    if (!reason) return null;
    const raw = reason.params?.['amount'];
    const params: Record<string, string | number> = { amount: typeof raw === 'number' ? formatGBP(raw) : (raw ?? '') };
    return this.translate.t(`reason.${reason.code}` as MessageId, params);
  });

  payFine(): void {
    this.sink.submit('pay-jail');
    this.overlay.close();
  }

  useGoojf(): void {
    this.sink.submit('use-goojf');
    this.overlay.close();
  }

  rollDoubles(): void {
    this.sink.submit('roll');
    this.overlay.close();
  }

  openBuildSell(): void {
    this.sink.submit('build-sell');
  }

  openMortgageLift(): void {
    this.sink.submit('mortgage-lift');
  }

  close(): void {
    this.overlay.close();
  }

  formatMoney(val: number): string {
    return formatGBP(val);
  }
}
