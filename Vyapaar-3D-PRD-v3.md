# VYAPAAR — THE INDIAN BUSINESS EMPIRE
## Master Product Requirements Document (PRD) and Game Design Specification
**Version:** 3.0 | **Status:** Proposed implementation baseline | **Platform:** Multiplayer web game | **Graphics:** Three.js, overhead 3D

This revision supersedes versions 1 and 2. The principal gameplay is a physical, configurable, closed-loop tabletop board with sequential dice-based movement, not free region selection or simultaneous planning. World visuals, assets, sounds and UI requirements from the 3D edition are integrated here. This is a product specification, not source code.

## 1. Product vision and confirmed requirements
Vyapaar is an original Indian-themed multiplayer property-trading board game. Players travel around an interactive 3D perimeter, acquire fictional businesses, compete in auctions, collect visitor fees (rent), earn periodic operating income, develop properties, trade and manage exposure to a changing market. A miniature Indian landscape in the middle of the board brings the world to life without replacing the track or becoming an open-world simulator.

### Confirmed product decisions
| Requirement | Decision |
|---|---|
| Default board | 48 tiles, including all special spaces and corners |
| Board configuration | Fully content-driven tiles, sequence, layout, quantity, effects and ruleset |
| Participants | 2–8 human players |
| Game session | Multiplayer only; private invite/code rooms for MVP |
| Game complexity | Strategic, approachable, progressively disclosed |
| Movement | Dice-driven, sequential turns, limited original strategic adjustments |
| Camera | Fixed overhead orthographic 3D, pan and zoom |
| Economy | Rent + periodic net operating income + dynamic public market |
| Auctions | Open ascending and sealed first-price, by opportunity |
| Match duration | Configurable via validated host presets |
| Wins | Multiple selectable victory modes |
| Visual/audio | Original 3D board, animated models, original adaptive music and SFX |
| Distribution | Website, desktop-first, mobile-responsive, internal deployment |

Use the board-game genre as inspiration but retain original arrangement, economics, mechanics, art, characters, card text, UI and identity. No recreated proprietary board or protected soundtrack. All currency is fictional Indian rupees, never real money or redeemable value.

### Goals
- Make rolling, moving, purchasing, paying and developing instantly understandable.
- Offer consequential choices around cash reserves, bids, sector diversity and market timing.
- Keep up to eight players engaged through short turns, auctions and offers.
- Make every ownership and development change visually identifiable on the real 3D board.
- Support board and content changes without editing rules code or Three.js scene layouts.
- Keep matches recoverable and fair even with slow devices or disconnections.

### Non-goals
No single-player or AI opponents; no real-money play; no exact recreation of a specific existing game; no free-roaming city simulator, stocks, unrestricted industrial supply chains, complex simulation of India's real economy, mandatory action cinematics or public matchmaking in P0.

## 2. Session modes, settings and lifecycle

### 2.1 Victory modes
Hosts choose one preset at room creation. No mid-match changes. In all modes, finish the current mandatory action, any triggered auction/debt resolution and final round settlement before checking scores, except where only one solvent player remains and no other players can take actions.

| Mode | Victory | Default limit | Configurable |
|---|---|---|---|
| Capital Race (default) | Highest final net worth | 10 rounds | 6–20 rounds; optional soft wall-clock cap |
| Last Empire | Last non-bankrupt participant | Safety cap 16 rounds | 8–24 rounds; if multiple survivors at cap, highest net worth |
| Regional Dominance | First to satisfy objective at completed-round checkpoint: at least 8 active business/transport assets, 4 sectors and ₹150,000 net worth | 12 rounds | Goal thresholds from approved presets, 8–24 rounds |
| Quick table | Capital Race with accelerated phase timers and shorter cap | 6 rounds | Approved short preset |

Regional Dominance: if several qualify at the same checkpoint, highest net worth wins among qualifiers, then ordinary tiebreaks. If none qualifies by cap, highest net worth wins. Last Empire: if a round leaves no solvent players, conclude as no-solvent-player result and show final reconciled standings; no automatic winner. A single survivor after full mandatory resolution wins immediately in Last Empire; in other modes final settlement then score to avoid dangling obligations. At any provisional win condition or cap, prohibit new discretionary actions. Perform finalization: resolve remaining mandatory payments, mature all outstanding loan principals and already accrued interest (without issuing another round of operating income or charging another round of interest), apply the same foreclosure/liquidation rules and recompute reconciled standings. Re-evaluate objective qualification after finalization; if no Regional Dominance player still qualifies, use the stated net-worth fallback. Last Empire with no solvent survivor yields the stated no-solvent result. This phase is idempotent and cannot start new auctions or voluntary development. Final results use the settled state.

### 2.2 Timing and limits
A round is one scheduled turn for each player active at the beginning of that round; bankrupt players' remaining turns are skipped. A turn may include optional auction, finance and management phases. An extra movement is not an extra turn. Round order is established by server RNG at start and rotates one position at each new round, skipping eliminated players. Auction tie priority follows the published active round order.

| Setting | Standard candidate | Quick candidate |
|---|---|---|
| Roll decision | 8 s | 5 s |
| Movement adjustment | 7 s if eligible | 5 s |
| Purchase or special tile decision | 15 s | 10 s |
| Open/sealed auction | 25 s, optional 5 s open extension | 18 s + optional 5 s |
| Management/trade | 12 s | 8 s |
| Distress resolution | 25 s | 15 s |
| Round summary | 6 s | 4 s |
| Starting cash | ₹55,000 | ₹55,000 |
| Circuit income | ₹3,500 | ₹3,500 |

Estimate with player count: standard 35–75 min for 4 players and potentially longer for 8; quick 20–45 min depending on players and bidding. Estimates are not guarantees. Host can set an approved round cap and optional soft time limit (30/45/60/90/120 minutes or none). When the wall-clock cap is crossed, stop starting new rounds, complete the current round and all obligations, then score. This ensures equal turn opportunities; show that the cap is soft. Last Empire uses net-worth fallback if time limit arrives before only one solvent player remains. Display projected duration and rules before readiness. No host-controlled timer extension in an active competitive match.

### 2.3 Room/session flow
Landing → create/join → lobby → choose identity/color → review board/ruleset/mode → ready → start → initial asset loading → introductory board overview → match → results → rematch or exit.

Room code copy/share; lobby host can change permitted settings, kick unwanted participants before start, and start when at least two participants are ready and everyone included has confirmed the current settings. Any change invalidates existing readiness. Lock board version, deck, rules and settings at start. Eight unique player colors and symbols, no pay-to-win token properties. Host departure transfers lobby control to earliest joined connected participant; ongoing game runs on server independently. In-match membership frozen; reconnect allowed. Eliminated players remain read-only observers within room; public spectator rooms are P1. Rematch creates new match ID; optionally reuse lobby and settings. No bots: scripted tutorial is instructional only, not playable solo mode.

## 3. Board configuration and content system (P0)

### 3.1 Data-driven design principle
48 tiles is the launch preset, not a constant in game logic, rendering, UI or database. The same engine resolves different boards by reading a validated, versioned content definition. A player position refers to a tile's stable ID and ordered index within its board version. Render the physical route from the configuration, never infer tile rules from labels, mesh positions or visual colors. The board configuration is immutable during a match. All enabled content and its assets are pinned to a version.

P0 supports rectangular single-loop boards with four designated visual corners. Default square has twelve tiles per edge (including the leading corner and excluding the next corner), for 48 distinct tiles and 13 visible tile positions per side when counting both corners. Supported custom totals initially 24–72. Square presets require a total divisible by four. Rectangular presets may use different horizontal/vertical counts, with opposite sides equal and each side having at least 6 positions under the same counting convention; total = twice the sum of horizontal and vertical side counts. Invalid arrangements cannot publish. More complex routes, branching boards and non-rectangular geometry are P1/P2, not silent partial support.

### 3.2 Board definition fields
| Category | Required configuration |
|---|---|
| Identity | Board ID, name, description, revision, status, author, supported player bounds |
| Layout | Shape, edge counts, tile order, four corner flags, route direction, origin/start ID, logical dimensions, spacing |
| Tile | Stable ID, display name, type, region, sector if applicable, price/fee/income/upgrade settings, corner flag, visual asset refs, label/icon, action/effect refs |
| Economy | Starting cash, circuit stipend, prices/fees limits, income cadence, market caps, selling ratios, financing settings |
| Rules | Allowed modes, turn actions, movement dice and adjustment options, auction parameters, time limits, end conditions |
| Decks | Card IDs, weights/counts, trigger scope, typed effects, duration, validation limits |
| Art | Board texture/material, regional scenery, model variants, thumbnail, sound event IDs, LOD/picking anchor |
| Metadata | Version, compatible rules engine version, asset manifest revision, validation/publish state |

