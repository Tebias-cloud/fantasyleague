import type { RiotPlatform } from '@/lib/riot-regions';

export type LobbySortOrder = 'views' | 'recent' | 'players';

export interface LobbyLeaderPreview {
  game_name: string;
  tag_line: string;
  tier: string;
  division: string;
  lp: number;
  delta: number;
}

export interface LobbyDirectoryItem {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  active: boolean;
  views_count: number;
  player_count: number;
  leader: LobbyLeaderPreview | null;
  platforms: RiotPlatform[];
  participant_names: string[];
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

export function formatCompactLeaderRank(leader: LobbyLeaderPreview): string {
  const tier = (leader.tier || 'UNRANKED').toUpperCase();
  if (tier === 'UNRANKED') return 'Unranked';
  if (tier === 'CHALLENGER') return `Chall · ${leader.lp} LP`;
  if (tier === 'GRANDMASTER') return `GM · ${leader.lp} LP`;
  if (tier === 'MASTER') return `Master · ${leader.lp} LP`;

  const labels: Record<string, string> = {
    DIAMOND: 'Diamante',
    EMERALD: 'Esmeralda',
    PLATINUM: 'Platino',
    GOLD: 'Oro',
    SILVER: 'Plata',
    BRONZE: 'Bronce',
    IRON: 'Hierro',
  };

  const name = labels[tier] ?? tier;
  return `${name} ${leader.division}`.trim();
}
