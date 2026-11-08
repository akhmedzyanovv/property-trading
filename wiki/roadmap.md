# Roadmap & Backlog — Version 2 and Future Milestones

Living roadmap for "Property Trading". Maintained by the **ba** agent.
This page records the confirmed architecture and feature scope for **Version 2**, as well as the **Future Versions Backlog**, which serves as the pool of candidates to be refined for **Version 3** planning.

Related: [[features]], [[business-requirements]], [[decisions]], [[glossary]].

---

## 1. Overview & Release Trajectory

```mermaid
flowchart TD
    v1["Version 1: Core Foundation (Wave 1–5 Done)\n• Strict Classic Monopoly Rules Engine (NFR-2)\n• Serverless WebRTC P2P Full Mesh (ADR-0001)\n• Append-Only Command Log + Turn Lock (NFR-3/5)\n• English UI with typed i18n infrastructure (ADR-0004)\n• 'Paper / Warm Editorial' Design System (ADR-0003)"]

    v1_1["Version 1.1: UI Ergonomics & Responsive Board Overhaul (Active Milestone — Wave 6)\n• Macro Layout & Breakpoints (.app-shell, US-F13.11)\n• Center Board Viewport & Mint HUD (US-F13.12)\n• Players Accordion & Net Worth Inventory (US-F13.13)\n• Elastic Action Feed without Gaps (US-F13.14)\n• Ergonomic 4-Button Controls Bar (US-F13.15)"]

    v2["Version 2: Localization & Gameplay Flexibility (Target)\n• Full Russian UI Enablement (F15.2, D20/D21/D22)\n• Configurable House Rules & Toggles (D3)\n• Alternative Game Modes (Short Game & Time Limit Game, D1)"]

    v3["Version 3+: Future Versions Backlog (Planning Pool)\n• Social & Identity (Custom Names, In-Room Restart, Chat)\n• Session Resilience (All-Tabs Persistence, Spectator Mode)\n• Audio & Tactile Feedback\n• Intelligence & Analytics (AI Bots, Match Replay, Statistics)\n• Extended Customization (Board Editor, Anti-Cheat, Dark Mode)"]

    v1 --> v1_1 --> v2 --> v3
```

---

## 1b. Version 1.1: UI Ergonomics & Responsive Board Overhaul (Active Milestone — Wave 6)

Version 1.1 delivers a major visual ergonomics and responsive layout overhaul to the game screen ([[f13-game-screen]]), transitioning the interface to modern high-density ergonomics across desktop and mobile devices without altering underlying engine rules or state derivation (NFR-2).

### Scope & Delivered Capabilities:
1. **Macro Layout & Breakpoint Restructuring ([[us-f13.11-app-shell-restructuring]])**: Replaces legacy 3-region grid with responsive `.app-shell` featuring `.board-stage` and `.hud-sidebar`. Desktop (≥960px) enforces 2-column grid (`minmax(480px, min(88vh, 58vw)) minmax(360px, 1fr)`) with 1:1 board aspect scaling up to 88% viewport height. Mobile (≤959px) enforces 1-column flex layout (`100dvh`, board `min(96vw, 46vh)`), guaranteeing zero root window scrollbars (NFR-6).
2. **Center Board Viewport & HUD Stage ([[us-f13.12-centre-board-viewport]])**: Repurposes the center well into a dedicated mint stage (`#CBE0D3`) framed with outer sand ring padding (~9–14% inset). Features a top pill HUD with active player turn badge and grouped dice badges (`[D1][D2] = Sum`), an idle editorial watermark ("Property Trading" in `#76897D`), and an interactive Deed Card viewport (max-width 240px, dynamic group header band, 2-column rent table, and inline Buy/Decline controls on land events).
3. **Players Bar & Expandable Inventory ([[us-f13.13-players-accordion-panel]])**: Collapsible accordion bar (Order 1 in HUD sidebar). Collapsed summary renders player tokens, balances, active turn indicator dot (`#F59E0B`/`#EA580C`), and compact key icon (`🔑`). Expanded drawer (max-height 220px, scrollable) displays Cash, derived Net Worth ($\text{Cash} + \sum \text{unmortgaged} + \sum \frac{\text{mortgaged}}{2} + \sum \text{buildings}$), 10px×14px color-group property pips clickable to inspect in the center well, and GOOJF card "Use Card" action when jailed.
4. **Elastic Scrollable Action Feed ([[us-f13.14-elastic-action-feed]])**: Order 2 in HUD sidebar (`flex: 1 1 auto; min-height: 120px; overflow-y: auto;`). Eliminates dead beige gaps by dynamically stretching between player drawer and controls. Features prominent left-accent turn transition banners (`3px solid #2E6B34`, `#F3EFE6`), muted monospace system metadata (`0.76–0.78rem`, ui-monospace), tabular mono figures, and automatic scroll-to-bottom.
5. **Primary Ergonomic Controls Bar ([[us-f13.15-ergonomic-controls-bar]])**: Order 3 in HUD sidebar (`margin-top: auto`). 4-button responsive grid (`repeat(4, auto)` desktop; `1.2fr 1fr 1fr 1.2fr` on mobile). Highlights the primary turn action (Roll / End Turn) with a warm-sage accent (`#E2EFE6` background, `#4D7C5B` border), keeps clean paper style for secondary actions (Build/Sell, Trade, Mortgage), and preserves UI-14 disabled-with-reason indicators.

