import Link from 'next/link';
import { Plus, Trophy } from 'lucide-react';
import { getAuthUser } from '@/lib/auth';
import AuthHeader from '@/components/AuthHeader';
import MobileNavMenu from '@/components/MobileNavMenu';

/**
 * Shared global Navbar rendered in app/layout.tsx.
 * Clean single-bar layout: Brand (/), Salas (/lobbies), + Crear sala (/lobbies/new), Auth, and Mobile menu.
 */
export default async function Navbar() {
  const user = await getAuthUser();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#090B10]/90 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="inline-flex items-center gap-2.5 group shrink-0">
          <span className="w-8 h-8 rounded-lg bg-[#141923] border border-[#C89B3C]/35 flex items-center justify-center group-hover:border-[#C89B3C]/60 transition-colors">
            <Trophy className="w-4 h-4 text-[#D4AF5A]" />
          </span>
          <span className="font-semibold tracking-tight text-slate-100 group-hover:text-white transition-colors">
            SoloQ Race
          </span>
        </Link>

        {/* Desktop Nav + Actions */}
        <div className="flex items-center gap-3">
          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-3">
            <Link
              href="/lobbies"
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors"
            >
              Salas
            </Link>
            <Link
              href="/lobbies/new"
              className="inline-flex items-center gap-1.5 bg-[#C89B3C]/12 hover:bg-[#C89B3C]/20 border border-[#C89B3C]/30 text-[#D4AF5A] text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Crear sala
            </Link>
          </nav>

          <div className="hidden md:flex">
            <AuthHeader user={user} />
          </div>

          <MobileNavMenu userEmail={user?.email ?? null} />
        </div>
      </div>
    </header>
  );
}
