import { createClient } from '@supabase/supabase-js';
import { getLobbyPlayers } from '@/app/actions/lobby-actions';
import { getDemoLobbyById } from '@/lib/demo-data';
import { hasConfiguredSupabase } from '@/lib/demo-mode';
import {
  normalizeScoringMode,
  normalizeVisibility,
  sortPlayersByScoringMode,
} from '@/lib/lobby-directory';
import { clampMaxPlayers } from '@/lib/lobby-validation';
import { OG_IMAGE_SIZE, renderLobbyOgImage } from '@/lib/og-lobby-card';
import type { LobbySettings } from '@/types/database.types';

export const alt = 'SoloQ Race — Standings';
export const size = OG_IMAGE_SIZE;
export const contentType = 'image/png';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default async function LobbyOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const demoLobby = getDemoLobbyById(id);

  let lobby: {
    id: string;
    name: string;
    end_date: string;
    visibility?: string | null;
    settings?: LobbySettings | null;
  } | null = null;

  if (demoLobby) {
    lobby = demoLobby;
  } else if (hasConfiguredSupabase()) {
    const { data } = await supabase
      .from('lobbies')
      .select('id, name, end_date, visibility, settings')
      .eq('id', id)
      .maybeSingle();

    if (data) {
      lobby = data;
    } else {
      const { data: legacy } = await supabase
        .from('lobbies')
        .select('id, name, end_date, settings')
        .eq('id', id)
        .maybeSingle();
      lobby = legacy;
    }
  }

  if (!lobby) {
    return renderLobbyOgImage(null);
  }

  const visibility = normalizeVisibility(lobby.visibility);
  const scoringMode = normalizeScoringMode(lobby.settings?.scoringMode);
  const maxPlayers = clampMaxPlayers(Number(lobby.settings?.maxPlayers) || 10);
  const remainingDays = Math.max(
    0,
    Math.ceil((new Date(lobby.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  );

  // Never leak player names/stats for private lobbies
  if (visibility === 'private') {
    return renderLobbyOgImage({
      name: lobby.name,
      remainingDays,
      playerCount: 0,
      maxPlayers,
      scoringMode,
      visibility,
      topPlayers: [],
    });
  }

  const rawPlayers = await getLobbyPlayers(id).catch(() => []);
  const normalized = rawPlayers.map((p) => ({
    game_name: p.game_name,
    tier: p.tier,
    division: p.division,
    lp: p.lp,
    delta: p.delta,
    current_absolute_lp: p.current_absolute_lp,
    winrate: p.winrate,
  }));
  const top3 = sortPlayersByScoringMode(normalized, scoringMode).slice(0, 3);

  return renderLobbyOgImage({
    name: lobby.name,
    remainingDays,
    playerCount: normalized.length,
    maxPlayers,
    scoringMode,
    visibility,
    topPlayers: top3,
  });
}
