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
    for (const space of BOARD_SPACES) {
      const button = spaces[space.id];
      expect(button.querySelector('.space__name')?.textContent?.trim()).toBe(space.names.en);
      expect(button.getAttribute('aria-label')).toBe(space.names.en);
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

  describe('centre-well player info fallback (US-F13.10)', () => {
    it('displays player glyph, name, and cash when showCentrePlayerInfo is true (AC-5, AC-8)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      fixture.componentRef.setInput('showCentrePlayerInfo', true);
      fixture.componentRef.setInput('players', [
        { id: 0, name: 'Alice', cash: 1450, mark: { glyph: '🎩', colour: 'blue' }, bankrupt: false },
        { id: 1, name: 'Bob', cash: 200, mark: { glyph: '🚗', colour: 'red' }, bankrupt: false },
      ]);
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      const playersEl = el.querySelector('[data-test="centre-players"]');
      expect(playersEl).not.toBeNull();
      expect(playersEl?.textContent).toContain('Alice');
      expect(playersEl?.textContent).toContain('£1,450');
      expect(playersEl?.textContent).toContain('Bob');
      expect(playersEl?.textContent).toContain('£200');
    });

    it('reverts to default dice/title content when showCentrePlayerInfo is false (AC-6)', () => {
      const fixture = TestBed.createComponent(BoardSurface);
      fixture.componentRef.setInput('showCentrePlayerInfo', false);
      fixture.detectChanges();

      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[data-test="centre-players"]')).toBeNull();
      expect(el.querySelector('.centre-well__hint')?.textContent).toContain('Property Trading');
    });
  });
});
