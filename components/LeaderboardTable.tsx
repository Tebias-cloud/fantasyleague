"use client";

/* External profile icons use dynamic URLs and native fallback handling. */
/* eslint-disable @next/next/no-img-element */

import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import PlayerChart from './PlayerChart';
import GlobalChart from './GlobalChart';
import {
  RefreshCw,
  UserPlus,
  Search,
  AlertCircle,
  Loader2,
  Timer,
  Award,
  ExternalLink,
  Calendar,
  Clock,
  Flame,
  Snowflake,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  UserMinus,
} from 'lucide-react';
import { addPlayerToLobby, refreshLobbyPlayers, getPlayerMatchesAction } from '@/app/actions/riot-actions';
import { getLobbyPlayers, getLobbyRefreshStatus, removePlayerFromLobby } from '@/app/actions/lobby-actions';
import { getDict, type Locale } from '@/lib/i18n';
import type { MatchInfo, ParticipantMatchInfo } from '@/lib/riot-api';
import {
  formatCooldownPolicyEs,
  formatLastUpdatedEs,
  formatRemainingCooldownEs,
  type RefreshCooldownStatus,
} from '@/lib/refresh-policy';
import {
  FALLBACK_DDRAGON_VERSION,
  getChampionIconUrl,
  getItemIconUrl,
  getProfileIconUrl,
} from '@/lib/ddragon';
import {
  DEFAULT_SCORING_MODE,
  sortPlayersByScoringMode,
  type LobbyScoringMode,
} from '@/lib/lobby-directory';
import {
  DEFAULT_RIOT_PLATFORM,
  RIOT_PLATFORMS,
  getOpGgProfileUrl,
  getPlatformConfig,
  getUGgProfileUrl,
  type RiotPlatform,
} from '@/lib/riot-regions';

const failedIconsCache = new Set<string>();

const SafeProfileIcon = memo(function SafeProfileIcon({
  iconId,
  alt,
  className,
  ddragonVersion,
}: {
  iconId: number;
  alt: string;
  className?: string;
  ddragonVersion: string;
}) {
  const primaryUrl = getProfileIconUrl(ddragonVersion, iconId);
  const fallbackUrl =
    'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/0.jpg';

  const [src, setSrc] = useState<string>(() => {
    return failedIconsCache.has(primaryUrl) ? fallbackUrl : primaryUrl;
  });

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        failedIconsCache.add(primaryUrl);
        setSrc(fallbackUrl);
      }}
    />
  );
});

export interface LeaderboardPlayer {
  puuid: string;
  game_name: string;
  tag_line: string;
  platform?: RiotPlatform;
  profile_icon_id: number | null;
  start_absolute_lp: number;
  current_absolute_lp: number;
  delta: number;
  tier: string;
  division: string;
  lp: number;
  wins: number;
  losses: number;
  winrate: number;
  joined_at?: string;
  history: {
    date: string;
    timestamp?: number;
    lp: number;
    wins?: number;
    losses?: number;
    netWins?: number;
  }[];
}

interface LeaderboardTableProps {
  lobbyId: string;
  isOwner?: boolean;
  scoringMode?: LobbyScoringMode;
  initialPlayers?: LeaderboardPlayer[];
  initialRefreshStatus?: RefreshCooldownStatus;
  ddragonVersion?: string;
  defaultPlatform?: RiotPlatform;
  locale?: Locale;
}

type StatusBadgeType = 'streak' | 'cold' | 'climbing' | 'falling';

interface StatusBadgeInfo {
  type: StatusBadgeType;
  label: string;
  style: string;
  desc: string;
}

function StatusBadgeIcon({ type }: { type: StatusBadgeType }) {
  switch (type) {
    case 'streak':
      return <Flame className="w-3 h-3 shrink-0" />;
    case 'cold':
      return <Snowflake className="w-3 h-3 shrink-0" />;
    case 'climbing':
      return <TrendingUp className="w-3 h-3 shrink-0" />;
    case 'falling':
      return <TrendingDown className="w-3 h-3 shrink-0" />;
  }
}

