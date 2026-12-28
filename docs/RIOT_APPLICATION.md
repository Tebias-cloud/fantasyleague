# Riot Games Production API Key — Application Package (SoloQ Race)

This document contains copy-paste-ready technical answers for the **Riot Developer Portal** Production API Key application for **SoloQ Race** (League of Legends SoloQ Standings & LP Progression Tracker).

---

## Pre-Submission Checklist

Before clicking **Submit** on https://developer.riotgames.com/:

- [ ] Deploy the app to Vercel with `NEXT_PUBLIC_DEMO_MODE=true` while the Production Key is pending review (never use a Development or Personal key for public consumption).
- [ ] Replace `public/riot.txt` with the exact verification token generated in the Riot Developer Portal and verify `https://soloqrace.vercel.app/riot.txt` returns HTTP `200` with plain text.
- [ ] Confirm public unauthenticated access to:
  - `https://soloqrace.vercel.app/` (Home directory with instant search and Most Visited public rooms)
  - `https://soloqrace.vercel.app/lobbies` (Full public lobby directory)
  - `https://soloqrace.vercel.app/lobbies/new` (Streamlined lobby creation flow)
  - `https://soloqrace.vercel.app/lobbies/demo-soloq-challenge` (Complete public showcase lobby with rankings, 3-mode ELO chart, and match history)
  - `https://soloqrace.vercel.app/join/soloq26x` (Public invite link preview)
  - `https://soloqrace.vercel.app/terms` (Terms of Service)
  - `https://soloqrace.vercel.app/privacy` (Privacy Policy)
- [ ] Confirm the global footer displays the verbatim Riot Games Legal Jibber Jabber disclaimer for **SoloQ Race** on every page.

---

## 1. Basic Application Details (Template)

- **Product Name:** `SoloQ Race`
- **Product URL:** `https://soloqrace.vercel.app`
- **Public Reviewer Demo URL:** `https://soloqrace.vercel.app/lobbies/demo-soloq-challenge`
- **Terms of Service URL:** `https://soloqrace.vercel.app/terms`
- **Privacy Policy URL:** `https://soloqrace.vercel.app/privacy`
- **Domain Verification File:** `https://soloqrace.vercel.app/riot.txt`
- **Game:** League of Legends
- **Monetization:** 100% Free community tool (no payments, no paid tiers, no ads, no prizes or wagering).
- **Regions Supported:** Primary launch regions: Americas (`LA2`, `LA1`, `NA1`, `BR1`), with multi-region routing architecture supporting Europe (`EUW1`, `EUN1`, `TR1`, `RU`), Asia (`KR`, `JP1`), and SEA (`OC1`, `SG2`, `TW2`, `VN2`).

---

## 2. Product Description (Copy-Paste Ready)

> **SoloQ Race** is a 100% free, community-focused web application for League of Legends players who want to organize friendly SoloQ LP climbing challenges with their friends.
>
> A lobby creator sets a challenge name, scoring rule (**Most LP Gained** or **Highest ELO**), visibility (**Public**, **Unlisted link**, or **Private**), duration (7 to 90 days via quick presets or custom dates), max player cap (10 or 20), and initial public Riot IDs (`GameName#TAG`) with each account's explicitly selected server (Unranked and Ranked accounts can compete together). Friends can also self-register via a creator-controlled invite link (`/join/[code]`) protected by IP rate limiting, slot limits, and an owner pause/regenerate toggle. SoloQ Race records each participant's baseline SoloQ rank on join (preserved on rejoin if soft-removed) and tracks their League Points (LP) delta, net Win/Loss balance, rank tier progression, and recent match summaries over the duration of the challenge.
>
> All leaderboards, interactive multi-view progression charts (**LP Ganados / Delta**, **Balance W/L**, and **ELO Real** with smart gap compression), and expandable player statistics are publicly browsable without requiring login. Passwordless Magic Link authentication (via Supabase Auth) is only required to create or manage a lobby so that write operations and Riot API refresh triggers remain restricted exclusively to authenticated lobby owners.
>
> SoloQ Race is completely free to use, never requests Riot Games passwords or private account credentials, does not interact with the League client, and provides strictly post-game historical progress tracking.

---

## 3. Riot Games API Endpoints & Data Flow (Copy-Paste Ready)

