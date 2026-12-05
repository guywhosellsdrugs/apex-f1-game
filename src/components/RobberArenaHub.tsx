import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Crosshair,
  Globe,
  Lock,
  Play,
  RefreshCw,
  Shield,
  Shuffle,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ARENA_RANK_TIERS,
  ArenaRankProfile,
  getNpcSkillForRp,
  getRankInfoForRp,
  loadArenaRankProfile,
} from '../game/arenaRanks';
import {
  ArenaLeaderboardEntry,
  loadArenaRpLeaderboard,
} from '../services/firebase';
import {
  HeistArenaStyle,
  multiplayerService,
  RoomPublicState,
} from '../services/multiplayerService';
import type { ArenaNpcConfig, BankMinigameTargetInfo } from './BankHeistMinigame';
import {
  ARENA_MAPS_CATALOG,
  getAutoArenaNpcCount,
  pickRandomArenaMap,
} from './heistFloorplans';

interface RobberArenaHubProps {
  defaultPlayerName: string;
  onLaunchNpcArena: (target: BankMinigameTargetInfo, config: ArenaNpcConfig) => void;
  onOpenOnlineArenaModal: () => void;
}

export const RobberArenaHub: React.FC<RobberArenaHubProps> = ({
  defaultPlayerName,
  onLaunchNpcArena,
  onOpenOnlineArenaModal,
}) => {
  const [format, setFormat] = useState<HeistArenaStyle>('solos');
  const [opponentType, setOpponentType] = useState<'npc' | 'online'>('npc');

  // Online settings & server browser
  const [playerName, setPlayerName] = useState<string>(defaultPlayerName || 'Striker');
  const [onlineMaxPlayers, setOnlineMaxPlayers] = useState<number>(12);
  const [onlineIsPublic, setOnlineIsPublic] = useState<boolean>(true);
  const [joinCode, setJoinCode] = useState<string>('');
  const [publicRooms, setPublicRooms] = useState<RoomPublicState[]>([]);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Persistent Rank Progression (Starts at Rookie 0 RP)
  const [rankProfile, setRankProfile] = useState<ArenaRankProfile>(() => loadArenaRankProfile());

  // RP Leaderboard State
  const [leaderboard, setLeaderboard] = useState<ArenaLeaderboardEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(false);

  const fetchLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const entries = await loadArenaRpLeaderboard(25);
      setLeaderboard(entries);
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  useEffect(() => {
    const syncRank = () => {
      setRankProfile(loadArenaRankProfile());
      fetchLeaderboard();
    };
    window.addEventListener('arena-rank-updated', syncRank);
    window.addEventListener('arena-leaderboard-updated', syncRank);
    window.addEventListener('storage', syncRank);
    return () => {
      window.removeEventListener('arena-rank-updated', syncRank);
      window.removeEventListener('arena-leaderboard-updated', syncRank);
      window.removeEventListener('storage', syncRank);
    };
  }, [fetchLeaderboard]);

  const rankInfo = useMemo(() => getRankInfoForRp(rankProfile.rp), [rankProfile.rp]);
  const rankNpcSkill = useMemo(() => getNpcSkillForRp(rankProfile.rp), [rankProfile.rp]);

  const npcCountRange = useMemo(() => {
    const counts = ARENA_MAPS_CATALOG.map((m) => getAutoArenaNpcCount(m, rankNpcSkill.tierIndex));
    const min = Math.min(...counts);
    const max = Math.max(...counts);
    return { min, max };
  }, [rankNpcSkill.tierIndex]);

  useEffect(() => {
    if (defaultPlayerName && (!playerName || playerName === 'Striker')) {
      setPlayerName(defaultPlayerName);
    }
  }, [defaultPlayerName]);

  const fetchOnlineRooms = async () => {
    setLoadingRooms(true);
    const list = await multiplayerService.listHeistRooms();
    setPublicRooms(list);
    setLoadingRooms(false);
  };

  useEffect(() => {
    if (opponentType !== 'online') return;
    fetchOnlineRooms();
    const timer = setInterval(fetchOnlineRooms, 5000);
    return () => clearInterval(timer);
  }, [opponentType]);

  // Enforce strict rule: no 1v1 against NPCs — vs NPCs is always Free-For-All on big Arena maps
  const handleSelectOpponentType = (nextType: 'npc' | 'online') => {
    setOpponentType(nextType);
    if (nextType === 'npc') {
      setFormat('solos');
    }
  };

  const handleStartNpcMatch = () => {
    const randomMap = pickRandomArenaMap();
    const autoNpcCount = getAutoArenaNpcCount(randomMap, rankNpcSkill.tierIndex);
    const effectiveFormat: HeistArenaStyle = 'solos';
    onLaunchNpcArena(
      {
        id: randomMap.id,
        name: randomMap.name,
        category: 'ARENA',
        buildingStories: randomMap.floorsCount,
        payoutCash: 0,
        streetLocation: randomMap.sizeLabel,
        icon: randomMap.icon,
        mode: 'arena_npc',
      },
      {
        style: effectiveFormat,
        npcCount: autoNpcCount,
        difficulty: 'auto',
        botsEnabled: false,
        roundDurationSec: 0,
        playerName: playerName.trim() || defaultPlayerName || 'You',
      }
    );
  };

  const handleQuickOnline = async () => {
    const randomMap = pickRandomArenaMap();
    setErrorMsg(null);
    setBusyAction('quick');
    const res = await multiplayerService.quickJoinHeistRoom({
      style: format,
      maxPlayers: format === '1v1' ? 2 : onlineMaxPlayers,
      isPublic: true,
      targetId: randomMap.id,
      targetName: randomMap.name,
      targetCategory: 'ARENA',
      payoutCash: 0,
      streetLocation: randomMap.sizeLabel,
      icon: randomMap.icon,
      botsEnabled: false,
      player: { name: playerName.trim() || 'Striker' },
    });
    setBusyAction(null);
    if (res.success) {
      onOpenOnlineArenaModal();
    } else {
      setErrorMsg(res.error || 'Could not join an online Combat Arena match.');
    }
  };

  const handleHostOnline = async () => {
    const randomMap = pickRandomArenaMap();
    setErrorMsg(null);
    setBusyAction('host');
    const res = await multiplayerService.hostHeistRoom({
      style: format,
      maxPlayers: format === '1v1' ? 2 : onlineMaxPlayers,
      isPublic: onlineIsPublic,
      targetId: randomMap.id,
      targetName: randomMap.name,
      targetCategory: 'ARENA',
      payoutCash: 0,
      streetLocation: randomMap.sizeLabel,
      icon: randomMap.icon,
      botsEnabled: false,
      player: { name: playerName.trim() || 'Striker' },
    });
    setBusyAction(null);
    if (res.success) {
      onOpenOnlineArenaModal();
    } else {
      setErrorMsg(res.error || 'Could not create online Combat Arena room.');
    }
  };

  const handleJoinOnline = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setErrorMsg('Enter a 4-digit room code.');
      return;
    }
    setErrorMsg(null);
    setBusyAction(`join_${clean}`);
    const res = await multiplayerService.joinHeistRoom({
      code: clean,
      player: { name: playerName.trim() || 'Striker' },
    });
    setBusyAction(null);
    if (res.success) {
      onOpenOnlineArenaModal();
    } else {
      setErrorMsg(res.error || 'Room not found or already full.');
    }
  };

  const effectiveFormat: HeistArenaStyle = opponentType === 'npc' ? 'solos' : format;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      {/* Mode Hero Header & Primary Format / Opponent Selectors */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Standalone Tactical Combat Mode
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white mt-1 tracking-tight">
              Combat Arena
            </h2>
            <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
              Pure top-down firefight across randomly selected battlegrounds with zero guard bots or
              vaults. Fighters regenerate health out of combat, eliminated rivals stay out, and
              everyone shoots strictly in the direction they face.
            </p>
          </div>

          {/* Primary Segmented Selectors */}
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-zinc-400">Match Format</span>
              <div className="flex items-center gap-1 p-1 bg-zinc-950 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  disabled={opponentType === 'npc'}
                  title={
                    opponentType === 'npc'
                      ? '1v1 Duels are for Online Players only — switch to Online Players to duel 1v1'
                      : 'Head-to-head 1v1 Online Duel'
                  }
                  onClick={() => setFormat('1v1')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    opponentType === 'npc'
                      ? 'text-zinc-600 cursor-not-allowed'
                      : effectiveFormat === '1v1'
                      ? 'bg-amber-400 text-black cursor-pointer'
                      : 'text-zinc-300 hover:text-white cursor-pointer'
                  }`}
                >
                  {opponentType === 'npc' ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Swords className="w-3.5 h-3.5" />
                  )}
                  <span>1v1 Duel</span>
                  {opponentType === 'npc' && (
                    <span className="text-[10px] font-semibold text-zinc-500">(Online)</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('solos')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    effectiveFormat === 'solos'
                      ? 'bg-amber-400 text-black'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Free-For-All</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-zinc-400">Opponents</span>
              <div className="flex items-center gap-1 p-1 bg-zinc-950 rounded-xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => handleSelectOpponentType('npc')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    opponentType === 'npc'
                      ? 'bg-emerald-400 text-black'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>vs NPCs (FFA)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectOpponentType('online')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    opponentType === 'online'
                      ? 'bg-sky-400 text-black'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Online Players</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Rules Summary */}
        <div className="pt-4 border-t border-zinc-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-400 tabular-nums">
          <span>
            {effectiveFormat === '1v1'
              ? '2 Fighters Total (Online 1v1)'
              : opponentType === 'npc'
              ? `${npcCountRange.min + 1}–${npcCountRange.max + 1} Fighters Auto-Matched (Free-For-All)`
              : `Up to ${onlineMaxPlayers} Players Free-For-All`}
          </span>
          <span aria-hidden="true">·</span>
          <span>Random Map Every Match</span>
          <span aria-hidden="true">·</span>
          <span>No Time Limit · Last Survivor Wins</span>
          <span aria-hidden="true">·</span>
          <span>1 Press = 1 Shot (Facing Direction)</span>
        </div>
      </div>

      {/* Competitive Rank Progression Card */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: rankInfo.tier.badgeBg,
                borderColor: rankInfo.tier.borderColor,
              }}
            >
              <Trophy className="w-5 h-5" style={{ color: rankInfo.tier.color }} />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Arena Rank Standing
              </div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <span
                  className="text-xl font-black tracking-tight"
                  style={{ color: rankInfo.tier.color }}
                >
                  {rankInfo.tier.name}
                </span>
                <span className="text-sm font-mono font-bold text-zinc-200 tabular-nums">
                  {rankProfile.rp.toLocaleString()} RP
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 tabular-nums">
            <div>
              <div className="text-[11px] text-zinc-400 font-semibold">Record</div>
              <div className="text-sm font-black text-white">
                {rankProfile.wins}W - {Math.max(0, rankProfile.matchesPlayed - rankProfile.wins)}L
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400 font-semibold">Career KOs</div>
              <div className="text-sm font-black text-emerald-400">{rankProfile.totalKills}</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400 font-semibold">Deaths</div>
              <div className="text-sm font-black text-zinc-300">{rankProfile.totalDeaths}</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400 font-semibold">Best KOs</div>
              <div className="text-sm font-black text-amber-400">{rankProfile.bestMatchKills}</div>
            </div>
          </div>
        </div>

        {/* Progress Bar to Next Tier */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="text-zinc-400">
              {rankInfo.nextTier
                ? `Next Rank: ${rankInfo.nextTier.name} (${rankInfo.nextTier.minRp.toLocaleString()} RP)`
                : 'Maximum Rank Achieved — Apex Legend'}
            </span>
            <span className="font-bold text-zinc-200">
              {rankInfo.nextTier
                ? `${rankInfo.rpToNext.toLocaleString()} RP needed`
                : `${Math.round(rankInfo.progressPct)}%`}
            </span>
          </div>
          <div className="h-2.5 w-full bg-zinc-950 rounded-md overflow-hidden border border-zinc-800">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${rankInfo.progressPct}%`,
                backgroundColor: rankInfo.tier.color,
              }}
            />
          </div>

          {/* Tier Ladder Strip */}
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1 pt-1">
            {ARENA_RANK_TIERS.map((tier, idx) => {
              const unlocked = rankProfile.rp >= tier.minRp;
              const isCurrent = rankInfo.tier.id === tier.id;
              return (
                <div
                  key={tier.id}
                  title={`${tier.name} (${tier.minRp} RP)`}
                  className={`px-1.5 py-1.5 rounded-md border text-center transition-colors ${
                    isCurrent
                      ? 'bg-zinc-800 border-amber-400/70'
                      : unlocked
                      ? 'bg-zinc-950 border-zinc-700'
                      : 'bg-zinc-950/50 border-zinc-800/70 opacity-45'
                  }`}
                >
                  <div
                    className="text-[10px] font-mono font-bold leading-none tabular-nums"
                    style={{ color: unlocked ? tier.color : '#71717a' }}
                  >
                    T{idx + 1}
                  </div>
                  <div
                    className="text-[9px] font-bold truncate mt-1"
                    style={{ color: unlocked ? tier.color : '#71717a' }}
                  >
                    {tier.name}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main 2-Column Arena Setup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: RP Leaderboard + Random Battleground Rotation Info */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Combat Arena RP Leaderboard */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-white">Combat Arena RP Leaderboard</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Ranked by highest Competitive RP across NPC and Online matches.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={fetchLeaderboard}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLeaderboard ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {leaderboard.length === 0 ? (
              <div className="py-6 rounded-xl bg-zinc-950/70 border border-zinc-800 text-center text-xs text-zinc-500">
                {loadingLeaderboard
                  ? 'Loading Combat Arena RP rankings...'
                  : 'Complete a Combat Arena match to claim the #1 RP Leaderboard spot.'}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto pr-1">
                {leaderboard.map((entry, idx) => {
                  const tierInfo = getRankInfoForRp(entry.rp).tier;
                  const losses = Math.max(0, entry.matchesPlayed - entry.wins);
                  return (
                    <div
                      key={entry.userId}
                      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 ${
                        entry.isLocal
                          ? 'bg-amber-400/12 border-amber-400/60'
                          : idx === 0
                          ? 'bg-zinc-950 border-amber-400/35'
                          : 'bg-zinc-950/70 border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 text-xs font-mono font-black tabular-nums shrink-0 ${
                            idx === 0
                              ? 'text-amber-300'
                              : idx === 1
                              ? 'text-zinc-200'
                              : idx === 2
                              ? 'text-orange-300'
                              : 'text-zinc-500'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-white truncate">
                              {entry.displayName}
                            </span>
                            {entry.isLocal && (
                              <span className="text-[10px] font-black text-amber-400 shrink-0">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] flex items-center gap-2 tabular-nums">
                            <span className="font-bold" style={{ color: tierInfo.color }}>
                              {tierInfo.name}
                            </span>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-400">
                              {entry.wins}W-{losses}L
                            </span>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-400">{entry.totalKills} KO</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <div className="text-sm font-mono font-black text-amber-300">
                          {entry.rp.toLocaleString()} RP
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Random Battleground Pool (Read-Only) */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Shuffle className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-white">Random Battleground Rotation</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Maps are randomly selected when each match starts — no manual picking.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-400 tabular-nums shrink-0">
                {ARENA_MAPS_CATALOG.length} Arenas
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ARENA_MAPS_CATALOG.map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-zinc-200 truncate">
                      {m.icon} {m.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">{m.sizeLabel}</div>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-zinc-400 shrink-0">
                    {m.floorsCount > 1 ? `${m.floorsCount}F` : '1F'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Mode-Specific Match Controls */}
        <div className="lg:col-span-5 bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col gap-5">
          {opponentType === 'npc' ? (
            <>
              <div>
                <h3 className="text-base font-bold text-white">Big-Map Free-For-All vs NPCs</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Rival NPCs regenerate HP out of combat, hunt each other across a randomly chosen
                  arena, shoot only where they face, and stay out permanently once eliminated.
                </p>
              </div>

              {/* Random Map & Auto Lobby Notice */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Shuffle className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-zinc-200">
                      Arena Map (Randomly Selected)
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      Rolled automatically from {ARENA_MAPS_CATALOG.length} battlegrounds on start
                    </div>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-amber-400 shrink-0">
                  RANDOM
                </span>
              </div>

              {/* Auto Rank-Scaled NPC Skill */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-emerald-400" />
                    <span>NPC Skill (Auto-Scaled)</span>
                  </span>
                  <span
                    className="text-xs font-black tabular-nums"
                    style={{ color: rankNpcSkill.tier.color }}
                  >
                    {rankNpcSkill.label}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-snug tabular-nums">
                  Matches your current rank ({rankInfo.tier.name}) · Move {rankNpcSkill.speed} ·
                  Fire {Math.round((1 / rankNpcSkill.shootDelay) * 10) / 10}/s ·{' '}
                  {rankNpcSkill.rpMultiplier.toFixed(2)}x RP Bonus
                </p>
              </div>

              {/* Auto Lobby Size (Read-Only) */}
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-300">Lobby Size (Auto-Chosen)</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Sized automatically for the rolled map &amp; {rankInfo.tier.name} rank
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-sm font-black text-amber-400">
                    {npcCountRange.min}–{npcCountRange.max} NPCs
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {npcCountRange.min + 1}–{npcCountRange.max + 1} Fighters
                  </div>
                </div>
              </div>

              {/* Primary CTA */}
              <button
                type="button"
                onClick={handleStartNpcMatch}
                className="w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-sm uppercase tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-black" />
                <span>Start Random Arena Free-For-All</span>
              </button>
            </>
          ) : (
            <>
              <div>
                <h3 className="text-base font-bold text-white">
                  {format === '1v1' ? 'Online 1v1 Duel' : 'Online Free-For-All'}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Battle real players on randomly selected Arena maps with out-of-combat HP
                  regeneration, no time limit, and competitive Rank RP.
                </p>
              </div>

              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}

              {/* Handle */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-zinc-300">Your Callsign</label>
                <input
                  type="text"
                  maxLength={20}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-sky-400"
                  placeholder="Enter callsign..."
                />
              </div>

              {/* Host options */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800">
                {format === 'solos' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400">Max Players:</span>
                    <select
                      value={onlineMaxPlayers}
                      onChange={(e) => setOnlineMaxPlayers(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-bold text-white"
                    >
                      {[4, 6, 8, 12, 16].map((n) => (
                        <option key={n} value={n}>
                          {n} Players
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlineIsPublic((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      onlineIsPublic
                        ? 'bg-sky-400/20 text-sky-300 border border-sky-400/40'
                        : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {onlineIsPublic ? 'Public Server' : 'Private Code'}
                  </button>
                </div>
              </div>

              {/* Quick Match & Host Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleQuickOnline}
                  className="py-3 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Crosshair className="w-4 h-4" />
                  <span>{busyAction === 'quick' ? 'Searching...' : 'Quick Play Online'}</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleHostOnline}
                  className="py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-4 h-4" />
                  <span>{busyAction === 'host' ? 'Creating...' : 'Host Lobby'}</span>
                </button>
              </div>

              {/* Join by 4-digit code */}
              <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="4-digit code"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-mono font-bold text-white uppercase tracking-widest focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleJoinOnline(joinCode)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Join Code
                </button>
              </div>

              {/* Live Public Servers */}
              <div className="pt-3 border-t border-zinc-800 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-300">Live Online Servers</span>
                  <button
                    type="button"
                    onClick={fetchOnlineRooms}
                    className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="py-4 text-center text-xs text-zinc-500">
                    No open public lobbies right now. Click Quick Play Online or Host Lobby to
                    start one.
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
                    {publicRooms.map((rm) => {
                      const ha = rm.heistArena;
                      const styleTxt = ha?.style === '1v1' ? '1v1 Duel' : 'Free-For-All';
                      const maxCap = rm.maxPlayers ?? (ha?.style === '1v1' ? 2 : 16);
                      const full = rm.players.length >= maxCap;
                      return (
                        <div
                          key={rm.code}
                          className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {ha?.targetName || rm.serverName || `Arena #${rm.code}`}
                            </div>
                            <div className="text-[11px] text-zinc-400 tabular-nums">
                              {styleTxt} · #{rm.code} · {rm.players.length}/{maxCap} players
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={full || busyAction !== null}
                            onClick={() => handleJoinOnline(rm.code)}
                            className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-zinc-800 disabled:text-zinc-500 text-black text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {full ? 'Full' : 'Join'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenOnlineArenaModal}
                  className="text-xs font-semibold text-zinc-400 hover:text-white underline text-left cursor-pointer mt-1"
                >
                  Open Full Lobby &amp; Chat Window
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
