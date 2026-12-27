import Link from 'next/link';
import { LogIn, LogOut, User } from 'lucide-react';
import { signOut } from '@/app/actions/auth-actions';
import type { AuthUser } from '@/lib/auth';

interface AuthHeaderProps {
  user: AuthUser | null;
}

/**
 * Inline auth controls rendered inside the unified Navbar (desktop).
 */
export default function AuthHeader({ user }: AuthHeaderProps) {
  if (user) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-[#10141D] border border-white/[0.08] rounded-lg px-3 py-1.5">
          <User className="w-3.5 h-3.5 text-[#D4AF5A] shrink-0" />
          <span className="text-xs font-medium text-slate-300 max-w-[160px] truncate">
            {user.email}
          </span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            title="Cerrar sesión"
            className="flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-slate-300 hover:text-white rounded-lg px-3 py-1.5 transition-colors text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </button>
        </form>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-[#C89B3C]/45 text-slate-200 hover:text-[#D4AF5A] rounded-lg px-3.5 py-1.5 transition-colors text-xs font-medium"
    >
      <LogIn className="w-3.5 h-3.5" />
      Iniciar sesión
    </Link>
  );
}
