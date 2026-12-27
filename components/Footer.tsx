import Link from 'next/link';
import { Trophy } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-[#090B10] text-slate-400 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-slate-100 font-semibold tracking-tight hover:text-white transition-colors"
          >
            <span className="w-8 h-8 rounded-lg bg-[#141923] border border-[#C89B3C]/30 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-[#D4AF5A]" />
            </span>
            <span>SoloQ Race</span>
          </Link>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium">
            <Link href="/" className="hover:text-white transition-colors">
              Inicio
            </Link>
            <Link href="/lobbies" className="hover:text-white transition-colors">
              Salas
            </Link>
            <Link href="/terms" className="hover:text-[#D4AF5A] transition-colors">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-[#D4AF5A] transition-colors">
              Privacy Policy
            </Link>
          </nav>
        </div>

        <div className="border-t border-white/[0.05] pt-5 space-y-2 text-center sm:text-left">
          <p className="text-[11px] leading-relaxed text-slate-500">
            SoloQ Race isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games or
            anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated
            properties are trademarks or registered trademarks of Riot Games, Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
