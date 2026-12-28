"use server";

import { createClient } from '@supabase/supabase-js';
import { calculateAbsoluteLP, getPlayerFullData, type LeagueInfo } from '@/lib/riot-api';
import { requireAuth } from '@/lib/auth';
import {
  getDemoLobbies,
  getDemoLobbyById,
  getDemoLobbyDirectory,
  getDemoLobbyPlayers,
  isDemoLobbyId,
} from '@/lib/demo-data';
import {
  DEFAULT_SCORING_MODE,
  DEFAULT_VISIBILITY,
  normalizeScoringMode,
  normalizeVisibility,
  sortPlayersByScoringMode,
  type LobbyDirectoryItem,
  type LobbyScoringMode,
  type LobbyVisibility,
} from '@/lib/lobby-directory';
import { generateInviteCode } from '@/lib/invite-access';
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
  maxPlayers: number;
  defaultPlatform?: string;
  scoringMode?: LobbyScoringMode;
  visibility?: LobbyVisibility;
  players: string;
}) {
  if (isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
    throw new Error('La creación de salas requiere una conexión activa a la base de datos y Riot API.');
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
  const defaultPlatform = normalizePlatform(formData.defaultPlatform, DEFAULT_RIOT_PLATFORM);
  const scoringMode = normalizeScoringMode(formData.scoringMode);
  const visibility = normalizeVisibility(formData.visibility);
  const inviteCode = generateInviteCode();

  const parsedPlayers = parseAndValidateRiotIdList(formData.players, maxPlayers, defaultPlatform);
  if (!parsedPlayers.valid) {
    throw new Error(parsedPlayers.error);
  }

  // Pre-validate all players via Riot API BEFORE inserting the lobby to avoid orphaned lobbies.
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

  // Deduplicate by resolved PUUID just in case two Riot IDs mapped to the same account
  const uniquePlayers = Array.from(
    new Map(resolvedPlayers.map((p) => [p.puuid, p])).values(),
  );

  if (uniquePlayers.length > maxPlayers) {
    throw new Error(`La cantidad de invocadores (${uniquePlayers.length}) supera el límite máximo de ${maxPlayers}.`);
  }

  // 1. Crear el lobby (con fallback 42703 si aún no se aplicó 008_invites_and_visibility.sql)
  const nowIso = new Date().toISOString();
  const basePayload = {
    name: trimmedName,
    start_date: durationCheck.startDate.toISOString(),
    end_date: durationCheck.endDate.toISOString(),
    settings: {
      maxPlayers,
      defaultPlatform,
      scoringMode,
      refreshCooldownMinutes: DEFAULT_FREE_COOLDOWN_MINUTES,
      lastRefreshedAt: nowIso,
    },
    active: true,
    created_by: user.id,
  };

  let lobbyId: string | null = null;
  const { data: lobbyData, error: lobbyError } = await supabaseAdmin
    .from('lobbies')
    .insert([
      {
        ...basePayload,
        visibility,
        invite_code: inviteCode,
        invites_open: true,
      },
    ])
    .select('id')
    .single();

  if (lobbyError && lobbyError.code === '42703') {
    const { data: legacyLobbyData, error: legacyLobbyError } = await supabaseAdmin
      .from('lobbies')
      .insert([basePayload])
      .select('id')
      .single();

    if (legacyLobbyError || !legacyLobbyData) {
      console.error('Error creating lobby (legacy fallback):', legacyLobbyError);
      throw new Error('No se pudo crear la sala.');
    }
    lobbyId = legacyLobbyData.id;
  } else if (lobbyError || !lobbyData) {
    console.error('Error creating lobby:', lobbyError);
    throw new Error('No se pudo crear la sala.');
  } else {
    lobbyId = lobbyData.id;
  }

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
    .eq('lobby_id', lobbyId)
    .eq('active', true);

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

interface RawDirectoryLobby {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  active: boolean;
  views_count?: number | null;
  visibility?: string | null;
  settings?: LobbySettings | null;
}

interface RawDirectoryLobbyPlayer {
  lobby_id: string;
  start_absolute_lp: number;
  player:
    | {
        game_name: string;
        tag_line: string;
        profile_icon_id?: number | null;
        platform?: string | null;
        player_snapshots?: Array<{
          tier: string;
          division: string;
          lp: number;
          created_at: string;
        }>;
      }
    | Array<{
        game_name: string;
        tag_line: string;
        profile_icon_id?: number | null;
        platform?: string | null;
        player_snapshots?: Array<{
          tier: string;
          division: string;
          lp: number;
          created_at: string;
        }>;
      }>
    | null;
}

/**
 * Enriched lobby directory read strictly from Supabase cache (or built-in public datasets).
 * Never calls Riot API. Includes views_count, player count, current leader, platforms, and
 * participant Riot IDs for instant search & sorting.
 */
export async function getLobbyDirectory(limit: number = 50): Promise<LobbyDirectoryItem[]> {
  if (isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
    return getDemoLobbyDirectory().slice(0, limit);
  }

  let lobbies: RawDirectoryLobby[] = [];

  const { data: withViews, error: viewsError } = await supabaseAdmin
    .from('lobbies')
    .select('id, name, start_date, end_date, active, views_count, visibility, settings')
    .eq('visibility', 'public')
    .order('views_count', { ascending: false })
    .order('start_date', { ascending: false })
    .limit(limit);

  if (viewsError && viewsError.code === '42703') {
    const { data: legacyLobbies, error: legacyError } = await supabaseAdmin
      .from('lobbies')
      .select('id, name, start_date, end_date, active, settings')
      .order('start_date', { ascending: false })
      .limit(limit);

    if (legacyError || !legacyLobbies || legacyLobbies.length === 0) {
      return getDemoLobbyDirectory().slice(0, limit);
    }
    lobbies = legacyLobbies as RawDirectoryLobby[];
  } else if (viewsError || !withViews || withViews.length === 0) {
    if (viewsError) {
      console.error('Error fetching lobby directory:', viewsError);
    }
    return getDemoLobbyDirectory().slice(0, limit);
  } else {
    lobbies = withViews as RawDirectoryLobby[];
  }

  const lobbyIds = lobbies.map((l) => l.id);
  let lpRows: RawDirectoryLobbyPlayer[] = [];

  const selectWithPlatform = `
    lobby_id,
    start_absolute_lp,
    player:players (
      game_name,
      tag_line,
      profile_icon_id,
      platform,
      player_snapshots (
        tier,
        division,
        lp,
        created_at
      )
    )
  `;

  const selectLegacy = `
    lobby_id,
    start_absolute_lp,
    player:players (
      game_name,
      tag_line,
      profile_icon_id,
      player_snapshots (
        tier,
        division,
        lp,
        created_at
      )
    )
  `;

  const { data: rowsData, error: rowsError } = await supabaseAdmin
    .from('lobby_players')
    .select(selectWithPlatform)
    .in('lobby_id', lobbyIds)
    .eq('active', true);

  if (rowsError && rowsError.code === '42703') {
    const { data: legacyRows } = await supabaseAdmin
      .from('lobby_players')
      .select(selectLegacy)
      .in('lobby_id', lobbyIds);
    lpRows = (legacyRows ?? []) as unknown as RawDirectoryLobbyPlayer[];
  } else if (rowsData) {
    lpRows = rowsData as unknown as RawDirectoryLobbyPlayer[];
  }

  const grouped = new Map<string, RawDirectoryLobbyPlayer[]>();
  for (const row of lpRows) {
    const list = grouped.get(row.lobby_id) ?? [];
    list.push(row);
    grouped.set(row.lobby_id, list);
  }

  return lobbies.map((lobby) => {
    const rows = grouped.get(lobby.id) ?? [];
    const participantNames: string[] = [];
    const platformSet = new Set<RiotPlatform>();

    const rankedCandidates: Array<{
      game_name: string;
      tag_line: string;
      profile_icon_id: number;
      tier: string;
      division: string;
      lp: number;
      delta: number;
      absLp: number;
    }> = [];

    for (const row of rows) {
      const player = Array.isArray(row.player) ? row.player[0] : row.player;
      if (!player) continue;

      participantNames.push(`${player.game_name}#${player.tag_line}`);
      const resolvedPlatform = player.platform
        ? normalizePlatform(player.platform)
        : inferPlatformFromTag(player.tag_line, DEFAULT_RIOT_PLATFORM);
      platformSet.add(resolvedPlatform);

      const snapshots = (player.player_snapshots ?? [])
        .slice()
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const latest = snapshots[0];
      const tier = latest?.tier || 'UNRANKED';
      const division = latest?.division || '';
      const lp = latest?.lp || 0;
      const absLp = calculateAbsoluteLP(tier, division, lp);
      const delta = absLp - (row.start_absolute_lp ?? 0);

      rankedCandidates.push({
        game_name: player.game_name,
        tag_line: player.tag_line,
        profile_icon_id: typeof player.profile_icon_id === 'number' ? player.profile_icon_id : 0,
        tier,
        division,
        lp,
        delta,
        absLp,
      });
    }

    const lobbySettings = (lobby.settings || {}) as LobbySettings;
    const scoringMode = normalizeScoringMode(lobbySettings.scoringMode);
    const maxPlayers = clampMaxPlayers(Number(lobbySettings.maxPlayers) || 10);
    const visibility = normalizeVisibility(lobby.visibility ?? DEFAULT_VISIBILITY);

    const sortedCandidates = sortPlayersByScoringMode(
      rankedCandidates.map((c) => ({ ...c, current_absolute_lp: c.absLp })),
      scoringMode,
    );
    const bestLeader = sortedCandidates[0] ?? null;

    return {
      id: lobby.id,
      name: lobby.name,
      start_date: lobby.start_date,
      end_date: lobby.end_date,
      active: lobby.active,
      views_count: typeof lobby.views_count === 'number' ? lobby.views_count : 0,
      player_count: rows.length,
      max_players: maxPlayers,
      scoring_mode: scoringMode ?? DEFAULT_SCORING_MODE,
      visibility,
      leader: bestLeader
        ? {
            game_name: bestLeader.game_name,
            tag_line: bestLeader.tag_line,
            profile_icon_id: bestLeader.profile_icon_id,
            tier: bestLeader.tier,
            division: bestLeader.division,
            lp: bestLeader.lp,
            delta: bestLeader.delta,
          }
        : null,
      top_players: sortedCandidates.slice(0, 3).map((p) => ({
        game_name: p.game_name,
        tag_line: p.tag_line,
        profile_icon_id: p.profile_icon_id,
        tier: p.tier,
        division: p.division,
        lp: p.lp,
        delta: p.delta,
        current_absolute_lp: p.current_absolute_lp,
      })),
      platforms: Array.from(platformSet),
      participant_names: participantNames,
    };
  });
}

export async function updateLobby(
  id: string,
  data: {
    name?: string;
    end_date?: string;
    visibility?: LobbyVisibility;
    scoringMode?: LobbyScoringMode;
    invites_open?: boolean;
  },
) {
  try {
    if (isDemoLobbyId(id) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();

    const { data: lobby, error: fetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by, start_date, settings')
      .eq('id', id)
      .single();

    if (fetchError || !lobby) {
      return { error: 'Sala no encontrada.' };
    }

    if (!lobby.created_by || lobby.created_by !== user.id) {
      return { error: 'No tienes permisos para modificar esta sala.' };
    }

    const baseUpdates: {
      name?: string;
      end_date?: string;
      settings?: LobbySettings;
    } = {};

    if (typeof data.name === 'string') {
      const trimmed = data.name.trim();
      if (!trimmed) {
        return { error: 'El nombre de la sala no puede estar vacío.' };
      }
      baseUpdates.name = trimmed;
    }

    if (data.end_date) {
      const durationCheck = validateLobbyDuration(lobby.start_date, data.end_date);
      if (!durationCheck.valid) {
        return { error: durationCheck.error };
      }
      baseUpdates.end_date = durationCheck.endDate.toISOString();
    }

    if (data.scoringMode) {
      const currentSettings = ((lobby.settings as LobbySettings | null) || {});
      baseUpdates.settings = {
        ...currentSettings,
        scoringMode: normalizeScoringMode(data.scoringMode),
      };
    }

    const fullUpdates: Record<string, unknown> = { ...baseUpdates };
    if (data.visibility) {
      fullUpdates.visibility = normalizeVisibility(data.visibility);
    }
    if (typeof data.invites_open === 'boolean') {
      fullUpdates.invites_open = data.invites_open;
    }

    const { error } = await supabaseAdmin
      .from('lobbies')
      .update(fullUpdates)
      .eq('id', id);

    if (error && error.code === '42703') {
      if (Object.keys(baseUpdates).length > 0) {
        const { error: legacyErr } = await supabaseAdmin
          .from('lobbies')
          .update(baseUpdates)
          .eq('id', id);
        if (legacyErr) {
          console.error('Error updating lobby (legacy fallback):', legacyErr);
          return { error: 'Ocurrió un error al actualizar la sala.' };
        }
      }
      return { success: true };
    }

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

export async function regenerateInviteCode(lobbyId: string) {
  try {
    if (isDemoLobbyId(lobbyId) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();
    const { data: lobby, error: fetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by')
      .eq('id', lobbyId)
      .single();

    if (fetchError || !lobby) return { error: 'Sala no encontrada.' };
    if (!lobby.created_by || lobby.created_by !== user.id) {
      return { error: 'No tienes permisos para modificar esta sala.' };
    }

    const nextCode = generateInviteCode();
    const { error } = await supabaseAdmin
      .from('lobbies')
      .update({ invite_code: nextCode })
      .eq('id', lobbyId);

    if (error) {
      if (error.code === '42703') {
        return { error: 'Aplica la migración 008 en Supabase para activar enlaces de invitación.' };
      }
      console.error('Error regenerating invite code:', error);
      return { error: 'No se pudo regenerar el código de invitación.' };
    }

    return { success: true, inviteCode: nextCode };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return { error: 'Debes iniciar sesión para modificar esta sala.' };
    }
    return { error: 'Ocurrió un error al regenerar el código.' };
  }
}

/**
 * Owner-only soft removal: sets lobby_players.active = false and left_at = now()
 * so rejoining later preserves the player's original start_absolute_lp baseline.
 */
export async function removePlayerFromLobby(lobbyId: string, playerPuuid: string) {
  try {
    if (isDemoLobbyId(lobbyId) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();

    const { data: lobby, error: fetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by')
      .eq('id', lobbyId)
      .single();

    if (fetchError || !lobby) return { error: 'Sala no encontrada.' };
    if (!lobby.created_by || lobby.created_by !== user.id) {
      return { error: 'Solo el creador puede retirar jugadores de la sala.' };
    }

    const { error: softErr } = await supabaseAdmin
      .from('lobby_players')
      .update({ active: false, left_at: new Date().toISOString() })
      .eq('lobby_id', lobbyId)
      .eq('player_puuid', playerPuuid);

    if (softErr && softErr.code === '42703') {
      const { error: hardErr } = await supabaseAdmin
        .from('lobby_players')
        .delete()
        .eq('lobby_id', lobbyId)
        .eq('player_puuid', playerPuuid);
      if (hardErr) {
        console.error('Error deleting player (legacy fallback):', hardErr);
        return { error: 'No se pudo retirar al jugador.' };
      }
      return { success: true };
    }

    if (softErr) {
      console.error('Error soft-removing player:', softErr);
      return { error: 'No se pudo retirar al jugador.' };
    }

    return { success: true };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return { error: 'Debes iniciar sesión para modificar esta sala.' };
    }
    return { error: 'Ocurrió un error al retirar al jugador.' };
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
