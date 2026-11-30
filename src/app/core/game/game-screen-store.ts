import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { isGameStarted, LOBBY_STATE } from '../../../domain/game/start/initial-state';
import { PlayerId, PlayerState } from '../../../domain/game/player';
import { SpaceId } from '../../../domain/board/space';
import { TITLE_DEEDS, BOARD_SPACES } from '../../../domain/board/board-data';
import { deedForSpace } from '../../../domain/game/view/deed-view';
import {
  deriveControls,
  deriveControlsLayout,
  type ControlsLayoutView,
  type ControlView,
  type StatusView,
} from '../../../domain/game/view/controls-mapping';
import type { BuildingLevel } from '../../../domain/game/game-snapshot';
import { GAME_STATE_SOURCE, MY_PLAYER_ID } from './game-state.token';
import { TokenAnimationService } from './token-animation.service';
import type { BoardToken } from '../../game/board/board-token';
import { calculateNetWorth } from '../../../domain/game/view/net-worth';

/**
 * One explicit seam: converts GameStateSource pushes into Angular signals
 * (adr-0002). Everything the game screen renders reads from here.
 */
@Injectable({ providedIn: 'root' })
export class GameScreenStore {
  private readonly source = inject(GAME_STATE_SOURCE, { optional: true });
  private readonly animation = inject(TokenAnimationService, { optional: true });

  /**
   * The viewer's seat signal (US-F2.2: presentation-provided from the room
   * seat ledger); `null` while the peer holds no seat.
   */
  private readonly meSignal = inject(MY_PLAYER_ID, { optional: true }) ?? signal<number | null>(null);

  /** Raw viewer signal (null when seatless) for presentation consumers. */
  readonly me = this.meSignal;

  /**
   * Viewerless default seat: deriveControls receives a seat id that can never
   * equal a player id while no seat is held (null → -1), so the mapping shows
   * only the bystander/waiting view — nothing is faked (NFR-2).
   */
  readonly meId = computed<PlayerId>(() => this.meSignal() ?? -1);

  private readonly internal = signal(this.source?.snapshot() ?? LOBBY_STATE);

  constructor() {
    if (this.source) {
      const unsubscribe = this.source.subscribe((snapshot) => this.internal.set(snapshot));
      inject(DestroyRef).onDestroy(unsubscribe);
    }
  }

  readonly snapshot = computed(() => this.internal());
  readonly players = computed(() => this.snapshot().players);
  readonly ownership = computed(() => this.snapshot().ownership);
  readonly log = computed(() => this.snapshot().log);

  /** Active turn player from engine snapshot (US-F13.12 / US-F13.13). */
  readonly currentPlayer = computed<PlayerState | null>(() => {
    const turn = this.snapshot().turn;
    return turn ? (this.playerById(turn.player) ?? null) : null;
  });

  /** Whether the active turn belongs to the local viewer. */
  readonly isViewerTurn = computed<boolean>(() => {
    const turn = this.snapshot().turn;
    return turn !== null && turn.player === this.meId();
  });

  /** Active buy-decision flow if currently pending (FR-E1 / US-F13.12). */
  readonly activeBuyOffer = computed<{ player: PlayerId; space: SpaceId } | null>(() => {
    const flow = this.snapshot().flow;
    return flow?.kind === 'buy-decision' ? { player: flow.player, space: flow.space } : null;
  });

  /** Computed Net Worth by player id (US-F13.13). */
  readonly netWorthByPlayer = computed<ReadonlyMap<PlayerId, number>>(() => {
    const map = new Map<PlayerId, number>();
    const snap = this.snapshot();
    for (const player of snap.players) {
      map.set(player.id, calculateNetWorth(player, snap));
    }
    return map;
  });

  /** US-F13.3 binding controls mapping (UI-14/NFR-5) — engine state only. */
  private readonly controlsView = computed(() => deriveControls(this.snapshot(), this.meId()));

  readonly controls = computed<readonly ControlView[]>(() => this.controlsView().controls);

  /** Waiting/blocking indicator line accompanying the controls (UI-14). */
  readonly controlsStatus = computed<StatusView | null>(() => this.controlsView().status);

  /** US-F13.17 / D45 fixed 2-row + contextual layout projection. */
  readonly controlsLayout = computed<ControlsLayoutView>(() =>
    deriveControlsLayout(this.snapshot(), this.meId()),
  );

  /** US-F2.2: whether the engine has a started game on the table. */
  readonly started = computed(() => isGameStarted(this.snapshot()));

  /** Token display positions: animation-driven, never consulted by flows (UI-11). */
  readonly positions = computed(() => {
    const visual = this.animation?.visualPositions() ?? new Map();
    const snapshotPositions = this.snapshot().positions;
    // Never trust raw snapshot positions over engine presence: bankrupt
    // players are filtered out twice (FR-M5 double-guard).
    const result = new Map<PlayerId, SpaceId>();
    for (const [playerId, spaceId] of visual) {
      if (snapshotPositions[playerId] !== undefined) result.set(playerId, spaceId);
    }
    return result;
  });

  /** Buildings standing on Sites, keyed by space id (FR-J2). */
  readonly buildings = computed(() => {
    const raw = this.snapshot().buildings;
    const result = new Map<SpaceId, BuildingLevel>();
    for (const [key, level] of Object.entries(raw)) {
      result.set(Number(key) as SpaceId, level);
    }
    return result;
  });

  /** Spaces currently mortgaged (FR-L1) as a set for the renderer. */
  readonly mortgaged = computed(() => {
    return new Set(
      Object.keys(this.snapshot().mortgaged).map((key) => Number(key) as SpaceId),
    );
  });