> SoloQ Race executes **all Riot Games API calls exclusively server-side** (Next.js Server Actions using the `RIOT_API_KEY` environment variable, never exposed to the browser) and persists results in a Supabase PostgreSQL database with Row Level Security (RLS). Static game imagery (profile icons, champion portraits, and items) is loaded from Riot's static **Data Dragon CDN** using a dynamically resolved patch version cached for 24 hours (`versions.json`, which does not count against API rate limits).
>
> ### Endpoints Used & Exact Flow
>
> 1. **`account-v1` — `GET /riot/account/v1/accounts/by-riot-id/{gameName}/{tagLine}`**
>    - **Regional cluster routing:** Strictly `americas`, `europe`, or `asia` resolved from the player's explicitly selected server (`players.platform`, defaulting to `la2`). All SEA platforms (`oc1`, `sg2`, `tw2`, `vn2`) route `account-v1` via `asia` (never `sea`).
>    - **Purpose:** Resolves a user-supplied Riot ID (`GameName#TAG`) to the player's canonical `puuid`, `gameName`, and `tagLine` when adding a player to a lobby or refreshing lobby metadata.
>
> 2. **`summoner-v4` — `GET /lol/summoner/v4/summoners/by-puuid/{puuid}`**
>    - **Platform routing:** Explicitly selected official platform host persisted in `players.platform`: `la2`, `la1`, `na1`, `br1`, `euw1`, `eun1`, `tr1`, `ru`, `kr`, `jp1`, `oc1`, `sg2`, `tw2`, `vn2`.
>    - **Purpose:** Retrieves `profileIconId` so the player's official summoner avatar can be rendered via Data Dragon.
>
> 3. **`league-v4` — `GET /lol/league/v4/entries/by-puuid/{puuid}`**
>    - **Platform routing:** Same explicitly selected platform host as `summoner-v4`.
>    - **Purpose:** Reads the player's `RANKED_SOLO_5x5` entry (`tier`, `rank`, `leaguePoints`, `wins`, `losses`) to calculate normalized absolute LP, record immutable time-series snapshots in `player_snapshots`, and render LP delta rankings, W/L balance, and ELO charts. Players without a SoloQ placement are gracefully stored as `UNRANKED`.
>
> 4. **`match-v5` — `GET /lol/match/v5/matches/by-puuid/{puuid}/ids?start=0&count=5` & `GET /lol/match/v5/matches/{matchId}`**
>    - **Regional cluster routing:** `americas`, `europe`, `asia`, or `sea` derived from `players.platform` (SEA platforms `oc1`, `sg2`, `tw2`, `vn2` route `match-v5` to `sea`; `kr` and `jp1` route to `asia`).
>    - **Purpose:** Triggered **strictly on-demand** only when a visitor explicitly expands a player row to inspect their last 5 recent games (champion played, win/loss, KDA, CS/min, item build via Data Dragon, duration, and 5v5 participant roster). Responses are cached server-side to prevent repeat requests.
>
> ### Defensive Routing & Response Parsing
>
> - Every outgoing URL is validated against an explicit endpoint-to-host allowlist (`lib/riot-regions.ts` / `isAllowedRiotUrl`) before calling `fetch`, ensuring invalid cluster/endpoint combinations are rejected locally and never produce spurious `403` responses.
> - All response handling fails gracefully strictly on HTTP status codes without assuming a JSON body on non-200 responses.
> - Every DTO parser normalizes omitted/empty Riot fields (`0`, `""`, `[]`, `null`) with safe defaults (`?? 0`, `?? ''`, `?? []`, `?? false`).
>
> ### Architecture Diagram (Read vs. Write Separation)
>
> - **Page Views (`/`, `/lobbies`, `/lobbies/[id]`):** Read **100% from Supabase PostgreSQL snapshots** (or curated demo data in demo mode). Loading or reloading any page makes **zero** Riot API requests.
> - **Write / Sync Path (Owner-Only):** Only an authenticated lobby owner can create a lobby, add a player (`addPlayerToLobby`), or trigger a lobby refresh (`refreshLobbyPlayers`), gated by authentication, ownership verification, and server-enforced per-lobby cooldowns.

---

## 4. Rate Limit Protection & Caching Strategy (Copy-Paste Ready)

