import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  DoorOpen,
  Globe,
  Lock,
  Play,
  RefreshCw,
  Send,
  Shuffle,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { getRankInfoForRp } from '../game/arenaRanks';
import {
  ArenaLeaderboardEntry,
  loadArenaRpLeaderboard,
} from '../services/firebase';
import {
  ChatMessage,
  HeistArenaStyle,
  multiplayerService,
  RoomPublicState,
} from '../services/multiplayerService';
import {
  ARENA_MAPS_CATALOG,
  buildHeistArenaSeedPayload,
  pickRandomArenaMap,
} from './heistFloorplans';

interface HeistArenaMultiplayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnterArenaMatch: (room: RoomPublicState) => void;
  onLeaveArena?: () => void;
  defaultPlayerName: string;
}

export const HeistArenaMultiplayerModal: React.FC<HeistArenaMultiplayerModalProps> = ({
  isOpen,
  onClose,
  onEnterArenaMatch,
  onLeaveArena,
  defaultPlayerName,
}) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'host' | 'leaderboard'>('browse');
  const [playerName, setPlayerName] = useState<string>(defaultPlayerName || 'Striker');
  const [joinCode, setJoinCode] = useState<string>('');
  const [publicRooms, setPublicRooms] = useState<RoomPublicState[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState<boolean>(false);
  const [leaderboard, setLeaderboard] = useState<ArenaLeaderboardEntry[]>([]);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Host Configuration State
  const [hostStyle, setHostStyle] = useState<HeistArenaStyle>('1v1');
  const [hostMaxPlayers, setHostMaxPlayers] = useState<number>(12);
  const [hostServerName, setHostServerName] = useState<string>('');
  const [hostIsPublic, setHostIsPublic] = useState<boolean>(true);

  // Connected Lobby State
  const [room, setRoom] = useState<RoomPublicState | null>(() => {
    const cur = multiplayerService.getRoom();
    return cur?.mode === 'heist_arena' ? cur : null;
  });
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    setIsLoadingLeaderboard(true);
    try {
      const entries = await loadArenaRpLeaderboard(25);
      setLeaderboard(entries);
    } finally {
      setIsLoadingLeaderboard(false);
    }
  }, []);

  useEffect(() => {
    if (defaultPlayerName && (!playerName || playerName === 'Striker')) {
      setPlayerName(defaultPlayerName);
    }
  }, [defaultPlayerName]);

  const fetchRooms = async () => {
    setIsLoadingRooms(true);
    const list = await multiplayerService.listHeistRooms();
    setPublicRooms(list);
    setIsLoadingRooms(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    multiplayerService.connect();
    const existing = multiplayerService.getRoom();
    if (existing && existing.mode === 'heist_arena') {
      setRoom(existing);
      setChatMessages(existing.chat || []);
      if (existing.heistArena?.matchState === 'playing') {
        onEnterArenaMatch(existing);
        onClose();
        return;
      }
    } else {
      setRoom(null);
      setChatMessages([]);
    }

    fetchRooms();
    fetchLeaderboard();
    const interval = setInterval(fetchRooms, 4500);

    const unsubRoom = multiplayerService.subscribeRoom((r) => {
      if (r && r.mode === 'heist_arena') {
        setRoom(r);
        if (r.heistArena?.matchState === 'playing') {
          onEnterArenaMatch(r);
          onClose();
        }
      } else {
        setRoom(null);
      }
    });

    const unsubMatchStart = multiplayerService.onHeistMatchStarted((startedRoom) => {
      if (startedRoom.mode === 'heist_arena') {
        onEnterArenaMatch(startedRoom);
        onClose();
      }
    });

    const unsubChat = multiplayerService.onChat((msg) => {
      setChatMessages((prev) => [...prev.slice(-45), msg]);
    });

    const unsubErr = multiplayerService.onError((err) => {
      setErrorMsg(err);
    });

    return () => {
      clearInterval(interval);
      unsubRoom();
      unsubMatchStart();
      unsubChat();
      unsubErr();
    };
  }, [isOpen]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  if (!isOpen) return null;

  const cleanName = playerName.trim() || 'Striker';
  const localId = multiplayerService.getLocalPlayerId();
  const isHost = Boolean(room && localId && room.hostId === localId);
  const localPlayer = room?.players.find((p) => p.id === localId) || null;
  const arena = room?.heistArena;

  const handleQuickJoin = async (style: HeistArenaStyle) => {
    setErrorMsg(null);
    setBusyAction(style);
    const t = pickRandomArenaMap();
    const res = await multiplayerService.quickJoinHeistRoom({
      style,
      maxPlayers: style === '1v1' ? 2 : 12,
      isPublic: true,
      targetId: t.id,
      targetName: t.name,
      targetCategory: 'ARENA',
      payoutCash: 0,
      streetLocation: t.sizeLabel,
      icon: t.icon,
      botsEnabled: false,
      player: { name: cleanName },
    });
    setBusyAction(null);
    if (!res.success || !res.room) {
      setErrorMsg(res.error || 'Could not quick-join a Combat Arena lobby.');
      return;
    }
    setRoom(res.room);
    setChatMessages(res.room.chat || []);
  };

  const handleJoinByCode = async (codeToJoin: string) => {
    setErrorMsg(null);
    setBusyAction('join');
    const res = await multiplayerService.joinHeistRoom({
      code: codeToJoin,
      player: { name: cleanName },
    });
    setBusyAction(null);
    if (!res.success || !res.room) {
      setErrorMsg(res.error || 'Could not join Combat Arena lobby.');
      return;
    }
    setRoom(res.room);
    setChatMessages(res.room.chat || []);
  };

  const handleHostCreate = async () => {
    const randomMap = pickRandomArenaMap();
    setErrorMsg(null);
    setBusyAction('host');
    const res = await multiplayerService.hostHeistRoom({
      style: hostStyle,
      serverName:
        hostServerName.trim() ||
        `${cleanName}'s ${hostStyle === '1v1' ? '1v1 Duel' : 'Free-For-All'}`,
      isPublic: hostIsPublic,
      maxPlayers: hostStyle === '1v1' ? 2 : hostMaxPlayers,
      targetId: randomMap.id,
      targetName: randomMap.name,
      targetCategory: 'ARENA',
      payoutCash: 0,
      streetLocation: randomMap.sizeLabel,
      icon: randomMap.icon,
      botsEnabled: false,
      player: { name: cleanName },
    });
    setBusyAction(null);
    if (!res.success || !res.room) {
      setErrorMsg(res.error || 'Failed to create Combat Arena lobby.');
      return;
    }
    setRoom(res.room);
    setChatMessages(res.room.chat || []);
  };

  const handleStartMatch = async () => {
    if (!room || !arena) return;
    setErrorMsg(null);
    setBusyAction('start');
    const seed = buildHeistArenaSeedPayload(
      {
        id: arena.targetId,
        name: arena.targetName,
        category: 'ARENA',
        payoutCash: 0,
      },
      false
    );
    const res = await multiplayerService.startHeistMatch(seed);
    setBusyAction(null);
    if (!res.success) {
      setErrorMsg(res.error || 'Could not start match.');
    }
  };

  const handleLeaveLobby = () => {
    multiplayerService.leaveRoom();
    setRoom(null);
    setChatMessages([]);
    onLeaveArena?.();
    fetchRooms();
  };

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    multiplayerService.sendChat(chatInput.trim());
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="px-5 py-4 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
              <Swords className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                Combat Arena Multiplayer
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Top-Down PvP Duels (1v1) &amp; Free-For-All (Up to 16 Players) · No Time Limit ·
                HP Regen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mx-5 mt-4 px-3.5 py-2.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-semibold flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-300 hover:text-white font-bold cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5">
          {room && arena ? (
            /* ACTIVE LOBBY VIEW */
            <div className="flex flex-col gap-4">
              {/* Top Room Info Bar */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-amber-400 text-black font-black text-[10px] uppercase tracking-wider">
                      {arena.style === '1v1' ? '1v1 DUEL' : 'SOLOS FFA'}
                    </span>
                    <span className="text-sm font-black text-white truncate">
                      {room.serverName || `Arena #${room.code}`}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      {arena.icon} {arena.targetName}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">
                      Players {room.players.length}/
                      {room.maxPlayers || (arena.style === '1v1' ? 2 : 12)}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">No Time Limit</span>
                    <span>·</span>
                    <span className="text-cyan-300">
                      Pure PvP · HP Regen · No Guard Bots
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-3 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-amber-400/50 text-amber-300 font-mono font-black text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                  >
                    <span>#{room.code}</span>
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleLeaveLobby}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-red-950/70 border border-zinc-700 hover:border-red-500/50 text-zinc-200 hover:text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>Leave</span>
                  </button>
                </div>
              </div>

              {/* Host Live Config Controls */}
              {isHost && (
                <div className="p-3.5 rounded-xl bg-zinc-900/70 border border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                      Mode
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['1v1', 'solos'] as HeistArenaStyle[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => multiplayerService.updateHeistConfig({ style: st })}
                          className={`py-1.5 px-2 rounded-lg text-xs font-bold cursor-pointer border whitespace-nowrap ${
                            arena.style === st
                              ? 'bg-amber-400 text-black border-amber-300'
                              : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                          }`}
                        >
                          {st === '1v1' ? '1v1 Duel (2P)' : 'Free-For-All'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                      Arena Map
                    </label>
                    <div className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs font-semibold text-amber-300 flex items-center gap-2">
                      <Shuffle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Randomly Selected ({arena.targetName})</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Roster + Chat Split */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Player Roster */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-amber-400" />
                      Fighters in Lobby
                    </span>
                    <span className="text-xs font-mono font-bold text-amber-400 tabular-nums">
                      {room.players.length}/
                      {room.maxPlayers || (arena.style === '1v1' ? 2 : 12)}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                    {room.players.map((p) => {
                      const isMe = p.id === localId;
                      return (
                        <div
                          key={p.id}
                          className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                            isMe
                              ? 'bg-amber-500/10 border-amber-400/40'
                              : 'bg-zinc-950 border-zinc-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0 border border-white/30"
                              style={{ backgroundColor: p.arenaColor || p.teamColor || '#facc15' }}
                            />
                            <span className="text-xs font-bold text-white truncate">{p.name}</span>
                            {isMe && (
                              <span className="text-[10px] font-black text-amber-400 shrink-0">
                                YOU
                              </span>
                            )}
                            {p.isHost && (
                              <span className="text-[10px] font-bold text-cyan-400 shrink-0">
                                HOST
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-black uppercase shrink-0 ${
                              p.isReady ? 'text-emerald-400' : 'text-zinc-500'
                            }`}
                          >
                            {p.isReady ? 'READY' : 'WAITING'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Lobby Chat */}
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between gap-2.5">
                  <div className="text-xs font-black uppercase tracking-wider text-zinc-300 border-b border-zinc-800 pb-2">
                    Lobby Comms
                  </div>
                  <div className="flex-1 h-40 overflow-y-auto flex flex-col gap-1.5 pr-1 text-xs">
                    {chatMessages.length === 0 ? (
                      <div className="text-zinc-500 text-[11px] my-auto text-center">
                        Share code <span className="font-mono text-amber-400">#{room.code}</span> to
                        challenge friends in 1v1 or Free-For-All!
                      </div>
                    ) : (
                      chatMessages.map((m, idx) => (
                        <div key={idx} className="leading-snug">
                          <span
                            className="font-bold mr-1.5"
                            style={{ color: m.isSystem ? '#facc15' : m.teamColor || '#38bdf8' }}
                          >
                            {m.sender}:
                          </span>
                          <span className={m.isSystem ? 'text-zinc-300' : 'text-zinc-200'}>
                            {m.text}
                          </span>
                        </div>
                      ))
                    )}
                    <div ref={chatBottomRef} />
                  </div>
                  <form onSubmit={handleSendChat} className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Send message to lobby..."
                      maxLength={120}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Start / Ready Action Bar */}
              <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-zinc-400">
                  {room.players.length < 2
                    ? 'Waiting for at least 1 other real player to join before starting.'
                    : isHost
                    ? 'All set! Launch the Combat Arena match when ready.'
                    : 'Waiting for the Host to start the Combat Arena match.'}
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                  {!isHost && (
                    <button
                      type="button"
                      onClick={() => multiplayerService.toggleHeistReady(!localPlayer?.isReady)}
                      className={`px-4 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 border ${
                        localPlayer?.isReady
                          ? 'bg-emerald-500 text-black border-emerald-400'
                          : 'bg-zinc-800 hover:bg-zinc-700 text-white border-zinc-700'
                      }`}
                    >
                      {localPlayer?.isReady ? 'Ready ✓' : 'Ready Up'}
                    </button>
                  )}
                  {isHost && (
                    <button
                      type="button"
                      disabled={room.players.length < 2 || busyAction === 'start'}
                      onClick={handleStartMatch}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>
                        {room.players.length < 2
                          ? 'Need 2+ Players'
                          : busyAction === 'start'
                          ? 'Starting...'
                          : `Start ${arena.style === '1v1' ? '1v1 Duel' : 'Free-For-All'}`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* BROWSE / QUICK PLAY / HOST VIEW */
            <div className="flex flex-col gap-5">
              {/* Player Name + Quick Play Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Your Fighter Callsign
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    maxLength={24}
                    placeholder="Enter callsign"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                  />
                  <span className="text-[11px] text-zinc-500">
                    Real WebSocket PvP · Respawns &amp; Rank RP
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-zinc-900 border border-amber-400/35 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white flex items-center gap-1.5">
                        <Crosshair className="w-4 h-4 text-amber-400" />
                        1v1 Arena Duel
                      </span>
                      <span className="text-[11px] font-mono font-bold text-amber-400 tabular-nums">
                        2 Players · No Limit
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Head-to-head tactical firefight with out-of-combat HP regen. Last survivor wins.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleQuickJoin('1v1')}
                    className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
                  >
                    {busyAction === '1v1' ? 'Matchmaking...' : 'Quick Play 1v1'}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-zinc-900 border border-emerald-400/35 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black text-white flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-emerald-400" />
                        Free-For-All Arena
                      </span>
                      <span className="text-[11px] font-mono font-bold text-emerald-400 tabular-nums">
                        Up to 16P · No Limit
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Every fighter for themselves on huge maps with HP regen and permanent KO rounds.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => handleQuickJoin('solos')}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap"
                  >
                    {busyAction === 'solos' ? 'Matchmaking...' : 'Quick Play FFA'}
                  </button>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('browse')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 border ${
                    activeTab === 'browse'
                      ? 'bg-zinc-100 text-zinc-950 border-white'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  Browse &amp; Join Lobbies
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('host')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 border ${
                    activeTab === 'host'
                      ? 'bg-amber-400 text-black border-amber-300'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  Host Custom Arena
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('leaderboard');
                    fetchLeaderboard();
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 border flex items-center gap-1.5 ${
                    activeTab === 'leaderboard'
                      ? 'bg-emerald-400 text-black border-emerald-300'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>RP Leaderboard</span>
                </button>
              </div>

              {activeTab === 'browse' ? (
                <div className="flex flex-col gap-4">
                  {/* Direct 4-digit Code Join */}
                  <div className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <div className="text-xs font-bold text-zinc-300">
                      Have a friend’s 4-digit Arena Code?
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) =>
                          setJoinCode(
                            e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
                          )
                        }
                        placeholder="CODE"
                        maxLength={4}
                        className="w-28 px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-center font-mono font-black text-sm tracking-widest text-amber-300 uppercase focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        disabled={joinCode.length !== 4 || busyAction !== null}
                        onClick={() => handleJoinByCode(joinCode)}
                        className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-zinc-800 disabled:text-zinc-500 text-black font-black text-xs uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        Join Arena
                      </button>
                    </div>
                  </div>

                  {/* Open Arenas List */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-zinc-400">
                        Live Public Combat Arenas ({publicRooms.length})
                      </span>
                      <button
                        type="button"
                        onClick={fetchRooms}
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isLoadingRooms ? 'animate-spin' : ''}`}
                        />
                        <span>Refresh</span>
                      </button>
                    </div>

                    {publicRooms.length === 0 ? (
                      <div className="p-8 rounded-xl bg-zinc-900/50 border border-dashed border-zinc-800 text-center flex flex-col items-center gap-2">
                        <span className="text-sm font-bold text-zinc-300">
                          No public Combat Arena lobbies open right now.
                        </span>
                        <span className="text-xs text-zinc-500">
                          Click Quick Play 1v1, Quick Play FFA, or Host Custom Arena to open one!
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {publicRooms.map((r) => {
                          const ha = r.heistArena;
                          if (!ha) return null;
                          const maxP = r.maxPlayers || (ha.style === '1v1' ? 2 : 12);
                          const isFull = r.players.length >= maxP;
                          const inProgress = ha.matchState === 'playing';
                          return (
                            <div
                              key={r.code}
                              className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                      ha.style === '1v1'
                                        ? 'bg-amber-400 text-black'
                                        : 'bg-emerald-400 text-black'
                                    }`}
                                  >
                                    {ha.style === '1v1' ? '1V1' : 'FFA'}
                                  </span>
                                  <span className="text-xs font-black text-white truncate">
                                    {r.serverName || `Arena #${r.code}`}
                                  </span>
                                </div>
                                <div className="text-[11px] text-zinc-400 mt-1 truncate">
                                  {ha.icon} {ha.targetName}
                                </div>
                                <div className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-2 tabular-nums">
                                  <span className="font-mono text-amber-300">#{r.code}</span>
                                  <span>·</span>
                                  <span>
                                    {r.players.length}/{maxP} Players
                                  </span>
                                  <span>·</span>
                                  <span>Pure PvP · HP Regen</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={isFull || inProgress || busyAction !== null}
                                onClick={() => handleJoinByCode(r.code)}
                                className="px-3 py-2 rounded-lg bg-zinc-100 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-black text-xs uppercase cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                              >
                                {inProgress ? 'In Game' : isFull ? 'Full' : 'Join'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : activeTab === 'leaderboard' ? (
                <div className="flex flex-col gap-3 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-black text-white">Combat Arena RP Leaderboard</div>
                      <div className="text-xs text-zinc-400">
                        Top fighters ranked by Competitive RP across NPC and Online matches.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={fetchLeaderboard}
                      className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingLeaderboard ? 'animate-spin' : ''}`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {leaderboard.length === 0 ? (
                    <div className="py-8 rounded-xl bg-zinc-950 border border-zinc-800 text-center text-xs text-zinc-500">
                      {isLoadingLeaderboard
                        ? 'Loading Combat Arena RP rankings...'
                        : 'No RP leaderboard entries yet. Finish a match to rank up!'}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-80 overflow-y-auto pr-1">
                      {leaderboard.map((entry, idx) => {
                        const tier = getRankInfoForRp(entry.rp).tier;
                        const losses = Math.max(0, entry.matchesPlayed - entry.wins);
                        return (
                          <div
                            key={entry.userId}
                            className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 ${
                              entry.isLocal
                                ? 'bg-amber-400/12 border-amber-400/60'
                                : 'bg-zinc-950 border-zinc-800'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-7 text-xs font-mono font-black text-amber-300 tabular-nums shrink-0">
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
                                  <span className="font-bold" style={{ color: tier.color }}>
                                    {tier.name}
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
                            <span className="text-sm font-mono font-black text-amber-300 tabular-nums shrink-0">
                              {entry.rp.toLocaleString()} RP
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* HOST CUSTOM ARENA TAB */
                <div className="flex flex-col gap-4 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
                        Match Format
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setHostStyle('1v1')}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                            hostStyle === '1v1'
                              ? 'bg-amber-400/15 border-amber-400 text-white'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-black">1v1 Duel</div>
                          <div className="text-[11px] text-zinc-400">2 Players · No Time Limit</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHostStyle('solos')}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                            hostStyle === 'solos'
                              ? 'bg-emerald-400/15 border-emerald-400 text-white'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-black">Free-For-All</div>
                          <div className="text-[11px] text-zinc-400">4–16 Players · No Time Limit</div>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                          Lobby Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={hostServerName}
                          onChange={(e) => setHostServerName(e.target.value)}
                          placeholder={`${cleanName}'s ${
                            hostStyle === '1v1' ? '1v1 Duel' : 'Free-For-All'
                          }`}
                          maxLength={40}
                          className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      {hostStyle === 'solos' && (
                        <div>
                          <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                            Max Players
                          </label>
                          <div className="flex items-center gap-1.5">
                            {[4, 6, 8, 12, 16].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setHostMaxPlayers(cnt)}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold border cursor-pointer tabular-nums ${
                                  hostMaxPlayers === cnt
                                    ? 'bg-emerald-400 text-black border-emerald-300'
                                    : 'bg-zinc-950 text-zinc-300 border-zinc-800'
                                }`}
                              >
                                {cnt}P
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Random Battleground Map Notice */}
                  <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Shuffle className="w-4 h-4 text-amber-400 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-white">
                          Arena Battleground (Randomly Selected)
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          A random map from {ARENA_MAPS_CATALOG.length} battlegrounds is chosen automatically for every lobby &amp; rematch.
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-amber-400 shrink-0">
                      RANDOM
                    </span>
                  </div>

                  {/* Visibility */}
                  <div className="grid grid-cols-1 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                        Visibility
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setHostIsPublic(true)}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                            hostIsPublic
                              ? 'bg-zinc-100 text-zinc-950 border-white'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Public Server</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHostIsPublic(false)}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                            !hostIsPublic
                              ? 'bg-amber-400/15 border-amber-400 text-amber-200'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                          }`}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Private Code</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={handleHostCreate}
                      className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {busyAction === 'host' ? 'Creating Lobby...' : 'Create Arena Lobby'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
