import Link from 'next/link';
import { Plus } from 'lucide-react';
import LobbyDirectory from '@/components/LobbyDirectory';
import { getLobbyDirectory } from '@/app/actions/lobby-actions';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const lobbies = await getLobbyDirectory(24);

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.09),transparent_70%)]"
      />

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
        {/* Compact Tool-First Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.06]">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Carreras de SoloQ entre amigos
            </h1>
            <p className="text-sm text-slate-400">
              Sigue el LP, rachas e historial de tu grupo.
            </p>
          </div>

          <Link
            href="/lobbies/new"
            className="inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Crear sala
          </Link>
        </header>

        {/* Immediate Search + Most Visited Lobbies */}
        <section aria-label="Salas más visitadas">
          <LobbyDirectory lobbies={lobbies} defaultSort="views" />
        </section>
      </div>
    </main>
  );
}
