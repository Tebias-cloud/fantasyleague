'use client';

import { useActionState } from 'react';
import { sendMagicLink } from '@/app/actions/auth-actions';
import { getDict, type Locale } from '@/lib/i18n';
import { Loader2, Mail, CheckCircle, AlertCircle } from 'lucide-react';

type ActionState = {
  status: 'idle' | 'success' | 'error';
  error?: string;
};

interface LoginFormProps {
  locale?: Locale;
}

export default function LoginForm({ locale = 'es' }: LoginFormProps) {
  const t = getDict(locale).login;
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
      <div className="bg-[#10141D] border border-emerald-500/25 rounded-sm p-7 text-center space-y-4">
        <CheckCircle className="w-8 h-8 text-emerald-300 mx-auto" />
        <div className="space-y-1">
          <h2 className="font-display font-bold uppercase tracking-[0.05em] text-xl text-white">
            {t.sentTitle}
          </h2>
          <p className="text-slate-400 text-sm">{t.sentDesc}</p>
        </div>
        <p className="text-xs text-slate-500">{t.spamNote}</p>
      </div>
    );
  }

  return (
    <div className="bg-[#10141D] border border-white/[0.08] rounded-sm p-6 sm:p-7 space-y-5">
      <form action={formAction} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block font-display font-bold uppercase tracking-[0.06em] text-xs text-slate-300 mb-2"
          >
            {t.emailLabel}
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder={t.emailPlaceholder}
              disabled={isPending}
              className="w-full bg-[#0A0D13] border border-white/[0.09] focus:border-[#C89B3C]/65 rounded-sm py-2.5 pl-9 pr-3.5 text-sm text-white placeholder-slate-500 outline-none transition-colors disabled:opacity-50"
            />
          </div>
        </div>

        {state.status === 'error' && state.error && (
          <div className="flex items-center gap-2 text-rose-200 text-xs font-medium bg-rose-500/[0.08] border border-rose-500/20 rounded-sm p-3">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-[#C89B3C] hover:bg-[#D6AA4B] disabled:opacity-60 disabled:cursor-not-allowed text-[#090B10] font-display font-bold uppercase tracking-[0.07em] text-base py-2.5 px-4 rounded-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t.sendingBtn}
            </>
          ) : (
            t.sendBtn
          )}
        </button>
      </form>

      <p className="text-center text-xs text-slate-500">{t.passwordlessNote}</p>
    </div>
  );
}