Tile type determines required fields and legal effects. No user-defined executable scripts, remote URLs or arbitrary expressions. Values are integers or bounded fixed-point multipliers, not unrestricted formulas. The server uses registered effect types, validates all amount limits and rejects unknown IDs. Preserve existing ID continuity when editing where appropriate; create new ID when replacing a concept. Match history references immutable content, not current editor values.

### 3.3 Configurable tile types
| Type | Behaviour | Required payload |
|---|---|---|
| Circuit gate | Initial starting location and reward on eligible forward crossing | One gate, reward |
| Business | Buy/auction, rent, periodic income, ownership, development | Price, base rent/income, upkeep, sector, region, upgrade costs and multipliers |
| Transport | Ownable infrastructure with distinct portfolio bonus | Price, rent/income/upkeep, network group |
| Market event | Draw a local/sector effect card | Deck ID and scope |
| Opportunity event | Draw immediate personal effect | Deck ID and scope |
| Levy | Pay fixed fee to virtual bank | Amount, explanation |
| Grant | Receive fixed virtual bank payment | Amount, explanation |
| Civic project | One optional public contract objective | Contract ID, eligibility/reward/fee |
| Exchange hub | Offer listed unowned asset via sealed auction | Approved asset selection policy |
| Transit hub | Optional movement or transport benefit | Cost, bounded distance, secondary-landing rule |
| Investment forum | Temporary upgrade/operating opportunity | Voucher parameters and validity |
| Rest/neutral | No economic effect | Label and art |
| Custom registered effect | A pre-approved combination of validated effects | Explicit effect list; no scripts |

Allow arbitrary number of each type subject to one gate, four visual corners, fairness constraints and valid references. Corners are a layout flag: only default board assigns the named special hubs there. Types may be added in future engine versions without redesigning the visual board. The theme may replace any thumbnail, model, icon, localized label and audio mapping without altering a tile's economic rules.

### 3.4 Admin board builder (P0 internal)
Admin-only browser interface for creating, duplicating, previewing and publishing boards. A board is Draft, Validated, Published or Archived. Support add/insert/delete/reorder tiles with drag/drop and keyboard controls, edit properties with type-specific fields, change dimensions, bulk import/export validated configuration, copy a tile template, view board and 3D preview, assign asset variants and effects, validate warnings/errors. Show exact tile count by category and predicted board size, frequency of acquisitions/events, price ranges, starting cash ratio and placeholder asset warnings.

Publication workflow: save draft → validate schema and gameplay invariants → automatically simulate movement and sample economy under preset configurations → human review → publish new immutable version → enable as host-selectable preset. Reject missing gate, duplicate IDs, unreachable/invalid route, invalid corner layout, missing effects, illegal currency, negative prices, zero/negative timer, dangling assets/refs, invalid weights or dangerous infinite effect chains. Warn for skewed distribution, low business availability per participant, unreachable sector objectives, high cumulative rewards/costs or missing visual/audio fallback. Admin must explicitly acknowledge warnings. Existing matches unaffected. Restore by selecting/publishing an earlier compatible version, not overwriting historical match content. Delete published definitions only according to retention policy. Initial MVP need not allow ordinary players to upload arbitrary boards; hosts choose approved versions and allowed parameter bounds. Community boards P2.

## 4. Default original 48-tile board

The following is an initial content preset, not a fixed game engine. All positions and prices editable in the board builder. Four visual economic corridors around an illustrated miniature India-inspired landscape. Public monuments are scenic inspiration, not private properties; businesses are fictional.

Four sides, 12 entries each including their leading corner. Recommended asset distribution: 28 businesses, 4 transportation hubs, 6 event spaces, 4 fee/grant spaces, 2 civic project spaces and 4 corner hubs = 48. All names, order, grouping and economics are original proposed content.

### 4.1 Northern corridor (positions 1–12)
| # | Tile | Type | Sector |
|---:|---|---|---|
| 1 | Bazaar Gate | Circuit gate | — |
| 2 | Capital Craft Arcade | Business | Retail |
| 3 | Jaipur Solar Workshop | Business | Energy |
| 4 | Trade Winds | Market event | — |
| 5 | Delhi Cloud Campus | Business | Technology |
| 6 | Himalayan Tea House | Business | Hospitality |
| 7 | North Rail Link | Transport | Transport |
| 8 | Regional Infrastructure Levy | Levy | — |
| 9 | Lucknow Textile Studio | Business | Manufacturing |
| 10 | Srinagar Orchard Collective | Business | Agriculture |
| 11 | Opportunity Desk | Opportunity event | — |
| 12 | Amritsar Food Hall | Business | Retail |

### 4.2 Eastern corridor (positions 13–24)
| # | Tile | Type | Sector |
|---:|---|---|---|
| 13 | Trade Exchange | Exchange hub | — |
| 14 | Puri Coast Hospitality | Business | Hospitality |
| 15 | Bhubaneswar Digital Services | Business | Technology |
| 16 | Coastal Development Grant | Grant | — |
| 17 | Paradip Freight Depot | Business | Logistics |
| 18 | Bengal Loom Works | Business | Manufacturing |
| 19 | Bay Maritime Link | Transport | Transport |
| 20 | Eastern Export Project | Civic project | — |
| 21 | Assam Tea Collective | Business | Agriculture |
| 22 | Monsoon Outlook | Market event | — |
| 23 | Kolkata Food Market | Business | Retail |
| 24 | Chilika Eco Lodges | Business | Hospitality |

### 4.3 Southern corridor (positions 25–36)
| # | Tile | Type | Sector |
|---:|---|---|---|
| 25 | Transit Interchange | Transit hub | — |
| 26 | Bengaluru Cloud Studios | Business | Technology |
| 27 | Mysuru Design Workshop | Business | Manufacturing |
| 28 | Innovation Opportunity | Opportunity event | — |
| 29 | Deccan Solar Park | Business | Energy |
| 30 | Chennai Export Works | Business | Manufacturing |
| 31 | Southern Transit Link | Transport | Transport |
| 32 | Civic Services Levy | Levy | — |
| 33 | Kochi Spice Exchange | Business | Agriculture |
| 34 | Backwater Resort Group | Business | Hospitality |
| 35 | Festival Demand | Market event | — |
| 36 | Hyderabad Digital Lab | Business | Technology |

### 4.4 Western corridor (positions 37–48)
| # | Tile | Type | Sector |
|---:|---|---|---|
| 37 | Investment Forum | Investment forum | — |
| 38 | Mumbai Trade Centre | Business | Retail |
| 39 | Konkan Coastal Stays | Business | Hospitality |
| 40 | Market Modernization Grant | Grant | — |
| 41 | Pune Software Works | Business | Technology |
| 42 | Surat Textile Network | Business | Manufacturing |
| 43 | Western Cargo Link | Transport | Transport |
| 44 | Green Energy Challenge | Civic project | — |
| 45 | Kutch Wind Collective | Business | Energy |
| 46 | Enterprise Opportunity | Opportunity event | — |
| 47 | Ahmedabad Logistics Yard | Business | Logistics |
| 48 | Goan Food Collective | Business | Retail |

Board depicts four fictional economic corridors, not claims about actual regional boundaries. Each corridor's visual theme can use culture/geography-inspired elements. Each sector must have multiple viable assets; vary asset tiers deliberately, and confirm sector objectives remain feasible.

## 5. Authoritative turn system and movement

### 5.1 Sequence and phases
The server maintains lobby, round opening, waiting for roll, movement choice, movement resolution, tile decision, auction, immediate payment/distress, management, turn close, round settlement and match end. Every phase declares allowed actor(s), deadline, legal commands and default action. The active player is highlighted; participants may inspect portfolios and eligible actions; auctions involve all solvent players; trades involve specified recipients. Do not implement global simultaneous planning from v2.

1. Open round: draw public market modifier, update existing modifier expiries, reveal contracts and round order.
2. Turn start: show current player and applicable permits/voucher. Player requests server-validated dice roll.
3. Dice outcome: generate unbiased two d6 outcomes on server, record result; play 3D dice animation, without delaying command eligibility beyond configured minimal reveal.
4. Optional travel adjustment: if already owned a permit when roll began, spend it to move one tile more or one tile less, or keep it. Minimum move 1, no negative direction. Timeout uses natural roll.
5. Move token forward along ordered tiles; apply circuit reward if crossing or landing on gate as part of forward route. Starting at gate is not itself a crossing.
6. Resolve landed tile (purchase, fee, event, hub). Do not resolve intermediate tiles other than circuit reward.
7. Resolve any mandatory rent/fee/auction/distress.
8. Optional management window: at most one development action plus permitted finance/trade actions within same timer.
9. End turn or automatic timeout; update visible event history. After all scheduled active participants receive one turn, settle round and evaluate victory.

