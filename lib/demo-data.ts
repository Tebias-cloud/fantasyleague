import {
  createSeededRandom,
  generateDeterministicHistory,
  getTierFromAbsoluteLP,
  type DateSlot,
  type SimulatedHistoryPoint,
} from '@/lib/agent-simulator';
import type { LeagueInfo, MatchInfo, ParticipantMatchInfo } from '@/lib/riot-api';
import {
  DEFAULT_RIOT_PLATFORM,
  inferPlatformFromTag,
  normalizePlatform,
  type RiotPlatform,
} from '@/lib/riot-regions';

export const DEMO_SHOWCASE_LOBBY_ID = 'demo-soloq-challenge';
export const DEMO_LAS_LOBBY_ID = 'demo-las-tryhards';

export interface DemoLobbyRecord {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  active: boolean;
  created_by: null;
  plan_tier: string;
  settings: {
    onlyUnranked: boolean;
    maxPlayers: number;
    defaultPlatform: RiotPlatform;
    refreshCooldownMinutes: number;
    lastRefreshedAt: string;
  };
}

export interface DemoLeaderboardPlayer {
  puuid: string;
  game_name: string;
  tag_line: string;
  platform: RiotPlatform;
  profile_icon_id: number;
  start_absolute_lp: number;
  current_absolute_lp: number;
  delta: number;
  tier: string;
  division: string;
  lp: number;
  wins: number;
  losses: number;
  winrate: number;
  joined_at?: string;
  history: SimulatedHistoryPoint[];
}

interface DemoPlayerSeed {
  puuid: string;
  game_name: string;
  tag_line: string;
  platform: RiotPlatform;
  profile_icon_id: number;
  start_absolute_lp: number;
  trend: 'climbing' | 'streak' | 'tilted' | 'steady';
  seed: number;
  champions: string[];
  role: 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT';
  /** Number of days after lobby start when this player joined (0 = Day 1). */
  joinDayOffset?: number;
}

