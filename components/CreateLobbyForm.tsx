"use client";

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Gamepad2,
  Globe,
  Loader2,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { createLobby } from '@/app/actions/lobby-actions';
import {
  MAX_LOBBY_DURATION_DAYS,
  MAX_LOBBY_PLAYERS,
  MIN_LOBBY_DURATION_DAYS,
  parseAndValidateRiotIdList,
  validateLobbyDuration,
} from '@/lib/lobby-validation';
import {
  DEFAULT_RIOT_PLATFORM,
  RIOT_PLATFORMS,
  type RiotPlatform,
} from '@/lib/riot-regions';

type DurationPreset = 7 | 14 | 30 | 'custom';

interface DraftParticipant {
  key: string;
  gameName: string;
  tagLine: string;
  platform: RiotPlatform;
}

const DURATION_PRESETS: Array<{ value: DurationPreset; label: string }> = [
  { value: 7, label: '7 días' },
  { value: 14, label: '14 días' },
  { value: 30, label: '30 días' },
  { value: 'custom', label: 'Personalizado' },
];

const MAX_PLAYER_OPTIONS = [10, 20, 50] as const;

function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

function formatShortDateEs(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
}

export default function CreateLobbyForm() {
  const router = useRouter();
  const todayStr = useMemo(() => toLocalDateInputValue(new Date()), []);

  const [name, setName] = useState('');
  const [durationPreset, setDurationPreset] = useState<DurationPreset>(14);
  const [customStartDate, setCustomStartDate] = useState(() => todayStr);
  const [customEndDate, setCustomEndDate] = useState(() =>
    toLocalDateInputValue(addDays(new Date(), 14)),
  );
  const [maxPlayers, setMaxPlayers] = useState<number>(10);

  // Participant builder state
  const [riotIdInput, setRiotIdInput] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<RiotPlatform>(DEFAULT_RIOT_PLATFORM);
  const [participants, setParticipants] = useState<DraftParticipant[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveDates = useMemo(() => {
    if (durationPreset === 'custom') {
      return { startDate: customStartDate, endDate: customEndDate };
    }
    const start = new Date();
    const end = addDays(start, durationPreset);
    return {
      startDate: toLocalDateInputValue(start),
      endDate: toLocalDateInputValue(end),
    };
  }, [durationPreset, customStartDate, customEndDate]);

  const appendRawLines = (rawText: string, defaultPlat: RiotPlatform): boolean => {
    const trimmed = rawText.trim();
    if (!trimmed) return false;

    const parsed = parseAndValidateRiotIdList(trimmed, MAX_LOBBY_PLAYERS, defaultPlat);
    if (!parsed.valid) {
      setError(parsed.error);
      return false;
    }

    const existingKeys = new Set(participants.map((p) => p.key));
    const additions: DraftParticipant[] = [];
    for (const item of parsed.players) {
      if (!existingKeys.has(item.key)) {
        existingKeys.add(item.key);
        additions.push({
          key: item.key,
          gameName: item.gameName,
          tagLine: item.tagLine,
          platform: item.platform,
        });
      }
    }

    const combinedCount = participants.length + additions.length;
    if (combinedCount > MAX_LOBBY_PLAYERS) {
      setError(`El límite máximo permitido es de ${MAX_LOBBY_PLAYERS} jugadores.`);
      return false;
    }

    if (combinedCount > maxPlayers) {
      const nextCap = MAX_PLAYER_OPTIONS.find((cap) => cap >= combinedCount) ?? MAX_LOBBY_PLAYERS;
      setMaxPlayers(nextCap);
    }

    setParticipants((prev) => [...prev, ...additions]);
    setError(null);
    return true;
  };

  const handleAddSingleOrList = () => {
    if (!riotIdInput.trim()) return;
    const ok = appendRawLines(riotIdInput, selectedPlatform);
    if (ok) {
      setRiotIdInput('');
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddSingleOrList();
    }
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && /[\r\n]/.test(pasted)) {
      e.preventDefault();
      const ok = appendRawLines(pasted, selectedPlatform);
      if (ok) {
        setRiotIdInput('');
      }
    }
  };

  const removeParticipant = (key: string) => {
    setParticipants((prev) => prev.filter((p) => p.key !== key));
    setError(null);
  };

  const updateParticipantPlatform = (key: string, nextPlatform: RiotPlatform) => {
    setParticipants((prev) =>
      prev.map((p) =>
        p.key === key
          ? {
              ...p,
              platform: nextPlatform,
              key: `${p.gameName.toLowerCase()}#${p.tagLine.toLowerCase()}@${nextPlatform}`,
            }
          : p,
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('El nombre de la sala es obligatorio.');
      return;
    }

    const durationCheck = validateLobbyDuration(
      effectiveDates.startDate,
      effectiveDates.endDate,
    );
    if (!durationCheck.valid) {
      setError(durationCheck.error);
      return;
    }

    // Include any pending text typed in the Riot ID input seamlessly
    const finalParticipants = [...participants];
    if (riotIdInput.trim()) {
      const parsedPending = parseAndValidateRiotIdList(
        riotIdInput.trim(),
        MAX_LOBBY_PLAYERS,
        selectedPlatform,
      );
      if (!parsedPending.valid) {
        setError(parsedPending.error);
        return;
      }
      const existingKeys = new Set(finalParticipants.map((p) => p.key));
      for (const item of parsedPending.players) {
        if (!existingKeys.has(item.key)) {
          existingKeys.add(item.key);
          finalParticipants.push({
            key: item.key,
            gameName: item.gameName,
            tagLine: item.tagLine,
            platform: item.platform,
          });
        }
      }
    }

    if (finalParticipants.length === 0) {
      setError('Añade al menos un jugador (ej: Nombre#TAG).');
      return;
    }

    const effectiveMax = Math.max(maxPlayers, finalParticipants.length);
    if (finalParticipants.length > MAX_LOBBY_PLAYERS) {
      setError(`El máximo permitido es de ${MAX_LOBBY_PLAYERS} jugadores.`);
      return;
    }

    const serializedPlayers = finalParticipants
      .map((p) => `${p.gameName}#${p.tagLine} @${p.platform}`)
      .join('\n');

    setIsSubmitting(true);

    try {
      const lobbyId = await createLobby({
        name: name.trim(),
        startDate: effectiveDates.startDate,
        endDate: effectiveDates.endDate,
        maxPlayers: effectiveMax,
        defaultPlatform: selectedPlatform,
        players: serializedPlayers,
      });
      router.push(`/lobbies/${lobbyId}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Hubo un error al crear la sala.';
      if (message.startsWith('UNAUTHORIZED')) {
        router.push('/login');
        return;
      }
      setError(message);
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full bg-[#10141D] border border-white/[0.08] rounded-2xl p-5 sm:p-7 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.85)] space-y-6"
    >
      {error && (
        <div className="p-3.5 bg-rose-500/[0.08] border border-rose-500/25 rounded-xl text-rose-200 text-xs font-medium leading-relaxed">
          {error}
        </div>
      )}

      {/* 1. Nombre de la sala */}
      <div className="space-y-2">
        <label
          htmlFor="lobby-name"
          className="block text-xs font-medium text-slate-300"
        >
          Nombre de la sala
        </label>
        <div className="relative">
          <Gamepad2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            id="lobby-name"
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: SoloQ Split de Verano"
            className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/35 transition-colors"
          />
        </div>
      </div>

      {/* 2. Duración rápida (7d · 14d · 30d · Personalizado) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-300">Duración</span>
          {durationPreset !== 'custom' && (
            <span className="text-xs text-slate-500 tabular-nums">
              Hoy → {formatShortDateEs(effectiveDates.endDate)}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label="Duración de la sala"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {DURATION_PRESETS.map((preset) => {
            const active = durationPreset === preset.value;
            return (
              <button
                key={String(preset.value)}
                type="button"
                onClick={() => {
                  setDurationPreset(preset.value);
                  setError(null);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C89B3C]/15 border-[#C89B3C]/45 text-[#D4AF5A]'
                    : 'bg-[#0A0D13] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:border-white/[0.15]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {durationPreset === 'custom' && (
          <div className="pt-1 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Inicio</label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                  <input
                    required
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/60 [&::-webkit-calendar-picker-indicator]:invert"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Fin</label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                  <input
                    required
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 pl-9 pr-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/60 [&::-webkit-calendar-picker-indicator]:invert"
                  />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Entre {MIN_LOBBY_DURATION_DAYS} y {MAX_LOBBY_DURATION_DAYS} días.
            </p>
          </div>
        )}
      </div>

      {/* 3. Constructor de participantes (Input + Servidor + Añadir + Chips editables + Pegado multilínea) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="participant-riot-id" className="text-xs font-medium text-slate-300">
            Participantes
          </label>
          <span className="text-xs text-slate-400 tabular-nums">
            <strong className="text-slate-200 font-semibold">{participants.length}</strong> /{' '}
            {maxPlayers}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="participant-riot-id"
            type="text"
            value={riotIdInput}
            onChange={(e) => setRiotIdInput(e.target.value)}
            onKeyDown={handleInputKeyDown}
            onPaste={handleInputPaste}
            placeholder="Nombre#TAG (o pega varias líneas)"
            className="flex-1 bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/35 transition-colors"
          />

          <div className="flex gap-2">
            <div className="relative flex-1 sm:w-36 sm:flex-none">
              <Globe className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <select
                aria-label="Servidor del jugador"
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value as RiotPlatform)}
                className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-2.5 pl-8 pr-2.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-[#C89B3C]/60 cursor-pointer"
              >
                {RIOT_PLATFORMS.map((region) => (
                  <option key={region.platform} value={region.platform} className="bg-[#10141D]">
                    {region.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAddSingleOrList}
              className="inline-flex items-center justify-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.10] text-slate-100 text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir
            </button>
          </div>
        </div>

        {/* Participant Chips */}
        {participants.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {participants.map((p) => (
              <div
                key={p.key}
                className="inline-flex items-center gap-1.5 bg-[#0A0D13] border border-white/[0.09] rounded-lg pl-2.5 pr-1.5 py-1 text-xs"
              >
                <span className="font-medium text-slate-100">
                  {p.gameName}
                  <span className="text-slate-500">#{p.tagLine}</span>
                </span>

                <select
                  aria-label={`Servidor de ${p.gameName}#${p.tagLine}`}
                  value={p.platform}
                  onChange={(e) =>
                    updateParticipantPlatform(p.key, e.target.value as RiotPlatform)
                  }
                  className="bg-white/[0.05] border border-white/[0.08] rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#D4AF5A] outline-none cursor-pointer"
                >
                  {RIOT_PLATFORMS.map((region) => (
                    <option key={region.platform} value={region.platform} className="bg-[#10141D]">
                      {region.code}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => removeParticipant(p.key)}
                  aria-label={`Quitar a ${p.gameName}#${p.tagLine}`}
                  className="p-0.5 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">
            Cuentas Unranked y Ranked pueden competir juntas. Soporta pegado de varias líneas (ej.{' '}
            <span className="text-slate-400">Nombre#TAG @EUW</span>).
          </p>
        )}
      </div>

      {/* 4. Cupo máximo compacto + Submit */}
      <div className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Users className="w-3.5 h-3.5 text-slate-500" />
            Cupo máx.
          </span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0A0D13] border border-white/[0.08]">
            {MAX_PLAYER_OPTIONS.map((cap) => (
              <button
                key={cap}
                type="button"
                disabled={cap < participants.length}
                onClick={() => setMaxPlayers(cap)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  maxPlayers === cap
                    ? 'bg-white/[0.10] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cap}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 disabled:cursor-not-allowed text-[#090B10] font-semibold text-sm py-2.5 px-6 rounded-xl transition-colors cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Creando sala...
            </>
          ) : (
            'Crear sala'
          )}
        </button>
      </div>
    </form>
  );
}
