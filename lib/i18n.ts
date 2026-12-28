export type Locale = 'es' | 'en';

export const LANG_COOKIE_NAME = 'sr_lang';

export function normalizeLocale(input: string | null | undefined): Locale | null {
  if (!input) return null;
  const clean = input.trim().toLowerCase();
  if (clean === 'en' || clean.startsWith('en-')) return 'en';
  if (clean === 'es' || clean.startsWith('es-')) return 'es';
  return null;
}

/**
 * Resolves locale from explicit `sr_lang` cookie first, falling back to `Accept-Language`
 * so English-speaking visitors (including Riot DevRel reviewers) get EN automatically.
 */
export function resolveLocale(
  cookieValue: string | null | undefined,
  acceptLanguage: string | null | undefined,
): Locale {
  const fromCookie = normalizeLocale(cookieValue);
  if (fromCookie) return fromCookie;

  if (acceptLanguage) {
    const parts = acceptLanguage
      .split(',')
      .map((item) => {
        const [tagPart, qPart] = item.trim().split(';');
        const q = qPart?.trim().startsWith('q=') ? Number(qPart.trim().slice(2)) : 1;
        return { tag: (tagPart || '').trim().toLowerCase(), q: Number.isFinite(q) ? q : 0 };
      })
      .sort((a, b) => b.q - a.q);

    for (const entry of parts) {
      const matched = normalizeLocale(entry.tag);
      if (matched) return matched;
    }
  }

  return 'es';
}

