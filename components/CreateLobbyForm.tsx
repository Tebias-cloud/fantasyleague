"use client";

import { useState, useMemo, useRef, useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, ClipboardPaste, Loader2, Plus, X } from 'lucide-react';
import { createLobby } from '@/app/actions/lobby-actions';
import { getDict, type Locale } from '@/lib/i18n';
import type { LobbyScoringMode, LobbyVisibility } from '@/lib/lobby-directory';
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

interface CreateLobbyFormProps {
  locale?: Locale;
}

const MAX_PLAYER_OPTIONS = [10, 20] as const;
const DRAFT_STORAGE_KEY = 'soloq_new_lobby_draft_v1';
const emptySubscribe = () => () => {};

interface StoredLobbyDraft {
  name?: string;
  scoringMode?: LobbyScoringMode;
  visibility?: LobbyVisibility;
  durationPreset?: DurationPreset;
  customStartDate?: string;
  customEndDate?: string;
  maxPlayers?: number;
  selectedPlatform?: RiotPlatform;
  participants?: DraftParticipant[];
}

function parseStoredDraft(raw: string | null): StoredLobbyDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredLobbyDraft;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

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

function formatShortDate(isoDate: string, locale: Locale): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-ES', {
    day: 'numeric',
    month: 'short',
  });
}

export default function CreateLobbyForm({ locale = 'es' }: CreateLobbyFormProps) {
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const initialDraft = useMemo(() => {
    if (!isClient) return null;
    try {
      return parseStoredDraft(window.sessionStorage.getItem(DRAFT_STORAGE_KEY));
    } catch {
      return null;
    }
  }, [isClient]);

  return (
    <CreateLobbyFormInner
      key={isClient ? 'hydrated' : 'ssr'}
      locale={locale}
      initialDraft={initialDraft}
    />
  );
}

