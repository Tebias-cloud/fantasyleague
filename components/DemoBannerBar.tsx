import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import type { DemoModeReason } from '@/lib/demo-mode';
import { DEMO_SHOWCASE_LOBBY_ID } from '@/lib/demo-data';

function getReasonDescription(reason: DemoModeReason): string {
  switch (reason) {
    case 'explicit_demo_mode':
      return 'Modo demostración activo — mostrando datos curados y simulados de League of Legends.';
    case 'invalid_api_key':
      return 'Modo demostración automático — la API Key de Riot expiró o no tiene permisos; mostrando datos de ejemplo.';
    case 'missing_api_key':
      return 'Modo demostración automático — RIOT_API_KEY no configurada; mostrando datos de demostración.';
    case 'missing_supabase':
      return 'Modo demostración automático — mostrando salas públicas de ejemplo sin base de datos externa.';
    case 'demo_lobby':
      return 'Estás explorando una sala pública de demostración con datos curados de League of Legends.';
    default:
      return 'Mostrando datos de demostración de League of Legends.';
  }
}

interface DemoBannerBarProps {
  reason: DemoModeReason;
  showShowcaseLink?: boolean;
  compact?: boolean;
}

export function DemoBannerBar({
  reason,
  showShowcaseLink = true,
  compact = false,
}: DemoBannerBarProps) {
  return (
    <div
      role="status"
      className={
        compact
          ? 'bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-2.5 text-amber-200/90 text-xs flex flex-wrap items-center justify-between gap-2'
          : 'w-full bg-amber-500/10 border-b border-amber-500/20 text-amber-200/90 text-xs py-2.5 pl-4 pr-36 sm:pr-44'
      }
    >
      <div className={compact ? 'flex flex-wrap items-center gap-x-3 gap-y-1' : 'max-w-7xl mx-auto flex flex-wrap items-center gap-x-3 gap-y-1'}>
        <span className="inline-flex items-center gap-1.5 font-bold text-amber-300 uppercase tracking-wider text-[10px] bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
          <Sparkles className="w-3 h-3" />
          Demo
        </span>
        <span className="text-amber-100/90 font-medium">{getReasonDescription(reason)}</span>
        {showShowcaseLink && (
          <Link
            href={`/lobbies/${DEMO_SHOWCASE_LOBBY_ID}`}
            className="text-emerald-300 hover:text-emerald-200 underline underline-offset-4 font-semibold transition-colors"
          >
            Ver sala pública completa →
          </Link>
        )}
      </div>
    </div>
  );
}
