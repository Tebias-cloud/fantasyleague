'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Eye, Loader2, Lock, Users } from 'lucide-react';
import { joinLobbyByCode } from '@/app/actions/riot-actions';
import { getDict, type Locale } from '@/lib/i18n';
import {
  DEFAULT_RIOT_PLATFORM,
  RIOT_PLATFORMS,
  type RiotPlatform,
} from '@/lib/riot-regions';
import type { LobbyVisibility } from '@/lib/lobby-directory';

interface JoinLobbyFormProps {
  inviteCode: string;
  lobbyId: string;
  defaultPlatform: RiotPlatform;
  visibility: LobbyVisibility;
  invitesOpen: boolean;
  isFull: boolean;
  isFinished: boolean;
  isDemoLobby: boolean;
  locale: Locale;
}

export default function JoinLobbyForm({
  inviteCode,
  lobbyId,
  defaultPlatform = DEFAULT_RIOT_PLATFORM,
  visibility,
  invitesOpen,
  isFull,
  isFinished,
  isDemoLobby,
  locale,
}: JoinLobbyFormProps) {
  const router = useRouter();
  const t = getDict(locale).join;
  const tagInputRef = useRef<HTMLInputElement>(null);

  const [gameName, setGameName] = useState('');
  const [tagLine, setTagLine] = useState('');
  const [platform, setPlatform] = useState<RiotPlatform>(defaultPlatform);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSpectating, setIsSpectating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canJoin = invitesOpen && !isFull && !isFinished && !isDemoLobby;

  const handleGameNameChange = (value: string) => {
    const hashIdx = value.indexOf('#');
    if (hashIdx >= 0) {
      setGameName(value.slice(0, hashIdx));
      const right = value.slice(hashIdx + 1).replace(/#/g, '');
      if (right) setTagLine(right.slice(0, 8));
      tagInputRef.current?.focus();
      return;
    }
    setGameName(value);
  };

  const handleGameNamePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    const hashIdx = pasted.indexOf('#');
    if (hashIdx > 0) {
      e.preventDefault();
      setGameName(pasted.slice(0, hashIdx).trim());
      setTagLine(pasted.slice(hashIdx + 1).trim().replace(/^#/, '').slice(0, 8));
      setError(null);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canJoin) return;
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await joinLobbyByCode(inviteCode, gameName, tagLine, platform);
      if (result.error) {
        setError(result.error);
        setIsSubmitting(false);
        return;
      }
      router.push(`/lobbies/${result.lobbyId ?? lobbyId}`);
      router.refresh();
    } catch {
      setError(locale === 'en' ? 'Could not join this room.' : 'No se pudo completar la inscripción.');
      setIsSubmitting(false);
    }
  };

  const handleSpectateOnly = async () => {
    setError(null);
    setIsSpectating(true);
    try {
      if (visibility === 'private') {
        const res = await fetch('/api/lobbies/spectate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: inviteCode }),
        });
        const data = (await res.json()) as { lobbyId?: string; error?: string };
        if (!res.ok) {
          setError(data.error || 'Error');
          setIsSpectating(false);
          return;
        }
        router.push(`/lobbies/${data.lobbyId ?? lobbyId}`);
        router.refresh();
        return;
      }
      router.push(`/lobbies/${lobbyId}`);
    } catch {
      setError(locale === 'en' ? 'Could not open standings.' : 'No se pudo abrir el marcador.');
      setIsSpectating(false);
    }
  };

  return (
    <div className="bg-[#10141D] border border-white/[0.08] rounded-sm p-5 sm:p-6 space-y-5">
      {error && (
        <div className="p-3 bg-rose-500/[0.08] border border-rose-500/25 rounded-sm text-rose-200 text-xs font-medium">
          {error}
        </div>
      )}

      {!invitesOpen ? (
        <div className="p-4 bg-[#0A0D13] border border-white/[0.08] rounded-sm flex items-start gap-3 text-sm text-slate-300">
          <Lock className="w-4 h-4 text-[#D4AF5A] mt-0.5 shrink-0" />
          <span>{t.invitesPaused}</span>
        </div>
      ) : isFull ? (
        <div className="p-4 bg-[#0A0D13] border border-white/[0.08] rounded-sm flex items-start gap-3 text-sm text-slate-300">
          <Users className="w-4 h-4 text-[#D4AF5A] mt-0.5 shrink-0" />
          <span>{t.roomFull}</span>
        </div>
      ) : isDemoLobby ? (
        <div className="p-4 bg-[#0A0D13] border border-white/[0.08] rounded-sm text-xs text-slate-400">
          {t.demoNote}
        </div>
      ) : null}

      {canJoin && (
        <form onSubmit={handleJoin} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex flex-1 items-center bg-[#0A0D13] border border-white/[0.09] focus-within:border-[#C89B3C]/65 rounded-sm transition-colors min-w-0">
              <input
                type="text"
                required
                value={gameName}
                onChange={(e) => handleGameNameChange(e.target.value)}
                onPaste={handleGameNamePaste}
                placeholder={locale === 'en' ? 'Summoner' : 'Invocador'}
                aria-label={locale === 'en' ? 'Summoner name' : 'Nombre de invocador'}
                className="min-w-0 flex-1 bg-transparent py-2.5 pl-3 pr-2 text-sm text-white placeholder-slate-500 outline-none"
              />
              <span aria-hidden="true" className="text-slate-500 font-semibold text-sm select-none px-0.5">
                #
              </span>
              <input
                ref={tagInputRef}
                type="text"
                required
                maxLength={8}
                value={tagLine}
                onChange={(e) => setTagLine(e.target.value.replace(/^#/, ''))}
                placeholder="TAG"
                aria-label="TAG"
                className="w-20 sm:w-24 shrink-0 bg-transparent py-2.5 pl-1.5 pr-3 text-sm text-white placeholder-slate-500 outline-none uppercase"
              />
            </div>

            <div className="relative sm:w-24 shrink-0">
              <select
                aria-label={locale === 'en' ? 'Server' : 'Servidor'}
                value={platform}
                onChange={(e) => setPlatform(e.target.value as RiotPlatform)}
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
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-base py-2.5 px-6 rounded-sm transition-colors cursor-pointer touch-manipulation"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.joiningBtn}
              </>
            ) : (
              t.joinBtn
            )}
          </button>
        </form>
      )}

      {/* Discrete spectator access button (also unlocks private rooms via HttpOnly cookie) */}
      <div className="pt-3 border-t border-white/[0.06] flex justify-center">
        <button
          type="button"
          disabled={isSpectating}
          onClick={handleSpectateOnly}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-[#D4AF5A] transition-colors py-1 cursor-pointer"
        >
          {isSpectating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t.spectating}
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              {t.spectateOnly}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
