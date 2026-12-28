import Link from 'next/link';
import { ArrowUpRight, Eye, Flame, TrendingUp } from 'lucide-react';
import RiotAvatar from '@/components/RiotAvatar';
import { FALLBACK_DDRAGON_VERSION } from '@/lib/ddragon';
import {
  formatCompactRank,
  formatCompactViews,
  getGlobalTopClimbers,
  getTierDotColor,
  type LobbyDirectoryItem,
} from '@/lib/lobby-directory';
import { RIOT_PLATFORM_MAP } from '@/lib/riot-regions';

interface HomeSpotlightProps {
  lobbies: LobbyDirectoryItem[];
  ddragonVersion?: string;
  lang?: 'es' | 'en';
}

function getRemainingDays(endDateIso: string): number {
  const endMs = new Date(endDateIso).getTime();
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)));
}

const POSITION_COLORS = ['#D4AF5A', '#CBD5E1', '#CD7F32'];

/**
 * Above-the-fold live esports spotlight for desktop & mobile:
 * - Left: Most active public race with its live Top 3 podium.
 * - Right: Top LP climbers across all active public races.
 */
export default function HomeSpotlight({
  lobbies,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
  lang = 'es',
}: HomeSpotlightProps) {
  const featured =
    [...lobbies].sort((a, b) => b.views_count - a.views_count)[0] ?? null;

  if (!featured) return null;

  const topClimbers = getGlobalTopClimbers(lobbies, 3);
  const diffDays = getRemainingDays(featured.end_date);
  const regions = featured.platforms
    .slice(0, 3)
    .map((p) => RIOT_PLATFORM_MAP[p].code)
    .join(' / ');

  const isEn = lang === 'en';
  const modeLabel =
    featured.scoring_mode === 'absolute_elo'
      ? isEn
        ? 'By Rank'
        : 'Por Rango'
      : isEn
        ? 'By +LP'
        : 'Por +LP';

  return (
    <section
      aria-label={isEn ? 'Featured race and top climbers' : 'Carrera destacada y mejores escaladores'}
      className="grid grid-cols-1 lg:grid-cols-12 gap-4"
    >
      {/* Left: Featured Active Race + Live Top 3 Podium */}
      <Link
        href={`/lobbies/${featured.id}`}
        className="group lg:col-span-7 xl:col-span-8 bg-[#10141D] border border-white/[0.08] border-l-2 border-l-[#C89B3C] hover:border-white/[0.16] rounded-sm p-5 transition-colors flex flex-col justify-between gap-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D4AF5A]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>{isEn ? 'Featured Race' : 'Carrera destacada'}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">{modeLabel}</span>
            </div>
            <h2 className="font-display font-bold uppercase tracking-[0.03em] text-2xl sm:text-3xl leading-none text-white group-hover:text-[#F4D06F] transition-colors truncate">
              {featured.name}
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums shrink-0">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              {formatCompactViews(featured.views_count)}
            </span>
            <span className="text-slate-700">·</span>
            <span>
              <strong className="text-slate-200 font-semibold">{featured.player_count}</strong> /{' '}
              {featured.max_players}
            </span>
            <span className="text-slate-700">·</span>
            <span>{diffDays > 0 ? `${diffDays}d` : isEn ? 'Ended' : 'Fin'}</span>
            {regions && (
              <>
                <span className="text-slate-700 hidden sm:inline">·</span>
                <span className="hidden sm:inline">{regions}</span>
              </>
            )}
            <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-[#D4AF5A] transition-colors" />
          </div>
        </div>

        {/* Live Top 3 Podium Strip (flat rows separated by hairlines) */}
        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {featured.top_players.slice(0, 3).map((player, idx) => {
            const deltaPos = player.delta >= 0;
            return (
              <div
                key={`${player.game_name}-${idx}`}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-3 last:pb-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="font-display font-bold text-base w-5 text-center shrink-0 tabular-nums"
                    style={{ color: POSITION_COLORS[idx] ?? '#94A3B8' }}
                  >
                    #{idx + 1}
                  </span>
                  <RiotAvatar
                    iconId={player.profile_icon_id}
                    name={player.game_name}
                    ddragonVersion={ddragonVersion}
                    size="sm"
                    highlight={idx === 0}
                  />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-white truncate block">
                      {player.game_name}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: getTierDotColor(player.tier) }}
                      />
                      {formatCompactRank(player.tier, player.division, player.lp, lang)}
                    </span>
                  </div>
                </div>

                <span
                  className={`font-display font-bold text-xl leading-none tracking-[0.02em] tabular-nums shrink-0 ${
                    deltaPos ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {player.delta > 0 ? `+${player.delta}` : player.delta}{' '}
                  <span className="text-xs font-semibold opacity-80">LP</span>
                </span>
              </div>
            );
          })}
        </div>
      </Link>

      {/* Right: Top LP Climbers Across Active Public Races */}
      <div className="lg:col-span-5 xl:col-span-4 bg-[#10141D] border border-white/[0.08] rounded-sm p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#D4AF5A]" />
            <h2 className="font-display font-bold uppercase tracking-[0.06em] text-lg leading-none text-white">
              {isEn ? 'Top Climbers' : 'Top Escaladores'}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            {isEn ? 'Live LP' : 'Subida LP'}
          </span>
        </div>

        <div className="divide-y divide-white/[0.06] flex-1 flex flex-col justify-between">
          {topClimbers.map((climber, idx) => (
            <Link
              key={`${climber.lobby_id}-${climber.game_name}`}
              href={`/lobbies/${climber.lobby_id}`}
              className="group flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0 hover:bg-white/[0.02] -mx-2 px-2 rounded-sm transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <RiotAvatar
                  iconId={climber.profile_icon_id}
                  name={climber.game_name}
                  ddragonVersion={ddragonVersion}
                  size="sm"
                  highlight={idx === 0}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100 group-hover:text-white truncate">
                    {climber.game_name}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {climber.lobby_name}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="font-display font-bold text-xl leading-none tabular-nums text-emerald-300">
                  {climber.delta > 0 ? `+${climber.delta}` : climber.delta}{' '}
                  <span className="text-xs font-semibold opacity-80">LP</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
