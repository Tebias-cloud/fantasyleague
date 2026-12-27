import LoginForm from './LoginForm';
import { getAuthUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { Trophy } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Iniciar sesión — SoloQ Race',
};

export default async function LoginPage() {
  const user = await getAuthUser();
  if (user) redirect('/');

  return (
    <main className="min-h-[calc(100vh-10rem)] bg-[#090B10] relative overflow-hidden flex items-center justify-center px-4 py-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[380px] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,rgba(200,155,60,0.09),transparent_70%)]"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-[#141923] rounded-2xl border border-[#C89B3C]/30 mx-auto">
            <Trophy className="w-7 h-7 text-[#D4AF5A]" />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">
            SoloQ Race
          </h1>
          <p className="text-slate-400 text-sm">
            Ingresa tu email y te enviamos un enlace mágico para administrar tus salas.
          </p>
        </div>

        <LoginForm />

        <p className="text-center text-sm text-slate-500">
          <Link href="/lobbies" className="text-[#D4AF5A] hover:text-[#E5C67A] transition-colors font-medium">
            Explorar salas públicas sin iniciar sesión
          </Link>
        </p>
      </div>
    </main>
  );
}
