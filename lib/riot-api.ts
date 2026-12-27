/**
 * Riot Games API Implementation
 * Flow: Account-V1 (PUUID) -> Summoner-V4 (Profile Icon) -> League-V4 (Rank Info) -> Match-V5 (On-demand)
 *
 * Hardening:
 * - Safe defaults (?? 0, ?? '', ?? [], ?? false) for all Riot DTOs because Riot omits zero/empty fields.
 * - Shared per-host HTTP 429 circuit-breaker honoring Retry-After and X-Rate-Limit-Type
 *   (underlying service 429s without X-Rate-Limit-Type pause conservatively without aggressive retries).
 * - Seamless automatic Demo/Fallback mode when RIOT_API_KEY is missing, expired (401/403),
 *   or NEXT_PUBLIC_DEMO_MODE=true.
 */

import {
  type DemoModeReason,
  getDemoModeInfo,
  hasConfiguredRiotApiKey,
  markRiotApiKeyInvalid,
  shouldUseRiotDemoFallback,
} from '@/lib/demo-mode';
import { getDemoPlayerFullData, getDemoPlayerMatches } from '@/lib/demo-data';

const MAX_429_RETRIES = 3;
const BASE_BACKOFF_MS = 1000;
const MAX_RETRY_WAIT_MS = 15000;
const UNDERLYING_SERVICE_COOLDOWN_MS = 10000;
const REQUEST_TIMEOUT_MS = 10000;

// Shared per-host rate-limit pause map (e.g. americas.api.riotgames.com, la2.api.riotgames.com)
const hostRateLimitedUntil = new Map<string, number>();

export function resetHostRateLimits(): void {
  hostRateLimitedUntil.clear();
}

export function getHostRateLimitRemainingMs(host: string, nowMs: number = Date.now()): number {
  const until = hostRateLimitedUntil.get(host);
  if (!until) return 0;
  const remaining = until - nowMs;
  if (remaining <= 0) {
    hostRateLimitedUntil.delete(host);
    return 0;
  }
  return remaining;
}

