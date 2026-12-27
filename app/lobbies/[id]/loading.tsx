import { Loader2 } from 'lucide-react';

export default function LobbyDetailLoading() {
  return (
    <main className="min-h-screen bg-[#090B10] flex flex-col items-center justify-center py-20 px-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <Loader2 className="w-9 h-9 animate-spin text-[#D4AF5A]" />
        <p className="text-slate-400 font-medium text-sm">Cargando sala y estadísticas...</p>
      </div>
    </main>
  );
}
