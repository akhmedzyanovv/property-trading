# US-F6.5 — GOOJF card is kept by the owner until used or traded

**Feature:** [[f06-cards]] · **Traces:** FR-G5, UI-4, [[f07-taxes-free-parking-jail]], [[f09-trading]], [[glossary]] GOOJF
**Depends on:** [[us-f06.1-draw-resolve-return-card]] — GOOJF exists only in the decks
**Status:** Ready · **Manual check:** n/a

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
or auction. Bankruptcy has its own return-to-deck path
([[us-f11.3-bankruptcy-to-bank]]), which is not this story.

**Acceptance criteria:**
- [ ] The drawn GOOJF card is added to the owner's holdings (visible in their
  card list) rather than being returned to the deck bottom like other cards.
- [ ] Using it happens from the Jail exit UI (UI-4), returning the card to the
  bottom of the deck it came from ([[f07-taxes-free-parking-jail]]).
- [ ] Selling it goes through the trade composer (UI-3/UI-4) at a mutually
  agreed price ([[f09-trading]]; FR-G5).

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
**Status:** pending

### TC-F6.5.2 — Sell a GOOJF to another player at an agreed price (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game; B holding a
GOOJF; the trade composer ([[us-f09.2-goojf-trade-transfer]] — required for
this case)
**Preconditions:** the trade flow exists; B holds a GOOJF; A has cash.
**Steps:**
1. (2 tabs) A composes a trade offering an agreed cash amount for B's GOOJF
   (AC-3).
2. B accepts → both parties confirm and the trade executes atomically: the
   cash moves to B and the card moves to A (AC-3).
3. Check the offered price → it is exactly what the players agreed, with no
   engine-imposed price or auction (AC-3).
4. Later A is jailed → "Use GOOJF" is offered and releases A, proving the
   bought card is genuinely owned (AC-3).
5. Reload a tab → the trade is replayed identically and the card stays with A
   (baseline).
**Expected:** GOOJF changes hands only by mutual agreement through the trade
composer, after which the buyer can spend it like any owned card.
**Proves:** AC-3; FR-G5, UI-3, UI-4.
**Status:** pending
