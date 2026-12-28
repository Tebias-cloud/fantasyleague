/**
 * Helpers for /join/[code] invite codes, private-room spectator cookie access,
 * and in-memory IP rate limiting to protect Riot API quota on open join links.
 */

export const PRIVATE_ACCESS_COOKIE_NAME = 'sr_private_access';
export const PRIVATE_ACCESS_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const MAX_PRIVATE_ACCESS_ENTRIES = 20;

const INVITE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';
export const INVITE_CODE_LENGTH = 8;

const JOIN_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const JOIN_RATE_LIMIT_MAX_ATTEMPTS = 6;
const joinRateLimitStore = new Map<string, number[]>();

export function generateInviteCode(length: number = INVITE_CODE_LENGTH): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return out;
}

export function normalizeInviteCode(input: string | null | undefined): string {
  return (input || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parsePrivateAccessCookie(rawCookie: string | undefined): string[] {
  if (!rawCookie) return [];
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of rawCookie.split(',')) {
    const clean = part.trim();
    if (clean && clean.length <= 64 && !seen.has(clean)) {
      seen.add(clean);
      list.push(clean);
    }
  }
  return list.slice(0, MAX_PRIVATE_ACCESS_ENTRIES);
}

export function hasPrivateLobbyAccess(
  rawCookie: string | undefined,
  lobbyId: string,
): boolean {
  if (!lobbyId) return false;
  return parsePrivateAccessCookie(rawCookie).includes(lobbyId);
}

export function appendPrivateLobbyAccess(
  rawCookie: string | undefined,
  lobbyId: string,
): string {
  const safeId = lobbyId.trim().replace(/[,;\s]/g, '');
  const existing = parsePrivateAccessCookie(rawCookie).filter((id) => id !== safeId);
  return [safeId, ...existing].slice(0, MAX_PRIVATE_ACCESS_ENTRIES).join(',');
}

/**
 * Simple sliding-window per-client rate limiter for open `/join/[code]` submissions.
 */
export function evaluateJoinRateLimit(
  clientKey: string,
  nowMs: number = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const key = (clientKey || 'anonymous').slice(0, 128);
  const cutoff = nowMs - JOIN_RATE_LIMIT_WINDOW_MS;

  const existing = (joinRateLimitStore.get(key) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= JOIN_RATE_LIMIT_MAX_ATTEMPTS) {
    const oldest = existing[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + JOIN_RATE_LIMIT_WINDOW_MS - nowMs) / 1000),
    );
    joinRateLimitStore.set(key, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(nowMs);
  joinRateLimitStore.set(key, existing);

  // Keep memory bounded
  if (joinRateLimitStore.size > 2000) {
    const firstKey = joinRateLimitStore.keys().next().value;
    if (firstKey) joinRateLimitStore.delete(firstKey);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetJoinRateLimitStore(): void {
  joinRateLimitStore.clear();
}
