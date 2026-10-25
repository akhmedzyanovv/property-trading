import { describe, expect, it } from 'vitest';
import type { MessageId } from './messages.en';
import { TranslateService } from './translate.service';

describe('TranslateService', () => {
  const service = new TranslateService();

  it('translates known message id', () => {
    expect(service.t('control.roll')).toBe('Roll');
    expect(service.t('entry.create_room')).toBe('Create room');
  });

  it('interpolates named parameters', () => {
    expect(service.t('reason.not-enough-cash', { amount: '£60' })).toBe('Not enough cash for £60');
    expect(service.t('log.salary', { name: 'Alice', amount: '£200' })).toBe(
      'Alice collected the £200 GO salary.',
    );
  });

  it('handles falsy numeric parameters such as 0 correctly', () => {
    expect(service.t('status.auction-highest-bid', { amount: '£0' })).toBe(
      'Auction in progress — next roll blocked (highest bid £0)',
    );
    expect(service.t('lobby.turn_order', { order: 0 })).toBe('Turn 0');
  });

  it('preserves unreplaced parameters', () => {
    expect(service.t('reason.not-enough-cash')).toBe('Not enough cash for {amount}');
  });

  it('returns key if message id is unknown', () => {
    expect(service.t('unknown.key' as MessageId)).toBe('unknown.key');
  });

  it('selects localized text according to active locale with en fallback', () => {
    expect(service.select({ en: 'Go', ru: 'Вперед' })).toBe('Go');

    service.locale.set('ru');
    expect(service.select({ en: 'Go', ru: 'Вперед' })).toBe('Вперед');
    // Fallback when ru is empty
    expect(service.select({ en: 'Water Works', ru: '' })).toBe('Water Works');
    // Reset to default
    service.locale.set('en');
  });
});
