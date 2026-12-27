import LeaderboardTable from '@/components/LeaderboardTable';
import LobbyViewTracker from '@/components/LobbyViewTracker';
import { createClient } from '@supabase/supabase-js';
import { notFound } from 'next/navigation';
import { Calendar, Eye } from 'lucide-react';
import LobbyAdminControls from '@/components/LobbyAdminControls';
import { getLobbyPlayers, getLobbyRefreshStatus } from '@/app/actions/lobby-actions';
import { getAuthUser } from '@/lib/auth';
import { getLatestDDragonVersion } from '@/lib/ddragon';
import { getDemoLobbyById } from '@/lib/demo-data';
import { hasConfiguredSupabase } from '@/lib/demo-mode';
import { formatCompactViews } from '@/lib/lobby-directory';
import { DEFAULT_RIOT_PLATFORM, normalizePlatform } from '@/lib/riot-regions';
import type { LobbySettings } from '@/types/database.types';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default async function LobbyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const demoLobby = getDemoLobbyById(id);

  let lobby: {
    id: string;
    name: string;
    end_date: string;
    created_by: string | null;
    views_count?: number | null;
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

  // Strictly read from Supabase cache (or built-in dataset) — zero Riot API calls on page load/reload.
  const [user, initialPlayers, initialRefreshStatus, ddragonVersion] = await Promise.all([
    isDemoLobby ? Promise.resolve(null) : getAuthUser(),
    getLobbyPlayers(id),
    getLobbyRefreshStatus(id),
    getLatestDDragonVersion(),
  ]);

  const isOwner = Boolean(!isDemoLobby && user && lobby.created_by && user.id === lobby.created_by);
  const defaultPlatform = normalizePlatform(lobby.settings?.defaultPlatform, DEFAULT_RIOT_PLATFORM);
  const viewsCount = typeof lobby.views_count === 'number' ? lobby.views_count : 0;

  const endDate = new Date(lobby.end_date);
  const now = new Date();
  const diffTime = endDate.getTime() - now.getTime();
  const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <LobbyViewTracker lobbyId={id} />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div className="space-y-2 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {lobby.name}
            </h1>

            <div className="flex items-center gap-4 flex-wrap text-xs sm:text-sm text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-slate-500" />
                {diffDays > 0 ? (
                  <>
                    Termina en <span className="text-emerald-300 font-semibold">{diffDays} días</span>
                  </>
                ) : (
                  <span className="text-rose-300 font-semibold">Finalizada</span>
                )}
              </span>

              {viewsCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <Eye className="w-4 h-4 text-slate-500" />
                  <span>{formatCompactViews(viewsCount)} visitas</span>
                </span>
              )}
            </div>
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
          initialPlayers={initialPlayers}
          initialRefreshStatus={initialRefreshStatus}
          ddragonVersion={ddragonVersion}
          defaultPlatform={defaultPlatform}
        />
      </div>
    </main>
  );
}
