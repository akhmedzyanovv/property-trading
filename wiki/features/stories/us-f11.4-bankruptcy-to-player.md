# US-F11.4 — Bankruptcy to another player: buildings to Bank, assets pass

**Feature:** [[f11-debt-bankruptcy-win]] · **Traces:** FR-M3, FR-L4, FR-K2, FR-F5, [[glossary]] Bankruptcy, [[decisions]] D15, D37, D38
**Depends on:** [[us-f11.2-insolvency-wizard]] · [[us-f10.3-mortgaged-transfer-l4]] · [[us-f08.4-finite-building-stock]] — lift/keep-mortgaged choices; stock accounting
**Status:** Done (reviewed 2026-11-05) · **Manual check:** passed 2026-11-07

**As a** creditor player
**I want** to receive everything the rules give me — cash, deeds and GOOJF
cards — when my debtor goes bankrupt to me
**so that** hardship resolution works exactly the same way as the physical
game, including mortgaged transfers.

**Context for the architect (rules in force):** buildings of the debtor go to
the Bank at half their printed cost (the cash return follows FR-K2 mechanics).
The creditor immediately pays the 10% interest on each mortgaged property
received (to the Bank — [[decisions]] D38), then chooses per property: lift it
fully (paying the mortgage amount + 10% per FR-L2 — plus the FR-L4(b)
variant's pending extra 10%, so a (b)-marked deed lifts at amount + 20%,
D37) or keep it mortgaged ([[us-f10.3-mortgaged-transfer-l4]]). Received GOOJF cards stay with
the creditor (differing from the Bankruptcy-to-Bank case, see
[[business-requirements]] FR-M2). Stock accounting is shared with
[[us-f08.4-finite-building-stock]]; the whole handover is one atomic event set.

**Acceptance criteria:**
- [x] Debtor's buildings transfer to the Bank and are credited at half printed
  cost to the settlement, then vanish to stock (FR-M3 with FR-K2 stock
  accounting).
- [x] The creditor receives all of the debtor's cash, Title Deeds and GOOJF
  cards.
- [x] For each mortgaged deed delivered, the creditor must immediately pay
  10% (to the Bank, D38); then per deed choose lift-now (amount + 10% per
  FR-L2, or amount + 20% where the deed arrived under FR-L4(b) — D37) or keep
  mortgaged.
- [x] The transfer is logged as one reproducible event set.

**Testing use cases:**

### TC-F11.4.1 — A player creditor receives everything and prices each mortgaged deed (3 tabs)
**Kind:** manual · **Needs:** three tabs in one room; a started game seeded so B
owes A more than their forced-sale value, with B holding cash, a built-up group
(houses), one mortgaged deed, one FR-L4(b)-variant deed and a GOOJF; C a third
solvent player so the game continues; the insolvency wizard and the lift action
**Preconditions:** A, B and C seated; B's debt to A is escalated; note B's cash,
building counts, the house/hotel stock counters, A's cash and each mortgage
value.
**Steps:**
1. (3 tabs) B is declared bankrupt to A → B's cash, Title Deeds and GOOJF
   cards all appear in A's holdings, and B's buildings leave the board (AC-2).
2. Check the settlement figures and the stock counters → buildings are
   credited at half their printed cost and the house/hotel counters rise by the
   returned units (AC-1).
3. Watch A's cash → the 10% interest on every mortgaged deed received is
   charged immediately (AC-3).
4. For one received mortgaged deed A chooses lift-now → A pays the mortgage
   amount + 10% (FR-L2) and it turns face-up (AC-3).
5. For the FR-L4(b)-variant deed A chooses keep-mortgaged → it stays face-down
   with the double-interest marker; a later lift is one rounded charge of
   amount + 20% (AC-3, D37).
6. Check the log on all three tabs → one reproducible event set covers the
   cash, deeds, GOOJF cards and buildings, identical on every peer (AC-4).
**Expected:** a player-to-player bankruptcy is a full asset handover whose
mortgage costs and building refunds are exact and replayable.
**Proves:** AC-1, AC-2, AC-3, AC-4; FR-M3, FR-L4, FR-K2, D15.
**Status:** passed 2026-11-07