> SoloQ Race is explicitly engineered as a **cache-first architecture** to protect Riot Games API quotas and strictly comply with rate-limit policies:
>
> 1. **Zero Riot API Calls on Page Loads:**
>    - `/`, `/lobbies`, and `/lobbies/[id]` read exclusively from Supabase PostgreSQL (`lobbies`, `players`, `lobby_players`, `player_snapshots`) or local demo datasets. Page reloads and concurrent visitors never generate Riot API traffic.
>
> 2. **Server-Enforced Per-Lobby Refresh Cooldown:**
>    - Every lobby enforces a persistent, server-side refresh cooldown stored in PostgreSQL (`lobbies.settings.lastRefreshedAt`, with fallback to the newest `player_snapshots.created_at`).
>    - **Standard lobby cooldown:** **3 hours (180 minutes)** between manual refreshes (with a hard 15-minute minimum safety floor in code and an in-flight per-lobby lock preventing concurrent double-clicks).
>    - The UI clearly displays the cached timestamp (*"Última actualización hace X min"*) and remaining cooldown countdown across page reloads.
>
> 3. **Sequential Request Pacing:**
>    - During a lobby refresh, players are synced sequentially with a `150ms` inter-player delay instead of firing parallel bursts.
>    - On-demand `match-v5` detail requests are also executed sequentially (maximum 5 recent matches) and stop immediately if a `429` occurs.
>
> 4. **Shared Per-Host HTTP 429 Circuit-Breaker Respecting `Retry-After` & `X-Rate-Limit-Type`:**
>    - The centralized HTTP client (`lib/riot-api.ts`) maintains an in-memory per-host rate-limit gate (`americas.api.riotgames.com`, `la2.api.riotgames.com`, etc.) so all outgoing calls to a rate-limited regional host halt for the `Retry-After` duration.
>    - Both numeric delta-seconds and HTTP-date `Retry-After` headers are parsed and respected as a strict minimum wait floor.
>    - **Underlying service 429s:** If HTTP `429` arrives **without** an `X-Rate-Limit-Type` header (indicating an underlying backend service limit rather than edge infrastructure), SoloQ Race pauses the host conservatively and **does not perform aggressive retries**.
>    - **Edge rate-limit 429s (`X-Rate-Limit-Type` present):** Applies exponential backoff (`Math.max(retryAfterMs, baseBackoff * 2^attempt + jitter)`) for up to 3 retries, aborting immediately without retrying early if `Retry-After` exceeds the 15-second serverless budget.
>
> 5. **Server-Side Match-V5 TTL Cache:**
>    - Expanded player match histories are cached server-side in a bounded TTL cache (15-minute TTL, max 500 entries) so multiple visitors expanding the same player do not trigger redundant `match-v5` calls.
>
> 6. **Preloaded Public Datasets During Review / Graceful Fallback:**
>    - While awaiting Production Key approval (`NEXT_PUBLIC_DEMO_MODE=true`), or if `RIOT_API_KEY` is missing or expired (`401`/`403`), the app silently serves preloaded public showcase datasets—ensuring zero unauthorized Dev/Personal key traffic and zero broken views while Riot reviews the application.

---

## 5. Policy Compliance — 100% Free, Not a Gambling / Betting Site (Copy-Paste Ready)

> **SoloQ Race is a 100% free community tool and is strictly NOT a gambling, betting, or wagering application:**
>
> - **Completely Free — Zero Money, Entry Fees, or Prizes:** There are no paid subscriptions, entry fees, deposits, real-money wagers, virtual currencies, odds, payouts, or cash prize pools of any kind.
> - **Purely Social SoloQ Climbing Tracker:** Users do not bet on match outcomes or draft rosters for financial return. SoloQ Race functions strictly as a SoloQ LP and W/L progression leaderboard for friend groups tracking their ranked climb together.
> - **Explicit Policy Enforcement in Terms of Service:** Our public Terms of Service (`/terms`) explicitly prohibit using the platform for gambling, betting, raffles, or any form of real-money wagering in accordance with Riot Games API policies.
> - **No Competitive Unfair Advantage:** SoloQ Race only displays post-game historical SoloQ rank snapshots and recent match summaries. It does not inspect live games (`spectator-v5`), does not interfere with Champion Select, does not claim to predict MMR, and provides no in-game overlays or real-time advantages.
> - **Brand & Legal Compliance:** Every page includes the official Riot Games Legal Jibber Jabber disclaimer for **SoloQ Race** in the global footer, along with public `/terms` and `/privacy` pages.

---

## 6. Reviewer Walkthrough (Optional "Additional Notes" Field)

> Note: SoloQ Race includes a bilingual **EN / ES** interface with automatic `Accept-Language` detection (English-locale reviewers automatically see English) plus a manual `ES | EN` toggle in the top bar.
>
> **How to test without creating an account:**
> 1. Visit the homepage (`/`) — view the live **Featured Race** podium, **Top Climbers**, instant search (by room name or participant Riot ID), and sorting (**Most visited**, **Newest**, **Most players**). Click **"SoloQ Challenge 2026"** (or go directly to `/lobbies/demo-soloq-challenge`).
> 2. Inspect the Top 3 Podium, 1-click **Share / Discord** summary buttons, and the **Progress** chart with its fixed top readout bar and vertical crosshair across its 3 views (**LP Gained**, **W/L Net**, **Real ELO**).
> 3. Check the cached refresh indicator and room cooldown policy.
> 4. Click any summoner row in the leaderboard to expand their **individual LP progression chart**, average KDA/CS stats, and **5 recent matches** (champions, items, and 5v5 team rosters).
> 5. Test `/lobbies`, `/lobbies/new`, `/join/soloq26x`, `/terms`, `/privacy`, and `/riot.txt` — all accessible without login or Magic Link barriers (while write actions require Magic Link authentication or an active creator invite code).
