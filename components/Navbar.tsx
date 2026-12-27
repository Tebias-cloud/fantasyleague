import Link from 'next/link';
import { Trophy } from 'lucide-react';
import { getAuthUser } from '@/lib/auth';
import AuthHeader from '@/components/AuthHeader';
import MobileNavMenu from '@/components/MobileNavMenu';

/**
 * Shared global Navbar rendered in app/layout.tsx.
 * Integrates brand navigation, auth controls, and a full-screen mobile menu.
 */
export default async function Navbar() {
  const user = await getAuthUser();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#090B10]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="inline-flex items-center gap-2.5 group shrink-0">
          <span className="w-8 h-8 rounded-lg bg-[#141923] border border-[#C89B3C]/35 flex items-center justify-center group-hover:border-[#C89B3C]/60 transition-colors">
            <Trophy className="w-4 h-4 text-[#D4AF5A]" />
          </span>
          <span className="font-semibold tracking-tight text-slate-100 group-hover:text-white transition-colors">
            SoloQ Race
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-400">
          <Link href="/" className="hover:text-slate-100 transition-colors">
            Inicio
          </Link>
          <Link href="/#how-it-works" className="hover:text-slate-100 transition-colors">
            Cómo funciona
          </Link>
          <Link href="/#create-lobby" className="hover:text-slate-100 transition-colors">
            Crear sala
          </Link>
          <Link href="/lobbies" className="hover:text-slate-100 transition-colors">
            Salas
          </Link>
        </nav>

        {/* Desktop Auth + Mobile Full-Screen Menu */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex">
            <AuthHeader user={user} />
          </div>
          <MobileNavMenu userEmail={user?.email ?? null} />
        </div>
      </div>
    </header>
  );
}