---

---

## 2. Version 2: Target Scope (Confirmed)

Version 2 delivers three key pillars: full Russian localization (completing cross-cutting feature [[f15-localization]]), configurable house rules, and alternative faster game modes.

### Pillar 1: Russian UI Enablement ([[f15-localization]] F15.2)
- **Traces:** NFR-9, FR-B1 (£), NFR-2, NFR-4, NFR-7 · [[decisions]] D19, D20, D21, D22 · [[adr-0004-i18n-strategy]], [[adr-0003-visual-design-typography]].
- **Requirements & Scope:**
  1. **Typed Russian Translation Catalog**: `src/app/i18n/messages.ru.ts` implementing `Record<MessageId, string>` with 100% key coverage.
  2. **Automated Key Parity Test**: `src/app/i18n/i18n-parity.spec.ts` guaranteeing bidirectional equality `keys(messages.ru) === keys(messages.en)` and identical `{param}` placeholders.
  3. **Cyrillic Display Typography (ADR-0004 §6; v2 decision pending)**:
     - Self-host `@fontsource/playfair-display` (weights 600, 700) via npm (NFR-4 offline, zero CDN).
     - Scoped CSS display font override: `:root[lang="ru"] { --font-display: 'Playfair Display', Georgia, serif; }`.
     - Body (*Inter*) and numerics (*IBM Plex Mono*) retain existing Cyrillic support.
  4. **Domain Static Data Quality Pass (D20/D22)**:
     - Canonical Russian names for neutral board spaces: СТАРТ (`GO`), Общественная казна (`Community Chest`), Подоходный налог (`Income Tax`), Шанс (`Chance`), Тюрьма (Просто посетитель) (`Jail (Just Visiting)`), Бесплатная парковка (`Free Parking`), Отправляйтесь в тюрьму (`Go To Jail`), Налог на роскошь (`Luxury Tax`).
     - St. Petersburg railway termini and default utilities bilingually authored.
  5. **Russian Card Prose (D22)**:
     - User-approved Russian paraphrased titles and descriptions for all 16 Chance and 16 Community Chest cards.
  6. **Dynamic Locale Selection & Persistence (D21)**:
     - Browser auto-detect on initial launch (`navigator.language` starting with `ru` → `ru`, else `en`).
     - Persistent manual in-app override stored in `localStorage` (`monopoly_locale`).
     - Compact switcher component (`EN | RU`) in Room Entry, Waiting Lobby, and Side Panel.
     - Document root synchronization: `document.documentElement.lang = locale`.
  7. **Currency Invariance (FR-B1)**:
     - `formatGBP` renders unchanged across locales (fixed `£` prefix with comma grouping).

