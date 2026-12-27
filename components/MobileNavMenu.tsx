'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Menu, X, Trophy, LogIn, LogOut, User, ArrowRight, Plus } from 'lucide-react';
import { signOut } from '@/app/actions/auth-actions';

interface MobileNavMenuProps {
  userEmail: string | null;
}

const NAV_LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/lobbies', label: 'Salas' },
];

export default function MobileNavMenu({ userEmail }: MobileNavMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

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
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Abrir menú de navegación"
        aria-expanded={isOpen}
        aria-controls="mobile-fullscreen-nav"
        className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 transition-colors cursor-pointer"
      >
        <Menu className="w-5 h-5" />
      </button>

      {isOpen && (
        <div
          id="mobile-fullscreen-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación"
          className="fixed inset-0 z-50 bg-[#090B10]/[0.98] backdrop-blur-xl overflow-y-auto md:hidden"
        >
          <div className="min-h-dvh flex flex-col justify-between px-5 py-4 max-w-lg mx-auto">
            {/* Top bar inside overlay */}
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <Link
                href="/"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center gap-2.5"
              >
                <span className="w-8 h-8 rounded-lg bg-[#141923] border border-[#C89B3C]/35 flex items-center justify-center">
                  <Trophy className="w-4 h-4 text-[#D4AF5A]" />
                </span>
                <span className="font-semibold tracking-tight text-slate-100">SoloQ Race</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar menú de navegación"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Links */}
            <nav aria-label="Navegación móvil" className="py-6 space-y-2.5 flex-1">
              <Link
                href="/lobbies/new"
                onClick={() => setIsOpen(false)}
                className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] text-sm font-semibold transition-colors"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                Crear sala
              </Link>

              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-between px-4 py-3.5 rounded-xl bg-[#10141D] hover:bg-[#151B27] border border-white/[0.07] hover:border-[#C89B3C]/35 text-base font-medium text-slate-100 transition-colors"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 text-slate-500" />
                </Link>
              ))}

              <div className="pt-3 flex items-center gap-4 px-2 text-xs text-slate-400">
                <Link
                  href="/terms"
                  onClick={() => setIsOpen(false)}
                  className="hover:text-[#D4AF5A] transition-colors"
                >
                  Terms of Service
                </Link>
                <span className="text-slate-700">·</span>
                <Link
                  href="/privacy"
                  onClick={() => setIsOpen(false)}
                  className="hover:text-[#D4AF5A] transition-colors"
                >
                  Privacy Policy
                </Link>
              </div>
            </nav>

            {/* Auth Section */}
            <div className="pt-4 pb-2 border-t border-white/[0.08]">
              {userEmail ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 bg-[#10141D] border border-white/[0.08] rounded-xl px-4 py-3">
                    <User className="w-4 h-4 text-[#D4AF5A] shrink-0" />
                    <span className="text-sm font-medium text-slate-200 truncate">{userEmail}</span>
                  </div>
                  <form action={signOut}>
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-2 bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-200 font-medium text-sm py-3 px-4 rounded-xl transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Cerrar sesión
                    </button>
                  </form>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 bg-white/[0.05] hover:bg-white/[0.10] border border-white/[0.10] text-slate-100 font-semibold text-sm py-3.5 px-4 rounded-xl transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Iniciar sesión
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