### 5.2 Original travel permit variation
Matching dice (doubles) awards one travel permit valid starting the next scheduled own turn, capped at one held permit. There is no additional turn or automatic punishment for doubles. A preexisting permit may be used for the ±1 adjustment in current roll; if doubles and it is spent, the new permit becomes available next turn. If not spent, inventory remains one, not two. Permits are not transferable. This introduces route strategy rather than free region selection. All permit eligibility visible.

### 5.3 Secondary movement
Transit Interchange (default): offer active player optional one-time ₹750 fee to advance any 1–4 spaces; confirm destination and likely obligations. If declined/timeout, no movement/fee. Secondary movement uses path and gate rules normally, resolves destination once; if destination has another movement-generating effect, treat that movement offer as unavailable for this turn (other valid non-movement effects still resolve). Event configuration may explicitly direct movement forward a bounded number of tiles; at most one secondary move per turn, preventing cyclic resolutions. Every move path comes from engine, not physics. No arbitrary token dragging, teleportation, backward move or passing rewards from camera changes.

### 5.4 Default timeout rules
Roll: server rolls automatically. Adjustment: natural total. Purchase: decline and trigger open auction. Optional events/hub actions: skip. Bid: no new bid; already accepted bids stay valid. Trade: unaccepted proposals expire. Management: end turn. Mandatory debt: deterministic liquidation. All defaults visible before match. Disconnected player remains on schedule using timeouts unless room rules specify abandonment after e.g. two complete missed turns; abandoned players enter disclosed liquidation/spectator state, with debt recorded, not silently removed or granted free assets.

## 6. Tile resolution and property ownership

### 6.1 Purchasable asset
Unowned: active player may buy at configured list price if available cash permits. Purchase means transfer cash to bank and assign asset at level 1. Decline/timeout/unaffordable launches an open auction for that one asset. No bidder ⇒ bank retains ownership. Owned by same player: no rent. Owned by rival with active status: mandatory rent calculated as section 7, transfer to owner before optional management. Pledged to bank: business still operates and charges rent while collateralized; it cannot be traded or upgraded until released (original secured-loan rule). Bank-owned/unowned assets do not earn or charge rent.

Business tile panel: owner/emblem, region, sector, price, base rent, current adjusted rent, level, upgrade path, gross income, upkeep, projected net income, modifiers, collateral status and purchase eligibility. Separate projected future numbers from current settled amounts. Never show button if action illegal without reason; inspection always possible.

### 6.2 Special spaces
- **Bazaar Gate:** grant configured circuit income when eligible forward traversal crosses/lands on gate; one reward per crossing, never double-pay gate landing and crossing. No separate landing bonus.
- **Trade Exchange:** active player may nominate one of up to three currently unowned listed assets (shortlist sampled at turn start using recorded RNG, all visible and revalidated). Trigger sealed auction; any eligible player may bid, winner takes ownership immediately. No unowned asset ⇒ neutral. Decline/timeout ⇒ no sale.
- **Transit Interchange:** as secondary move rules.
- **Investment Forum:** grant a 15% discount voucher on one otherwise eligible development during this turn; rounding defined below, expires at turn end, cannot stack with another upgrade voucher.
- **Levy:** transfer fixed configured amount to bank (suggested ₹1,500–₹2,500).
- **Grant:** bank awards configured amount (suggested ₹1,500–₹3,000).
- **Market/Opportunity:** draw configured card and resolve in visible sequence.
- **Civic project:** optional accept the displayed project, as section 10.
- **Neutral:** no financial obligations.

Do not stop other players' turns or introduce mandatory random multi-turn imprisonment. Civic inspection and regulatory disruption, if used, apply clear temporary economic modifiers rather than removing player agency.

## 7. Economy and balancing rules

### 7.1 Money and source of truth
All cash is whole virtual INR with no real-world value. Maintain an auditable ledger of cash, reserved bids, bank issuance, rent transfers, expenses, grants, loans, repayments, trades and asset sales. Available cash = cash minus active reservations. No transaction can spend reserved funds. No client may calculate authoritative payment. Monetary formula calculations round once to nearest integer (half up for positive amounts); interest and discounts also rounded exactly once. Store nonnegative cash plus explicit unpaid debt rather than both negative cash and same liability. Monetary totals/reference IDs validated server-side.

### 7.2 Initial economy
| Tier | List price | Base visit rent | Gross income per round | Upkeep per round | Upgrade L1→L2 / L2→L3 |
|---|---:|---:|---:|---:|---:|
| Local | ₹5,000–₹9,000 | ₹350–₹650 | ₹350–₹700 | ₹100–₹200 | ₹2,500–₹4,000 / ₹4,000–₹6,000 |
| Regional | ₹10,000–₹15,000 | ₹700–₹1,050 | ₹800–₹1,300 | ₹250–₹400 | ₹4,500–₹6,000 / ₹6,500–₹9,000 |
| Premium | ₹16,000–₹24,000 | ₹1,100–₹1,700 | ₹1,350–₹2,200 | ₹450–₹700 | ₹7,000–₹10,000 / ₹10,000–₹14,000 |
| Transport | ₹9,000–₹14,000 | ₹550–₹950 | ₹550–₹1,000 | ₹150–₹300 | No development in P0 |

Set exact values per asset in default board data during content tuning. Starting cash ₹55,000 and circuit income ₹3,500. Rent on landing should create competitive pressure; passive income gives a player reason to invest even when nobody lands on a property. Test passive income so a single early asset does not create an irreversible lead, especially with eight players. Mode presets may use validated scaled economy bands, not arbitrary mid-match adjustment.

### 7.3 Rent and development
Suggested rent factors at L1/L2/L3 = 1.0/1.7/2.6. Gross operating income factors = 1.0/1.4/1.9. Upkeep factors = 1.0/1.25/1.6. Current rent = round(baseRent × rentLevelFactor × bounded marketFactor × applicable portfolioFactor). Income = round(baseGrossIncome × incomeLevelFactor × bounded marketFactor × portfolioFactor × saturationFactor). Upkeep = round(baseUpkeep × upkeepFactor × explicit upkeep modifier). Net operation = gross income minus upkeep. Rent is a player-to-player transfer on landing; operating income is bank-issued once per full round, no duplicate receipt when visiting. Both use current valid ownership and active modifiers at their respective resolution moments.

Development is allowed on any owned, unpledged business without requiring a whole region set, but corridor synergy creates complementary incentives. Only one level increase per management window; no skipping L2; cash required; final level must match price and model variant. A player can buy and then upgrade the same asset if affordable. Upgrades appear as modular 3D expansions; max level configurable within registered model levels (default 3). Transport has no upgrade in default preset.

### 7.4 Portfolio synergies and competition
- Corridor synergy: own at least three active businesses in three distinct sectors in one corridor; all owned businesses there receive +12% rent and income. Transport not counted for this corridor threshold. No stacking multiple sets.
- Transport network: owning 2/3/4 links gives 1.15/1.3/1.5 multiplier on transport rent and income, configurable bounded schedule. A custom board with fewer/more links must provide a valid schedule.
- Sector diversification: contract conditions and Regional Dominance reward diversification rather than passive arbitrary scoring bonuses.
- Market saturation: for n active assets in same configurable corridor and business sector, operating gross income multiplier max(0.75, 1−0.08×(n−1)). Does not reduce rent. Include all owners and exclude transport from business saturation. Display forecast and explain current competition factor. Content validation flags lack of overlapping sector pairs.
- Multipliers: market factor capped [0.65, 1.6]; portfolio and network factors apply only where specified and never multiply one another on same asset. Exact caps and factors in published config.

### 7.5 Settlement
At end of full round, freeze closing ownership and levels. For each active participant, issue gross income and collect upkeep simultaneously from a deterministic ledger batch, apply earned civic contracts, resolve due interest and principal, then process outstanding payment deficits in published turn order. Do not pay income on an asset transferred to bank before settlement. Newly purchased or upgraded assets produce full current-round income if still owned at snapshot; rule deliberately simple and visible. If liquidation after snapshot, no double change to already recorded income. Mark rounds settled exactly once. Reveal statement with start/end cash, rent in/out, acquisitions, upgrades, grants, levies, trade, operating gross/upkeep/net, debt, asset value and net worth. Round values reconcile to ledger, no UI-only estimates shown as settled.

