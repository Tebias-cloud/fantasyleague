"use client";

import { useState, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, ClipboardPaste, Loader2, Plus, X } from 'lucide-react';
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
  RIOT_PLATFORM_MAP,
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

const MAX_PLAYER_OPTIONS = [10, 20] as const;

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
  const tagInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [durationPreset, setDurationPreset] = useState<DurationPreset>(14);
  const [customStartDate, setCustomStartDate] = useState(() => todayStr);
  const [customEndDate, setCustomEndDate] = useState(() =>
    toLocalDateInputValue(addDays(new Date(), 14)),
  );
  const [maxPlayers, setMaxPlayers] = useState<number>(10);

  // Split LoL-client participant inputs
  const [gameNameInput, setGameNameInput] = useState('');
  const [tagLineInput, setTagLineInput] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<RiotPlatform>(DEFAULT_RIOT_PLATFORM);
  const [participants, setParticipants] = useState<DraftParticipant[]>([]);

  // Collapsible bulk paste drawer
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');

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
      setError(`El límite máximo es de ${MAX_LOBBY_PLAYERS} jugadores por sala.`);
      return false;
    }

    if (combinedCount > maxPlayers) {
      setMaxPlayers(MAX_LOBBY_PLAYERS);
    }

    setParticipants((prev) => [...prev, ...additions]);
    setError(null);
    return true;
  };

  const handleAddSinglePlayer = () => {
    const cleanName = gameNameInput.trim();
    const cleanTag = tagLineInput.trim().replace(/^#/, '');

    if (!cleanName && !cleanTag) return;

    // Support if user somehow kept # inside first input
    if (cleanName.includes('#') && !cleanTag) {
      const ok = appendRawLines(cleanName, selectedPlatform);
      if (ok) {
        setGameNameInput('');
        setTagLineInput('');
      }
      return;
    }

    if (!cleanName || !cleanTag) {
      setError('Completa el nombre de invocador y su TAG (ej: Faker y KR1).');
      return;
    }

    const ok = appendRawLines(`${cleanName}#${cleanTag}`, selectedPlatform);
    if (ok) {
      setGameNameInput('');
      setTagLineInput('');
    }
  };

  const handleGameNameChange = (value: string) => {
    const hashIdx = value.indexOf('#');
    if (hashIdx >= 0) {
      const left = value.slice(0, hashIdx);
      const right = value.slice(hashIdx + 1).replace(/#/g, '');
      setGameNameInput(left);
      if (right) {
        setTagLineInput(right.slice(0, 8));
      }
      tagInputRef.current?.focus();
      return;
    }
    setGameNameInput(value);
  };

  const handleGameNamePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;

    // Multiline paste -> import all directly
    if (/[\r\n]/.test(pasted)) {
      e.preventDefault();
      appendRawLines(pasted, selectedPlatform);
      return;
    }

    // Single-line "Name#TAG" paste -> split cleanly into both inputs
    const hashIdx = pasted.indexOf('#');
    if (hashIdx > 0) {
      e.preventDefault();
      const left = pasted.slice(0, hashIdx).trim();
      const right = pasted.slice(hashIdx + 1).trim().replace(/^#/, '');
      setGameNameInput(left);
      setTagLineInput(right.slice(0, 8));
      setError(null);
    }
  };

  const handlePlayerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddSinglePlayer();
    }
  };

  const handleImportBulk = () => {
    const ok = appendRawLines(bulkText, selectedPlatform);
    if (ok) {
      setBulkText('');
      setShowBulkPaste(false);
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

    // Include any pending player currently typed in the inputs
    const finalParticipants = [...participants];
    const pendingName = gameNameInput.trim();
    const pendingTag = tagLineInput.trim().replace(/^#/, '');

    if (pendingName || pendingTag) {
      const pendingRaw =
        pendingName.includes('#') && !pendingTag
          ? pendingName
          : `${pendingName}#${pendingTag}`;

      const parsedPending = parseAndValidateRiotIdList(
        pendingRaw,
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
      setError('Añade al menos 1 jugador para crear la sala.');
      return;
    }

    if (finalParticipants.length > MAX_LOBBY_PLAYERS) {
      setError(`El máximo permitido es de ${MAX_LOBBY_PLAYERS} jugadores.`);
      return;
    }

    const effectiveMax = Math.min(
      MAX_LOBBY_PLAYERS,
      Math.max(maxPlayers, finalParticipants.length),
    );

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
      className="w-full bg-[#10141D] border border-white/[0.08] rounded-sm p-5 sm:p-6 space-y-6"
    >
      {error && (
        <div className="p-3 bg-rose-500/[0.08] border border-rose-500/25 rounded-sm text-rose-200 text-xs font-medium leading-relaxed">
          {error}
        </div>
      )}

      {/* 1. Nombre de la sala */}
      <div className="space-y-2">
        <label
          htmlFor="lobby-name"
          className="block font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200"
        >
          Nombre de la sala
        </label>
        <input
          id="lobby-name"
          required
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej: SoloQ Split de Verano"
          className="w-full bg-[#0A0D13] border border-white/[0.09] hover:border-white/[0.16] focus:border-[#C89B3C]/65 rounded-sm py-2.5 px-3.5 text-sm text-white placeholder-slate-500 outline-none transition-colors"
        />
      </div>

      {/* 2. Duración rápida (7d · 14d · 30d · Personalizado) */}
      <div className="space-y-2.5 border-t border-white/[0.06] pt-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200">
            Duración
          </span>
          {durationPreset !== 'custom' && (
            <span className="text-xs text-slate-400 tabular-nums">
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
                className={`px-3 py-2 rounded-sm text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C89B3C]/15 border-[#C89B3C]/55 text-[#D4AF5A]'
                    : 'bg-[#0A0D13] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:border-white/[0.16]'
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
                <input
                  required
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full bg-[#0A0D13] border border-white/[0.09] focus:border-[#C89B3C]/65 rounded-sm py-2.5 px-3 text-sm text-white outline-none [&::-webkit-calendar-picker-indicator]:invert"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Fin</label>
                <input
                  required
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full bg-[#0A0D13] border border-white/[0.09] focus:border-[#C89B3C]/65 rounded-sm py-2.5 px-3 text-sm text-white outline-none [&::-webkit-calendar-picker-indicator]:invert"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Entre {MIN_LOBBY_DURATION_DAYS} y {MAX_LOBBY_DURATION_DAYS} días.
            </p>
          </div>
        )}
      </div>

      {/* 3. Participantes (Cabecera con Cupo 10 / 20 + Inputs separados estilo cliente LoL) */}
      <div className="space-y-3 border-t border-white/[0.06] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <label
              htmlFor="participant-game-name"
              className="font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200"
            >
              Participantes
            </label>
            <span className="text-xs text-slate-400 tabular-nums">
              <strong className="text-white font-semibold">{participants.length}</strong> /{' '}
              {maxPlayers}
            </span>
          </div>

          {/* Cap Selector (10 | 20) directly in header */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">Cupo máx.</span>
            <div
              role="group"
              aria-label="Cupo máximo de participantes"
              className="inline-flex items-center bg-[#0A0D13] border border-white/[0.08] rounded-sm p-0.5"
            >
              {MAX_PLAYER_OPTIONS.map((cap) => (
                <button
                  key={cap}
                  type="button"
                  disabled={cap < participants.length}
                  onClick={() => setMaxPlayers(cap)}
                  className={`px-2.5 py-0.5 rounded-sm text-xs font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    maxPlayers === cap
                      ? 'bg-[#C89B3C]/20 text-[#D4AF5A]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cap}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Split LoL-Client Row: [ Invocador ] # [ TAG ] + [ Servidor ] + [ + Añadir ] */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex flex-1 items-center bg-[#0A0D13] border border-white/[0.09] focus-within:border-[#C89B3C]/65 rounded-sm transition-colors min-w-0">
            <input
              id="participant-game-name"
              type="text"
              value={gameNameInput}
              onChange={(e) => handleGameNameChange(e.target.value)}
              onPaste={handleGameNamePaste}
              onKeyDown={handlePlayerKeyDown}
              placeholder="Invocador"
              aria-label="Nombre de invocador"
              className="min-w-0 flex-1 bg-transparent py-2.5 pl-3 pr-2 text-sm text-white placeholder-slate-500 outline-none"
            />
            <span
              aria-hidden="true"
              className="text-slate-500 font-semibold text-sm select-none px-0.5"
            >
              #
            </span>
            <input
              ref={tagInputRef}
              id="participant-tag-line"
              type="text"
              maxLength={8}
              value={tagLineInput}
              onChange={(e) => setTagLineInput(e.target.value.replace(/^#/, ''))}
              onKeyDown={handlePlayerKeyDown}
              placeholder="TAG"
              aria-label="TAG del invocador"
              className="w-20 sm:w-24 shrink-0 bg-transparent py-2.5 pl-1.5 pr-3 text-sm text-white placeholder-slate-500 outline-none uppercase"
            />
          </div>

          <div className="flex gap-2 shrink-0">
            {/* iOS-Safari-safe server select (zero overlapping left icon, human-friendly codes only) */}
            <div className="relative flex-1 sm:w-24 sm:flex-none">
              <select
                aria-label="Servidor del jugador"
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value as RiotPlatform)}
                className="w-full appearance-none bg-[#0A0D13] border border-white/[0.09] hover:border-white/[0.16] focus:border-[#C89B3C]/65 rounded-sm py-2.5 pl-3 pr-7 text-xs font-semibold text-slate-100 outline-none cursor-pointer"
              >
                {RIOT_PLATFORMS.map((region) => (
                  <option key={region.platform} value={region.platform} className="bg-[#10141D]">
                    {region.code}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={handleAddSinglePlayer}
              className="inline-flex items-center justify-center gap-1.5 bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] text-white text-xs font-semibold px-4 py-2.5 rounded-sm transition-colors shrink-0 cursor-pointer touch-manipulation"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir
            </button>
          </div>
        </div>

        {/* Added Participants List (mixed servers freely) */}
        {participants.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {participants.map((p) => (
              <div
                key={p.key}
                className="inline-flex items-center gap-1.5 bg-[#0A0D13] border border-white/[0.09] rounded-sm pl-2.5 pr-1 py-1 text-xs"
              >
                <span className="font-medium text-slate-100">
                  {p.gameName}
                  <span className="text-slate-500">#{p.tagLine}</span>
                </span>
                <span className="text-slate-600">·</span>
                <div className="relative inline-flex items-center">
                  <select
                    aria-label={`Servidor de ${p.gameName}#${p.tagLine}`}
                    value={p.platform}
                    onChange={(e) =>
                      updateParticipantPlatform(p.key, e.target.value as RiotPlatform)
                    }
                    className="appearance-none bg-transparent pr-3.5 py-0.5 text-[11px] font-semibold text-[#D4AF5A] outline-none cursor-pointer"
                  >
                    {RIOT_PLATFORMS.map((region) => (
                      <option key={region.platform} value={region.platform} className="bg-[#10141D]">
                        {RIOT_PLATFORM_MAP[region.platform].code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 w-3 h-3 text-slate-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => removeParticipant(p.key)}
                  aria-label={`Quitar a ${p.gameName}#${p.tagLine}`}
                  className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Helpful note + discrete collapsible bulk paste */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
          <p className="text-xs text-slate-500">
            Empieza con al menos 1 jugador; podrás añadir más después y mezclar servidores libremente.
          </p>

          <button
            type="button"
            onClick={() => setShowBulkPaste((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-[#D4AF5A] transition-colors self-start sm:self-auto shrink-0 cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            {showBulkPaste ? 'Ocultar pegado múltiple' : 'Pegar varios a la vez'}
          </button>
        </div>

        {showBulkPaste && (
          <div className="p-3.5 bg-[#0A0D13] border border-white/[0.08] rounded-sm space-y-2.5">
            <label htmlFor="bulk-players-textarea" className="block text-xs text-slate-300">
              Pega una lista (un jugador por línea, usando el servidor seleccionado arriba:{' '}
              <strong className="text-[#D4AF5A]">{RIOT_PLATFORM_MAP[selectedPlatform].code}</strong>)
            </label>
            <textarea
              id="bulk-players-textarea"
              rows={3}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'KestrelMid#LAS\nValkyrieADC#NA1'}
              className="w-full bg-[#10141D] border border-white/[0.08] focus:border-[#C89B3C]/65 rounded-sm p-2.5 text-xs text-white placeholder-slate-500 outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setBulkText('');
                  setShowBulkPaste(false);
                }}
                className="px-3 py-1.5 rounded-sm text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleImportBulk}
                className="px-3.5 py-1.5 rounded-sm bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.10] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Importar lista
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Submit Action */}
      <div className="pt-4 border-t border-white/[0.06] flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 disabled:cursor-not-allowed text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-base py-2.5 px-7 rounded-sm transition-colors cursor-pointer touch-manipulation"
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
