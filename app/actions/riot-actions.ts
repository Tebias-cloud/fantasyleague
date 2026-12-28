'use server';

import { createClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import {
  getPlayerFullData,
  getPlayerRecentMatchesWithMeta,
  type PlayerMatchesResult,
  RiotApiError,
} from '@/lib/riot-api';
import { requireAuth } from '@/lib/auth';
import { getDemoLobbyByInviteCode, isDemoLobbyId } from '@/lib/demo-data';
import { hasConfiguredSupabaseAdmin, isExplicitDemoMode } from '@/lib/demo-mode';
import {
  PRIVATE_ACCESS_COOKIE_NAME,
  PRIVATE_ACCESS_MAX_AGE_SECONDS,
  appendPrivateLobbyAccess,
  evaluateJoinRateLimit,
  normalizeInviteCode,
} from '@/lib/invite-access';
import { clampMaxPlayers } from '@/lib/lobby-validation';
import {
  evaluateRefreshCooldown,
  formatCooldownPolicyEs,
  formatRemainingCooldownEs,
  type RefreshCooldownStatus,
} from '@/lib/refresh-policy';
import {
  getCachedPlayerMatches,
  invalidatePlayerMatchCache,
  setCachedPlayerMatches,
} from '@/lib/match-cache';
import {
  DEFAULT_RIOT_PLATFORM,
  inferPlatformFromTag,
  normalizePlatform,
} from '@/lib/riot-regions';
import { LobbySettings } from '@/types/database.types';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

// Prevent concurrent refresh requests for the same lobby from bypassing cooldown checks.
const inFlightLobbyRefreshes = new Set<string>();

export async function addPlayerToLobby(
  lobbyId: string,
  gameName: string,
  tagLine: string,
  platform?: string | null,
) {
  try {
    if (isDemoLobbyId(lobbyId) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();

    const trimmedGameName = (gameName || '').trim();
    const trimmedTagLine = (tagLine || '').trim().replace(/^#/, '');

    if (!trimmedGameName || !trimmedTagLine) {
      return { error: 'Faltan campos obligatorios (Nombre o Tag).' };
    }

    if (trimmedGameName.length > 24 || trimmedTagLine.length > 8) {
      return { error: 'Formato de Riot ID inválido (longitud no válida).' };
    }

    // 1. Check ownership and lobby settings
    const { data: lobby, error: lobbyFetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by, settings')
      .eq('id', lobbyId)
      .single();

    if (lobbyFetchError || !lobby) {
      return { error: 'Sala no encontrada.' };
    }

    if (!lobby.created_by || lobby.created_by !== user.id) {
      return { error: 'Solo el creador de la sala puede añadir jugadores.' };
    }

    const settings = (lobby.settings || {}) as LobbySettings;

    // 2. Validate maxPlayers setting if configured (counting active players)
    if (typeof settings.maxPlayers === 'number' && settings.maxPlayers > 0) {
      const { count, error: countError } = await supabaseAdmin
        .from('lobby_players')
        .select('*', { count: 'exact', head: true })
        .eq('lobby_id', lobbyId)
        .eq('active', true);

      let activeCount = count;
      if (countError && countError.code === '42703') {
        const { count: legacyCount } = await supabaseAdmin
          .from('lobby_players')
          .select('*', { count: 'exact', head: true })
          .eq('lobby_id', lobbyId);
        activeCount = legacyCount;
      }

      if (typeof activeCount === 'number' && activeCount >= settings.maxPlayers) {
        return { error: `La sala ha alcanzado el límite máximo de ${settings.maxPlayers} jugadores.` };
      }
    }

    // 3. Resolve explicit platform (player choice -> lobby default -> la2) and fetch from Riot Games API
    const resolvedPlatform = normalizePlatform(
      platform ?? settings.defaultPlatform,
      DEFAULT_RIOT_PLATFORM,
    );
    const player = await getPlayerFullData(trimmedGameName, trimmedTagLine, resolvedPlatform);

    // 4. Upsert en public.players (persisting platform, with 42703 legacy fallback)
    const { error: playersError } = await supabaseAdmin
      .from('players')
      .upsert([{
        puuid: player.puuid,
        game_name: player.game_name,
        tag_line: player.tag_line,
        profile_icon_id: player.profile_icon_id,
        platform: player.platform,
      }]);

    if (playersError) {
      if (playersError.code === '42703') {
        const { error: legacyPlayersError } = await supabaseAdmin
          .from('players')
          .upsert([{
            puuid: player.puuid,
            game_name: player.game_name,
            tag_line: player.tag_line,
            profile_icon_id: player.profile_icon_id,
          }]);
        if (legacyPlayersError) throw legacyPlayersError;
      } else {
        throw playersError;
      }
    }

    // 5. Check existing participation (reactivate preserving baseline if previously soft-removed)
    const { data: existingRow, error: existingErr } = await supabaseAdmin
      .from('lobby_players')
      .select('active')
      .eq('lobby_id', lobbyId)
      .eq('player_puuid', player.puuid)
      .maybeSingle();

    if (!existingErr && existingRow) {
      if (existingRow.active !== false) {
        return { error: 'El jugador ya está en esta sala.' };
      }
      const { error: reactivateErr } = await supabaseAdmin
        .from('lobby_players')
        .update({ active: true, left_at: null })
        .eq('lobby_id', lobbyId)
        .eq('player_puuid', player.puuid);
      if (reactivateErr) throw reactivateErr;
    } else {
      const { error: lobbyPlayersError } = await supabaseAdmin
        .from('lobby_players')
        .insert([{
          lobby_id: lobbyId,
          player_puuid: player.puuid,
          start_absolute_lp: player.current_absolute_lp,
          start_wins: player.wins,
          start_losses: player.losses,
        }]);

      if (lobbyPlayersError) {
        if (lobbyPlayersError.code === '23505') {
          return { error: 'El jugador ya está en esta sala.' };
        }
        throw lobbyPlayersError;
      }
    }

    // 7. Insert primer snapshot en public.player_snapshots
    const { error: snapshotsError } = await supabaseAdmin
      .from('player_snapshots')
      .insert([{
        player_puuid: player.puuid,
        tier: player.tier,
        division: player.division,
        lp: player.lp,
        total_wins: player.wins,
        total_losses: player.losses,
      }]);

    if (snapshotsError) throw snapshotsError;

    return { success: true };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return { error: 'Debes iniciar sesión para añadir jugadores.' };
    }
    if (error instanceof RiotApiError) {
      if (error.status === 404) return { error: 'Jugador no encontrado. Revisa el Nombre y el Tag.' };
      if (error.status === 429) return { error: 'Demasiadas peticiones a Riot. Inténtalo en un momento.' };
      if (error.status === 401 || error.status === 403) return { error: 'La API Key de Riot ha expirado o es inválida.' };
      if (error.status === 408) return { error: 'El servidor de Riot tardó demasiado en responder.' };
      if (error.status && error.status >= 500) return { error: 'Los servidores de Riot están fallando en este momento.' };
    }
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    console.error('Error al añadir jugador:', errMsg);
    return { error: 'Ocurrió un error al añadir al jugador.' };
  }
}

/**
 * Open invite-link join flow (`/join/[code]`) — no Magic Link required for friends.
 * Protected by per-IP sliding-window rate limit, owner `invites_open` toggle, and `maxPlayers` cap.
 */
export async function joinLobbyByCode(
  rawCode: string,
  gameName: string,
  tagLine: string,
  platform?: string | null,
): Promise<{ success?: boolean; lobbyId?: string; error?: string }> {
  try {
    const code = normalizeInviteCode(rawCode);
    if (!code || code.length < 4) {
      return { error: 'Código de invitación inválido.' };
    }

    const demoLobby = getDemoLobbyByInviteCode(code);
    if (demoLobby || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura. Puedes ver el marcador completo.' };
    }

    const headerStore = await headers();
    const forwardedFor = headerStore.get('x-forwarded-for') || headerStore.get('x-real-ip') || 'unknown';
    const clientIp = forwardedFor.split(',')[0]?.trim() || 'unknown';

    const rl = evaluateJoinRateLimit(`join:${clientIp}`);
    if (!rl.allowed) {
      return {
        error: `Demasiados intentos seguidos. Espera ${Math.ceil(rl.retryAfterSeconds / 60)} min e inténtalo de nuevo.`,
      };
    }

    const trimmedGameName = (gameName || '').trim();
    const trimmedTagLine = (tagLine || '').trim().replace(/^#/, '');

    if (!trimmedGameName || !trimmedTagLine) {
      return { error: 'Completa tu nombre de invocador y TAG.' };
    }
    if (trimmedGameName.length > 24 || trimmedTagLine.length > 8) {
      return { error: 'Formato de Riot ID inválido.' };
    }

    const { data: lobby, error: lobbyError } = await supabaseAdmin
      .from('lobbies')
      .select('id, end_date, settings, visibility, invites_open')
      .eq('invite_code', code)
      .maybeSingle();

    if (lobbyError && lobbyError.code === '42703') {
      return { error: 'Aplica la migración 008 en Supabase para activar enlaces de invitación.' };
    }

    if (lobbyError || !lobby) {
      return { error: 'Enlace de invitación no válido o expirado.' };
    }

    if (lobby.invites_open === false) {
      return { error: 'El creador pausó temporalmente las inscripciones en esta sala.' };
    }

    if (new Date(lobby.end_date).getTime() <= Date.now()) {
      return { error: 'Esta carrera ya ha finalizado.' };
    }

    const settings = (lobby.settings || {}) as LobbySettings;
    const maxPlayers = clampMaxPlayers(Number(settings.maxPlayers) || 10);

    const { count, error: countError } = await supabaseAdmin
      .from('lobby_players')
      .select('*', { count: 'exact', head: true })
      .eq('lobby_id', lobby.id)
      .eq('active', true);

    let activeCount = count ?? 0;
    if (countError && countError.code === '42703') {
      const { count: legacyCount } = await supabaseAdmin
        .from('lobby_players')
        .select('*', { count: 'exact', head: true })
        .eq('lobby_id', lobby.id);
      activeCount = legacyCount ?? 0;
    }

    if (activeCount >= maxPlayers) {
      return { error: `La sala alcanzó su límite máximo de ${maxPlayers} jugadores.` };
    }

    const resolvedPlatform = normalizePlatform(
      platform ?? settings.defaultPlatform,
      DEFAULT_RIOT_PLATFORM,
    );
    const player = await getPlayerFullData(trimmedGameName, trimmedTagLine, resolvedPlatform);

    // Upsert players with platform fallback
    const { error: playersError } = await supabaseAdmin
      .from('players')
      .upsert([{
        puuid: player.puuid,
        game_name: player.game_name,
        tag_line: player.tag_line,
        profile_icon_id: player.profile_icon_id,
        platform: player.platform,
      }]);

    if (playersError) {
      if (playersError.code === '42703') {
        await supabaseAdmin
          .from('players')
          .upsert([{
            puuid: player.puuid,
            game_name: player.game_name,
            tag_line: player.tag_line,
            profile_icon_id: player.profile_icon_id,
          }]);
      } else {
        throw playersError;
      }
    }

    // Check existing row (prevent baseline reset exploit on rejoin)
    const { data: existingRow, error: existingErr } = await supabaseAdmin
      .from('lobby_players')
      .select('active')
      .eq('lobby_id', lobby.id)
      .eq('player_puuid', player.puuid)
      .maybeSingle();

    if (!existingErr && existingRow) {
      if (existingRow.active !== false) {
        return { error: 'Esta cuenta ya está inscrita en la sala.' };
      }
      await supabaseAdmin
        .from('lobby_players')
        .update({ active: true, left_at: null })
        .eq('lobby_id', lobby.id)
        .eq('player_puuid', player.puuid);
    } else {
      const { error: insertErr } = await supabaseAdmin
        .from('lobby_players')
        .insert([{
          lobby_id: lobby.id,
          player_puuid: player.puuid,
          start_absolute_lp: player.current_absolute_lp,
          start_wins: player.wins,
          start_losses: player.losses,
        }]);

      if (insertErr) {
        if (insertErr.code === '23505') {
          return { error: 'Esta cuenta ya está inscrita en la sala.' };
        }
        throw insertErr;
      }
    }

    await supabaseAdmin
      .from('player_snapshots')
      .insert([{
        player_puuid: player.puuid,
        tier: player.tier,
        division: player.division,
        lp: player.lp,
        total_wins: player.wins,
        total_losses: player.losses,
      }]);

    // Grant private-room access cookie automatically when joining a private lobby
    if (lobby.visibility === 'private') {
      const cookieStore = await cookies();
      const existing = cookieStore.get(PRIVATE_ACCESS_COOKIE_NAME)?.value;
      const nextVal = appendPrivateLobbyAccess(existing, lobby.id);
      const isHttps = headerStore.get('x-forwarded-proto') === 'https';
      cookieStore.set({
        name: PRIVATE_ACCESS_COOKIE_NAME,
        value: nextVal,
        httpOnly: true,
        sameSite: 'lax',
        secure: isHttps,
        path: '/',
        maxAge: PRIVATE_ACCESS_MAX_AGE_SECONDS,
      });
    }

    return { success: true, lobbyId: lobby.id };
  } catch (error: unknown) {
    if (error instanceof RiotApiError) {
      if (error.status === 404) return { error: 'Invocador no encontrado. Revisa el nombre, TAG y servidor.' };
      if (error.status === 429) return { error: 'Demasiadas peticiones a Riot. Inténtalo en un momento.' };
      if (error.status === 401 || error.status === 403) return { error: 'La API Key de Riot no está disponible en este momento.' };
      if (error.status === 408) return { error: 'Riot tardó demasiado en responder. Inténtalo nuevamente.' };
    }
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    console.error('Error in joinLobbyByCode:', errMsg);
    return { error: 'No se pudo completar la inscripción.' };
  }
}

interface LobbyPlayerWithProfile {
  player_puuid: string;
  players: {
    game_name: string;
    tag_line: string;
    platform?: string | null;
  } | {
    game_name: string;
    tag_line: string;
    platform?: string | null;
  }[] | null;
}

export interface RefreshLobbyResult {
  success?: boolean;
  error?: string;
  cooldownStatus?: RefreshCooldownStatus;
}

export async function refreshLobbyPlayers(lobbyId: string): Promise<RefreshLobbyResult> {
  let lockAcquired = false;
  try {
    if (isDemoLobbyId(lobbyId) || isExplicitDemoMode() || !hasConfiguredSupabaseAdmin()) {
      return { error: 'Las salas de demostración son de solo lectura.' };
    }

    const user = await requireAuth();

    // Check ownership, settings, and plan_tier (with graceful fallback if plan_tier is not migrated yet)
    let createdBy: string | null = null;
    let existingSettings: LobbySettings = {};
    let planTier: string | null = 'free';

    const { data: lobbyWithTier, error: lobbyFetchError } = await supabaseAdmin
      .from('lobbies')
      .select('created_by, settings, plan_tier')
      .eq('id', lobbyId)
      .single();

    if (lobbyFetchError && lobbyFetchError.code === '42703') {
      const { data: legacyLobby, error: legacyError } = await supabaseAdmin
        .from('lobbies')
        .select('created_by, settings')
        .eq('id', lobbyId)
        .single();

      if (legacyError || !legacyLobby) {
        return { error: 'Sala no encontrada.' };
      }
      createdBy = legacyLobby.created_by;
      existingSettings = (legacyLobby.settings || {}) as LobbySettings;
    } else if (lobbyFetchError || !lobbyWithTier) {
      return { error: 'Sala no encontrada.' };
    } else {
      createdBy = lobbyWithTier.created_by;
      existingSettings = (lobbyWithTier.settings || {}) as LobbySettings;
      planTier = typeof lobbyWithTier.plan_tier === 'string' ? lobbyWithTier.plan_tier : 'free';
    }

    if (!createdBy || createdBy !== user.id) {
      return { error: 'Solo el creador de la sala puede actualizar los datos de los jugadores.' };
    }

    if (inFlightLobbyRefreshes.has(lobbyId)) {
      return { error: 'Ya hay una actualización en curso para esta sala. Espera unos segundos.' };
    }

    let typedLobbyPlayers: LobbyPlayerWithProfile[] = [];
    const { data: lobbyPlayersWithPlatform, error: fetchError } = await supabaseAdmin
      .from('lobby_players')
      .select('player_puuid, players(game_name, tag_line, platform)')
      .eq('lobby_id', lobbyId)
      .eq('active', true);

    if (fetchError && fetchError.code === '42703') {
      const { data: legacyLobbyPlayers, error: legacyFetchError } = await supabaseAdmin
        .from('lobby_players')
        .select('player_puuid, players(game_name, tag_line)')
        .eq('lobby_id', lobbyId);
      if (legacyFetchError || !legacyLobbyPlayers) throw legacyFetchError;
      typedLobbyPlayers = legacyLobbyPlayers as unknown as LobbyPlayerWithProfile[];
    } else if (fetchError || !lobbyPlayersWithPlatform) {
      throw fetchError;
    } else {
      typedLobbyPlayers = lobbyPlayersWithPlatform as unknown as LobbyPlayerWithProfile[];
    }

    const puuids = typedLobbyPlayers.map((lp) => lp.player_puuid).filter(Boolean);

    // Resolve persisted last refresh timestamp (settings JSONB, falling back to newest snapshot)
    let lastRefreshedAt = existingSettings.lastRefreshedAt ?? null;
    if (!lastRefreshedAt && puuids.length > 0) {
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

    // Server-enforced per-lobby cooldown check before making ANY Riot API calls
    const currentCooldown = evaluateRefreshCooldown({
      planTier,
      settings: existingSettings,
      lastRefreshedAt,
    });

    if (!currentCooldown.canRefresh) {
      return {
        error: `Esta sala tiene un cooldown de ${formatCooldownPolicyEs(currentCooldown.cooldownMinutes)}. Podrás actualizar nuevamente en ${formatRemainingCooldownEs(currentCooldown.remainingSeconds)}.`,
        cooldownStatus: currentCooldown,
      };
    }

    inFlightLobbyRefreshes.add(lobbyId);
    lockAcquired = true;

    const newSnapshots = [];

    // Iterar secuencialmente para cuidar el Rate Limit (Development/Production key limits)
    for (const lp of typedLobbyPlayers) {
      if (!lp.players) continue;
      const p = Array.isArray(lp.players) ? lp.players[0] : lp.players;
      if (!p) continue;

      try {
        const playerPlatform = p.platform
          ? normalizePlatform(p.platform)
          : existingSettings.defaultPlatform
            ? normalizePlatform(existingSettings.defaultPlatform)
            : inferPlatformFromTag(p.tag_line, DEFAULT_RIOT_PLATFORM);

        const data = await getPlayerFullData(p.game_name, p.tag_line, playerPlatform);
        
        // Actualizar el perfil (por si cambió el ícono o el nombre de invocador)
        await supabaseAdmin
          .from('players')
          .update({
            game_name: data.game_name,
            tag_line: data.tag_line,
            profile_icon_id: data.profile_icon_id,
          })
          .eq('puuid', data.puuid);

        newSnapshots.push({
          player_puuid: data.puuid,
          tier: data.tier,
          division: data.division,
          lp: data.lp,
          total_wins: data.wins,
          total_losses: data.losses,
        });
        
        await new Promise((res) => setTimeout(res, 150));
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : 'Error desconocido';
        console.error(`Error refrescando jugador ${p.game_name}:`, errMsg);
        if (err instanceof RiotApiError && (err.status === 401 || err.status === 403 || err.status === 429)) {
          break; // Stop trying to refresh other players if the key is invalid or rate limited
        }
      }
    }

    if (newSnapshots.length > 0) {
      const { error: insertError } = await supabaseAdmin
        .from('player_snapshots')
        .insert(newSnapshots);
      
      if (insertError) throw insertError;
    }

    const refreshedAt = new Date().toISOString();
    const updatedSettings: LobbySettings = {
      ...existingSettings,
      lastRefreshedAt: refreshedAt,
    };

    const { error: settingsUpdateError } = await supabaseAdmin
      .from('lobbies')
      .update({ settings: updatedSettings })
      .eq('id', lobbyId);

    if (settingsUpdateError) {
      console.error('Error persisting lastRefreshedAt in lobby settings:', settingsUpdateError);
    }

    // Invalidate server match cache for refreshed players so subsequent expansions pick up fresh games
    invalidatePlayerMatchCache(puuids);

    const updatedCooldown = evaluateRefreshCooldown({
      planTier,
      settings: updatedSettings,
      lastRefreshedAt: refreshedAt,
    });

    return { success: true, cooldownStatus: updatedCooldown };
  } catch (error: unknown) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return { error: 'Debes iniciar sesión para actualizar los jugadores.' };
    }
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    console.error('Error al actualizar jugadores:', errMsg);
    return { error: 'Ocurrió un error al actualizar los datos.' };
  } finally {
    if (lockAcquired) {
      inFlightLobbyRefreshes.delete(lobbyId);
    }
  }
}

export async function getPlayerMatchesAction(puuid: string): Promise<PlayerMatchesResult> {
  try {
    if (puuid.startsWith('demo-') || !hasConfiguredSupabaseAdmin()) {
      return await getPlayerRecentMatchesWithMeta(puuid, 'LAS');
    }

    const cached = getCachedPlayerMatches(puuid);
    if (cached) {
      return cached;
    }

    let tagLine = 'LAS';
    let platform: string | null = null;

    const { data: playerWithPlatform, error: playerErr } = await supabaseAdmin
      .from('players')
      .select('tag_line, platform')
      .eq('puuid', puuid)
      .single();

    if (playerErr && playerErr.code === '42703') {
      const { data: legacyPlayer } = await supabaseAdmin
        .from('players')
        .select('tag_line')
        .eq('puuid', puuid)
        .single();
      tagLine = legacyPlayer?.tag_line || 'LAS';
    } else if (playerWithPlatform) {
      tagLine = playerWithPlatform.tag_line || 'LAS';
      platform = playerWithPlatform.platform ?? null;
    }

    const result = await getPlayerRecentMatchesWithMeta(puuid, tagLine, platform);

    if (result.matches.length > 0) {
      setCachedPlayerMatches(puuid, result);
    }

    return result;
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : 'Error desconocido';
    console.error(`Error in getPlayerMatchesAction for ${puuid}:`, errMsg);
    return { matches: [], isDemo: false, reason: null };
  }
}