### 7.6 Scoring and anti-runaway balance
Book valuation = configured base list price plus 60% of actual upgrade spend; auction overpayment adds no value. Bank liquidation pays 60% of book valuation. Net worth = nonnegative cash + book value of owned assets − remaining liabilities. Any paid amount is removed from liabilities; reserved cash is still cash until committed or released. Mortgaged asset remains valued because loan debt is separately subtracted. Tie: cash, cumulative net operating profit, shared victory. Configure only bounded, tested multipliers. No dynamic price changes inflate book value automatically, no random targeted confiscation or guaranteed profitable arbitrage, no gifts.

## 8. Auctions — two distinct systems

### 8.1 Open ascending auction (declined tile)
Offer one bank-owned property at an opening bid of max(₹500, rounded-down 60% of list price to ₹500 increments). All solvent players including declining player may bid. Bid increments at least ₹500. Accepted current-highest bidder reserves the full bid; new high bid releases previous high reserve atomically. Visible current leader and amount, bid deadline, remaining available cash, asset details, projected economics and activity feed. No bid above available cash or configured hard cap (e.g., 3× list price); higher replacement by same bidder only if additional amount affordable. Late bids rejected. Deadline 25 seconds, optional one 5-second extension when a valid new high bid is accepted in final 3 seconds. No infinite extensions. At end highest valid bidder wins, reservation is consumed into bank payment and asset transferred exactly once. If no valid bid, bank retains asset. Tie impossible under ascending increment; concurrency serializes.

### 8.2 Sealed first-price auction (Exchange hub)
List price opening threshold (rounded up to increment), active eligible player nominates a public shortlist asset, all active players can bid privately. Each accepted bid reserves cash. Each player may revise until locking; latest accepted valid bid counts. Revisions atomically update reserve. Explicit decline releases reserve before locking; locked bid irrevocable until resolution. Do not reveal amount or identity of private bid state except own; number of participating bidders may be visible if configured. At deadline or all eligible players lock/decline, highest valid bid wins and pays own bid; ties use published round priority. Losing reserves released. Winning amount and identity appear publicly; optional public list of other amounts post-result off by default. No bidder ⇒ no sale. No host/renderer/other participant sees hidden bids via transport.

### 8.3 Bid UX
Both auctions show asset tile highlight, price/revenue/rent, player funds and maximum legal bid, deadline and cancel/lock actions appropriate to auction type, high-contrast timer with no sound requirement. 3D camera may gently focus from overhead but cannot delay bidding UI. Auctions trigger only by registered effects; at most one auction per resolved landing, preventing duplicate auctions. A single active auction per match to avoid nested commitments; all eight can participate.

## 9. Trading, lending and bankruptcy

### 9.1 Trading
During active player's management window, active player may initiate up to two offers; recipient can accept/reject/counter, with one counter per offer, until existing deadline. Exchange cash and unpledged assets, no negative amounts, no free gifts, no future obligations or debt transfers. Validate all consideration, ownership, liquid cash and terms upon acceptance; atomic transfer or no state change. Indicate exact book values, cash remaining, ownership changes, expiry. Expire others that reference transferred asset. Read-only inspection may happen at any time; no new offers during auctions/mandatory obligation. Limit accepted trade to one per management window for speed/fairness. Do not allow transfers to eliminated players. Public ledger shows completed deals, private offer terms only to parties until completion.

### 9.2 Bank financing
One active secured loan per player. Max principal = lesser of ₹20,000 and 40% of unpledged asset book value. Choose collateral assets sufficient for amount; lock them against trade/upgrade. Interest 5% of outstanding principal per subsequent round, maturity at end of four rounds after origination or match end, whichever sooner. No compounding, no refinancing/rollover. Voluntary full/partial repayment during management; release collateral on full principal/interest clearance. Loan issuance credits cash and adds principal liability, repayment deducts cash and reduces liability. Loans permitted in management and mandatory distress only if eligible, once per turn including distress, no new loan when an existing loan is outstanding or player insolvent without collateral. Clear all terms and projected payment before confirmation.

### 9.3 Mandatory payment and distress
On rent/levy/loan/maintenance deficit, enter bounded distress phase; block unrelated discretionary actions. Player may liquidate eligible unpledged assets to bank at 60% book value or issue eligible loan as above, then satisfy obligation. No other-player rescue trades within this short phase; no selling pledged collateral except bank foreclosure for its own secured liability. Timeout: sell eligible assets in ascending book value, tie by tile order, until sufficient cash or no assets; settle obligations from available cash. On matured/unpaid bank loan, bank can foreclose pledged assets individually at sale value and apply proceeds to debt (credit any excess to player), then release remaining collateral when paid. On unpaid external obligation, if necessary force early bank loan maturity/foreclose collateral first, then settle remaining claim. Record debt paid, residual liability and creditor shortfall explicitly; no duplicated principal or unpaid cash. If all eligible resources exhausted with debt unpaid, mark bankrupt, remove token from active track (keep faded observer marker), return residual assets to bank via deterministic liquidation and close any final claims. Bank/creditors receive only recorded proceeds; never create money to cover unpaid private rent. Remaining insolvent player becomes read-only observer. For final scoring, residual debt remains on eliminated player's result; do not rank an eliminated player ahead of solvent winners.

## 10. Dynamic markets, cards and civic projects

### 10.1 Market opening
At each round start, draw one public market card from configured shuffled weighted deck with recorded server random outcomes. Existing duration expires according to absolute round IDs; active modifiers stack multiplicatively within stated cap. Draw effects must be valid for board regions/sectors. Avoid >2 negative global effects in a row by choosing legal card from remaining pool or using neutral fallback. Publish affected assets, duration, forecast factors and cause. Future draws private to server; no random UI that contradicts engine. Economic examples:
| Event | Effect |
|---|---|
| Festival Retail Rush | Retail and hospitality ×1.20 this round |
| Monsoon Disruption | Transport/logistics ×0.85 for one round |
| Digital Demand | Technology ×1.25 for two rounds |
| Solar Incentive | Energy ×1.20 for two rounds |
| Textile Slowdown | Manufacturing ×0.85 one round |
| Agricultural Season | Agriculture ×1.20 one round |
| Stable Market | No new modifier |

Economic events can change rent and income using marketFactor; explicit upkeep-only modifiers apply separately. All probabilities, durations, targeted scope, caps and effects configured by content version. Keep enough neutral/positive/negative events to avoid repetitive outcomes.

### 10.2 Landing cards
Separate Market and Opportunity decks, triggered only when landed. Market deck applies region/sector modifier starting immediately, duration displayed; Opportunity applies small money grant/levy, one temporary permit, voucher, bounded move or civic benefit to active player. No card text or recognizable assets copied from existing games. Use typed effects (credit, debit, multiplier with expiry, permit grant, capped movement, upgrade voucher, contract eligibility). Process listed effect order with explicit settling rules. If first effect creates debt, resolve it before continuing; if eliminated cancel remaining personal effects. If invalid destination/failed optional action, configured safe fallback. Card is drawn from versioned deck, discarded/recycled according to configured policy; if exhausted reshuffle discard with recorded RNG. No arbitrary execution or infinite chained events.

### 10.3 Civic projects
Two original optional objectives on default board:
- Eastern Export Project: commit ₹500 if player owns active logistics or transport and a distinct agricultural/manufacturing business; if criteria still hold at end of current round, receive ₹1,800 bank reward; otherwise fee lost.
- Green Energy Challenge: commit ₹500 if player owns active energy and technology assets; if criteria hold at settlement, receive ₹1,800.
Choose only one civic project commitment per player per round, no repeated payout. Show eligibility and reward before acceptance. No automatic spending. Config can adjust criteria, fee/reward and duration within tested bounds. Contracts are a secondary objective, not a reason to replace dice movement.

## 11. Strategic intensity, player engagement and pacing
- Rolling determines route opportunities; permits provide controlled choice without arbitrary navigation.
- Rent creates direct rivalry; passive income rewards building a portfolio; market effects make timing matter.
- Ownership and debt are public; unrevealed bids and private trades stay private.
- Open auctions add social tension; sealed auctions add bluffing and overpayment risk.
- Players may inspect assets, offers, public forecasts, legal future upgrade options and standings off-turn, but cannot interrupt active action. Auction participation keeps opponents directly involved.
- No penalty for skipping optional development or passing an offer. Clear timers, auto-roll and auto-resolution prevent stalling.
- Use a concise phase indicator, “your turn” visual/audio cue, earned permit and legal action icons. Avoid heavy overlays that hide board.
- Playtest with 2, 4, 6 and 8 players. Measure waiting, bid participation, bankruptcy frequency, early lead advantage, average settlement amounts and optimal asset mixes. Adjust rent, passive income, prices and phase timers before expanding features.

## 12. 3D board — original world and perspective

