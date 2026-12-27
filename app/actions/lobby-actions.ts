"use server";

import { createClient } from '@supabase/supabase-js';
import { calculateAbsoluteLP, getPlayerFullData, type LeagueInfo } from '@/lib/riot-api';
import { requireAuth } from '@/lib/auth';
import {
  getDemoLobbies,
  getDemoLobbyById,
  getDemoLobbyPlayers,
  isDemoLobbyId,
} from '@/lib/demo-data';
import { hasConfiguredSupabaseAdmin, isExplicitDemoMode } from '@/lib/demo-mode';
import {
  clampMaxPlayers,
  parseAndValidateRiotIdList,
  validateLobbyDuration,
} from '@/lib/lobby-validation';
import {
  DEFAULT_FREE_COOLDOWN_MINUTES,
  evaluateRefreshCooldown,
  type RefreshCooldownStatus,
} from '@/lib/refresh-policy';
import {
  DEFAULT_RIOT_PLATFORM,
  inferPlatformFromTag,
  normalizePlatform,
  type RiotPlatform,
} from '@/lib/riot-regions';
import type { LobbySettings } from '@/types/database.types';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key';

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

export async function createLobby(formData: {
  name: string;
  startDate: string;
  endDate: string;
  onlyUnranked: boolean;
  maxPlayers: number;
  defaultPlatform?: string;
  players: string;
}) {
  if (isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
    throw new Error('La creación de salas está deshabilitada en Modo Demostración. Puedes explorar las salas públicas disponibles.');
  }

  // Gate: only authenticated users can create lobbies.
  const user = await requireAuth();

  const trimmedName = (formData.name || '').trim();
  if (!trimmedName) {
    throw new Error('El nombre de la sala es obligatorio.');
  }

  const durationCheck = validateLobbyDuration(formData.startDate, formData.endDate);
  if (!durationCheck.valid) {
    throw new Error(durationCheck.error);
  }

  const maxPlayers = clampMaxPlayers(Number(formData.maxPlayers) || 10);
  const onlyUnranked = Boolean(formData.onlyUnranked);
  const defaultPlatform = normalizePlatform(formData.defaultPlatform, DEFAULT_RIOT_PLATFORM);

  const parsedPlayers = parseAndValidateRiotIdList(formData.players, maxPlayers, defaultPlatform);
  if (!parsedPlayers.valid) {
    throw new Error(parsedPlayers.error);
  }

  // Pre-validate all players via Riot API BEFORE inserting the lobby to avoid orphaned lobbies
  // and to enforce onlyUnranked strictly with clear player feedback.
  const resolvedPlayers: LeagueInfo[] = [];
  const notFoundPlayers: string[] = [];

  for (const item of parsedPlayers.players) {
    try {
      const riotData = await getPlayerFullData(item.gameName, item.tagLine, item.platform);
      resolvedPlayers.push(riotData);
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Error procesando jugador';
      console.error(`Error pre-validating player ${item.raw} (${item.platform}):`, errMsg);
      notFoundPlayers.push(`${item.raw} (${item.platform.toUpperCase()})`);
    }
  }

  if (notFoundPlayers.length > 0 && resolvedPlayers.length === 0) {
    throw new Error(
      `No se pudo encontrar a los invocadores ingresados (${notFoundPlayers.slice(0, 3).join(', ')}). Verifica el formato Nombre#TAG.`,
    );
  }

  if (onlyUnranked) {
    const rankedViolators = resolvedPlayers.filter((p) => p.tier.toUpperCase() !== 'UNRANKED');
    if (rankedViolators.length > 0) {
      const list = rankedViolators
        .map((p) => `${p.game_name}#${p.tag_line} (${p.tier}${p.division ? ` ${p.division}` : ''})`)
        .join(', ');
      throw new Error(
        `No se puede crear la sala: la regla "Solo cuentas Unranked" está activa y los siguientes invocadores ya tienen rango: ${list}.`,
      );
    }
  }

  // Deduplicate by resolved PUUID just in case two Riot IDs mapped to the same account
  const uniquePlayers = Array.from(
    new Map(resolvedPlayers.map((p) => [p.puuid, p])).values(),
  );

  if (uniquePlayers.length > maxPlayers) {
    throw new Error(`La cantidad de invocadores (${uniquePlayers.length}) supera el límite máximo de ${maxPlayers}.`);
  }

  // 1. Crear el lobby
  const nowIso = new Date().toISOString();
  const { data: lobbyData, error: lobbyError } = await supabaseAdmin
    .from('lobbies')
    .insert([
      {
        name: trimmedName,
        start_date: durationCheck.startDate.toISOString(),
        end_date: durationCheck.endDate.toISOString(),
        settings: {
          onlyUnranked,
          maxPlayers,
          defaultPlatform,
          refreshCooldownMinutes: DEFAULT_FREE_COOLDOWN_MINUTES,
          lastRefreshedAt: nowIso,
        },
        active: true,
        created_by: user.id,
      },
    ])
    .select('id')
    .single();

  if (lobbyError || !lobbyData) {
    console.error('Error creating lobby:', lobbyError);
    throw new Error('No se pudo crear la sala.');
  }

  const lobbyId = lobbyData.id;

  // 2. Persistir jugadores validados (con platform), baseline y primer snapshot
  for (const riotData of uniquePlayers) {
    try {
      const { error: upsertWithPlatformError } = await supabaseAdmin
        .from('players')
        .upsert({
          puuid: riotData.puuid,
          game_name: riotData.game_name,
          tag_line: riotData.tag_line,
          profile_icon_id: riotData.profile_icon_id,
          platform: riotData.platform,
        });

      if (upsertWithPlatformError && upsertWithPlatformError.code === '42703') {
        await supabaseAdmin
          .from('players')
          .upsert({
            puuid: riotData.puuid,
            game_name: riotData.game_name,
            tag_line: riotData.tag_line,
            profile_icon_id: riotData.profile_icon_id,
          });
      }

      await supabaseAdmin
        .from('lobby_players')
        .insert({
          lobby_id: lobbyId,
          player_puuid: riotData.puuid,
          start_absolute_lp: riotData.current_absolute_lp,
          start_wins: riotData.wins,
          start_losses: riotData.losses,
        });

      await supabaseAdmin
        .from('player_snapshots')
        .insert({
          player_puuid: riotData.puuid,
          tier: riotData.tier,
          division: riotData.division,
          lp: riotData.lp,
          total_wins: riotData.wins,
          total_losses: riotData.losses,
        });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : 'Error guardando jugador';
      console.error(`Error persisting player ${riotData.game_name}#${riotData.tag_line}:`, errMsg);
    }
  }

  return lobbyId;
}

