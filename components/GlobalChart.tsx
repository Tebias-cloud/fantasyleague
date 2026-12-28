"use client";

/* External profile icons use dynamic URLs and native fallback handling. */
/* eslint-disable @next/next/no-img-element */

import React, { useMemo, useState } from 'react';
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
import { TrendingUp, Layers, Scale, X } from 'lucide-react';
import { FALLBACK_DDRAGON_VERSION, getProfileIconUrl } from '@/lib/ddragon';
import { buildCompressedEloScale } from '@/lib/elo-scale';
import { getDict, type Locale } from '@/lib/i18n';

type ChartMode = 'delta' | 'wl' | 'elo';
type SelectionMode = 'top4' | 'all' | 'custom';
type TimeRangeDays = 0 | 7 | 3;

const TIME_RANGE_OPTIONS: Array<{ value: TimeRangeDays; label: string }> = [
  { value: 0, label: 'Todo' },
  { value: 7, label: '7d' },
  { value: 3, label: '3d' },
];

// Convertir LP Absoluto a Rango/División legible en español
const absoluteLPToRank = (value: number): string => {
  const rounded = Math.round(value);
  if (rounded >= 2800) {
    const lp = rounded - 2800;
    if (lp >= 1000) return `Chall · ${lp} LP`;
    if (lp >= 500) return `GM · ${lp} LP`;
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
  if (rounded > 0) return `+${rounded}`;
  return `${rounded}`;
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

// Caché en memoria para evitar parpadeos en iconos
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

  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const src =
    failedIconsCache.has(primaryUrl) || failedUrl === primaryUrl
      ? fallbackUrl
      : primaryUrl;

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        failedIconsCache.add(primaryUrl);
        setFailedUrl(primaryUrl);
      }}
    />
  );
});

