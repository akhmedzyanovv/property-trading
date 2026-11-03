import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../../domain/board/board-data';
import type { SpaceId } from '../../../../domain/board/space';
import { canTransferProperty } from '../../../../domain/game/trade/trade-rules';
import type { PropertySettlementOffer } from '../../../../domain/game/game-snapshot';
import type { MessageId } from '../../../i18n/messages.en';

export interface SettlablePropertyView {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly allowed: boolean;
  readonly reason: string | null;
  readonly isMortgaged: boolean;
  readonly defaultValuation: number;
}

@Component({
  selector: 'app-settlement',
  imports: [FormsModule],
  templateUrl: './settlement.component.html',
  styleUrl: './settlement.component.css',
})
export class SettlementComponent {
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
  protected readonly isCreditor = computed(() => this.me() === this.flow()?.creditor);

  protected readonly canPayInFull = computed(() => {
    const f = this.flow();
    const d = this.debtor();
    return f !== null && d !== null && d !== undefined && d.cash >= f.amount;
  });

  // Local state for proposal/counter form
  readonly cashInput = signal<number>(0);
  protected readonly selectedProps = signal<Map<SpaceId, number>>(new Map());
  protected readonly counterMode = signal<boolean>(false);

  // Available properties owned by the debtor
  readonly debtorProperties = computed<readonly SettlablePropertyView[]>(() => {
    const s = this.snapshot();
    const f = this.flow();
    if (!f) return [];

    const result: SettlablePropertyView[] = [];
    for (const [idStr, ownerId] of Object.entries(s.ownership)) {
      if (ownerId === f.debtor) {
        const spaceId = Number(idStr) as SpaceId;
        const deed = TITLE_DEEDS[spaceId];
        const space = BOARD_SPACES[spaceId];
        if (!deed || !space) continue;

        const check = canTransferProperty(s, spaceId, f.debtor);
        const name = this.translate.select(space.names);
        result.push({
          spaceId,
          name,
          allowed: check.allowed,
          reason: check.allowed ? null : check.reason,
          isMortgaged: s.mortgaged[spaceId] === true,
          defaultValuation: deed.price,
        });
      }
    }
    return result;
  });

  // Active proposal in the flow
  protected readonly proposal = computed(() => this.flow()?.proposal ?? null);

  // Proposal items resolved for display
  protected readonly proposalProperties = computed(() => {
    const p = this.proposal();
    if (!p) return [];
    return p.properties.map((prop) => {
      const space = BOARD_SPACES[prop.spaceId];
      const name = space ? this.translate.select(space.names) : `Space ${prop.spaceId}`;
      const isMortgaged = this.snapshot().mortgaged[prop.spaceId] === true;
      return {
        ...prop,
        name,
        isMortgaged,
      };
    });
  });

  protected readonly totalProposalValuation = computed(() => {
    const p = this.proposal();
    if (!p) return 0;
    return p.cash + p.properties.reduce((sum, item) => sum + item.valuation, 0);
  });

  protected readonly currentFormValuation = computed(() => {
    const cash = Number(this.cashInput()) || 0;
    const propSum = Array.from(this.selectedProps().values()).reduce((sum, v) => sum + (Number(v) || 0), 0);
    return cash + propSum;
  });

  // Presentation mode
  protected readonly mode = computed<'bystander' | 'propose' | 'counter' | 'review' | 'waiting'>(() => {
    const f = this.flow();
    if (!f) return 'bystander';
    if (!this.isDebtor() && !this.isCreditor()) return 'bystander';

    const p = this.proposal();
    if (this.counterMode()) return 'counter';

    if (!p) {
      return this.isDebtor() ? 'propose' : 'waiting';
    }

    // A proposal exists
    if (p.proposedBy === this.me()) {
      return 'waiting';
    } else {
      return 'review';
    }
  });

  protected isSelected(spaceId: SpaceId): boolean {
    return this.selectedProps().has(spaceId);
  }

  protected getValuation(spaceId: SpaceId): number {
    return this.selectedProps().get(spaceId) ?? 0;
  }

  toggleProperty(prop: SettlablePropertyView): void {
    if (!prop.allowed) return;
    const current = new Map(this.selectedProps());
    if (current.has(prop.spaceId)) {
      current.delete(prop.spaceId);
    } else {
      current.set(prop.spaceId, prop.defaultValuation);
    }
    this.selectedProps.set(current);
  }

  updateValuation(spaceId: SpaceId, value: number): void {
    const current = new Map(this.selectedProps());
    current.set(spaceId, Math.max(0, Math.floor(value)));
    this.selectedProps.set(current);
  }

  protected startCounter(): void {
    const p = this.proposal();
    if (p) {
      this.cashInput.set(p.cash);
      const map = new Map<SpaceId, number>();
      for (const item of p.properties) {
        map.set(item.spaceId, item.valuation);
      }
      this.selectedProps.set(map);
    }
    this.counterMode.set(true);
  }

  protected cancelCounter(): void {
    this.counterMode.set(false);
  }

  protected submitProposal(): void {
    const cash = Math.max(0, Math.floor(Number(this.cashInput()) || 0));
    const properties: PropertySettlementOffer[] = Array.from(this.selectedProps().entries()).map(
      ([spaceId, valuation]) => ({ spaceId, valuation }),
    );

    if (this.counterMode() || this.isCreditor()) {
      this.sink.submit('counter-settlement', { cash, properties });
      this.counterMode.set(false);
    } else {
      this.sink.submit('settlement', { cash, properties });
    }
  }

  protected accept(): void {
    this.sink.submit('accept-settlement');
  }

  protected reject(): void {
    this.sink.submit('reject-settlement');
  }

  protected payDebt(): void {
    this.sink.submit('pay-debt');
  }

  protected openInsolvency(): void {
    this.overlay.open('insolvency');
  }

  protected close(): void {
    this.overlay.close();
  }

  protected formatMoney(amount: number): string {
    return formatGBP(amount);
  }

  protected reasonText(reason: string): string {
    const key = `settlement.reason.${reason.replace(/-/g, '_')}` as MessageId;
    return this.translate.t(key);
  }
}
