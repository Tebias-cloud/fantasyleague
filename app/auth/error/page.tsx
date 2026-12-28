import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { getDict } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';

interface AuthErrorPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AuthErrorPage({ searchParams }: AuthErrorPageProps) {
  const [{ error }, locale] = await Promise.all([searchParams, getServerLocale()]);
  const t = getDict(locale).login;
  const message = error ?? t.authErrorFallback;

  return (
    <main className="min-h-[calc(100vh-10rem)] bg-[#090B10] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[#10141D] border border-rose-500/25 rounded-sm p-7 text-center space-y-5">
        <AlertCircle className="w-8 h-8 text-rose-300 mx-auto" />
        <div className="space-y-2">
          <h1 className="font-display font-bold uppercase tracking-[0.05em] text-2xl text-white">
            {t.authErrorTitle}
          </h1>
          <p className="text-slate-400 text-sm">{decodeURIComponent(message)}</p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-sm py-2.5 px-6 rounded-sm transition-colors w-full"
        >
          {t.backToLogin}
        </Link>
      </div>
    </main>
  );
}
