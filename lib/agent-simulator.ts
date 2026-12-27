export interface SimulatedHistoryPoint {
  date: string;
  timestamp: number;
  lp: number;
  wins: number;
  losses: number;
  netWins: number;
}

export interface SimulatedPlayer {
  puuid: string;
  game_name: string;
  tag_line: string;
  start_absolute_lp: number;
  current_absolute_lp: number;
  delta: number;
  tier: string;
  division: string;
  lp: number;
  winrate: number;
  history: { date: string; lp: number }[];
}

const BOT_NAMES = [
  "YasuoMain", "TeemoOnetrick", "FakerWannabe", "ChovyFan", "Dopa",
  "Tyler1", "Gosu", "Uzi", "ShowMaker", "Caps",
  "Perkz", "Doublelift", "Bjergsen", "Rookie", "TheShy"
];

const BOT_TAGS = ["NA1", "EUW", "KR", "LAS", "BR1", "OCE"];

/**
 * Deterministic PRNG (Mulberry32) used by demo fallback generation so
 * server renders and client follow-up fetches stay consistent.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Función inversa de cálculo de ELO
export function getTierFromAbsoluteLP(absLp: number): { tier: string; division: string; lp: number } {
  if (absLp < 0) return { tier: "IRON", division: "IV", lp: 0 };

  if (absLp >= 2800) {
    const masterLp = absLp - 2800;
    if (masterLp >= 1000) {
      return { tier: "CHALLENGER", division: "I", lp: masterLp };
    }
    if (masterLp >= 500) {
      return { tier: "GRANDMASTER", division: "I", lp: masterLp };
    }
    return { tier: "MASTER", division: "I", lp: masterLp };
  }

  const tiers = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND"];
  const divisions = ["IV", "III", "II", "I"];

  const tierIndex = Math.min(Math.floor(absLp / 400), 6);
  const remainderLpInTier = absLp % 400;

  const divisionIndex = Math.floor(remainderLpInTier / 100);
  const remainingLp = remainderLpInTier % 100;

  return {
    tier: tiers[tierIndex],
    division: divisions[divisionIndex],
    lp: remainingLp
  };
}

export interface DateSlot {
  date: string;
  timestamp: number;
}

export interface DeterministicHistoryOptions {
  seed: number;
  startAbsoluteLp: number;
  dateSlots: DateSlot[];
  trend?: 'climbing' | 'streak' | 'tilted' | 'steady';
}

export function generateDeterministicHistory({
  seed,
  startAbsoluteLp,
  dateSlots,
  trend = 'steady',
}: DeterministicHistoryOptions): {
  history: SimulatedHistoryPoint[];
  currentAbsoluteLp: number;
  wins: number;
  losses: number;
  winrate: number;
} {
  const rand = createSeededRandom(seed);
  let currentLp = startAbsoluteLp;
  let wins = 0;
  let losses = 0;
  const history: SimulatedHistoryPoint[] = [];

  for (let i = 0; i < dateSlots.length; i++) {
    const slot = dateSlots[i];
    const isLastThree = i >= dateSlots.length - 3;
    const gamesToday = 2 + Math.floor(rand() * 4);

    if (i === 0) {
      history.push({
        date: slot.date,
        timestamp: slot.timestamp,
        lp: currentLp,
        wins: 0,
        losses: 0,
        netWins: 0,
      });
      continue;
    }

    let winChance = 0.52;
    if (trend === 'streak') {
      winChance = isLastThree ? 0.85 : 0.6;
    } else if (trend === 'climbing') {
      winChance = 0.64;
    } else if (trend === 'tilted') {
      winChance = isLastThree ? 0.18 : 0.42;
    }

    let dayDelta = 0;
    for (let g = 0; g < gamesToday; g++) {
      if (rand() < winChance) {
        wins++;
        dayDelta += 20 + Math.floor(rand() * 6);
      } else {
        losses++;
        dayDelta -= 18 + Math.floor(rand() * 6);
      }
    }

    // Guarantee clear visual badge signals on the final 3 snapshots for streak / tilted trends.
    if (trend === 'streak' && isLastThree && dayDelta <= 0) {
      dayDelta = 24 + Math.floor(rand() * 16);
      wins += 2;
    } else if (trend === 'tilted' && isLastThree && dayDelta >= 0) {
      dayDelta = -(22 + Math.floor(rand() * 18));
      losses += 2;
    }

    currentLp = Math.max(100, currentLp + dayDelta);
    history.push({
      date: slot.date,
      timestamp: slot.timestamp,
      lp: currentLp,
      wins,
      losses,
      netWins: wins - losses,
    });
  }

  const total = wins + losses;
  const winrate = total > 0 ? Math.round((wins / total) * 100) : 50;

  return {
    history,
    currentAbsoluteLp: currentLp,
    wins,
    losses,
    winrate,
  };
}

export function generateAgents(count: number, days: number = 30): SimulatedPlayer[] {
  const agents: SimulatedPlayer[] = [];

  for (let i = 0; i < count; i++) {
    const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)] + Math.floor(Math.random() * 999);
    const tag = BOT_TAGS[Math.floor(Math.random() * BOT_TAGS.length)];

    const startAbsoluteLp = 800 + Math.floor(Math.random() * 2000);

    let currentAbsoluteLp = startAbsoluteLp;
    let totalWins = 0;
    let totalLosses = 0;

    const history: { date: string; lp: number }[] = [];

    type PlayerState = 'NORMAL' | 'WINSTREAK' | 'LOSERS_QUEUE';
    let currentState: PlayerState = 'NORMAL';
    let daysInState = 0;

    for (let day = 1; day <= days; day++) {
      const gamesToday = 2 + Math.floor(Math.random() * 7);

      if (daysInState <= 0) {
        const rand = Math.random();
        if (rand < 0.2) {
          currentState = 'WINSTREAK';
          daysInState = 2 + Math.floor(Math.random() * 4);
        } else if (rand < 0.4) {
          currentState = 'LOSERS_QUEUE';
          daysInState = 2 + Math.floor(Math.random() * 3);
        } else {
          currentState = 'NORMAL';
          daysInState = 1 + Math.floor(Math.random() * 3);
        }
      }
      daysInState--;

      let winChance = 0.5;
      let lpGain = 20;
      let lpLoss = 20;

      if (currentState === 'WINSTREAK') {
        winChance = 0.75;
        lpGain = 25;
        lpLoss = 15;
      } else if (currentState === 'LOSERS_QUEUE') {
        winChance = 0.25;
        lpGain = 15;
        lpLoss = 25;
      }

      for (let g = 0; g < gamesToday; g++) {
        if (Math.random() < winChance) {
          totalWins++;
          currentAbsoluteLp += lpGain + Math.floor(Math.random() * 5 - 2);
        } else {
          totalLosses++;
          currentAbsoluteLp -= lpLoss + Math.floor(Math.random() * 5 - 2);
          if (currentAbsoluteLp < 0) currentAbsoluteLp = 0;
        }
      }

      history.push({
        date: `Día ${day}`,
        lp: currentAbsoluteLp
      });
    }

    const { tier, division, lp } = getTierFromAbsoluteLP(currentAbsoluteLp);
    const winrate = Math.round((totalWins / (totalWins + totalLosses)) * 100);

    agents.push({
      puuid: `simulated-agent-${name}-${tag}-${Date.now()}`,
      game_name: name,
      tag_line: tag,
      start_absolute_lp: startAbsoluteLp,
      current_absolute_lp: currentAbsoluteLp,
      delta: currentAbsoluteLp - startAbsoluteLp,
      tier,
      division,
      lp,
      winrate,
      history
    });
  }

  return agents;
}
