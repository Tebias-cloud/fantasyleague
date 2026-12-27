import Link from 'next/link';
import { Trophy, ArrowLeft, Home } from 'lucide-react';

export default function LobbyNotFound() {
  return (
    <main className="min-h-screen bg-[#090B10] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md bg-[#10141D] border border-white/[0.08] rounded-2xl p-8 text-center space-y-6 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.85)]">
        <div className="w-14 h-14 bg-[#141923] rounded-2xl flex items-center justify-center mx-auto border border-[#C89B3C]/25">
          <Trophy className="w-7 h-7 text-[#D4AF5A]" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-white tracking-tight">Sala no encontrada</h1>
          <p className="text-slate-400 text-sm leading-relaxed">
            Esta sala no existe, el enlace es incorrecto o fue eliminada por su creador.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/lobbies"
            className="flex-1 inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold py-3 px-4 rounded-xl transition-colors text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> Ver salas
          </Link>
          <Link
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 hover:text-white font-medium py-3 px-4 rounded-xl transition-colors text-sm"
          >
            <Home className="w-4 h-4" /> Inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
