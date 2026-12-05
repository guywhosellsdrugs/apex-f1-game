export interface ArenaRankTier {
  id: string;
  name: string;
  minRp: number;
  color: string;
  badgeBg: string;
  borderColor: string;
}

export const ARENA_RANK_TIERS: ArenaRankTier[] = [
  { id: 'rookie', name: 'Rookie', minRp: 0, color: '#a1a1aa', badgeBg: 'rgba(113,113,122,0.18)', borderColor: '#71717a' },
  { id: 'contender', name: 'Contender', minRp: 150, color: '#34d399', badgeBg: 'rgba(16,185,129,0.16)', borderColor: '#10b981' },
  { id: 'brawler', name: 'Brawler', minRp: 350, color: '#22d3ee', badgeBg: 'rgba(34,211,238,0.16)', borderColor: '#06b6d4' },
  { id: 'enforcer', name: 'Enforcer', minRp: 650, color: '#38bdf8', badgeBg: 'rgba(56,189,248,0.16)', borderColor: '#0284c7' },
  { id: 'sharpshooter', name: 'Sharpshooter', minRp: 1050, color: '#818cf8', badgeBg: 'rgba(129,140,248,0.18)', borderColor: '#6366f1' },
  { id: 'veteran', name: 'Veteran', minRp: 1550, color: '#c084fc', badgeBg: 'rgba(192,132,252,0.18)', borderColor: '#a855f7' },
  { id: 'elite', name: 'Elite', minRp: 2200, color: '#f472b6', badgeBg: 'rgba(244,114,182,0.18)', borderColor: '#ec4899' },
  { id: 'master', name: 'Master', minRp: 3000, color: '#fb923c', badgeBg: 'rgba(251,146,60,0.2)', borderColor: '#f97316' },
  { id: 'grandmaster', name: 'Grandmaster', minRp: 4000, color: '#facc15', badgeBg: 'rgba(250,204,21,0.2)', borderColor: '#eab308' },
  { id: 'legend', name: 'Apex Legend', minRp: 5200, color: '#fde047', badgeBg: 'rgba(250,204,21,0.28)', borderColor: '#fde047' },
];

export interface ArenaRankProfile {
  rp: number;
  matchesPlayed: number;
  wins: number;
  totalKills: number;
  totalDeaths: number;
  bestMatchKills: number;
}

export const ARENA_RANK_STORAGE_KEY = 'apex26_combat_arena_profile_v1';

const DEFAULT_PROFILE: ArenaRankProfile = {
  rp: 0,
  matchesPlayed: 0,
  wins: 0,
  totalKills: 0,
  totalDeaths: 0,
  bestMatchKills: 0,
};

