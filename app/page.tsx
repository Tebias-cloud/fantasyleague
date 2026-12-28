import HomeSpotlight from '@/components/HomeSpotlight';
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

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Compact Header (single CTA lives in Navbar — zero duplication) */}
        <header className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
            <h1 className="font-display font-bold uppercase tracking-[0.03em] text-3xl sm:text-4xl leading-none text-white">
              Carreras de SoloQ
            </h1>
            <p className="text-sm text-slate-400">
              Sigue el LP, rachas e historial de tu grupo.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {lobbies.length} {lobbies.length === 1 ? 'sala activa' : 'salas activas'}
          </span>
        </header>

        {/* Above-the-fold Esports Hook: Featured Race + Top Climbers */}
        <HomeSpotlight lobbies={lobbies} ddragonVersion={ddragonVersion} />

        {/* Search + Flat Tabs + 3-col Desktop Grid */}
        <section aria-label="Salas públicas">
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
