/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  ENFORCEMENT TEST — depth model elevation audit (ADR-0003, US-F14.3 AC-1).
 *
 *  Ensures no ad-hoc box-shadow declaration exists in any component stylesheet
 *  outside the three design tokens: var(--shadow-raised), var(--shadow-overlay),
 *  or var(--shadow-flat).
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP_DIR = join(process.cwd(), 'src/app');

function* getCssFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      yield* getCssFiles(full);
    } else if (name.endsWith('.css')) {
      yield full;
    }
  }
}

describe('Depth model elevation audit (US-F14.3 AC-1)', () => {
  it('ensures no ad-hoc box-shadow exists outside var(--shadow-*) in src/app/**/*.css', () => {
    const validShadowPattern = /^box-shadow:\s*var\(--shadow-(?:raised|overlay|flat)\);?$/;
    const violations: { file: string; line: number; text: string }[] = [];

    for (const file of getCssFiles(APP_DIR)) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, index) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('box-shadow:') && !validShadowPattern.test(trimmed)) {
          violations.push({ file, line: index + 1, text: trimmed });
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