### 12.1 Layout and geometry
Three.js creates a fully modeled tabletop object with the track as the main interaction surface. Fixed overhead orthographic camera points straight down; no default orbit or free-roam city. All 48 tiles and corners fit in desktop overview. Side rails, tile boundary lines, readable labels, icons and colored corridor accents. The board center is an original miniature landscape with sculpted terrain, rail lines, coastline, city roofs, solar farms, decorative monuments and transport animations. Center is scenery and dedicated dice tray, not a separate navigable map or additional purchase locations. Effects and scenery never overlap track labels, tokens or dice. Custom configuration changes edge tile widths, anchors, corners and route positions procedurally; preserve relative tile IDs and usable footprint. At compact screen, zoom/pan and secondary tile list; do not shrink labels below readable sizes.

World layers: tabletop background and lights; generated board foundation; ordered tile meshes with picking proxies and labels; tile-specific 3D business models and upgrade variants; token layer; original dice tray; center scenery; pooled effects; screen-space accessible labels. No game rule depends on coordinate positions, rigid-body contact or material color.

### 12.2 Camera, input and selection
| Mode | Behaviour |
|---|---|
| Overview | Frame complete configured board from directly overhead, north-up, all corners visible |
| Free pan/zoom | Drag, wheel/pinch, bounded movement; maintain downward direction |
| Active player follow | Optional gentle overhead pan tracking token; user can disable/cancel |
| Tile inspect | Overhead zoom within limits; contextual panel |
| Auction focus | Optional focus on contested tile, bid UI immediately interactive |
| Round settlement | Optional return to overview with simultaneous income pulses |
| Results | Optional short board-wide highlight; skip immediately |

Desktop drag to pan, scroll zoom, double click/tap focus, reset, explicit zoom buttons, Esc close. Touch one-finger pan, pinch zoom, tap label/object; no hover dependence. Key/tab-accessible tile list supports every action. Selecting any tile opens read-only info unless authorized purchase/development/action. Prevent drag-into-click accidental selection and double-latching commands. Model labels and click proxies not occluded by decorative roofs; allow focus through list. No camera animation may block deadline or command input. Reduced motion uses immediate camera change or no automatic camera. Allow manual control at all times.

### 12.3 Player tokens and overlap
Eight distinct original token models: rickshaw, scooter, cargo truck, locomotive, sailboat, merchant cart, delivery van, electric bus. Each has unique color plus emblem; no special ability. Tokens physically sit on track spaces. Eight tokens on same tile arranged into deterministic occupancy anchors (up to eight slots), optionally compact stacking markers when zoomed out; never hide owner labels. Active token glows/outlines and uses readable turn marker. Movement follows validated tile path with short per-tile hop/roll, corner turn, reward crossing pulse; speed scales to fit approximately 0.5–1.8s total. Render final position immediately upon reconnect/fast-forward. Other clients animate same authoritative path independently. No collision can change money or route.

### 12.4 Dice visualization
Paired original 3D dice, physically styled rolling/bouncing in center tray. Server samples faces before client animation; visual motion uses controlled trajectory or cosmetic physics and settles to exactly authoritative values. Do not sample outcomes from client physics. Display total, optional permit adjustment and movement preview as text; skip/reduced-motion instantly presents faces. On slower device, simplify particles and physics rather than delay roll. Dice tray stays in board center and can be zoomed/viewed without covering path.

### 12.5 Business visual development
Acquired tiles gain owner flag/emblem and small sector model. Level 1 kiosk/workshop/inn/site, Level 2 expanded structure with modular wing/machinery, Level 3 premium developed complex. For top-down game, roof geometry and silhouette, footprint, shadow and small level indicator matter more than facade. Model does not obscure price/name, path or token occupancy. Use controlled tile-local bounds. Transport has distinct station/port/truck model. Conditional effects: market boost glow/icon, pledge badge, ownership flag, upgrade progress, civic fulfilled symbol. Under reduced motion use static state cues.

### 12.6 UI visual system
Dark graphite game chrome, warm ivory board and panels, emerald/ochre action emphasis, sector colors independent from player ownership colors, accessible contrast and clean relatively square panel corners. Boutique premium tabletop design, not dense financial dashboard. Original stylized-realistic miniature architecture/PBR materials; regional atmosphere through texture, roofs, plants, transport and seasonal detail. No over-decoration or illegible embedded UI text. Center terrain may incorporate India-inspired geography but does not claim precise borders. No copied game board or assets; public landmarks scenic only. User can select light/dark contrast settings where available.

## 13. Animations and presentation requirements

| Event | 3D/UI behaviour | Duration target |
|---|---|---|
| Turn begins | Outline token/player, board marker, short cue | 250–400 ms |
| Roll | Dice in tray, authoritative result text | 500–1000 ms (skip) |
| Movement | Token traverses route, corner turn, gate pulse | 500–1800 ms (fast-forward) |
| Tile landing | Tile outline, panel, explicit pending obligation | 150–300 ms |
| Buy | Owner flag, structure reveal, ledger change | 500–900 ms |
| Rent | Coin/ledger transfer from visitor to owner | 400–700 ms |
| Auction | Dim surrounding world slightly, tile focus, timer | No blocking; instant controls |
| Auction result | Bid/winner reveal, marker swap | 600–1000 ms |
| Trade | Two emblems/asset transfer, ledger notification | 400–700 ms |
| Upgrade | Dust/miniature construction, swap bundled level mesh | 600–1200 ms |
| Market event | Public market card turn, tile/sector effect, optional weather | 500–900 ms then ambient |
| Civic success | Project check mark and virtual grant cue | 400–700 ms |
| Settlement | Pooled income effects and summary; simultaneous | 800–1500 ms |
| Bankruptcy | Faded player token, asset flag removal, readable status | 500–800 ms |
| Winner | Optional board highlight/podium | 4–6s skippable |

All effects are cosmetic. Semantic domain event carries ID, revision and public/private projection. Presentation director deduplicates events, coalesces simultaneous payments, skips stale effects, maintains skip/reduced-motion/fallback. An authoritative change immediately updates ledger and legal action state; camera and animation don't extend timers. Match rendering recovers directly from current snapshot. Never serialize dozens of income animations or require animation completion before another player's action.

## 14. Sound and music

### 14.1 Audio direction
Original Indian-inspired instrumental score (restrained percussion, warm acoustic/plucked textures, cinematic but non-intrusive) and physical tabletop SFX. Use original commissioned/generated material, authorized user-supplied sound assets or clearly public-domain material from appropriate editions. Do not fetch protected music externally or reproduce identifiable commercial themes/songs. Licensed visual and sound-effect collections require review per asset; internal deployment alone isn't clearance. Audio deliverables are separate production tasks, not included in PRD.

### 14.2 Sound buses and asset checklist
| Bus | Required assets/behaviour |
|---|---|
| Master | Independent global mute/volume, saved locally |
| Music | Original lobby, turn ambience, compatible auction tension loop/stem, settlement/release, result variants; 1–2s crossfade, no loop restarts on UI change |
| UI | Focus, confirm, cancel, error, lock bid, button tap with rate limit |
| Board effects | Dice bounce (2–3 variations), dice settle, token roll/hop, tile land, gate reward |
| Economy | Purchase, rent received/paid, upgrade/construction, ledger settle, trade offer/accept/reject, loan issue/debt warning, bankruptcy |
| Competition | Open/sealed auction start, new open-high bid, own bid accepted, warning timer, auction win/loss, contract complete |
| Ambience | Distant rail, market, harbor, birds/landscape, weather, festival non-musical ambiance, subtle table room tone |
| Result | Winner celebration and neutral match end |
| Optional voice | Original short announcer lines P1, subtitles and separate volume |

Use only audible function when needed; quieter frequent cues and variation avoid fatigue. Hidden bid actions must not produce shared cues before authoritative public reveal. Auction tension for eligible player focus; unaffected others hear ordinary context. No required information solely in audio. Visual timer and captions/text equivalent always present.

### 14.3 Technical audio behavior
Web Audio API with Three.js-compatible spatial sources; one listener attached to camera, local world emitters (rail, port, construction) constrained by proximity/camera focus. UI/music non-spatial. Explicit user interaction starts audio per browser autoplay rules. Handle suspended context, tab visibility, preference changes, missing files; silence is safe fallback. Limit active sources (target ≤12), pooling, rate limiting and priority. Duck music for important cues; no clipped peaks or sudden loud jumps. Independent sliders Master/Music/Ambience/Effects, optionally UI/Voice. Sound and music do not determine phase or results. Use compressed browser-compatible formats, retain original masters, test loop seams and loudness on laptop/mobile/headphones.

## 15. Website screens and experience map

