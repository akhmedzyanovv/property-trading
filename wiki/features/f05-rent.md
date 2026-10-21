# F5 — Rent

Engine-computed rent for Sites, Stations and Utilities, and its automatic,
engine-enforced collection (routine collection non-blocking per user decision
2026-10-19, [[decisions]] D9; escalated debt collection blocking per D13).

Traces: [[business-requirements]] FR-F1–F6, UI-6 · [[decisions]] D3, D8, D9,
D13, D14 ·
[[f10-mortgages]] (FR-L3/FR-F5 link).

Related: [[glossary]] (Rent, Colour group, Station, Utility),
[[f03-turn-movement]] (turn-end barrier — routine rent does not block it;
escalated debt does, [[decisions]] D13),
[[f11-debt-bankruptcy-win]] (settlement dialog when payer lacks cash).

## US-F5.1 — Site rent including doubling rules
Trace: FR-F1, FR-F2, [[decisions]] D3
Depends on: US-F2.1 ([[f02-setup-first-turn]]) · US-F3.1 ([[f03-turn-movement]]) — rent schedules + landing
Status: Ready

**As a** player owning a colour group
**I want** the engine to compute Site rent from my Title Deed and buildings,
doubling unimproved rent when I hold the full group **so that** rent is always
exact and never argued about.

**Rules in force:** doubled rent applies to any unimproved Site of a fully
owned colour group — even if one or two other Sites of the group carry
buildings. It does **not** apply when ANY Site of the group is mortgaged.
Doubled rent applies only to the unimproved (0-building) row of the deed;
improved Sites are read off the deed schedule by building count.

**Acceptance criteria:**
- [ ] Site rent equals the deed's rent row for the current building count
  (FR-F1).
- [ ] Full-group ownership with a 0-house Site → that Site's unimproved rent
  is charged doubled (FR-F2).
- [ ] One or two built Sites in the same group do not prevent the double rent
  on an unimproved Site (FR-F2).
- [ ] Any mortgaged Site in the group suppresses the doubling (FR-F2; see also
  FR-F5/US-F5.4).
- [ ] The computation is pure state → output, identical on all peers.

## US-F5.2 — Station rent scales by landlord's Station count
Trace: FR-F4, FR-B2, [[decisions]] D14
Depends on: US-F2.1 ([[f02-setup-first-turn]]) · US-F3.1 ([[f03-turn-movement]]) — ibid (rent schedules + landing)
Status: Ready

**As a** landlord of Stations
**I want** Station rent to scale with the total number of Stations I own
**so that** accruing Stations increases my income in one step.

**Acceptance criteria:**
- [ ] Station rent uses the deed's rent for the landlord's current Station
  count (1–4), wherever the paying player lands.
- [ ] Scale factors correspond exactly to the four counts.
- [ ] The count used for the scale lookup includes mortgaged Stations owned by
  the landlord — total ownership count regardless of mortgage status
  (resolved, OQ5 → [[decisions]] D14); e.g. a landlord with 3 Stations, one
  mortgaged, charges the 3-Station rent from their unmortgaged Stations.
