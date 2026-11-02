# US-F6.5 — GOOJF card is kept by the owner until used or traded

**Feature:** [[f06-cards]] · **Traces:** FR-G5, UI-4, UI-7, [[f07-taxes-free-parking-jail]], [[f09-trading]], [[glossary]] GOOJF
**Depends on:** [[us-f06.1-draw-resolve-return-card]] — GOOJF exists only in the decks
**Status:** Done (reviewed 2026-10-27) · **Manual check:** passed 2026-10-27

**As a** player receiving a Get Out Of Jail Free card
**I want** to keep it in my holdings until I use it to leave Jail or sell it to
another player at a mutually agreed price **so that** the card is a genuine,
tradeable asset.

**Context for the architect (rules in force):** a drawn GOOJF card is a held
asset — it is not returned to the deck bottom like other cards (FR-G5). The
holding must remember **which deck the card came from**, because using it
returns it to the bottom of that same deck (FR-G5, UI-4). Using it happens only
from the Jail exit UI (UI-7, [[us-f07.4-jail-exit-options]]); selling it
happens only through the trade composer at a mutually agreed price (UI-3/UI-4,
FR-G5, [[us-f09.2-goojf-trade-transfer]]) — the engine imposes no fixed price
or auction. When a player holds multiple GOOJF cards (both Chance and Community
Chest), pressing "Use GOOJF" on the controls bar (UI-7) defaults to using the
first card held in FIFO order (`player.goojfHeld[0]`), returning that card to
the bottom of its originating deck. Bankruptcy has its own return-to-deck path
([[us-f11.3-bankruptcy-to-bank]]), which is not this story.

**Acceptance criteria:**
- [x] The drawn GOOJF card is added to the owner's holdings (visible in their
  card list) rather than being returned to the deck bottom like other cards.
- [x] Using it happens from the Jail exit UI (UI-4, UI-7), returning the card
  to the bottom of the deck it came from ([[f07-taxes-free-parking-jail]]).
- [x] If the player holds both GOOJF cards, "Use GOOJF" from the controls bar
  defaults to consuming the first held card in FIFO order (`player.goojfHeld[0]`).
