import { Component, computed, inject, linkedSignal } from '@angular/core';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../../domain/board/board-data';
import type { MessageId } from '../../../i18n/messages.en';
import type { LocalizedText } from '../../../../domain/localized-text';

@Component({
  selector: 'app-auction',
  templateUrl: './auction.component.html',
  styleUrl: './auction.component.css',
})
export class AuctionComponent {
  protected readonly store = inject(GameScreenStore);
  private readonly sink = inject(COMMAND_SINK);
  protected readonly translate = inject(TranslateService);

  protected readonly flow = computed(() => {
    const s = this.store.snapshot();
    return s.flow?.kind === 'auction' ? s.flow : null;
  });

  protected readonly me = computed(() => this.store.meId());
  protected readonly isMyTurn = computed(() => {
    const flow = this.flow();
    return flow !== null && flow.slot === this.me();
  });
  protected readonly hasPassed = computed(() => {
    const flow = this.flow();
    const me = this.me();
    return flow !== null && me !== null && flow.passed.includes(me);
  });

  protected readonly spaceId = computed(() => this.flow()?.space ?? null);
  protected readonly space = computed(() => {
    const id = this.spaceId();
    return id !== null ? BOARD_SPACES[id] : null;
  });
  protected readonly deed = computed(() => {
    const id = this.spaceId();
    return id !== null ? (TITLE_DEEDS[id] ?? null) : null;
  });

  protected readonly currentBid = computed(() => this.flow()?.currentBid ?? 0);
  protected readonly highBidderId = computed(() => this.flow()?.highBidder ?? null);
  protected readonly highBidder = computed(() => {
    const id = this.highBidderId();
    return id !== null ? this.store.playerById(id) : null;
  });
  protected readonly slotPlayer = computed(() => {
    const flow = this.flow();
    return flow !== null ? this.store.playerById(flow.slot) : null;
  });

  protected readonly myCash = computed(() => {
    const meId = this.me();
    if (meId === null) return 0;
    const me = this.store.playerById(meId);
    return me?.cash ?? 0;
  });

  protected readonly isShortage = computed(() => this.flow()?.cause === 'stock-shortage');
  protected readonly floor = computed(() => this.flow()?.floor ?? 50);
  protected readonly shortageItemName = computed(() =>
    this.flow()?.buildingType === 'hotel'
      ? this.translate.t('auction.item_hotel')
      : this.translate.t('auction.item_house'),
  );

  protected readonly minBid = computed(() =>
    this.isShortage() && this.currentBid() === 0 ? this.floor() : this.currentBid() + 1,
  );

  // Fast-play default: max(minBid, currentBid + 10) clamped to cash
  protected readonly defaultBid = computed(() => {
    const cur = this.currentBid();
    const cash = this.myCash();
    const min = this.minBid();
    const target = cur === 0 ? (this.isShortage() ? this.floor() : Math.min(cash, 10)) : cur + 10;
    return Math.min(cash, Math.max(min, target));
  });

  protected readonly bidAmount = linkedSignal<number>(() => this.defaultBid());

  protected readonly canPlaceBid = computed(() => {
    if (!this.isMyTurn()) return false;
    const amount = this.bidAmount();
    const min = this.minBid();
    const cash = this.myCash();
    if (amount < min) return false;
    if (amount > cash) return false;
    return amount >= 1 && Number.isInteger(amount);
  });

  protected readonly canIncrement10 = computed(() => {
    return this.isMyTurn() && this.bidAmount() + 10 <= this.myCash();
  });

  protected readonly canIncrement50 = computed(() => {
    return this.isMyTurn() && this.bidAmount() + 50 <= this.myCash();
  });

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected spaceName(view: { names?: LocalizedText; name?: string }): string {
    return this.translate.select(view.names ?? { en: view.name ?? '', ru: view.name ?? '' });
  }

  protected gbp(amount: number): string {
    return formatGBP(amount);
  }

  protected increment(delta: number): void {
    const next = this.bidAmount() + delta;
    if (next <= this.myCash()) {
      this.bidAmount.set(next);
    }
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    if (!Number.isNaN(value)) {
      this.bidAmount.set(value);
    }
  }

  protected placeBid(): void {
    if (!this.canPlaceBid()) return;
    this.sink.submit('bid', { amount: this.bidAmount() });
  }

  protected pass(): void {
    if (!this.isMyTurn()) return;
    this.sink.submit('pass');
  }
}
