'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Clock,
  Crown,
  Eye,
  Search,
  Swords,
  Users,
  X,
} from 'lucide-react';
import {
  filterAndSortLobbies,
  formatCompactLeaderRank,
  formatCompactViews,
  type LobbyDirectoryItem,
  type LobbySortOrder,
} from '@/lib/lobby-directory';
import { RIOT_PLATFORM_MAP } from '@/lib/riot-regions';

interface LobbyDirectoryProps {
  lobbies: LobbyDirectoryItem[];
  defaultSort?: LobbySortOrder;
  sectionLabel?: string;
}

const SORT_OPTIONS: Array<{ value: LobbySortOrder; label: string }> = [
  { value: 'views', label: 'Más visitadas' },
  { value: 'recent', label: 'Más recientes' },
  { value: 'players', label: 'Más jugadores' },
];

function getRemainingDays(endDateIso: string): number {
  const endMs = new Date(endDateIso).getTime();
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));
}

export default function LobbyDirectory({
  lobbies,
  defaultSort = 'views',
  sectionLabel,
}: LobbyDirectoryProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<LobbySortOrder>(defaultSort);

  const visibleLobbies = useMemo(
    () => filterAndSortLobbies(lobbies, query, sortBy),
    [lobbies, query, sortBy],
  );

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Más visitadas';

  return (
    <div className="space-y-5">
      {/* Search + Sort Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar sala o Riot ID..."
            aria-label="Buscar sala o Riot ID"
            className="w-full bg-[#10141D] border border-white/[0.08] hover:border-white/[0.14] focus:border-[#C89B3C]/50 rounded-xl pl-10 pr-9 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Sort Segmented Control */}
        <div
          role="group"
          aria-label="Ordenar salas"
          className="inline-flex items-center p-1 rounded-xl bg-[#10141D] border border-white/[0.08] shrink-0 overflow-x-auto"
        >
          {SORT_OPTIONS.map((option) => {
            const active = sortBy === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSortBy(option.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C89B3C]/15 text-[#D4AF5A] border border-[#C89B3C]/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle count line */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="font-medium text-slate-400">
          {sectionLabel ?? activeSortLabel}
        </span>
        <span className="tabular-nums">
          {visibleLobbies.length} {visibleLobbies.length === 1 ? 'sala' : 'salas'}
        </span>
      </div>

      {/* Empty state */}
      {visibleLobbies.length === 0 ? (
        <div className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-10 text-center space-y-2.5">
          <div className="w-10 h-10 bg-white/[0.04] rounded-xl flex items-center justify-center mx-auto border border-white/[0.08]">
            <Swords className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-sm font-medium text-slate-200">
            {query.trim()
              ? `Sin resultados para "${query.trim()}"`
              : 'Todavía no hay salas disponibles'}
          </p>
          {query.trim() && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-medium text-[#D4AF5A] hover:text-[#E5C67A] cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          )}
        </div>
      ) : (
        /* Scannable 2-column Lobby Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleLobbies.map((lobby) => {
            const diffDays = getRemainingDays(lobby.end_date);
            const isActive = diffDays > 0;
            const leader = lobby.leader;
            const deltaPositive = (leader?.delta ?? 0) >= 0;
            const shownPlatforms = lobby.platforms.slice(0, 3);
            const extraPlatforms = Math.max(0, lobby.platforms.length - shownPlatforms.length);

            return (
              <Link
                key={lobby.id}
                href={`/lobbies/${lobby.id}`}
                className="group bg-[#10141D] border border-white/[0.08] hover:border-[#C89B3C]/40 rounded-2xl p-5 transition-colors flex flex-col justify-between gap-4"
              >
                {/* Row 1: Status + Name + Views */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isActive ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                    />
                    <h2 className="text-base font-semibold text-slate-100 group-hover:text-white transition-colors truncate">
                      {lobby.name}
                    </h2>
                  </div>

                  <span
                    title={`${lobby.views_count} visitas`}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums shrink-0 bg-[#0A0D13] border border-white/[0.06] rounded-md px-2 py-0.5"
                  >
                    <Eye className="w-3 h-3 text-slate-500" />
                    {formatCompactViews(lobby.views_count)}
                  </span>
                </div>

                {/* Row 2: Leader + Delta LP */}
                {leader ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0A0D13] border border-white/[0.06] px-3.5 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Crown className="w-3.5 h-3.5 text-[#D4AF5A] shrink-0" />
                      <span className="text-sm font-medium text-slate-100 truncate">
                        {leader.game_name}
                      </span>
                      <span className="text-xs text-slate-500 truncate hidden sm:inline">
                        {formatCompactLeaderRank(leader)}
                      </span>
                    </div>

                    <span
                      className={`text-xs font-semibold tabular-nums shrink-0 px-2 py-0.5 rounded-md border ${
                        deltaPositive
                          ? 'text-emerald-300 bg-emerald-500/[0.08] border-emerald-500/20'
                          : 'text-rose-300 bg-rose-500/[0.08] border-rose-500/20'
                      }`}
                    >
                      {leader.delta > 0 ? `+${leader.delta}` : leader.delta} LP
                    </span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#0A0D13] border border-white/[0.06] px-3.5 py-2.5 text-xs text-slate-500">
                    Sin participantes aún
                  </div>
                )}

                {/* Row 3: Players · Remaining Days · Regions · Hover Arrow */}
                <div className="flex items-center justify-between gap-3 text-xs text-slate-400 tabular-nums">
                  <div className="flex items-center gap-3.5 min-w-0 flex-wrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <span>
                        <strong className="text-slate-200 font-medium">{lobby.player_count}</strong>{' '}
                        {lobby.player_count === 1 ? 'jugador' : 'jugadores'}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {isActive ? (
                        <span>{diffDays}d restantes</span>
                      ) : (
                        <span className="text-rose-300">Finalizada</span>
                      )}
                    </span>

                    {shownPlatforms.length > 0 && (
                      <div className="hidden sm:flex items-center gap-1">
                        {shownPlatforms.map((plat) => (
                          <span
                            key={plat}
                            className="text-[10px] font-medium text-slate-400 bg-white/[0.04] border border-white/[0.07] px-1.5 py-0.5 rounded"
                          >
                            {RIOT_PLATFORM_MAP[plat].code}
                          </span>
                        ))}
                        {extraPlatforms > 0 && (
                          <span className="text-[10px] text-slate-500">+{extraPlatforms}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-[#D4AF5A] transition-colors shrink-0" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
