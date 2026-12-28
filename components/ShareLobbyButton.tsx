'use client';

import { useState } from 'react';
import { Check, MessageSquare, Share2, UserPlus } from 'lucide-react';
import {
  buildDiscordSummaryText,
  type LobbyScoringMode,
} from '@/lib/lobby-directory';

interface ShareablePlayer {
  game_name: string;
  tier: string;
  division: string;
  lp: number;
  delta: number;
  current_absolute_lp: number;
  winrate?: number;
}

interface ShareLobbyButtonProps {
  lobbyId: string;
  lobbyName: string;
  scoringMode: LobbyScoringMode;
  remainingDays: number;
  players: ShareablePlayer[];
  inviteCode?: string | null;
  invitesOpen?: boolean;
  isOwner?: boolean;
  lang?: 'es' | 'en';
}

export default function ShareLobbyButton({
  lobbyId,
  lobbyName,
  scoringMode,
  remainingDays,
  players,
  inviteCode,
  invitesOpen = true,
  isOwner = false,
  lang = 'es',
}: ShareLobbyButtonProps) {
  const [copiedType, setCopiedType] = useState<'url' | 'discord' | 'invite' | null>(null);
  const isEn = lang === 'en';

  const copyText = async (text: string, type: 'url' | 'discord' | 'invite') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType((cur) => (cur === type ? null : cur)), 2000);
    } catch {
      // Clipboard fallback ignored gracefully
    }
  };

  const handleShareUrl = async () => {
    const url = `${window.location.origin}/lobbies/${lobbyId}`;
    if (typeof navigator.share === 'function' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      try {
        await navigator.share({ title: lobbyName, url });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    await copyText(url, 'url');
  };

  const handleCopyDiscord = async () => {
    const url = `${window.location.origin}/lobbies/${lobbyId}`;
    const summary = buildDiscordSummaryText({
      lobbyName,
      scoringMode,
      remainingDays,
      players,
      lobbyUrl: url,
      lang,
    });
    await copyText(summary, 'discord');
  };

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    const url = `${window.location.origin}/join/${inviteCode}`;
    await copyText(url, 'invite');
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleShareUrl}
        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-white/[0.18] rounded-sm text-xs font-medium text-slate-200 transition-colors cursor-pointer"
      >
        {copiedType === 'url' ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-300" />
            {isEn ? 'Link copied' : 'Link copiado'}
          </>
        ) : (
          <>
            <Share2 className="w-3.5 h-3.5 text-[#D4AF5A]" />
            {isEn ? 'Share' : 'Compartir'}
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleCopyDiscord}
        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-white/[0.18] rounded-sm text-xs font-medium text-slate-200 transition-colors cursor-pointer"
      >
        {copiedType === 'discord' ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-300" />
            {isEn ? 'Copied!' : 'Resumen copiado'}
          </>
        ) : (
          <>
            <MessageSquare className="w-3.5 h-3.5 text-[#D4AF5A]" />
            Discord
          </>
        )}
      </button>

      {isOwner && inviteCode && invitesOpen && (
        <button
          type="button"
          onClick={handleCopyInvite}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#C89B3C]/15 hover:bg-[#C89B3C]/25 border border-[#C89B3C]/40 rounded-sm text-xs font-semibold text-[#D4AF5A] transition-colors cursor-pointer"
        >
          {copiedType === 'invite' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-300" />
              {isEn ? 'Invite copied' : 'Invitación copiada'}
            </>
          ) : (
            <>
              <UserPlus className="w-3.5 h-3.5" />
              {isEn ? 'Invite link' : 'Invitar'}
            </>
          )}
        </button>
      )}
    </div>
  );
}
