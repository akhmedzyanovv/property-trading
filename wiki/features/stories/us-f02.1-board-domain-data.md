# US-F2.1 — Fixed board and domain data load

**Feature:** [[f02-setup-first-turn]] · **Traces:** FR-B1, FR-B2, FR-B3, NFR-2, NFR-9, [[decisions]] D5, D19, D20, D22
**Depends on:** [[us-f00.2-clean-architecture-scaffold]] — layer homes for the static data
**Status:** Done (reviewed 2026-10-21; verdict ACCEPT, all 5 AC pass) · **Manual check:** pending

**As a** player
**I want** the game to present one fixed classic board with all its components
**so that** every peer sees the identical physical game and no configuration
ambiguity exists.

**Context for the architect:** board and equipment data are static domain data
([[decisions]] D5); no custom boards in v1. Data model per FR-B1–B3: 40
clockwise spaces from GO (22 Sites in 8 colour groups, 4 Stations, 2 Utilities,
3 Chance + 3 Community Chest spaces, Go To Jail, Jail/Just Visiting, Free
Parking, GO, Income Tax, Luxury Tax); Title Deeds for all 28 properties
(price, rent schedule, mortgage value, and for Sites house + hotel cost);
16+16 card decks; 32 Houses / 12 Hotels stock; 2d6 dice; £1,500 start cash;
£200 GO salary; spaces ordered cheapest group to top-value Site, named per
the user-confirmed named board set ([[decisions]] D19 — numbering/table
above describes counts only, not names).

*Named board set & locales (added 2026-10-21):* canonical space/card names
are the D19 set, authored in this data file; per NFR-9/D20 each space and
card carries both `en` and `ru` names from day one (ru: «Балтийский» /
«Финляндский» / «Ладожский» / «Московский» вокзалы, «Электрокомпания» /
«Водоканал», «Вкусно и точка», «Лада»; other brands identical across
locales; deck/card *text* en in v1 with ru copies in the same file). Per
[[decisions]] D22 the ru card/prose copies are **user-authored** — until the
user supplies them, the en value occupies both locale slots as first-pass
fallback; the ba does not draft translations.

*Validation ownership (arising from the F13.1 review, 2026-10-20):* US-F2.1
owns confirming the board/deed data against the rule set. The current
`src/domain/board/board-data.ts` values (classic-UK prices paired with
US-style rent ladders, file-marked `// Validated by F2 US-F2.1`) are a
provisional placeholder, **not** canon — US-F2.1's validation decides what
becomes the fixed data (D5).

*Canon data sign-off (user confirmed 2026-10-21):*
- **Deed table (FR-B2/D5):** the reviewed 28 deeds (22 Sites — UK prices with
  US-style rent ladders — 4 Stations, 2 Utilities; purchase price, rent
  schedule, house/hotel cost, mortgage value) are **canon**. This resolves
  F13.1's "UK prices + US-style rent ladders" concern as *identical numbers*.
  Anchor tests hard-pin these values; a future user correction would change
  the data plus the anchor assertions only.
- **Taxes (FR-H1 data):** Income Tax is a **flat £200** (the historic
  "10% of total worth" alternate is not used), Luxury Tax is **£100** — both
  user-confirmed against the rule-set copy; anchored in tests.
- **Deck composition (FR-B3):** the
  classic **16 Chance + 16 Community Chest** lists, each with exactly one
  GOOJF card, texts paraphrased (NFR-7), are **canon** — including the two
  street-repair cards (pay per house / per hotel: Chance £25/£100, Community
  Chest £40/£110). Their effect family is not enumerated in FR-G1–G6; F6 must
  cover it under the FR-G3 money family — see the tracking note on
  [[f06-cards]].
- **Neutral-space ru names (NFR-9/D20/D22):** ru names for GO, Chance,
  Community Chest, Jail (Just Visiting), Free Parking, Income Tax and Luxury
  Tax are **user-authored** like all ru prose (D22 posture; the ba does not
  draft them). Until the user's copy lands, those spaces carry the **en value
  in both locale slots** as first-pass fallback — same as the ru card/prose
  copies above.

**Acceptance criteria:**
- [ ] Every peer renders the same 40-space board from the same static data.
- [ ] Each of the 28 properties exposes purchase price, rent schedule and
  mortgage value; Sites additionally expose house and hotel cost.
- [ ] Both decks hold exactly 16 cards; house/hotel stock counters start at
  32/12 on every peer.
- [ ] The data is rule-paraphrased, not quoted (NFR-7 posture).
- [ ] Every space and card carries both `en` and `ru` names/titles per D19/D20
  (NFR-9); deck/card text has en copies plus ru copies in the same data file.

**Testing use cases:**

*Coverage note:* AC-3 (16/16 decks, 32/12 stock) and AC-5 (en+ru completeness)
are data assertions proven by the anchor tests in the domain lane — v1 renders
English only (D20), so no player-visible ru journey exists. The board/deed
journey below covers what only a human can judge (identical render across
peers + paraphrase posture).

### TC-F2.1.1 — Identical board and deed data on two peers (2 tabs)
**Kind:** manual · **Needs:** `npm start`; two tabs in the same room with the
game screen running ([[us-f02.2-start-game]] or the F13 shell); deed views
from [[us-f13.1-layout-roster-deeds]]
**Preconditions:** both tabs are on the same board; keep the two tabs side by
side.
**Steps:**
1. (2 tabs) Compare both boards → the same 40 spaces in the same clockwise
   order starting at GO, same corners and tax spaces (AC-1).
2. Compare the eight colour-group bands and the space names → identical, and
   names match the D19 set (Golem Brewhouse … NVIDIA/Apple; the four St.
   Petersburg termini; Electric Company / Waterworks) (AC-1).
3. Open a Site's deed in tab A, then the same deed in tab B (board tap or the
   side-panel deed list) → price, full rent schedule, house cost, hotel cost
   and mortgage value are identical on both (AC-2).
4. Repeat for a Station and a Utility → price, rent schedule and mortgage
   value are shown; Site-only building costs are not shown (AC-2).
5. Read the deed text and the board labels → wording is paraphrased in our own
   words; no rule-prose quotation and no trademarked brand name (AC-4).
**Expected:** every peer sees the identical physical game with complete, canon
deed information and legally safe wording.
**Proves:** AC-1, AC-2, AC-4; FR-B1, FR-B2, NFR-7, D5, D19.
**Status:** pending
