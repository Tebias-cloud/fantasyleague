import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import CreateLobbyForm from '@/components/CreateLobbyForm';

export default function NewLobbyPage() {
  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 max-w-2xl mx-auto space-y-5">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver a explorar
          </Link>

          <div className="space-y-1">
            <h1 className="font-display font-bold uppercase tracking-[0.03em] text-3xl sm:text-4xl leading-none text-white">
              Crear sala
            </h1>
            <p className="text-sm text-slate-400">
              Define nombre, duración y participantes para empezar a seguir el LP.
            </p>
          </div>
        </div>

        <CreateLobbyForm />
      </div>
    </main>
  );
}