| Screen | Requirements |
|---|---|
| Landing | Original board preview, Create/Join, rules/settings, lightweight initial load |
| Create room | Board preset preview, mode, max participants up to 8, timer/duration/round presets, economy summary |
| Join | Room code, name, identity, clear invalid/full/closed errors |
| Lobby | Eight slots, readiness, host options, board version, mode/rules, copy invite, loading status |
| Tutorial | Short guided visual rules primer using scripted demonstrations; not solo game mode |
| Main match | Board centered, four corners visible, timer, active player, all standings, tile panels, legal controls |
| Property details | Price, owner, rent, forecast, upkeep, development, collateral, buy/decline |
| Auction | Open and sealed versions, available balance, deadline, clear bid increment, outcome |
| Market | Current modifiers, scopes, sector/corridor overlay, expiry |
| Portfolio | Owned tiles, owned sectors, synergies, income/rent/asset values, debt/finance options |
| Trade | Exact gives/gets, counter, accept/reject, time remaining, revalidation result |
| Bank | Collateral, terms, repay, liquidation quotes, distress state |
| Round statement | Reconciled ledger, market/contract summaries, next round progress |
| Results | Winner per selected mode, net-worth components, records, rematch |
| Settings | Graphics quality, pan/zoom/follow preferences, motion, volume, fullscreen |
| Board builder | Admin-only configurable tiles/layout/rules, preview, validation, publish/version history |
| Recovery | Read-only last state, reconnect, current turn/deadline, missed events summary |

Desktop HUD: top active turn/round/time/market/own cash, left player list (up to 8 compact cards, active turn visible), center full 3D board 60–75% screen, right contextual selected asset/dice-result/portfolio panels, bottom primary legal actions and concise log. Bid/trade overlay masks only necessary portion, keep board visible where possible. On mobile portrait/landscape, responsive center board with pinch/zoom, top concise turn/time, bottom sheets for active action, player list drawer, tile search/list forever available. No horizontal page overflow. Fullscreen option obeys browser controls. Buttons and finance controls are DOM UI, not 3D textures.

### 15.1 User flows
Acquire: roll → optional permit → animate path → open unowned tile panel → buy or decline → update ownership or open auction → management → next turn.
Owned tile: land → show rent calculation → transfer automatically when affordable → distress if not affordable → management.
Auction: triggered by eligible landing → notify all active peers → bid within phase → settle winner and release reservations → return suspended active turn to management.
Upgrade: select owned tile in management → show cost, forecast and old/new 3D preview → confirm → authoritative ledger/level change → render variant.
Trade: active player in management selects counterpart/assets/cash → offer → accept/reject/counter → atomic validation → transfer and feed cue.
Market: round open display modifier card and targeted board overlay → control passes to active player.
Settings: camera/audio/quality changes never mutate game state or reset time.
Admin: draft board → configure tile/order/geometry/economy → test preview → validate → publish → host opts into version.

### 15.2 Walkthrough scenario
Satya begins round 3 with ₹32,500, previous permit and two assets. Rolls 2+4; preview shows six spaces ending on rival's logistics space, and one fewer reaches an opportunity tile. He spends permit, token moves five spaces, lands on opportunity, receives configured ₹1,500 grant. In management he upgrades owned Puri business by paying ₹4,500. Meera later lands on Puri, pays displayed adjusted rent to Satya. Aarav declines a bank-owned solar site; all solvent players can enter open auction. Satya bids ₹10,500 but another player wins at ₹11,000; reservation is released. In round settlement, Satya earns Puri income at new development level, less upkeep, receives qualifying civic reward only if actually accepted earlier, and sees full reconciled statement. Next round introduces a new market condition, not a global planning phase. This illustrates the board-first loop; numbers are illustrative, not finalized asset entries.

## 16. Asset production, sourcing and configuration

### 16.1 Required launch assets
Original board material and geometry, 48 tile definitions with reusable models, four corners, 28 business variants (modular sector families), four transportation links, event/fee/project icons, three development levels for businesses, eight token identities, two dice, center scenery/roads/rail/coast, upgrade/rent/auction/market effects, original UI icons or licensed icon set, region/event thumbnails, audio manifest. Custom board configurations select from registered asset variants; generator packs/scales tile art, manages placeholders and shows preview. Do not require 84 unique building models: modular shared roofs, extensions, base footprints and palettes are acceptable. Prioritize visual uniqueness where it improves recognition.

Use appropriately licensed internet-sourced images, textures, HDR environments and 3D models alongside generated/original assets. Candidate collections include Poly Haven/ambientCG/Wikimedia Commons and individual licensed models; verify each source and license rather than asserting a collection-wide guarantee. Do not fetch protected music. Use original or authorized library sound assets and record provenance. Do not copy existing brand art or game assets; do not hotlink random search-engine images into production.

### 16.2 Pipeline
1. Establish visual reference board and one complete 12-tile corridor prototype with camera/turn effects.
2. Define stable tile/asset IDs, layers, material and scale conventions, LODs, thumbnails and picking bounds.
3. Model or import authorized assets, normalize pivots, sizes, geometry/materials and texture maps.
4. Export glTF/GLB, optimize mesh geometry, shared material/instances, texture compression/atlases, simple LODs.
5. Create placeholders and safe text/icon fallback for every asset.
6. Maintain manifest: asset ID, source/creator, license/permission, attribution, constraints, source/date, checksum, size, runtime variants, dependencies, fallback, revision.
7. Approve and publish versioned assets on controlled storage/CDN. Do not overwrite assets needed by active matches.
8. Verify visuals in overhead view, eight-token occupancy, custom board counts, UI label legibility, mobile and low-quality preset, audio loop/cue mix.

Source masters separate from optimized runtime. Use appropriate license/attribution screen and organization access controls. No arbitrary executable code or URLs in board import. Failed optional model/sound must not block play.

## 17. Web architecture and implementation boundaries (no source code)

### 17.1 Proposed stack
| Layer | Technology preference | Role |
|---|---|---|
| Web | React, TypeScript, Vite | Accessible HUD, routes, editor, settings |
| 3D | Three.js via React Three Fiber where useful | Orthographic board scene, model variants, camera, picking |
| Controls/helpers | Drei or direct Three.js adapters | Loaders, pan/zoom, scene lifecycle |
| Motion | Three.js animation/interpolation + Motion for DOM | Dice, tokens, effects and interface |
| Audio | Web Audio API, Three.js audio adapter | Buses, original adaptive music and emitters |
| State | Zustand or equivalent | Client projection, UI preferences, presentation state |
| Backend | Node.js, Express, TypeScript | Room and game services, admin content |
| Realtime | Socket.IO | Authenticated match commands, snapshots and events |
| Rules | Independent deterministic TypeScript domain package | Movement, phases, rent, income, auction, market, endgame |
| Persistence | PostgreSQL + Prisma | Match state/events, board/deck/rules versions, ledger, results |
| Coordination | Redis/Valkey | Presence, rates, cache, scheduling coordination, not durable sole source |
| Asset pipeline | Blender/glTF, compressed textures, manifest/CDN | Original and reviewed runtime assets |
| Test tooling | Vitest, Playwright, simulation harness | Rules, integration, browser, graphics/fallback |
| Deployment | Docker, controlled storage/CDN | Internal production, staging, local development |

No dependency versions pinned by PRD; verify technical compatibility at implementation. Decorative physics optional; never use rigid-body simulation, browser RNG or mesh position to decide actual dice, owner, money, settlement or deadlines.

### 17.2 Separation of responsibility
Rules engine consumes a validated versioned board/ruleset, current authoritative state, command, actor and recorded random source, produces deterministic ordered events and state changes. Replay events without new randomness. Backend authenticates actor, validates, serializes match operations, commits event/ledger/snapshot atomically and publishes allowed projection. Transport carries versioned state/events and reconnect snapshot. Client store tracks official state and separate optimistic UI pending flags, never commits funds or acquisition until accepted. Scene adapter maps tile ID/order/layout to procedural anchors, level/owner/emblem and effects; animation director schedules semantic events and skips obsolete ones; audio director consumes same privately filtered events. Render loop not network loop. React controls canonical actionable UI. Board editor uses draft validation and preview, no write to active match state. Asset manager resolves approved manifest, streams optional visuals and disposes on unmount.

### 17.3 Domain/state requirements
Match: match ID, board/deck/rules version, resolved preset, participants, round, active order/current player, phase and deadline, state revision, RNG outcome history, pending action, active auction, active trade, game clocks, mode and result. Players: stable identity/name/symbol/color, ordered position/last tile ID, cash/reservations/liabilities, permits, voucher, statuses, cumulative metrics. Tile static content separate from dynamic owner, development level, encumbrance and acquisition/upgrades. Track every financial change as ledger entry with idempotent event/transaction IDs, parties, amount, source/reason, before/after state references. Card deck state, discard, active market modifiers, projects, bid reservations, loan collateral and expiry are authoritative.

