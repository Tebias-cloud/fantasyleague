import Link from 'next/link';
import { LogIn, LogOut, User } from 'lucide-react';
import { signOut } from '@/app/actions/auth-actions';
import type { AuthUser } from '@/lib/auth';
import { getDict, type Locale } from '@/lib/i18n';

interface AuthHeaderProps {
  user: AuthUser | null;
  locale?: Locale;
}

export default function AuthHeader({ user, locale = 'es' }: AuthHeaderProps) {
  const t = getDict(locale).nav;

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-[#10141D] border border-white/[0.08] rounded-sm px-2.5 py-1.5">
          <User className="w-3.5 h-3.5 text-[#D4AF5A] shrink-0" />
          <span className="text-xs font-medium text-slate-300 max-w-[160px] truncate">
            {user.email}
          </span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            title={t.signOutFull}
            className="flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-slate-300 hover:text-white rounded-sm px-2.5 py-1.5 transition-colors text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.signOut}
          </button>
        </form>
      </div>
    );
  }

  return (
    <Link
      href="/login"
      className="flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-[#C89B3C]/45 text-slate-200 hover:text-[#D4AF5A] rounded-sm px-3 py-1.5 transition-colors text-xs font-medium"
    >
      <LogIn className="w-3.5 h-3.5" />
      {t.signIn}
    </Link>
  );
}
