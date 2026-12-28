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
import { getDemoLobbyViewIncrement } from '@/lib/lobby-views';
import {
  sortPlayersByScoringMode,
  type LobbyDirectoryItem,
  type LobbyScoringMode,
  type LobbyVisibility,
} from '@/lib/lobby-directory';

export const DEMO_SHOWCASE_LOBBY_ID = 'demo-soloq-challenge';
export const DEMO_LAS_LOBBY_ID = 'demo-las-tryhards';
export const DEMO_STREAMERS_LOBBY_ID = 'demo-streamers-cup';
export const DEMO_ROAD_TO_MASTER_ID = 'demo-road-to-master';

export interface DemoLobbyRecord {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  active: boolean;
  created_by: null;
  plan_tier: string;
  views_count: number;
  visibility: LobbyVisibility;
  invite_code: string;
  invites_open: boolean;
  settings: {
    maxPlayers: number;
    defaultPlatform: RiotPlatform;
    scoringMode: LobbyScoringMode;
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

// All profile_icon_id values verified HTTP 200 on Data Dragon 16.24.1 (modern artwork, zero starter helmets)
const MODERN_FALLBACK_ICONS = [588, 685, 774, 1439, 1594, 2076, 3180, 3550, 4568, 5367, 6500];

const SHOWCASE_PLAYERS: DemoPlayerSeed[] = [
  {
    puuid: 'demo-puuid-kestrel-las',
    game_name: 'KestrelMid',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 4568,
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
    profile_icon_id: 5367,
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
    profile_icon_id: 3180,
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
    profile_icon_id: 1439,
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
    profile_icon_id: 6500,
    start_absolute_lp: 2210,
    trend: 'climbing',
    seed: 5055,
    champions: ['Thresh', 'Nautilus', 'Lulu', 'Thresh', 'Lux'],
    role: 'SUPPORT',
    joinDayOffset: 4,
  },
  {
    puuid: 'demo-puuid-zedology-na1',
    game_name: 'Zedology',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 4073,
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
    profile_icon_id: 4901,
    start_absolute_lp: 1740,
    trend: 'climbing',
    seed: 7077,
    champions: ['Lucian', 'Ezreal', 'Jinx', 'Caitlyn', 'Kaisa'],
    role: 'ADC',
    joinDayOffset: 6,
  },
  {
    puuid: 'demo-puuid-frostbite-euw',
    game_name: 'FrostbiteJG',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 3587,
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
    profile_icon_id: 5820,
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
    profile_icon_id: 4656,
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
    profile_icon_id: 5021,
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
    profile_icon_id: 3866,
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
    profile_icon_id: 5432,
    start_absolute_lp: 1120,
    trend: 'tilted',
    seed: 9505,
    champions: ['Yasuo', 'Zed', 'LeeSin', 'Yasuo', 'Viego'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
];

const STREAMERS_CUP_PLAYERS: DemoPlayerSeed[] = [
  {
    puuid: 'demo-puuid-noctis-las',
    game_name: 'NoctisLive',
    tag_line: 'CL1',
    platform: 'la2',
    profile_icon_id: 6610,
    start_absolute_lp: 2980,
    trend: 'streak',
    seed: 1211,
    champions: ['Sylas', 'Ahri', 'Orianna', 'Azir', 'Viktor'],
    role: 'MID',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-kuro-br1',
    game_name: 'KuroCarry',
    tag_line: 'BR1',
    platform: 'br1',
    profile_icon_id: 3550,
    start_absolute_lp: 2860,
    trend: 'climbing',
    seed: 1222,
    champions: ['Kaisa', 'Jinx', 'Lucian', 'Ezreal', 'Jhin'],
    role: 'ADC',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-valen-las',
    game_name: 'ValenJG',
    tag_line: 'ARG',
    platform: 'la2',
    profile_icon_id: 774,
    start_absolute_lp: 2740,
    trend: 'climbing',
    seed: 1233,
    champions: ['Viego', 'LeeSin', 'Graves', 'Viego', 'LeeSin'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-drako-las',
    game_name: 'DrakoTop',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 4025,
    start_absolute_lp: 2620,
    trend: 'steady',
    seed: 1244,
    champions: ['Aatrox', 'Renekton', 'Gnar', 'Darius', 'Aatrox'],
    role: 'TOP',
    joinDayOffset: 2,
  },
  {
    puuid: 'demo-puuid-mila-br1',
    game_name: 'MilaSupp',
    tag_line: 'BR2',
    platform: 'br1',
    profile_icon_id: 4791,
    start_absolute_lp: 2510,
    trend: 'climbing',
    seed: 1255,
    champions: ['Thresh', 'Nautilus', 'Lulu', 'Lux', 'Thresh'],
    role: 'SUPPORT',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-fede-las',
    game_name: 'FedeMidGap',
    tag_line: 'LAS',
    platform: 'la2',
    profile_icon_id: 4379,
    start_absolute_lp: 2490,
    trend: 'tilted',
    seed: 1266,
    champions: ['Yasuo', 'Zed', 'Sylas', 'Ahri', 'Zed'],
    role: 'MID',
    joinDayOffset: 0,
  },
];

const ROAD_TO_MASTER_PLAYERS: DemoPlayerSeed[] = [
  {
    puuid: 'demo-puuid-kaori-euw',
    game_name: 'KaoriMid',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 685,
    start_absolute_lp: 2690,
    trend: 'streak',
    seed: 2301,
    champions: ['Orianna', 'Azir', 'Ahri', 'Viktor', 'Sylas'],
    role: 'MID',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-solstice-na1',
    game_name: 'SolsticeADC',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 5140,
    start_absolute_lp: 2620,
    trend: 'climbing',
    seed: 2302,
    champions: ['Jinx', 'Caitlyn', 'Kaisa', 'Ezreal', 'Jhin'],
    role: 'ADC',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-nordic-euw',
    game_name: 'NordicBlade',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 4490,
    start_absolute_lp: 2580,
    trend: 'climbing',
    seed: 2303,
    champions: ['Aatrox', 'Gnar', 'Renekton', 'Darius', 'Aatrox'],
    role: 'TOP',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-kairo-na1',
    game_name: 'KairoJungle',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 3799,
    start_absolute_lp: 2540,
    trend: 'steady',
    seed: 2304,
    champions: ['LeeSin', 'Viego', 'Graves', 'LeeSin', 'Graves'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-lyra-euw',
    game_name: 'LyraVision',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 4808,
    start_absolute_lp: 2490,
    trend: 'climbing',
    seed: 2305,
    champions: ['Thresh', 'Lulu', 'Nautilus', 'Lux', 'Thresh'],
    role: 'SUPPORT',
    joinDayOffset: 3,
  },
  {
    puuid: 'demo-puuid-vexon-na1',
    game_name: 'VexonMid',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 5099,
    start_absolute_lp: 2460,
    trend: 'steady',
    seed: 2306,
    champions: ['Viktor', 'Orianna', 'Ahri', 'Sylas', 'Azir'],
    role: 'MID',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-hector-euw',
    game_name: 'HectorTop',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 4211,
    start_absolute_lp: 2420,
    trend: 'climbing',
    seed: 2307,
    champions: ['Renekton', 'Aatrox', 'Darius', 'Gnar', 'Renekton'],
    role: 'TOP',
    joinDayOffset: 5,
  },
  {
    puuid: 'demo-puuid-blossom-na1',
    game_name: 'BlossomBot',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 2076,
    start_absolute_lp: 2380,
    trend: 'steady',
    seed: 2308,
    champions: ['Ezreal', 'Lucian', 'Jhin', 'Kaisa', 'Jinx'],
    role: 'ADC',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-soren-euw',
    game_name: 'SorenJG',
    tag_line: 'EUW',
    platform: 'euw1',
    profile_icon_id: 1594,
    start_absolute_lp: 2340,
    trend: 'tilted',
    seed: 2309,
    champions: ['Graves', 'Viego', 'LeeSin', 'Graves', 'Viego'],
    role: 'JUNGLE',
    joinDayOffset: 0,
  },
  {
    puuid: 'demo-puuid-nova-na1',
    game_name: 'NovaWard',
    tag_line: 'NA1',
    platform: 'na1',
    profile_icon_id: 588,
    start_absolute_lp: 2290,
    trend: 'tilted',
    seed: 2310,
    champions: ['Nautilus', 'Thresh', 'Lux', 'Lulu', 'Nautilus'],
    role: 'SUPPORT',
    joinDayOffset: 0,
  },
];

const DEMO_ROSTERS: Record<string, DemoPlayerSeed[]> = {
  [DEMO_SHOWCASE_LOBBY_ID]: SHOWCASE_PLAYERS,
  [DEMO_LAS_LOBBY_ID]: LAS_TRYHARDS_PLAYERS,
  [DEMO_STREAMERS_LOBBY_ID]: STREAMERS_CUP_PLAYERS,
  [DEMO_ROAD_TO_MASTER_ID]: ROAD_TO_MASTER_PLAYERS,
};

const ALL_DEMO_PLAYER_SEEDS: DemoPlayerSeed[] = [
  ...SHOWCASE_PLAYERS,
  ...LAS_TRYHARDS_PLAYERS,
  ...STREAMERS_CUP_PLAYERS,
  ...ROAD_TO_MASTER_PLAYERS,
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
  return Object.prototype.hasOwnProperty.call(DEMO_ROSTERS, id);
}

export function getDemoLobbies(): DemoLobbyRecord[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const minuteMs = 60 * 1000;

  return [
    {
      id: DEMO_STREAMERS_LOBBY_ID,
      name: 'Reto Streamers Cono Sur',
      start_date: new Date(now - 5 * dayMs).toISOString(),
      end_date: new Date(now + 9 * dayMs).toISOString(),
      active: true,
      created_by: null,
      plan_tier: 'free',
      views_count: 2180 + getDemoLobbyViewIncrement(DEMO_STREAMERS_LOBBY_ID),
      visibility: 'public',
      invite_code: 'surcup26',
      invites_open: true,
      settings: {
        maxPlayers: 10,
        defaultPlatform: 'la2',
        scoringMode: 'lp_delta',
        refreshCooldownMinutes: 180,
        lastRefreshedAt: new Date(now - 9 * minuteMs).toISOString(),
      },
    },
    {
      id: DEMO_SHOWCASE_LOBBY_ID,
      name: 'SoloQ Challenge 2026',
      start_date: new Date(now - 14 * dayMs).toISOString(),
      end_date: new Date(now + 16 * dayMs).toISOString(),
      active: true,
      created_by: null,
      plan_tier: 'free',
      views_count: 1420 + getDemoLobbyViewIncrement(DEMO_SHOWCASE_LOBBY_ID),
      visibility: 'public',
      invite_code: 'soloq26x',
      invites_open: true,
      settings: {
        maxPlayers: 10,
        defaultPlatform: 'la2',
        scoringMode: 'lp_delta',
        refreshCooldownMinutes: 180,
        lastRefreshedAt: new Date(now - 14 * minuteMs).toISOString(),
      },
    },
    {
      id: DEMO_LAS_LOBBY_ID,
      name: 'Copa LAS Tryhards',
      start_date: new Date(now - 10 * dayMs).toISOString(),
      end_date: new Date(now + 11 * dayMs).toISOString(),
      active: true,
      created_by: null,
      plan_tier: 'free',
      views_count: 890 + getDemoLobbyViewIncrement(DEMO_LAS_LOBBY_ID),
      visibility: 'public',
      invite_code: 'lastry26',
      invites_open: true,
      settings: {
        maxPlayers: 10,
        defaultPlatform: 'la2',
        scoringMode: 'lp_delta',
        refreshCooldownMinutes: 180,
        lastRefreshedAt: new Date(now - 22 * minuteMs).toISOString(),
      },
    },
    {
      id: DEMO_ROAD_TO_MASTER_ID,
      name: 'Road to Master · EUW vs NA',
      start_date: new Date(now - 18 * dayMs).toISOString(),
      end_date: new Date(now + 12 * dayMs).toISOString(),
      active: true,
      created_by: null,
      plan_tier: 'free',
      views_count: 640 + getDemoLobbyViewIncrement(DEMO_ROAD_TO_MASTER_ID),
      visibility: 'public',
      invite_code: 'rtm26euw',
      invites_open: true,
      settings: {
        maxPlayers: 20,
        defaultPlatform: 'euw1',
        scoringMode: 'absolute_elo',
        refreshCooldownMinutes: 180,
        lastRefreshedAt: new Date(now - 31 * minuteMs).toISOString(),
      },
    },
  ];
}

export function getDemoLobbyById(id: string): DemoLobbyRecord | null {
  return getDemoLobbies().find((lobby) => lobby.id === id) ?? null;
}

export function getDemoLobbyByInviteCode(code: string): DemoLobbyRecord | null {
  const normalized = code.trim().toLowerCase();
  return getDemoLobbies().find((lobby) => lobby.invite_code.toLowerCase() === normalized) ?? null;
}

export function getDemoLobbyPlayers(lobbyId: string): DemoLeaderboardPlayer[] {
  const dateSlots = getRecentDateSlots(12);
  const seeds = DEMO_ROSTERS[lobbyId] ?? SHOWCASE_PLAYERS;
  return seeds.map((s) => buildDemoPlayer(s, dateSlots));
}

export function getDemoLobbyDirectory(): LobbyDirectoryItem[] {
  return getDemoLobbies().map((lobby) => {
    const players = getDemoLobbyPlayers(lobby.id);
    const ranked = sortPlayersByScoringMode(players, lobby.settings.scoringMode);
    const leaderPlayer = ranked[0] ?? null;
    const platforms = Array.from(new Set(players.map((p) => p.platform)));

    return {
      id: lobby.id,
      name: lobby.name,
      start_date: lobby.start_date,
      end_date: lobby.end_date,
      active: lobby.active,
      views_count: lobby.views_count,
      player_count: players.length,
      max_players: lobby.settings.maxPlayers,
      scoring_mode: lobby.settings.scoringMode,
      visibility: lobby.visibility,
      leader: leaderPlayer
        ? {
            game_name: leaderPlayer.game_name,
            tag_line: leaderPlayer.tag_line,
            profile_icon_id: leaderPlayer.profile_icon_id,
            tier: leaderPlayer.tier,
            division: leaderPlayer.division,
            lp: leaderPlayer.lp,
            delta: leaderPlayer.delta,
          }
        : null,
      top_players: ranked.slice(0, 3).map((p) => ({
        game_name: p.game_name,
        tag_line: p.tag_line,
        profile_icon_id: p.profile_icon_id,
        tier: p.tier,
        division: p.division,
        lp: p.lp,
        delta: p.delta,
        current_absolute_lp: p.current_absolute_lp,
      })),
      platforms,
      participant_names: players.map((p) => `${p.game_name}#${p.tag_line}`),
    };
  });
}

function findDemoPlayerSeedByPuuid(puuid: string): DemoPlayerSeed | undefined {
  return ALL_DEMO_PLAYER_SEEDS.find((p) => p.puuid === puuid);
}

function findDemoPlayerSeedByRiotId(gameName: string, tagLine: string): DemoPlayerSeed | undefined {
  const normName = gameName.trim().toLowerCase();
  const normTag = tagLine.trim().replace(/^#/, '').toLowerCase();
  return ALL_DEMO_PLAYER_SEEDS.find(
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
  const absLp = 1200 + Math.floor(rand() * 1900);
  const rank = getTierFromAbsoluteLP(absLp);
  const wins = 35 + Math.floor(rand() * 65);
  const losses = 30 + Math.floor(rand() * 60);
  const winrate = Math.round((wins / (wins + losses)) * 100);
  const profileIconId = MODERN_FALLBACK_ICONS[seed % MODERN_FALLBACK_ICONS.length];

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

    const durationSeconds = 1380 + Math.floor(rand() * 960);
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
