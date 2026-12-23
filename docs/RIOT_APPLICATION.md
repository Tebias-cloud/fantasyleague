# Riot Games Production API Key — Application Package

This document contains copy-paste-ready technical answers for the **Riot Developer Portal** Production API Key application for **Fantasy League** (LoL Standings & LP Progression Tracker).

---

## Pre-Submission Checklist

Before clicking **Submit** on https://developer.riotgames.com/:

- [ ] Deploy the app to Vercel and confirm HTTPS works on your custom or `.vercel.app` domain.
- [ ] Replace `public/riot.txt` with the exact verification token generated in the Riot Developer Portal and verify `https://<YOUR_DOMAIN>/riot.txt` returns HTTP `200` with plain text.
- [ ] Confirm public unauthenticated access to:
  - `https://<YOUR_DOMAIN>/` (Landing page)
  - `https://<YOUR_DOMAIN>/lobbies` (Public lobby directory)
  - `https://<YOUR_DOMAIN>/lobbies/demo-soloq-challenge` (Complete public showcase lobby with rankings, ELO chart, and match history)
  - `https://<YOUR_DOMAIN>/terms` (Terms of Service)
  - `https://<YOUR_DOMAIN>/privacy` (Privacy Policy)
- [ ] Confirm the global footer displays the verbatim Riot Games Legal Jibber Jabber disclaimer on every page.

---

## 1. Basic Application Details (Template)

- **Product Name:** `Fantasy League` (or `LoL Fantasy League`)
- **Product URL:** `https://<YOUR_DOMAIN>`
- **Public Reviewer Demo URL:** `https://<YOUR_DOMAIN>/lobbies/demo-soloq-challenge`
- **Terms of Service URL:** `https://<YOUR_DOMAIN>/terms`
- **Privacy Policy URL:** `https://<YOUR_DOMAIN>/privacy`
- **Domain Verification File:** `https://<YOUR_DOMAIN>/riot.txt`
- **Game:** League of Legends
- **Regions Supported:** Americas (`NA1`, `LA1`, `LA2`, `BR1`), Europe (`EUW1`, `EUN1`, `TR1`, `RU`), Asia (`KR`, `JP1`), and SEA (`OC1`, `PH2`, `SG2`, `TH2`, `TW2`, `VN2`).

---

## 2. Product Description (Copy-Paste Ready)

> **Fantasy League** is a free, community-focused web application for League of Legends players who want to organize friendly SoloQ LP climbing challenges with their friends.
>
> A lobby creator sets a challenge name, start/end dates, and a list of public Riot IDs (`GameName#TAG`). Fantasy League records each participant's baseline SoloQ rank and tracks their League Points (LP) delta, win rate, rank tier progression, and recent match summaries over the duration of the challenge.
>
> All leaderboards, interactive ELO progression charts (with tier, division, and time-window filters), and expandable player statistics are publicly browsable without requiring login. Authentication (passwordless Magic Link via Supabase Auth) is only required to create or manage a lobby so that write operations and Riot API refresh triggers are restricted exclusively to authenticated lobby owners.
>
> Fantasy League never requests Riot Games passwords or private account credentials, does not interact with the League client, and provides strictly post-game historical progress tracking.

---

## 3. Riot Games API Endpoints & Data Flow (Copy-Paste Ready)

> Fantasy League executes **all Riot Games API calls exclusively server-side** (Next.js Server Actions using the `RIOT_API_KEY` environment variable, never exposed to the browser) and persists results in a Supabase PostgreSQL database with Row Level Security (RLS).
>
> ### Endpoints Used & Exact Flow
>
> 1. **`account-v1` — `GET /riot/account/v1/accounts/by-riot-id/{gameName}/{tagLine}`**
>    - **Regional cluster routing:** `americas`, `europe`, `asia`, or `sea` derived from the player's tag/server.
>    - **Purpose:** Resolves a user-supplied Riot ID (`GameName#TAG`) to the player's canonical `puuid`, `gameName`, and `tagLine` when adding a player to a lobby or refreshing lobby metadata.
>
> 2. **`summoner-v4` — `GET /lol/summoner/v4/summoners/by-puuid/{puuid}`**
>    - **Platform routing:** `na1`, `la1`, `la2`, `br1`, `euw1`, `eun1`, `tr1`, `ru`, `kr`, `jp1`, `oc1`, `ph2`, `sg2`, `th2`, `tw2`, `vn2`.
>    - **Purpose:** Retrieves `profileIconId` so the player's official summoner avatar can be rendered via Riot's static Data Dragon CDN.
>
> 3. **`league-v4` — `GET /lol/league/v4/entries/by-puuid/{puuid}`**
>    - **Platform routing:** Same platform host as `summoner-v4`.
>    - **Purpose:** Reads the player's `RANKED_SOLO_5x5` entry (`tier`, `rank`, `leaguePoints`, `wins`, `losses`) to calculate normalized absolute LP, record immutable time-series snapshots in `player_snapshots`, and render LP delta rankings and ELO charts. Players without a SoloQ placement are gracefully stored as `UNRANKED`.
>
> 4. **`match-v5` — `GET /lol/match/v5/matches/by-puuid/{puuid}/ids?start=0&count=5` & `GET /lol/match/v5/matches/{matchId}`**
>    - **Regional cluster routing:** Same cluster host as `account-v1`.
>    - **Purpose:** Triggered **strictly on-demand** only when a visitor explicitly expands a player row to inspect their last 5 recent games (champion played, win/loss, KDA, CS/min, item build via Data Dragon, duration, and 5v5 participant roster). Responses are cached server-side to prevent repeat requests.
>
> ### Architecture Diagram (Read vs. Write Separation)
>
> - **Page Views (`/`, `/lobbies`, `/lobbies/[id]`):** Read **100% from Supabase PostgreSQL snapshots** (or curated demo data in demo mode). Loading or reloading any page makes **zero** Riot API requests.
> - **Write / Sync Path (Owner-Only):** Only an authenticated lobby owner can add a player (`addPlayerToLobby`) or trigger a lobby refresh (`refreshLobbyPlayers`), gated by authentication, ownership verification, and server-enforced per-lobby cooldowns.

