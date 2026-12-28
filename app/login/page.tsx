import type { Metadata } from 'next';
import LoginForm from './LoginForm';
import { getAuthUser } from '@/lib/auth';
import { getDict } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import { redirect } from 'next/navigation';
import { Trophy } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: getDict(locale).login.pageTitle,
  };
}

export default async function LoginPage() {
  const [user, locale] = await Promise.all([getAuthUser(), getServerLocale()]);
  if (user) redirect('/');
  const t = getDict(locale).login;

  return (
    <main className="min-h-[calc(100vh-10rem)] bg-[#090B10] relative overflow-hidden flex items-center justify-center px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[340px] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(200,155,60,0.08),transparent_70%)]"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center gap-2">
            <Trophy className="w-6 h-6 text-[#D4AF5A]" />
            <h1 className="font-display font-bold uppercase tracking-[0.07em] text-3xl text-white">
              SoloQ <span className="text-[#D4AF5A]">Race</span>
            </h1>
          </div>
          <p className="text-slate-400 text-sm">{t.subtitle}</p>
        </div>

        <LoginForm locale={locale} />

        <p className="text-center text-xs text-slate-500">
          <Link href="/" className="text-[#D4AF5A] hover:text-[#E5C67A] transition-colors font-medium">
            {t.browseWithoutLogin}
          </Link>
        </p>
      </div>
    </main>
  );
}