export const DICTIONARY = {
  es: {
    nav: {
      explore: 'Explorar',
      create: 'Crear sala',
      createShort: 'Crear',
      signIn: 'Entrar',
      signOut: 'Salir',
      signOutFull: 'Cerrar sesión',
      openMenu: 'Abrir menú de navegación',
      closeMenu: 'Cerrar menú de navegación',
    },
    home: {
      title: 'Carreras de SoloQ',
      subtitle: 'Sigue el LP, rachas e historial de tu grupo.',
      activeRoomsSingular: 'sala activa',
      activeRoomsPlural: 'salas activas',
      publicRoomsTitle: 'Salas públicas',
      publicRoomsSubtitle: 'Explora rankings, curvas de LP e historiales SoloQ.',
    },
    lobby: {
      scoringLp: 'Carrera por Subida de LP',
      scoringElo: 'Carrera por Mayor ELO',
      endsIn: 'Termina en',
      days: 'días',
      finished: 'Finalizada',
      views: 'visitas',
      rankingTitle: 'Ranking General',
      rankingSubtitle: 'Clasificación en caché · Haz clic en cualquier invocador para ver historial y gráfico individual de LP.',
      cooldownLabel: 'Cooldown:',
      refresh: 'Actualizar',
      refreshing: 'Actualizando...',
      addSummoner: 'Añadir invocador',
      add: 'Añadir',
      removePlayerConfirm: '¿Retirar a este jugador de la sala? Su progreso base se conserva si vuelve a entrar.',
      privateTitle: 'Sala privada',
      privateDesc: 'Esta carrera es privada. Ingresa el código de invitación para unirte o ver el marcador.',
      inviteCodePlaceholder: 'Código de invitación (ej. soloq26x)',
      unlockSpectator: 'Ver marcador',
      backHome: 'Volver a explorar',
    },
    create: {
      back: 'Volver a explorar',
      title: 'Crear sala',
      subtitle: 'Define nombre, criterio, duración y participantes para empezar a seguir el LP.',
      nameLabel: 'Nombre de la sala',
      namePlaceholder: 'Ej: SoloQ Split de Verano',
      scoringLabel: 'Criterio del #1',
      scoringLp: 'Mayor subida de LP',
      scoringElo: 'Mayor ELO',
      visibilityLabel: 'Visibilidad',
      visPublic: 'Pública',
      visUnlisted: 'Solo enlace',
      visPrivate: 'Privada',
      durationLabel: 'Duración',
      days7: '7 días',
      days14: '14 días',
      days30: '30 días',
      custom: 'Personalizado',
      today: 'Hoy',
      start: 'Inicio',
      end: 'Fin',
      participantsLabel: 'Participantes',
      maxCap: 'Cupo máx.',
      summonerPlaceholder: 'Invocador',
      tagPlaceholder: 'TAG',
      add: 'Añadir',
      helperNote: 'Empieza con al menos 1 jugador; podrás añadir más después y mezclar servidores libremente.',
      bulkToggleOpen: 'Pegar varios a la vez',
      bulkToggleClose: 'Ocultar pegado múltiple',
      bulkImport: 'Importar lista',
      cancel: 'Cancelar',
      submit: 'Crear sala',
      submitting: 'Creando sala...',
    },
    join: {
      eyebrow: 'Invitación a sala',
      titlePrefix: 'Únete a',
      slots: 'cupos',
      daysLeft: 'días restantes',
      finished: 'Finalizada',
      invitesPaused: 'El creador pausó temporalmente las nuevas inscripciones en esta sala.',
      roomFull: 'Esta sala alcanzó su límite máximo de participantes.',
      joinBtn: 'Unirme a la carrera',
      joiningBtn: 'Validando cuenta...',
      spectateOnly: 'Solo ver marcador',
      spectating: 'Abriendo marcador...',
      demoNote: 'Las salas públicas de exhibición son de solo lectura; puedes explorar el marcador completo.',
      invalidTitle: 'Enlace de invitación no válido',
      invalidDesc: 'El código expiró, fue regenerado por el creador o no existe.',
    },
    chart: {
      title: 'Progreso',
      compressedNote: 'Tramos vacíos comprimidos',
      modeDelta: 'LP Ganados',
      modeWl: 'Balance W/L',
      modeElo: 'ELO Real',
      rangeAll: 'Todo',
      readoutPoint: 'Lectura en punto',
      readoutLatest: 'Último registro',
      focusing: 'Enfocando:',
      hint: 'Pasa el cursor por un jugador para resaltar · Clic para mostrar u ocultar',
      allPlayers: 'Todos',
    },
  },
  en: {
    nav: {
      explore: 'Explore',
      create: 'Create room',
      createShort: 'Create',
      signIn: 'Sign in',
      signOut: 'Sign out',
      signOutFull: 'Sign out',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
    },
    home: {
      title: 'SoloQ Races',
      subtitle: 'Track LP gains, win streaks, and match history with your squad.',
      activeRoomsSingular: 'active room',
      activeRoomsPlural: 'active rooms',
      publicRoomsTitle: 'Public rooms',
      publicRoomsSubtitle: 'Browse leaderboards, LP curves, and SoloQ match histories.',
    },
    lobby: {
      scoringLp: 'Ranked by LP Gained',
      scoringElo: 'Ranked by Highest ELO',
      endsIn: 'Ends in',
      days: 'days',
      finished: 'Finished',
      views: 'views',
      rankingTitle: 'Leaderboard',
      rankingSubtitle: 'Cached standings · Click any summoner to expand their LP chart and recent games.',
      cooldownLabel: 'Cooldown:',
      refresh: 'Refresh',
      refreshing: 'Refreshing...',
      addSummoner: 'Add summoner',
      add: 'Add',
      removePlayerConfirm: 'Remove this player from the race? Their original baseline is preserved if they rejoin.',
      privateTitle: 'Private room',
      privateDesc: 'This race is private. Enter the invite code to join or view the leaderboard.',
      inviteCodePlaceholder: 'Invite code (e.g. soloq26x)',
      unlockSpectator: 'View standings',
      backHome: 'Back to explore',
    },
    create: {
      back: 'Back to explore',
      title: 'Create room',
      subtitle: 'Set a name, scoring rule, duration, and players to start tracking LP.',
      nameLabel: 'Room name',
      namePlaceholder: 'e.g. Summer SoloQ Race',
      scoringLabel: '#1 Ranking rule',
      scoringLp: 'Most LP Gained',
      scoringElo: 'Highest ELO',
      visibilityLabel: 'Visibility',
      visPublic: 'Public',
      visUnlisted: 'Unlisted link',
      visPrivate: 'Private',
      durationLabel: 'Duration',
      days7: '7 days',
      days14: '14 days',
      days30: '30 days',
      custom: 'Custom',
      today: 'Today',
      start: 'Start',
      end: 'End',
      participantsLabel: 'Participants',
      maxCap: 'Max slots',
      summonerPlaceholder: 'Summoner',
      tagPlaceholder: 'TAG',
      add: 'Add',
      helperNote: 'Start with at least 1 player; you can add more later and mix regions freely.',
      bulkToggleOpen: 'Paste multiple at once',
      bulkToggleClose: 'Hide bulk paste',
      bulkImport: 'Import list',
      cancel: 'Cancel',
      submit: 'Create room',
      submitting: 'Creating room...',
    },
    join: {
      eyebrow: 'Room invite',
      titlePrefix: 'Join',
      slots: 'slots',
      daysLeft: 'days left',
      finished: 'Finished',
      invitesPaused: 'The room owner has temporarily paused new sign-ups.',
      roomFull: 'This room has reached its maximum player limit.',
      joinBtn: 'Join the race',
      joiningBtn: 'Verifying account...',
      spectateOnly: 'View standings only',
      spectating: 'Opening standings...',
      demoNote: 'Showcase rooms are read-only; you can explore the full standings right away.',
      invalidTitle: 'Invalid invite link',
      invalidDesc: 'This invite code expired, was regenerated by the owner, or does not exist.',
    },
    chart: {
      title: 'Progress',
      compressedNote: 'Empty gaps compressed',
      modeDelta: 'LP Gained',
      modeWl: 'W/L Net',
      modeElo: 'Real ELO',
      rangeAll: 'All',
      readoutPoint: 'Selected point',
      readoutLatest: 'Latest snapshot',
      focusing: 'Focusing:',
      hint: 'Hover a player chip to highlight · Click to show or hide',
      allPlayers: 'All',
    },
  },
} as const;

export function getDict(locale: Locale) {
  return DICTIONARY[locale];
}