export function loadArenaRankProfile(): ArenaRankProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_PROFILE };
    const raw = window.localStorage.getItem(ARENA_RANK_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw);
    return {
      rp: Math.max(0, Math.round(Number(parsed?.rp || 0))),
      matchesPlayed: Math.max(0, Math.round(Number(parsed?.matchesPlayed || 0))),
      wins: Math.max(0, Math.round(Number(parsed?.wins || 0))),
      totalKills: Math.max(0, Math.round(Number(parsed?.totalKills || 0))),
      totalDeaths: Math.max(0, Math.round(Number(parsed?.totalDeaths || 0))),
      bestMatchKills: Math.max(0, Math.round(Number(parsed?.bestMatchKills || 0))),
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveArenaRankProfile(profile: ArenaRankProfile, emitEvent = true): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ARENA_RANK_STORAGE_KEY, JSON.stringify(profile));
    if (emitEvent) {
      window.dispatchEvent(new Event('arena-rank-updated'));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeArenaRankProfiles(
  a?: Partial<ArenaRankProfile> | null,
  b?: Partial<ArenaRankProfile> | null
): ArenaRankProfile {
  return {
    rp: Math.max(0, Math.round(Number(a?.rp || 0)), Math.round(Number(b?.rp || 0))),
    matchesPlayed: Math.max(0, Math.round(Number(a?.matchesPlayed || 0)), Math.round(Number(b?.matchesPlayed || 0))),
    wins: Math.max(0, Math.round(Number(a?.wins || 0)), Math.round(Number(b?.wins || 0))),
    totalKills: Math.max(0, Math.round(Number(a?.totalKills || 0)), Math.round(Number(b?.totalKills || 0))),
    totalDeaths: Math.max(0, Math.round(Number(a?.totalDeaths || 0)), Math.round(Number(b?.totalDeaths || 0))),
    bestMatchKills: Math.max(0, Math.round(Number(a?.bestMatchKills || 0)), Math.round(Number(b?.bestMatchKills || 0))),
  };
}

export function getRankInfoForRp(rp: number): {
  tier: ArenaRankTier;
  nextTier: ArenaRankTier | null;
  tierIndex: number;
  progressPct: number;
  rpToNext: number;
} {
  const safeRp = Math.max(0, Math.round(rp));
  let idx = 0;
  for (let i = ARENA_RANK_TIERS.length - 1; i >= 0; i--) {
    if (safeRp >= ARENA_RANK_TIERS[i].minRp) {
      idx = i;
      break;
    }
  }
  const tier = ARENA_RANK_TIERS[idx];
  const nextTier = idx < ARENA_RANK_TIERS.length - 1 ? ARENA_RANK_TIERS[idx + 1] : null;
  if (!nextTier) {
    return { tier, nextTier: null, tierIndex: idx, progressPct: 100, rpToNext: 0 };
  }
  const span = Math.max(1, nextTier.minRp - tier.minRp);
  const gained = safeRp - tier.minRp;
  const progressPct = Math.max(0, Math.min(100, Math.round((gained / span) * 100)));
  const rpToNext = Math.max(0, nextTier.minRp - safeRp);
  return { tier, nextTier, tierIndex: idx, progressPct, rpToNext };
}

export interface ArenaNpcSkillProfile {
  tier: ArenaRankTier;
  tierIndex: number;
  label: string;
  difficultyBucket: 'rookie' | 'pro' | 'legend';
  speed: number;
  shootDelay: number;
  aimSpread: number;
  damage: number;
  rpMultiplier: number;
}

export function getNpcSkillForRp(rp: number): ArenaNpcSkillProfile {
  const { tier, tierIndex } = getRankInfoForRp(rp);
  const difficultyBucket: 'rookie' | 'pro' | 'legend' =
    tierIndex <= 2 ? 'rookie' : tierIndex <= 6 ? 'pro' : 'legend';
  const speed = Math.round(136 + tierIndex * 7); // 136 (Rookie) -> 199 (Apex Legend)
  const shootDelay = Number(Math.max(0.32, 0.74 - tierIndex * 0.045).toFixed(3));
  const aimSpread = Number(Math.max(0.05, 0.25 - tierIndex * 0.022).toFixed(3));
  const damage = Math.round(13 + tierIndex * 1.3); // 13 -> 25
  const rpMultiplier = Number((0.9 + tierIndex * 0.05).toFixed(2)); // 0.90x -> 1.35x

  return {
    tier,
    tierIndex,
    label: `${tier.name} AI`,
    difficultyBucket,
    speed,
    shootDelay,
    aimSpread,
    damage,
    rpMultiplier,
  };
}

export interface ArenaMatchOutcomeInput {
  placement: number;
  totalPlayers: number;
  kills: number;
  deaths: number;
  botsDestroyed: number;
  isOnline: boolean;
  difficulty?: 'auto' | 'rookie' | 'pro' | 'legend';
}

export interface ArenaMatchRankUpdate {
  rpEarned: number;
  rpBefore: number;
  rpAfter: number;
  previousTier: ArenaRankTier;
  newTier: ArenaRankTier;
  promoted: boolean;
  profile: ArenaRankProfile;
}

export function recordArenaMatchResult(input: ArenaMatchOutcomeInput): ArenaMatchRankUpdate {
  const current = loadArenaRankProfile();
  const prevInfo = getRankInfoForRp(current.rp);
  const autoSkill = getNpcSkillForRp(current.rp);

  const placementBonus =
    input.placement === 1
      ? 85
      : input.placement === 2
      ? 55
      : input.placement === 3
      ? 35
      : Math.max(15, Math.round((1 - (input.placement - 1) / Math.max(2, input.totalPlayers)) * 30));

  const killRp = Math.max(0, input.kills) * 16;
  const botRp = Math.max(0, input.botsDestroyed) * 5;
  const baseTotal = placementBonus + killRp + botRp;

  const mult = input.isOnline
    ? 1.35
    : !input.difficulty || input.difficulty === 'auto'
    ? autoSkill.rpMultiplier
    : input.difficulty === 'legend'
    ? 1.25
    : input.difficulty === 'rookie'
    ? 0.85
    : 1.0;

  const rpEarned = Math.max(15, Math.round(baseTotal * mult));
  const rpAfter = current.rp + rpEarned;

  const updated: ArenaRankProfile = {
    rp: rpAfter,
    matchesPlayed: current.matchesPlayed + 1,
    wins: current.wins + (input.placement === 1 ? 1 : 0),
    totalKills: current.totalKills + Math.max(0, input.kills),
    totalDeaths: current.totalDeaths + Math.max(0, input.deaths),
    bestMatchKills: Math.max(current.bestMatchKills, Math.max(0, input.kills)),
  };

  saveArenaRankProfile(updated);
  const newInfo = getRankInfoForRp(rpAfter);

  return {
    rpEarned,
    rpBefore: current.rp,
    rpAfter,
    previousTier: prevInfo.tier,
    newTier: newInfo.tier,
    promoted: newInfo.tierIndex > prevInfo.tierIndex,
    profile: updated,
  };
}
