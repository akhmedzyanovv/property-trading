# US-F14.2 — Numeric typography: figures in IBM Plex Mono

**Feature:** [[f14-design-typography]] · **Traces:** [[adr-0003-visual-design-typography]], [[decisions]] D16, NFR-2, NFR-7, [[f13-game-screen]] (UI-9 roster, UI-11 dice, UI-12 deeds, UI-13 log/toasts), [[f04-buying-auctions]] (auction/buy amounts)
**Depends on:** [[us-f14.1-design-tokens-typography]] — the font families/tokens must exist; all surfaces live since [[us-f13.4-notifications-messages]]
**Status:** Ready · **Manual check:** n/a

**As a** player
**I want** every monetary and stateless figure to render in the mono numeric
face with tabular alignment **so that** balances and amounts are comparable
at a glance and evolving values don't jitter.

**Context for the architect:** the numeric scope is every monetary/figured
readout: roster cash balances (UI-9/D16), Title-Deed card figures (print
price, rent schedule, house/hotel cost, mortgage value — FR-B2, UI-12),
auction current/required bids and buy-offer price (UI-1, FR-E1), the dice
result figures (UI-11 read-out), and message-log/toast amounts (rents,
taxes, GO salary, jail fine, trades — UI-13/D9). All *proportional* text
stays Inter (`--font-body`); display accents — headings, primary buttons,
dice *faces* — use Fraunces (`--font-display`). Typechoice is presentation
only: figures render from engine state exactly as today, no rounding,
formatting or derivation change (NFR-2); deed/log wording stays paraphrased
(NFR-7). Currency stays £ per FR-B1.

**Acceptance criteria:**
- [ ] Roster cash balances (all players) render in IBM Plex Mono 500 with
  digits column-aligned across rows.
- [ ] Deed card figures (price, rent schedule, house/hotel cost, mortgage
  value) render in mono, per surface.
- [ ] Auction bid amounts and the buy-offer price render in mono.
- [ ] The dice result read-out and every message-log/toast amount render in
  mono with tabular alignment.
- [ ] Buttons/headings/dice faces use Fraunces; all other proportional text
  uses Inter — no third proportional face appears anywhere.
- [ ] No behaviour change: amounts still derive from engine state only
  (NFR-2) and all F1–F13 ACs for those surfaces are unaffected.

**Testing use cases:**

### TC-F14.2.1 — Every figure surface is mono and tabular (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with
different cash balances per player, at least one deed with a rent schedule, an
unowned property to buy, and an auction to open
**Preconditions:** both tabs on the game screen; note each player's cash.
**Steps:**
1. (2 tabs) Read the roster with 3+ players → every cash balance renders in
   IBM Plex Mono and the digits line up column-wise down the list (AC-1).
2. Player cash changes in tab B (rent/buy) → the figure updates in mono
   without shifting the neighbouring row's alignment (AC-1).
3. Open a deed card → print price, the rent schedule rows, house/hotel cost
   and mortgage value all render in mono, aligned per column (AC-2).
4. Trigger a buy offer, then an auction → the deed price, current bid and
   required bid render in mono (AC-3).
5. Roll the dice and read the dice result → the result figures are mono while
   the dice faces themselves use the display face (AC-4, AC-5).
6. Check the log and a toast → every amount (rent, tax, GO salary, jail fine,
   trade cash) is mono and tabular (AC-4).
**Expected:** money reads as one aligned numeric column everywhere, so
balances and amounts can be compared at a glance.
**Proves:** AC-1, AC-2, AC-3, AC-4; UI-9, UI-11, UI-12, UI-13, FR-B2.
**Status:** pending

### TC-F14.2.2 — Only three families, and the figures still match engine state (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; DevTools
(font inspection); a rent landing and a tax landing
**Preconditions:** both tabs on the same game state.
**Steps:**
1. Inspect a heading, a primary button, a dice face, a paragraph and a cash
   figure → exactly three families resolve: Fraunces (display), Inter (body),
   IBM Plex Mono (numeric); no fourth proportional face appears anywhere
   (AC-5).
2. Walk the other surfaces (room entry, lobby, overlays, winner screen) →
   the same three families only (AC-5).
3. (2 tabs) Pay a rent and a tax → the amounts shown in the log and in the
   roster equal the deed/tax values exactly — the typeface changed nothing
   about the number (AC-6).
4. Compare both tabs' figures → identical amounts and identical formatting
   (£, digit grouping) (AC-6).
**Expected:** typography is the only difference: same numbers, from the same
engine state, in a fixed three-family system.
**Proves:** AC-5, AC-6; NFR-2, FR-B1, NFR-7.
**Status:** pending

**Resolutions / notes:**
- *Coverage note:* the "no third proportional face", "mono everywhere" and
  "tabular alignment" halves are also statically checkable (ported CSS
  declarations + the token contract from [[us-f14.1-design-tokens-typography]]);
  the journeys above prove what a user actually sees and that no amount
  changed value.
- Figures remain engine-derived; the £ formatting helper is introduced by
  [[us-f15.1-i18n-prep-typed-catalogs]] (FR-B1) — this story only changes the
  face, not the string.
