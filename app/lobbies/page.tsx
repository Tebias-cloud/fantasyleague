import RecentLobbies from '@/components/RecentLobbies';
import { getAllLobbies } from '@/app/actions/lobby-actions';
import { DEMO_SHOWCASE_LOBBY_ID } from '@/lib/demo-data';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function AllLobbiesPage() {
  const allLobbies = await getAllLobbies();
  const hasShowcaseInList = allLobbies.some((lobby) => lobby.id === DEMO_SHOWCASE_LOBBY_ID);

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto space-y-10">
        <header className="space-y-3 border-b border-white/[0.06] pb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4AF5A]">
            Directorio Público
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Salas activas y recientes
          </h1>
          <p className="text-sm sm:text-base text-slate-400 max-w-2xl">
            Explora rankings, curvas de ELO e historiales SoloQ con acceso abierto sin iniciar sesión.
          </p>
        </header>

        {!hasShowcaseInList && (
          <div className="bg-[#10141D] border border-[#C89B3C]/25 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4AF5A]">
                <Sparkles className="w-3.5 h-3.5" />
                Sala Pública Interactiva
              </div>
              <p className="text-sm font-semibold text-white">
                SoloQ Challenge 2026 — Demo Pública
              </p>
              <p className="text-xs text-slate-400">
                Explora un ranking completo con gráficos de evolución de ELO e historial de partidas sin iniciar sesión.
              </p>
            </div>
            <Link
              href={`/lobbies/${DEMO_SHOWCASE_LOBBY_ID}`}
              className="inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold text-sm py-2.5 px-5 rounded-xl transition-colors shrink-0"
            >
              Ver sala demo
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        <RecentLobbies lobbies={allLobbies} title="Todas las salas" />
      </div>
    </main>
  );
}
