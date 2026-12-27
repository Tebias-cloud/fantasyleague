"use client";

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, ArrowLeft, Trophy, Calendar, Settings, Gamepad2, Globe, Loader2 } from 'lucide-react';
import { createLobby } from '@/app/actions/lobby-actions';
import {
  MAX_LOBBY_DURATION_DAYS,
  MAX_LOBBY_PLAYERS,
  MIN_LOBBY_DURATION_DAYS,
  MIN_LOBBY_PLAYERS,
  parseAndValidateRiotIdList,
  validateLobbyDuration,
} from '@/lib/lobby-validation';
import {
  DEFAULT_RIOT_PLATFORM,
  RIOT_PLATFORMS,
  type RiotPlatform,
} from '@/lib/riot-regions';

export default function CreateLobbyForm() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    startDate: '',
    endDate: '',
    onlyUnranked: false,
    maxPlayers: 10,
    defaultPlatform: DEFAULT_RIOT_PLATFORM as RiotPlatform,
    players: '',
  });

  const playerCount = useMemo(() => {
    const lines = formData.players
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    return new Set(lines.map((l) => l.toLowerCase())).size;
  }, [formData.players]);

  const nextStep = () => {
    setError(null);
    if (!formData.name.trim()) {
      setError('El nombre de la sala es obligatorio.');
      return;
    }
    if (!formData.startDate || !formData.endDate) {
      setError('Debes indicar las fechas de inicio y fin.');
      return;
    }
    const durationCheck = validateLobbyDuration(formData.startDate, formData.endDate);
    if (!durationCheck.valid) {
      setError(durationCheck.error);
      return;
    }
    setStep(2);
  };

  const prevStep = () => {
    setError(null);
    setStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const durationCheck = validateLobbyDuration(formData.startDate, formData.endDate);
    if (!durationCheck.valid) {
      setError(durationCheck.error);
      return;
    }

    const playersCheck = parseAndValidateRiotIdList(
      formData.players,
      formData.maxPlayers,
      formData.defaultPlatform,
    );
    if (!playersCheck.valid) {
      setError(playersCheck.error);
      return;
    }

    setIsSubmitting(true);

    try {
      const lobbyId = await createLobby(formData);
      router.push(`/lobbies/${lobbyId}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Hubo un error al crear la sala.';
      if (message.startsWith('UNAUTHORIZED')) {
        router.push('/login');
        return;
      }
      console.error('Error creating lobby:', message);
      setError(message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto lg:ml-auto lg:mr-0 bg-[#10141D] border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.85)] transition-all duration-300">
      <div className="flex items-center justify-between pb-6 mb-6 border-b border-white/[0.06]">
        <h3 className="text-xl font-semibold text-white flex items-center gap-2.5">
          {step === 1 ? (
            <Trophy className="w-5 h-5 text-[#D4AF5A]" />
          ) : (
            <Settings className="w-5 h-5 text-[#D4AF5A]" />
          )}
          {step === 1 ? 'Configurar nueva sala' : 'Reglas y participantes'}
        </h3>
        <span className="text-[11px] font-semibold uppercase tracking-wider bg-white/[0.04] border border-white/[0.08] text-slate-400 px-3 py-1 rounded-full">
          Paso {step} / 2
        </span>
      </div>

      {error && (
        <div className="mb-5 p-3.5 bg-rose-950/40 border border-rose-500/25 rounded-xl text-rose-200 text-xs font-medium leading-relaxed">
          {error}
        </div>
      )}

      <form onSubmit={step === 2 ? handleSubmit : (e) => { e.preventDefault(); nextStep(); }}>
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                Nombre de la sala
              </label>
              <div className="relative">
                <Gamepad2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors"
                  placeholder="Ej: SoloQ Split de Verano"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                    Inicio
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      required
                      type="date"
                      value={formData.startDate}
                      onChange={e => setFormData({ ...formData, startDate: e.target.value })}
                      className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 pl-10 pr-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors [&::-webkit-calendar-picker-indicator]:invert"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                    Fin
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      required
                      type="date"
                      value={formData.endDate}
                      onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                      className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 pl-10 pr-3 text-sm text-white focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors [&::-webkit-calendar-picker-indicator]:invert"
                    />
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Duración permitida: entre {MIN_LOBBY_DURATION_DAYS} y {MAX_LOBBY_DURATION_DAYS} días.
              </p>
            </div>

            <button
              type="submit"
              className="w-full mt-4 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold text-sm py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              Continuar al draft
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <label className="flex items-center justify-between gap-4 p-4 bg-[#0A0D13] border border-white/[0.08] rounded-xl cursor-pointer hover:border-white/[0.14] transition-colors">
              <div>
                <p className="text-sm font-medium text-white">Solo cuentas Unranked</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Rechaza la creación si algún jugador ingresado ya posee rango SoloQ.
                </p>
              </div>
              <div className="relative inline-flex items-center shrink-0">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={formData.onlyUnranked}
                  onChange={e => setFormData({ ...formData, onlyUnranked: e.target.checked })}
                />
                <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-slate-200 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C89B3C]"></div>
              </div>
            </label>

            <div>
              <label
                htmlFor="lobby-default-platform"
                className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2"
              >
                Servidor por defecto de la sala
              </label>
              <div className="relative">
                <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                <select
                  id="lobby-default-platform"
                  value={formData.defaultPlatform}
                  onChange={(e) =>
                    setFormData({ ...formData, defaultPlatform: e.target.value as RiotPlatform })
                  }
                  className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors cursor-pointer"
                >
                  {RIOT_PLATFORMS.map((region) => (
                    <option key={region.platform} value={region.platform} className="bg-[#10141D]">
                      {region.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                <span>Riot IDs de Jugadores</span>
                <span
                  className={`tabular-nums font-semibold ${
                    playerCount > formData.maxPlayers ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  {playerCount} / {formData.maxPlayers}
                </span>
              </label>
              <textarea
                required
                rows={4}
                value={formData.players}
                onChange={e => setFormData({ ...formData, players: e.target.value })}
                placeholder={'JugadorEjemplo#LAS\nOtroJugador#1234 @NA1'}
                className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 px-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors resize-none"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Un Riot ID por línea (Nombre#TAG). Opcional: añade <span className="text-slate-400">@EUW</span>,{' '}
                <span className="text-slate-400">@NA1</span> o <span className="text-slate-400">@KR</span> para mezclar servidores.
              </p>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
                <span>Límite de jugadores</span>
                <span className="text-sm font-semibold text-slate-200 tabular-nums">{formData.maxPlayers}</span>
              </label>
              <input
                type="range"
                min={MIN_LOBBY_PLAYERS}
                max={MAX_LOBBY_PLAYERS}
                value={formData.maxPlayers}
                onChange={e => setFormData({ ...formData, maxPlayers: parseInt(e.target.value, 10) })}
                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-[#C89B3C]"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={prevStep}
                disabled={isSubmitting}
                className="flex-1 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] disabled:opacity-50 text-slate-200 font-medium text-sm py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Atrás
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 disabled:cursor-not-allowed text-[#090B10] font-semibold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Creando...
                  </>
                ) : (
                  'Crear sala'
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
