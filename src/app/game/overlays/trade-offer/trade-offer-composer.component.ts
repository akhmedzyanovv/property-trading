import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GameScreenStore } from '../../../core/game/game-screen-store';
import { COMMAND_SINK } from '../../../core/game/game-state.token';
import { SituationOverlayService } from '../../../core/game/overlay/situation-overlay.service';
import { TranslateService } from '../../../i18n/translate.service';
import { formatGBP } from '../../../i18n/format-gbp';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../../domain/board/board-data';
import type { SpaceId } from '../../../../domain/board/space';
import type { CardDeckId } from '../../../../domain/board/cards';
import type { PlayerId, PlayerState } from '../../../../domain/game/player';
import type { TradeItems, TradeMortgageOption } from '../../../../domain/game/game-snapshot';
import { canProposeTrade, canTransferProperty } from '../../../../domain/game/trade/trade-rules';
import { calculateL4Installment, calculateLiftCost } from '../../../../domain/game/mortgage/mortgage-rules';
import type { MessageId } from '../../../i18n/messages.en';

interface PropertyItemView {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly allowed: boolean;
  readonly reason: string | null;
  readonly isMortgaged: boolean;
}

@Component({
  selector: 'app-trade-offer-composer',
  imports: [FormsModule],
  templateUrl: './trade-offer-composer.component.html',
  styleUrl: './trade-offer-composer.component.css',
})
export class TradeOfferComposerComponent {
  protected readonly store = inject(GameScreenStore);
  private readonly sink = inject(COMMAND_SINK);
  private readonly overlay = inject(SituationOverlayService);
  protected readonly translate = inject(TranslateService);

  protected readonly snapshot = computed(() => this.store.snapshot());
  protected readonly me = computed(() => this.store.meId());
  protected readonly myPlayer = computed(() => {
    const me = this.me();
    return me !== null ? this.store.playerById(me) : null;
  });

  protected readonly flow = computed(() => {
    const s = this.snapshot();
    return s.flow?.kind === 'trade-offer' ? s.flow : null;
  });

  // Mode:
  // 'composer': no active trade-offer flow
  // 'review': incoming offer awaiting my response (flow.to === me && stage === 'proposed')
  // 'awaiting_response': my offer awaiting counterparty response (flow.from === me && stage === 'proposed')
  // 'confirm': counterparty accepted, awaiting my final confirmation (flow.from === me && stage === 'awaiting-confirmation')
  // 'bystander': another trade is active in the room
  protected readonly mode = computed(() => {
    const flow = this.flow();
    const me = this.me();
    if (!flow) return 'composer';
    const stage = flow.stage ?? 'proposed';
    if (stage === 'proposed') {
      if (flow.to === me) return 'review';
      if (flow.from === me) return 'awaiting_response';
      return 'bystander';
    }
    if (stage === 'awaiting-confirmation') {
      if (flow.from === me) return 'confirm';
      return 'bystander';
    }
    return 'bystander';
  });

  // Counterparty selection for composer mode
  protected readonly otherPlayers = computed(() => {
    const me = this.me();
    return this.snapshot().players.filter((p) => p.id !== me && !p.bankrupt);
  });

  protected readonly selectedTargetId = signal<PlayerId | null>(null);

  protected readonly targetPlayer = computed<PlayerState | null>(() => {
    const others = this.otherPlayers();
    const sel = this.selectedTargetId();
    if (sel !== null) {
      const found = others.find((p) => p.id === sel);
      if (found) return found;
    }
    return others[0] ?? null;
  });

  // Composer selections
  protected readonly offeredCash = signal<number>(0);
  protected readonly requestedCash = signal<number>(0);

  protected readonly offeredProperties = signal<Set<SpaceId>>(new Set());
  protected readonly requestedProperties = signal<Set<SpaceId>>(new Set());

  protected readonly offeredGoojf = signal<CardDeckId[]>([]);
  protected readonly requestedGoojf = signal<CardDeckId[]>([]);

  // US-F10.3/D40: one FR-L4 batch (a)/(b) choice per buyer, whatever the
  // number of mortgaged deeds incoming. Review mode answers for the offered
  // side, confirm mode answers for the requested side (D39).
  protected readonly l4Choice = signal<TradeMortgageOption | null>(null);

  protected selectL4Choice(option: TradeMortgageOption): void {
    this.l4Choice.set(option);
  }

