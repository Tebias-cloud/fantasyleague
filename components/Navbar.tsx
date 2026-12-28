import Link from 'next/link';
import { Plus, Trophy } from 'lucide-react';
import { getAuthUser } from '@/lib/auth';
import { getDict } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import AuthHeader from '@/components/AuthHeader';
import LanguageToggle from '@/components/LanguageToggle';
import MobileNavMenu from '@/components/MobileNavMenu';

/**
 * Shared global Navbar rendered in app/layout.tsx.
 * Single primary "+ Crear sala" CTA (desktop + compact mobile), ES/EN switch, Auth, and Mobile menu.
 */
export default async function Navbar() {
  const [user, locale] = await Promise.all([getAuthUser(), getServerLocale()]);
  const t = getDict(locale).nav;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.07] bg-[#090B10]/92 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        {/* Clean Brand Wordmark */}
        <Link href="/" className="inline-flex items-center gap-2 group shrink-0">
          <Trophy className="w-[18px] h-[18px] text-[#D4AF5A] transition-colors group-hover:text-[#E6C56E]" />
          <span className="font-display font-bold uppercase tracking-[0.07em] text-xl leading-none text-white">
            SoloQ <span className="text-[#D4AF5A]">Race</span>
          </span>
        </Link>

        {/* Desktop Nav + Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-4">
            <Link
              href="/"
              className="text-xs font-medium uppercase tracking-[0.08em] text-slate-300 hover:text-white transition-colors"
            >
              {t.explore}
            </Link>
            <Link
              href="/lobbies/new"
              className="inline-flex items-center gap-1.5 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.06em] text-sm px-3.5 py-1.5 rounded-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              {t.create}
            </Link>
          </nav>

          {/* Compact mobile CTA */}
          <Link
            href="/lobbies/new"
            className="md:hidden inline-flex items-center gap-1 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.06em] text-xs px-2.5 py-1.5 rounded-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            {t.createShort}
          </Link>

          <LanguageToggle locale={locale} />

          <div className="hidden md:flex">
            <AuthHeader user={user} locale={locale} />
          </div>

          <MobileNavMenu userEmail={user?.email ?? null} locale={locale} />
        </div>
      </div>
    </header>
  );
}
