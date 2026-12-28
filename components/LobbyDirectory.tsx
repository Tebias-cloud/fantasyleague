'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Eye, Search, Swords, X } from 'lucide-react';
import RiotAvatar from '@/components/RiotAvatar';
import { FALLBACK_DDRAGON_VERSION } from '@/lib/ddragon';
import {
  filterAndSortLobbies,
  formatCompactLeaderRank,
  formatCompactViews,
  getTierDotColor,
  type LobbyDirectoryItem,
  type LobbySortOrder,
} from '@/lib/lobby-directory';
import { RIOT_PLATFORM_MAP } from '@/lib/riot-regions';

interface LobbyDirectoryProps {
  lobbies: LobbyDirectoryItem[];
  ddragonVersion?: string;
  defaultSort?: LobbySortOrder;
  lang?: 'es' | 'en';
}

function getRemainingDays(endDateIso: string): number {
  const endMs = new Date(endDateIso).getTime();
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));
}

export default function LobbyDirectory({
  lobbies,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
  defaultSort = 'views',
  lang = 'es',
}: LobbyDirectoryProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<LobbySortOrder>(defaultSort);
  const isEn = lang === 'en';

  const sortOptions: Array<{ value: LobbySortOrder; label: string }> = [
    { value: 'views', label: isEn ? 'Most visited' : 'Más visitadas' },
    { value: 'recent', label: isEn ? 'Newest' : 'Más recientes' },
    { value: 'players', label: isEn ? 'Most players' : 'Más jugadores' },
  ];

  const visibleLobbies = useMemo(
    () => filterAndSortLobbies(lobbies, query, sortBy),
    [lobbies, query, sortBy],
  );

  return (
    <div className="space-y-5">
      {/* Toolbar: Sharp Search + Flat Broadcast Underline Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08]">
        <div className="relative w-full md:max-w-xs pb-3 md:pb-2.5">
          <Search className="pointer-events-none absolute left-3 top-[11px] w-4 h-4 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? 'Search room or Riot ID...' : 'Buscar sala o Riot ID...'}
            aria-label={isEn ? 'Search room or Riot ID' : 'Buscar sala o Riot ID'}
            className="w-full bg-[#0D1018] border border-white/[0.09] hover:border-white/[0.16] focus:border-[#C89B3C]/60 rounded-sm pl-9 pr-8 py-2 text-sm text-white placeholder-slate-500 outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={isEn ? 'Clear search' : 'Limpiar búsqueda'}
              className="absolute right-2 top-[7px] p-1 text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={isEn ? 'Sort rooms' : 'Ordenar salas'}
          className="flex items-center justify-between sm:justify-start gap-4 sm:gap-6 overflow-x-auto -mb-px"
        >
          {sortOptions.map((option) => {
            const active = sortBy === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSortBy(option.value)}
                className={`relative pb-2.5 text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'text-white border-[#C89B3C]'
                    : 'text-slate-400 hover:text-slate-200 border-transparent'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty state */}
      {visibleLobbies.length === 0 ? (
        <div className="bg-[#10141D] border border-white/[0.08] rounded-sm p-10 text-center space-y-2.5">
          <Swords className="w-5 h-5 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-200">
            {query.trim()
              ? isEn
                ? `No results for "${query.trim()}"`
                : `Sin resultados para "${query.trim()}"`
              : isEn
                ? 'No public rooms yet'
                : 'Todavía no hay salas disponibles'}
          </p>
          {query.trim() && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-medium text-[#D4AF5A] hover:text-[#E5C67A] cursor-pointer"
            >
              {isEn ? 'Clear search' : 'Limpiar búsqueda'}
            </button>
          )}
        </div>
      ) : (
        /* Flat Sharp Esports Lobby Grid (3 cols on xl desktop) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleLobbies.map((lobby) => {
            const diffDays = getRemainingDays(lobby.end_date);
            const isActive = diffDays > 0;
            const leader = lobby.leader;
            const deltaPositive = (leader?.delta ?? 0) >= 0;
            const regionCodes = lobby.platforms
              .slice(0, 3)
              .map((p) => RIOT_PLATFORM_MAP[p].code);
            const extraRegions = Math.max(0, lobby.platforms.length - regionCodes.length);
            const modeTag =
              lobby.scoring_mode === 'absolute_elo'
                ? isEn
                  ? 'By Rank'
                  : 'Por Rango'
                : isEn
                  ? 'By +LP'
                  : 'Por +LP';

            return (
              <Link
                key={lobby.id}
                href={`/lobbies/${lobby.id}`}
                className="group bg-[#10141D] border border-white/[0.08] border-l-2 border-l-white/[0.14] hover:border-white/[0.16] hover:border-l-[#C89B3C] rounded-sm p-4 sm:p-5 transition-colors flex flex-col justify-between gap-4"
              >
                {/* Top Row: Status + Display Room Title + Plain Views */}
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isActive ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                      />
                      <h2 className="font-display font-bold uppercase tracking-[0.03em] text-xl leading-tight text-slate-100 group-hover:text-white transition-colors truncate">
                        {lobby.name}
                      </h2>
                    </div>

                    <span
                      title={`${lobby.views_count} ${isEn ? 'views' : 'visitas'}`}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums shrink-0 pt-0.5"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                      {formatCompactViews(lobby.views_count)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.08em] text-slate-500 pl-3.5">
                    <span className="text-[#D4AF5A]/90 font-semibold">{modeTag}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {lobby.player_count} / {lobby.max_players} {isEn ? 'slots' : 'cupos'}
                    </span>
                  </div>
                </div>

                {/* Middle Row: #1 Leader with Official Riot Data Dragon Avatar + Display LP */}
                {leader ? (
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
                    <div className="flex items-center gap-3 min-w-0">
                      <RiotAvatar
                        iconId={leader.profile_icon_id}
                        name={leader.game_name}
                        ddragonVersion={ddragonVersion}
                        size="md"
                        highlight
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-xs tracking-wider text-[#D4AF5A]">
                            #1
                          </span>
                          <span className="text-sm font-semibold text-white truncate">
                            {leader.game_name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums mt-0.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: getTierDotColor(leader.tier) }}
                          />
                          <span className="truncate">{formatCompactLeaderRank(leader, lang)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-display font-bold text-2xl leading-none tracking-[0.02em] tabular-nums ${
                          deltaPositive ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {leader.delta > 0 ? `+${leader.delta}` : leader.delta}{' '}
                        <span className="text-sm font-semibold opacity-80">LP</span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-white/[0.06] text-xs text-slate-500">
                    {isEn ? 'No players yet' : 'Sin participantes aún'}
                  </div>
                )}

                {/* Bottom Row: Top-3 Mini-Avatars + Plain Metadata + Arrow */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.06] text-xs text-slate-400 tabular-nums">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {lobby.top_players.length > 0 && (
                      <div className="flex items-center -space-x-1 shrink-0">
                        {lobby.top_players.map((player) => (
                          <RiotAvatar
                            key={player.game_name}
                            iconId={player.profile_icon_id}
                            name={player.game_name}
                            ddragonVersion={ddragonVersion}
                            size="xs"
                            className="ring-1 ring-[#10141D]"
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 truncate">
                      {isActive ? (
                        <span>
                          {diffDays}d {isEn ? 'left' : 'rest.'}
                        </span>
                      ) : (
                        <span className="text-rose-300">{isEn ? 'Ended' : 'Finalizada'}</span>
                      )}
                      {regionCodes.length > 0 && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-400 truncate">
                            {regionCodes.join(' / ')}
                            {extraRegions > 0 ? ` +${extraRegions}` : ''}
                          </span>
                        </>
                      )}
                    </div>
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
