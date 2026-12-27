import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, FileText, ShieldCheck, Scale, AlertCircle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service — SoloQ Race',
  description:
    'Términos de servicio y condiciones de uso de SoloQ Race, incluyendo el uso de Riot IDs, datos públicos de League of Legends y autenticación.',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#090B10] relative overflow-hidden py-14 px-4 sm:px-6">
      <div className="relative z-10 max-w-3xl mx-auto space-y-8">
        <div className="flex justify-start">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 text-slate-400 hover:text-white font-semibold text-sm bg-[#10141D] hover:bg-[#141923] border border-white/[0.08] hover:border-white/[0.15] px-4 py-2.5 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            Volver al Inicio
          </Link>
        </div>

        <header className="space-y-3 border-b border-white/[0.08] pb-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#D4AF5A] bg-[#C89B3C]/10 border border-[#C89B3C]/25 px-3 py-1 rounded-full">
            <FileText className="w-3.5 h-3.5" />
            Legal / Terms of Service
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight">
            Términos de Servicio (Terms of Service)
          </h1>
          <p className="text-sm text-slate-400">
            Última actualización: Diciembre 2026 · SoloQ Race (League of Legends SoloQ Standings &amp; LP Tracker)
          </p>
        </header>

        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">
          <section className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#D4AF5A]" />
              1. Descripción del Servicio y Aceptación
            </h2>
            <p>
              <strong>SoloQ Race</strong> es una aplicación comunitaria <strong>100% gratuita</strong> de seguimiento de
              clasificación (SoloQ LP, balance W/L, winrate y estadísticas públicas de partidas) para jugadores de
              League of Legends. Al acceder o utilizar este sitio web, aceptas cumplir con estos Términos de Servicio y
              con nuestra{' '}
              <Link href="/privacy" className="text-[#D4AF5A] hover:text-[#E5C67A] underline underline-offset-4">
                Política de Privacidad
              </Link>
              .
            </p>
            <p className="text-slate-400">
              <em>
                Summary (EN): SoloQ Race is a 100% free community League of Legends SoloQ leaderboard and LP progress
                tracker. By using this site, you agree to these Terms and our Privacy Policy.
              </em>
            </p>
          </section>

          <section className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white">
              2. Uso de Riot IDs y Datos Públicos de Partidas
            </h2>
            <p>
              Para crear y actualizar salas competitivas, los usuarios proporcionan únicamente{' '}
              <strong>Riot IDs públicos</strong> (en formato <code className="text-[#D4AF5A]">GameName#TAG</code>).
              SoloQ Race consulta exclusivamente endpoints públicos y oficiales de la{' '}
              <strong>Riot Games API</strong> (Account-V1, Summoner-V4, League-V4 y Match-V5) para mostrar:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>Identificador de cuenta público (Riot ID, icono de perfil y PUUID interno para sincronización).</li>
              <li>Rango de SoloQ, división, League Points (LP), victorias, derrotas y evolución histórica de LP.</li>
              <li>Resumen público de partidas recientes (campeón, KDA, CS, objetos, duración y participantes).</li>
            </ul>
            <p className="text-slate-400">
              SoloQ Race <strong>nunca</strong> solicita contraseñas de Riot Games, tokens privados de cliente ni
              acceso a cuentas personales de League of Legends.
            </p>
          </section>

          <section className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-sky-400" />
              3. Autenticación y Responsabilidades del Usuario
            </h2>
            <p>
              Explorar salas públicas, consultar rankings, revisar gráficos de ELO y ver historiales de partidas es
              completamente abierto y <strong>no requiere iniciar sesión</strong>.
            </p>
            <p>
              Para crear, editar, actualizar o eliminar salas propias se utiliza autenticación sin contraseña mediante{' '}
              <strong>Magic Link</strong> (enlace de acceso enviado a tu correo electrónico a través de Supabase Auth).
              Como creador de una sala, eres responsable de:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>Mantener seguro el acceso a tu correo electrónico y sesión activa.</li>
              <li>Usar nombres de sala respetuosos que no infrinjan normas comunitarias ni derechos de terceros.</li>
              <li>Respetar los cooldowns de actualización y no automatizar solicitudes contra la plataforma.</li>
            </ul>
          </section>

          <section className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white">
              4. Uso Prohibido y Cumplimiento con Políticas de Riot Games
            </h2>
            <p>
              De acuerdo con las políticas oficiales de Riot Games API, queda estrictamente prohibido utilizar SoloQ
              Race para:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>Apuestas, juegos de azar, sorteos con dinero real o cualquier forma de wagering comercial.</li>
              <li>Acoso, doxxing, discriminación o ataque dirigido hacia otros invocadores.</li>
              <li>Ingeniería inversa, scraping masivo o elusión de límites de tasa (rate limits) de la API.</li>
            </ul>
          </section>

          <section className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white">
              5. Modo Demostración y Disponibilidad del Servicio
            </h2>
            <p>
              El servicio es gratuito y se ofrece &ldquo;tal cual&rdquo; (&ldquo;as is&rdquo;) sin garantías de
              disponibilidad ininterrumpida. Cuando la clave de API de Riot Games no esté configurada, haya expirado o
              el modo de demostración esté activo, SoloQ Race puede mostrar datos simulados claramente identificados
              mediante un aviso visible en pantalla con fines de evaluación y demostración.
            </p>
          </section>

          <section className="bg-[#C89B3C]/[0.07] border border-[#C89B3C]/25 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-[#D4AF5A] flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-[#D4AF5A]" />
              6. Propiedad Intelectual y Descargo de Riot Games
            </h2>
            <p className="text-slate-200 font-medium">
              SoloQ Race isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot Games
              or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all
              associated properties are trademarks or registered trademarks of Riot Games, Inc.
            </p>
          </section>

          <section className="bg-[#10141D] border border-white/[0.07] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-semibold text-white">7. Cambios y Contacto</h2>
            <p>
              Podemos actualizar estos Términos cuando evolucionen las funcionalidades de la plataforma o los requisitos
              técnicos de Riot Games. Para solicitudes de soporte, eliminación de datos o consultas legales, puedes
              contactar al equipo administrador mediante el repositorio oficial del proyecto.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
