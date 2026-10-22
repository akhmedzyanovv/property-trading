# ADR-0003: Visual design system & typography ("Paper / Warm Editorial")

**Status:** Accepted (2026-10-21)
**Date:** 2026-10-21
**Context:** F13 ([[f13-game-screen]]) shipped the first design tokens
([[decisions]] D16) but pinned no visual direction: `src/styles.css` already
carries a warm paper palette while `Inter` is *declared* in the body
font-family yet no font is served (system fallback today), and no elevation
rules exist beyond ad-hoc borders. Decided in a design session 2026-10-21 via
user Q&A from four candidate directions (Paper Editorial / Swiss
soft-brutalist / neutral SaaS-minimal / organic green). Related:
[[adr-0001-network-architecture]], [[adr-0002-project-structure]],
[[decisions]], [[f13-game-screen]], [[f14-design-typography]].

## Decision

1. **Direction — "Paper / Warm Editorial".** The existing palette is kept
   unchanged: warm paper surface `#f4f1e6`, raised `#fffdf5`, green ink
   `#22301c`, hairline `#dcd8c8` (`--color-line`), the soft
   warning/ok/danger pairs, and the eight colour-group band tokens
   (`--group-*`, keyed to ColourGroupId per [[decisions]] D4). The current
   palette already matches the chosen direction — no token value changes.
2. **Typography — max three families, weights scoped to what is used**
   (keeps the font bundle small):

   | Role | Family & weights | Used for |
   |---|---|---|
   | Display | **Fraunces 600–700** (self-hosted variable font) | Headings, primary buttons, dice faces |
   | Body/UI | **Inter 400/500/600** | All proportional text |
   | Numeric | **IBM Plex Mono 500** | Cash balances, rent/am auction amounts, deed prices, dice result figures, message-log amounts — tabular alignment |

   IBM Plex Mono was chosen over JetBrains Mono in the session (harmonizes
   with Inter; quieter figures) — recorded as **decided**, not as an option.
3. **Font delivery — self-hosted.** Fonts ship as npm `@fontsource` packages
   (`@fontsource-variable/fraunces`, `@fontsource/inter`,
   `@fontsource/ibm-plex-mono`) imported at build time. **No
   Google-Fonts/CDN runtime dependency** — consistent with the
   offline-tolerance spirit of NFR-2/NFR-4 and
   [[f12-connection-robustness]].
4. **Depth/volume model — three shadow tokens and nothing else**, defined as
   design tokens in `src/styles.css` (following the US-F13.1 token pattern:
   anyComponentStyle style budgets mean shared token definitions live in the
   global stylesheet):

   | Token | Value | Applies to |
   |---|---|---|
   | `--shadow-raised` | e.g. `0 1px 2px rgb(34 48 28 / .06), 0 2px 6px rgb(34 48 28 / .10)` | Side panel cards, deed cards, dice, controls bar |
   | `--shadow-overlay` | e.g. `0 4px 12px rgb(34 48 28 / .18), 0 2px 4px rgb(34 48 28 / .10)` | Modal overlays, toasts, elevated/dragged elements |
   | `--shadow-flat` | none | Board spaces — flat, border-only (`--color-line` hairline) |

   Standing rule: an element with a visible border may carry
   `--shadow-raised`; board spaces stay flat.
5. **Dark mode is out of scope for v1** (single light `color-scheme`, as
   already declared), but the system stays token-based so a dark scheme
   remains possible later without renaming anything.

## Consequences

**Positives:** one coherent visual language across all surfaces; fonts work
offline with zero external requests (NFR-4 posture); bundle kept small by
scoping weights; elevation is expressed only through tokens, so the depth
model can be audited globally; token-based foundation keeps dark mode a
possible v2 add-on.

**Negatives / accepted trade-offs:** self-hosting adds font bytes to the
bundle — accepted (weights are scoped, and @fontsource keeps files modest);
three families are a maintenance surface: any *new* weight or family must be
added here first, not imported ad hoc.

Deferred with owner: dark mode (v1 out of scope — revisit post-v1).

## Traceability

Restyles presentation only — no FR/NFR behaviour change: every F1–F13
acceptance criterion and the state→controls mapping
([[us-f13.3-state-controls-mapping]]) remain normative. Recorded against NFR-2
(presentation only, engine untouched), NFR-4, NFR-7 (paraphrased text
unaffected), §5.1 UI-9–UI-14, [[decisions]] D4 (palette & IP posture
unchanged) and D16 (flat board/board conventions). Authored with feature F14
([[f14-design-typography]]).
