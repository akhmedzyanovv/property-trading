import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BOARD_SPACES, TITLE_DEEDS } from '../../../domain/board/board-data';
import { COLOUR_GROUPS } from '../../../domain/board/colour-group';
import type { BuildingLevel } from '../../../domain/game/game-snapshot';
import type { SpaceId } from '../../../domain/board/space';
import { BoardSurface } from './board-surface';
import type { BoardToken } from './board-token';

/**
 * jsdom performs no layout, so visual properties are asserted against the
 * compiled component stylesheet rather than getComputedStyle/rects.
 */
function compiledRules(): string[] {
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) rules.push(rule.cssText);
    } catch {
      // Cross-origin sheets are skipped.
    }
  }
  return rules;
}

describe('BoardSurface', () => {
  function render(): ComponentFixture<BoardSurface> {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoardSurface],
    }).compileComponents();
  });

  it('renders all 40 spaces as buttons in board order (AC-1)', () => {
    const el: HTMLElement = render().nativeElement;
    const spaces = el.querySelectorAll<HTMLButtonElement>(`.space[data-space-id]`);
    expect(spaces.length).toBe(40);
    for (let i = 0; i < 40; i++) {
      expect(Number(spaces[i].dataset['spaceId']), 'order').toBe(i);
    }
  });

  it('renders data-driven names verbatim in en (AC-1, NFR-7)', () => {
    const el: HTMLElement = render().nativeElement;
    const spaces = el.querySelectorAll<HTMLButtonElement>(`.space[data-space-id]`);
    const iconOnlyIds = new Set<number>([2, 4, 7, 12, 17, 22, 28, 33, 36, 38]);
    for (const space of BOARD_SPACES) {
      const button = spaces[space.id];
      expect(button.getAttribute('aria-label')).toBe(space.names.en);
      if (iconOnlyIds.has(space.id)) {
        expect(button.classList.contains('space--icon-only'), `icon-only class ${space.id}`).toBe(true);
        expect(button.querySelector('.space__name'), `no name ${space.id}`).toBeNull();
        expect(button.querySelector('.space__band'), `no band ${space.id}`).toBeNull();
        expect(button.getAttribute('title')).toBe(space.names.en);
      } else {
        expect(button.classList.contains('space--icon-only'), `not icon-only ${space.id}`).toBe(false);
        expect(button.querySelector('.space__name')?.textContent?.trim()).toBe(space.names.en);
        expect(button.querySelector('.space__band'), `band ${space.id}`).toBeTruthy();
        expect(button.getAttribute('title')).toBeNull();
      }
    }
  });

  it('carries a colour-group band exactly where a group exists (AC-1)', () => {
    const el: HTMLElement = render().nativeElement;
    const groupedIds = BOARD_SPACES.filter((s) => s.groupId !== undefined).map((s) => s.id);
    for (let id = 0 as SpaceId; id <= 39; id++) {
      const button = el.querySelector<HTMLButtonElement>(`[data-space-id="${id}"]`);
      const hasBandData = button?.dataset['group'] !== undefined && button.dataset['group'] !== null;
      expect(hasBandData === groupedIds.includes(id), `id ${id}`).toBe(true);
      if (hasBandData) {
        expect(COLOUR_GROUPS.some((g) => g.id === button!.dataset['group'])).toBe(true);
      }
    }
  });

  it('keeps an original, brand-free board (AC-1, NFR-7)', () => {
    const el: HTMLElement = render().nativeElement;
    const html = el.innerHTML;
    // Brand assembled dynamically: src/** must never contain it (naming.spec).
    const brand = new RegExp(['Mon', 'opoly'].join(''), 'i');
    expect(html).not.toMatch(brand);
    expect(html).not.toMatch(/park place/i);
    expect(html).not.toMatch(/boardwalk/i);
  });

  it('has no fixed min-* constraints preventing scaling below 44px (US-F13.6, AC-2)', () => {
    render(); // keep a live fixture so component styles stay injected
    const css = compiledRules().join('\n');
    expect(css).not.toMatch(/\.space[^{]*\{[^}]*min-inline-size:\s*44px/);
    expect(css).not.toMatch(/\.space[^{]*\{[^}]*min-block-size:\s*44px/);
    expect(css).not.toMatch(/\.space[^{]*\{[^}]*min-height:\s*44px/);
  });

  it('tints owned spaces with the owner colour and leaves others neutral (AC-2)', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.componentRef.setInput('ownerColourBySpace', new Map([[1, 'red']]));
    fixture.detectChanges();
    const owned: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="1"]');
    expect(owned.style.getPropertyValue('--owner')).toBe('red');
    const neutral: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="2"]');
    expect(neutral.style.getPropertyValue('--owner')).toBe('');
  });

  it('renders mortgaged spaces face-down yet owner-tinted (AC-2, FR-L1)', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.componentRef.setInput('ownerColourBySpace', new Map<SpaceId, string>([
      [1, 'red'], [5, 'teal'], [12, 'purple'], // site + station + utility
    ]));
    fixture.componentRef.setInput('mortgagedBySpace', new Set<SpaceId>([1, 5, 12]));
    fixture.detectChanges();
    for (const spaceId of [1, 5, 12]) {
      const mortgaged: HTMLButtonElement = fixture.nativeElement.querySelector(`[data-space-id="${spaceId}"]`);
      expect(mortgaged.classList.contains('is-mortgaged')).toBe(true);
      expect(mortgaged.getAttribute('aria-label')).toContain('mortgaged');
      // FR-L1 covers every mortgageable property, not just Sites.
      expect(mortgaged.querySelector('.space__deed-down')).toBeTruthy();
      expect(mortgaged.style.getPropertyValue('--owner')).not.toBe('');
    }
    const site: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="1"]');
    const band: HTMLElement = site.querySelector('.space__band')!;
    expect(band.className).not.toContain('space__name');
    // The greying filter lives in the is-mortgaged rule (name/art only).
    const mortgagedRule = compiledRules().find((r) => r.includes('is-mortgaged'));
    expect(mortgagedRule).toContain('grayscale');
    expect(mortgagedRule?.includes('.space__band')).toBe(false);
  });

  it('renders normally once the mortgage is lifted (AC-2, FR-L2)', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.componentRef.setInput('ownerColourBySpace', new Map([[1, 'red']]));
    fixture.componentRef.setInput('mortgagedBySpace', new Set([1]));
    fixture.detectChanges();
    fixture.componentRef.setInput('mortgagedBySpace', new Set<SpaceId>());
    fixture.detectChanges();
    const lifted: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="1"]');
    expect(lifted.classList.contains('is-mortgaged')).toBe(false);
    expect(lifted.getAttribute('aria-label')).not.toContain('mortgaged');
    expect(lifted.querySelector('.space__deed-down')).toBeNull();
  });

  it('publishes building markers only on Sites with visible houses (AC-3, FR-J2)', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.detectChanges();
    const native: HTMLElement = fixture.nativeElement;
    const marks = (spaceId: SpaceId): number =>
      native.querySelectorAll(`[data-space-id="${spaceId}"] [data-building]`).length;
    const houses = (spaceId: SpaceId): number =>
      native.querySelectorAll(`[data-space-id="${spaceId}"] [data-building="house"]`).length;

    fixture.componentRef.setInput(
      'buildingsBySpace',
      new Map<SpaceId, BuildingLevel>([
        [1, 0], [3, 3], [39, 'hotel'], [2, 2], [30, 'hotel'], [5, 2],
      ]),
    );
    fixture.detectChanges();

    // Site with 0 houses: nothing.
    expect(marks(1)).toBe(0);
    // Site with n houses: exactly n house marks.
    expect(marks(3)).toBe(3);
    expect(houses(3)).toBe(3);
    // Hotel: exactly one hotel mark, zero houses.
    expect(native.querySelectorAll('[data-space-id="39"] [data-building="hotel"]').length).toBe(1);
    expect(marks(39)).toBe(1);
    // Non-Sites are marker-free regardless of input.
    expect(marks(2)).toBe(0);
    expect(marks(30)).toBe(0);
    expect(marks(5)).toBe(0);
  });

  it('keeps the two jail-corner zones distinct (AC-4, FR-I2/FR-I6)', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    fixture.detectChanges();
    const native: HTMLElement = fixture.nativeElement;
    const bars = native.querySelector('[data-space-id="10"] [data-test="jail-bars"]');
    const visiting = native.querySelector('[data-space-id="10"] [data-test="jail-visiting"]');
    expect(bars).toBeTruthy();
    expect(visiting).toBeTruthy();
    // Two separate, differently placed zones (bars quadrant / visiting strip).
    const css = compiledRules().join('\n');
    expect(css).toMatch(/jail-zone--bars\[[^\]]*\] \{[^}]*inset-block:\s*6% 50%/);
    expect(css).toMatch(/jail-zone--visiting\[[^\]]*\] \{[^}]*inset-block:\s*50% 6%/);
  });

  it('positions tokens on the absolutely-positioned, pointer-transparent layer (AC-9)', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    const tokens: readonly BoardToken[] = [
      { playerId: 0, colour: 'red', glyph: 'A', spaceId: 5, jailed: false, slot: 0 },
      { playerId: 4, colour: 'blue', glyph: 'E', spaceId: 10, jailed: false, slot: 0 },
      { playerId: 1, colour: 'gold', glyph: 'B', spaceId: 10, jailed: true, slot: 1 },
    ];
    fixture.componentRef.setInput('tokens', tokens);
    fixture.detectChanges();
    const layer: HTMLElement = fixture.nativeElement.querySelector('[data-test="token-layer"]');
    expect(layer.querySelectorAll('.token').length).toBe(3);
    // Token layer never intercepts pointer events — deed taps work through it.
    expect(compiledRules().some((r) => /token-layer\[[^\]]*\] /.test(r) && r.includes('pointer-events: none'))).toBe(true);
    // Tokens sit at percentage anchors; jailed vs visiting distinct.
    const jailedToken: HTMLElement = layer.querySelector('.token[data-jailed="true"]')!;
    const visitingToken: HTMLElement = layer.querySelector('.token[data-jailed="false"][data-token-space="10"]')!;
    expect(jailedToken).toBeTruthy();
    expect(visitingToken).toBeTruthy();
    expect(jailedToken.style.left).not.toBe(visitingToken.style.left);
    expect(jailedToken.style.top).not.toBe(visitingToken.style.top);
  });

  it('emits the tapped SpaceId', () => {
    const fixture = TestBed.createComponent(BoardSurface);
    const tapped: number[] = [];
    fixture.componentInstance.spaceTapped.subscribe((id) => tapped.push(id));
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('[data-space-id="9"]');
    button.click();
    expect(tapped).toEqual([9]);
  });

  it('spans the four corners over 2×2 grid blocks (UI-10)', () => {
    const el: HTMLElement = render().nativeElement;
    const cornerIds: readonly SpaceId[] = [0, 10, 20, 30];
    for (const cornerId of cornerIds) {
      const button: HTMLButtonElement = el.querySelector(`[data-space-id="${cornerId}"]`)!;
      expect(button.style.gridArea, `corner ${cornerId}`).toMatch(/span 2 \/ span 2$/);
    }
  });

  it('still lists deeds for every purchasable space (sanity, FR-B2)', () => {
    expect(Object.keys(TITLE_DEEDS)).toHaveLength(28);
  });

  describe('dice read-out (US-F3.1, TC step 2)', () => {
    it('shows both faces and their total for a published movement', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      fixture.componentRef.setInput('centreDice', [3, 5] as const);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[data-test="die-1"]')?.textContent?.trim()).toBe('3');
      expect(el.querySelector('[data-test="die-2"]')?.textContent?.trim()).toBe('5');
      const total = el.querySelector<HTMLElement>('[data-test="dice-total"]');
      expect(total).toBeTruthy();
      expect(total?.textContent?.trim()).toBe('8');
    });

    it('hides the read-out (and the total) when no movement dice exist', () => {
      const el: HTMLElement = render().nativeElement;
      expect(el.querySelector('[data-test="dice-total"]')).toBeNull();
      expect(el.querySelector('[data-test="die-1"]')).toBeNull();
      expect(el.querySelector('.centre-well__hint')?.textContent).toContain('Property Trading');
    });
  });

  it('has no min-inline-size: max-content on .board and viewport overflow is hidden (US-F13.6, AC-1, AC-5)', () => {
    render();
    const rules = compiledRules();
    const boardRule = rules.find((r) => /board\[[^\]]*\]/.test(r) && !r.includes('board-viewport'));
    expect(boardRule).toBeDefined();
    expect(boardRule).not.toContain('min-inline-size: max-content');
    expect(boardRule).toContain('box-sizing: border-box');
    const viewportRule = rules.find((r) => r.includes('board-viewport'));
    expect(viewportRule).toBeDefined();
    expect(viewportRule).toContain('overflow: hidden');
  });

  describe('center board stage & viewport (US-F13.12)', () => {
    it('renders mint stage, top HUD pill with turn status, and idle watermark (TC-F13.12.1)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      fixture.componentRef.setInput('currentPlayer', {
        id: 0,
        name: 'Alice',
        cash: 1500,
        mark: { glyph: '🎩', colour: 'blue' },
        inJail: false,
        jailTurns: 0,
        goojfCards: 0,
        goojfHeld: [],
        bankrupt: false,
      });
      fixture.componentRef.setInput('isViewerTurn', true);
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[data-test="center-mint-stage"]')).toBeTruthy();
      expect(el.querySelector('[data-test="hud-pill"]')).toBeTruthy();
      expect(el.querySelector('[data-test="hud-turn"]')?.textContent).toContain('Your turn');
      expect(el.querySelector('[data-test="mint-watermark"]')?.textContent).toContain('Property Trading');
    });

    it('renders in-place title deed card with 2-column rent schedule (TC-F13.12.2)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      fixture.componentRef.setInput('selectedDeed', {
        spaceId: 39,
        deed: TITLE_DEEDS[39],
        name: 'Mayfair',
        groupId: 'dark-blue',
        ownerId: null,
        owner: null,
        isMortgaged: false,
        doubleInterestPending: false,
      });
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      const card = el.querySelector('[data-test="center-deed"]');
      expect(card).toBeTruthy();
      expect(card?.textContent).toContain('Mayfair');
      expect(card?.querySelector('.rent-schedule')).toBeTruthy();
    });

    it('renders inline Buy and Decline buttons when in buy-decision flow (TC-F13.12.3)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      fixture.componentRef.setInput('selectedDeed', {
        spaceId: 8,
        deed: TITLE_DEEDS[8],
        name: 'The Angel, Islington',
        groupId: 'light-blue',
        ownerId: null,
        owner: null,
        isMortgaged: false,
        doubleInterestPending: false,
      });
      fixture.componentRef.setInput('activeBuyOffer', { player: 0, space: 8 });
      fixture.componentRef.setInput('isViewerTurn', true);
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[data-test="deed-buy-actions"]')).toBeTruthy();
      expect(el.querySelector('[data-test="btn-buy-deed"]')).toBeTruthy();
      expect(el.querySelector('[data-test="btn-decline-deed"]')).toBeTruthy();
    });

    it('emits dismissDeed when clicking deed close button or outside well (TC-F13.12.4)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      let dismissed = false;
      fixture.componentInstance.dismissDeed.subscribe(() => {
        dismissed = true;
      });
      fixture.componentRef.setInput('selectedDeed', {
        spaceId: 8,
        deed: TITLE_DEEDS[8],
        name: 'The Angel, Islington',
        groupId: 'light-blue',
        ownerId: null,
        owner: null,
        isMortgaged: false,
        doubleInterestPending: false,
      });
      fixture.detectChanges();

      const closeBtn = fixture.nativeElement.querySelector('[data-test="deed-close"]') as HTMLButtonElement;
      closeBtn.click();
      expect(dismissed).toBe(true);
    });

    it('enforces enlarged center stage dimensions and optimized rent schedule geometry (US-F13.12 AC-1, AC-5)', () => {
      render();
      const rules = compiledRules();

      const centreWellRule = rules.find((r) => r.includes('.centre-well') && !r.includes('players'));
      expect(centreWellRule).toBeDefined();
      expect(centreWellRule).toMatch(/padding:\s*0/);

      const mintStageRule = rules.find((r) => r.includes('.center-mint-stage'));
      expect(mintStageRule).toBeDefined();
      expect(mintStageRule).toContain('0.45rem');

      const viewportRule = rules.find((r) => r.includes('.board-viewport'));
      expect(viewportRule).toBeDefined();
      expect(viewportRule).toContain('0.35rem');

      const centerDeedRule = rules.find((r) => r.includes('.center-deed') && !r.includes('__'));
      expect(centerDeedRule).toBeDefined();
      expect(centerDeedRule).toContain('340px');
      expect(centerDeedRule).toContain('96%');

      const rentRule = rules.find((r) => r.includes('.rent-schedule'));
      expect(rentRule).toBeDefined();
      expect(rentRule).toContain('0.72rem');
      expect(rentRule).toContain('1.15');
    });

    it('TC-F13.12.8 / US-F13.17 AC-9: center well fills 9x9 grid area (3 / 3 / span 9 / span 9) with 4% inset and perimeter spaces above it', () => {
      render();
      const rules = compiledRules();

      const centreWellRule = rules.find((r) => r.includes('.centre-well') && !r.includes('players'));
      expect(centreWellRule).toBeDefined();
      expect(centreWellRule).toMatch(/inset:\s*4%/);
      expect(centreWellRule).toContain('grid-area');
      expect(centreWellRule).toContain('3 / 3 / span 9 / span 9');
      expect(centreWellRule).toMatch(/z-index:\s*1/);

      const spaceRule = rules.find((r) => /\.space(?:\[[^\]]*\])?\s*\{/.test(r));
      expect(spaceRule).toBeDefined();
      expect(spaceRule).toMatch(/z-index:\s*2/);

      const tokenLayerRule = rules.find((r) => r.includes('.token-layer'));
      expect(tokenLayerRule).toBeDefined();
      expect(tokenLayerRule).toMatch(/z-index:\s*3/);
    });

    it('keeps .hud-pill single-row without dice wrapping and suppresses .center-deed__close focus border (US-F13.17 AC-8, AC-9)', () => {
      render();
      const rules = compiledRules();
      const css = rules.join('\n');

      const pillRule = rules.find((r) => /\.hud-pill(?:\[[^\]]*\])?\s*\{/.test(r)) ?? '';
      expect(pillRule).toMatch(/flex-wrap:\s*nowrap/);

      const turnRule = rules.find((r) => /\.hud-pill__turn(?:\[[^\]]*\])?\s*\{/.test(r)) ?? '';
      expect(turnRule).toMatch(/min-width:\s*0/);
      expect(turnRule).toMatch(/flex:\s*1 1 auto/);

      const diceRule = rules.find((r) => /\.hud-pill__dice(?:\[[^\]]*\])?\s*\{/.test(r)) ?? '';
      expect(diceRule).toMatch(/(flex:\s*0 0 auto|flex-shrink:\s*0)/);
      expect(diceRule).toMatch(/white-space:\s*nowrap/);

      const totalRule = rules.find((r) => /\.hud-dice__total(?:\[[^\]]*\])?\s*\{/.test(r)) ?? '';
      expect(totalRule).toMatch(/flex-shrink:\s*0/);
      expect(totalRule).toMatch(/white-space:\s*nowrap/);

      const closeFocusRule = css.match(/\.center-deed__close(?:\[[^\]]*\])?:focus[^{]*\{[^}]*\}/)?.[0] ?? '';
      expect(closeFocusRule).toMatch(/outline:\s*none/);
      expect(closeFocusRule).toMatch(/box-shadow:\s*(?:none|var\(--shadow-flat\))/);
    });
  });

  describe('board ergonomics (US-F13.16)', () => {
    it('renders distinct SVGs for Electric vs Waterworks and Income Tax vs Luxury Tax with tax amounts (AC-4)', () => {
      const el: HTMLElement = render().nativeElement;
      const electric = el.querySelector('[data-space-id="12"]')!;
      const water = el.querySelector('[data-space-id="28"]')!;
      expect(electric.querySelector('[data-icon="electric"]')).toBeTruthy();
      expect(electric.querySelector('[data-icon="water"]')).toBeNull();
      expect(water.querySelector('[data-icon="water"]')).toBeTruthy();
      expect(water.querySelector('[data-icon="electric"]')).toBeNull();

      const incomeTax = el.querySelector('[data-space-id="4"]')!;
      const luxuryTax = el.querySelector('[data-space-id="38"]')!;
      expect(incomeTax.querySelector('[data-icon="income-tax"]')).toBeTruthy();
      expect(incomeTax.querySelector('[data-icon="luxury-tax"]')).toBeNull();
      expect(incomeTax.querySelector('[data-test="tax-amount"]')?.textContent?.trim()).toBe('£200');
      expect(luxuryTax.querySelector('[data-icon="luxury-tax"]')).toBeTruthy();
      expect(luxuryTax.querySelector('[data-icon="income-tax"]')).toBeNull();
      expect(luxuryTax.querySelector('[data-test="tax-amount"]')?.textContent?.trim()).toBe('£100');

      for (const space of BOARD_SPACES) {
        if (space.kind !== 'tax') {
          expect(
            el.querySelector(`[data-space-id="${space.id}"] [data-test="tax-amount"]`),
            `space ${space.id}`,
          ).toBeNull();
        }
      }
    });

    it('preserves mortgage indicators and click-to-inspect on icon-only utilities (AC-5)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      const tapped: number[] = [];
      fixture.componentInstance.spaceTapped.subscribe((id) => tapped.push(id));
      fixture.componentRef.setInput('ownerColourBySpace', new Map<SpaceId, string>([[12, 'purple'], [28, 'teal']]));
      fixture.componentRef.setInput('mortgagedBySpace', new Set<SpaceId>([12, 28]));
      fixture.detectChanges();

      for (const id of [12, 28]) {
        const utility = fixture.nativeElement.querySelector(`[data-space-id="${id}"]`) as HTMLButtonElement;
        expect(utility.classList.contains('is-mortgaged')).toBe(true);
        expect(utility.querySelector('.space__deed-down')).toBeTruthy();
        expect(utility.getAttribute('aria-label')).toContain('mortgaged');
        utility.click();
      }
      expect(tapped).toEqual([12, 28]);
    });

    it('places right-column spaces 31-39 on outer grid column 13 (AC-6)', () => {
      const el: HTMLElement = render().nativeElement;
      for (let id = 31; id <= 39; id++) {
        const button = el.querySelector<HTMLButtonElement>(`[data-space-id="${id}"]`)!;
        const expectedRow = 3 + (id - 31);
        expect(button.style.gridArea, `space ${id}`).toBe(`${expectedRow} / 13 / span 1 / span 1`);
      }
    });
  });
});
