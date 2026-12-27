import Link from 'next/link';
import { ArrowUpRight, Flame, Snowflake, TrendingUp } from 'lucide-react';
import type { DemoLeaderboardPlayer } from '@/lib/demo-data';

interface HeroLeaguePreviewProps {
  lobbyId: string;
  lobbyName: string;
  remainingDays: number;
  players: DemoLeaderboardPlayer[];
  isDemo?: boolean;
}

function formatTierShort(tier: string, division: string): string {
  const t = tier.toUpperCase();
  if (t === 'CHALLENGER') return 'Challenger';
  if (t === 'GRANDMASTER') return 'Grandmaster';
  if (t === 'MASTER') return 'Master';
  const map: Record<string, string> = {
    DIAMOND: 'Diamante',
    EMERALD: 'Esmeralda',
    PLATINUM: 'Platino',
    GOLD: 'Oro',
    SILVER: 'Plata',
    BRONZE: 'Bronce',
    IRON: 'Hierro',
  };
  return `${map[t] ?? tier} ${division}`.trim();
}

function buildSparklinePath(values: number[], width: number, height: number, min: number, max: number): string {
  if (values.length === 0) return '';
  const span = Math.max(1, max - min);
  const padY = 6;
  const usableHeight = height - padY * 2;

  return values
    .map((val, idx) => {
      const x = values.length === 1 ? width / 2 : (idx / (values.length - 1)) * width;
      const y = height - padY - ((val - min) / span) * usableHeight;
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export default function HeroLeaguePreview({
  lobbyId,
  lobbyName,
  remainingDays,
  players,
  isDemo = false,
}: HeroLeaguePreviewProps) {
  const sorted = [...players].sort((a, b) => b.current_absolute_lp - a.current_absolute_lp);
  const topPlayers = sorted.slice(0, 4);
  const sparklinePlayers = sorted.slice(0, 3);

  const allLps = sparklinePlayers.flatMap((p) => p.history.map((h) => h.lp));
  const minLp = allLps.length > 0 ? Math.min(...allLps) - 40 : 0;
  const maxLp = allLps.length > 0 ? Math.max(...allLps) + 40 : 3000;

  const linePalette = ['#C89B3C', '#64748B', '#475569'];

  return (
    <div className="relative rounded-2xl bg-[#10141D] border border-white/[0.08] shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)] overflow-hidden">
      {/* Subtle top hairline accent */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#C89B3C]/50 to-transparent" />

      {/* Card header */}
      <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-white/[0.06] flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#C89B3C]" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Vista previa de liga
            </span>
            {isDemo && (
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-slate-300">
                Demo
              </span>
            )}
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-100 truncate">
            {lobbyName}
          </h2>
        </div>

        <Link
          href={`/lobbies/${lobbyId}`}
          className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-[#D4AF5A] hover:text-[#E5C67A] bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] rounded-lg px-3 py-1.5 transition-colors"
        >
          Abrir sala
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Minimalist ELO trajectory strip */}
      <div className="px-5 sm:px-6 py-4 bg-[#0C0F16] border-b border-white/[0.06]">
        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
            <TrendingUp className="w-3.5 h-3.5 text-[#C89B3C]" />
            Curva de ELO · Top 3
          </span>
          <span className="tabular-nums text-slate-500">
            {remainingDays > 0 ? `${remainingDays} días restantes` : 'Finalizada'}
          </span>
        </div>

        <div className="relative h-20 w-full">
          <svg
            viewBox="0 0 360 80"
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            aria-label="Vista previa de progresión de ELO"
          >
            {/* Subtle horizontal reference lines */}
            <line x1="0" y1="20" x2="360" y2="20" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
            <line x1="0" y1="45" x2="360" y2="45" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
            <line x1="0" y1="70" x2="360" y2="70" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />

            {sparklinePlayers.map((player, idx) => {
              const path = buildSparklinePath(
                player.history.map((h) => h.lp),
                360,
                80,
                minLp,
                maxLp,
              );
              return (
                <path
                  key={player.puuid}
                  d={path}
                  fill="none"
                  stroke={linePalette[idx]}
                  strokeWidth={idx === 0 ? 2.2 : 1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={idx === 0 ? 1 : 0.65}
                />
              );
            })}
          </svg>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
          {sparklinePlayers.map((player, idx) => (
            <span key={player.puuid} className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: linePalette[idx] }}
              />
              <span className={idx === 0 ? 'text-slate-200 font-medium' : 'text-slate-400'}>
                {player.game_name}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Standings preview rows */}
      <div className="divide-y divide-white/[0.05]">
        {topPlayers.map((player, index) => {
          const isPositive = player.delta >= 0;
          const isHot = player.delta >= 120;
          const isCold = player.delta <= -60;

          return (
            <div
              key={player.puuid}
              className="px-5 sm:px-6 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 text-xs font-bold tabular-nums text-center ${
                    index === 0 ? 'text-[#D4AF5A]' : 'text-slate-500'
                  }`}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-100 truncate">
                      {player.game_name}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      #{player.tag_line}
                    </span>
                    {isHot && (
                      <Flame className="w-3.5 h-3.5 text-[#D4AF5A] shrink-0" aria-label="En racha" />
                    )}
                    {isCold && (
                      <Snowflake className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="Racha fría" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {formatTierShort(player.tier, player.division)} · {player.lp} LP
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0 text-right tabular-nums">
                <div className="hidden sm:block">
                  <span className="block text-xs font-medium text-slate-300">{player.winrate}%</span>
                  <span className="block text-[10px] text-slate-500">WR</span>
                </div>
                <span
                  className={`inline-flex items-center justify-center min-w-[68px] text-xs font-semibold px-2.5 py-1 rounded-md border ${
                    isPositive
                      ? 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/[0.08] border-rose-500/20 text-rose-300'
                  }`}
                >
                  {isPositive ? `+${player.delta}` : player.delta} LP
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Card footer */}
      <div className="px-5 sm:px-6 py-3 bg-[#0C0F16] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>{players.length} invocadores en el draft</span>
        <span>Clic en cualquier jugador para ver últimas 5 partidas</span>
      </div>
    </div>
  );
}
