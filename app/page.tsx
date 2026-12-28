import Link from 'next/link';
import { Plus } from 'lucide-react';
import LobbyDirectory from '@/components/LobbyDirectory';
import { getLobbyDirectory } from '@/app/actions/lobby-actions';
import { getLatestDDragonVersion } from '@/lib/ddragon';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [lobbies, ddragonVersion] = await Promise.all([
    getLobbyDirectory(24),
    getLatestDDragonVersion(),
  ]);

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
        {/* Sharp Tool-First Header (comfortable breathing room on 360-390px) */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display font-bold uppercase tracking-[0.03em] text-3xl sm:text-4xl leading-none text-white">
              Carreras de SoloQ
            </h1>
            <p className="text-sm text-slate-400">
              Sigue el LP, rachas e historial de tu grupo.
            </p>
          </div>

          <Link
            href="/lobbies/new"
            className="inline-flex items-center justify-center gap-1.5 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-sm px-4 py-2.5 rounded-sm transition-colors shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Crear sala
          </Link>
        </header>

        {/* Immediate Search + Flat Tabs + Esports Lobby Grid */}
        <section aria-label="Salas más visitadas">
          <LobbyDirectory
            lobbies={lobbies}
            ddragonVersion={ddragonVersion}
            defaultSort="views"
          />
        </section>
      </div>
    </main>
  );
}
