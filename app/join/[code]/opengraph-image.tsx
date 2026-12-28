import { createClient } from '@supabase/supabase-js';
import { getLobbyPlayers } from '@/app/actions/lobby-actions';
import { getDemoLobbyByInviteCode } from '@/lib/demo-data';
import { hasConfiguredSupabaseAdmin } from '@/lib/demo-mode';
import { normalizeInviteCode } from '@/lib/invite-access';
import {
  normalizeScoringMode,
  normalizeVisibility,
  sortPlayersByScoringMode,
} from '@/lib/lobby-directory';
import { clampMaxPlayers } from '@/lib/lobby-validation';
import { OG_IMAGE_SIZE, renderLobbyOgImage } from '@/lib/og-lobby-card';
import type { LobbySettings } from '@/types/database.types';

export const alt = 'SoloQ Race — Invite';
export const size = OG_IMAGE_SIZE;
export const contentType = 'image/png';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

export default async function JoinOpenGraphImage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = normalizeInviteCode(rawCode);

  const demo = getDemoLobbyByInviteCode(code);
  let lobby: {
    id: string;
    name: string;
    end_date: string;
    visibility?: string | null;
    settings?: LobbySettings | null;
  } | null = null;

  if (demo) {
    lobby = demo;
  } else if (code && hasConfiguredSupabaseAdmin()) {
    const { data } = await supabaseAdmin
      .from('lobbies')
      .select('id, name, end_date, visibility, settings')
      .eq('invite_code', code)
      .maybeSingle();
    lobby = data;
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

  const rawPlayers = visibility === 'private' ? [] : await getLobbyPlayers(lobby.id).catch(() => []);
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
    isInvite: true,
    inviteCode: code,
    topPlayers: top3,
  });
}
