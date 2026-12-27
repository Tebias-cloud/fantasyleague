/**
 * Lightweight cookie-based lobby view deduplication (anti-F5) + in-memory counter
 * for built-in public showcase lobbies.
 */

export const VIEW_COOKIE_NAME = 'sr_viewed';
export const VIEW_DEDUP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
export const VIEW_COOKIE_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours
export const MAX_TRACKED_LOBBIES = 30;

// In-memory visit increments for showcase lobbies (persists per Node process)
const demoViewIncrements = new Map<string, number>();

export function incrementDemoLobbyViews(lobbyId: string): number {
  const next = (demoViewIncrements.get(lobbyId) ?? 0) + 1;
  demoViewIncrements.set(lobbyId, next);
  return next;
}

export function getDemoLobbyViewIncrement(lobbyId: string): number {
  return demoViewIncrements.get(lobbyId) ?? 0;
}

export function resetDemoLobbyViewIncrements(): void {
  demoViewIncrements.clear();
}

/**
 * Parses `id:epochMinutes,id2:epochMinutes` ignoring malformed or expired entries.
 */
export function parseViewedCookie(
  rawCookie: string | undefined,
  nowMs: number = Date.now(),
): Map<string, number> {
  const map = new Map<string, number>();
  if (!rawCookie) return map;

  const cutoffMs = nowMs - VIEW_DEDUP_WINDOW_MS;
  const parts = rawCookie.split(',');

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const sepIdx = trimmed.lastIndexOf(':');
    if (sepIdx <= 0) continue;

    const id = trimmed.slice(0, sepIdx).trim();
    const epochMinutes = Number(trimmed.slice(sepIdx + 1));
    if (!id || !Number.isFinite(epochMinutes) || epochMinutes <= 0) continue;

    const tsMs = epochMinutes * 60_000;
    if (tsMs >= cutoffMs && tsMs <= nowMs + 60_000) {
      map.set(id, tsMs);
    }
  }

  return map;
}

export function serializeViewedCookie(entries: Map<string, number>): string {
  const sorted = Array.from(entries.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_TRACKED_LOBBIES);

  return sorted
    .map(([id, tsMs]) => `${id}:${Math.floor(tsMs / 60_000)}`)
    .join(',');
}

/**
 * Evaluates whether a visit to `lobbyId` should increment `views_count` based on the
 * `sr_viewed` cookie and returns the updated cookie value to persist.
 */
export function evaluateLobbyViewDedup(
  rawCookie: string | undefined,
  lobbyId: string,
  nowMs: number = Date.now(),
): { shouldCount: boolean; nextCookieValue: string } {
  const safeId = lobbyId.trim().replace(/[,:;]/g, '');
  const entries = parseViewedCookie(rawCookie, nowMs);

  const lastSeenMs = entries.get(safeId);
  if (lastSeenMs !== undefined && nowMs - lastSeenMs < VIEW_DEDUP_WINDOW_MS) {
    return {
      shouldCount: false,
      nextCookieValue: serializeViewedCookie(entries),
    };
  }

  entries.set(safeId, nowMs);
  return {
    shouldCount: true,
    nextCookieValue: serializeViewedCookie(entries),
  };
}
