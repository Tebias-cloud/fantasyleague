"use client";

/* External profile icons use dynamic URLs and native fallback handling. */
/* eslint-disable @next/next/no-img-element */

import React, { useMemo, useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea,
} from 'recharts';
import { TrendingUp, Layers, Scale, RotateCcw } from 'lucide-react';
import { FALLBACK_DDRAGON_VERSION, getProfileIconUrl } from '@/lib/ddragon';
import { buildCompressedEloScale } from '@/lib/elo-scale';

type ChartMode = 'delta' | 'wl' | 'elo';
type SelectionMode = 'top4' | 'all' | 'custom';

// Convertir LP Absoluto a Rango/División legible en español
const absoluteLPToRank = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded >= 2800) {
    const lp = rounded - 2800;
    if (lp >= 1000) return `Challenger · ${lp} LP`;
    if (lp >= 500) return `Grandmaster · ${lp} LP`;
    return `Master · ${lp} LP`;
  }
  const tiers = [
    { name: 'Diamante', val: 2400 },
    { name: 'Esmeralda', val: 2000 },
    { name: 'Platino', val: 1600 },
    { name: 'Oro', val: 1200 },
    { name: 'Plata', val: 800 },
    { name: 'Bronce', val: 400 },
    { name: 'Hierro', val: 0 },
  ];
  for (const t of tiers) {
    if (rounded >= t.val) {
      const diff = rounded - t.val;
      const divIdx = Math.min(3, Math.floor(diff / 100));
      const lp = diff % 100;
      const divisions = ['IV', 'III', 'II', 'I'];
      return `${t.name} ${divisions[divIdx]} · ${lp} LP`;
    }
  }
  return 'Unranked';
};

// Etiquetas limpias y espaciadas para el Eje Y en modo ELO Real
const formatAbsoluteYAxisTick = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded >= 2800) {
    const lp = rounded - 2800;
    if (lp >= 1000) {
      const k = (lp / 1000).toFixed(lp % 1000 === 0 ? 0 : 1);
      return `Chall ${k}k`;
    }
    if (lp >= 500) return `GM ${lp}`;
    return lp > 0 ? `Master ${lp}` : 'Master';
  }
  const tiers = [
    { name: 'Dia', val: 2400 },
    { name: 'Eme', val: 2000 },
    { name: 'Plat', val: 1600 },
    { name: 'Oro', val: 1200 },
    { name: 'Plata', val: 800 },
    { name: 'Bronce', val: 400 },
    { name: 'Hierro', val: 0 },
  ];
  for (const t of tiers) {
    if (rounded >= t.val) {
      const diff = rounded - t.val;
      const divIdx = Math.min(3, Math.floor(diff / 100));
      const divisions = ['IV', 'III', 'II', 'I'];
      return `${t.name} ${divisions[divIdx]}`;
    }
  }
  return 'Unr';
};

const formatDeltaYAxisTick = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded} LP`;
  if (rounded < 0) return `${rounded} LP`;
  return '0 LP';
};

const formatWlYAxisTick = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded}`;
  return `${rounded}`;
};

const formatSignedLp = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded} LP`;
  if (rounded < 0) return `${rounded} LP`;
  return '0 LP';
};

const formatSignedNet = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${rounded} neto`;
  return `${rounded} neto`;
};

interface PlayerHistoryPoint {
  date: string;
  timestamp?: number;
  lp: number;
  wins?: number;
  losses?: number;
  netWins?: number;
}

interface Player {
  puuid: string;
  game_name: string;
  tag_line?: string;
  profile_icon_id?: number | null;
  start_absolute_lp?: number;
  current_absolute_lp?: number;
  history: PlayerHistoryPoint[];
  delta?: number;
  wins?: number;
  losses?: number;
  tier?: string;
  division?: string;
}

const getPlayerBaselineLp = (player: Player): number => {
  if (typeof player.start_absolute_lp === 'number' && Number.isFinite(player.start_absolute_lp)) {
    return player.start_absolute_lp;
  }
  return player.history[0]?.lp ?? 0;
};

// Caché en memoria para evitar parpadeos en tooltips/chips
const failedIconsCache = new Set<string>();

