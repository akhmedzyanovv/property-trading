# US-F3.2 — Doubles grant another roll

**Feature:** [[f03-turn-movement]] · **Traces:** FR-D2, [[decisions]] D6
**Depends on:** [[us-f03.1-roll-and-move]] — doubles extend the roll
**Status:** Done (reviewed 2026-10-23) · **Manual check:** passed 2026-10-23
— the user ran the runnable single-tab halves of TC-F3.2.1 (doubles → the
token moves by the sum and the acting player's Roll control reads **Roll
again** with no doubles log line; press Roll again → the same player rolls
again and the turn does not rotate) and reported no defect. Steps 2–3, 5
and all two-tab live halves remain formally deferred until
F4.1/F5/F12.1 land per the limitation note below; those halves were covered
by reviewer-verified automated tests (green 2026-10-23).

*Known interim limitation (wave-2 predecessors + D24):* TC-F3.2.1 step 1's
notification half is already pinned by the shipped
[[us-f13.3-state-controls-mapping]] contract (row 4 **Roll again** label +
row-12 waiting status — see the resolution note at the bottom), but the
scenario as a whole is not fully runnable yet. Steps 2–3 formally need the buy
offer ([[us-f04.1-buy-offer]]) and step 5 needs routine rent ([[f05-rent]]) —
both Ready but unimplemented (wave 2). All two-tab live steps additionally
carry the same D24 limitation as [[us-f03.1-roll-and-move]]: a roll is a local
press until [[us-f12.1-state-hash-self-heal]] transports roll commands, so
peers cannot see each other's rolls live. The full manual run is deferred
until F4.1/F5/F12.1 land (see the deferred coverage note under the TC).

**As a** player who rolled doubles
**I want** to roll again after the landed space is fully resolved
**so that** doubles keep my turn going, as in the physical game.

**Context for the architect:** the extra roll is granted only *after* the
landing space's resolution completes — purchase decision, cards, auction, any
blocking flow (FR-D2, FR-D5). Routine rent collection is non-blocking and does
not delay the extra roll ([[decisions]] D9); only escalated debt can hold
resolution onward ([[decisions]] D13). The same player stays active across the
extra roll, so other players cannot act on turn-restricted actions in between
(NFR-5 turn lock).

**Acceptance criteria:**
- [x] Rolling doubles accelerates the player to another roll only *after* the
  landing space resolution completes (purchase decision, cards, etc.). Routine
  rent collection is non-blocking and does not delay the extra roll
  ([[decisions]] D9); only escalated debt can hold resolution onward.
- [x] The extra roll keeps the same player active; other players cannot act
  in between on turn-restricted actions.

*(Both ACs are engine-implemented and reviewed 2026-10-23; their manual
halves are deferred as recorded under Manual check and the TC's deferred
coverage note.)*

**Testing use cases:**

### TC-F3.2.1 — The extra roll waits for the landing, not for rent (2 tabs)
**Kind:** manual · **Needs:** two tabs in one room; a started game with the buy
offer ([[us-f04.1-buy-offer]]) and routine rent ([[f05-rent]]) available; roll
until a doubles total comes up (dice are supplied by the acting player, so
repeat the roll until doubles occur on a turn start)
**Preconditions:** a turn starts for the active player; both tokens placed so
that a doubles total reaches a useful space.
**Steps:**
1. (2 tabs) Active player rolls doubles → the token moves by the sum and the
   player is told they have another roll — the acting player's Roll control
   becomes **Roll again** ([[us-f13.3-state-controls-mapping]] row 4) while
   the other tab keeps the "Waiting for {name}'s roll" status (row 12); no
   separate log/toast doubles notification appears (AC-2, see the resolution
   note).
   *(Cross-tab live halves of the two-tab steps are deferred per the interim
   limitation note.)*
2. Land on an unowned property → the buy offer opens and the extra roll is not
   yet available (AC-1).
3. Resolve the offer (buy, or decline → auction completes) → only now does the
   Roll control return — to the *same* player (AC-1, AC-2).
4. Press Roll again → the same player rolls, the other player never becomes
   active in between (AC-2).
5. On a later doubles turn, land on another player's property so routine rent
   is auto-collected → the extra roll is immediately available with no
   settlement prompt (routine rent is non-blocking, D9) (AC-1).
**Expected:** doubles extend the turn, but never jump an unresolved landing;
routine rent never eats the extra roll.
**Proves:** AC-1, AC-2; FR-D2, FR-D5, D9.
**Status:** passed 2026-10-23 (runnable single-tab halves; user report, no
defect — deferred steps 2–3/5 and two-tab halves formally runnable once
F4.1/F5/F12.1 land)