interface GlobalChartProps {
  players: Player[];
  ddragonVersion?: string;
  locale?: Locale;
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

/** Empty tooltip renderer so Recharts draws only the clean vertical crosshair without blocking curves. */
function EmptyTooltip() {
  return null;
}

const GlobalChart = React.memo(function GlobalChart({
  players,
  ddragonVersion = FALLBACK_DDRAGON_VERSION,
  locale = 'es',
}: GlobalChartProps) {
  const t = getDict(locale).chart;
  const [mode, setMode] = useState<ChartMode>('delta');
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('top4');
  const [customSelected, setCustomSelected] = useState<Set<string>>(() => new Set());
  const [selectedDays, setSelectedDays] = useState<TimeRangeDays>(0);

  // Crosshair index on X-axis (updates pinned readout bar without dimming lines)
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Intentional focus ONLY via legend chip hover or direct click on a series
  const [hoveredChip, setHoveredChip] = useState<string | null>(null);
  const [pinnedPlayer, setPinnedPlayer] = useState<string | null>(null);

  // Mapa estable de color por jugador
  const playerColorMap = useMemo(() => {
    const map = new Map<string, string>();
    players.forEach((p, idx) => {
      map.set(p.game_name, LINE_COLORS[idx % LINE_COLORS.length]);
    });
    return map;
  }, [players]);

  // 1. Jugadores visibles (Top 4 por defecto, Todos o selección personalizada)
  const visibleNames = useMemo(() => {
    if (selectionMode === 'all') {
      return new Set(players.map((p) => p.game_name));
    }
    if (selectionMode === 'top4') {
      return new Set(players.slice(0, 4).map((p) => p.game_name));
    }
    const validSet = new Set(players.map((p) => p.game_name));
    const next = new Set<string>();
    customSelected.forEach((name) => {
      if (validSet.has(name)) next.add(name);
    });
    return next;
  }, [players, selectionMode, customSelected]);

  const visiblePlayers = useMemo(
    () => players.filter((p) => visibleNames.has(p.game_name)),
    [players, visibleNames],
  );

  const focusedPlayer = useMemo(() => {
    const candidate = hoveredChip ?? pinnedPlayer;
    return candidate && visibleNames.has(candidate) ? candidate : null;
  }, [hoveredChip, pinnedPlayer, visibleNames]);

  const togglePlayerVisibility = (playerName: string) => {
    const next = new Set(visibleNames);
    if (next.has(playerName)) {
      next.delete(playerName);
      if (pinnedPlayer === playerName) setPinnedPlayer(null);
      if (hoveredChip === playerName) setHoveredChip(null);
    } else {
      next.add(playerName);
    }
    setSelectionMode('custom');
    setCustomSelected(next);
  };

  // 2. Línea de tiempo estrictamente cronológica (soporta ingresos escalonados)
  const timelineDates = useMemo(() => {
    const dateMeta = new Map<string, { timestamp: number; order: number }>();
    let orderCounter = 0;

    const sourcePlayers = visiblePlayers.length > 0 ? players : visiblePlayers;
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
  }, [players, visiblePlayers, selectedDays]);

  // 3. Escala ELO Real comprimida sobre los jugadores visibles y ventana temporal activa
  const eloScale = useMemo(() => {
    if (mode !== 'elo') return null;
    const activeDateSet = new Set(timelineDates);
    const lpSeries = visiblePlayers.map((p) =>
      p.history.filter((h) => activeDateSet.has(h.date)).map((h) => h.lp),
    );
    return buildCompressedEloScale(lpSeries);
  }, [mode, visiblePlayers, timelineDates]);

  // 4. Puntos del gráfico respetando null antes de la fecha de ingreso
  const data = useMemo(() => {
    const playerMaps = visiblePlayers.map((p) => {
      const historyMap = new Map<string, PlayerHistoryPoint>();
      p.history.forEach((h) => historyMap.set(h.date, h));
      return {
        name: p.game_name,
        baseline: getPlayerBaselineLp(p),
        map: historyMap,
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

    // Forward-fill solo después de que el jugador ingresó a la sala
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

  // 5. Dominio Y y ticks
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

  // 6. Datos ordenados para la barra de lectura fija en cabecera
  const readout = useMemo(() => {
    if (data.length === 0 || visiblePlayers.length === 0) return null;
    const isScrubbing = activeIndex !== null && activeIndex >= 0 && activeIndex < data.length;
    const pointIndex = isScrubbing ? activeIndex : data.length - 1;
    const point = data[pointIndex];
    if (!point) return null;

    const items = visiblePlayers
      .map((p) => {
        const plottedVal = point[p.game_name];
        if (typeof plottedVal !== 'number' || !Number.isFinite(plottedVal)) return null;

        const absLp = Number(point[`__abs_${p.game_name}`] ?? p.current_absolute_lp ?? 0);
        const deltaLp = Number(point[`__delta_${p.game_name}`] ?? p.delta ?? 0);
        const wins = Number(point[`__wins_${p.game_name}`] ?? p.wins ?? 0);
        const losses = Number(point[`__losses_${p.game_name}`] ?? p.losses ?? 0);
        const netWins = Number(point[`__net_${p.game_name}`] ?? wins - losses);

        return {
          puuid: p.puuid,
          name: p.game_name,
          color: playerColorMap.get(p.game_name) ?? LINE_COLORS[0],
          sortValue: mode === 'wl' ? netWins : mode === 'delta' ? deltaLp : absLp,
          absLp,
          deltaLp,
          wins,
          losses,
          netWins,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => b.sortValue - a.sortValue);

    return {
      dateLabel: String(point.date ?? ''),
      isScrubbing,
      items,
    };
  }, [data, visiblePlayers, activeIndex, playerColorMap, mode]);

  if (!players || players.length === 0) return null;

  return (
    <section className="w-full bg-[#10141D] border border-white/[0.08] rounded-sm p-4 sm:p-5 mb-6 space-y-4">
      {/* Header: Mode Segmented Control + Compact Time Range Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="font-display font-bold uppercase tracking-[0.06em] text-lg sm:text-xl leading-none text-white">
            {t.title}
          </h3>
          {mode === 'elo' && eloScale?.isCompressed && (
            <span className="text-[11px] text-slate-400">
              · {t.compressedNote}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 3-Mode Segmented Control */}
          <div
            role="group"
            aria-label="Modo de visualización del gráfico"
            className="inline-flex items-center p-0.5 rounded-sm bg-[#0A0D13] border border-white/[0.08] gap-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setMode('delta');
                setActiveIndex(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'delta'
                  ? 'bg-[#C89B3C] text-[#090B10]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              {t.modeDelta}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('wl');
                setActiveIndex(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'wl'
                  ? 'bg-[#C89B3C] text-[#090B10]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              {t.modeWl}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('elo');
                setActiveIndex(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'elo'
                  ? 'bg-[#C89B3C] text-[#090B10]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {t.modeElo}
            </button>
          </div>

          {/* Time Range Pills (Todo · 7d · 3d) */}
          <div
            role="group"
            aria-label="Rango temporal"
            className="inline-flex items-center p-0.5 rounded-sm bg-[#0A0D13] border border-white/[0.08] gap-0.5"
          >
            {TIME_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setSelectedDays(opt.value);
                  setActiveIndex(null);
                }}
                className={`px-2.5 py-1.5 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                  selectedDays === opt.value
                    ? 'bg-white/[0.09] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.value === 0 ? t.rangeAll : opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Pinned Readout Bar (fixed top bar synced with vertical crosshair — never blocks lines) */}
      {readout && (
        <div className="min-h-[68px] rounded-sm bg-[#0A0D13] border border-white/[0.06] px-3.5 py-2.5 flex flex-col justify-center gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 text-slate-400 tabular-nums">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  readout.isScrubbing ? 'bg-[#D4AF5A]' : 'bg-slate-600'
                }`}
              />
              <span className="font-medium text-slate-200">{readout.dateLabel}</span>
              <span className="text-slate-500">
                {readout.isScrubbing ? `· ${t.readoutPoint}` : `· ${t.readoutLatest}`}
              </span>
            </div>

            {pinnedPlayer && (
              <button
                type="button"
                onClick={() => setPinnedPlayer(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4AF5A] bg-[#C89B3C]/12 border border-[#C89B3C]/30 px-2 py-0.5 rounded-sm hover:bg-[#C89B3C]/20 transition-colors cursor-pointer"
              >
                {t.focusing} {pinnedPlayer}
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs tabular-nums">
            {readout.items.map((item) => {
              const isFocused = focusedPlayer === item.name;
              const isMuted = focusedPlayer !== null && !isFocused;
              const isPositive = mode === 'wl' ? item.netWins >= 0 : item.deltaLp >= 0;

              return (
                <div
                  key={item.puuid}
                  className={`inline-flex items-center gap-1.5 transition-opacity ${
                    isMuted ? 'opacity-35' : 'opacity-100'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-slate-200">{item.name}</span>

                  {mode === 'wl' ? (
                    <>
                      <span
                        className={`font-semibold ${
                          isPositive ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {formatSignedNet(item.netWins)}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        ({item.wins}W-{item.losses}L)
                      </span>
                    </>
                  ) : mode === 'elo' ? (
                    <>
                      <span className="font-semibold text-white">
                        {absoluteLPToRank(item.absLp)}
                      </span>
                      <span
                        className={`text-[11px] ${
                          isPositive ? 'text-emerald-300/90' : 'text-rose-300/90'
                        }`}
                      >
                        ({formatSignedLp(item.deltaLp)})
                      </span>
                    </>
                  ) : (
                    <>
                      <span
                        className={`font-semibold ${
                          isPositive ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {formatSignedLp(item.deltaLp)}
                      </span>
                      <span className="text-[11px] text-slate-500 hidden sm:inline">
                        · {absoluteLPToRank(item.absLp)}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chart Canvas */}
      {visiblePlayers.length === 0 ? (
        <div className="h-[300px] sm:h-[360px] w-full flex flex-col items-center justify-center border border-dashed border-white/[0.08] bg-[#0A0D13]/50 rounded-xl px-4 gap-3 text-center">
          <span className="text-slate-400 font-medium text-sm">
            Activa al menos un invocador para ver su progreso.
          </span>
          <button
            type="button"
            onClick={() => setSelectionMode('top4')}
            className="text-xs font-semibold text-[#D4AF5A] hover:text-[#E5C67A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
          >
            Mostrar Top 4
          </button>
        </div>
      ) : data.length === 0 ? (
        <div className="h-[300px] sm:h-[360px] w-full flex flex-col items-center justify-center border border-dashed border-white/[0.08] bg-[#0A0D13]/50 rounded-xl px-4 gap-2 text-center">
          <span className="text-slate-400 font-medium text-sm">
            Aún no hay historial de progreso registrado.
          </span>
        </div>
      ) : (
        <div className="h-[300px] sm:h-[360px] lg:h-[400px] w-full pt-1">
          <ResponsiveContainer
            width="100%"
            height="100%"
            initialDimension={{ width: 840, height: 360 }}
          >
            <LineChart
              data={data}
              margin={{ top: 12, right: 16, bottom: 8, left: 4 }}
              onMouseMove={(state) => {
                const rawIdx = (state as { activeTooltipIndex?: number | string | null })
                  ?.activeTooltipIndex;
                const parsed =
                  typeof rawIdx === 'number'
                    ? rawIdx
                    : typeof rawIdx === 'string' && rawIdx.trim() !== ''
                      ? Number(rawIdx)
                      : Number.NaN;
                if (Number.isInteger(parsed) && parsed >= 0 && parsed < data.length) {
                  setActiveIndex(parsed);
                }
              }}
              onMouseLeave={() => setActiveIndex(null)}
            >
              <CartesianGrid
                strokeDasharray="3 4"
                stroke="rgba(255,255,255,0.055)"
                vertical={false}
              />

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
                width={mode === 'wl' ? 46 : mode === 'delta' ? 66 : 88}
                tickMargin={10}
              />

              {(mode === 'delta' || mode === 'wl') && (
                <ReferenceLine
                  y={0}
                  stroke="rgba(255,255,255,0.20)"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
              )}

              {/* Crosshair vertical limpio, sin caja flotante que tape las curvas */}
              <Tooltip
                content={<EmptyTooltip />}
                cursor={{
                  stroke: 'rgba(212,175,90,0.45)',
                  strokeWidth: 1,
                  strokeDasharray: '3 3',
                }}
              />

              {visiblePlayers.map((p) => {
                const color = playerColorMap.get(p.game_name) ?? LINE_COLORS[0];
                const isFocused = focusedPlayer === p.game_name;
                const hasFocus = focusedPlayer !== null;

                return (
                  <Line
                    key={p.puuid}
                    type="monotone"
                    dataKey={p.game_name}
                    name={p.game_name}
                    stroke={color}
                    strokeWidth={isFocused ? 3.2 : hasFocus ? 1.5 : 2.2}
                    strokeOpacity={isFocused ? 1 : hasFocus ? 0.24 : 0.92}
                    dot={false}
                    activeDot={
                      isFocused || !hasFocus
                        ? { r: isFocused ? 5 : 3.8, strokeWidth: 2, stroke: '#090B10' }
                        : false
                    }
                    connectNulls={false}
                    isAnimationActive={false}
                    style={{ cursor: 'pointer' }}
                    onClick={() =>
                      setPinnedPlayer((prev) => (prev === p.game_name ? null : p.game_name))
                    }
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Player Chips Legend + Top 4 / Todos */}
      <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[11px] text-slate-500">
            {t.hint}
          </span>

          {players.length > 4 && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectionMode('top4');
                  setPinnedPlayer(null);
                  setHoveredChip(null);
                }}
                className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold border transition-colors cursor-pointer ${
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
                  setPinnedPlayer(null);
                  setHoveredChip(null);
                }}
                className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold border transition-colors cursor-pointer ${
                  selectionMode === 'all'
                    ? 'bg-[#C89B3C]/15 border-[#C89B3C]/40 text-[#D4AF5A]'
                    : 'bg-white/[0.03] border-white/[0.08] text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.allPlayers} ({players.length})
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {players.map((p) => {
            const color = playerColorMap.get(p.game_name) ?? LINE_COLORS[0];
            const isVisible = visibleNames.has(p.game_name);
            const isFocused = focusedPlayer === p.game_name;
            const hasFocus = focusedPlayer !== null;

            const chipValue =
              mode === 'wl' ? (p.wins ?? 0) - (p.losses ?? 0) : (p.delta ?? 0);
            const isPositive = chipValue >= 0;

            return (
              <button
                key={p.puuid}
                type="button"
                aria-pressed={isVisible}
                onMouseEnter={() => isVisible && setHoveredChip(p.game_name)}
                onMouseLeave={() => setHoveredChip(null)}
                onClick={() => togglePlayerVisibility(p.game_name)}
                className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs border transition-all cursor-pointer select-none ${
                  !isVisible
                    ? 'bg-[#0A0D13]/60 border-white/[0.05] text-slate-500 opacity-45 hover:opacity-80'
                    : isFocused
                      ? 'bg-white/[0.08] border-white/[0.24] text-white'
                      : hasFocus
                        ? 'bg-[#0A0D13] border-white/[0.07] text-slate-400 opacity-55'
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
    </section>
  );
});

export default GlobalChart;
