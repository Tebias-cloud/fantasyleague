'use client';

import RiotAvatar from '@/components/RiotAvatar';
import { FALLBACK_DDRAGON_VERSION } from '@/lib/ddragon';
import {
  formatCompactRank,
  getTierDotColor,
  sortPlayersByScoringMode,
  type LobbyScoringMode,
} from '@/lib/lobby-directory';

interface PodiumPlayer {
  puuid: string;
  game_name: string;
  tag_line: string;
  profile_icon_id?: number | null;
  tier: string;
  division: string;
  lp: number;
  delta: number;
  current_absolute_lp: number;
  winrate: number;
}

interface LobbyPodiumProps {
  players: PodiumPlayer[];
  scoringMode: LobbyScoringMode;
  ddragonVersion?: string;
  lang?: 'es' | 'en';
}

const ACCENTS = [
  { border: 'border-t-[#C89B3C]', rankColor: 'text-[#D4AF5A]', label: '#1' },
  { border: 'border-t-slate-300/70', rankColor: 'text-slate-300', label: '#2' },
  { border: 'border-t-amber-600/75', rankColor: 'text-amber-500', label: '#3' },
];

/**
 * Compact 3-column podium strip rendered above the chart/leaderboard on /lobbies/[id].
 */
export default function LobbyPodium({
  players,
  scoringMode,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
  lang = 'es',
}: LobbyPodiumProps) {
  const top3 = sortPlayersByScoringMode(players, scoringMode).slice(0, 3);
  if (top3.length === 0) return null;

  return (
    <section
      aria-label={lang === 'en' ? 'Top 3 Podium' : 'Podio Top 3'}
      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
    >
      {top3.map((player, idx) => {
        const accent = ACCENTS[idx] ?? ACCENTS[2];
        const deltaPositive = player.delta >= 0;

        return (
          <div
            key={player.puuid}
            className={`bg-[#10141D] border border-white/[0.08] border-t-2 ${accent.border} rounded-sm p-4 flex items-center justify-between gap-3`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <RiotAvatar
                iconId={player.profile_icon_id}
                name={player.game_name}
                ddragonVersion={ddragonVersion}
                size="md"
                highlight={idx === 0}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={`font-display font-bold text-sm leading-none ${accent.rankColor}`}>
                    {accent.label}
                  </span>
                  <span className="text-sm font-semibold text-white truncate">
                    {player.game_name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400 tabular-nums mt-0.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: getTierDotColor(player.tier) }}
                  />
                  <span className="truncate">
                    {formatCompactRank(player.tier, player.division, player.lp, lang)}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right shrink-0 tabular-nums">
              <div
                className={`font-display font-bold text-xl leading-none ${
                  deltaPositive ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {player.delta > 0 ? `+${player.delta}` : player.delta}{' '}
                <span className="text-xs font-semibold opacity-80">LP</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {player.winrate}% WR
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
