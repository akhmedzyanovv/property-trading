import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BrowserInviteSharer } from './browser-invite-sharer';

const TOPIC = '0123456789abcdef';
const URL = `http://localhost:3000/game/${TOPIC}`;

/** jsdom's navigator owns share/clipboard; tests stub per case. */
function stubShare(value: unknown): void {
  Object.defineProperty(window.navigator, 'share', { value, configurable: true });
}

function stubClipboard(value: unknown): void {
  Object.defineProperty(window.navigator, 'clipboard', { value, configurable: true });
}

describe('BrowserInviteSharer.urlOf', () => {
  it('builds the absolute invite URL from the current origin', () => {
    expect(new BrowserInviteSharer().urlOf(TOPIC)).toBe(URL);
  });

  it('preserves a subpath <base href> when hosted under a subdirectory', () => {
    const base = document.createElement('base');
    base.setAttribute('href', '/property-trading/');
    document.head.appendChild(base);
    try {
      expect(new BrowserInviteSharer().urlOf(TOPIC)).toBe(
        `http://localhost:3000/property-trading/game/${TOPIC}`,
      );
    } finally {
      base.remove();
    }
  });
});

describe('BrowserInviteSharer.share', () => {
  beforeEach(() => stubShare(undefined));

  it('reports honest unsupported when the Web Share API is missing', async () => {
    stubShare(undefined);
    const outcome = await new BrowserInviteSharer().share(URL);
    expect(outcome).toBe('unsupported');
  });

  it('shares the URL with the fixed neutral copy (NFR-7, D4)', async () => {
    const share = vi.fn(async () => undefined);
    stubShare(share);
    const outcome = await new BrowserInviteSharer().share(URL);
    expect(outcome).toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: 'Property Trading',
      text: `Join my Property Trading room: ${URL}`,
      url: URL,
    });
  });

  it('reports aborted when the user cancels the share sheet', async () => {
    const share = vi.fn(async () => {
      throw Object.assign(new Error('cancel'), { name: 'AbortError' });
    });
    stubShare(share);
    expect(await new BrowserInviteSharer().share(URL)).toBe('aborted');
  });

  it('reports failed on other share errors', async () => {
    const share = vi.fn(async () => {
      throw new TypeError('denied');
    });
    stubShare(share);
    expect(await new BrowserInviteSharer().share(URL)).toBe('failed');
  });
});

describe('BrowserInviteSharer.copy', () => {
  it('reports honest unsupported when the clipboard API is missing', async () => {
    stubClipboard(undefined);
    const outcome = await new BrowserInviteSharer().copy(URL);
    expect(outcome).toBe('unsupported');
  });

  it('writes the URL to the clipboard', async () => {
    const writeText = vi.fn(async () => undefined);
    stubClipboard({ writeText });
    const outcome = await new BrowserInviteSharer().copy(URL);
    expect(outcome).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(URL);
  });

  it('reports failed when the write is rejected', async () => {
    stubClipboard({ writeText: vi.fn(async () => {
      throw new Error('denied');
    }) });
    expect(await new BrowserInviteSharer().copy(URL)).toBe('failed');
  });
});