const SafeProfileIcon = React.memo(function SafeProfileIcon({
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
  const fallbackUrl = getProfileIconUrl(ddragonVersion, 0);

  const [src, setSrc] = useState(() => (failedIconsCache.has(primaryUrl) ? fallbackUrl : primaryUrl));

  useEffect(() => {
    const currentUrl = getProfileIconUrl(ddragonVersion, iconId);
    setSrc(failedIconsCache.has(currentUrl) ? fallbackUrl : currentUrl);
  }, [iconId, ddragonVersion, fallbackUrl]);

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

interface GlobalChartProps {
  players: Player[];
  ddragonVersion?: string;
}

// Paleta oscura coherente estilo esports (legible y sin neón chillón)
const LINE_COLORS = [
  '#D4AF5A', // Gold
  '#38BDF8', // Sky
  '#34D399', // Sage Emerald
  '#A78BFA', // Soft Violet
  '#FB7185', // Rose
  '#F59E0B', // Warm Amber
  '#2DD4BF', // Muted Teal
  '#94A3B8', // Slate
  '#60A5FA', // Cobalt
  '#C084FC', // Orchid
];

function buildDeltaOrWlTicks(min: number, max: number, isWl: boolean): number[] {
  const span = Math.max(1, max - min);
  const stepCandidates = isWl
    ? [1, 2, 3, 5, 10, 15, 20, 25]
    : [25, 50, 100, 150, 200, 250, 500];
  const step = stepCandidates.find((s) => span / s <= 6) ?? stepCandidates[stepCandidates.length - 1];
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end; v += step) {
    ticks.push(v);
  }
  return ticks;
}

const GlobalChart = React.memo(function GlobalChart({
  players,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
}: GlobalChartProps) {
  // Modo por defecto: LP Ganados (Delta) — curvas limpias partiendo en 0
  const [mode, setMode] = useState<ChartMode>('delta');
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('top4');
  const [customSelected, setCustomSelected] = useState<Set<string>>(() => new Set());
  const [hoveredPlayer, setHoveredPlayer] = useState<string | null>(null);

  // Filtros avanzados
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [selectedDivision, setSelectedDivision] = useState<string>('ALL');
  const [selectedDays, setSelectedDays] = useState<number>(0);

  // Mapa estable de color por jugador
  const playerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p, idx) => {
      map.set(p.game_name, LINE_COLORS[idx % LINE_COLORS.length]);
    });
    return map;
  }, [players]);

  // 1. Filtrar invocadores por Liga y División
  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      const tierMatch =
        selectedLeague === 'ALL' || p.tier?.toUpperCase() === selectedLeague.toUpperCase();
      const isMasterPlus = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(
        p.tier?.toUpperCase() || '',
      );
      const divMatch =
        selectedDivision === 'ALL' ||
        isMasterPlus ||
        p.division?.toUpperCase() === selectedDivision.toUpperCase();
      return tierMatch && divMatch;
    });
  }, [players, selectedLeague, selectedDivision]);

  // 2. Determinar jugadores visibles (Top 4 por defecto, Todos, o selección personalizada)
  const visibleNames = useMemo(() => {
    if (selectionMode === 'all') {
      return new Set(filteredPlayers.map((p) => p.game_name));
    }
    if (selectionMode === 'top4') {
      return new Set(filteredPlayers.slice(0, 4).map((p) => p.game_name));
    }
    const filteredSet = new Set(filteredPlayers.map((p) => p.game_name));
    const next = new Set<string>();
    customSelected.forEach((name) => {
      if (filteredSet.has(name)) next.add(name);
    });
    return next;
  }, [filteredPlayers, selectionMode, customSelected]);

  const visiblePlayers = useMemo(
    () => filteredPlayers.filter((p) => visibleNames.has(p.game_name)),
    [filteredPlayers, visibleNames],
  );

  const togglePlayerVisibility = (playerName: string) => {
    const next = new Set(visibleNames);
    if (next.has(playerName)) {
      next.delete(playerName);
    } else {
      next.add(playerName);
    }
    setSelectionMode('custom');
    setCustomSelected(next);
    if (hoveredPlayer === playerName) {
      setHoveredPlayer(null);
    }
  };

  // 3. Construir línea de tiempo estrictamente cronológica (soporta ingresos escalonados)
  const timelineDates = useMemo(() => {
    const dateMeta = new Map<string, { timestamp: number; order: number }>();
    let orderCounter = 0;

    // Usamos filteredPlayers para mantener la ventana temporal completa de la sala aunque un jugador haya entrado tarde
    const sourcePlayers = visiblePlayers.length > 0 ? filteredPlayers : visiblePlayers;
    sourcePlayers.forEach((p) => {
      p.history.forEach((h) => {
        const existing = dateMeta.get(h.date);
        const ts =
          typeof h.timestamp === 'number' && Number.isFinite(h.timestamp)
            ? h.timestamp
            : Number.NaN;
        if (!existing) {
          dateMeta.set(h.date, { timestamp: ts, order: orderCounter++ });
        } else if (Number.isNaN(existing.timestamp) && !Number.isNaN(ts)) {
          existing.timestamp = ts;
        }
      });
    });

    let dates = Array.from(dateMeta.entries())
      .sort((a, b) => {
        const tsA = a[1].timestamp;
        const tsB = b[1].timestamp;
        if (!Number.isNaN(tsA) && !Number.isNaN(tsB)) return tsA - tsB;
        return a[1].order - b[1].order;
      })
      .map(([date]) => date);

    if (selectedDays > 0 && dates.length > selectedDays) {
      dates = dates.slice(dates.length - selectedDays);
    }

    return dates;
  }, [filteredPlayers, visiblePlayers, selectedDays]);

  // 4. Escala ELO Real comprimida calculada dinámicamente solo sobre los jugadores visibles y fechas activas
  const eloScale = useMemo(() => {
    if (mode !== 'elo') return null;
    const activeDateSet = new Set(timelineDates);
    const lpSeries = visiblePlayers.map((p) =>
      p.history.filter((h) => activeDateSet.has(h.date)).map((h) => h.lp),
    );
    return buildCompressedEloScale(lpSeries);
  }, [mode, visiblePlayers, timelineDates]);

  // 5. Construir puntos del gráfico respetando null antes de la fecha de ingreso (sin líneas inventadas)
  const data = useMemo(() => {
    const playerMaps = visiblePlayers.map((p) => {
      const historyMap = new Map<string, PlayerHistoryPoint>();
      p.history.forEach((h) => historyMap.set(h.date, h));
      return {
        name: p.game_name,
        baseline: getPlayerBaselineLp(p),
        map: historyMap,
        firstDate: p.history[0]?.date ?? null,
      };
    });

    const chartData = timelineDates.map((date) => {
      const point: Record<string, string | number | null> = { date };

      playerMaps.forEach((p) => {
        const snap = p.map.get(date);
        if (snap) {
          const absLp = snap.lp;
          const deltaLp = absLp - p.baseline;
          const wins = snap.wins ?? 0;
          const losses = snap.losses ?? 0;
          const netWins = snap.netWins ?? wins - losses;

          point[p.name] =
            mode === 'wl'
              ? netWins
              : mode === 'delta'
                ? deltaLp
                : eloScale
                  ? eloScale.toY(absLp)
                  : absLp;
          point[`__abs_${p.name}`] = absLp;
          point[`__delta_${p.name}`] = deltaLp;
          point[`__wins_${p.name}`] = wins;
          point[`__losses_${p.name}`] = losses;
          point[`__net_${p.name}`] = netWins;
        }
      });

      return point;
    });

    // Forward-fill SOLO después de que el jugador ya ingresó (si nunca apareció antes, queda undefined/null)
    chartData.forEach((point, i) => {
      if (i === 0) return;
      visiblePlayers.forEach((p) => {
        if (point[p.game_name] === undefined && chartData[i - 1][p.game_name] !== undefined) {
          point[p.game_name] = chartData[i - 1][p.game_name];
          point[`__abs_${p.game_name}`] = chartData[i - 1][`__abs_${p.game_name}`];
          point[`__delta_${p.game_name}`] = chartData[i - 1][`__delta_${p.game_name}`];
          point[`__wins_${p.game_name}`] = chartData[i - 1][`__wins_${p.game_name}`];
          point[`__losses_${p.game_name}`] = chartData[i - 1][`__losses_${p.game_name}`];
          point[`__net_${p.game_name}`] = chartData[i - 1][`__net_${p.game_name}`];
        }
      });
    });

    return chartData;
  }, [timelineDates, visiblePlayers, mode, eloScale]);

  // 6. Calcular dominio Y y ticks según modo
  const { yMin, yMax, yTicks } = useMemo(() => {
    if (mode === 'elo' && eloScale) {
      return {
        yMin: eloScale.yMin,
        yMax: eloScale.yMax,
        yTicks: eloScale.scaledTicks,
      };
    }

    let min = Infinity;
    let max = -Infinity;

    data.forEach((point) => {
      visiblePlayers.forEach((p) => {
        const val = point[p.game_name];
        if (typeof val === 'number' && Number.isFinite(val)) {
          if (val < min) min = val;
          if (val > max) max = val;
        }
      });
    });

    if (min === Infinity || max === -Infinity) {
      if (mode === 'wl') {
        return { yMin: -4, yMax: 4, yTicks: [-4, -2, 0, 2, 4] };
      }
      return { yMin: -100, yMax: 100, yTicks: [-100, -50, 0, 50, 100] };
    }

    // Asegurar que 0 siempre sea visible en Balance W/L y LP Ganados
    min = Math.min(min, 0);
    max = Math.max(max, 0);

    if (mode === 'wl') {
      const pad = Math.max(1, Math.ceil((max - min) * 0.14));
      const ticks = buildDeltaOrWlTicks(min - pad, max + pad, true);
      return {
        yMin: ticks[0] ?? min - pad,
        yMax: ticks[ticks.length - 1] ?? max + pad,
        yTicks: ticks,
      };
    }

    const pad = Math.max(30, Math.round((max - min) * 0.12));
    const ticks = buildDeltaOrWlTicks(min - pad, max + pad, false);
    return {
      yMin: ticks[0] ?? min - pad,
      yMax: ticks[ticks.length - 1] ?? max + pad,
      yTicks: ticks,
    };
  }, [mode, eloScale, data, visiblePlayers]);

  interface TooltipPayloadItem {
    name?: string;
    value?: number;
    color?: string;
    payload?: Record<string, string | number | null>;
  }

  interface CustomTooltipProps {
    active?: boolean;
    payload?: TooltipPayloadItem[];
    label?: string;
  }

  const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
    if (!active || !payload || payload.length === 0) return null;

    const uniqueItems = payload
      .filter(
        (item, index, self) =>
          item.name &&
          typeof item.value === 'number' &&
          self.findIndex((t) => t.name === item.name) === index,
      )
      .sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0));

    if (uniqueItems.length === 0) return null;

    const focusedName =
      hoveredPlayer && uniqueItems.some((item) => item.name === hoveredPlayer)
        ? hoveredPlayer
        : uniqueItems[0].name;

    const orderedItems = [
      ...uniqueItems.filter((item) => item.name === focusedName),
      ...uniqueItems.filter((item) => item.name !== focusedName),
    ];

    return (
      <div className="bg-[#0B0E14]/95 border border-white/[0.10] rounded-xl p-3.5 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.9)] backdrop-blur-md min-w-[250px] max-w-[320px]">
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2 mb-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            {label}
          </span>
          <span className="text-[10px] font-medium text-slate-500">
            {mode === 'wl' ? 'Balance W/L' : mode === 'delta' ? 'LP Ganados' : 'ELO Real'}
          </span>
        </div>

        <div className="space-y-2">
          {orderedItems.map((item) => {
            const name = String(item.name ?? '');
            const player = players.find((p) => p.game_name === name);
            if (!player) return null;

            const isFocused = name === focusedName;
            const absLp = Number(item.payload?.[`__abs_${name}`] ?? player.current_absolute_lp ?? 0);
            const deltaLp = Number(item.payload?.[`__delta_${name}`] ?? player.delta ?? 0);
            const wins = Number(item.payload?.[`__wins_${name}`] ?? player.wins ?? 0);
            const losses = Number(item.payload?.[`__losses_${name}`] ?? player.losses ?? 0);
            const netWins = Number(item.payload?.[`__net_${name}`] ?? wins - losses);

            const isMetricPositive = mode === 'wl' ? netWins >= 0 : deltaLp >= 0;

            return (
              <div
                key={name}
                className={`flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 transition-colors ${
                  isFocused
                    ? 'bg-white/[0.05] border border-white/[0.08]'
                    : 'opacity-70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color || '#D4AF5A' }}
                  />
                  <div className="w-5 h-5 rounded-full overflow-hidden border border-white/[0.1] bg-[#0A0D13] shrink-0">
                    <SafeProfileIcon
                      iconId={player.profile_icon_id || 0}
                      alt={name}
                      className="w-full h-full object-cover"
                      ddragonVersion={ddragonVersion}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{name}</p>
                    <p className="text-[10px] text-slate-400 truncate tabular-nums">
                      {absoluteLPToRank(absLp)}
                    </p>
                  </div>
                </div>

                {mode === 'wl' ? (
                  <div className="text-right tabular-nums shrink-0">
                    <span
                      className={`block text-xs font-semibold ${
                        isMetricPositive ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {formatSignedNet(netWins)}
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      {wins}W - {losses}L
                    </span>
                  </div>
                ) : (
                  <span
                    className={`text-xs font-semibold tabular-nums shrink-0 ${
                      isMetricPositive ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {formatSignedLp(deltaLp)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (!players || players.length === 0) return null;

  const hasActiveFilters =
    selectedLeague !== 'ALL' || selectedDivision !== 'ALL' || selectedDays !== 0;

  return (
    <section className="w-full bg-[#10141D] border border-white/[0.08] rounded-2xl p-4 sm:p-6 lg:p-7 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.85)] mb-8 space-y-5">
      {/* Header + 3-Mode Segmented Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div className="space-y-1">
          <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Progreso General
          </h3>
          <p className="text-xs sm:text-sm text-slate-400">
            {mode === 'delta'
              ? 'LP ganados o perdidos desde la fecha de ingreso de cada invocador (partiendo en 0 LP).'
              : mode === 'wl'
                ? 'Balance neto de victorias menos derrotas dentro de la sala desde el ingreso de cada invocador.'
                : eloScale?.isCompressed
                  ? 'Rango y LP real de los jugadores visibles · Tramos sin jugadores comprimidos para mejor lectura.'
                  : 'Evolución de rango y LP real a lo largo de la competencia.'}
          </p>
        </div>

        {/* Toggle 3 vistas: LP Ganados (Delta) [default], Balance W/L, ELO Real */}
        <div
          role="group"
          aria-label="Modo de visualización del gráfico"
          className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#0A0D13] border border-white/[0.08] self-start lg:self-auto gap-0.5"
        >
          <button
            type="button"
            onClick={() => {
              setMode('delta');
              setHoveredPlayer(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'delta'
                ? 'bg-[#C89B3C] text-[#090B10]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            LP Ganados
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('wl');
              setHoveredPlayer(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'wl'
                ? 'bg-[#C89B3C] text-[#090B10]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            Balance W/L
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('elo');
              setHoveredPlayer(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'elo'
                ? 'bg-[#C89B3C] text-[#090B10]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            ELO Real
          </button>
        </div>
      </div>

      {/* Filtros compactos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-[#0A0D13] border border-white/[0.06] rounded-xl text-xs">
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Liga / Rango
          </label>
          <select
            value={selectedLeague}
            onChange={(e) => {
              setSelectedLeague(e.target.value);
              setHoveredPlayer(null);
            }}
            className="bg-[#10141D] border border-white/[0.08] rounded-lg px-3 py-2 text-slate-200 font-medium outline-none cursor-pointer focus:border-[#C89B3C]/50 transition-colors"
          >
            <option value="ALL">Todas las ligas</option>
            <option value="CHALLENGER">Challenger</option>
            <option value="GRANDMASTER">Grandmaster</option>
            <option value="MASTER">Master</option>
            <option value="DIAMOND">Diamante</option>
            <option value="EMERALD">Esmeralda</option>
            <option value="PLATINUM">Platino</option>
            <option value="GOLD">Oro</option>
            <option value="SILVER">Plata</option>
            <option value="BRONZE">Bronce</option>
            <option value="IRON">Hierro</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            División
          </label>
          <select
            value={selectedDivision}
            onChange={(e) => {
              setSelectedDivision(e.target.value);
              setHoveredPlayer(null);
            }}
            className="bg-[#10141D] border border-white/[0.08] rounded-lg px-3 py-2 text-slate-200 font-medium outline-none cursor-pointer focus:border-[#C89B3C]/50 transition-colors"
          >
            <option value="ALL">Todas</option>
            <option value="I">División I</option>
            <option value="II">División II</option>
            <option value="III">División III</option>
            <option value="IV">División IV</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Rango temporal
          </label>
          <select
            value={selectedDays}
            onChange={(e) => {
              setSelectedDays(Number(e.target.value));
              setHoveredPlayer(null);
            }}
            className="bg-[#10141D] border border-white/[0.08] rounded-lg px-3 py-2 text-slate-200 font-medium outline-none cursor-pointer focus:border-[#C89B3C]/50 transition-colors"
          >
            <option value="0">Todo el torneo</option>
            <option value="3">Últimos 3 días</option>
            <option value="5">Últimos 5 días</option>
            <option value="7">Últimos 7 días</option>
          </select>
        </div>
      </div>

      {/* Área principal del gráfico */}
      {filteredPlayers.length === 0 ? (
        <div className="h-[300px] sm:h-[360px] w-full flex flex-col items-center justify-center border border-dashed border-white/[0.08] bg-[#0A0D13]/50 rounded-xl px-4 gap-3 text-center">
          <span className="text-slate-400 font-medium text-sm">
            No hay invocadores que coincidan con los filtros seleccionados.
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedLeague('ALL');
                setSelectedDivision('ALL');
                setSelectedDays(0);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF5A] hover:text-[#E5C67A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-3.5 py-2 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restablecer filtros
            </button>
          )}
        </div>
      ) : visiblePlayers.length === 0 ? (
        <div className="h-[300px] sm:h-[360px] w-full flex flex-col items-center justify-center border border-dashed border-white/[0.08] bg-[#0A0D13]/50 rounded-xl px-4 gap-3 text-center">
          <span className="text-slate-400 font-medium text-sm">
            Activa al menos un invocador en los chips inferiores para ver su progreso.
          </span>
          <button
            type="button"
            onClick={() => setSelectionMode('top4')}
            className="text-xs font-semibold text-[#D4AF5A] hover:text-[#E5C67A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-3.5 py-2 rounded-lg transition-colors"
          >
            Mostrar Top 4
          </button>
        </div>
      ) : data.length === 0 ? (
        <div className="h-[300px] sm:h-[360px] w-full flex flex-col items-center justify-center border border-dashed border-white/[0.08] bg-[#0A0D13]/50 rounded-xl px-4 gap-2 text-center">
          <span className="text-slate-400 font-medium text-sm">
            Aún no hay historial de progreso registrado.
          </span>
          <span className="text-slate-500 text-xs">
            El gráfico aparecerá cuando se registren snapshots de LP.
          </span>
        </div>
      ) : (
        <div className="h-[300px] sm:h-[380px] lg:h-[420px] w-full pt-2">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 840, height: 380 }}
          >
            <LineChart
              data={data}
              margin={{ top: 14, right: 20, bottom: 10, left: 6 }}
              onMouseMove={(state) => {
                const activePayload = (
                  state as {
                    activePayload?: Array<{ name?: string; value?: number }>;
                    chartY?: number;
                  }
                )?.activePayload;
                const chartY = (state as { chartY?: number })?.chartY;

                if (activePayload && activePayload.length > 0 && chartY !== undefined) {
                  const plotHeight = 310;
                  const topOffset = 14;
                  const pct = Math.max(0, Math.min(1, (chartY - topOffset) / plotHeight));
                  const estimatedVal = yMax - pct * (yMax - yMin);

                  let closest = '';
                  let minDiff = Infinity;

                  activePayload.forEach((item) => {
                    if (typeof item.value === 'number' && Number.isFinite(item.value)) {
                      const diff = Math.abs(item.value - estimatedVal);
                      if (diff < minDiff) {
                        minDiff = diff;
                        closest = item.name || '';
                      }
                    }
                  });

                  setHoveredPlayer(closest || null);
                }
              }}
              onMouseLeave={() => setHoveredPlayer(null)}
            >
              <CartesianGrid
                strokeDasharray="3 4"
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
              />

              {/* Franjas sutiles indicando tramos vacíos comprimidos en modo ELO Real */}
              {mode === 'elo' &&
                eloScale?.gaps.map((gap, idx) => (
                  <ReferenceArea
                    key={`gap-${idx}`}
                    y1={gap.scaledStart}
                    y2={gap.scaledEnd}
                    fill="rgba(255,255,255,0.025)"
                    stroke="rgba(255,255,255,0.07)"
                    strokeDasharray="3 3"
                  />
                ))}

              <XAxis
                dataKey="date"
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={24}
              />

              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[yMin, yMax]}
                ticks={yTicks}
                tickFormatter={(val: number) => {
                  if (mode === 'wl') return formatWlYAxisTick(val);
                  if (mode === 'delta') return formatDeltaYAxisTick(val);
                  return formatAbsoluteYAxisTick(eloScale ? eloScale.fromY(val) : val);
                }}
                width={mode === 'wl' ? 50 : mode === 'delta' ? 68 : 92}
                tickMargin={10}
              />

              {(mode === 'delta' || mode === 'wl') && (
                <ReferenceLine
                  y={0}
                  stroke="rgba(255,255,255,0.22)"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
              )}

              <Tooltip
                content={<CustomTooltip />}
                cursor={{ stroke: 'rgba(255,255,255,0.14)', strokeWidth: 1 }}
              />

              {visiblePlayers.map((p) => {
                const color = playerColorMap.get(p.game_name) ?? LINE_COLORS[0];
                const isHovered = hoveredPlayer === p.game_name;
                const hasHover = hoveredPlayer !== null;

                return (
                  <Line
                    key={p.puuid}
                    type="monotone"
                    dataKey={p.game_name}
                    name={p.game_name}
                    stroke={color}
                    strokeWidth={isHovered ? 3.5 : hasHover ? 1.5 : 2.4}
                    strokeOpacity={isHovered ? 1 : hasHover ? 0.16 : 0.9}
                    dot={false}
                    activeDot={
                      isHovered || !hasHover
                        ? { r: isHovered ? 5.5 : 4, strokeWidth: 2, stroke: '#090B10' }
                        : false
                    }
                    connectNulls={false}
                    isAnimationActive={false}
                    onMouseEnter={() => setHoveredPlayer(p.game_name)}
                    onMouseLeave={() => setHoveredPlayer(null)}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Leyenda interactiva con chips + controles rápidos Top 4 / Todos */}
      {filteredPlayers.length > 0 && (
        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[11px] font-medium text-slate-400">
              Mostrando{' '}
              <strong className="text-slate-200 tabular-nums">{visiblePlayers.length}</strong> de{' '}
              <strong className="text-slate-200 tabular-nums">{filteredPlayers.length}</strong>{' '}
              invocadores · Pasa el cursor para destacar o haz clic para activar/desactivar
            </span>

            {filteredPlayers.length > 4 && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode('top4');
                    setHoveredPlayer(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                    selectionMode === 'top4'
                      ? 'bg-[#C89B3C]/15 border-[#C89B3C]/40 text-[#D4AF5A]'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Top 4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode('all');
                    setHoveredPlayer(null);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                    selectionMode === 'all'
                      ? 'bg-[#C89B3C]/15 border-[#C89B3C]/40 text-[#D4AF5A]'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Todos ({filteredPlayers.length})
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {filteredPlayers.map((p) => {
              const color = playerColorMap.get(p.game_name) ?? LINE_COLORS[0];
              const isVisible = visibleNames.has(p.game_name);
              const isHovered = hoveredPlayer === p.game_name;
              const hasHover = hoveredPlayer !== null;

              const chipValue =
                mode === 'wl'
                  ? (p.wins ?? 0) - (p.losses ?? 0)
                  : (p.delta ?? 0);
              const isPositive = chipValue >= 0;

              return (
                <button
                  key={p.puuid}
                  type="button"
                  aria-pressed={isVisible}
                  onMouseEnter={() => isVisible && setHoveredPlayer(p.game_name)}
                  onMouseLeave={() => setHoveredPlayer(null)}
                  onClick={() => togglePlayerVisibility(p.game_name)}
                  className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs border transition-all cursor-pointer select-none ${
                    !isVisible
                      ? 'bg-[#0A0D13]/60 border-white/[0.05] text-slate-500 opacity-50 hover:opacity-80'
                      : isHovered
                        ? 'bg-white/[0.08] border-white/[0.22] text-white'
                        : hasHover
                          ? 'bg-[#0A0D13] border-white/[0.07] text-slate-400 opacity-50'
                          : 'bg-[#0A0D13] border-white/[0.09] text-slate-200 hover:border-white/[0.18]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: isVisible ? color : '#475569' }}
                  />
                  <div className="w-4 h-4 rounded-full overflow-hidden border border-white/[0.1] bg-[#0A0D13] shrink-0">
                    <SafeProfileIcon
                      iconId={p.profile_icon_id || 0}
                      alt={p.game_name}
                      className="w-full h-full object-cover"
                      ddragonVersion={ddragonVersion}
                    />
                  </div>
                  <span className={`font-medium ${!isVisible ? 'line-through' : ''}`}>
                    {p.game_name}
                  </span>
                  <span
                    className={`text-[10px] font-semibold tabular-nums ${
                      !isVisible
                        ? 'text-slate-600'
                        : isPositive
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                    }`}
                  >
                    {chipValue > 0 ? `+${chipValue}` : chipValue}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
});

export default GlobalChart;
