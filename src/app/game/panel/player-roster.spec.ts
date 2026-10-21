import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PlayerRoster } from './player-roster';
import { StubGameStateSource, gameScreenProviders } from '../testing/game-screen.providers';

/** AC-2: roster shows name, token mark, cash and status, engine-pushed only. */
describe('PlayerRoster', () => {
  let fixture: ComponentFixture<PlayerRoster>;
  let source: StubGameStateSource;

  beforeEach(async () => {
    const harness = gameScreenProviders();
    source = harness.source;
    await TestBed.configureTestingModule({
      imports: [PlayerRoster],
      providers: harness.providers,
    }).compileComponents();
    fixture = TestBed.createComponent(PlayerRoster);
    fixture.detectChanges();
  });

  function rows(): HTMLElement[] {
    return [...fixture.nativeElement.querySelectorAll('.roster__row')];
  }

  function rowText(playerId: number): string {
    return String(
      fixture.nativeElement.querySelector(`[data-player-id="${playerId}"]`)?.textContent,
    );
  }

  it('shows all six players with name, token glyph and £-formatted cash', () => {
    expect(rows()).toHaveLength(6);
    expect(rowText(0)).toContain('Alice');
    expect(rowText(0)).toContain('£1,500');
    expect(fixture.nativeElement.querySelector('.roster__mark')?.textContent?.trim()).toBe('A');
    expect(rowText(4)).toContain('Eva');
  });

  it('shows Jail, GOOJF ×N and bankrupt badges', () => {
    const badges = rows().map((row) => row.textContent ?? '');
    expect(fixture.nativeElement.querySelectorAll('.roster__badge--jail')).toHaveLength(1);
    expect(badges.join(' ')).toContain('GOOJF ×2');
    expect(badges.join(' ')).toContain('GOOJF ×1');
    expect(fixture.nativeElement.querySelectorAll('.roster__badge--bankrupt')).toHaveLength(1);
    expect(rowText(1)).toContain('Bankrupt');
  });

  it('US-F2.2: shows the #N turn-order badge per row in seat order (FR-C4)', () => {
    const badges = [...fixture.nativeElement.querySelectorAll('[data-test="turn-order"]')];
    expect(badges.map((b) => b.textContent?.trim())).toEqual(
      ['#1', '#2', '#3', '#4', '#5', '#6'],
    );
    // The badge rides the same row as the player it orders.
    expect(rowText(0)).toContain('#1');
    expect(rowText(5)).toContain('#6');
  });

  it('updates cash from a pushed snapshot (engine state only)', async () => {
    expect(rowText(0)).toContain('£1,500');
    source.publish(source.fixture(3));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(rowText(0)).toContain('£1,530');
    for (const row of rows()) {
      expect(row.textContent).not.toContain('undefined');
    }
  });
});