function recordHostRateLimit(host: string, waitMs: number, nowMs: number = Date.now()): void {
  const target = nowMs + Math.max(1000, waitMs);
  const existing = hostRateLimitedUntil.get(host) ?? 0;
  if (target > existing) {
    hostRateLimitedUntil.set(host, target);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Parses an HTTP Retry-After header (delta-seconds or HTTP-date) into milliseconds.
 */
export function parseRetryAfterMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;

  const seconds = Number(trimmed);
  if (!Number.isNaN(seconds) && Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }

  const targetTimestamp = Date.parse(trimmed);
  if (!Number.isNaN(targetTimestamp)) {
    return Math.max(0, targetTimestamp - Date.now());
  }

  return undefined;
}

/**
 * Computes the wait delay before retrying after HTTP 429.
 * Always respects Retry-After as a minimum wait floor while applying exponential backoff.
 */
export function computeBackoffDelayMs(attempt: number, retryAfterMs?: number): number {
  const jitterMs = Math.floor(Math.random() * 250);
  const exponentialMs = BASE_BACKOFF_MS * Math.pow(2, attempt) + jitterMs;
  if (retryAfterMs !== undefined) {
    return Math.max(retryAfterMs, exponentialMs);
  }
  return exponentialMs;
}

function getRiotApiKey(): string {
  const key = process.env.RIOT_API_KEY;
  if (!key || !hasConfiguredRiotApiKey()) {
    throw new RiotApiError('RIOT_API_KEY is not defined in environment variables.', 500);
  }
  return key.trim();
}

export class RiotApiError extends Error {
  status?: number;
  retryAfter?: number;
  rateLimitType?: string | null;

  constructor(message: string, status?: number, retryAfter?: number, rateLimitType?: string | null) {
    super(message);
    this.name = 'RiotApiError';
    this.status = status;
    this.retryAfter = retryAfter;
    this.rateLimitType = rateLimitType;
  }
}

export interface LeagueInfo {
  game_name: string;
  tag_line: string;
  puuid: string;
  tier: string;
  division: string;
  lp: number;
  wins: number;
  losses: number;
  winrate: number;
  current_absolute_lp: number;
  profile_icon_id: number;
}

// Riot APIs omit fields that are 0, empty string, empty array, or null.
// Keep DTO properties optional and always normalize when reading.
interface RiotAccount {
  puuid?: string;
  gameName?: string;
  tagLine?: string;
}

interface RiotSummoner {
  profileIconId?: number;
}

interface RiotLeagueEntry {
  queueType?: string;
  tier?: string;
  rank?: string;
  leaguePoints?: number;
  wins?: number;
  losses?: number;
}

interface RiotMatchParticipant {
  puuid?: string;
  kills?: number;
  deaths?: number;
  assists?: number;
  totalMinionsKilled?: number;
  neutralMinionsKilled?: number;
  win?: boolean;
  championName?: string;
  item0?: number;
  item1?: number;
  item2?: number;
  item3?: number;
  item4?: number;
  item5?: number;
  item6?: number;
  riotIdGameName?: string;
  summonerName?: string;
  riotIdTagline?: string;
}

interface RiotMatchDetail {
  info?: {
    gameMode?: string;
    gameCreation?: number;
    gameDuration?: number;
    participants?: RiotMatchParticipant[];
  };
}

/**
 * Normaliza el rango a un valor numérico lineal para comparaciones.
 */
export function calculateAbsoluteLP(tier: string, division: string, lp: number): number {
  const safeLp = typeof lp === 'number' && Number.isFinite(lp) ? lp : 0;
  const tierValues: Record<string, number> = {
    'IRON': 0,
    'BRONZE': 400,
    'SILVER': 800,
    'GOLD': 1200,
    'PLATINUM': 1600,
    'EMERALD': 2000,
    'DIAMOND': 2400,
    'MASTER': 2800,
    'GRANDMASTER': 2800,
    'CHALLENGER': 2800,
  };

  const divisionValues: Record<string, number> = {
    'IV': 0,
    'III': 100,
    'II': 200,
    'I': 300,
  };

  const normalizedTier = (tier || '').toUpperCase();
  const baseTier = tierValues[normalizedTier] || 0;

  // Master+ no tienen divisiones en la API de la misma forma (siempre suelen devolver I o vacio)
  if (['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(normalizedTier)) {
    return baseTier + safeLp;
  }

  const baseDivision = divisionValues[(division || '').toUpperCase()] || 0;
  return baseTier + baseDivision + safeLp;
}

async function riotFetch<T>(url: string): Promise<T> {
  const apiKey = getRiotApiKey();
  const host = new URL(url).host;

  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt++) {
    // Check shared per-host circuit-breaker before making any outgoing call
    const pausedMs = getHostRateLimitRemainingMs(host);
    if (pausedMs > 0) {
      const pausedSeconds = Math.ceil(pausedMs / 1000);
      if (pausedMs > MAX_RETRY_WAIT_MS || attempt === MAX_429_RETRIES) {
        throw new RiotApiError('RateLimit', 429, pausedSeconds);
      }
      console.warn(
        `[Riot API] Host ${host} is rate-limit paused. Waiting ${pausedMs}ms before sending request.`,
      );
      await sleep(pausedMs);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        headers: {
          'X-Riot-Token': apiKey,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const retryAfterHeader = response.headers.get('Retry-After');
        const rateLimitType = response.headers.get('X-Rate-Limit-Type');
        const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
        const retryAfterSeconds =
          retryAfterMs !== undefined ? Math.ceil(retryAfterMs / 1000) : undefined;

        if (response.status === 429) {
          // Per Riot docs: when X-Rate-Limit-Type is absent, the 429 came from an underlying
          // backend service rather than edge infrastructure. Pause this host conservatively
          // and do NOT hammer it with aggressive retries.
          if (!rateLimitType) {
            const pauseMs = retryAfterMs ?? UNDERLYING_SERVICE_COOLDOWN_MS;
            recordHostRateLimit(host, pauseMs);
            console.warn(
              `[Riot API] Underlying service HTTP 429 on ${host} (no X-Rate-Limit-Type). Pausing host for ${pauseMs}ms without retrying.`,
            );
            throw new RiotApiError('RateLimit', 429, Math.ceil(pauseMs / 1000), null);
          }

          const delayMs = computeBackoffDelayMs(attempt, retryAfterMs);
          recordHostRateLimit(host, retryAfterMs ?? delayMs);

          if (attempt < MAX_429_RETRIES) {
            // Strictly respect Retry-After: never retry earlier than requested,
            // and abort immediately if Riot asks us to wait longer than our serverless budget.
            if (retryAfterMs !== undefined && retryAfterMs > MAX_RETRY_WAIT_MS) {
              throw new RiotApiError('RateLimit', 429, retryAfterSeconds, rateLimitType);
            }

            console.warn(
              `[Riot API] HTTP 429 (${rateLimitType}) on ${host}. Backing off ${delayMs}ms before retry ${attempt + 1}/${MAX_429_RETRIES} (Retry-After: ${retryAfterHeader ?? 'none'}).`,
            );
            await sleep(delayMs);
            continue;
          }

          throw new RiotApiError('RateLimit', 429, retryAfterSeconds, rateLimitType);
        }

        if (response.status === 400) {
          throw new RiotApiError('BadRequest', 400);
        }
        if (response.status === 401 || response.status === 403) {
          markRiotApiKeyInvalid(response.status);
          throw new RiotApiError('Forbidden: API Key might be expired or invalid', response.status);
        }
        if (response.status === 404) {
          throw new RiotApiError('NotFound', 404);
        }
        if (response.status >= 500) {
          throw new RiotApiError('RiotServerError', response.status);
        }
        throw new RiotApiError(`Riot API Error: ${response.status}`, response.status);
      }

      try {
        return (await response.json()) as T;
      } catch {
        throw new RiotApiError('Invalid JSON response from Riot API', response.status);
      }
    } catch (error: unknown) {
      clearTimeout(timeoutId);
      if (error instanceof RiotApiError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new RiotApiError('Timeout: Riot API request took too long', 408);
      }
      const message = error instanceof Error ? error.message : 'Unknown network error';
      throw new RiotApiError(message);
    }
  }

  throw new RiotApiError('RateLimit', 429);
}

export function getRouteByTag(tagLine: string): { region: string; platform: string } {
  const tag = (tagLine || '').toUpperCase().trim();

  // Default to LAS
  let region = 'americas';
  let platform = 'la2';

  if (['EUW', 'EUW1', 'EUNE', 'EUN1', 'TR', 'RU'].some(t => tag.includes(t))) {
    region = 'europe';
    platform = tag.includes('EUN') ? 'eun1' : tag.includes('TR') ? 'tr1' : tag.includes('RU') ? 'ru' : 'euw1';
  } else if (['KR', 'KR1', 'JP', 'JP1'].some(t => tag.includes(t))) {
    region = 'asia';
    platform = tag.includes('JP') ? 'jp1' : 'kr';
  } else if (['NA', 'NA1', 'LAN', 'LA1', 'LAS', 'LA2', 'BR', 'BR1'].some(t => tag.includes(t))) {
    region = 'americas';
    if (tag.includes('NA')) platform = 'na1';
    else if (tag.includes('LAN') || tag.includes('LA1')) platform = 'la1';
    else if (tag.includes('LAS') || tag.includes('LA2')) platform = 'la2';
    else if (tag.includes('BR')) platform = 'br1';
  } else if (['OCE', 'OC1', 'PH', 'SG', 'TH', 'TW', 'VN'].some(t => tag.includes(t))) {
    region = 'sea';
    if (tag.includes('OCE') || tag.includes('OC1')) platform = 'oc1';
    else if (tag.includes('PH')) platform = 'ph2';
    else if (tag.includes('SG')) platform = 'sg2';
    else if (tag.includes('TH')) platform = 'th2';
    else if (tag.includes('TW')) platform = 'tw2';
    else if (tag.includes('VN')) platform = 'vn2';
  }

  return { region, platform };
}

export async function getPlayerFullData(gameName: string, tagLine: string): Promise<LeagueInfo> {
  if (shouldUseRiotDemoFallback()) {
    return getDemoPlayerFullData(gameName, tagLine);
  }

  const { region, platform } = getRouteByTag(tagLine);
  try {
    // Paso 1: Account-V1 (Obtener PUUID)
    const accountUrl = `https://${region}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
    const accountData = await riotFetch<RiotAccount>(accountUrl);
    const puuid = accountData?.puuid ?? '';
    if (!puuid) {
      throw new RiotApiError('NotFound', 404);
    }

    const resolvedGameName = accountData?.gameName ?? gameName.trim();
    const resolvedTagLine = accountData?.tagLine ?? tagLine.trim();

    // Paso 2: Summoner-V4 (Obtener Profile Icon)
    const summonerUrl = `https://${platform}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${puuid}`;
    const summonerData = await riotFetch<RiotSummoner>(summonerUrl);
    const profileIconId = summonerData?.profileIconId ?? 0;

    // Paso 3: League-V4 (Obtener info de SoloQ por PUUID)
    const leagueUrl = `https://${platform}.api.riotgames.com/lol/league/v4/entries/by-puuid/${puuid}`;
    const rawLeagueEntries = await riotFetch<RiotLeagueEntry[]>(leagueUrl);
    const leagueEntries = Array.isArray(rawLeagueEntries) ? rawLeagueEntries : [];

    // Buscar SoloQ (RANKED_SOLO_5x5)
    const soloQ = leagueEntries.find((entry) => entry?.queueType === 'RANKED_SOLO_5x5');

    if (!soloQ) {
      return {
        game_name: resolvedGameName,
        tag_line: resolvedTagLine,
        puuid,
        tier: 'UNRANKED',
        division: '',
        lp: 0,
        wins: 0,
        losses: 0,
        winrate: 0,
        current_absolute_lp: 0,
        profile_icon_id: profileIconId,
      };
    }

    const tier = soloQ.tier ?? 'UNRANKED';
    const division = soloQ.rank ?? '';
    const lp = soloQ.leaguePoints ?? 0;
    const wins = soloQ.wins ?? 0;
    const losses = soloQ.losses ?? 0;
    const winrate = wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0;
    const absLp = calculateAbsoluteLP(tier, division, lp);

    return {
      game_name: resolvedGameName,
      tag_line: resolvedTagLine,
      puuid,
      tier,
      division,
      lp,
      wins,
      losses,
      winrate,
      current_absolute_lp: absLp,
      profile_icon_id: profileIconId,
    };
  } catch (error: unknown) {
    if (error instanceof RiotApiError && (error.status === 401 || error.status === 403)) {
      markRiotApiKeyInvalid(error.status);
      return getDemoPlayerFullData(gameName, tagLine);
    }
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[Riot API] Error fetching data for ${gameName}#${tagLine}:`, message);
    throw error;
  }
}

export interface ParticipantMatchInfo {
  gameName: string;
  tagLine: string;
  championName: string;
  puuid: string;
  isCurrent: boolean;
}

export interface MatchInfo {
  matchId: string;
  win: boolean;
  championName: string;
  kills: number;
  deaths: number;
  assists: number;
  kda: string;
  gameMode: string;
  gameCreation: number;
  gameDuration: number; // en segundos
  cs: number;
  items: number[];
  participants: ParticipantMatchInfo[];
}

export interface PlayerMatchesResult {
  matches: MatchInfo[];
  isDemo: boolean;
  reason: DemoModeReason;
}

export async function getPlayerRecentMatchesWithMeta(
  puuid: string,
  tagLine: string = 'LAS',
): Promise<PlayerMatchesResult> {
  if (puuid.startsWith('demo-') || shouldUseRiotDemoFallback()) {
    const info = getDemoModeInfo();
    return {
      matches: getDemoPlayerMatches(puuid, tagLine),
      isDemo: true,
      reason: puuid.startsWith('demo-') ? (info.reason ?? 'demo_lobby') : info.reason,
    };
  }

  const { region } = getRouteByTag(tagLine);
  try {
    // Obtener los últimos 5 IDs de partidas
    const matchesUrl = `https://${region}.api.riotgames.com/lol/match/v5/matches/by-puuid/${puuid}/ids?start=0&count=5`;
    const rawMatchIds = await riotFetch<string[]>(matchesUrl);
    const matchIds = Array.isArray(rawMatchIds) ? rawMatchIds : [];

    const results: MatchInfo[] = [];

    // Consultar detalles secuencialmente para respetar los límites de ráfaga de Riot
    for (const matchId of matchIds) {
      try {
        const detailUrl = `https://${region}.api.riotgames.com/lol/match/v5/matches/${matchId}`;
        const matchDetail = await riotFetch<RiotMatchDetail>(detailUrl);
        const info = matchDetail?.info;
        const rawParticipants = Array.isArray(info?.participants) ? info.participants : [];

        const participant = rawParticipants.find((p) => p?.puuid === puuid);
        if (!participant) continue;

        const kills = participant.kills ?? 0;
        const deaths = participant.deaths ?? 0;
        const assists = participant.assists ?? 0;
        const kda = deaths === 0 ? 'Perfect' : ((kills + assists) / deaths).toFixed(2);

        const cs = (participant.totalMinionsKilled ?? 0) + (participant.neutralMinionsKilled ?? 0);
        const items = [
          participant.item0 ?? 0,
          participant.item1 ?? 0,
          participant.item2 ?? 0,
          participant.item3 ?? 0,
          participant.item4 ?? 0,
          participant.item5 ?? 0,
          participant.item6 ?? 0,
        ];

        const participants: ParticipantMatchInfo[] = rawParticipants.map((p) => ({
          gameName: p?.riotIdGameName || p?.summonerName || '',
          tagLine: p?.riotIdTagline || '',
          championName: p?.championName || 'Aatrox',
          puuid: p?.puuid || '',
          isCurrent: p?.puuid === puuid,
        }));

        results.push({
          matchId,
          win: Boolean(participant.win),
          championName: participant.championName || 'Aatrox',
          kills,
          deaths,
          assists,
          kda,
          gameMode: info?.gameMode || 'CLASSIC',
          gameCreation: info?.gameCreation ?? 0,
          gameDuration: info?.gameDuration ?? 0,
          cs,
          items,
          participants,
        });
      } catch (err: unknown) {
        if (err instanceof RiotApiError && (err.status === 401 || err.status === 403)) {
          markRiotApiKeyInvalid(err.status);
          return {
            matches: getDemoPlayerMatches(puuid, tagLine),
            isDemo: true,
            reason: 'invalid_api_key',
          };
        }
        if (err instanceof RiotApiError && err.status === 429) {
          // Stop requesting more match details if rate limited
          break;
        }
        const errMsg = err instanceof Error ? err.message : 'Unknown error';
        console.error(`Error fetching match detail for ${matchId}:`, errMsg);
      }
    }

    return { matches: results, isDemo: false, reason: null };
  } catch (error: unknown) {
    if (error instanceof RiotApiError && (error.status === 401 || error.status === 403)) {
      markRiotApiKeyInvalid(error.status);
      return {
        matches: getDemoPlayerMatches(puuid, tagLine),
        isDemo: true,
        reason: 'invalid_api_key',
      };
    }
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`[Riot API] Error fetching matches for ${puuid}:`, message);
    return { matches: [], isDemo: false, reason: null };
  }
}

export async function getPlayerRecentMatches(
  puuid: string,
  tagLine: string = 'LAS',
): Promise<MatchInfo[]> {
  const { matches } = await getPlayerRecentMatchesWithMeta(puuid, tagLine);
  return matches;
}
