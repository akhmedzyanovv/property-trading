import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Button typography & sizing alignment (US-F14.2 bugfix)', () => {
  const rootDir = process.cwd();

  it('normalizes base button typography in src/styles.css', () => {
    const stylesContent = fs.readFileSync(path.join(rootDir, 'src/styles.css'), 'utf-8');
    const buttonRule = /button\s*\{[^}]*font-size:\s*0\.95rem;[^}]*line-height:\s*1\.25;[^}]*\}/;
    expect(buttonRule.test(stylesContent)).toBe(true);
  });

  it('aligns invite card buttons (Share and Copy link) with display face and 0.95rem font-size', () => {
    const inviteCss = fs.readFileSync(
      path.join(rootDir, 'src/app/game/panel/invite-card.css'),
      'utf-8',
    );
    expect(inviteCss).not.toContain('font: inherit;');
    const inviteBtnRule = /\.invite__btn\s*\{[^}]*font-family:\s*var\(--font-display\);[^}]*font-size:\s*0\.95rem;[^}]*line-height:\s*1\.25;[^}]*\}/;
    expect(inviteBtnRule.test(inviteCss)).toBe(true);
  });

  it('explicitly defines 0.95rem and 1.25 line-height on Start game button in waiting-lobby.css', () => {
    const lobbyCss = fs.readFileSync(
      path.join(rootDir, 'src/app/game/lobby/waiting-lobby.css'),
      'utf-8',
    );
    const startBtnRule = /\.lobby__start-btn\s*\{[^}]*font-size:\s*0\.95rem;[^}]*line-height:\s*1\.25;[^}]*\}/;
    expect(startBtnRule.test(lobbyCss)).toBe(true);
  });

  it('explicitly defines 0.95rem and 1.25 line-height on controls bar buttons in controls-bar.css', () => {
    const controlsCss = fs.readFileSync(
      path.join(rootDir, 'src/app/game/controls/controls-bar.css'),
      'utf-8',
    );
    const controlsBtnRule = /\.controls__button\s*\{[^}]*font-size:\s*0\.95rem;[^}]*line-height:\s*1\.25;[^}]*\}/;
    expect(controlsBtnRule.test(controlsCss)).toBe(true);
  });

  it('explicitly defines 0.95rem and 1.25 line-height on room entry create button in room-entry.css', () => {
    const entryCss = fs.readFileSync(
      path.join(rootDir, 'src/app/room/room-entry.css'),
      'utf-8',
    );
    const entryBtnRule = /\.entry__create\s*\{[^}]*font-size:\s*0\.95rem;[^}]*line-height:\s*1\.25;[^}]*\}/;
    expect(entryBtnRule.test(entryCss)).toBe(true);
  });

  it('suppresses focus outline and box-shadow on modal close buttons in src/styles.css (US-F13.17 AC-8)', () => {
    const stylesContent = fs.readFileSync(path.join(rootDir, 'src/styles.css'), 'utf-8');
    const expectedSelectors = [
      '.overlay__close',
      '.build-sell-card__close',
      '.mortgage-lift-card__close',
      '.winner-dialog__close',
      '.deed__close',
      '.close-button',
      '.center-deed__close',
    ];
    const focusBlock = stylesContent.match(/\.overlay__close[\s\S]*?\{[^}]*\}/)?.[0] ?? '';
    for (const sel of expectedSelectors) {
      expect(focusBlock).toContain(`${sel}:focus`);
      expect(focusBlock).toContain(`${sel}:focus-visible`);
    }
    expect(focusBlock).toMatch(/outline:\s*none/);
    expect(focusBlock).toMatch(/box-shadow:\s*none/);
  });
});
