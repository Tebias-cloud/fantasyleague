import Link from 'next/link';
import { AlertCircle } from 'lucide-react';

interface AuthErrorPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AuthErrorPage({ searchParams }: AuthErrorPageProps) {
  const { error } = await searchParams;
  const message = error ?? 'Ocurrió un error de autenticación.';

  return (
    <main className="min-h-[calc(100vh-10rem)] bg-[#090B10] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md bg-[#10141D] border border-rose-500/25 rounded-2xl p-8 text-center space-y-6 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.85)]">
        <div className="w-14 h-14 bg-rose-500/[0.08] rounded-2xl flex items-center justify-center mx-auto border border-rose-500/20">
          <AlertCircle className="w-7 h-7 text-rose-300" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-white">Error de autenticación</h1>
          <p className="text-slate-400 text-sm">{decodeURIComponent(message)}</p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold text-sm py-3 px-6 rounded-xl transition-colors w-full"
        >
          Volver al inicio de sesión
        </Link>
      </div>
    </main>
  );
}