const SHOWCASE_PLAYERS: DemoPlayerSeed[] = [
  {
    puuid: 'demo-puuid-kestrel-las',
    game_name: 'KestrelMid',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 29,
    start_absolute_lp: 3720,
    trend: 'streak',
    seed: 1011,
    champions: ['Ahri', 'Orianna', 'Sylas', 'Azir', 'Viktor'],
    role: 'MID',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-valkyrie-na1',
    game_name: 'ValkyrieADC',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 23,
    start_absolute_lp: 3310,
    trend: 'climbing',
    seed: 2022,
    champions: ['Jinx', 'Kaisa', 'Ezreal', 'Caitlyn', 'Jhin'],
    role: 'ADC',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-shadowstep-kr',
    game_name: 'ShadowStep',
    tag_line: 'KR1',
    platform: 'kr',
    profile_icon_id: 19,
    start_absolute_lp: 2960,
    trend: 'streak',
    seed: 3033,
    champions: ['LeeSin', 'Viego', 'Graves', 'LeeSin', 'Viego'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-ironwall-euw',
    game_name: 'IronWallTop',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 11,
    start_absolute_lp: 2610,
    trend: 'steady',
    seed: 4044,
    champions: ['Aatrox', 'Gnar', 'Renekton', 'Darius', 'Aatrox'],
    role: 'TOP',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-lumina-las',
    game_name: 'LuminaSupp',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 10,
    start_absolute_lp: 2210,
    trend: 'climbing',
    seed: 5055,
    champions: ['Thresh', 'Nautilus', 'Lulu', 'Thresh', 'Lux'],
    role: 'SUPPORT',
    // Joined 4 days after lobby start — demonstrates staggered join curve starting at 0
    joinDayOffset: 4,
  },
  {
    puuid: 'demo-puuid-zedology-na1',
    game_name: 'Zedology',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 7,
    start_absolute_lp: 2140,
    trend: 'tilted',
    seed: 6066,
    champions: ['Zed', 'Yasuo', 'Sylas', 'Zed', 'Ahri'],
    role: 'MID',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-riftpulse-br1',
    game_name: 'RiftPulse',
    tag_line: 'BR1',
    platform: 'br1',
    profile_icon_id: 6,
    start_absolute_lp: 1740,
    trend: 'climbing',
    seed: 7077,
    champions: ['Lucian', 'Ezreal', 'Jinx', 'Caitlyn', 'Kaisa'],
    role: 'ADC',
    // Joined 6 days after lobby start
    joinDayOffset: 6,
  },
  {
    puuid: 'demo-puuid-frostbite-euw',
    game_name: 'FrostbiteJG',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 28,
    start_absolute_lp: 1320,
    trend: 'tilted',
    seed: 8088,
    champions: ['Graves', 'Viego', 'LeeSin', 'Graves', 'LeeSin'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
];

const LAS_TRYHARDS_PLAYERS: DemoPlayerSeed[] = [
  {
    puuid: 'demo-puuid-patagonia-las',
    game_name: 'PatagoniaCarry',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 29,
    start_absolute_lp: 2080,
    trend: 'streak',
    seed: 9101,
    champions: ['Orianna', 'Ahri', 'Viktor', 'Azir', 'Sylas'],
    role: 'MID',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-cordillera-las',
    game_name: 'CordilleraTop',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 11,
    start_absolute_lp: 1840,
    trend: 'climbing',
    seed: 9202,
    champions: ['Aatrox', 'Darius', 'Renekton', 'Gnar', 'Aatrox'],
    role: 'TOP',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-matecito-las',
    game_name: 'MatecitoBot',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 23,
    start_absolute_lp: 1520,
    trend: 'steady',
    seed: 9303,
    champions: ['Jinx', 'Caitlyn', 'Ezreal', 'Jhin', 'Kaisa'],
    role: 'ADC',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-surwind-las',
    game_name: 'SurWindSupp',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 10,
    start_absolute_lp: 1360,
    trend: 'climbing',
    seed: 9404,
    champions: ['Thresh', 'Lulu', 'Nautilus', 'Lux', 'Thresh'],
    role: 'SUPPORT',
    joinDayOffset: 4,
  },
  {
    puuid: 'demo-puuid-tiltedbaron-las',
    game_name: 'TiltedBaron',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 7,
    start_absolute_lp: 1120,
    trend: 'tilted',
    seed: 9505,
    champions: ['Yasuo', 'Zed', 'LeeSin', 'Yasuo', 'Viego'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
];

const ROLE_ITEM_BUILDS: Record<DemoPlayerSeed['role'], number[][]> = {
  MID: [
    [3020, 3157, 3089, 3135, 3165, 3152, 3363],
    [3020, 3157, 3089, 3116, 3135, 0, 3340],
  ],
  ADC: [
    [3006, 3031, 3094, 3036, 3072, 3046, 3363],
    [3006, 3031, 3046, 3036, 3124, 0, 3363],
  ],
  JUNGLE: [
    [3047, 3071, 6333, 3053, 3156, 3074, 3364],
    [3111, 3078, 3053, 6333, 3071, 0, 3364],
  ],
  TOP: [
    [3047, 3071, 3053, 6333, 3074, 3075, 3340],
    [3111, 3078, 3053, 3068, 3110, 0, 3340],
  ],
  SUPPORT: [
    [3158, 3190, 3107, 3504, 3110, 0, 3364],
    [3111, 3190, 3075, 3110, 3107, 0, 3364],
  ],
};

const ALL_CHAMPION_POOL = [
  'Aatrox', 'Ahri', 'Azir', 'Caitlyn', 'Darius', 'Ezreal', 'Gnar', 'Graves',
  'Jhin', 'Jinx', 'Kaisa', 'LeeSin', 'Lucian', 'Lulu', 'Lux', 'Nautilus',
  'Orianna', 'Renekton', 'Sylas', 'Thresh', 'Viego', 'Viktor', 'Yasuo', 'Zed',
];

const FILLER_SUMMONER_NAMES = [
  'SolarFlare', 'NightHerald', 'ArcaneFox', 'BlueBuffSteal', 'NexusGuard',
  'BaronCall', 'PixelWave', 'CrimsonBlade', 'DriftKing', 'SilverArrow',
  'ChronoShift', 'DrakeTimer', 'HextechSoul', 'VoidWalker', 'StarForged',
  'FlashOnD', 'PoroKing', 'JungleDiff', 'WaveControl', 'SplitPush',
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getRecentDateSlots(days: number): DateSlot[] {
  const slots: DateSlot[] = [];
  const todayUtcMidnight = new Date();
  todayUtcMidnight.setUTCHours(12, 0, 0, 0);
  const baseMs = todayUtcMidnight.getTime();

  for (let i = days - 1; i >= 0; i--) {
    const ts = baseMs - i * 24 * 60 * 60 * 1000;
    const d = new Date(ts);
    slots.push({
      date: d.toLocaleDateString('es-ES', {
        month: 'short',
        day: 'numeric',
      }),
      timestamp: ts,
    });
  }
  return slots;
}

function buildDemoPlayer(seedConfig: DemoPlayerSeed, allSlots: DateSlot[]): DemoLeaderboardPlayer {
  const offset = Math.min(Math.max(0, seedConfig.joinDayOffset ?? 0), Math.max(0, allSlots.length - 2));
  const activeSlots = allSlots.slice(offset);

  const sim = generateDeterministicHistory({
    seed: seedConfig.seed,
    startAbsoluteLp: seedConfig.start_absolute_lp,
    dateSlots: activeSlots,
    trend: seedConfig.trend,
  });

  const rank = getTierFromAbsoluteLP(sim.currentAbsoluteLp);

  return {
    puuid: seedConfig.puuid,
    game_name: seedConfig.game_name,
    tag_line: seedConfig.tag_line,
    platform: seedConfig.platform,
    profile_icon_id: seedConfig.profile_icon_id,
    start_absolute_lp: seedConfig.start_absolute_lp,
    current_absolute_lp: sim.currentAbsoluteLp,
    delta: sim.currentAbsoluteLp - seedConfig.start_absolute_lp,
    tier: rank.tier,
    division: rank.division,
    lp: rank.lp,
    wins: sim.wins,
    losses: sim.losses,
    winrate: sim.winrate,
    joined_at: activeSlots[0] ? new Date(activeSlots[0].timestamp).toISOString() : undefined,
    history: sim.history,
  };
}

export function isDemoLobbyId(id: string): boolean {
  return id === DEMO_SHOWCASE_LOBBY_ID || id === DEMO_LAS_LOBBY_ID;
}

export function getDemoLobbies(): DemoLobbyRecord[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const minuteMs = 60 * 1000;

  return [
    {
      id: DEMO_SHOWCASE_LOBBY_ID,
      name: 'SoloQ Challenge 2026 — Demo Pública',
      start_date: new Date(now - 14 * dayMs).toISOString(),
      end_date: new Date(now + 16 * dayMs).toISOString(),
      active: true,
      created_by: null,
      plan_tier: 'free',
      settings: {
        onlyUnranked: false,
        maxPlayers: 10,
        defaultPlatform: 'la2',
        refreshCooldownMinutes: 180,
        lastRefreshedAt: new Date(now - 14 * minuteMs).toISOString(),
      },
    },
    {
      id: DEMO_LAS_LOBBY_ID,
      name: 'Copa LAS Tryhards — Exhibición',
      start_date: new Date(now - 10 * dayMs).toISOString(),
      end_date: new Date(now + 9 * dayMs).toISOString(),
      active: true,
      created_by: null,
      plan_tier: 'free',
      settings: {
        onlyUnranked: false,
        maxPlayers: 10,
        defaultPlatform: 'la2',
        refreshCooldownMinutes: 180,
        lastRefreshedAt: new Date(now - 22 * minuteMs).toISOString(),
      },
    },
  ];
}

export function getDemoLobbyById(id: string): DemoLobbyRecord | null {
  return getDemoLobbies().find((lobby) => lobby.id === id) ?? null;
}

export function getDemoLobbyPlayers(lobbyId: string): DemoLeaderboardPlayer[] {
  const dateSlots = getRecentDateSlots(12);
  const seeds = lobbyId === DEMO_LAS_LOBBY_ID ? LAS_TRYHARDS_PLAYERS : SHOWCASE_PLAYERS;
  return seeds.map((s) => buildDemoPlayer(s, dateSlots));
}

function findDemoPlayerSeedByPuuid(puuid: string): DemoPlayerSeed | undefined {
  return [...SHOWCASE_PLAYERS, ...LAS_TRYHARDS_PLAYERS].find((p) => p.puuid === puuid);
}

function findDemoPlayerSeedByRiotId(gameName: string, tagLine: string): DemoPlayerSeed | undefined {
  const normName = gameName.trim().toLowerCase();
  const normTag = tagLine.trim().replace(/^#/, '').toLowerCase();
  return [...SHOWCASE_PLAYERS, ...LAS_TRYHARDS_PLAYERS].find(
    (p) => p.game_name.toLowerCase() === normName && p.tag_line.toLowerCase() === normTag,
  );
}

/**
 * Generates deterministic LeagueInfo for fallback when RIOT_API_KEY is missing,
 * expired (401/403), or NEXT_PUBLIC_DEMO_MODE=true.
 */
export function getDemoPlayerFullData(
  gameName: string,
  tagLine: string,
  explicitPlatform?: string | null,
): LeagueInfo {
  const cleanName = gameName.trim();
  const cleanTag = tagLine.trim().replace(/^#/, '').toUpperCase();
  const preset = findDemoPlayerSeedByRiotId(cleanName, cleanTag);

  if (preset) {
    const player = buildDemoPlayer(preset, getRecentDateSlots(12));
    return {
      game_name: player.game_name,
      tag_line: player.tag_line,
      puuid: player.puuid,
      platform: explicitPlatform ? normalizePlatform(explicitPlatform) : player.platform,
      tier: player.tier,
      division: player.division,
      lp: player.lp,
      wins: player.wins,
      losses: player.losses,
      winrate: player.winrate,
      current_absolute_lp: player.current_absolute_lp,
      profile_icon_id: player.profile_icon_id,
    };
  }

  const resolvedPlatform = explicitPlatform
    ? normalizePlatform(explicitPlatform)
    : inferPlatformFromTag(cleanTag, DEFAULT_RIOT_PLATFORM);
  const seed = hashString(`${cleanName.toLowerCase()}#${cleanTag.toLowerCase()}@${resolvedPlatform}`);
  const rand = createSeededRandom(seed);
  const absLp = 1200 + Math.floor(rand() * 1900); // Gold IV to Master 300 LP
  const rank = getTierFromAbsoluteLP(absLp);
  const wins = 35 + Math.floor(rand() * 65);
  const losses = 30 + Math.floor(rand() * 60);
  const winrate = Math.round((wins / (wins + losses)) * 100);
  const iconIds = [6, 7, 10, 11, 19, 23, 28, 29];
  const profileIconId = iconIds[seed % iconIds.length];

  return {
    game_name: cleanName,
    tag_line: cleanTag,
    puuid: `demo-puuid-${seed.toString(16)}`,
    platform: resolvedPlatform,
    tier: rank.tier,
    division: rank.division,
    lp: rank.lp,
    wins,
    losses,
    winrate,
    current_absolute_lp: absLp,
    profile_icon_id: profileIconId,
  };
}

/**
 * Generates 5 realistic SoloQ matches with valid DDragon champions, items, and 5v5 rosters.
 */
export function getDemoPlayerMatches(puuid: string, tagLine: string = 'LAS'): MatchInfo[] {
  const preset = findDemoPlayerSeedByPuuid(puuid);
  const baseSeed = preset ? preset.seed : hashString(`${puuid}:${tagLine}`);
  const rand = createSeededRandom(baseSeed ^ 0x9e3779b9);

  const playerName = preset?.game_name ?? 'InvocadorDemo';
  const playerTag = preset?.tag_line ?? (tagLine || 'LAS');
  const role: DemoPlayerSeed['role'] =
    preset?.role ?? (['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT'][baseSeed % 5] as DemoPlayerSeed['role']);
  const championPool = preset?.champions ?? [
    ALL_CHAMPION_POOL[baseSeed % ALL_CHAMPION_POOL.length],
    ALL_CHAMPION_POOL[(baseSeed + 5) % ALL_CHAMPION_POOL.length],
    ALL_CHAMPION_POOL[(baseSeed + 11) % ALL_CHAMPION_POOL.length],
    ALL_CHAMPION_POOL[(baseSeed + 17) % ALL_CHAMPION_POOL.length],
    ALL_CHAMPION_POOL[(baseSeed + 21) % ALL_CHAMPION_POOL.length],
  ];

  const nowMs = Date.now();
  const matches: MatchInfo[] = [];

  for (let i = 0; i < 5; i++) {
    const championName = championPool[i % championPool.length];
    const winBias =
      preset?.trend === 'streak'
        ? 0.8
        : preset?.trend === 'climbing'
          ? 0.65
          : preset?.trend === 'tilted'
            ? 0.25
            : 0.55;
    const win = rand() < winBias;

    const durationSeconds = 1380 + Math.floor(rand() * 960); // 23m to 39m
    const hoursAgo = 2 + i * 5 + Math.floor(rand() * 3);
    const gameCreation = nowMs - hoursAgo * 60 * 60 * 1000;

    const isSupport = role === 'SUPPORT';
    const kills = isSupport
      ? Math.floor(rand() * 4) + (win ? 1 : 0)
      : Math.floor(rand() * 9) + (win ? 4 : 1);
    const deaths = Math.floor(rand() * 5) + (win ? 1 : 4);
    const assists = isSupport
      ? 10 + Math.floor(rand() * 12)
      : 3 + Math.floor(rand() * 10);
    const kda = deaths === 0 ? 'Perfect' : ((kills + assists) / deaths).toFixed(2);

    const csPerMin = isSupport ? 1.4 + rand() * 0.8 : 6.4 + rand() * 2.5;
    const cs = Math.round(csPerMin * (durationSeconds / 60));

    const builds = ROLE_ITEM_BUILDS[role];
    const items = builds[i % builds.length];

    const usedChamps = new Set<string>([championName]);
    const pickChampion = (): string => {
      for (let tries = 0; tries < 30; tries++) {
        const candidate = ALL_CHAMPION_POOL[Math.floor(rand() * ALL_CHAMPION_POOL.length)];
        if (!usedChamps.has(candidate)) {
          usedChamps.add(candidate);
          return candidate;
        }
      }
      return 'Aatrox';
    };

    const currentSlot = i % 5;
    const participants: ParticipantMatchInfo[] = [];
    for (let slot = 0; slot < 10; slot++) {
      if (slot === currentSlot) {
        participants.push({
          gameName: playerName,
          tagLine: playerTag,
          championName,
          puuid,
          isCurrent: true,
        });
      } else {
        const nameIdx = (baseSeed + i * 7 + slot) % FILLER_SUMMONER_NAMES.length;
        participants.push({
          gameName: FILLER_SUMMONER_NAMES[nameIdx],
          tagLine: playerTag,
          championName: pickChampion(),
          puuid: `demo-match-p-${i}-${slot}`,
          isCurrent: false,
        });
      }
    }

    matches.push({
      matchId: `DEMO_${playerTag}_${baseSeed}_${i + 1}`,
      win,
      championName,
      kills,
      deaths,
      assists,
      kda,
      gameMode: 'CLASSIC',
      gameCreation,
      gameDuration: durationSeconds,
      cs,
      items,
      participants,
    });
  }

  return matches;
}
