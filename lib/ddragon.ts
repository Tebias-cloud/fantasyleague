/**
 * Riot Data Dragon (static CDN) version resolver & URL builders.
 * Static CDN requests do NOT count against Riot API rate limits.
 * Caches the latest patch version for 24h with a verified fallback.
 */

export const FALLBACK_DDRAGON_VERSION = '14.24.1';

const DDRAGON_VERSIONS_URL = 'https://ddragon.leagueoflegends.com/api/versions.json';
const VERSION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const FETCH_TIMEOUT_MS = 4000;

let cachedVersion: { value: string; expiresAt: number } | null = null;

export async function getLatestDDragonVersion(): Promise<string> {
  const now = Date.now();
  if (cachedVersion && now < cachedVersion.expiresAt) {
    return cachedVersion.value;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(DDRAGON_VERSIONS_URL, {
      signal: controller.signal,
      next: { revalidate: 86400 },
    } as RequestInit);

    clearTimeout(timeoutId);

    if (!response.ok) {
      return cachedVersion?.value ?? FALLBACK_DDRAGON_VERSION;
    }

    const versions = (await response.json()) as unknown;
    if (Array.isArray(versions) && typeof versions[0] === 'string' && versions[0].trim().length > 0) {
      const latest = versions[0].trim();
      cachedVersion = {
        value: latest,
        expiresAt: now + VERSION_CACHE_TTL_MS,
      };
      return latest;
    }

    return cachedVersion?.value ?? FALLBACK_DDRAGON_VERSION;
  } catch {
    clearTimeout(timeoutId);
    return cachedVersion?.value ?? FALLBACK_DDRAGON_VERSION;
  }
}

export function getProfileIconUrl(version: string, iconId: number | null | undefined): string {
  const safeVersion = version || FALLBACK_DDRAGON_VERSION;
  const safeIcon = typeof iconId === 'number' && Number.isFinite(iconId) && iconId >= 0 ? iconId : 0;
  return `https://ddragon.leagueoflegends.com/cdn/${safeVersion}/img/profileicon/${safeIcon}.png`;
}

export function getChampionIconUrl(version: string, championName: string): string {
  const safeVersion = version || FALLBACK_DDRAGON_VERSION;
  const safeChampion = (championName || 'Aatrox').trim() || 'Aatrox';
  return `https://ddragon.leagueoflegends.com/cdn/${safeVersion}/img/champion/${encodeURIComponent(safeChampion)}.png`;
}

export function getChampionSplashUrl(championName: string, skinNum: number = 0): string {
  const safeChampion = (championName || 'Aatrox').trim() || 'Aatrox';
  const safeSkin = Number.isInteger(skinNum) && skinNum >= 0 ? skinNum : 0;
  return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${encodeURIComponent(safeChampion)}_${safeSkin}.jpg`;
}

export function getItemIconUrl(version: string, itemId: number): string {
  const safeVersion = version || FALLBACK_DDRAGON_VERSION;
  return `https://ddragon.leagueoflegends.com/cdn/${safeVersion}/img/item/${itemId}.png`;
}