---

## 4. Rate Limit Protection & Caching Strategy (Copy-Paste Ready)

> Fantasy League is explicitly engineered as a **cache-first architecture** to protect Riot Games API quotas and strictly comply with rate-limit headers:
>
> 1. **Zero Riot API Calls on Page Loads:**
>    - `/`, `/lobbies`, and `/lobbies/[id]` read exclusively from Supabase PostgreSQL (`lobbies`, `players`, `lobby_players`, `player_snapshots`) or local demo datasets. Page reloads and high visitor traffic never generate Riot API calls.
>
> 2. **Server-Enforced Per-Lobby Refresh Cooldown:**
>    - Every lobby enforces a persistent, server-side refresh cooldown stored in PostgreSQL (`lobbies.settings.lastRefreshedAt`, with fallback to the newest `player_snapshots.created_at`).
>    - **Default standard lobbies:** minimum **3 hours (180 minutes)** between refreshes.
>    - **Future Pro lobbies (`plan_tier = 'pro'`):** configurable down to a **15-minute** minimum.
>    - **Hard safety floor:** The server clamps any per-lobby cooldown configuration to at least **15 minutes** and uses an in-flight per-lobby lock to prevent concurrent double-click bursts.
>    - The UI clearly surfaces the cached timestamp (*"Última actualización hace X min"*) and remaining cooldown countdown across page reloads.
>
> 3. **Sequential Request Pacing:**
>    - During a lobby refresh, players are synced sequentially with a `150ms` inter-player delay instead of firing parallel bursts.
>    - On-demand `match-v5` detail requests are also executed sequentially (maximum 5 recent matches) rather than bursting 5 simultaneous requests.
>
> 4. **Automatic HTTP 429 Exponential Backoff Respecting `Retry-After`:**
>    - The centralized HTTP client (`lib/riot-api.ts`) parses both numeric delta-seconds and HTTP-date `Retry-After` headers.
>    - On HTTP `429`, it waits `Math.max(retryAfterMs, baseBackoff * 2^attempt + jitter)` for up to 3 retries, strictly honoring `Retry-After` as a minimum floor.
>    - If Riot returns a `Retry-After` exceeding our 15-second serverless timeout budget, the request aborts immediately without retrying early—ensuring we never hammer rate-limited endpoints.
>    - During multi-player lobby refreshes, encountering `401`, `403`, or an exhausted `429` immediately stops the loop for remaining players.
>
> 5. **Server-Side Match-V5 TTL Cache:**
>    - Expanded player match histories are cached server-side in a bounded TTL cache (15-minute TTL, max 500 entries) so multiple visitors expanding the same player do not trigger redundant `match-v5` calls. Cache entries for a lobby's players are invalidated only after a cooldown-approved owner refresh.
>
> 6. **Graceful Degradation / Demo Fallback:**
>    - If `RIOT_API_KEY` is missing, expired (`401`/`403`), or `NEXT_PUBLIC_DEMO_MODE=true`, the app automatically serves curated/simulated demonstration data with a visible disclosure banner so reviewers never encounter broken pages or unhandled errors.

---

## 5. Policy Compliance — Not a Gambling, Betting, or Wagering Site (Copy-Paste Ready)

> **Fantasy League is strictly NOT a gambling, betting, or wagering application:**
>
> - **No Money, Entry Fees, or Prizes:** There are no deposits, entry fees, real-money wagers, virtual currencies, odds, payouts, or cash prize pools of any kind. Creating and joining lobbies is completely free.
> - **Purely Social SoloQ Leaderboard:** Despite the colloquial name "Fantasy League" (inspired by friendly community LP climbing challenges), users do not bet on match outcomes or draft players for financial return. It functions strictly as a private/public SoloQ LP progression leaderboard for friend groups.
> - **Explicit Policy Enforcement in Terms of Service:** Our public Terms of Service (`/terms`) explicitly prohibit using the platform for gambling, betting, raffles, or any form of real-money wagering in accordance with Riot Games API policies.
> - **No Competitive Unfair Advantage:** Fantasy League only displays post-game historical SoloQ rank snapshots and recent match summaries. It does not inspect live games (`spectator-v5`), does not interfere with Champion Select, does not promote third-party MMR calculators, and does not provide real-time in-game overlays or coaching advantages.
> - **Brand & Legal Compliance:** Every page includes the official Riot Games Legal Jibber Jabber disclaimer in the global footer, along with public `/terms` and `/privacy` pages.

---

## 6. Reviewer Walkthrough (Optional "Additional Notes" Field)

> **How to test without creating an account:**
> 1. Visit the homepage (`/`) and click **"Explorar Sala Pública"** (or go directly to `/lobbies/demo-soloq-challenge`).
> 2. Inspect the multi-player **Global LP Progression Chart** with League, Division, and Timeframe filters, as well as the cached timestamp indicator (*"Última actualización hace X min"* and room cooldown badge).
> 3. Click any summoner row in the leaderboard to expand their **individual LP progression chart**, average KDA/CS stats, and **5 recent matches** (champions, items, and 5v5 team rosters).
> 4. Browse `/lobbies`, `/terms`, `/privacy`, and `/riot.txt` — all accessible without login or Magic Link barriers.
