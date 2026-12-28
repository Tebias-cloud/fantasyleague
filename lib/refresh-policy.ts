import type { LobbySettings } from '@/types/database.types';

/**
 * Per-lobby Riot API refresh cooldown policy.
 * Protects Riot API quotas by enforcing minimum intervals between live refreshes:
 * - Standard (free) lobbies: 3 hours (180 minutes) by default
 * - Pro lobbies (plan_tier = 'pro'): 15 minutes by default
 * - Hard safety floor: 15 minutes minimum even when customized per lobby
 */
export const DEFAULT_FREE_COOLDOWN_MINUTES = 180;
export const DEFAULT_PRO_COOLDOWN_MINUTES = 15;
export const MIN_ALLOWED_COOLDOWN_MINUTES = 15;
export const MAX_ALLOWED_COOLDOWN_MINUTES = 1440; // 24 hours

export interface RefreshCooldownStatus {
  cooldownMinutes: number;
  lastRefreshedAt: string | null;
  nextRefreshAt: string | null;
  remainingSeconds: number;
  canRefresh: boolean;
  planTier: string;
}

function clampCooldownMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DEFAULT_FREE_COOLDOWN_MINUTES;
  return Math.min(
    MAX_ALLOWED_COOLDOWN_MINUTES,
    Math.max(MIN_ALLOWED_COOLDOWN_MINUTES, Math.round(minutes)),
  );
}

function parseEnvCooldown(envValue: string | undefined, fallback: number): number {
  if (!envValue) return fallback;
  const parsed = Number(envValue.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return clampCooldownMinutes(parsed);
}

export function resolveLobbyCooldownMinutes(options: {
  planTier?: string | null;
  settings?: LobbySettings | null;
}): number {
  const customMinutes = options.settings?.refreshCooldownMinutes;
  if (typeof customMinutes === 'number' && Number.isFinite(customMinutes) && customMinutes > 0) {
    return clampCooldownMinutes(customMinutes);
  }

  const tier = (options.planTier || 'free').trim().toLowerCase();
  if (tier === 'pro') {
    return parseEnvCooldown(
      process.env.RIOT_PRO_REFRESH_COOLDOWN_MINUTES,
      DEFAULT_PRO_COOLDOWN_MINUTES,
    );
  }

  return parseEnvCooldown(
    process.env.RIOT_DEFAULT_REFRESH_COOLDOWN_MINUTES,
    DEFAULT_FREE_COOLDOWN_MINUTES,
  );
}

export function evaluateRefreshCooldown(options: {
  planTier?: string | null;
  settings?: LobbySettings | null;
  lastRefreshedAt?: string | null;
  nowMs?: number;
}): RefreshCooldownStatus {
  const planTier = (options.planTier || 'free').trim().toLowerCase();
  const cooldownMinutes = resolveLobbyCooldownMinutes({
    planTier,
    settings: options.settings,
  });

  const resolvedLast = options.lastRefreshedAt ?? options.settings?.lastRefreshedAt ?? null;
  const nowMs = options.nowMs ?? Date.now();

  if (!resolvedLast) {
    return {
      cooldownMinutes,
      lastRefreshedAt: null,
      nextRefreshAt: null,
      remainingSeconds: 0,
      canRefresh: true,
      planTier,
    };
  }

  const lastMs = Date.parse(resolvedLast);
  if (Number.isNaN(lastMs)) {
    return {
      cooldownMinutes,
      lastRefreshedAt: null,
      nextRefreshAt: null,
      remainingSeconds: 0,
      canRefresh: true,
      planTier,
    };
  }

  const cooldownMs = cooldownMinutes * 60 * 1000;
  const nextRefreshMs = lastMs + cooldownMs;
  const remainingMs = Math.max(0, nextRefreshMs - nowMs);
  const remainingSeconds = Math.ceil(remainingMs / 1000);

  return {
    cooldownMinutes,
    lastRefreshedAt: new Date(lastMs).toISOString(),
    nextRefreshAt: remainingSeconds > 0 ? new Date(nextRefreshMs).toISOString() : null,
    remainingSeconds,
    canRefresh: remainingSeconds === 0,
    planTier,
  };
}

export function formatLastUpdated(
  isoTimestamp: string | null,
  locale: 'es' | 'en' = 'es',
  nowMs: number = Date.now(),
): string {
  const isEn = locale === 'en';
  if (!isoTimestamp) {
    return isEn ? 'No recent updates' : 'Sin actualizaciones recientes';
  }

  const parsedMs = Date.parse(isoTimestamp);
  if (Number.isNaN(parsedMs)) {
    return isEn ? 'No recent updates' : 'Sin actualizaciones recientes';
  }

  const diffMinutes = Math.max(0, Math.floor((nowMs - parsedMs) / 60000));

  if (diffMinutes < 1) {
    return isEn ? 'Updated less than 1 min ago' : 'Última actualización hace menos de 1 min';
  }
  if (diffMinutes < 60) {
    return isEn
      ? `Updated ${diffMinutes} min ago`
      : `Última actualización hace ${diffMinutes} min`;
  }

  const hours = Math.floor(diffMinutes / 60);
  const remMinutes = diffMinutes % 60;
  if (hours < 24) {
    if (isEn) {
      return remMinutes > 0
        ? `Updated ${hours}h ${remMinutes}m ago`
        : `Updated ${hours}h ago`;
    }
    return remMinutes > 0
      ? `Última actualización hace ${hours} h ${remMinutes} min`
      : `Última actualización hace ${hours} h`;
  }

  const days = Math.floor(hours / 24);
  return isEn ? `Updated ${days}d ago` : `Última actualización hace ${days} d`;
}

export function formatLastUpdatedEs(isoTimestamp: string | null, nowMs: number = Date.now()): string {
  return formatLastUpdated(isoTimestamp, 'es', nowMs);
}

/**
 * Formats remaining cooldown seconds for buttons and error banners.
 */
export function formatRemainingCooldownEs(remainingSeconds: number): string {
  const safe = Math.max(0, Math.ceil(remainingSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
  }
  return `${seconds}s`;
}

export function formatCooldownPolicy(
  cooldownMinutes: number,
  locale: 'es' | 'en' = 'es',
): string {
  if (cooldownMinutes >= 60 && cooldownMinutes % 60 === 0) {
    const hours = cooldownMinutes / 60;
    if (locale === 'en') {
      return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
    }
    return `${hours} ${hours === 1 ? 'hora' : 'horas'}`;
  }
  return `${cooldownMinutes} min`;
}

export function formatCooldownPolicyEs(cooldownMinutes: number): string {
  return formatCooldownPolicy(cooldownMinutes, 'es');
}
