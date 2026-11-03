import { Component, computed, inject } from '@angular/core';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import { calculateForcedSaleValue, canDeclareBankruptcy } from '../../../../domain/game/debt/insolvency-rules';
import { canSellFromSite } from '../../../../domain/game/building/building-rules';
import { canMortgageProperty } from '../../../../domain/game/mortgage/mortgage-rules';
import type { SpaceId } from '../../../../domain/board/space';
import type { MessageId } from '../../../i18n/messages.en';

@Component({
  selector: 'app-insolvency-wizard',
  templateUrl: './insolvency-wizard.component.html',
  styleUrl: './insolvency-wizard.component.css',
})
export class InsolvencyWizardComponent {
  protected readonly store = inject(GameScreenStore);
  private readonly sink = inject(COMMAND_SINK);
  private readonly overlay = inject(SituationOverlayService);
  protected readonly translate = inject(TranslateService);

  protected readonly snapshot = computed(() => this.store.snapshot());
  protected readonly me = computed(() => this.store.meId());

  protected readonly flow = computed(() => {
    const s = this.snapshot();
    return s.flow?.kind === 'debt-resolution' ? s.flow : null;
  });

  protected readonly debtor = computed(() => {
    const f = this.flow();
    return f ? this.store.playerById(f.debtor) : null;
  });

  protected readonly creditor = computed(() => {
    const f = this.flow();
    if (!f) return null;
    if (f.creditor === 'bank') {
      return { id: -1, name: this.translate.t('common.bank') };
    }
    return this.store.playerById(f.creditor);
  });

  protected readonly isDebtor = computed(() => this.me() === this.flow()?.debtor);

  protected readonly valuation = computed(() => {
    const s = this.snapshot();
    const f = this.flow();
    if (!f) return null;
    return calculateForcedSaleValue(s, f.debtor);
  });

  protected readonly canPayInFull = computed(() => {
    const f = this.flow();
    const d = this.debtor();
    return f !== null && d !== null && d !== undefined && d.cash >= f.amount;
  });

  protected readonly bankruptcyCheck = computed(() => {
    const s = this.snapshot();
    const me = this.me();
    return canDeclareBankruptcy(s, me);
  });

  protected readonly canDeclare = computed(() => this.bankruptcyCheck().allowed);

  protected sellBuilding(spaceId: SpaceId): void {
    this.sink.submit('sell', { spaceId });
  }

  protected canSellSite(spaceId: SpaceId): boolean {
    const s = this.snapshot();
    const me = this.me();
    return canSellFromSite(s, spaceId, me).allowed;
  }

  protected mortgageProp(spaceId: SpaceId): void {
    this.sink.submit('mortgage', { spaceId });
  }

  protected canMortgage(spaceId: SpaceId): boolean {
    const s = this.snapshot();
    const me = this.me();
    return canMortgageProperty(s, spaceId, me).allowed;
  }

  protected payDebt(): void {
    this.sink.submit('pay-debt');
  }

  protected declareBankruptcy(): void {
    this.sink.submit('declare-bankruptcy');
  }

  protected switchToSettlement(): void {
    this.overlay.open('settlement');
  }

  protected close(): void {
    this.overlay.close();
  }

  protected formatMoney(amount: number): string {
    return formatGBP(amount);
  }

  protected refusalReasonText(reason: string): string {
    const key = `reason.${reason}` as MessageId;
    return this.translate.t(key);
  }
}
