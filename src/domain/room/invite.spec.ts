import { describe, expect, it } from 'vitest';

import {
  INVITE_PATH,
  SHARE_TEXT_TEMPLATE,
  buildInvite,
  buildInvitePath,
  buildShareText,
  parseInvitePath,
} from './invite';

const TOPIC = '0123456789abcdef';

describe('INVITE_PATH', () => {
  it('pins the canonical URL shape (URL = topic = room identity)', () => {
    expect(INVITE_PATH).toBe('/game/{topic}');
  });
});

describe('SHARE_TEXT_TEMPLATE', () => {
  it('is the fixed neutral share copy (NFR-7, D4)', () => {
    expect(SHARE_TEXT_TEMPLATE).toBe('Join my Property Trading room: {link}');
  });
});

describe('buildInvitePath', () => {
  it('interpolates the topic', () => {
    expect(buildInvitePath(TOPIC)).toBe(`/game/${TOPIC}`);
  });
});

describe('buildInvite', () => {
  it('pairs the topic with its canonical path', () => {
    expect(buildInvite(TOPIC)).toEqual({ topic: TOPIC, path: `/game/${TOPIC}` });
  });
});

describe('parseInvitePath', () => {
  it('round-trips a built path', () => {
    const path = buildInvitePath(TOPIC);
    expect(parseInvitePath(path)).toBe(TOPIC);
  });

  it('accepts a valid topic through the full Invite shape', () => {
    const topic = 'abcdefghjkmnpqrs'; // 16 chars, all in the room alphabet
    expect(parseInvitePath(buildInvitePath(topic))).toBe(topic);
    const invite = buildInvite(topic);
    expect(parseInvitePath(invite.path)).toBe(invite.topic);
  });

  it('rejects anything else', () => {
    expect(parseInvitePath('/')).toBeNull();
    expect(parseInvitePath(`/game`)).toBeNull();
    expect(parseInvitePath('/other/0123456789abcdefgh')).toBeNull();
    expect(parseInvitePath('/game/0123456789abcdefgh/extra')).toBeNull();
    expect(parseInvitePath('/game/night')).toBeNull(); // malformed topic (3 vs 16 chars)
  });
});

describe('buildShareText', () => {
  it('interpolates the link into the fixed copy', () => {
    expect(buildShareText('/game/0123456789abcdef')).toBe(
      `Join my Property Trading room: /game/0123456789abcdef`,
    );
  });
});
