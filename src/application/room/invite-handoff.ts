import type { Topic } from '../../domain/room/topic';

/**
 * Outcomes for handing off an invite (US-F1.1). `unsupported` means the
 * browser offers no such mechanism, so the UI can fall back honestly.
 */
export type ShareOutcome = 'shared' | 'aborted' | 'failed' | 'unsupported';
export type CopyOutcome = 'copied' | 'failed' | 'unsupported';

/**
 * Port: browser-native invite handoff (Share API / clipboard). The share
 * text is fixed domain copy (NFR-7, D4) — adapters must interpolate the
 * URL through the Domain template, not invent their own wording.
 */
export interface InviteHandoff {
  /** Absolute invite URL for `topic`, rooted at the current origin. */
  urlOf(topic: Topic): string;

  /** Whether the native share flow can be offered at all. */
  canShare(): boolean;

  /** Opens the system share sheet with the fixed share text. */
  share(url: string): Promise<ShareOutcome>;

  /** Writes the invite URL to the system clipboard. */
  copy(url: string): Promise<CopyOutcome>;
}
