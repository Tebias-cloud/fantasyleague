/**
 * Centralized environment & runtime detection for Demo / Fallback mode.
 * Ensures the app degrades gracefully without crashing when RIOT_API_KEY
 * is missing/expired (401/403), Supabase is unconfigured, or NEXT_PUBLIC_DEMO_MODE=true.
 */

export type DemoModeReason =
  | 'explicit_demo_mode'
  | 'missing_api_key'
  | 'invalid_api_key'
  | 'missing_supabase'
  | 'demo_lobby'
  | null;

export interface DemoModeInfo {
  isDemo: boolean;
  reason: DemoModeReason;
}

const PLACEHOLDER_TOKENS = [
  'your-riot-api-key',
  'your-anon-key',
  'your-service-role-key',
  'your-project.supabase.co',
  'placeholder.supabase.co',
  'placeholder-anon-key',
  'placeholder-service-role-key',
  'rgapi-xxxxxxxx',
];

function isConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_TOKENS.some((token) => lower.includes(token));
}

export function isExplicitDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE?.trim().toLowerCase() === 'true';
}

export function hasConfiguredRiotApiKey(): boolean {
  return isConfiguredValue(process.env.RIOT_API_KEY);
}

export function hasConfiguredSupabase(): boolean {
  return (
    isConfiguredValue(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    isConfiguredValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function hasConfiguredSupabaseAdmin(): boolean {
  return hasConfiguredSupabase() && isConfiguredValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

// Runtime memory flag when Riot API returns HTTP 401 or 403 (e.g. expired Dev API Key).
// TTL of 5 minutes allows automatic recovery if the key is rotated without restarting.
const RIOT_AUTH_FAILURE_TTL_MS = 5 * 60 * 1000;
let riotAuthFailedUntil = 0;

export function markRiotApiKeyInvalid(status?: number): void {
  const alreadyMarked = isRiotApiKeyMarkedInvalid();
  riotAuthFailedUntil = Date.now() + RIOT_AUTH_FAILURE_TTL_MS;
  if (!alreadyMarked) {
    console.warn(
      `[Demo Fallback] Riot API returned HTTP ${status ?? '401/403'}. Activating automatic demo fallback for 5 minutes.`,
    );
  }
}

export function isRiotApiKeyMarkedInvalid(): boolean {
  return Date.now() < riotAuthFailedUntil;
}

export function resetRiotApiKeyInvalidFlag(): void {
  riotAuthFailedUntil = 0;
}

export function shouldUseRiotDemoFallback(): boolean {
  return isExplicitDemoMode() || !hasConfiguredRiotApiKey() || isRiotApiKeyMarkedInvalid();
}

export function getDemoModeInfo(): DemoModeInfo {
  if (isExplicitDemoMode()) {
    return { isDemo: true, reason: 'explicit_demo_mode' };
  }
  if (isRiotApiKeyMarkedInvalid()) {
    return { isDemo: true, reason: 'invalid_api_key' };
  }
  if (!hasConfiguredRiotApiKey()) {
    return { isDemo: true, reason: 'missing_api_key' };
  }
  if (!hasConfiguredSupabase()) {
    return { isDemo: true, reason: 'missing_supabase' };
  }
  return { isDemo: false, reason: null };
}
