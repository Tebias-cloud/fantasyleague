import type { Metadata } from 'next';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import { ArrowLeft, Calendar, Trophy, Users } from 'lucide-react';
import JoinLobbyForm from '@/components/JoinLobbyForm';
import { getDemoLobbyByInviteCode, getDemoLobbyPlayers } from '@/lib/demo-data';
import { hasConfiguredSupabaseAdmin } from '@/lib/demo-mode';
import { getDict } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import { normalizeInviteCode } from '@/lib/invite-access';
import {
  normalizeScoringMode,
  normalizeVisibility,
  type LobbyVisibility,
} from '@/lib/lobby-directory';
import { clampMaxPlayers } from '@/lib/lobby-validation';
import { DEFAULT_RIOT_PLATFORM, normalizePlatform } from '@/lib/riot-regions';
import type { LobbySettings } from '@/types/database.types';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-role-key';
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code: rawCode } = await params;
  const code = normalizeInviteCode(rawCode);
  const demo = getDemoLobbyByInviteCode(code);

  let name: string | null = demo?.name ?? null;
  let visibility = demo ? demo.visibility : 'public';

  if (!demo && code && hasConfiguredSupabaseAdmin()) {
    const { data } = await supabaseAdmin
      .from('lobbies')
      .select('name, visibility')
      .eq('invite_code', code)
      .maybeSingle();
    if (data?.name) {
      name = data.name;
      visibility = normalizeVisibility(data.visibility);
    }
  }

  if (!name) {
    return { title: 'Invite — SoloQ Race' };
  }

  const title = `Join ${name} — SoloQ Race`;
  const description =
    visibility === 'private'
      ? `You were invited to join a private SoloQ Race room (${name}).`
      : `Join ${name} on SoloQ Race and compete for SoloQ LP gains with your squad.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/join/${code}`,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function JoinLobbyPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const [{ code: rawCode }, locale] = await Promise.all([params, getServerLocale()]);
  const t = getDict(locale);
  const code = normalizeInviteCode(rawCode);

  let lobby: {
    id: string;
    name: string;
    end_date: string;
    visibility: LobbyVisibility;
    invites_open: boolean;
    settings: LobbySettings;
    player_count: number;
    is_demo: boolean;
  } | null = null;

  const demo = getDemoLobbyByInviteCode(code);
  if (demo) {
    lobby = {
      id: demo.id,
      name: demo.name,
      end_date: demo.end_date,
      visibility: demo.visibility,
      invites_open: demo.invites_open,
      settings: demo.settings,
      player_count: getDemoLobbyPlayers(demo.id).length,
      is_demo: true,
    };
  } else if (code && hasConfiguredSupabaseAdmin()) {
    const { data, error } = await supabaseAdmin
      .from('lobbies')
      .select('id, name, end_date, visibility, invites_open, settings')
      .eq('invite_code', code)
      .maybeSingle();

    if (!error && data) {
      const { count, error: countErr } = await supabaseAdmin
        .from('lobby_players')
        .select('*', { count: 'exact', head: true })
        .eq('lobby_id', data.id)
        .eq('active', true);

      let playerCount = count ?? 0;
      if (countErr && countErr.code === '42703') {
        const { count: legacyCount } = await supabaseAdmin
          .from('lobby_players')
          .select('*', { count: 'exact', head: true })
          .eq('lobby_id', data.id);
        playerCount = legacyCount ?? 0;
      }

      lobby = {
        id: data.id,
        name: data.name,
        end_date: data.end_date,
        visibility: normalizeVisibility(data.visibility),
        invites_open: data.invites_open !== false,
        settings: ((data.settings as LobbySettings | null) || {}),
        player_count: playerCount,
        is_demo: false,
      };
    }
  }

  if (!lobby) {
    return (
      <main className="min-h-screen bg-[#090B10] text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg mx-auto bg-[#10141D] border border-white/[0.08] rounded-sm p-6 space-y-4">
          <h1 className="font-display font-bold uppercase tracking-[0.04em] text-2xl text-white">
            {t.join.invalidTitle}
          </h1>
          <p className="text-sm text-slate-400">{t.join.invalidDesc}</p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF5A] hover:text-[#E5C67A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.lobby.backHome}
          </Link>
        </div>
      </main>
    );
  }

  const maxPlayers = clampMaxPlayers(Number(lobby.settings.maxPlayers) || 10);
  const scoringMode = normalizeScoringMode(lobby.settings.scoringMode);
  const defaultPlatform = normalizePlatform(lobby.settings.defaultPlatform, DEFAULT_RIOT_PLATFORM);
  const diffDays = Math.max(
    0,
    Math.ceil((new Date(lobby.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  );
  const isFinished = diffDays <= 0;
  const isFull = lobby.player_count >= maxPlayers;

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 max-w-xl mx-auto space-y-6">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t.lobby.backHome}
          </Link>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D4AF5A]">
              <Trophy className="w-3.5 h-3.5" />
              <span>{t.join.eyebrow}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">
                {scoringMode === 'absolute_elo' ? t.lobby.scoringElo : t.lobby.scoringLp}
              </span>
            </div>

            <h1 className="font-display font-bold uppercase tracking-[0.03em] text-3xl sm:text-4xl leading-none text-white">
              {lobby.name}
            </h1>

            <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  <strong className="text-slate-200 font-semibold">{lobby.player_count}</strong> /{' '}
                  {maxPlayers} {t.join.slots}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                {isFinished ? (
                  <span className="text-rose-300 font-semibold">{t.join.finished}</span>
                ) : (
                  <span>
                    <strong className="text-emerald-300 font-semibold">{diffDays}</strong>{' '}
                    {t.join.daysLeft}
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        <JoinLobbyForm
          inviteCode={code}
          lobbyId={lobby.id}
          defaultPlatform={defaultPlatform}
          visibility={lobby.visibility}
          invitesOpen={lobby.invites_open}
          isFull={isFull}
          isFinished={isFinished}
          isDemoLobby={lobby.is_demo}
          locale={locale}
        />
      </div>
    </main>
  );
}
