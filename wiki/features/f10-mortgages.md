# F10 — Mortgages

Mortgaging to the Bank (buildings must be sold first), lifting with 10%
interest, no rent while mortgaged, FR-L4 transfer pricing, and re-enabling
building.

Traces: [[business-requirements]] FR-L1–L5, FR-K1, FR-K4, FR-F5, FR-F2, FR-J1,
FR-J5 · [[decisions]] D3 (engine-enforced, not player-honoured).

Related: [[glossary]] (Mortgage, Colour group), [[f05-rent]] US-F5.4 (no
rent), [[f08-building-selling]] (build/mortgage interlock), [[f09-trading]]
(L4 in trades), [[f11-debt-bankruptcy-win]] (creditor case of FR-M3).

## US-F10.1 — Mortgage a property at its deed value, buildings sold first
Trace: FR-L1, FR-K1, FR-K3, [[f08-building-selling]]
Depends on: US-F8.6 ([[f08-building-selling]]) — "buildings sold first"
Status: Ready

**As a** player needing liquidity
**I want** to mortgage a property for its printed mortgage value, after selling
every building on it — and on any other Site of its group for group Sites —
**so that** the mortgage is only ever possible in a clean free-development
state.

**Rules in force:** buildings come off first via the selling rules (FR-K1,
[[f08-building-selling]] US-F8.6, which already forces even selling); for a
Site, all buildings across the whole colour group must be gone (FR-K3/FR-L1)
— because group Sites cannot transfer or mortgage individually with any
buildings standing. Ownership does not change and the deed is shown face-down
while mortgaged.

**Acceptance criteria:**
- [ ] The mortgage action is refused while the property (or, for a Site, any
  Site in its group) still has buildings, with a visible reason pointing at
  selling first.
- [ ] Mortgaging pays the player the deed's mortgage value from the Bank.
- [ ] Ownership stays with the mortgagor; all peers see the deed face-down.
- [ ] Mortgage is available to its owner at any time (whitelisted "any time"
  action per UI-2, like selling).

## US-F10.2 — Lift a mortgage for the amount + 10%; only the owner pays
Trace: FR-L2
Depends on: US-F10.1 ([[f10-mortgages]]) — lift exists only for a mortgage
Status: Ready

**As an** owner of a mortgaged property
**I want** to lift the mortgage by paying the mortgage amount plus 10%
interest, myself and not paid by others **so that** the redemption cost is
exact and not transferable to peers.

**Acceptance criteria:**
- [ ] Lifting costs exactly mortgage amount + 10% (rounded per the engine's
  money representation; no silent truncation).
- [ ] Other players cannot pay off someone else's mortgage directly — no
  command path exists for it (FR-L2).
- [ ] On lifting, the deed is shown face-up again and rental/building rules
  resume (see US-F10.4).

## US-F10.3 — Transferring a mortgaged property: FR-L4 pricing (incl. double-interest variant)
Trace: FR-L4, FR-K4, [[f09-trading]] US-F9.3, FR-M3 (creditor case)
Depends on: US-F10.1 ([[f10-mortgages]]) · US-F9.3 ([[f09-trading]]) ⇄ — mortgage + trade/creditor path, co-delivered pair
Status: Ready

**As a** player receiving a mortgaged property for an agreed price
**I want** the engine to enforce the two FR-L4 alternatives exactly — with the
"keep mortgaged" path recording a further additional 10% at later lifting —
**so that** the most detail-heavy transfer rule cannot be mis-remembered.

**Acceptance criteria:**
- [ ] Path (a): recipient pays agreed price + mortgage value + 10% now; deed
  is immediately face-up.
- [ ] Path (b): recipient pays agreed price + 10% now and keeps it mortgaged;
  when they later lift, they pay the mortgage amount *plus a further
  additional 10%* (i.e. amount + 20% total) — the state must mark this
  variant distinctly so interest is computed correctly at lift time.
- [ ] Both paths exist only player→player; the Bank never buys the deed
  (FR-K4).
- [ ] Lifting a (b)-variant mortgage cannot be paid by a third player (same
  rule as FR-L2).

## US-F10.4 — Full-group un-mortgage re-enables building at full prices
Trace: FR-L5, FR-J1, FR-J5, FR-F2
Depends on: US-F10.2 ([[f10-mortgages]]) · US-F8.1 ([[f08-building-selling]]) · US-F5.1 ([[f05-rent]]) — building re-enabled; doubled rent resumes
Status: Ready

**As an** owner of a previously mortgaged colour group
**I want** building to be possible again at full prices once every Site of
that group is un-mortgaged **so that** mortgages cleanly un-block development.

**Acceptance criteria:**
- [ ] While any Site of a colour group is mortgaged, building remains
  forbidden for that group (FR-J1) and the group's unimproved sites collect
  no doubled rent (FR-F2).
- [ ] When the last Site of the group is unmortgaged, normal building rules
  ([[f08-building-selling]] US-F8.1) and full prices apply again
  immediately.
- [ ] Stock and evenness rules apply from that point as normal.