  /** The traded deeds the viewer of a review-mode offer receives. */
  protected readonly receivedMortgagedDeeds = computed<readonly SpaceId[]>(() => {
    const flow = this.flow();
    if (!flow || flow.to !== this.me() || (flow.stage ?? 'proposed') !== 'proposed') return [];
    const s = this.snapshot();
    return (flow.offered?.properties ?? []).filter((id) => s.mortgaged[id] === true);
  });

  /** The traded deeds the initiator of a confirm-mode offer receives. */
  protected readonly confirmMortgagedDeeds = computed<readonly SpaceId[]>(() => {
    const flow = this.flow();
    if (!flow || flow.from !== this.me() || flow.stage !== 'awaiting-confirmation') return [];
    const s = this.snapshot();
    return (flow.requested?.properties ?? []).filter((id) => s.mortgaged[id] === true);
  });

  /**
   * FR-L4 batch amounts for the radio pair — always the Σ of per-deed
   * rounded charges, never round(Σm): lift = Σ round(m×1.1 (marked: ×1.2));
   * keep = Σ round(m×0.1); keepLiftTotal = the later Σ round(m×1.2) preview.
   */
  protected readonly l4View = computed<null | {
    readonly lift: number;
    readonly keep: number;
    readonly keepLiftTotal: number;
  }>(() => {
    const deeds =
      this.mode() === 'review' ? this.receivedMortgagedDeeds() : this.confirmMortgagedDeeds();
    if (deeds.length === 0) return null;
    const s = this.snapshot();
    let lift = 0;
    let keep = 0;
    let keepLiftTotal = 0;
    for (const id of deeds) {
      const deed = TITLE_DEEDS[id];
      if (!deed) continue;
      lift += calculateLiftCost(deed.mortgageValue, s.doubleInterestPending[id] === true);
      keep += calculateL4Installment(deed.mortgageValue);
      keepLiftTotal += calculateLiftCost(deed.mortgageValue, true);
    }
    return { lift, keep, keepLiftTotal };
  });

  protected readonly canAccept = computed(() => {
    const mode = this.mode();
    if (mode === 'review') {
      return this.receivedMortgagedDeeds().length === 0 || this.l4Choice() !== null;
    }
    if (mode === 'confirm') {
      return this.confirmMortgagedDeeds().length === 0 || this.l4Choice() !== null;
    }
    return true;
  });

  // Property views
  protected readonly myProperties = computed<PropertyItemView[]>(() => {
    const s = this.snapshot();
    const me = this.me();
    if (me === null) return [];
    const ownedSpaces = Object.entries(s.ownership)
      .filter(([, owner]) => owner === me)
      .map(([id]) => Number(id) as SpaceId);

    return ownedSpaces.map((spaceId) => {
      const space = BOARD_SPACES[spaceId];
      const check = canTransferProperty(s, spaceId, me);
      return {
        spaceId,
        name: this.translate.select(space?.names),
        allowed: check.allowed,
        reason: check.allowed ? null : this.translate.t(`trade.reason.${check.reason}` as MessageId),
        isMortgaged: check.allowed ? check.isMortgaged : s.mortgaged[spaceId] === true,
      };
    });
  });

  protected readonly targetProperties = computed<PropertyItemView[]>(() => {
    const s = this.snapshot();
    const target = this.targetPlayer();
    if (!target) return [];
    const ownedSpaces = Object.entries(s.ownership)
      .filter(([, owner]) => owner === target.id)
      .map(([id]) => Number(id) as SpaceId);

    return ownedSpaces.map((spaceId) => {
      const space = BOARD_SPACES[spaceId];
      const check = canTransferProperty(s, spaceId, target.id);
      return {
        spaceId,
        name: this.translate.select(space?.names),
        allowed: check.allowed,
        reason: check.allowed ? null : this.translate.t(`trade.reason.${check.reason}` as MessageId),
        isMortgaged: check.allowed ? check.isMortgaged : s.mortgaged[spaceId] === true,
      };
    });
  });

  protected parseCash(val: unknown): number {
    if (typeof val === 'number') {
      return Number.isNaN(val) ? 0 : Math.max(0, Math.floor(val));
    }
    if (typeof val === 'string') {
      const parsed = parseInt(val, 10);
      return Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
    }
    return 0;
  }

  protected onOfferedCashChange(value: unknown): void {
    this.offeredCash.set(this.parseCash(value));
  }

  protected onRequestedCashChange(value: unknown): void {
    this.requestedCash.set(this.parseCash(value));
  }

