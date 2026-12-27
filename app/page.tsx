import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  Globe,
  Layers,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import CreateLobbyForm from '@/components/CreateLobbyForm';
import HeroLeaguePreview from '@/components/HeroLeaguePreview';
import RecentLobbies from '@/components/RecentLobbies';
import { getLobbyPlayers, getRecentLobbies } from '@/app/actions/lobby-actions';
import {
  DEMO_SHOWCASE_LOBBY_ID,
  getDemoLobbyById,
  getDemoLobbyPlayers,
  type DemoLeaderboardPlayer,
} from '@/lib/demo-data';

export const dynamic = 'force-dynamic';

function getRemainingDays(endDateIso: string | undefined): number {
  if (!endDateIso) return 14;
  const endMs = new Date(endDateIso).getTime();
  const nowMs = new Date().getTime();
  return Math.max(0, Math.ceil((endMs - nowMs) / (1000 * 60 * 60 * 24)));
}

export default async function Home() {
  const recentLobbies = await getRecentLobbies();
  const featuredLobby = recentLobbies[0] ?? getDemoLobbyById(DEMO_SHOWCASE_LOBBY_ID);
  const featuredLobbyId = featuredLobby?.id ?? DEMO_SHOWCASE_LOBBY_ID;

  // Read cached/demo players for the hero preview (zero Riot API calls on page load)
  let previewPlayers: DemoLeaderboardPlayer[] = [];
  let previewLobbyId = featuredLobbyId;
  let previewLobbyName = featuredLobby?.name ?? 'SoloQ Challenge 2026 — Demo Pública';
  let previewEndDate = featuredLobby?.end_date;

  try {
    const loaded = await getLobbyPlayers(featuredLobbyId);
    if (loaded.length > 0) {
      previewPlayers = loaded.map((p) => ({
        ...p,
        profile_icon_id: p.profile_icon_id ?? 29,
      }));
    }
  } catch {
    // Fallback to showcase demo roster if live lobby read fails
  }

  if (previewPlayers.length === 0) {
    const demoLobby = getDemoLobbyById(DEMO_SHOWCASE_LOBBY_ID);
    previewLobbyId = DEMO_SHOWCASE_LOBBY_ID;
    previewLobbyName = demoLobby?.name ?? 'SoloQ Challenge 2026 — Demo Pública';
    previewEndDate = demoLobby?.end_date ?? previewEndDate;
    previewPlayers = getDemoLobbyPlayers(DEMO_SHOWCASE_LOBBY_ID);
  }

  const remainingDays = getRemainingDays(previewEndDate);

  return (
    <main className="min-h-screen bg-[#090B10] text-slate-100 relative overflow-x-clip">
      {/* Subtle architectural esports backdrop (low contrast, zero neon glare) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(200,155,60,0.10),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-[0.18] [background-image:linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:linear-gradient(to_bottom,black_20%,transparent_100%)]"
      />

      {/* Minimal Top Navigation Bar */}
      <div className="relative z-10 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 pr-36 sm:pr-44">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <span className="w-8 h-8 rounded-lg bg-[#141923] border border-[#C89B3C]/35 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-[#D4AF5A]" />
            </span>
            <span className="font-semibold tracking-tight text-slate-100 group-hover:text-white transition-colors">
              SoloQ Race
            </span>
          </Link>

          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-400">
            <a href="#how-it-works" className="hover:text-slate-100 transition-colors">
              Cómo funciona
            </a>
            <a href="#create-lobby" className="hover:text-slate-100 transition-colors">
              Crear sala
            </a>
            <a href="#recent-lobbies" className="hover:text-slate-100 transition-colors">
              Salas activas
            </a>
            <Link href="/lobbies" className="hover:text-slate-100 transition-colors">
              Directorio
            </Link>
          </nav>
        </div>
      </div>

      {/* SECTION 1: Modern Split Esports Hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left: Clean Editorial Hierarchy */}
          <div className="lg:col-span-6 space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/[0.03] border border-white/[0.08] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C89B3C]" />
              League of Legends · SoloQ Standings
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-[-0.03em] leading-[1.08] text-white">
                Compite por cada LP{' '}
                <span className="text-[#D4AF5A]">con tu propio grupo.</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-400 leading-relaxed max-w-xl">
                Arma una sala privada con los Riot IDs de tus amigos, fija las fechas del reto y sigue en un solo
                tablero quién sube más ELO, su curva histórica y sus últimas partidas.
              </p>
            </div>

            {/* Clean Primary / Secondary Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <Link
                href={`/lobbies/${previewLobbyId}`}
                className="inline-flex items-center justify-center gap-2 bg-[#C89B3C] hover:bg-[#D6AA4B] text-[#090B10] font-semibold text-sm px-6 py-3.5 rounded-xl transition-colors"
              >
                Explorar sala pública
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#create-lobby"
                className="inline-flex items-center justify-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.10] text-slate-200 font-medium text-sm px-6 py-3.5 rounded-xl transition-colors"
              >
                Crear nueva sala
              </a>
            </div>

            {/* Subtle Metadata Strip */}
            <div className="pt-4 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="flex items-center gap-2.5 text-slate-400">
                <ShieldCheck className="w-4 h-4 text-[#C89B3C] shrink-0" />
                <span>API oficial de Riot Games</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-400">
                <Users className="w-4 h-4 text-[#C89B3C] shrink-0" />
                <span>Sin registro para explorar</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-400">
                <Globe className="w-4 h-4 text-[#C89B3C] shrink-0" />
                <span>LAS · NA · EUW · KR · BR</span>
              </div>
            </div>
          </div>

          {/* Right: Live League Preview */}
          <div className="lg:col-span-6">
            <HeroLeaguePreview
              lobbyId={previewLobbyId}
              lobbyName={previewLobbyName}
              remainingDays={remainingDays}
              players={previewPlayers}
              isDemo={previewLobbyId.startsWith('demo-')}
            />
          </div>
        </div>
      </section>

      {/* SECTION 2: Clear Walkthrough of How the League & Draft Work */}
      <section
        id="how-it-works"
        className="relative z-10 border-t border-white/[0.06] bg-[#0B0E14]/70 py-20 sm:py-24 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4AF5A]">
              Cómo funciona la liga
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Del draft de invocadores al podio final en tres pasos
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              100% gratuito, sin apuestas ni mecánicas complicadas: solo competencia sana de SoloQ con datos claros,
              reglas transparentes y actualización controlada.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 01 */}
            <article className="rounded-2xl bg-[#10141D] border border-white/[0.07] p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-[#D4AF5A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-2.5 py-1 rounded-md">
                    01 · DRAFT
                  </span>
                  <Swords className="w-4 h-4 text-slate-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-white">Arma tu sala y roster</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Define la duración del desafío, el límite de participantes y añade los Riot IDs públicos de cada
                    jugador sin pedir contraseñas.
                  </p>
                </div>
              </div>

              {/* Mini draft preview */}
              <div className="rounded-xl bg-[#0A0D13] border border-white/[0.06] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Participantes</span>
                  <span className="tabular-nums text-slate-400">8 / 10 cupos</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['KestrelMid#LAS', 'ValkyrieADC#NA1', 'ShadowStep#KR1'].map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] font-medium text-slate-300 bg-white/[0.04] border border-white/[0.07] px-2 py-0.5 rounded-md"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </article>

            {/* Step 02 */}
            <article className="rounded-2xl bg-[#10141D] border border-white/[0.07] p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-[#D4AF5A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-2.5 py-1 rounded-md">
                    02 · BASELINE
                  </span>
                  <Clock className="w-4 h-4 text-slate-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-white">ELO inicial y snapshots</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Al inscribir cada cuenta se registra su rango inicial como referencia permanente. Los datos se
                    almacenan en caché para cargas instantáneas.
                  </p>
                </div>
              </div>

              {/* Mini baseline preview */}
              <div className="rounded-xl bg-[#0A0D13] border border-white/[0.06] p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Inicio</span>
                  <span className="font-medium text-slate-300 tabular-nums">Diamante II · 42 LP</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Actual</span>
                  <span className="font-semibold text-emerald-300 tabular-nums">Master · 118 LP (+276)</span>
                </div>
              </div>
            </article>

            {/* Step 03 */}
            <article className="rounded-2xl bg-[#10141D] border border-white/[0.07] p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-[#D4AF5A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-2.5 py-1 rounded-md">
                    03 · STANDINGS
                  </span>
                  <Layers className="w-4 h-4 text-slate-500" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-white">Gráficos e historial SoloQ</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Filtra la tabla por liga o ventana de días, detecta rachas activas y expande cualquier jugador para
                    inspeccionar KDA, CS e ítems recientes.
                  </p>
                </div>
              </div>

              {/* Mini match preview */}
              <div className="rounded-xl bg-[#0A0D13] border border-white/[0.06] p-3.5 flex items-center justify-between text-xs tabular-nums">
                <div>
                  <span className="font-semibold text-emerald-300">Victoria</span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="text-slate-200 font-medium">Ahri</span>
                </div>
                <div className="text-slate-300 font-medium">
                  9 / <span className="text-rose-400">2</span> / 7{' '}
                  <span className="text-slate-500 ml-1">8.1 CS/m</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* SECTION 3: Create Lobby */}
      <section
        id="create-lobby"
        className="relative z-10 border-t border-white/[0.06] py-20 sm:py-24 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-6 lg:pt-4">
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4AF5A]">
                  Organiza tu competencia
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Crea una sala en menos de un minuto
                </h2>
                <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                  Solo necesitas un correo con Magic Link para administrar tu sala. Todos los demás participantes y
                  espectadores pueden consultar el ranking con el enlace público.
                </p>
              </div>

              <ul className="space-y-3.5 pt-2 text-sm text-slate-300">
                {[
                  'Reglas personalizables: duración, cupo máximo y filtro Unranked.',
                  'Soporte automático de regiones (LAS, LAN, NA, BR, EUW, KR y más).',
                  'Protección de cuota con caché en base de datos y cooldown por sala.',
                  'Control exclusivo del creador para editar fechas o refrescar datos.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 w-5 h-5 rounded-md bg-[#C89B3C]/10 border border-[#C89B3C]/25 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 text-[#D4AF5A]" />
                    </span>
                    <span className="text-slate-300 leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-7">
              <CreateLobbyForm />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Active Public Lobbies */}
      <section
        id="recent-lobbies"
        className="relative z-10 border-t border-white/[0.06] bg-[#0B0E14]/70 py-20 sm:py-24 scroll-mt-16"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <RecentLobbies lobbies={recentLobbies} title="Salas activas" />

          <div className="pt-2 flex justify-center sm:justify-start">
            <Link
              href="/lobbies"
              className="inline-flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-slate-200 hover:text-white font-medium text-sm py-3 px-5 rounded-xl transition-colors"
            >
              Ver directorio completo de salas
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
