/**
 * Centralized catalog of supported Riot Games League of Legends platforms & routing clusters.
 *
 * Critical Riot API routing rules:
 * - account-v1 ONLY exists on `americas`, `europe`, and `asia` (NEVER `sea`).
 *   SEA platforms (oc1, sg2, tw2, vn2) MUST route account-v1 to `asia`.
 * - match-v5 exists on `americas`, `europe`, `asia`, and `sea`.
 *   SEA platforms (oc1, sg2, tw2, vn2) route match-v5 to `sea`; kr and jp1 route to `asia`.
 * - summoner-v4 & league-v4 use the exact platform host (la2, na1, euw1, etc.).
 */

export type RiotPlatform =
  | 'la2'
  | 'la1'
  | 'na1'
  | 'br1'
  | 'euw1'
  | 'eun1'
  | 'tr1'
  | 'ru'
  | 'kr'
  | 'jp1'
  | 'oc1'
  | 'sg2'
  | 'tw2'
  | 'vn2';

export type AccountCluster = 'americas' | 'europe' | 'asia';
export type MatchCluster = 'americas' | 'europe' | 'asia' | 'sea';

export interface RiotPlatformConfig {
  platform: RiotPlatform;
  code: string;
  label: string;
  shortLabel: string;
  accountCluster: AccountCluster;
  matchCluster: MatchCluster;
  opggSlug: string;
  uggSlug: string;
}

export const DEFAULT_RIOT_PLATFORM: RiotPlatform = 'la2';

export const RIOT_PLATFORMS: readonly RiotPlatformConfig[] = [
  {
    platform: 'la2',
    code: 'LAS',
    label: 'LAS · Latinoamérica Sur (LA2)',
    shortLabel: 'LAS · LA2',
    accountCluster: 'americas',
    matchCluster: 'americas',
    opggSlug: 'las',
    uggSlug: 'la2',
  },
  {
    platform: 'la1',
    code: 'LAN',
    label: 'LAN · Latinoamérica Norte (LA1)',
    shortLabel: 'LAN · LA1',
    accountCluster: 'americas',
    matchCluster: 'americas',
    opggSlug: 'lan',
    uggSlug: 'la1',
  },
  {
    platform: 'na1',
    code: 'NA',
    label: 'NA · Norteamérica (NA1)',
    shortLabel: 'NA · NA1',
    accountCluster: 'americas',
    matchCluster: 'americas',
    opggSlug: 'na',
    uggSlug: 'na1',
  },
  {
    platform: 'br1',
    code: 'BR',
    label: 'BR · Brasil (BR1)',
    shortLabel: 'BR · BR1',
    accountCluster: 'americas',
    matchCluster: 'americas',
    opggSlug: 'br',
    uggSlug: 'br1',
  },
  {
    platform: 'euw1',
    code: 'EUW',
    label: 'EUW · Europa Oeste (EUW1)',
    shortLabel: 'EUW · EUW1',
    accountCluster: 'europe',
    matchCluster: 'europe',
    opggSlug: 'euw',
    uggSlug: 'euw1',
  },
  {
    platform: 'eun1',
    code: 'EUNE',
    label: 'EUNE · Europa Nórdica y Este (EUN1)',
    shortLabel: 'EUNE · EUN1',
    accountCluster: 'europe',
    matchCluster: 'europe',
    opggSlug: 'eune',
    uggSlug: 'eun1',
  },
  {
    platform: 'tr1',
    code: 'TR',
    label: 'TR · Turquía (TR1)',
    shortLabel: 'TR · TR1',
    accountCluster: 'europe',
    matchCluster: 'europe',
    opggSlug: 'tr',
    uggSlug: 'tr1',
  },
  {
    platform: 'ru',
    code: 'RU',
    label: 'RU · Rusia (RU)',
    shortLabel: 'RU · RU',
    accountCluster: 'europe',
    matchCluster: 'europe',
    opggSlug: 'ru',
    uggSlug: 'ru',
  },
  {
    platform: 'kr',
    code: 'KR',
    label: 'KR · Corea (KR)',
    shortLabel: 'KR · KR',
    accountCluster: 'asia',
    matchCluster: 'asia',
    opggSlug: 'kr',
    uggSlug: 'kr',
  },
  {
    platform: 'jp1',
    code: 'JP',
    label: 'JP · Japón (JP1)',
    shortLabel: 'JP · JP1',
    accountCluster: 'asia',
    matchCluster: 'asia',
    opggSlug: 'jp',
    uggSlug: 'jp1',
  },
  {
    platform: 'oc1',
    code: 'OCE',
    label: 'OCE · Oceanía (OC1)',
    shortLabel: 'OCE · OC1',
    accountCluster: 'asia',
    matchCluster: 'sea',
    opggSlug: 'oce',
    uggSlug: 'oc1',
  },
  {
    platform: 'sg2',
    code: 'SG',
    label: 'SEA / SG · Sudeste Asiático (SG2)',
    shortLabel: 'SEA · SG2',
    accountCluster: 'asia',
    matchCluster: 'sea',
    opggSlug: 'sg',
    uggSlug: 'sg2',
  },
  {
    platform: 'tw2',
    code: 'TW',
    label: 'TW · Taiwán (TW2)',
    shortLabel: 'TW · TW2',
    accountCluster: 'asia',
    matchCluster: 'sea',
    opggSlug: 'tw',
    uggSlug: 'tw2',
  },
  {
    platform: 'vn2',
    code: 'VN',
    label: 'VN · Vietnam (VN2)',
    shortLabel: 'VN · VN2',
    accountCluster: 'asia',
    matchCluster: 'sea',
    opggSlug: 'vn',
    uggSlug: 'vn2',
  },
] as const;