function CreateLobbyFormInner({
  locale,
  initialDraft,
}: {
  locale: Locale;
  initialDraft: StoredLobbyDraft | null;
}) {
  const router = useRouter();
  const t = getDict(locale).create;
  const todayStr = useMemo(() => toLocalDateInputValue(new Date()), []);
  const tagInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(() => initialDraft?.name ?? '');
  const [scoringMode, setScoringMode] = useState<LobbyScoringMode>(
    () => (initialDraft?.scoringMode === 'absolute_elo' ? 'absolute_elo' : 'lp_delta'),
  );
  const [visibility, setVisibility] = useState<LobbyVisibility>(() =>
    initialDraft?.visibility === 'unlisted' || initialDraft?.visibility === 'private'
      ? initialDraft.visibility
      : 'public',
  );
  const [durationPreset, setDurationPreset] = useState<DurationPreset>(
    () => initialDraft?.durationPreset ?? 14,
  );
  const [customStartDate, setCustomStartDate] = useState(
    () => initialDraft?.customStartDate || todayStr,
  );
  const [customEndDate, setCustomEndDate] = useState(
    () => initialDraft?.customEndDate || toLocalDateInputValue(addDays(new Date(), 14)),
  );
  const [maxPlayers, setMaxPlayers] = useState<number>(() =>
    initialDraft?.maxPlayers === 20 ? 20 : 10,
  );

  const [gameNameInput, setGameNameInput] = useState('');
  const [tagLineInput, setTagLineInput] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<RiotPlatform>(
    () => initialDraft?.selectedPlatform ?? DEFAULT_RIOT_PLATFORM,
  );
  const [participants, setParticipants] = useState<DraftParticipant[]>(() =>
    Array.isArray(initialDraft?.participants) ? initialDraft.participants : [],
  );

  // Persist draft automatically in sessionStorage so returning from Magic Link keeps all entered data
  useEffect(() => {
    try {
      const payload: StoredLobbyDraft = {
        name,
        scoringMode,
        visibility,
        durationPreset,
        customStartDate,
        customEndDate,
        maxPlayers,
        selectedPlatform,
        participants,
      };
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }, [
    name,
    scoringMode,
    visibility,
    durationPreset,
    customStartDate,
    customEndDate,
    maxPlayers,
    selectedPlatform,
    participants,
  ]);

  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const durationPresets: Array<{ value: DurationPreset; label: string }> = [
    { value: 7, label: t.days7 },
    { value: 14, label: t.days14 },
    { value: 30, label: t.days30 },
    { value: 'custom', label: t.custom },
  ];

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
      setError(
        locale === 'en'
          ? `Maximum limit is ${MAX_LOBBY_PLAYERS} players per room.`
          : `El límite máximo es de ${MAX_LOBBY_PLAYERS} jugadores por sala.`,
      );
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

    if (cleanName.includes('#') && !cleanTag) {
      const ok = appendRawLines(cleanName, selectedPlatform);
      if (ok) {
        setGameNameInput('');
        setTagLineInput('');
      }
      return;
    }

    if (!cleanName || !cleanTag) {
      setError(
        locale === 'en'
          ? 'Enter both summoner name and TAG (e.g. Faker and KR1).'
          : 'Completa el nombre de invocador y su TAG (ej: Faker y KR1).',
      );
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

    if (/[\r\n]/.test(pasted)) {
      e.preventDefault();
      appendRawLines(pasted, selectedPlatform);
      return;
    }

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
      setError(locale === 'en' ? 'Room name is required.' : 'El nombre de la sala es obligatorio.');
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
      setError(
        locale === 'en'
          ? 'Add at least 1 player to create the room.'
          : 'Añade al menos 1 jugador para crear la sala.',
      );
      return;
    }

    if (finalParticipants.length > MAX_LOBBY_PLAYERS) {
      setError(
        locale === 'en'
          ? `Maximum allowed is ${MAX_LOBBY_PLAYERS} players.`
          : `El máximo permitido es de ${MAX_LOBBY_PLAYERS} jugadores.`,
      );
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
        scoringMode,
        visibility,
        players: serializedPlayers,
      });
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      router.push(`/lobbies/${lobbyId}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error creating room.';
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
          {t.nameLabel}
        </label>
        <input
          id="lobby-name"
          required
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.namePlaceholder}
          className="w-full bg-[#0A0D13] border border-white/[0.09] hover:border-white/[0.16] focus:border-[#C89B3C]/65 rounded-sm py-2.5 px-3.5 text-sm text-white placeholder-slate-500 outline-none transition-colors"
        />
      </div>

      {/* 2. Criterio del #1 + Visibilidad */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/[0.06] pt-5">
        <div className="space-y-2">
          <span className="block font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200">
            {t.scoringLabel}
          </span>
          <div role="group" aria-label={t.scoringLabel} className="grid grid-cols-2 gap-1.5">
            {(
              [
                { value: 'lp_delta', label: t.scoringLp },
                { value: 'absolute_elo', label: t.scoringElo },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setScoringMode(opt.value)}
                className={`px-2.5 py-2 rounded-sm text-xs font-semibold border transition-colors cursor-pointer ${
                  scoringMode === opt.value
                    ? 'bg-[#C89B3C]/15 border-[#C89B3C]/55 text-[#D4AF5A]'
                    : 'bg-[#0A0D13] border-white/[0.08] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="block font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200">
            {t.visibilityLabel}
          </span>
          <div role="group" aria-label={t.visibilityLabel} className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: 'public', label: t.visPublic },
                { value: 'unlisted', label: t.visUnlisted },
                { value: 'private', label: t.visPrivate },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setVisibility(opt.value)}
                className={`px-2 py-2 rounded-sm text-xs font-semibold border transition-colors cursor-pointer truncate ${
                  visibility === opt.value
                    ? 'bg-[#C89B3C]/15 border-[#C89B3C]/55 text-[#D4AF5A]'
                    : 'bg-[#0A0D13] border-white/[0.08] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Duración rápida (7d · 14d · 30d · Personalizado) */}
      <div className="space-y-2.5 border-t border-white/[0.06] pt-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200">
            {t.durationLabel}
          </span>
          {durationPreset !== 'custom' && (
            <span className="text-xs text-slate-400 tabular-nums">
              {t.today} → {formatShortDate(effectiveDates.endDate, locale)}
            </span>
          )}
        </div>

        <div
          role="group"
          aria-label={t.durationLabel}
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {durationPresets.map((preset) => {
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
                <label className="block text-[11px] text-slate-400 mb-1.5">{t.start}</label>
                <input
                  required
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full bg-[#0A0D13] border border-white/[0.09] focus:border-[#C89B3C]/65 rounded-sm py-2.5 px-3 text-sm text-white outline-none [&::-webkit-calendar-picker-indicator]:invert"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">{t.end}</label>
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
              {MIN_LOBBY_DURATION_DAYS}–{MAX_LOBBY_DURATION_DAYS}{' '}
              {locale === 'en' ? 'days.' : 'días.'}
            </p>
          </div>
        )}
      </div>

      {/* 4. Participantes (Cabecera con Cupo 10 / 20 + Inputs separados estilo cliente LoL) */}
      <div className="space-y-3 border-t border-white/[0.06] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <label
              htmlFor="participant-game-name"
              className="font-display font-bold uppercase tracking-[0.06em] text-sm text-slate-200"
            >
              {t.participantsLabel}
            </label>
            <span className="text-xs text-slate-400 tabular-nums">
              <strong className="text-white font-semibold">{participants.length}</strong> /{' '}
              {maxPlayers}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500">{t.maxCap}</span>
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

        {/* Split LoL-Client Row */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex flex-1 items-center bg-[#0A0D13] border border-white/[0.09] focus-within:border-[#C89B3C]/65 rounded-sm transition-colors min-w-0">
            <input
              id="participant-game-name"
              type="text"
              value={gameNameInput}
              onChange={(e) => handleGameNameChange(e.target.value)}
              onPaste={handleGameNamePaste}
              onKeyDown={handlePlayerKeyDown}
              placeholder={t.summonerPlaceholder}
              aria-label={t.summonerPlaceholder}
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
              placeholder={t.tagPlaceholder}
              aria-label={t.tagPlaceholder}
              className="w-20 sm:w-24 shrink-0 bg-transparent py-2.5 pl-1.5 pr-3 text-sm text-white placeholder-slate-500 outline-none uppercase"
            />
          </div>

          <div className="flex gap-2 shrink-0">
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
              {t.add}
            </button>
          </div>
        </div>

        {/* Added Participants List */}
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
          <p className="text-xs text-slate-500">{t.helperNote}</p>

          <button
            type="button"
            onClick={() => setShowBulkPaste((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-[#D4AF5A] transition-colors self-start sm:self-auto shrink-0 cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            {showBulkPaste ? t.bulkToggleClose : t.bulkToggleOpen}
          </button>
        </div>

        {showBulkPaste && (
          <div className="p-3.5 bg-[#0A0D13] border border-white/[0.08] rounded-sm space-y-2.5">
            <label htmlFor="bulk-players-textarea" className="block text-xs text-slate-300">
              {locale === 'en' ? 'Paste one Riot ID per line (default server:' : 'Pega una lista (un jugador por línea, servidor:'}{' '}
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
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleImportBulk}
                className="px-3.5 py-1.5 rounded-sm bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.10] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {t.bulkImport}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. Submit Action */}
      <div className="pt-4 border-t border-white/[0.06] flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 disabled:cursor-not-allowed text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-base py-2.5 px-7 rounded-sm transition-colors cursor-pointer touch-manipulation"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t.submitting}
            </>
          ) : (
            t.submit
          )}
        </button>
      </div>
    </form>
  );
}
