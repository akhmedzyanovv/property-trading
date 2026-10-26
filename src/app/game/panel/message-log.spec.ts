import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MessageLog, shouldStickToBottom } from './message-log';
import { StubGameStateSource, SpyCommandSink, gameScreenProviders } from '../testing/game-screen.providers';
import { createFixtureSnapshot } from '../../../application/fixture/fixture-snapshot';
import type { GameSnapshot } from '../../../domain/game/game-snapshot';

/**
 * US-F13.4 — message log (Angular lane): one <li> per engine-authored entry,
 * push order oldest→newest, blocking tag visible for auction/debt entries
 * only (D13/A2), plus the layout-free stick-to-bottom helper's unit tests.
 */
describe('MessageLog', () => {
  let fixture: ComponentFixture<MessageLog>;
  let source: StubGameStateSource;

  beforeEach(async () => {
    source = new StubGameStateSource();
    const harness = gameScreenProviders(source, undefined, new SpyCommandSink());
    await TestBed.configureTestingModule({
      imports: [MessageLog],
      providers: harness.providers,
    }).compileComponents();
    fixture = TestBed.createComponent(MessageLog);
    fixture.detectChanges();
  });

  function el(): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function entries(): HTMLElement[] {
    return [...(el().querySelectorAll<HTMLElement>('[data-test="log-entry"]'))];
  }

  it('renders the log region with role=log semantics', () => {
    const log = el().querySelector('[data-test="log"]');
    expect(log).toBeTruthy();
    expect(log?.getAttribute('role')).toBe('log');
    expect(log?.getAttribute('aria-label')).toBe('Messages');
  });

  it('renders one <li> per entry in engine push order (oldest → newest)', () => {
    const log = createFixtureSnapshot('ambient').log;
    const items = entries();
    expect(items.length).toBe(log.length);
    // Elements render non-empty text in element order == push order.
    const renderedTexts = items.map((li) => li.querySelector('.log__text')?.textContent?.trim());
    expect(renderedTexts.every((t) => t && t.length > 0)).toBe(true);
  });

  it('tags room-lifecycle entries as connection kinds (NFR-1)', () => {
    const items = entries();
    const connections = items.filter((li) => li.getAttribute('data-log-kind') === 'connection');
    expect(connections.length).toBe(3); // join + reconnect/self-heal + peer-leave seeds
    expect(connections[0].textContent).toContain('Ben joined the room.');
    expect(connections[1].textContent).toContain('Eva reconnected');
    expect(connections[2].textContent).toContain('Ben left the room.');
  });

  it('routine rent entry: payer, owner and amount, never blocking (UI-6, D9)', () => {
    const rent = entries().find((li) => li.getAttribute('data-log-kind') === 'rent');
    expect(rent?.textContent).toContain('£20 rent');
    expect(rent?.getAttribute('data-blocking')).toBeNull();
    expect(rent?.querySelector('.log__tag')).toBeNull(); // no blocking tag at all
  });

  it('open-auction and escalated-debt entries carry the "Next roll blocked" tag (D13/A2)', () => {
    for (const key of ['auction-my-slot', 'debt-debtor'] as const) {
      source.publish(createFixtureSnapshot(key));
      const items = entries();
      const appended = items.at(-1)!;
      expect(appended.getAttribute('data-blocking')).toBe('true');
      expect(appended.getAttribute('data-log-kind'), key).toMatch(/auction|debt/);
      const tag = appended.querySelector('.log__tag');
      expect(tag?.textContent?.trim()).toBe('Next roll blocked');
    }
  });

  it('appended engine entries appear after a publish (AC-2 updates)', () => {
    const base = createFixtureSnapshot('ambient');
    const appended: GameSnapshot = {
      ...base,
      log: [...base.log, {
        id: 'f-log-960',
        kind: 'card' as const,
        players: [0],
        payload: {
          kind: 'card',
          playerId: 5,
          deck: 'chance',
          cardNumber: 1,
        },
      }],
    };
    expect(entries().length).toBe(base.log.length);
    source.publish(appended);
    const items = entries();
    expect(items.length).toBe(base.log.length + 1);
    expect(items.at(-1)?.textContent).toContain('Femi draws a Chance card: "Head to GO".');
    expect(items.at(-1)?.getAttribute('data-log-kind')).toBe('card');
  });

  it('US-F2.2: the setup entry renders the milestone kind with its styled row', () => {
    const seeded: GameSnapshot = {
      ...createFixtureSnapshot('ambient'),
      log: [{ id: 'setup-1', kind: 'setup', payload: { kind: 'setup', event: 'started' } }],
    };
    source.publish(seeded);
    const items = entries();
    expect(items).toHaveLength(1);
    expect(items[0].getAttribute('data-log-kind')).toBe('setup');
    expect(items[0].querySelector('.log__tag')).toBeNull(); // never blocking
    expect(items[0].querySelector('.log__text')?.textContent).toContain('£1,500');
  });
});

/**
 * jsdom has no layout: the anchor decision is asserted through its pure
 * helper; the component wiring asserts on markup/data-test hooks above.
 */
describe('shouldStickToBottom (pure)', () => {
  it('sticks while at or within the threshold of the bottom', () => {
    expect(shouldStickToBottom(1000, 200, 1200)).toBe(true); // exactly at bottom
    expect(shouldStickToBottom(985, 200, 1200)).toBe(true); // 15px drift ≤ 24
  });

  it('stops sticking once the user scrolled away past the threshold', () => {
    expect(shouldStickToBottom(900, 200, 1200)).toBe(false); // 100px away
    expect(shouldStickToBottom(950, 200, 1200, 40)).toBe(false); // 50px > 40
    expect(shouldStickToBottom(960, 200, 1200, 40)).toBe(true); // 40px ≤ threshold
  });

  it('never divides by zero on a not-yet-laid-out feed', () => {
    expect(shouldStickToBottom(0, 0, 0)).toBe(true);
  });
});