interface RawSnapshot {
  tier: string;
  division: string;
  lp: number;
  total_wins: number;
  total_losses: number;
  created_at: string;
}

interface RawPlayer {
  puuid: string;
  game_name: string;
  tag_line: string;
  profile_icon_id: number | null;
  platform?: string | null;
  player_snapshots: RawSnapshot[];
}

interface RawLobbyPlayerRow {
  start_absolute_lp: number;
  start_wins: number;
  start_losses: number;
  joined_at?: string | null;
  player: RawPlayer | RawPlayer[] | null;
}

export async function getLobbyRefreshStatus(lobbyId: string): Promise<RefreshCooldownStatus> {
  const demoLobby = getDemoLobbyById(lobbyId);
  if (demoLobby) {
    return evaluateRefreshCooldown({
      planTier: demoLobby.plan_tier,
      settings: demoLobby.settings,
    });
  }

  if (!hasConfiguredSupabaseAdmin()) {
    return evaluateRefreshCooldown({});
  }

  let settings: LobbySettings | null = null;
  let planTier: string | null = 'free';

  const { data: lobbyWithTier, error: tierError } = await supabaseAdmin
    .from('lobbies')
    .select('settings, plan_tier')
    .eq('id', lobbyId)
    .single();

  if (tierError && tierError.code === '42703') {
    const { data: legacyLobby } = await supabaseAdmin
      .from('lobbies')
      .select('settings')
      .eq('id', lobbyId)
      .single();
    settings = (legacyLobby?.settings as LobbySettings | null) ?? null;
  } else if (lobbyWithTier) {
    settings = (lobbyWithTier.settings as LobbySettings | null) ?? null;
    planTier = typeof lobbyWithTier.plan_tier === 'string' ? lobbyWithTier.plan_tier : 'free';
  }

  let lastRefreshedAt = settings?.lastRefreshedAt ?? null;

  // Legacy fallback: derive last refresh timestamp from the newest snapshot in this lobby
  if (!lastRefreshedAt) {
    const { data: lobbyPlayers } = await supabaseAdmin
      .from('lobby_players')
      .select('player_puuid')
      .eq('lobby_id', lobbyId);

    const puuids = (lobbyPlayers ?? []).map((row) => row.player_puuid).filter(Boolean);
    if (puuids.length > 0) {
      const { data: latestSnap } = await supabaseAdmin
        .from('player_snapshots')
        .select('created_at')
        .in('player_puuid', puuids)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestSnap?.created_at) {
        lastRefreshedAt = latestSnap.created_at;
      }
    }
  }

  return evaluateRefreshCooldown({
    planTier,
    settings,
    lastRefreshedAt,
  });
}