*Deferred coverage note (2026-10-23):* the full manual run of these steps is
deferred until the wave-2 predecessors land — steps 2–3 need the buy offer
([[us-f04.1-buy-offer]]), step 5 needs routine rent ([[f05-rent]]), and the
cross-tab live halves wait on [[us-f12.1-state-hash-self-heal]] roll-command
transport (D24, as in [[us-f03.1-roll-and-move]]). Until then the doubles
behaviour (grant → same player; extra roll only after the landing resolves;
routine rent non-blocking) is validated by the engine/UI suites at
implementation time, and the notification half of step 1 is already pinned by
the shipped [[us-f13.3-state-controls-mapping]] row-4/row-12 contract
(reviewed 2026-10-21).

**Resolutions / notes:**
- *Doubles notification channel (user-confirmed 2026-10-23):* AC-2's "told
  they have another roll" is delivered by the shipped
  [[us-f13.3-state-controls-mapping]] contract alone — the acting player's
  **Roll again** Roll-control label (row 4) plus the non-active players'
  "Waiting for {name}'s roll" waiting status (row 12). **No new log/toast
  entry is emitted for doubles:** the log stays a record of events; log
  wording is engine output that [[f15-localization]] later rechannels —
  inventing doubles text now would be an unfixed requirement (and would shift
  log-id offsets and test pins). TC-F3.2.1 step 1 was worded accordingly.
- *Handoff to close-out (apply only when this story is marked Done):* once
  US-F3.2 closes, the *Interim doubles* note in
  [[us-f03.1-roll-and-move]] ("until [[us-f03.2-doubles-extra-roll]] lands,
  doubles grant nothing — the token moves by the sum and the turn rotates
  normally") becomes **superseded** by this story and should be marked as
  such in that file (that edit belongs to the close-out, not now).
  — **Applied 2026-10-23 (close-out):** both *Interim doubles* mentions in
  [[us-f03.1-roll-and-move]] (the Context-for-architect bullet and the
  resolution note) are now marked superseded — original text kept visible.

## Session notes (2026-10-23) — close-out

Implemented and reviewed:

- **Review verdict:** APPROVE (2026-10-23); zero blocking findings, zero
  should-fix. Two explicitly non-blocking nits, both left as-is: (1) a stale
  test name "successive turns" in `turn-roll.spec.ts` for a doubles roll —
  cosmetic only; (2) the test-only `rehydrate` helper in
  `game-session.spec.ts` — evaluated and accepted. Status → **Done
  (reviewed 2026-10-23)**.
- **Shipped:** new pure `src/domain/game/turn/conclude-landing.ts` tail —
  the [[us-f03.5-turn-end-barrier]]/[[us-f04.1-buy-offer]]/[[f06-cards]]/
  [[us-f11.1-structured-debt-settlement]] plug point, with the D9
  routine-rent vs D13 escalated-debt split documented there; `doublesCount`
  added to `TurnInfo` (headroom for [[us-f03.3-third-doubles-jail]]) wired
  through roll-off/fixture/spec literals; `turn-roll.ts` rewired to the
  tail. 11 modified + 2 created files, all under `src/`; no presentation,
  dispatcher or log changes — no doubles log entry (per the user-confirmed
  resolution above). The `doubles-again` fixture now derives
  `doublesCount: 1`.
- **Verification at close:** `npm run test:unit` 322 tests pass;
  `npm run test:once` 475 tests pass; `npm run lint` clean (Clean
  Architecture boundary green); `npm run build` passes; Node v26 (`.nvmrc`
  major).
- **Manual check encoding:** `pending` — the runnable halves are the
  single-tab live steps: doubles → the token moves by the sum and the
  acting player's Roll control reads **Roll again** with no doubles log
  line; press Roll again → the same player rolls again and the turn does
  not rotate. Steps 2–3, 5 and all two-tab live halves are formally
  deferred until [[us-f04.1-buy-offer]]/[[f05-rent]]/
  [[us-f12.1-state-hash-self-heal]] land per the limitation note; the
  automated per-step coverage was already reviewer-verified green (see the
  verification numbers above), so no suite rerun is owed.
- **Manual-check close-out (2026-10-23, user verdict):** the user ran the
  runnable single-tab halves of TC-F3.2.1 (doubles → token moves + **Roll
  again** label + no doubles log line; Roll again → same player rolls
  again, no rotation) and reported them working, no defect → `Manual
  check: passed`. The D24/deferred-coverage note stands unchanged: steps
  2–3/5 and the two-tab live halves formally await
  [[us-f04.1-buy-offer]]/[[f05-rent]]/[[us-f12.1-state-hash-self-heal]];
  those halves were covered by reviewer-verified automated tests, and
  TC-F3.2.1 can be re-run end-to-end once they land.
- **Deltas:** no testing-use-case findings were raised; nothing new to fold
  into the TC list. F3.3-headroom counter semantics are already documented
  in [[us-f03.3-third-doubles-jail]]'s AC-4. Acceptance criteria unchanged.
  The *Interim doubles* annotations in [[us-f03.1-roll-and-move]] were
  marked superseded (see the handoff note above).
