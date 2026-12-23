import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Shield, Database, Cookie, Lock, Trash2 } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — Fantasy League',
  description:
    'Política de privacidad de Fantasy League: cómo recopilamos, utilizamos y protegemos correos de autenticación, Riot IDs y datos públicos de partidas.',
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-950 relative overflow-hidden py-14 px-4 sm:px-6">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[420px] opacity-15 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/30 to-transparent blur-3xl rounded-full" />
      </div>

      <div className="relative z-10 max-w-3xl mx-auto space-y-8">
        <div className="flex justify-start">
          <Link
            href="/"
            className="group inline-flex items-center gap-2 text-slate-400 hover:text-white font-bold text-sm bg-slate-900/60 hover:bg-slate-900 border border-slate-800 hover:border-slate-700/80 px-4 py-2.5 rounded-xl transition-all duration-300 backdrop-blur-sm"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            Volver al Inicio
          </Link>
        </div>

        <header className="space-y-3 border-b border-slate-800/80 pb-6">
          <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
            <Shield className="w-3.5 h-3.5" />
            Legal / Privacy Policy
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            Política de Privacidad (Privacy Policy)
          </h1>
          <p className="text-sm text-slate-400">
            Última actualización: Diciembre 2026 · Fantasy League (LoL Standings &amp; LP Tracker)
          </p>
        </header>

        <div className="space-y-6 text-slate-300 text-sm leading-relaxed">
          <section className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-cyan-400" />
              1. Información que Recopilamos
            </h2>
            <p>
              Fantasy League recopila únicamente la información mínima necesaria para operar salas competitivas de
              League of Legends:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-slate-300">
              <li>
                <strong>Datos públicos de Riot Games:</strong> Riot IDs (<code className="text-emerald-300">GameName#TAG</code>),
                PUUID, icono de perfil, clasificación pública de SoloQ (tier, división, LP, victorias y derrotas) y
                estadísticas públicas de partidas recientes (campeón, KDA, CS, objetos y duración) obtenidas mediante la
                API oficial de Riot Games.
              </li>
              <li>
                <strong>Datos de autenticación (opcionales):</strong> Si decides crear o administrar salas, solicitamos
                únicamente tu dirección de correo electrónico para enviarte un <strong>Magic Link</strong> (enlace de
                inicio de sesión sin contraseña) gestionado mediante Supabase Auth. No almacenamos contraseñas ni
                solicitamos credenciales de tu cuenta de Riot Games.
              </li>
            </ul>
            <p className="text-slate-400">
              <em>
                Summary (EN): We only process public Riot Games gameplay data (Riot IDs, PUUID, SoloQ rank snapshots,
                and public match stats) and, optionally, your email address for passwordless Magic Link authentication
                via Supabase Auth. We never request or store Riot Games passwords.
              </em>
            </p>
          </section>

          <section className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-400" />
              2. Finalidad del Uso de Datos
            </h2>
            <p>Utilizamos los datos recopilados exclusivamente para:</p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>Mostrar rankings públicos, diferencias de LP y gráficos históricos de ELO en las salas.</li>
              <li>Presentar resúmenes de partidas recientes y promedios de rendimiento (KDA, CS/min, winrate).</li>
              <li>
                Verificar la propiedad de las salas creadas y restringir acciones administrativas (editar, borrar,
                añadir invocadores o refrescar estadísticas) únicamente a su creador autenticado.
              </li>
              <li>Respetar los límites de tasa (rate limits) de Riot Games mediante almacenamiento en caché de snapshots.</li>
            </ul>
            <p className="text-slate-400">
              No vendemos, alquilamos ni compartimos tu correo electrónico con anunciantes ni terceros con fines
              comerciales.
            </p>
          </section>

          <section className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white">3. Proveedores de Infraestructura y Terceros</h2>
            <p>Para operar el servicio de manera segura, Fantasy League se integra con:</p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>
                <strong>Riot Games API &amp; Data Dragon:</strong> Fuente oficial de datos públicos de cuentas,
                clasificación, partidas e íconos del juego.
              </li>
              <li>
                <strong>Supabase (PostgreSQL &amp; Auth):</strong> Almacenamiento de salas, snapshots de LP y gestión
                de autenticación por Magic Link con políticas Row Level Security (RLS).
              </li>
              <li>
                <strong>Vercel:</strong> Infraestructura de alojamiento y entrega del aplicativo web.
              </li>
            </ul>
          </section>

          <section className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Cookie className="w-5 h-5 text-amber-400" />
              4. Cookies y Almacenamiento Local
            </h2>
            <p>
              Utilizamos únicamente <strong>cookies técnicas estrictamente necesarias</strong> generadas por Supabase
              SSR para mantener tu sesión autenticada cuando inicias sesión mediante Magic Link. No empleamos cookies de
              publicidad ni rastreadores invasivos de terceros.
            </p>
          </section>

          <section className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-400" />
              5. Retención y Eliminación de Datos
            </h2>
            <p>
              Los creadores pueden eliminar sus salas directamente desde los controles de administración, lo que borra
              el registro de la sala y su historial asociado. Si deseas solicitar la eliminación de tu cuenta de
              autenticación o de un Riot ID registrado en la plataforma, puedes comunicarte con los administradores del
              proyecto y procesaremos tu solicitud a la brevedad.
            </p>
          </section>

          <section className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white">6. Aviso Legal de Riot Games</h2>
            <p className="text-slate-300">
              Fantasy League isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views or opinions of Riot
              Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all
              associated properties are trademarks or registered trademarks of Riot Games, Inc.
            </p>
            <p className="text-slate-400 text-xs pt-1">
              Consulta también nuestros{' '}
              <Link href="/terms" className="text-emerald-400 hover:text-emerald-300 underline underline-offset-4">
                Términos de Servicio
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