- [x] Selling it goes through the trade composer (UI-3/UI-4) at a mutually
  agreed price ([[f09-trading]]; FR-G5). *(Covered in
  [[us-f09.2-goojf-trade-transfer]] — Done reviewed 2026-11-01; engine half
  closed, manual half owned by that story's TC-F9.2.1.)*

**Testing use cases:**

### TC-F6.5.1 — Draw a GOOJF, keep it, and return it to its deck on use (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; a seeded
deck with a GOOJF card in a known position; a way to get the holder jailed
(any of the three causes); [[us-f07.4-jail-exit-options]]
**Preconditions:** B is positioned to draw the GOOJF card from one known deck;
note that deck's remaining order.
**Steps:**
1. (2 tabs) B draws the GOOJF card → it appears in B's holdings/card list and
   is not on the deck bottom (AC-1).
2. Continue drawing from that deck → the next card is the following seeded
   card, i.e. the GOOJF is out of circulation (AC-1).
3. B is sent to Jail (any cause) → on B's next turn the Jail dialog offers
   "Use GOOJF" (AC-2 baseline).
4. Choose Use GOOJF → B is released without paying, and the card goes to the
   bottom of the deck it came from (AC-2).
5. Draw through that deck to its bottom → the returned GOOJF appears in normal
   rotation (AC-2).
6. Compare both tabs' holdings and deck state → identical (baseline).
**Expected:** the GOOJF is a genuine held asset that returns to its own deck
only when spent.
**Proves:** AC-1, AC-2; FR-G5, UI-4.
**Status:** passed 2026-10-27

### TC-F6.5.2 — Sell a GOOJF to another player at an agreed price (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; B holding a
GOOJF; the trade composer ([[us-f09.2-goojf-trade-transfer]] — required for
this case)
**Preconditions:** the trade flow exists; B holds a GOOJF; A has cash.
**Steps:**
1. (2 tabs) A composes a trade offering an agreed cash amount for B's GOOJF
   (AC-4).
2. B accepts → both parties confirm and the trade executes atomically: the
   cash moves to B and the card moves to A (AC-4).
3. Check the offered price → it is exactly what the players agreed, with no
   engine-imposed price or auction (AC-4).
4. Later A is jailed → "Use GOOJF" is offered and releases A, proving the
   bought card is genuinely owned (AC-4).
5. Reload a tab → the trade is replayed identically and the card stays with A
   (baseline).
**Expected:** GOOJF changes hands only by mutual agreement through the trade
composer, after which the buyer can spend it like any owned card.
**Proves:** AC-4; FR-G5, UI-3, UI-4.
**Status:** pending — **engine half CLOSED 2026-11-01:** the deferred
engine-level coverage (trade-acquired GOOJF — FIFO consumption across
drawn+bought cards and return to the ORIGINATING deck — plus held-at-
propose/accept/confirm validation) was implemented and reviewer-verified by
[[us-f09.2-goojf-trade-transfer]] via the extended `use-goojf.spec.ts`
chain. The **live-composer manual half is now owned by that story's
TC-F9.2.1 manual run**; steps 1–3/5 above may be exercised through
TC-F9.2.1 when the user runs F9.2's outstanding manual check.
**RESOLVED 2026-11-02:** TC-F9.2.1's manual run **passed 2026-11-02**
(user verification) — the deferred-coverage annotation on this TC is now
closed: the engine half was closed 2026-11-01 and the live-composer manual
half passed with it the following day. No separate manual run of
TC-F6.5.2 is outstanding.

### TC-F6.5.3 — Hold both GOOJF cards: "Use GOOJF" consumes first held card in FIFO order (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; player B
holding both GOOJF cards (acquired in sequence: Chance first, Community Chest
second); a way to jail B; [[us-f07.4-jail-exit-options]]
**Preconditions:** B holds Chance GOOJF (acquired first) and Community Chest
GOOJF (acquired second); B is jailed; note both deck discards/bottoms.
**Steps:**
1. (2 tabs) On B's jailed turn start → choose "Use GOOJF" from the controls bar
   (AC-3).
2. Check B's holdings → the first acquired card (Chance GOOJF) is consumed and
   removed; Community Chest GOOJF remains in holdings (AC-3).
3. Check Chance deck bottom → Chance GOOJF has returned to the bottom of the
   Chance deck (AC-2, AC-3).
4. B is released from Jail without paying a fine (AC-2).
5. Reload / check both tabs → holdings and deck states are identical on both
   peers (baseline).
**Expected:** with multiple GOOJF cards held, the single "Use GOOJF" control
deterministically consumes the oldest card (FIFO), preserving remaining cards.
**Proves:** AC-2, AC-3; FR-G5, UI-4, UI-7.
**Status:** passed 2026-10-27

## Resolutions / notes
- *Implementation & review close-out (2026-10-27, reviewer APPROVE):*
  - Implementation verified green by Reviewer with unit tests passing.
  - Drawn GOOJF cards are retained in player holdings (`player.goojfHeld`, `player.goojfCards`) instead of returning to the bottom of the deck (FR-G5).
  - Deck origin provenance (`chance` vs `chest`) is preserved in holdings.
  - Using a GOOJF returns it to the bottom of its originating deck.
  - Multi-GOOJF usage defaults to FIFO order (`player.goojfHeld[0]`).
  - Selling via trade composer is deferred to [[us-f09.2-goojf-trade-transfer]]; asset holding model supports transfer. *2026-11-01:* that story is Done — the TC-F6.5.2 engine half is CLOSED (see its status); the live-composer manual half is owned by its TC-F9.2.1 manual run. *2026-11-02:* that manual run passed — the deferred-coverage annotation is fully resolved.
  - Story marked `Done (reviewed 2026-10-27)` with `Manual check: passed 2026-10-27`.