- [ ] Mortgaged Stations earn no rent themselves (FR-F5; the mortgage zeroes
  only that Station's own rent, per D14).

## US-F5.3 — Utility rent as multiple of the last roll that moved the payer
Trace: FR-F3, [[decisions]] D8, FR-B2
Depends on: US-F2.1 ([[f02-setup-first-turn]]) · US-F3.1 ([[f03-turn-movement]]) — last roll that moved the payer is movement state
Status: Ready

**As a** payer landing on a Utility
**I want** the rent to be 4× (or 10× with both Utilities owned) of the dice
total of the roll that moved me onto the Utility **so that** the utility multiplier is applied
correctly regardless of landlord consolidation.

**Rules in force:** 4× the dice total of the roll that landed the payer on the
Utility; 10× if a single player owns both Utilities. **Resolved (OQ1, [[decisions]] D8, user answer 2026-10-19):**
when a *card* lands the player on a Utility, the dice reference is the **last
roll that actually moved that player's token** — not the earlier landing roll
that led to the card space, and not a synthetic roll.

**Acceptance criteria:**
- [ ] Normal dice landing → rent = multiplier × sum of that roll.
- [ ] Card-moved landing → rent = multiplier × the last dice roll that
  actually moved the payer's token (D8) — including when that roll was earlier
  in the movement chain than the card draw.
- [ ] Both Utilities owned by one player → 10×; otherwise 4×.
- [ ] The base roll is deterministic state (NFR-3): every peer recomputes the
  same rent after replay.

## US-F5.4 — Mortgaged property earns no rent
Trace: FR-F5, FR-L3, [[f10-mortgages]]
Depends on: US-F10.1 ([[f10-mortgages]]) — zero rent only exists for a mortgaged deed
Status: Ready

**As a** payer landing on a mortgaged property
**I want** to owe nothing to its owner **so that** mortgages visibly neutralise
a property.

**Acceptance criteria:**
- [ ] No rent is charged or collected for a mortgaged property, whatever its
  type or group (FR-F5, FR-L3).
- [ ] A mortgaged Site does not block the improved/deed-schedule rent of its
  unborrowed neighbours — it only suppresses group-related effects (F5
  US-F5.1 doubling; group buildings are dealt with in [[f10-mortgages]]).
- [ ] The payer's view clearly shows "mortgaged — no rent due".

## US-F5.5 — Automatic non-blocking rent collection with notification
Trace: FR-F6, UI-6, FR-D5, [[decisions]] D9, D13
Depends on: US-F5.1 ([[f05-rent]]) · US-F5.2 · US-F5.3 · US-F11.1 ([[f11-debt-bankruptcy-win]]) — insufficient-cash handover to the settlement dialog
Status: Ready

**As an** owner of landed-upon property
**I want** the engine to compute and charge the rent automatically and notify
both the owner and the payer **so that** collection is engine-enforced, never
a player-side deal, and never slows the game down.

**Rules in force (per user decision 2026-10-19, [[decisions]] D9 resolving
OQ2):** the engine automatically computes the exact rent at landing,
auto-charges the payer and notifies owner and payer (amount and payer shown).
Collection is engine-enforced (FR-F6, D3 posture; [[decisions]] D3) and must
not degrade into a free-form chat promise (FR-N3). It is **non-blocking**:
resolution does not hold the next roll — the original blocking wording of
FR-F6/FR-D5 was amended 2026-10-19. **Debt-escalation rule (resolved, OQ6 →
[[decisions]] D13, user answer 2026-10-19):** if the payer cannot pay in
full, the [[f11-debt-bankruptcy-win]] settlement dialog (UI-5) takes over
rather than this flow; that escalation — settlement, insolvency or
bankruptcy — **blocks the next roll** at the sequencer until the debt is
resolved. Routine collection alone never produces that gate (D9), so D9 and
D13 are complementary, not contradictory.

**Acceptance criteria:**
- [ ] At landing on owned, unmortgaged property the engine computes the exact
  rent, auto-charges the payer, and notifies owner and payer in one prompt
  (amount and payer shown).
- [ ] Routine collection does **not** reject or delay the next roll command at
  the sequencer (D9; FR-D5 as amended).
- [ ] No manual "claim rent" gate exists in the routine path (the player-side
  claim/waive interaction is dropped per D9).
- [ ] The next roll is rejected at the sequencer ONLY when an escalation to
  settlement/bankruptcy is in progress (D13); routine auto-collection can
  never produce that gate (D9, FR-F6/FR-D5 as amended).
- [ ] If the payer's cash is insufficient, the collection hands over to the
  structured settlement dialog ([[f11-debt-bankruptcy-win]] US-F11.1, UI-5)
  for that debt; the handover itself is one logged, reproducible command, and
  from that moment the escalated-debt turn gate (D13) applies.