Suggested durable entities: users/guest sessions, rooms/members, board drafts/versions, tile/effect definitions, asset manifests, game/ruleset versions, matches/participants, commands, ordered game events, balance ledger, snapshots, results. Exact relational schema is implementation detail; invariant is durable ordered recovery, auditable ledger and immutable content. Store public/private events with correct visibility. Stateless API processes may coordinate but only one effective commit per match revision. Use transaction/outbox or equivalent reliable delivery so persisted state is not lost if broadcast fails.

### 17.4 Real-time behaviour
- Membership, actor, phase, command ID, expected revision, affordability/ownership and appropriate permissions checked server side for each action. For concurrency, retry/revalidate only according to action type; never replay invalid stale purchase. Duplicate IDs return prior result without duplicate transfer.
- Publish state changes to room, personalized projections for private bid/trade data. Redacted observer projections. Never include private hidden plan/bid/card order in client payload or 3D config.
- Deadline calculated on server. Clients estimate time remaining from server time; server acceptance authoritative. Reconnection cannot reset roll, timer, accepted bid or phase. Resync when revision gap detected.
- Accepted dice roll triggers recorded result and path once. If animation unfinished at later authoritative event, skip it. Simultaneous bids/trade acceptance are transactionally serialized.
- Background/closed tabs do not pause authoritative match. After reconnect render current position and level plus concise missed-event summary, not sound storm.
- No frame-level position broadcasts; all visual movement is local based on shared path/outcome. Non-game world animations are cosmetic/local.
- A command error is user-readable and leaves valid state unchanged. Acknowledgment updates UI; if network uncertain, query current command/status/snapshot rather than repeating payment.
- Server restart restores deadline and current pending action; expired deadline resolves once. Persist settings before start and content version immutable. Host has no ability to force hidden or financial outcomes.

### 17.5 Presentation event mapping
| Authoritative event | DOM | Three.js | Audio |
|---|---|---|---|
| TurnStarted | Active participant/timer | Token focus | Turn cue |
| DiceRolled | Faces/total/permit | Dice settle at correct faces | Roll/settle |
| TokenMoved | Position/circuit reward summary | Ordered path and gate pulse | Movement |
| TileResolved | Legal action or rent detail | Selected tile | Land cue |
| AcquisitionCommitted | Cash/property/ledger | Flag and level 1 mesh | Buy |
| RentTransferred | Both cash values, calculation | Short transfer | Rent |
| AuctionOpened | Bid controls | Highlight one asset | Auction cue |
| BidAccepted | Open public leader or private acknowledgment only | No private bid leak | Audience-specific cue |
| UpgradeCommitted | Level/cash/projection | Mesh swap | Construction |
| MarketActivated | Scope/duration/feed | Local highlights | Ambient change |
| TradeCommitted | Public transaction/result | Owner transfer | Trade |
| RoundSettled | Actual ledger statement | Pooled income | Settlement cue |
| MatchEnded | Final results | Optional winner highlight | Resolution theme |

## 18. Performance, loading and quality

Target measurable budgets, not verified guarantees. Validate at 48 and max 72 tile board, eight tokens per tile, eight simultaneous participants, and multiple sequential rematches.
| Metric | Initial target |
|---|---|
| Lightweight landing initial transfer | ≤2 MB compressed, world lazy-loaded |
| Core playable board assets | ≤12 MB compressed (low/medium board and essential audio) |
| Optional high-quality pack | ≤35 MB compressed per board |
| First playable at 10 Mbps | ≤12 seconds after join with progressive loading |
| Desktop at 1080p | 60 FPS target representative medium GPU |
| Mobile low | 30 FPS target |
| Visible draw calls | ≤200 medium, ≤100 low target |
| Visible triangles | ≤300k medium, ≤100k low |
| Typical texture | 512–1024px with selective 2K |
| Concurrent local sound effects | ≤12 target |
| Command acknowledgement | p95 ≤500 ms under a defined pilot load/network; monitor separately from animation |

Quality presets: Low static/baked lights, minimal shadows/particles, simplified geometry/vehicles/water, no costly post-processing; Medium restrained dynamic shadows and standard detail; High optional rich shadows/ambient effects if budget. Use shared meshes/materials, culling, LOD, instancing/texture atlases, compressed textures, bounded pixel ratio, avoid excessive transparency/large post passes. Pool particles; cap visibility/ambient loops. Avoid React state updates every frame. Progressively preload lobby assets and essential scene from approved manifest; optional scenery cannot gate play. Show real measured progress when possible, retry/low-profile option. If model missing use placeholder tile with correct ID, label, hit area and ownership. If WebGL fails or context loss persists, show functional DOM-based board/ordered tile list with same controls, timer and economic info. Resume 3D when supported without altering match.

Pause cosmetic rendering and excessive audio in background while server game clock continues. Dispose geometry, materials, textures, listeners, sounds and buffers during rematch/navigation. Adaptive downward quality after sustained poor frame time; avoid oscillation; allow manual override. Test actual Android/iOS browsers and laptop integrated/discrete GPUs, not only developer desktop.

## 19. Accessibility, language and internal security
All legal actions available via keyboard-accessible DOM controls and touch. Tile list/search equivalent to 3D picks; readable labels and ownership color plus emblem/text. Timer uses visible countdown and state, not color/sound alone. Screen reader announces turn/action/results judiciously. Focus trap in modal/dialog, dismissible panels, explicit confirm on irreversible purchase, bid lock, trade, upgrade and loan. Respect prefers-reduced-motion and saved preference; no high-frequency flashing, forced camera or shake. Sound muted must remain fully playable. English P0, locale-safe Indian rupee formatting, translation-ready strings for later Hindi/Odia and others.

Internal hosting uses HTTPS/WSS, approved organization access boundary/invite gate, unpredictable room codes, authentication or secure guest session, membership validation, host-only lobby actions, admin-only content write/publish, role checks and command/join throttling. Guest credentials not exposed to other players; private bid/offer data server-side only. Sanitize metadata/display names, validate import schemas and content size, restrict manifest sources to approved assets; no arbitrary scripts. Do not store unnecessary personal data. Retention/deletion policies before release, backup/restore, deployment/staging separation, versioned migrations and operational monitoring. Do not assume internal access is sufficient security or asset authorization.

## 20. Scope, priority and implementation milestones

### P0 — Release baseline
- Private multiplayer 2–8, rules tutorial, create/join/lobby/readiness, reconnect, observers after elimination.
- 48-tile default, configurable 24–72 rectangular closed-loop boards, internal board builder and immutable content publication.
- All selected victory modes and configurable duration presets.
- Sequential turns, server dice, physical 3D movement, travel permits, gate reward, special tile rules.
- Purchases, rent, passive income, market events, civic projects, development, open/sealed auctions, trading, secured bank loans, insolvency and results.
- Complete overhead world, all tile interactions, eight token models, building levels, dice visualization, original audio layers, quality and accessibility fallback.
- Authoritative rules/ledger, persistence/recovery, result/rematch, admin validation and asset provenance.

### P1 — After base experience and balance
Additional board themes and effects, enhanced admin tooling, friends/invites, private spectator links, advanced cosmetics, sound variations, replay/timeline views, accessible chat/reactions, advanced competitive scoring and public matchmaking only if internal product scope changes. No bots or solo gameplay.

### P2 — Future exploration
Branching/alternate board topology, alternative registered movement methods, custom community scenarios subject to validation, seasonal tournaments and authorized user-created visual assets. Do not add complex city simulation or real-money mechanics. These are ideas only, not part of release.

### Milestones and exit gates
| Milestone | Deliverables | Exit criterion |
|---|---|---|
| M0 Product/content lock | Rules, exact sample tile economics, configuration schema, board geometry, art/audio bible | Confirm objectives, turn timing, eight-player pacing and versioned data |
| M1 Engine/ledger | Deterministic phases, movement, special tiles, purchases, rent, auction, settlement and end conditions, simulation harness | Complete simulated matches, verified conservation, no duplicate obligations |
| M2 Physical board prototype | 12-tile side/mini board, overhead camera, dice, token occupancy, upgrade levels, asset loading and original cue prototype | Functional interaction with low/medium quality and mobile fallback |
| M3 Multiplayer vertical slice | Private rooms, two or more humans, server roll, movement, purchase/rent, auction, reconnection, short result | Rejoin/retry/concurrency tests pass from two browsers |
| M4 Configuration | Admin create/insert/delete/reorder/type fields, preview, validator, publish immutable versions; 24/48/72 layouts | Different valid boards playable without logic changes; invalid ones blocked |
| M5 Full rules/content | 48 assets/spaces, modes, dynamic markets, both auctions, trade, loan, bankruptcy and civic projects | 2/4/6/8 human test matches complete correctly |
| M6 Immersion | Full scenic center, models, eight distinct tokens, animations, adaptive audio, accessible HUD | Every effect optional/nonblocking; original/authorized manifest reviewed |
| M7 Quality/release | Mobile, load limits, performance, security, recovery, full QA, internal beta | All P0 acceptance gates and content balance checks passed |

