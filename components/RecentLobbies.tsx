import Link from 'next/link';
import { Trophy, Calendar, ArrowRight, Swords } from 'lucide-react';

interface Lobby {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  active: boolean;
}

interface RecentLobbiesProps {
  lobbies: Lobby[];
  title?: string;
}

export default function RecentLobbies({ lobbies, title = 'Salas activas recientes' }: RecentLobbiesProps) {
  if (!lobbies || lobbies.length === 0) {
    return (
      <div className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-10 text-center">
        <div className="w-11 h-11 bg-white/[0.04] rounded-xl flex items-center justify-center mx-auto mb-4 border border-white/[0.08]">
          <Swords className="w-5 h-5 text-slate-400" />
        </div>
        <h4 className="text-base font-semibold text-slate-200">No hay salas activas todavía</h4>
        <p className="text-slate-400 text-sm mt-1">Crea la primera sala usando el formulario para comenzar.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#141923] border border-[#C89B3C]/25 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-[#D4AF5A]" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">{title}</h3>
            <p className="text-xs text-slate-500">Acceso público sin inicio de sesión</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3.5 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar">
        {lobbies.map((lobby) => {
          const endDate = new Date(lobby.end_date);
          const now = new Date();
          const diffTime = endDate.getTime() - now.getTime();
          const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

          return (
            <div
              key={lobby.id}
              className="group bg-[#10141D] border border-white/[0.07] hover:border-[#C89B3C]/35 rounded-2xl p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      diffDays > 0 ? 'bg-emerald-400' : 'bg-slate-600'
                    }`}
                  />
                  <h4 className="text-base sm:text-lg font-semibold text-slate-100 group-hover:text-white transition-colors truncate">
                    {lobby.name}
                  </h4>
                  {lobby.id.startsWith('demo-') && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#C89B3C]/10 border border-[#C89B3C]/25 text-[#D4AF5A]">
                      Demo Pública
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-400 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    {diffDays > 0 ? (
                      <>
                        Termina en <span className="text-slate-200 font-medium">{diffDays} días</span>
                      </>
                    ) : (
                      <span className="text-rose-400 font-medium">Finalizada</span>
                    )}
                  </span>
                </div>
              </div>

              <Link
                href={`/lobbies/${lobby.id}`}
                className="inline-flex items-center justify-center gap-2 bg-white/[0.04] hover:bg-[#C89B3C] text-slate-200 hover:text-[#090B10] font-medium text-sm py-2.5 px-5 rounded-xl transition-colors border border-white/[0.08] hover:border-[#C89B3C] shrink-0 group/btn"
              >
                Entrar a la sala
                <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-0.5" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
