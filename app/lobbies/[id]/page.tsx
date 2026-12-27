import LeaderboardTable from '@/components/LeaderboardTable';
import { createClient } from '@supabase/supabase-js';
import { notFound } from 'next/navigation';
import { Calendar } from 'lucide-react';
import LobbyAdminControls from '@/components/LobbyAdminControls';
import { DemoBannerBar } from '@/components/DemoBannerBar';
import { getLobbyPlayers, getLobbyRefreshStatus } from '@/app/actions/lobby-actions';
import { getAuthUser } from '@/lib/auth';
import { getLatestDDragonVersion } from '@/lib/ddragon';
import { getDemoLobbyById } from '@/lib/demo-data';
import { getDemoModeInfo, hasConfiguredSupabase } from '@/lib/demo-mode';
import { DEFAULT_RIOT_PLATFORM, normalizePlatform } from '@/lib/riot-regions';
import type { LobbySettings } from '@/types/database.types';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default async function LobbyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const globalDemoInfo = getDemoModeInfo();
  const demoLobby = getDemoLobbyById(id);

  let lobby: {
    id: string;
    name: string;
    end_date: string;
    created_by: string | null;
    settings?: LobbySettings | null;
  } | null = null;
  let isDemoLobby = false;

  if (demoLobby) {
    lobby = demoLobby;
    isDemoLobby = true;
  } else {
    if (!hasConfiguredSupabase()) {
      notFound();
    }

    const { data, error } = await supabase
      .from('lobbies')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116' || error.code === '22P02') {
        notFound();
      }
      console.error('Error fetching lobby:', error);
      throw new Error('Error al cargar la sala.');
    }

    lobby = data;
  }

  if (!lobby) {
    notFound();
  }

  // Strictly read from Supabase cache (or demo dataset) — zero Riot API calls on page load/reload.
  const [user, initialPlayers, initialRefreshStatus, ddragonVersion] = await Promise.all([
    isDemoLobby ? Promise.resolve(null) : getAuthUser(),
    getLobbyPlayers(id),
    getLobbyRefreshStatus(id),
    getLatestDDragonVersion(),
  ]);

  const isOwner = Boolean(!isDemoLobby && user && lobby.created_by && user.id === lobby.created_by);
  const defaultPlatform = normalizePlatform(lobby.settings?.defaultPlatform, DEFAULT_RIOT_PLATFORM);

  const endDate = new Date(lobby.end_date);
  const now = new Date();
  const diffTime = endDate.getTime() - now.getTime();
  const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip py-10 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto space-y-8">
        {isDemoLobby && !globalDemoInfo.isDemo && (
          <DemoBannerBar reason="demo_lobby" showShowcaseLink={false} compact />
        )}

        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4AF5A]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C89B3C]" />
                Competencia SoloQ
              </span>
              {isDemoLobby && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#C89B3C]/10 border border-[#C89B3C]/25 text-[#D4AF5A]">
                  Demo Pública
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {lobby.name}
            </h1>

            <p className="inline-flex items-center gap-2 text-sm text-slate-400 tabular-nums">
              <Calendar className="w-4 h-4 text-slate-500" />
              {diffDays > 0 ? (
                <>
                  Termina en <span className="text-emerald-300 font-semibold">{diffDays} días</span>
                </>
              ) : (
                <span className="text-rose-300 font-semibold">Torneo finalizado</span>
              )}
            </p>
          </div>

          <LobbyAdminControls
            lobbyId={lobby.id}
            initialName={lobby.name}
            initialEndDate={lobby.end_date}
            isOwner={isOwner}
          />
        </header>

        <LeaderboardTable
          lobbyId={id}
          isOwner={isOwner}
          isDemoLobby={isDemoLobby}
          globalDemoActive={globalDemoInfo.isDemo}
          initialPlayers={initialPlayers}
          initialRefreshStatus={initialRefreshStatus}
          ddragonVersion={ddragonVersion}
          defaultPlatform={defaultPlatform}
        />
      </div>
    </main>
  );
}
