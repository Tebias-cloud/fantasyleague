'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, Lock } from 'lucide-react';
import { getDict, type Locale } from '@/lib/i18n';

interface PrivateLobbyGateProps {
  lobbyId: string;
  lobbyName: string;
  locale: Locale;
}

export default function PrivateLobbyGate({
  lobbyId,
  lobbyName,
  locale,
}: PrivateLobbyGateProps) {
  const router = useRouter();
  const t = getDict(locale).lobby;
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/lobbies/spectate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as { lobbyId?: string; error?: string };
      if (!res.ok || (data.lobbyId && data.lobbyId !== lobbyId)) {
        setError(
          data.error ||
            (locale === 'en'
              ? 'Invite code does not match this private room.'
              : 'El código no corresponde a esta sala privada.'),
        );
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError(locale === 'en' ? 'Could not verify code.' : 'No se pudo verificar el código.');
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto bg-[#10141D] border border-white/[0.08] border-t-2 border-t-[#C89B3C] rounded-sm p-6 space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D4AF5A]">
            <Lock className="w-3.5 h-3.5" />
            {t.privateTitle}
          </div>
          <h1 className="font-display font-bold uppercase tracking-[0.03em] text-2xl text-white">
            {lobbyName}
          </h1>
          <p className="text-sm text-slate-400">{t.privateDesc}</p>
        </div>

        {error && (
          <div className="p-3 bg-rose-500/[0.08] border border-rose-500/25 rounded-sm text-rose-200 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleUnlock} className="space-y-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t.inviteCodePlaceholder}
            className="w-full bg-[#0A0D13] border border-white/[0.09] focus:border-[#C89B3C]/65 rounded-sm py-2.5 px-3 text-sm text-white placeholder-slate-500 outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-sm py-2.5 px-4 rounded-sm transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : t.unlockSpectator}
          </button>
        </form>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t.backHome}
        </Link>
      </div>
    </main>
  );
}