export const RIOT_PLATFORM_MAP: Record<RiotPlatform, RiotPlatformConfig> = Object.fromEntries(
  RIOT_PLATFORMS.map((cfg) => [cfg.platform, cfg]),
) as Record<RiotPlatform, RiotPlatformConfig>;

const PLATFORM_ALIASES: Record<string, RiotPlatform> = {
  // Americas
  LA2: 'la2',
  LAS: 'la2',
  LA1: 'la1',
  LAN: 'la1',
  NA1: 'na1',
  NA: 'na1',
  BR1: 'br1',
  BR: 'br1',
  // Europe
  EUW1: 'euw1',
  EUW: 'euw1',
  EUN1: 'eun1',
  EUNE: 'eun1',
  TR1: 'tr1',
  TR: 'tr1',
  RU: 'ru',
  // Asia
  KR: 'kr',
  KR1: 'kr',
  JP1: 'jp1',
  JP: 'jp1',
  // SEA (account-v1 -> asia, match-v5 -> sea)
  OC1: 'oc1',
  OCE: 'oc1',
  SG2: 'sg2',
  SG: 'sg2',
  SEA: 'sg2',
  PH2: 'sg2',
  TH2: 'sg2',
  TW2: 'tw2',
  TW: 'tw2',
  VN2: 'vn2',
  VN: 'vn2',
};

export const VALID_ACCOUNT_CLUSTERS = new Set<AccountCluster>(['americas', 'europe', 'asia']);
export const VALID_MATCH_CLUSTERS = new Set<MatchCluster>(['americas', 'europe', 'asia', 'sea']);

export function isValidPlatform(value: string | null | undefined): value is RiotPlatform {
  if (!value) return false;
  return Object.prototype.hasOwnProperty.call(RIOT_PLATFORM_MAP, value.trim().toLowerCase());
}

/**
 * Parses an explicit platform code or friendly alias (e.g. "la2", "LAS", "EUW", "OCE").
 * Returns null if the input does not match a known platform.
 */
export function parsePlatformAlias(input: string | null | undefined): RiotPlatform | null {
  if (!input) return null;
  const cleaned = input.trim().toUpperCase();
  if (!cleaned) return null;
  return PLATFORM_ALIASES[cleaned] ?? null;
}

/**
 * Always returns a valid RiotPlatform, falling back to DEFAULT_RIOT_PLATFORM ('la2').
 */
export function normalizePlatform(
  input: string | null | undefined,
  fallback: RiotPlatform = DEFAULT_RIOT_PLATFORM,
): RiotPlatform {
  return parsePlatformAlias(input) ?? fallback;
}

/**
 * Legacy fallback ONLY when players.platform is missing (null) in older DB rows.
 * Uses strict exact-code matching (NEVER loose `.includes('VN')`) so custom tags
 * like `#RVN` or `#Lion` cannot accidentally route to SEA or invalid endpoints.
 */
export function inferPlatformFromTag(
  tagLine: string | null | undefined,
  fallback: RiotPlatform = DEFAULT_RIOT_PLATFORM,
): RiotPlatform {
  if (!tagLine) return fallback;
  const normalized = tagLine.trim().replace(/^#/, '').toUpperCase();
  return PLATFORM_ALIASES[normalized] ?? fallback;
}

export function getPlatformConfig(platform: string | null | undefined): RiotPlatformConfig {
  const safe = normalizePlatform(platform);
  return RIOT_PLATFORM_MAP[safe];
}

export function getAccountClusterForPlatform(platform: string | null | undefined): AccountCluster {
  return getPlatformConfig(platform).accountCluster;
}

export function getMatchClusterForPlatform(platform: string | null | undefined): MatchCluster {
  return getPlatformConfig(platform).matchCluster;
}

export function getOpGgProfileUrl(
  platform: string | null | undefined,
  gameName: string,
  tagLine: string,
): string {
  const cfg = getPlatformConfig(platform);
  return `https://www.op.gg/summoners/${cfg.opggSlug}/${encodeURIComponent(gameName)}-${encodeURIComponent(tagLine)}`;
}

export function getUGgProfileUrl(
  platform: string | null | undefined,
  gameName: string,
  tagLine: string,
): string {
  const cfg = getPlatformConfig(platform);
  return `https://u.gg/lol/profile/${cfg.uggSlug}/${encodeURIComponent(gameName)}-${encodeURIComponent(tagLine)}/overview`;
}