export default function LeaderboardTable({
  lobbyId,
  isOwner = false,
  scoringMode = DEFAULT_SCORING_MODE,
  initialPlayers,
  initialRefreshStatus,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
  defaultPlatform = DEFAULT_RIOT_PLATFORM,
  locale = 'es',
}: LeaderboardTableProps) {
  const t = getDict(locale).lobby;
  const [removingPuuid, setRemovingPuuid] = useState<string | null>(null);
  const [players, setPlayers] = useState<LeaderboardPlayer[]>(() => initialPlayers ?? []);
  const [expandedPlayer, setExpandedPlayer] = useState<string | null>(null);
  const [refreshStatus, setRefreshStatus] = useState<RefreshCooldownStatus | null>(
    () => initialRefreshStatus ?? null,
  );

  const [isLoadingData, setIsLoadingData] = useState(() => initialPlayers === undefined);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [cooldown, setCooldown] = useState(() => initialRefreshStatus?.remainingSeconds ?? 0);

  const [gameName, setGameName] = useState('');
  const [tagLine, setTagLine] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<RiotPlatform>(defaultPlatform);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [playerMatches, setPlayerMatches] = useState<Record<string, MatchInfo[]>>({});
  const [loadingMatches, setLoadingMatches] = useState<Record<string, boolean>>({});

  const [localTime, setLocalTime] = useState('');
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(() => Date.now());

  const fetchPlayers = useCallback(async () => {
    try {
      const [data, status] = await Promise.all([
        getLobbyPlayers(lobbyId),
        getLobbyRefreshStatus(lobbyId),
      ]);
      setPlayers(data);
      setRefreshStatus(status);
      setCooldown(status.remainingSeconds);
    } catch (err) {
      console.error(err);
      setError('Error al cargar los jugadores de la sala.');
    } finally {
      setIsLoadingData(false);
    }
  }, [lobbyId]);

  useEffect(() => {
    if (initialPlayers !== undefined && initialRefreshStatus !== undefined) {
      return;
    }
    let isMounted = true;
    Promise.all([getLobbyPlayers(lobbyId), getLobbyRefreshStatus(lobbyId)])
      .then(([data, status]) => {
        if (isMounted) {
          setPlayers(data);
          setRefreshStatus(status);
          setCooldown(status.remainingSeconds);
          setIsLoadingData(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error(err);
          setError('Error al cargar los jugadores de la sala.');
          setIsLoadingData(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [lobbyId, initialPlayers, initialRefreshStatus]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTimeMs(now.getTime());
      const options: Intl.DateTimeFormatOptions = {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      };
      setLocalTime(now.toLocaleDateString('es-ES', options));
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timerId = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [cooldown]);

  const handleRefresh = async () => {
    if (cooldown > 0 || isRefreshing) return;

    setIsRefreshing(true);
    setError(null);
    try {
      const result = await refreshLobbyPlayers(lobbyId);
      if (result.cooldownStatus) {
        setRefreshStatus(result.cooldownStatus);
        setCooldown(result.cooldownStatus.remainingSeconds);
      }
      if (result.error) {
        setError(result.error);
      } else {
        await fetchPlayers();
      }
    } catch {
      setError('Error inesperado al actualizar.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const togglePlayer = async (puuid: string) => {
    if (expandedPlayer === puuid) {
      setExpandedPlayer(null);
    } else {
      setExpandedPlayer(puuid);
      if (!playerMatches[puuid]) {
        setLoadingMatches((prev) => ({ ...prev, [puuid]: true }));
        try {
          const result = await getPlayerMatchesAction(puuid);
          setPlayerMatches((prev) => ({ ...prev, [puuid]: result.matches }));
        } catch (err) {
          console.error('Error loading matches:', err);
        } finally {
          setLoadingMatches((prev) => ({ ...prev, [puuid]: false }));
        }
      }
    }
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const result = await addPlayerToLobby(lobbyId, gameName, tagLine, selectedPlatform);

      if (result.error) {
        setError(result.error);
      } else {
        await fetchPlayers();
        setGameName('');
        setTagLine('');
      }
    } catch {
      setError('Error inesperado al añadir jugador.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemovePlayer = async (
    e: React.MouseEvent,
    puuid: string,
  ) => {
    e.stopPropagation();
    if (!window.confirm(t.removePlayerConfirm)) return;
    setError(null);
    setRemovingPuuid(puuid);
    try {
      const res = await removePlayerFromLobby(lobbyId, puuid);
      if (res.error) {
        setError(res.error);
      } else {
        setPlayers((prev) => prev.filter((p) => p.puuid !== puuid));
        if (expandedPlayer === puuid) setExpandedPlayer(null);
      }
    } catch {
      setError('Error al retirar al jugador.');
    } finally {
      setRemovingPuuid(null);
    }
  };

  const sortedPlayers = useMemo(() => {
    return sortPlayersByScoringMode(players, scoringMode);
  }, [players, scoringMode]);

  const getElapsedTime = (timestamp: number) => {
    const diff = currentTimeMs - timestamp;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return `Hace ${days}d`;
    if (hours > 0) return `Hace ${hours}h`;
    return `Hace ${Math.max(0, mins)}m`;
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getPlayerAverages = (puuid: string) => {
    const matches = playerMatches[puuid] || [];
    if (matches.length === 0) return null;

    let totalKills = 0;
    let totalDeaths = 0;
    let totalAssists = 0;
    let totalCs = 0;
    let totalDuration = 0;
    let wins = 0;

    matches.forEach((m) => {
      totalKills += m.kills;
      totalDeaths += m.deaths;
      totalAssists += m.assists;
      totalCs += m.cs;
      totalDuration += m.gameDuration;
      if (m.win) wins++;
    });

    const avgKills = (totalKills / matches.length).toFixed(1);
    const avgDeaths = (totalDeaths / matches.length).toFixed(1);
    const avgAssists = (totalAssists / matches.length).toFixed(1);
    const avgCsMin = totalDuration > 0 ? (totalCs / (totalDuration / 60)).toFixed(1) : '0.0';
    const avgDuration = formatDuration(Math.round(totalDuration / matches.length));
    const winrate = Math.round((wins / matches.length) * 100);

    return { avgKills, avgDeaths, avgAssists, avgCsMin, avgDuration, winrate, totalGames: matches.length };
  };

  const getTierColor = (tier: string) => {
    const t = tier.toUpperCase();
    if (t === 'IRON') return 'text-slate-500';
    if (t === 'BRONZE') return 'text-amber-600';
    if (t === 'SILVER') return 'text-slate-300';
    if (t === 'GOLD') return 'text-[#D4AF5A]';
    if (t === 'PLATINUM') return 'text-teal-300';
    if (t === 'EMERALD') return 'text-emerald-300';
    if (t === 'DIAMOND') return 'text-sky-300';
    if (t === 'MASTER') return 'text-violet-300';
    if (t === 'GRANDMASTER') return 'text-rose-300';
    if (t === 'CHALLENGER') return 'text-[#E5C67A]';
    return 'text-slate-400';
  };

  return (
    <div className="w-full space-y-8">
      {/* Owner Add Summoner Card */}
      {isOwner && (
        <div className="bg-[#10141D] border border-white/[0.08] rounded-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#D4AF5A]" />
              <h3 className="font-display font-bold uppercase tracking-[0.06em] text-base text-white">Añadir invocador</h3>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>{formatLastUpdatedEs(refreshStatus?.lastRefreshedAt ?? null, currentTimeMs)}</span>
              </div>
              <span className="text-slate-700">·</span>
              <div className="flex items-center gap-1.5 text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-[#D4AF5A]" />
                <span>{localTime || 'Cargando...'}</span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddPlayer}
            className="grid grid-cols-1 md:grid-cols-[1fr_115px_150px_auto] gap-3"
          >
            <div className="relative group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-[#D4AF5A] transition-colors" />
              <input
                type="text"
                placeholder="Nombre de Invocador (ej. JugadorEjemplo)"
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors"
                required
              />
            </div>
            <div className="relative group">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 font-semibold group-focus-within:text-[#D4AF5A] transition-colors">
                #
              </span>
              <input
                type="text"
                placeholder="Tag"
                value={tagLine}
                onChange={(e) => setTagLine(e.target.value)}
                className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 pl-7 pr-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors uppercase"
                required
              />
            </div>
            <select
              aria-label="Servidor del invocador"
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value as RiotPlatform)}
              className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-sm py-2.5 px-3 text-xs font-semibold text-slate-200 focus:outline-none focus:border-[#C89B3C]/60 transition-colors cursor-pointer"
            >
              {RIOT_PLATFORMS.map((region) => (
                <option key={region.platform} value={region.platform} className="bg-[#10141D]">
                  {region.code}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.06em] text-sm py-2.5 px-5 rounded-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Añadir'}
            </button>
          </form>

          {error && (
            <div className="mt-3 flex items-center gap-2 text-rose-200 text-xs font-medium bg-rose-500/[0.08] border border-rose-500/20 p-3 rounded-xl">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}

      {/* Leaderboard Section */}
      <div className="space-y-6">
        {!isOwner && error && (
          <div className="flex items-center gap-2 text-rose-200 text-xs font-medium bg-rose-500/[0.08] border border-rose-500/20 p-3 rounded-xl">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display font-bold uppercase tracking-[0.04em] text-2xl sm:text-3xl leading-none text-white">
              {t.rankingTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              {t.rankingSubtitle}
            </p>
            <div className="pt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-400 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Clock className="w-3.5 h-3.5 text-[#D4AF5A]" />
                {formatLastUpdatedEs(refreshStatus?.lastRefreshedAt ?? null, currentTimeMs)}
              </span>
              {refreshStatus && (
                <>
                  <span className="text-slate-700">·</span>
                  <span className="text-slate-400">
                    {t.cooldownLabel}{' '}
                    <strong className="text-slate-200 font-semibold">
                      {formatCooldownPolicyEs(refreshStatus.cooldownMinutes)}
                    </strong>
                  </span>
                </>
              )}
            </div>
          </div>

          {isOwner && (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || cooldown > 0}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-sm text-xs font-semibold transition-colors border tabular-nums ${
                  cooldown > 0
                    ? 'bg-[#10141D] border-white/[0.06] text-slate-500 cursor-not-allowed'
                    : 'bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] border-[#C89B3C] cursor-pointer'
                }`}
              >
                {cooldown > 0 ? (
                  <>
                    <Timer className="w-4 h-4 text-[#D4AF5A]" />
                    Espera {formatRemainingCooldownEs(cooldown)}
                  </>
                ) : isRefreshing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Actualizando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Actualizar
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Global Chart */}
        {sortedPlayers.length > 0 && (
          <GlobalChart players={sortedPlayers} ddragonVersion={ddragonVersion} locale={locale} />
        )}

        {/* Leaderboard Rows */}
        <div className="space-y-2.5">
          {isLoadingData ? (
            <div className="py-20 flex justify-center items-center bg-[#10141D] rounded-2xl border border-white/[0.08]">
              <Loader2 className="w-9 h-9 animate-spin text-[#D4AF5A]" />
            </div>
          ) : sortedPlayers.length === 0 ? (
            <div className="py-20 text-center bg-[#10141D] rounded-2xl border border-white/[0.08] px-4">
              <p className="text-slate-300 font-semibold text-base">No hay jugadores en el ranking.</p>
              <p className="text-slate-500 text-sm mt-1">
                {isOwner
                  ? 'Añade uno usando el formulario de arriba.'
                  : 'El creador de la sala aún no ha añadido invocadores.'}
              </p>
            </div>
          ) : (
            sortedPlayers.map((player, index) => {
              const isExpanded = expandedPlayer === player.puuid;
              const isPositive = player.delta > 0;
              const isNeutral = player.delta === 0;

              const estWins = player.wins ?? Math.round((player.winrate / 100) * 50);
              const estLosses = player.losses ?? Math.round(((100 - player.winrate) / 100) * 50);

              const statsAvg = getPlayerAverages(player.puuid);

              // Minimalist vector badges (no emojis)
              const history = player.history || [];
              const delta = player.delta || 0;
              let statusBadge: StatusBadgeInfo | null = null;

              if (history.length >= 3) {
                const len = history.length;
                const last = history[len - 1].lp;
                const prev = history[len - 2].lp;
                const prev2 = history[len - 3].lp;

                if (last > prev && prev > prev2) {
                  statusBadge = {
                    type: 'streak',
                    label: 'En racha',
                    style: 'bg-[#C89B3C]/10 border-[#C89B3C]/25 text-[#D4AF5A]',
                    desc: 'Subiendo LP de forma consistente en sus últimos registros.',
                  };
                } else if (last < prev && prev < prev2) {
                  statusBadge = {
                    type: 'cold',
                    label: 'Racha fría',
                    style: 'bg-sky-500/[0.08] border-sky-500/20 text-sky-300',
                    desc: 'Acumula varias caídas consecutivas en SoloQ.',
                  };
                }
              }

              if (!statusBadge) {
                if (delta >= 80) {
                  statusBadge = {
                    type: 'climbing',
                    label: 'En subida',
                    style: 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-300',
                    desc: 'Fuerte ganancia acumulada de LP en esta sala.',
                  };
                } else if (delta <= -80) {
                  statusBadge = {
                    type: 'falling',
                    label: 'En baja',
                    style: 'bg-rose-500/[0.08] border-rose-500/20 text-rose-300',
                    desc: 'Descenso acumulado de LP en esta sala.',
                  };
                }
              }

              return (
                <div
                  key={player.puuid}
                  className={`group bg-[#10141D] border border-l-2 rounded-sm transition-colors overflow-hidden ${
                    isExpanded
                      ? 'border-white/[0.16] border-l-[#C89B3C]'
                      : index === 0
                        ? 'border-white/[0.08] border-l-[#C89B3C]/75 hover:border-white/[0.16]'
                        : 'border-white/[0.07] border-l-white/[0.12] hover:border-white/[0.16] hover:border-l-[#C89B3C]/60'
                  }`}
                >
                  {/* Summary Row */}
                  <div
                    onClick={() => togglePlayer(player.puuid)}
                    className="flex items-center gap-3 md:gap-4 p-3.5 md:p-4 cursor-pointer hover:bg-white/[0.015] transition-colors"
                  >
                    {/* Position */}
                    <div
                      className={`font-display text-xl md:text-2xl font-bold w-8 md:w-9 text-center tabular-nums shrink-0 ${
                        index === 0 ? 'text-[#D4AF5A]' : 'text-slate-500'
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </div>

                    {/* Summoner Identity */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="relative w-10 h-10 md:w-11 md:h-11 rounded-sm overflow-hidden border border-white/[0.12] shrink-0 bg-[#0A0D13] flex items-center justify-center">
                        <SafeProfileIcon
                          iconId={player.profile_icon_id || 0}
                          alt={player.game_name}
                          className="w-full h-full object-cover"
                          ddragonVersion={ddragonVersion}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-base md:text-lg text-white group-hover:text-[#E5C67A] transition-colors truncate">
                            {player.game_name}
                          </h3>
                          <span className="text-xs text-slate-500 font-medium">
                            #{player.tag_line}
                          </span>
                          <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-slate-400">
                            {getPlatformConfig(player.platform).code}
                          </span>
                          {statusBadge && (
                            <span
                              title={statusBadge.desc}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border ${statusBadge.style}`}
                            >
                              <StatusBadgeIcon type={statusBadge.type} />
                              {statusBadge.label}
                            </span>
                          )}
                        </div>
                        <p className={`text-xs md:hidden font-medium mt-0.5 flex items-center gap-1.5 tabular-nums ${getTierColor(player.tier)}`}>
                          <span>{player.tier} {player.division}</span>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-300">{player.lp} LP</span>
                        </p>
                      </div>
                    </div>

                    {/* Tier / LP (Desktop) */}
                    <div className="hidden md:flex flex-col items-start justify-center w-40 px-4 border-l border-white/[0.06] shrink-0 tabular-nums">
                      <span className={`text-xs font-semibold uppercase tracking-wide ${getTierColor(player.tier)}`}>
                        {player.tier} {player.division}
                      </span>
                      <span className="text-xs text-slate-400 mt-0.5">{player.lp} LP</span>
                    </div>

                    {/* Delta LP Pill (Desktop) */}
                    <div className="hidden lg:flex flex-col items-end justify-center w-24 px-3 border-l border-white/[0.06] shrink-0 tabular-nums">
                      <span
                        className={`inline-flex items-center justify-center text-xs font-semibold px-2 py-0.5 rounded-md border ${
                          isPositive
                            ? 'bg-emerald-500/[0.08] border-emerald-500/20 text-emerald-300'
                            : isNeutral
                              ? 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                              : 'bg-rose-500/[0.08] border-rose-500/20 text-rose-300'
                        }`}
                      >
                        {isPositive ? `+${player.delta}` : player.delta} LP
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5">Delta</span>
                    </div>

                    {/* W / L Bar (Desktop) */}
                    <div className="hidden md:flex flex-col items-end justify-center w-32 px-4 border-l border-white/[0.06] shrink-0 tabular-nums">
                      <div className="flex items-center gap-1.5 text-xs font-semibold mb-1.5">
                        <span className="text-emerald-300">{estWins}W</span>
                        <span className="text-slate-600">/</span>
                        <span className="text-rose-300">{estLosses}L</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#0A0D13] rounded-full overflow-hidden border border-white/[0.06]">
                        <div
                          className={`h-full ${
                            player.winrate >= 50 ? 'bg-emerald-400/80' : 'bg-rose-400/75'
                          }`}
                          style={{ width: `${player.winrate}%` }}
                        />
                      </div>
                    </div>

                    {/* Winrate + Owner Remove + Expand Chevron */}
                    <div className="flex items-center gap-2 sm:gap-3 border-l border-white/[0.06] pl-3 md:pl-4 shrink-0">
                      <div className="text-right tabular-nums w-14">
                        <span className="block font-semibold text-base md:text-lg text-slate-100">
                          {player.winrate}%
                        </span>
                        <span className="block text-[11px] text-slate-500">Winrate</span>
                      </div>
                      {isOwner && (
                        <button
                          type="button"
                          disabled={removingPuuid === player.puuid}
                          onClick={(e) => handleRemovePlayer(e, player.puuid)}
                          title={locale === 'en' ? 'Remove player from room' : 'Retirar jugador de la sala'}
                          aria-label={locale === 'en' ? `Remove ${player.game_name}` : `Retirar a ${player.game_name}`}
                          className="p-1.5 rounded-sm text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-40"
                        >
                          {removingPuuid === player.puuid ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <UserMinus className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#D4AF5A]' : ''
                        }`}
                      />
                    </div>
                  </div>

                  {/* Expanded Player Detail */}
                  {isExpanded && (
                    <div className="px-4 md:px-6 pb-6 bg-[#0B0E14] border-t border-white/[0.06]">
                      {/* Averages + Individual Chart */}
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-5">
                        {/* Left: Averages */}
                        <div className="bg-[#0C0F16] border border-white/[0.07] rounded-xl p-5 space-y-4">
                          <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 flex items-center gap-2">
                            <Award className="w-4 h-4 text-[#D4AF5A]" />
                            Promedios recientes
                          </h4>

                          {loadingMatches[player.puuid] ? (
                            <div className="flex flex-col items-center justify-center py-10 gap-2">
                              <Loader2 className="w-6 h-6 animate-spin text-[#D4AF5A]" />
                              <span className="text-xs text-slate-500">Calculando promedios...</span>
                            </div>
                          ) : statsAvg ? (
                            <div className="space-y-4 tabular-nums">
                              <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-400">Muestra</span>
                                <span className="font-semibold text-slate-200">
                                  {statsAvg.totalGames} partidas analizadas
                                </span>
                              </div>

                              <div className="flex items-center justify-between border-t border-white/[0.06] pt-3.5">
                                <div>
                                  <span className="block text-[11px] text-slate-400">KDA promedio</span>
                                  <span className="block text-sm font-semibold text-white mt-0.5">
                                    {statsAvg.avgKills}{' '}
                                    <span className="text-slate-500">/</span>{' '}
                                    <span className="text-rose-300">{statsAvg.avgDeaths}</span>{' '}
                                    <span className="text-slate-500">/</span> {statsAvg.avgAssists}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="block text-[11px] text-slate-400">Farm promedio</span>
                                  <span className="block text-sm font-semibold text-emerald-300 mt-0.5">
                                    {statsAvg.avgCsMin} CS/min
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-white/[0.06] pt-3.5">
                                <div>
                                  <span className="block text-[11px] text-slate-400">Duración media</span>
                                  <span className="block text-sm font-semibold text-white mt-0.5">
                                    {statsAvg.avgDuration} min
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="block text-[11px] text-slate-400">Rendimiento</span>
                                  <span
                                    className={`block text-sm font-semibold mt-0.5 ${
                                      statsAvg.winrate >= 50 ? 'text-emerald-300' : 'text-rose-300'
                                    }`}
                                  >
                                    {statsAvg.winrate}% WR
                                  </span>
                                </div>
                              </div>

                              <div className="flex gap-2 justify-center pt-3 border-t border-white/[0.06]">
                                <a
                                  href={getOpGgProfileUrl(player.platform, player.game_name, player.tag_line)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-300 hover:text-white py-1.5 px-3 rounded-lg transition-colors"
                                >
                                  OP.GG <ExternalLink className="w-3 h-3 text-slate-500" />
                                </a>
                                <a
                                  href={getUGgProfileUrl(player.platform, player.game_name, player.tag_line)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-slate-300 hover:text-white py-1.5 px-3 rounded-lg transition-colors"
                                >
                                  U.GG <ExternalLink className="w-3 h-3 text-slate-500" />
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div className="text-center py-10">
                              <span className="text-xs text-slate-500">Aún no hay partidas cargadas.</span>
                            </div>
                          )}
                        </div>

                        {/* Right: Individual LP Chart */}
                        <div className="lg:col-span-2 bg-[#0C0F16] border border-white/[0.07] rounded-xl p-5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold uppercase tracking-[0.12em] text-slate-400">
                              Historial individual de LP
                            </span>
                            <span className="text-slate-400 tabular-nums">
                              Actual:{' '}
                              <strong className="text-[#D4AF5A] font-semibold">
                                {player.current_absolute_lp} LP abs.
                              </strong>
                            </span>
                          </div>
                          <PlayerChart
                            data={player.history}
                            color={isPositive ? '#34D399' : isNeutral ? '#D4AF5A' : '#FB7185'}
                          />
                        </div>
                      </div>

                      {/* Match History */}
                      <div className="space-y-3.5 pt-6">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C89B3C]" />
                          <span>Partidas recientes (SoloQ)</span>
                        </div>

                        {loadingMatches[player.puuid] ? (
                          <div className="flex flex-col items-center justify-center py-16 bg-[#0C0F16] border border-white/[0.07] rounded-xl gap-3">
                            <Loader2 className="w-7 h-7 animate-spin text-[#D4AF5A]" />
                            <span className="text-xs font-medium text-slate-400">
                              Cargando historial de partidas...
                            </span>
                          </div>
                        ) : !playerMatches[player.puuid] || playerMatches[player.puuid].length === 0 ? (
                          <div className="text-center py-14 bg-[#0C0F16] border border-white/[0.07] rounded-xl">
                            <span className="text-xs text-slate-500">
                              No se encontraron partidas recientes.
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {playerMatches[player.puuid].map((m: MatchInfo) => {
                              const matchWin = m.win;
                              const team1 = m.participants.slice(0, 5);
                              const team2 = m.participants.slice(5, 10);

                              return (
                                <div
                                  key={m.matchId}
                                  className={`bg-[#0C0F16] hover:bg-[#10141D] border border-l-2 rounded-xl transition-colors grid grid-cols-1 md:grid-cols-[135px_1fr_auto] items-center gap-4 p-4 ${
                                    matchWin
                                      ? 'border-emerald-500/20 border-l-emerald-400/80'
                                      : 'border-rose-500/20 border-l-rose-400/80'
                                  }`}
                                >
                                  {/* Result & Timestamps */}
                                  <div className="space-y-1 md:border-r border-white/[0.06] md:pr-4 tabular-nums">
                                    <span
                                      className={`block text-xs font-semibold uppercase tracking-wide ${
                                        matchWin ? 'text-emerald-300' : 'text-rose-300'
                                      }`}
                                    >
                                      {matchWin ? 'Victoria' : 'Derrota'}
                                    </span>
                                    <span className="block text-[11px] text-slate-400 font-medium">
                                      {m.gameMode.replace('CLASSIC', 'SoloQ')}
                                    </span>
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                      <span>{getElapsedTime(m.gameCreation)}</span>
                                      <span>·</span>
                                      <span>{formatDuration(m.gameDuration)}</span>
                                    </div>
                                  </div>

                                  {/* Champion, KDA, CS & Items */}
                                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 flex-1">
                                    <div className="flex items-center gap-3.5">
                                      <div className="relative w-11 h-11 rounded-full overflow-hidden border border-white/[0.12] shrink-0 bg-[#0A0D13]">
                                        <img
                                          src={getChampionIconUrl(ddragonVersion, m.championName)}
                                          alt={m.championName}
                                          className="w-full h-full object-cover"
                                          onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = getChampionIconUrl(ddragonVersion, 'Aatrox');
                                          }}
                                        />
                                      </div>

                                      <div className="tabular-nums">
                                        <h5 className="font-semibold text-sm text-white">{m.championName}</h5>
                                        <div className="text-xs font-semibold text-slate-200 mt-0.5">
                                          {m.kills} <span className="text-slate-500">/</span>{' '}
                                          <span className="text-rose-300">{m.deaths}</span>{' '}
                                          <span className="text-slate-500">/</span> {m.assists}
                                        </div>
                                        <span className="block text-[11px] text-slate-400 mt-0.5">
                                          {m.kda} KDA
                                        </span>
                                      </div>
                                    </div>

                                    <div className="text-left md:text-center tabular-nums">
                                      <span className="block text-xs font-semibold text-slate-200">
                                        {m.cs} CS
                                      </span>
                                      <span className="block text-[11px] text-slate-400">
                                        {m.gameDuration > 0
                                          ? (m.cs / (m.gameDuration / 60)).toFixed(1)
                                          : '0.0'}{' '}
                                        CS/min
                                      </span>
                                    </div>

                                    {/* Items Grid */}
                                    <div className="flex items-center gap-1 bg-[#0A0D13] p-1.5 rounded-lg border border-white/[0.06]">
                                      {m.items.map((item: number, idx: number) => {
                                        const isTrinket = idx === 6;
                                        if (item === 0) {
                                          return (
                                            <div
                                              key={idx}
                                              className={`w-7 h-7 bg-[#10141D] border border-white/[0.06] rounded-md ${
                                                isTrinket ? 'ml-1.5 border-dashed' : ''
                                              }`}
                                            />
                                          );
                                        }

                                        return (
                                          <div
                                            key={idx}
                                            className={`relative w-7 h-7 rounded-md overflow-hidden border border-white/[0.10] shrink-0 ${
                                              isTrinket ? 'ml-1.5 border-[#C89B3C]/35' : ''
                                            }`}
                                          >
                                            <img
                                              src={getItemIconUrl(ddragonVersion, item)}
                                              alt={`Item ${item}`}
                                              className="w-full h-full object-cover"
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* 5v5 Teams */}
                                  <div className="hidden lg:grid grid-cols-2 gap-x-5 gap-y-1 text-[11px] text-slate-400 border-l border-white/[0.06] pl-4 shrink-0 max-w-[290px]">
                                    <div className="space-y-1">
                                      {team1.map((p: ParticipantMatchInfo, idx: number) => (
                                        <div key={idx} className="flex items-center gap-1.5 truncate max-w-[130px]">
                                          <img
                                            src={getChampionIconUrl(ddragonVersion, p.championName)}
                                            alt={p.championName}
                                            className="w-3.5 h-3.5 rounded border border-white/[0.10] shrink-0"
                                            onError={(e) => {
                                              e.currentTarget.onerror = null;
                                              e.currentTarget.src = getChampionIconUrl(ddragonVersion, 'Aatrox');
                                            }}
                                          />
                                          <span
                                            className={`truncate ${
                                              p.isCurrent ? 'font-semibold text-[#D4AF5A]' : 'text-slate-400'
                                            }`}
                                          >
                                            {p.gameName}
                                          </span>
                                        </div>
                                      ))}
                                    </div>

                                    <div className="space-y-1">
                                      {team2.map((p: ParticipantMatchInfo, idx: number) => (
                                        <div key={idx} className="flex items-center gap-1.5 truncate max-w-[130px]">
                                          <img
                                            src={getChampionIconUrl(ddragonVersion, p.championName)}
                                            alt={p.championName}
                                            className="w-3.5 h-3.5 rounded border border-white/[0.10] shrink-0"
                                            onError={(e) => {
                                              e.currentTarget.onerror = null;
                                              e.currentTarget.src = getChampionIconUrl(ddragonVersion, 'Aatrox');
                                            }}
                                          />
                                          <span
                                            className={`truncate ${
                                              p.isCurrent ? 'font-semibold text-[#D4AF5A]' : 'text-slate-400'
                                            }`}
                                          >
                                            {p.gameName}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
