import type { RiotPlatform } from '@/lib/riot-regions';

export type LobbySortOrder = 'views' | 'recent' | 'players';
export type LobbyScoringMode = 'lp_delta' | 'absolute_elo';
export type LobbyVisibility = 'public' | 'unlisted' | 'private';

export const DEFAULT_SCORING_MODE: LobbyScoringMode = 'lp_delta';
export const DEFAULT_VISIBILITY: LobbyVisibility = 'public';

export function normalizeScoringMode(input: unknown): LobbyScoringMode {
  return input === 'absolute_elo' ? 'absolute_elo' : 'lp_delta';
}

export function normalizeVisibility(input: unknown): LobbyVisibility {
  if (input === 'unlisted' || input === 'private') return input;
  return 'public';
}

export interface RankablePlayer {
  current_absolute_lp: number;
  delta: number;
  winrate?: number;
}

/**
 * Single source of truth for leaderboard & lobby card ranking order.
 * - `lp_delta`: highest LP gained since joining (tie-break: absolute LP, winrate).
 * - `absolute_elo`: highest current SoloQ tier/LP (tie-break: LP delta, winrate).
 */
export function sortPlayersByScoringMode<T extends RankablePlayer>(
  players: readonly T[],
  scoringMode: LobbyScoringMode = DEFAULT_SCORING_MODE,
): T[] {
  return [...players].sort((a, b) => {
    if (scoringMode === 'absolute_elo') {
      if (b.current_absolute_lp !== a.current_absolute_lp) {
        return b.current_absolute_lp - a.current_absolute_lp;
      }
      if (b.delta !== a.delta) return b.delta - a.delta;
      return (b.winrate ?? 0) - (a.winrate ?? 0);
    }

    // Default: 'lp_delta'
    if (b.delta !== a.delta) return b.delta - a.delta;
    if (b.current_absolute_lp !== a.current_absolute_lp) {
      return b.current_absolute_lp - a.current_absolute_lp;
    }
    return (b.winrate ?? 0) - (a.winrate ?? 0);
  });
}

export interface LobbyLeaderPreview {
  game_name: string;
  tag_line: string;
  profile_icon_id: number;
  tier: string;
  division: string;
  lp: number;
  delta: number;
}

export interface LobbyTopPlayerPreview {
  game_name: string;
  tag_line?: string;
  profile_icon_id: number;
  tier: string;
  division?: string;
  lp?: number;
  delta: number;
  current_absolute_lp?: number;
}

export interface LobbyDirectoryItem {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  active: boolean;
  views_count: number;
  player_count: number;
  max_players: number;
  scoring_mode: LobbyScoringMode;
  visibility: LobbyVisibility;
  leader: LobbyLeaderPreview | null;
  top_players: LobbyTopPlayerPreview[];
  platforms: RiotPlatform[];
  participant_names: string[];
}

export interface GlobalClimberItem {
  game_name: string;
  tag_line: string;
  profile_icon_id: number;
  tier: string;
  division: string;
  lp: number;
  delta: number;
  lobby_id: string;
  lobby_name: string;
}

/**
 * Extracts the top LP climbers across active public lobbies for the Home Spotlight widget.
 */
export function getGlobalTopClimbers(
  lobbies: readonly LobbyDirectoryItem[],
  limit: number = 3,
): GlobalClimberItem[] {
  const candidates: GlobalClimberItem[] = [];
  const seenPlayers = new Set<string>();

  for (const lobby of lobbies) {
    for (const p of lobby.top_players) {
      const key = `${p.game_name.toLowerCase()}#${(p.tag_line || '').toLowerCase()}`;
      if (seenPlayers.has(key)) continue;
      seenPlayers.add(key);
      candidates.push({
        game_name: p.game_name,
        tag_line: p.tag_line || '',
        profile_icon_id: p.profile_icon_id,
        tier: p.tier,
        division: p.division || '',
        lp: p.lp ?? 0,
        delta: p.delta,
        lobby_id: lobby.id,
        lobby_name: lobby.name,
      });
    }
  }

  return candidates
    .sort((a, b) => b.delta - a.delta)
    .slice(0, limit);
}

export function filterAndSortLobbies(
  lobbies: LobbyDirectoryItem[],
  rawQuery: string,
  sortBy: LobbySortOrder = 'views',
): LobbyDirectoryItem[] {
  const query = rawQuery.trim().toLowerCase();

  const filtered = query
    ? lobbies.filter((lobby) => {
        if (lobby.name.toLowerCase().includes(query)) return true;
        return lobby.participant_names.some((participant) =>
          participant.toLowerCase().includes(query),
        );
      })
    : lobbies;

  return [...filtered].sort((a, b) => {
    if (sortBy === 'players') {
      if (b.player_count !== a.player_count) return b.player_count - a.player_count;
      return b.views_count - a.views_count;
    }

    if (sortBy === 'recent') {
      const timeDiff = new Date(b.start_date).getTime() - new Date(a.start_date).getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.views_count - a.views_count;
    }

    // Default: 'views' (Más visitadas)
    if (b.views_count !== a.views_count) return b.views_count - a.views_count;
    return new Date(b.start_date).getTime() - new Date(a.start_date).getTime();
  });
}