### Pillar 2: Configurable House Rules & Rule Toggles
- **Traces:** [[business-requirements]] §2, [[decisions]] D3.
- **Requirements & Scope:**
  1. **Rule Configuration Data Model**: Deterministic `GameRulesConfig` serialized in room creation command and initial snapshot:
     ```typescript
     export interface GameRulesConfig {
       readonly freeParkingJackpot: boolean;
       readonly doubleGoSalary: boolean;
       readonly auctionOnDecline: boolean;
       readonly rentInJail: boolean;
     }
     ```
  2. **Free Parking Jackpot**: All taxes (Income Tax, Luxury Tax), Jail £50 exit fines, and card fee penalties collect into a central pot awarded to any player landing on space 20 (Free Parking).
  3. **Double Salary on GO**: Passing GO awards standard £200; landing *directly* on space 0 awards £400 when enabled.
  4. **Auction-on-Decline Toggle**: Option to disable mandatory auctions when a landing player declines to buy an unowned property (default `true` per official rules; if `false`, turn ends immediately without auction).
  5. **Freeze Rent in Jail**: Optional rule where landlords locked in Jail cannot collect rent while serving their sentence.
  6. **Lobby UI**: Expandable "House Rules" section in the pre-game lobby allowing the creator to toggle rules before starting.

### Pillar 3: Alternative Game Modes
- **Traces:** [[business-requirements]] §9, [[decisions]] D1.
- **Requirements & Scope:**
  1. **Mode Configuration**: Mode selection (`'standard' | 'short' | 'timeLimit'`) in room setup.
  2. **Short Game Mode**:
     - *Setup*: Bank automatically deals 2–3 random Title Deeds to each player at startup; players immediately pay the printed prices from starting cash.
     - *Fast Hotel Building*: A Hotel may be built as soon as a property has **3 houses** (instead of 4).
     - *Early Termination*: The game concludes immediately when the **second player goes bankrupt** (rather than playing until one survivor).
     - *Wealth Determination*: Remaining active players are ranked by total wealth:
       $$\text{Wealth} = \text{Cash} + \sum \text{Unmortgaged Deeds} + \sum \frac{\text{Mortgaged Deeds}}{2} + \sum \text{Building Costs}$$
  3. **Time Limit Game Mode**:
     - Host configures match duration (e.g. 30, 45, 60, or 90 minutes).
     - Synchronized countdown clock; current turn concludes when timer expires.
     - Winner declared using the same wealth valuation formula as the Short Game.

---

## 3. Future Versions Backlog (Source for Version 3+ Planning)

The items below represent postponed capabilities, architectural limitations accepted for v1, and candidate enhancements gathered during initial scoping. This backlog will be refined and prioritized when planning **Version 3**.

### Cluster A: Social, Identity & Room Lifecycle
| Item | Origin | Description | Notes for v3 Planning |
|---|---|---|---|
| **Same-Room Game Restart** | [[decisions]] D27, [[adr-0005-deck-seed-provenance]] | Allow players to start a new game in the same room upon match conclusion. Sequencer generates and broadcasts fresh 64-bit deck seeds over the mesh without re-creating the URL. | High priority for v3. Eliminates room drop/reconnect friction. |
| **Custom Player Display Names UI** | [[decisions]] D23, D30, [[us-f12.1-state-hash-self-heal]] | In v1, enabling message surface exists but uses placeholder names "Player 1…6". v3 adds name entry field in lobby/preferences, broadcasting chosen names across the mesh. | High priority for v3. Gives players identity in multiplayer. |
| **In-Game Chat & Floating Reactions** | QoL candidate | Collapsible text chat drawer in the side panel + quick emoji reactions (🎲, 👏, 💸, 😱) rendered temporarily on screen during rolls/auctions. | Lightweight P2P data channel; non-deterministic, independent of game log. |

### Cluster B: Session Resilience & Observer Capabilities
| Item | Origin | Description | Notes for v3 Planning |
|---|---|---|---|
| **All-Tabs-Closed Persistence** | [[adr-0001-network-architecture]], NFR-4, M4 | Auto-save game snapshot + log tail to browser `IndexedDB`. Add "Export Game Save" and "Load Game Save" (.json) buttons to pause and resume games across multiple days. | Solves the v1 declared limitation where a game is lost if all tabs close. |
| **Spectator / Observer Mode** | [[business-requirements]] §2 | Allow non-player peers to connect past the 6-player cap or after game start (`refused-started` alternative). Spectators receive log stream and render live board/roster without tokens or turn buttons. | Great for streaming, friendly observation, and tournaments. |
| **Public Matchmaking & Room Directory** | [[business-requirements]] §2, [[adr-0001-network-architecture]] | Lightweight public room list for players who want to join open games without sharing private invite links externally. | May require an optional serverless discovery directory or Nostr relay index. |

