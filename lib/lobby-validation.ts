/**
 * Shared lobby creation & update validation rules.
 * Mirrors PostgreSQL constraints in supabase/migrations/006_reconcile_security_and_multiregion.sql:
 * - chk_lobbies_min_duration: >= 7 days
 * - chk_lobbies_max_duration: <= 90 days
 */

export const MIN_LOBBY_DURATION_DAYS = 7;
export const MAX_LOBBY_DURATION_DAYS = 90;
export const MIN_LOBBY_PLAYERS = 2;
export const MAX_LOBBY_PLAYERS = 50;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ParsedRiotId {
  gameName: string;
  tagLine: string;
  raw: string;
  key: string;
}

export function validateLobbyDuration(
  startDateInput: string | Date,
  endDateInput: string | Date,
): { valid: true; startDate: Date; endDate: Date; durationDays: number } | { valid: false; error: string } {
  const startDate = startDateInput instanceof Date ? startDateInput : new Date(startDateInput);
  const endDate = endDateInput instanceof Date ? endDateInput : new Date(endDateInput);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return { valid: false, error: 'Fechas inválidas para la sala.' };
  }

  const diffMs = endDate.getTime() - startDate.getTime();
  if (diffMs <= 0) {
    return { valid: false, error: 'La fecha de inicio debe ser anterior a la fecha de término.' };
  }

  const minMs = MIN_LOBBY_DURATION_DAYS * DAY_MS;
  const maxMs = MAX_LOBBY_DURATION_DAYS * DAY_MS;

  if (diffMs < minMs) {
    return {
      valid: false,
      error: `La duración mínima de una sala es de ${MIN_LOBBY_DURATION_DAYS} días.`,
    };
  }

  if (diffMs > maxMs) {
    return {
      valid: false,
      error: `La duración máxima de una sala es de ${MAX_LOBBY_DURATION_DAYS} días.`,
    };
  }

  return {
    valid: true,
    startDate,
    endDate,
    durationDays: Math.round(diffMs / DAY_MS),
  };
}

export function clampMaxPlayers(value: number): number {
  if (!Number.isFinite(value)) return 10;
  return Math.min(MAX_LOBBY_PLAYERS, Math.max(MIN_LOBBY_PLAYERS, Math.round(value)));
}

export function parseAndValidateRiotIdList(
  rawText: string,
  maxPlayers: number,
): { valid: true; players: ParsedRiotId[] } | { valid: false; error: string } {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { valid: false, error: 'Debes ingresar al menos un Riot ID (ej: Nombre#TAG).' };
  }

  const seen = new Set<string>();
  const players: ParsedRiotId[] = [];
  const invalidLines: string[] = [];

  for (const line of lines) {
    const hashIdx = line.indexOf('#');
    if (hashIdx <= 0 || hashIdx === line.length - 1) {
      invalidLines.push(line);
      continue;
    }
    const gameName = line.slice(0, hashIdx).trim();
    const tagLine = line.slice(hashIdx + 1).trim().replace(/^#/, '');

    if (!gameName || !tagLine || gameName.length > 24 || tagLine.length > 8) {
      invalidLines.push(line);
      continue;
    }

    const key = `${gameName.toLowerCase()}#${tagLine.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      players.push({ gameName, tagLine, raw: `${gameName}#${tagLine}`, key });
    }
  }

  if (invalidLines.length > 0) {
    return {
      valid: false,
      error: `Formato de Riot ID inválido en: ${invalidLines.slice(0, 3).join(', ')}. Usa el formato Nombre#TAG.`,
    };
  }

  const safeMax = clampMaxPlayers(maxPlayers);
  if (players.length > safeMax) {
    return {
      valid: false,
      error: `Ingresaste ${players.length} jugadores, pero el límite máximo de la sala es ${safeMax}.`,
    };
  }

  return { valid: true, players };
}
