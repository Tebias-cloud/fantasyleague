import type { PlayerMatchesResult } from '@/lib/riot-api';
import { DEFAULT_PRO_COOLDOWN_MINUTES } from '@/lib/refresh-policy';

/**
 * Server-side bounded TTL cache for Match-V5 responses.
 * Prevents repeated clicks or concurrent visitors expanding the same player
 * from triggering redundant Riot Match-V5 API calls.
 */

interface CacheEntry {
  value: PlayerMatchesResult;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 500;
const DEFAULT_MATCH_CACHE_TTL_MS = DEFAULT_PRO_COOLDOWN_MINUTES * 60 * 1000; // 15 minutes

const matchCache = new Map<string, CacheEntry>();

export function getCachedPlayerMatches(puuid: string, nowMs: number = Date.now()): PlayerMatchesResult | null {
  const entry = matchCache.get(puuid);
  if (!entry) return null;

  if (nowMs >= entry.expiresAt) {
    matchCache.delete(puuid);
    return null;
  }

  return entry.value;
}

export function setCachedPlayerMatches(
  puuid: string,
  value: PlayerMatchesResult,
  ttlMs: number = DEFAULT_MATCH_CACHE_TTL_MS,
  nowMs: number = Date.now(),
): void {
  if (matchCache.size >= MAX_CACHE_ENTRIES && !matchCache.has(puuid)) {
    // Evict oldest entry (Map preserves insertion order)
    const oldestKey = matchCache.keys().next().value;
    if (oldestKey !== undefined) {
      matchCache.delete(oldestKey);
    }
  }

  matchCache.set(puuid, {
    value,
    expiresAt: nowMs + Math.max(60_000, ttlMs),
  });
}

export function invalidatePlayerMatchCache(puuids: string[]): void {
  for (const puuid of puuids) {
    matchCache.delete(puuid);
  }
}

export function clearMatchCache(): void {
  matchCache.clear();
}