No full asset production before first board vertical slice. Run M1/M2 adjacent to validate fun and performance early. Do not hardcode the 48 board during implementation as a shortcut that prevents later configuration.

## 21. Acceptance criteria and test matrix

### 21.1 Configuration and geometry
| ID | Scenario | Required result |
|---|---|---|
| CFG-01 | Publish default board | Exactly 48 unique tile IDs, four corners, one gate, validated type counts and legal route |
| CFG-02 | Create 24/36/60/72 valid square board | Correct geometry, path order, corner placement, gameplay without engine edits |
| CFG-03 | Custom valid rectangular board | Opposite side lengths equal, exact count, all corners visible and path continuous |
| CFG-04 | Insert/reorder/delete tile in draft | Preview and ordered route reflect changes; IDs stable where retained |
| CFG-05 | Change tile type/price | Correct required fields, rule/economic action and model/label after publication |
| CFG-06 | Duplicate ID/missing gate/invalid effect | Block publication, precise validation explanation |
| CFG-07 | Asset missing/invalid URL | Reject prohibited URL; safe asset fallback for approved missing optional content |
| CFG-08 | Publish revision during active match | Existing match remains on original immutable version; new lobby uses chosen new version |
| CFG-09 | Custom sector goal impossible | Validator warns/blocks inappropriate victory preset; no impossible objective silently enabled |
| CFG-10 | Unauthorized user publishes | Denied, no configuration mutation |

### 21.2 Core rules and economy
| ID | Scenario | Required result |
|---|---|---|
| GAME-01 | Dice result repeated command | One accepted result/movement; visuals show exactly recorded faces |
| GAME-02 | Wrap from final tile to gate | Circuit reward once, correct landing and no double pay |
| GAME-03 | Existing permit and doubles | Legal adjustment, no extra turn, next-turn permit inventory max one |
| GAME-04 | Transit second move reaches movement event | No infinite movement chain; valid non-movement resolution |
| GAME-05 | Buy unowned asset | One payment, one owner, level 1, ledger entry |
| GAME-06 | Decline or unaffordable asset | Exactly one open auction |
| GAME-07 | Rival landing | Correct rent factor, one transfer, no passive income doubled |
| GAME-08 | Own landing/unowned tile | No rival rent payment |
| GAME-09 | Upgrade twice in management | Second rejected; no hidden debit, level not skipped |
| GAME-10 | Public market expires | Correct impacted factor and duration, cap applied |
| GAME-11 | Repeat round settlement or service retry | Exactly one income/upkeep/contract/interest batch |
| GAME-12 | Civic failed eligibility after trade | No reward, committed fee accounted |
| GAME-13 | Open simultaneous bids | Serialize, correct highest reserve, previous reserve freed |
| GAME-14 | Sealed bid revised/locked/tied | Latest valid accepted bid, no leak, deterministic tie |
| GAME-15 | Auction no valid bids | No sale, all reserves released, turn resumes |
| GAME-16 | Trade stale ownership/funds | Atomic reject, no partial transfer; private visibility |
| GAME-17 | Borrow above collateral cap | Reject; valid loan/repay accounts reconcile |
| GAME-18 | Rent owed exceeds available cash | Distress then payment/liquidation or bankruptcy, no double debt |
| GAME-19 | Loan matures with insufficient cash | Collateral foreclosure, excess/residual accounted correctly |
| GAME-20 | Timed cap mid-round | Finish scheduled round and all liabilities, then score |
| GAME-21 | Regional Dominance tie | Evaluate only on completed-round checkpoint, tiebreak per rules |
| GAME-22 | Last Empire final survivor/cap | Correct mode result; no pending auction or monetary action |
| GAME-23 | All players fail in same settlement | Defined no-solvent result in survival; no phantom winner |
| GAME-24 | Change mode settings after start | Reject without modifying locked ruleset |

### 21.3 Multiplayer and recovery
| ID | Scenario | Required result |
|---|---|---|
| NET-01 | Eight humans ready and start | All receive same board, order, rules and public state; ninth join blocked |
| NET-02 | Non-active player rolls/buys | Reject, no mutation |
| NET-03 | Disconnect during accepted auction/movement | Deadline continues and accepted financial actions preserved |
| NET-04 | Duplicate network retries | Prior acknowledgment or safe resync; no repeat payment |
| NET-05 | Service restart with expired deadline | Restore correct content/state, resolve once |
| NET-06 | Reconnect many events behind | Latest legal phase, position, balances, private filtered snapshot, no stale effects |
| NET-07 | Spectator attempts command | Rejected; hidden offers/bids inaccessible |
| NET-08 | Host leaves | Match continues independently; lobby host transfer only when applicable |
| NET-09 | Repeated missed turns | Published auto defaults and abandonment policy, no indefinite stall |
| NET-10 | Rematch | Fresh match ID, balances and settings; historical results intact |

### 21.4 3D/audio/UI quality
| ID | Scenario | Required result |
|---|---|---|
| VIS-01 | Overview on default/custom layout | Entire track visible, corner labels, route and clear physical board |
| VIS-02 | Eight tokens same tile | Symbols/selection usable; no loss of identity |
| VIS-03 | Dice settle | Faces correspond to server outcome; skip does not change result |
| VIS-04 | Token crosses corner/gate and reconnects | Valid path animation/final position, no duplicate reward |
| VIS-05 | Ownership/upgrade/trade | Correct visible flag/level/mesh on all clients |
| VIS-06 | Mouse/touch/keyboard controls | Same tile ID and actions; no accidental buy after pan |
| VIS-07 | Camera follows while active input | User can interrupt; bid/turn clock not blocked |
| VIS-08 | Graphics context loss/unsupported | Restore or functional DOM board/list fallback |
| VIS-09 | Missing model | Placeholder shows correct tile ID/status and legal controls |
| VIS-10 | Reduced motion | No mandatory camera moves/intense effects; same rules |
| AUD-01 | First visit/autoplay denied | Audio waits for user permission; no game failure |
| AUD-02 | Master mute or channel slider | Correct independent volume, saved |
| AUD-03 | Accepted domain event retried | At most one corresponding cue |
| AUD-04 | Audio missing/background restore | Silent fallback or clean resume, no queue storm |
| AUD-05 | Entire game muted | All cues represented visually/text, no disadvantage |
| UX-01 | Mobile portrait/landscape | Critical buttons, time, balance and tile list reachable |
| UX-02 | Screen reader/keyboard only | All gameplay controls available via DOM |
| PERF-01 | Target mobile low/desktop medium | Profiling recorded; validate target frame budget or tune |
| PERF-02 | Throttled assets | Progressive load/retry/fallback; no irreversible action lost |
| PERF-03 | Many rematches | No unbounded GPU/audio/listener growth |
| ASSET-01 | Release audit | Every shipped asset approved, manifest source/license/permission/fallback documented |

## 22. Success metrics, playtests and open decisions
Proposed beta quality gates: all ledger/invariant tests pass; no duplicate transfers in concurrency and reconnect scenarios; at least 90% invited test matches finish; p95 acknowledgments within measured pilot target; no unavoidable lockouts from optional graphics or sound; players can identify how to buy, bid, upgrade and explain winner. Measure actual pacing by 2/4/6/8 player counts, mode and board size. Target median standard match length appropriate to selected timer/cap, measure waiting between meaningful decisions, inactive time, timeout rate, bid participation, use of travel permits, income-to-rent ratio, development adoption, bankruptcy timing, first-player advantage, leading-player advantage, sector/corridor performance, duration until board feels full, reconnect success, web performance and player complaints. Run simulation harness across varied board definitions with simple policy agents as engineering test fixtures only, not user-facing AI gameplay. Conduct real human playtests across modes; adjust starting cash, prices, rent/income factors, permit and timers based on evidence. Pilot 10–20 groups if available.

The user confirmed 48 default tiles, configurable tiles, max eight human players, multiple modes, rich market economy, both auction types, strategic complexity, configurable duration and multiplayer only. The newly proposed 24–72 custom board bounds, precise tile names/order, sector bands, permit rule, hub effects, modes and thresholds, pricing/rent/income, development, lending, contract, timing and performance targets are design assumptions for testing, not play-tested facts. Final title, theme art, minimum browser/device support, access boundary, exact content prices and sound production remain to be validated. This document provides implementation requirements; it does not ship executable game code, 3D models or audio files.

