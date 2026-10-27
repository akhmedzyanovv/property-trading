import * as fs from 'node:fs';
import * as path from 'node:path';

describe('styles-tokens and typography (US-F14.1)', () => {
  const stylesPath = path.resolve(process.cwd(), 'src/styles.css');
  let stylesContent: string;

  beforeAll(() => {
    stylesContent = fs.readFileSync(stylesPath, 'utf-8');
  });

  describe('AC-1 & AC-3: self-hosted scoped font imports', () => {
    it('imports Fraunces variable wght font', () => {
      expect(stylesContent).toContain("@import '@fontsource-variable/fraunces/wght.css';");
    });

    it('imports Inter 400, 500, and 600 weights', () => {
      expect(stylesContent).toContain("@import '@fontsource/inter/400.css';");
      expect(stylesContent).toContain("@import '@fontsource/inter/500.css';");
      expect(stylesContent).toContain("@import '@fontsource/inter/600.css';");
    });

    it('imports IBM Plex Mono 500 weight', () => {
      expect(stylesContent).toContain("@import '@fontsource/ibm-plex-mono/500.css';");
    });

    it('contains zero external font or stylesheet URLs (no http:, https:, Google Fonts, or CDN)', () => {
      expect(stylesContent).not.toMatch(/https?:\/\//i);
      expect(stylesContent).not.toContain('fonts.googleapis.com');
      expect(stylesContent).not.toContain('fonts.gstatic.com');
    });

    it('does not import unscoped package bundles or unintended weights', () => {
      const importMatches = stylesContent.match(/@import\s+['"][^'"]+['"];/g) ?? [];
      const expectedImports = [
        "@import '@fontsource-variable/fraunces/wght.css';",
        "@import '@fontsource/inter/400.css';",
        "@import '@fontsource/inter/500.css';",
        "@import '@fontsource/inter/600.css';",
        "@import '@fontsource/ibm-plex-mono/500.css';",
      ];
      expect(importMatches).toEqual(expectedImports);
    });
  });

  describe('AC-2: design tokens defined in :root', () => {
    it('defines --font-display, --font-body, and --font-numeric in :root', () => {
      expect(stylesContent).toContain(
        "--font-display: 'Fraunces Variable', 'Fraunces', Georgia, serif;",
      );
      expect(stylesContent).toContain(
        "--font-body: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;",
      );
      expect(stylesContent).toContain(
        "--font-numeric: 'IBM Plex Mono', ui-monospace, monospace;",
      );
    });

    it('defines --shadow-raised, --shadow-overlay, and --shadow-flat in :root', () => {
      expect(stylesContent).toContain(
        '--shadow-raised: 0 1px 2px rgb(34 48 28 / 0.06), 0 2px 6px rgb(34 48 28 / 0.1);',
      );
      expect(stylesContent).toContain(
        '--shadow-overlay: 0 4px 12px rgb(34 48 28 / 0.18), 0 2px 4px rgb(34 48 28 / 0.1);',
      );
      expect(stylesContent).toContain('--shadow-flat: none;');
    });

    it('sets default font-family to var(--font-body)', () => {
      expect(stylesContent).toContain('font-family: var(--font-body);');
    });

    it('sets heading font-family to var(--font-display)', () => {
      const headingBlockRegex =
        /h1,\s*h2,\s*h3,\s*h4,\s*h5,\s*h6\s*\{[^}]*font-family:\s*var\(--font-display\);[^}]*\}/;
      expect(headingBlockRegex.test(stylesContent)).toBe(true);
    });
  });
});
