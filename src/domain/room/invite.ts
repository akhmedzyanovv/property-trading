/**
 * US-F1.1 / adr-0001: a room invite is fully described by its topic —
 * `…/game/{topic}` (URL = topic = room identity, no registry). Share copy is
 * fixed neutral text (NFR-7, D4): the trademarked brand never appears
 * (enforced by ../naming.spec.ts).
 */

import { parseTopic, type Topic } from './topic';

/** Canonical invite path shape; `{topic}` is the single interpolation slot. */
export const INVITE_PATH = '/game/{topic}';

/** Fixed invite copy; `{link}` is the full invite URL. */
export const SHARE_TEXT_TEMPLATE = 'Join my Property Trading room: {link}';

/** A shareable room invite: the identity plus its canonical path. */
export interface Invite {
  readonly topic: Topic;
  readonly path: string;
}

/** Interpolates a validated topic into the canonical invite path. */
export function buildInvitePath(topic: Topic): string {
  return INVITE_PATH.replace('{topic}', topic);
}

/** Assembles an Invite from a validated topic (no validation is done here). */
export function buildInvite(topic: Topic): Invite {
  return { topic, path: buildInvitePath(topic) };
}

/**
 * Reverses {@link buildInvitePath}: extracts and validates the topic from a
 * URL path / URL segment. Null for anything that is not `/game/{topic}`.
 */
export function parseInvitePath(path: string): Topic | null {
  const topic = /^\/game\/([^/?#]+)$/.exec(path)?.[1];
  return topic === undefined ? null : parseTopic(topic);
}

/** Interpolates the invite URL into the fixed share text. */
export function buildShareText(link: string): string {
  return SHARE_TEXT_TEMPLATE.replace('{link}', link);
}
