'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Trophy, LogIn, LogOut, User, ArrowRight, Plus } from 'lucide-react';
import { signOut } from '@/app/actions/auth-actions';

interface MobileNavMenuProps {
  userEmail: string | null;
}

const NAV_LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/lobbies', label: 'Salas' },
];

const emptySubscribe = () => () => {};

/**
 * Full-screen mobile navigation rendered via `createPortal(..., document.body)` so it
 * escapes `<header className="... backdrop-blur-md">`'s CSS fixed containing block.
 */
export default function MobileNavMenu({ userEmail }: MobileNavMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openedPathname, setOpenedPathname] = useState<string | null>(null);
  const pathname = usePathname();
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);

  // Auto-close cleanly whenever route navigation completes without calling setState in an effect
  const isMenuVisible = isOpen && openedPathname === pathname;

  const openMenu = () => {
    setOpenedPathname(pathname);
    setIsOpen(true);
  };

  const closeMenu = () => {
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isMenuVisible) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMenuVisible]);

  const overlay =
    isClient && isMenuVisible
      ? createPortal(
          <div
            id="mobile-fullscreen-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                closeMenu();
              }
            }}
            className="fixed inset-0 z-[100] h-dvh w-screen bg-[#090B10]/[0.98] backdrop-blur-md overflow-y-auto md:hidden"
          >
            <div className="min-h-dvh flex flex-col justify-between px-4 py-2 max-w-lg mx-auto">
              {/* Top bar aligned with Navbar height */}
              <div className="h-12 flex items-center justify-between border-b border-white/[0.08]">
                <Link
                  href="/"
                  onClick={closeMenu}
                  className="inline-flex items-center gap-2"
                >
                  <Trophy className="w-[18px] h-[18px] text-[#D4AF5A]" />
                  <span className="font-display font-bold uppercase tracking-[0.07em] text-xl leading-none text-white">
                    SoloQ <span className="text-[#D4AF5A]">Race</span>
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label="Cerrar menú de navegación"
                  className="inline-flex items-center justify-center w-11 h-11 -mr-2 rounded-sm text-slate-200 hover:text-white hover:bg-white/[0.06] active:bg-white/[0.10] transition-colors cursor-pointer touch-manipulation"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Navigation Links */}
              <nav aria-label="Navegación móvil" className="py-5 space-y-2 flex-1">
                <Link
                  href="/lobbies/new"
                  onClick={closeMenu}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-sm bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-base transition-colors"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  Crear sala
                </Link>

                <div className="pt-2 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                  {NAV_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMenu}
                      className="flex items-center justify-between py-3.5 px-1 text-base font-medium text-slate-100 hover:text-[#D4AF5A] transition-colors"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </Link>
                  ))}
                </div>

                <div className="pt-4 flex items-center gap-4 px-1 text-xs text-slate-400">
                  <Link
                    href="/terms"
                    onClick={closeMenu}
                    className="hover:text-[#D4AF5A] transition-colors py-1"
                  >
                    Terms of Service
                  </Link>
                  <span className="text-slate-700">·</span>
                  <Link
                    href="/privacy"
                    onClick={closeMenu}
                    className="hover:text-[#D4AF5A] transition-colors py-1"
                  >
                    Privacy Policy
                  </Link>
                </div>
              </nav>

              {/* Auth Section */}
              <div className="pt-4 pb-4 border-t border-white/[0.08]">
                {userEmail ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2.5 px-1 py-1.5 text-slate-200">
                      <User className="w-4 h-4 text-[#D4AF5A] shrink-0" />
                      <span className="text-sm font-medium truncate">{userEmail}</span>
                    </div>
                    <form action={signOut}>
                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-2 bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-200 font-medium text-sm py-3 px-4 rounded-sm transition-colors cursor-pointer touch-manipulation"
                      >
                        <LogOut className="w-4 h-4" />
                        Cerrar sesión
                      </button>
                    </form>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={closeMenu}
                    className="w-full inline-flex items-center justify-center gap-2 bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-100 font-semibold text-sm py-3 px-4 rounded-sm transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    Iniciar sesión
                  </Link>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={openMenu}
        aria-label="Abrir menú de navegación"
        aria-expanded={isMenuVisible}
        aria-controls="mobile-fullscreen-nav"
        className="md:hidden inline-flex items-center justify-center w-11 h-11 -mr-2 rounded-sm text-slate-200 hover:text-white hover:bg-white/[0.06] active:bg-white/[0.10] transition-colors cursor-pointer touch-manipulation"
      >
        <Menu className="w-6 h-6" />
      </button>

      {overlay}
    </>
  );
}
