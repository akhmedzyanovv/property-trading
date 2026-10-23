# ADR-0005: Deck shuffle seed provenance — topic-derived, deterministic deck projection

**Status:** Accepted (2026-10-22)
**Date:** 2026-10-22
**Context:** US-F2.4 ([[us-f02.4-seeded-decks]]) must satisfy [[decisions]] D6
— both card decks are shuffled once at game start from a seed recorded in the
initial state, and a JIP/resumed peer must reproduce the identical draw
sequence (FR-C3, FR-G6) with **no runtime RNG during replay** (NFR-3,
[[adr-0001-network-architecture]] design point 2). D6 says *that* a seed is
recorded, not *where it comes from*. Until [[us-f12.1-state-hash-self-heal]]
delivers the mesh message surface, no cross-peer message exists at start:
start is a local derivation from the peer's own seat ledger (D24, per
[[us-f02.2-start-game]]). The seeds must therefore come from an input every
peer already holds identically **and** in identical bit form. Related:
[[adr-0004-i18n-strategy]] (plain log text vs structured ids), [[f06-cards]]
(deck consumption).

## Decision

1. **Seeds derive deterministically from the room topic.** The URL-borne
   80-bit topic value ([[us-f01.1-create-room-share-link]], FR-A3) is expanded
   with **splitmix64** into **two independent 64-bit seeds** — one for Chance,
   one for Community Chest. No extra transport, no start-message field: the
   topic is the one shared input every peer holds identically at the D24
   local-derivation start.
2. **The initial state records `deckSeeds`** (both 64-bit values). A
   user-visible `setup` log entry in the initial state records both values in
   plain text, e.g. `Deck seeds recorded: chance <hex>, chest <hex>` —
   following the existing `SETUP_LOG` plain-text precedent; the migration to
   structured, catalog-rendered log ids is F15/US-F15.1 work
   ([[adr-0004-i18n-strategy]]). User confirmed the raw hex values are
   acceptable player-visible content (Q&A 2026-10-22, [[decisions]] D27) — it
   is the only transport-free way for a manual tester to compare seeds across
   two tabs (TC-F2.4.1 step 1).
3. **Deck order is a pure projection of the seed, never stored.** Each deck's
   order is a deterministic Fisher–Yates permutation computed from its 64-bit
   seed; the permutation is recomputed wherever needed and is not persisted in
   the command log or snapshots — only the seed is.
4. **No runtime RNG during replay (NFR-3).** Deck operations consume only
   `deckSeeds` and the recorded command history; no random source is drawn at
   replay time. Dice remain **per-command** — every roll command carries its
   own die results supplied by the acting player ([[adr-0001-network-architecture]]
   "commands carry their own randomness"); the deck seed never feeds rolls.
5. **Accepted consequence — same-room restart would replay decks.** Because
   seeds are a pure function of the topic, a hypothetical future "restart a
   game in the same room" flow would reproduce the identical deck order. v1
   has **no restart flow** — a game ends when all tabs close
   ([[business-requirements]] NFR-4, M4) — so nothing breaks today; confirmed
   by user Q&A 2026-10-22 (D27) as accepted for the record with no v1 action.
   A future restart feature must generate/exchange fresh seeds through the
   then-existing message surface and must not silently reuse topic-derived
   seeds.

## Consequences

**Positives:** zero-transport agreement on both seeds across all peers and
resumed sessions; replay stays fully deterministic with no stored deck state;
seed agreement is manually verifiable from the log alone (TC-F2.4.1 step 1)
before any message surface exists.

**Negatives / accepted trade-offs:** seeds are a pure function of a public
value (the topic is visible in the invite URL), so deck order is predictable
to any peer — acceptable: deterministic replay is a rule-fidelity
goal here, and v1 does not validate cheating anyway
([[adr-0001-network-architecture]] cheating posture);
the restart consequence of item 5 is deferred explicitly (D27); the seed log
line ships plain-text en until F15 restructures log entries.

## Traceability

Implements the seed-provenance half of [[decisions]] D6 for
[[business-requirements]] FR-C3/FR-G6/NFR-3; recorded against F2
US-F2.4 ([[us-f02.4-seeded-decks]], design session 2026-10-22) and consumed by
F6 [[f06-cards]] (US-F6.1 draw flow). User confirmations recorded as
[[decisions]] D27.