  protected readonly canSendOffer = computed(() => {
    const me = this.me();
    const target = this.targetPlayer();
    if (me === null || !target) return false;

    const offer: TradeItems = {
      cash: this.parseCash(this.offeredCash()),
      properties: Array.from(this.offeredProperties()),
      goojf: this.offeredGoojf(),
    };
    const request: TradeItems = {
      cash: this.parseCash(this.requestedCash()),
      properties: Array.from(this.requestedProperties()),
      goojf: this.requestedGoojf(),
    };

    const hasAnyItem =
      offer.cash > 0 ||
      offer.properties.length > 0 ||
      offer.goojf.length > 0 ||
      request.cash > 0 ||
      request.properties.length > 0 ||
      request.goojf.length > 0;

    if (!hasAnyItem) return false;

    const res = canProposeTrade(this.snapshot(), me, target.id, offer, request);
    return res.allowed;
  });

  // Formatting helpers
  protected gbp(amount: number): string {
    return formatGBP(amount);
  }

  protected t(id: MessageId, params?: Record<string, string | number>): string {
    return this.translate.t(id, params);
  }

  protected propertyName(spaceId: SpaceId): string {
    return this.translate.select(BOARD_SPACES[spaceId]?.names);
  }

  protected isMortgaged(spaceId: SpaceId): boolean {
    return this.snapshot().mortgaged[spaceId] === true;
  }

  protected playerName(id: PlayerId): string {
    return this.store.playerById(id)?.name ?? 'Player';
  }

  /** US-F9.2: a held GOOJF card is rendered from the catalog by deck, never as a raw deck id. */
  protected goojfLabel(card: CardDeckId): string {
    return this.t(card === 'chance' ? 'trade_composer.goojf_chance' : 'trade_composer.goojf_chest');
  }

  protected offeredCashValue(): number {
    return this.flow()?.offered?.cash ?? 0;
  }

  protected requestedCashValue(): number {
    return this.flow()?.requested?.cash ?? 0;
  }

  protected offeredPropertiesList(): readonly SpaceId[] {
    return this.flow()?.offered?.properties ?? [];
  }

  protected requestedPropertiesList(): readonly SpaceId[] {
    return this.flow()?.requested?.properties ?? [];
  }

  protected offeredGoojfCount(): number {
    return this.flow()?.offered?.goojf?.length ?? 0;
  }

  protected requestedGoojfCount(): number {
    return this.flow()?.requested?.goojf?.length ?? 0;
  }

  // Selection actions
  protected selectTarget(id: PlayerId): void {
    this.selectedTargetId.set(id);
    this.requestedCash.set(0);
    this.requestedProperties.set(new Set());
    this.requestedGoojf.set([]);
  }

  protected toggleOfferedProperty(spaceId: SpaceId): void {
    const next = new Set(this.offeredProperties());
    if (next.has(spaceId)) next.delete(spaceId);
    else next.add(spaceId);
    this.offeredProperties.set(next);
  }

  protected toggleRequestedProperty(spaceId: SpaceId): void {
    const next = new Set(this.requestedProperties());
    if (next.has(spaceId)) next.delete(spaceId);
    else next.add(spaceId);
    this.requestedProperties.set(next);
  }

  protected toggleOfferedGoojf(card: CardDeckId): void {
    const cur = [...this.offeredGoojf()];
    const idx = cur.indexOf(card);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(card);
    this.offeredGoojf.set(cur);
  }

  protected toggleRequestedGoojf(card: CardDeckId): void {
    const cur = [...this.requestedGoojf()];
    const idx = cur.indexOf(card);
    if (idx >= 0) cur.splice(idx, 1);
    else cur.push(card);
    this.requestedGoojf.set(cur);
  }

  // Submission actions
  protected sendOffer(): void {
    const target = this.targetPlayer();
    if (!target) return;
    const offer: TradeItems = {
      cash: this.parseCash(this.offeredCash()),
      properties: Array.from(this.offeredProperties()),
      goojf: this.offeredGoojf(),
    };
    const request: TradeItems = {
      cash: this.parseCash(this.requestedCash()),
      properties: Array.from(this.requestedProperties()),
      goojf: this.requestedGoojf(),
    };
    this.sink.submit('trade', { to: target.id, offer, request });
  }

  protected accept(): void {
    // US-F10.3/D39: the batch (a)/(b) choice rides on the accept payload;
    // undefined exactly when the mortgage-free batch needs no prompt.
    const choice = this.l4Choice();
    this.sink.submit('accept-trade', choice ? { mortgageOption: choice } : undefined);
  }

  protected reject(): void {
    this.sink.submit('reject-trade');
  }

  protected close(): void {
    this.overlay.close();
  }
}