export function formatCompactViews(count: number): string {
  const safe = Math.max(0, Math.round(count || 0));
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (safe >= 1_000) {
    return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(safe);
}

export function formatCompactRank(
  tierInput: string | undefined,
  division: string | undefined,
  lp: number | undefined,
  lang: 'es' | 'en' = 'es',
): string {
  const tier = (tierInput || 'UNRANKED').toUpperCase();
  const safeLp = Math.round(lp ?? 0);
  if (tier === 'UNRANKED') return 'Unranked';
  if (tier === 'CHALLENGER') return `Challenger · ${safeLp} LP`;
  if (tier === 'GRANDMASTER') return `Grandmaster · ${safeLp} LP`;
  if (tier === 'MASTER') return `Master · ${safeLp} LP`;

  const labelsEs: Record<string, string> = {
    DIAMOND: 'Diamante',
    EMERALD: 'Esmeralda',
    PLATINUM: 'Platino',
    GOLD: 'Oro',
    SILVER: 'Plata',
    BRONZE: 'Bronce',
    IRON: 'Hierro',
  };

  const labelsEn: Record<string, string> = {
    DIAMOND: 'Diamond',
    EMERALD: 'Emerald',
    PLATINUM: 'Platinum',
    GOLD: 'Gold',
    SILVER: 'Silver',
    BRONZE: 'Bronze',
    IRON: 'Iron',
  };

  const labels = lang === 'en' ? labelsEn : labelsEs;
  const name = labels[tier] ?? tier;
  return `${name} ${division || ''}`.trim();
}

export function formatCompactLeaderRank(
  leader: Pick<LobbyLeaderPreview, 'tier' | 'division' | 'lp'>,
  lang: 'es' | 'en' = 'es',
): string {
  return formatCompactRank(leader.tier, leader.division, leader.lp, lang);
}

export function getTierDotColor(tierInput: string | undefined): string {
  switch ((tierInput || '').toUpperCase()) {
    case 'CHALLENGER':
      return '#F4D06F';
    case 'GRANDMASTER':
      return '#F87171';
    case 'MASTER':
      return '#C084FC';
    case 'DIAMOND':
      return '#60A5FA';
    case 'EMERALD':
      return '#34D399';
    case 'PLATINUM':
      return '#2DD4BF';
    case 'GOLD':
      return '#D4AF5A';
    case 'SILVER':
      return '#94A3B8';
    case 'BRONZE':
      return '#CD7F32';
    case 'IRON':
      return '#78716C';
    default:
      return '#64748B';
  }
}

export interface DiscordSummaryInput {
  lobbyName: string;
  scoringMode: LobbyScoringMode;
  remainingDays: number;
  players: Array<{
    game_name: string;
    tier: string;
    division: string;
    lp: number;
    delta: number;
    current_absolute_lp: number;
    winrate?: number;
  }>;
  lobbyUrl: string;
  lang?: 'es' | 'en';
}

export function buildDiscordSummaryText({
  lobbyName,
  scoringMode,
  remainingDays,
  players,
  lobbyUrl,
  lang = 'es',
}: DiscordSummaryInput): string {
  const ordered = sortPlayersByScoringMode(players, scoringMode).slice(0, 5);
  const medals = ['1.', '2.', '3.', '4.', '5.'];

  const statusText =
    remainingDays > 0
      ? lang === 'en'
        ? `${remainingDays}d left`
        : `${remainingDays}d restantes`
      : lang === 'en'
        ? 'Finished'
        : 'Finalizada';

  const modeLabel =
    scoringMode === 'absolute_elo'
      ? lang === 'en'
        ? 'Highest Rank'
        : 'Mayor Rango'
      : lang === 'en'
        ? 'LP Gained'
        : 'Subida de LP';

  const lines = [
    `**${lobbyName}** (${statusText} · ${modeLabel})`,
    ...ordered.map((p, idx) => {
      const signed = p.delta > 0 ? `+${p.delta} LP` : `${p.delta} LP`;
      const rank = formatCompactRank(p.tier, p.division, p.lp, lang);
      return `${medals[idx]} **${p.game_name}** — ${signed} (${rank})`;
    }),
    lobbyUrl,
  ];

  return lines.join('\n');
}
