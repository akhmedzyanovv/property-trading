import type { InviteHandoff } from '../../application/room/invite-handoff';
import { APP_TITLE } from '../../domain/naming';
import { buildInvitePath, buildShareText } from '../../domain/room/invite';
import type { Topic } from '../../domain/room/topic';

/**
 * Infrastructure adapter: browser invite handoff (US-F1.1) — Web Share API
 * first (fixed neutral copy, NFR-7/D4), clipboard fallback, and an honest
 * `unsupported` result when neither mechanism exists.
 */
export class BrowserInviteSharer implements InviteHandoff {
  urlOf(topic: Topic): string {
    const path = buildInvitePath(topic);
    const baseHref = typeof document !== 'undefined' ? document.querySelector('base')?.href : undefined;
    if (baseHref) {
      const normalizedBase = baseHref.endsWith('/') ? baseHref : `${baseHref}/`;
      return new URL(path.replace(/^\//, ''), normalizedBase).href;
    }
    return `${location.origin}${path}`;
  }

  canShare(): boolean {
    return typeof navigator.share === 'function';
  }

  async share(url: string): Promise<'shared' | 'aborted' | 'failed' | 'unsupported'> {
    if (!this.canShare()) return 'unsupported';
    try {
      await navigator.share({ title: APP_TITLE, text: buildShareText(url), url });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'aborted';
      return 'failed';
    }
  }

  async copy(url: string): Promise<'copied' | 'failed' | 'unsupported'> {
    const clipboard = navigator.clipboard;
    if (typeof clipboard?.writeText !== 'function') return 'unsupported';
    try {
      await clipboard.writeText(url);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
}

/** Web Share rejection semantics: AbortError means the user cancelled. */
function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}