export async function getLobbyPlayers(lobbyId: string) {
  if (isDemoLobbyId(lobbyId)) {
    return getDemoLobbyPlayers(lobbyId);
  }

  if (!hasConfiguredSupabaseAdmin()) {
    return [];
  }

  const baseSelect = `
      start_absolute_lp,
      start_wins,
      start_losses,
      player:players (
        puuid,
        game_name,
        tag_line,
        profile_icon_id,
        player_snapshots (
          tier,
          division,
          lp,
          total_wins,
          total_losses,
          created_at
        )
      )
    `;

  const withJoinedAtSelect = `
      start_absolute_lp,
      start_wins,
      start_losses,
      joined_at,
      player:players (
        puuid,
        game_name,
        tag_line,
        profile_icon_id,
        platform,
        player_snapshots (
          tier,
          division,
          lp,
          total_wins,
          total_losses,
          created_at
        )
      )
    `;

  let typedRows: RawLobbyPlayerRow[] = [];

  const { data, error } = await supabaseAdmin
    .from('lobby_players')
    .select(withJoinedAtSelect)
    .eq('lobby_id', lobbyId);

  if (error && error.code === '42703') {
    const { data: legacyData, error: legacyError } = await supabaseAdmin
      .from('lobby_players')
      .select(baseSelect)
      .eq('lobby_id', lobbyId);

    if (legacyError || !legacyData) {
      console.error('Error fetching lobby players (legacy fallback):', legacyError);
      throw new Error('Failed to fetch lobby players');
    }
    typedRows = legacyData as unknown as RawLobbyPlayerRow[];
  } else if (error || !data) {
    console.error('Error fetching lobby players:', error);
    throw new Error('Failed to fetch lobby players');
  } else {
    typedRows = data as unknown as RawLobbyPlayerRow[];
  }

  return typedRows.map((row) => {
    const player = Array.isArray(row.player) ? row.player[0] : row.player;
    const joinedAtMs = row.joined_at ? Date.parse(row.joined_at) : NaN;
    const hasJoinedAt = !Number.isNaN(joinedAtMs);

    if (!player) {
      const fallbackTs = hasJoinedAt ? joinedAtMs : Date.now();
      return {
        puuid: '',
        game_name: 'Desconocido',
        tag_line: '',
        platform: DEFAULT_RIOT_PLATFORM as RiotPlatform,
        profile_icon_id: null,
        start_absolute_lp: row.start_absolute_lp,
        current_absolute_lp: row.start_absolute_lp,
        delta: 0,
        tier: 'UNRANKED',
        division: '',
        lp: 0,
        wins: 0,
        losses: 0,
        winrate: 0,
        joined_at: row.joined_at ?? undefined,
        history: [
          {
            date: 'Inicio',
            timestamp: fallbackTs,
            lp: row.start_absolute_lp,
            wins: 0,
            losses: 0,
            netWins: 0,
          },
        ],
      };
    }

    const allSnapshots = (player.player_snapshots || [])
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

    // Filter out snapshots recorded before the player joined this lobby (with 60s tolerance for initial insert)
    const snapshots = hasJoinedAt
      ? allSnapshots.filter((snap) => new Date(snap.created_at).getTime() >= joinedAtMs - 60_000)
      : allSnapshots;

    const latestSnapshot = snapshots[snapshots.length - 1] ?? allSnapshots[allSnapshots.length - 1];

    const currentTier = latestSnapshot?.tier || 'UNRANKED';
    const currentDivision = latestSnapshot?.division || '';
    const currentLp = latestSnapshot?.lp || 0;
    const currentWins = latestSnapshot?.total_wins ?? row.start_wins;
    const currentLosses = latestSnapshot?.total_losses ?? row.start_losses;

    const currentAbsoluteLp = calculateAbsoluteLP(currentTier, currentDivision, currentLp);
    const delta = currentAbsoluteLp - row.start_absolute_lp;

    const totalGames = currentWins + currentLosses;
    const winrate = totalGames > 0 ? Math.round((currentWins / totalGames) * 100) : 0;

    const history = snapshots.map((snap) => {
      const snapAbsLp = calculateAbsoluteLP(snap.tier, snap.division, snap.lp);
      const snapWins = Math.max(0, (snap.total_wins ?? row.start_wins) - row.start_wins);
      const snapLosses = Math.max(0, (snap.total_losses ?? row.start_losses) - row.start_losses);
      const snapTs = new Date(snap.created_at).getTime();

      return {
        date: new Date(snapTs).toLocaleDateString('es-ES', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        timestamp: snapTs,
        lp: snapAbsLp,
        wins: snapWins,
        losses: snapLosses,
        netWins: snapWins - snapLosses,
      };
    });

    if (history.length === 0) {
      const startTs = hasJoinedAt ? joinedAtMs : Date.now();
      history.push({
        date: hasJoinedAt
          ? new Date(startTs).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })
          : 'Inicio',
        timestamp: startTs,
        lp: row.start_absolute_lp,
        wins: 0,
        losses: 0,
        netWins: 0,
      });
    }

    const resolvedPlatform = player.platform
      ? normalizePlatform(player.platform)
      : inferPlatformFromTag(player.tag_line, DEFAULT_RIOT_PLATFORM);

    return {
      puuid: player.puuid,
      game_name: player.game_name,
      tag_line: player.tag_line,
      platform: resolvedPlatform,
      profile_icon_id: player.profile_icon_id,
      start_absolute_lp: row.start_absolute_lp,
      current_absolute_lp: currentAbsoluteLp,
      delta,
      tier: currentTier,
      division: currentDivision,
      lp: currentLp,
      wins: Math.max(0, currentWins - row.start_wins),
      losses: Math.max(0, currentLosses - row.start_losses),
      winrate,
      joined_at: row.joined_at ?? undefined,
      history,
    };
  });
}