  /** Dice read-out for the board centre well (UI-11, D18). */
  readonly currentDice = computed(() => this.animation?.currentDice() ?? null);

  /**
   * Board token view-models: animation display positions zipped with roster
   * marks, slot indexes and jail status. Bankrupt players produce no token
   * even from a malformed snapshot (FR-M5 double-guard) — and they never key
   * `positions` in well-formed snapshots.
   */
  readonly tokens = computed<readonly BoardToken[]>(() => {
    const result: BoardToken[] = [];
    const usedSlots = new Map<string, number>();
    for (const player of this.players()) {
      if (player.bankrupt) continue; // FR-M5: no token, no grey remnant
      const spaceId = this.positions().get(player.id);
      if (spaceId === undefined) continue;
      const jailed = player.inJail;
      const slotBucket = `${spaceId}:${jailed}`;
      const slot = usedSlots.get(slotBucket) ?? 0;
      usedSlots.set(slotBucket, slot + 1);
      result.push({
        playerId: player.id,
        colour: player.mark.colour,
        glyph: player.mark.glyph,
        spaceId,
        jailed,
        slot,
      });
    }
    return result;
  });

  /** Deed-card selection shared by board taps and the player inventory pips. */
  private readonly selectedDeedSpace = signal<SpaceId | null>(null);
  private readonly buildSellOpen = signal(false);
  readonly isBuildSellOpen = computed(() => this.buildSellOpen());
  private readonly mortgageLiftOpen = signal(false);
  readonly isMortgageLiftOpen = computed(() => this.mortgageLiftOpen());
  private readonly winnerModalDismissed = signal(false);
  readonly isWinnerModalOpen = computed(
    () => this.snapshot().outcome !== null && !this.winnerModalDismissed(),
  );
  readonly outcome = computed(() => this.snapshot().outcome);
  readonly buildingStock = computed(() => this.snapshot().buildingStock);

  readonly selectedDeedSpaceId = computed(() => this.selectedDeedSpace());

  /** Buy offer space dismissed from the center stage by player (via close button). */
  private readonly dismissedBuyOfferSpace = signal<SpaceId | null>(null);

  private deedViewFor(spaceId: SpaceId) {
    const deed = deedForSpace(spaceId);
    if (!deed) return null;
    const space = BOARD_SPACES[spaceId];
    const ownerId = this.ownerOf(spaceId);
    return {
      spaceId,
      deed,
      names: space.names,
      name: space.names.en,
      groupId: space.groupId ?? ('stations-utilities' as const),
      ownerId,
      owner: ownerId === null ? null : (this.playerById(ownerId)?.name ?? 'Unknown'),
      isMortgaged: this.mortgaged().has(spaceId),
      // US-F10.3/D37: the FR-L4(b) marker drives the double-interest badge
      // and the canonical round(m×1.2) lift charge on the deed card.
      doubleInterestPending: this.snapshot().doubleInterestPending[spaceId] === true,
    };
  }

  /** Everything the modal deed card needs for the manually selected space, or null. */
  readonly selectedDeedView = computed(() => {
    const spaceId = this.selectedDeedSpace();
    if (spaceId === null) return null;
    return this.deedViewFor(spaceId);
  });

  /** Everything the center stage needs: selected deed if present, else active buy offer if not dismissed. */
  readonly centerStageDeedView = computed(() => {
    const selected = this.selectedDeedView();
    if (selected) return selected;
    const buyOffer = this.activeBuyOffer();
    if (buyOffer && this.dismissedBuyOfferSpace() !== buyOffer.space) {
      return this.deedViewFor(buyOffer.space);
    }
    return null;
  });

  /** Opens the deed card for a space that has a Title Deed; others are ignored. */
  openDeed(spaceId: SpaceId): void {
    if (TITLE_DEEDS[spaceId]) this.selectedDeedSpace.set(spaceId);
  }

  /** Closes the deed card (button, ESC or backdrop). */
  closeDeed(): void {
    this.selectedDeedSpace.set(null);
    const offer = this.activeBuyOffer();
    if (offer) {
      this.dismissedBuyOfferSpace.set(offer.space);
    }
  }

  /** Opens the build & sell panel. */
  openBuildSell(): void {
    this.buildSellOpen.set(true);
  }

  /** Closes the build & sell panel. */
  closeBuildSell(): void {
    this.buildSellOpen.set(false);
  }

  /** Opens the mortgage & lift panel. */
  openMortgageLift(): void {
    this.mortgageLiftOpen.set(true);
  }

  /** Closes the mortgage & lift panel. */
  closeMortgageLift(): void {
    this.mortgageLiftOpen.set(false);
  }

  /** Opens the winner modal. */
  openWinnerModal(): void {
    this.winnerModalDismissed.set(false);
  }

  /** Closes the winner modal. */
  closeWinnerModal(): void {
    this.winnerModalDismissed.set(true);
  }

  /** Owning player of a space, or null when unowned. */
  ownerOf(spaceId: SpaceId): PlayerId | null {
    return this.ownership()[spaceId] ?? null;
  }

  playerById(id: PlayerId): PlayerState | undefined {
    return this.players().find((p) => p.id === id);
  }

  /** Space id → owner's token colour, for the board's ownership tint. */
  readonly ownerColourBySpace = computed(() => {
    const result = new Map<SpaceId, string>();
    for (const [key, ownerId] of Object.entries(this.ownership())) {
      const colour = this.playerById(ownerId)?.mark.colour;
      const spaceId = Number(key) as SpaceId;
      if (colour) result.set(spaceId, colour);
    }
    return result;
  });
}
