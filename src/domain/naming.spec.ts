/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  ENFORCEMENT TEST — not domain logic (NFR-7, D4, US-F1.1).
 *
 *  Runs in the plain-Node Vitest lane to police the working title across the
 *  shipped source: the trademarked brand name must never appear anywhere
 *  under src/, and every user-visible name reads "Property Trading".
 *  (The banned string is assembled below so this file can contain it.)
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { APP_TITLE } from './naming';
import { SHARE_TEXT_TEMPLATE } from './room/invite';

const BRAND = ['Mon', 'opoly'].join('');

const SOURCE_EXTENSIONS = new Set(['.ts', '.html', '.css', '.scss', '.md']);
// Both lanes (vitest node + ng test) run with the workspace as cwd.
const SRC_ROOT = join(process.cwd(), 'src');

/** Recursively lists all source files under src/. */
function* sourceFiles(root: string): Generator<string> {
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    if (statSync(path).isDirectory()) {
      yield* sourceFiles(path);
    } else if (SOURCE_EXTENSIONS.has(name.slice(name.lastIndexOf('.')))) {
      yield path;
    }
  }
}

describe('neutral working title (NFR-7/D4 enforcement)', () => {
  it('keeps the trademarked brand name out of all shipped sources', () => {
    const offenders = [...sourceFiles(SRC_ROOT)].filter((path) =>
      readFileSync(path, 'utf8').includes(BRAND),
    );
    expect(offenders).toEqual([]);
  });

  it('uses the neutral title for app-title constants', () => {
    expect(APP_TITLE).toBe('Property Trading');
  });

  it('uses the neutral title in the fixed share text', () => {
    expect(SHARE_TEXT_TEMPLATE).toBe(`Join my ${APP_TITLE} room: {link}`);
  });

  it('sets the document title in index.html to the neutral title', () => {
    const html = readFileSync(join(SRC_ROOT, 'index.html'), 'utf8');
    expect(html).toMatch(new RegExp(`<title>\\s*${APP_TITLE}\\s*</title>`));
  });
});