export async function getRecentLobbies() {
  if (isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
    return getDemoLobbies();
  }

  const { data, error } = await supabaseAdmin
    .from('lobbies')
    .select('id, name, start_date, end_date, active')
    .eq('active', true)
    .order('start_date', { ascending: false })
    .limit(10);

  if (error) {
    console.error('Error fetching recent lobbies:', error);
    return getDemoLobbies();
  }

  if (!data || data.length === 0) {
    return getDemoLobbies();
  }

  return data;
}

export async function getAllLobbies() {
  if (isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
    return getDemoLobbies();
  }

  const { data, error } = await supabaseAdmin
    .from('lobbies')
    .select('id, name, start_date, end_date, active')
    .order('start_date', { ascending: false })
    .limit(50);

  if (error) {
    console.error('Error fetching all lobbies:', error);
    return getDemoLobbies();
  }

  if (!data || data.length === 0) {
    return getDemoLobbies();
  }

  return data;
}

export async function updateLobby(id: string, data: { name?: string; end_date?: string }) {
  try {
    if (isDemoLobbyId(id) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();

    const { data: lobby, error: fetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by, start_date')
      .eq('id', id)
      .single();

    if (fetchError || !lobby) {
      return { error: 'Sala no encontrada.' };
    }

    if (!lobby.created_by || lobby.created_by !== user.id) {
      return { error: 'No tienes permisos para modificar esta sala.' };
    }

    const updates: { name?: string; end_date?: string } = {};
    if (typeof data.name === 'string') {
      const trimmed = data.name.trim();
      if (!trimmed) {
        return { error: 'El nombre de la sala no puede estar vacío.' };
      }
      updates.name = trimmed;
    }

    if (data.end_date) {
      const durationCheck = validateLobbyDuration(lobby.start_date, data.end_date);
      if (!durationCheck.valid) {
        return { error: durationCheck.error };
      }
      updates.end_date = durationCheck.endDate.toISOString();
    }

    const { error } = await supabaseAdmin
      .from('lobbies')
      .update(updates)
      .eq('id', id);

    if (error) {
      console.error('Error updating lobby:', error);
      return { error: 'Ocurrió un error al actualizar la sala.' };
    }

    return { success: true };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return { error: 'Debes iniciar sesión para modificar esta sala.' };
    }
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    console.error('Error in updateLobby:', errMsg);
    return { error: 'Ocurrió un error al actualizar la sala.' };
  }
}

export async function deleteLobby(id: string) {
  try {
    if (isDemoLobbyId(id) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();

    const { data: lobby, error: fetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by')
      .eq('id', id)
      .single();

    if (fetchError || !lobby) {
      return { error: 'Sala no encontrada.' };
    }

    if (!lobby.created_by || lobby.created_by !== user.id) {
      return { error: 'No tienes permisos para eliminar esta sala.' };
    }

    const { error } = await supabaseAdmin
      .from('lobbies')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting lobby:', error);
      return { error: 'Ocurrió un error al eliminar la sala.' };
    }

    return { success: true };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return { error: 'Debes iniciar sesión para eliminar esta sala.' };
    }
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    console.error('Error in deleteLobby:', errMsg);
    return { error: 'Ocurrió un error al eliminar la sala.' };
  }
}
