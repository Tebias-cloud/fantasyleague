'use client';

import { useActionState } from 'react';
import { sendMagicLink } from '@/app/actions/auth-actions';
import { Loader2, Mail, CheckCircle, AlertCircle } from 'lucide-react';

type ActionState = {
  status: 'idle' | 'success' | 'error';
  error?: string;
};

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    async (_prev, formData) => {
      const error = await sendMagicLink(null, formData);
      if (error) {
        return { status: 'error', error };
      }
      return { status: 'success' };
    },
    { status: 'idle' },
  );

  const wasSubmitted = !isPending && state.status === 'success';

  if (wasSubmitted) {
    return (
      <div className="bg-[#10141D] border border-emerald-500/25 rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 bg-emerald-500/[0.08] rounded-full flex items-center justify-center mx-auto border border-emerald-500/20">
          <CheckCircle className="w-7 h-7 text-emerald-300" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-white">Enlace enviado</h2>
          <p className="text-slate-400 text-sm">
            Revisa tu bandeja de entrada y haz clic en el enlace para acceder.
            El enlace expira en 1 hora.
          </p>
        </div>
        <p className="text-xs text-slate-500">
          ¿No lo ves? Revisa la carpeta de spam.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[#10141D] border border-white/[0.08] rounded-2xl p-6 sm:p-8 shadow-[0_24px_64px_-28px_rgba(0,0,0,0.85)] space-y-5">
      <form action={formAction} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-2">
            Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="tu@email.com"
              disabled={isPending}
              className="w-full bg-[#0A0D13] border border-white/[0.08] rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#C89B3C]/60 focus:ring-1 focus:ring-[#C89B3C]/40 transition-colors disabled:opacity-50"
            />
          </div>
        </div>

        {state.status === 'error' && state.error && (
          <div className="flex items-center gap-2 text-rose-200 text-xs font-medium bg-rose-500/[0.08] border border-rose-500/20 rounded-xl p-3">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 disabled:cursor-not-allowed text-[#090B10] font-semibold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Enviando enlace...
            </>
          ) : (
            'Enviar enlace mágico'
          )}
        </button>
      </form>

      <p className="text-center text-xs text-slate-500">
        Recibirás un email con un enlace para acceder sin contraseña.
      </p>
    </div>
  );
}
