'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale } from '@/lib/i18n';

interface LanguageToggleProps {
  locale: Locale;
}

export default function LanguageToggle({ locale }: LanguageToggleProps) {
  const router = useRouter();
  const [active, setActive] = useState<Locale>(locale);
  const [pending, setPending] = useState(false);

  const switchLocale = async (next: Locale) => {
    if (next === active || pending) return;
    setActive(next);
    setPending(true);
    try {
      await fetch('/api/lang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale: next }),
      });
      router.refresh();
    } catch {
      setActive(locale);
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      role="group"
      aria-label="Language"
      className="inline-flex items-center border border-white/[0.09] rounded-sm bg-[#0A0D13] p-0.5 text-[11px] font-semibold"
    >
      <button
        type="button"
        disabled={pending}
        onClick={() => switchLocale('es')}
        className={`px-1.5 py-0.5 rounded-sm transition-colors cursor-pointer ${
          active === 'es'
            ? 'bg-[#C89B3C]/20 text-[#D4AF5A]'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        ES
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => switchLocale('en')}
        className={`px-1.5 py-0.5 rounded-sm transition-colors cursor-pointer ${
          active === 'en'
            ? 'bg-[#C89B3C]/20 text-[#D4AF5A]'
            : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        EN
      </button>
    </div>
  );
}
