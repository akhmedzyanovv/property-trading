import { Component, computed, inject } from '@angular/core';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../../domain/board/board-data';
import type { SiteDeed, StationDeed, TitleDeed } from '../../../../domain/board/title-deed';
import type { MessageId } from '../../../i18n/messages.en';
import type { LocalizedText } from '../../../../domain/localized-text';

@Component({
  selector: 'app-buy-offer',
  templateUrl: './buy-offer.component.html',
  styleUrl: './buy-offer.component.css',
})
export class BuyOfferComponent {
  protected readonly store = inject(GameScreenStore);
  private readonly sink = inject(COMMAND_SINK);
  private readonly overlay = inject(SituationOverlayService);
  protected readonly translate = inject(TranslateService);

  private readonly flow = computed(() => {
    const s = this.store.snapshot();
    return s.flow?.kind === 'buy-decision' ? s.flow : null;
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

  protected readonly buyer = computed(() => {
    const flow = this.flow();
    return flow ? this.store.playerById(flow.player) : null;
  });

  protected readonly cash = computed(() => this.buyer()?.cash ?? 0);
  protected readonly price = computed(() => this.deed()?.price ?? 0);
  protected readonly canAfford = computed(() => this.cash() >= this.price());

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected spaceName(view: { names?: LocalizedText; name?: string }): string {
    return this.translate.select(view.names ?? { en: view.name ?? '', ru: view.name ?? '' });
  }

  protected gbp(amount: number): string {
    return formatGBP(amount);
  }

  protected siteDeed(deed: TitleDeed | null): SiteDeed | null {
    return deed && 'rentSchedule' in deed ? deed : null;
  }

  protected stationDeed(deed: TitleDeed | null): StationDeed | null {
    return deed && 'rentScale' in deed ? deed : null;
  }

  protected buy(): void {
    this.sink.submit('buy');
    this.overlay.close();
  }

  protected decline(): void {
    this.sink.submit('decline-buy');
    this.overlay.close();
  }
}