### Cluster C: Audio, Polish & Presentation
| Item | Origin | Description | Notes for v3 Planning |
|---|---|---|---|
| **Audio & Tactile Sound Design** | QoL candidate | Web Audio sound effects: dice rattle and throw, token hopping tick, cash register chime for rent/salary, jail iron door slam, auction countdown tick, and gavel strike. Volume and mute toggle. | High sensory impact. Keeps self-hosted assets minimal. |
| **Dark Mode Visual Theme** | [[adr-0003-visual-design-typography]] §5 | Dark scheme for "Paper / Warm Editorial" using existing CSS token variables (`--color-surface`, `--color-ink`, `--color-line`). Retains three-token elevation and flat board spaces. | Pure presentation restyle. |
| **Subtle Consistency & Sync Cues** | [[decisions]] D33, [[f12-connection-robustness]] | Player-facing subtle toast when command intent is dropped due to sequencer collision; subtle "Synchronizing..." status indicator during state-hash log segment self-healing. | Polish for edge-case network recovery. |
| **Cause-Specific Jail & Seizure Logging** | [[decisions]] D28, [[us-f03.3-third-doubles-jail]] | Contextual jail entries in log (doubles, corner, card) and explicit movement-cancelled notice on the roll log entry before jailing. | Minor translation catalog and `LogKind` refinement. |

### Cluster D: Extended Rules & Analytics
| Item | Origin | Description | Notes for v3 Planning |
|---|---|---|---|
| **AI Bots / Solo Mode** | QoL candidate | Heuristic computer-controlled bots (conservative, balanced, aggressive) for solo practice or filling vacant seats when friends drop out. | Virtual local peer agent submitting valid commands to the sequencer. |
| **Match Statistics & Replay Viewer** | QoL candidate | Post-game analytics: historical net worth chart over turns, luckiest player, highest rent paid. Step-by-step match replay slider using the deterministic log. | Pure function over the existing command log replica. |
| **Alternative Utility-Rent Flow** | [[decisions]] D12, [[business-requirements]] §9 | For "Advance to nearest Utility" cards: fresh dice throw made specifically to determine rent multiplier; fixed at 10× (never stacked). | Rule variant for card effect resolution. |
| **Cryptographic Anti-Cheat Verification** | [[adr-0001-network-architecture]], NFR-5 | Commit-reveal cryptographic dice rolls and peer-validated move execution to prevent modified clients from tampering with rolls. | Security hardening for public/competitive play. |
| **Custom Board Editor & Alternate City Maps** | [[business-requirements]] §4.2 | In-app editor to create custom boards (street names, rent schedules, colors) and alternate pre-built classic maps (US Atlantic City, European capitals). | Abstract static data arrays into JSON schema definitions. |
| **PWA & Offline Pass-and-Play** | [[business-requirements]] §2, QoL | Progressive Web App manifest for desktop/mobile installation. Offline Pass-and-Play mode on a single shared tablet/laptop. | Zero-network local transport adapter. |

---

## 3b. v1 Engineering Concerns (non-defect backlog)

| Item | Origin | Description | Notes |
|---|---|---|---|
| **Build initial-budget overrun** | US-F9.2/F9.3/F10.3 close-out 2026-11-01 | The production build warns on the 500 kB initial bundle budget: HEAD alone is already ~24.7 kB over, and the F9.2/F9.3/F10.3 wave added ~8.1 kB more. Not a defect of those stories. | Candidate for a v1 hardening pass or v2 scope: bundle analysis + budget raise/lazy-load of dialog/composer chunks. |

---

## 4. Maintenance Guidelines for Agents

- **BA Agent**: When users propose new ideas or discuss feature requests during requirements triage, capture them under the appropriate cluster in §3 (**Future Versions Backlog**).
- **Architect Agent**: When designing ADRs or user stories, consult §2 and §3 to ensure technical patterns remain forward-compatible with future roadmap items (e.g., preserving deterministic log structures for replay viewers and session persistence).
- **Promotion to Next Milestone**: Once Version 1 wave delivery reaches completion, the team will initiate the Version 2 implementation pipeline, followed by a formal grooming session to promote items from §3 into the Version 3 milestone scope.
