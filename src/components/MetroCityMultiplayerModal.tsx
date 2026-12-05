import React, { useEffect, useState, useCallback } from 'react';
import {
  Globe,
  Shield,
  Users,
  Copy,
  Check,
  RefreshCw,
  LogIn,
  Plus,
  Send,
  LogOut,
  X,
  Lock,
  Unlock,
  Car,
  Zap,
  Siren,
  UserPlus,
  Handshake,
} from 'lucide-react';
import {
  multiplayerService,
  RoomPublicState,
  ChatMessage,
  MetroServerStyle,
} from '../services/multiplayerService';
import {
  CITY_STREET_CARS,
  loadMetroCitySave,
} from '../game/cityTrafficBuilder';

interface MetroCityMultiplayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnterMetroServer: (room: RoomPublicState) => void;
  onLeaveMetroServer?: () => void;
  defaultDriverName: string;
  isCurrentlyInCity?: boolean;
  onSwitchInCityRole?: (role: 'cop' | 'civilian') => void;
}

export const MetroCityMultiplayerModal: React.FC<MetroCityMultiplayerModalProps> = ({
  isOpen,
  onClose,
  onEnterMetroServer,
  onLeaveMetroServer,
  defaultDriverName,
  isCurrentlyInCity = false,
  onSwitchInCityRole,
}) => {
  const [activeTab, setActiveTab] = useState<'join' | 'host'>('join');
  const [room, setRoom] = useState<RoomPublicState | null>(() => {
    const r = multiplayerService.getRoom();
    return r && r.mode === 'metro_city' ? r : null;
  });
  const [publicServers, setPublicServers] = useState<RoomPublicState[]>([]);
  const [isLoadingServers, setIsLoadingServers] = useState(false);

  const [driverName, setDriverName] = useState<string>(() => {
    try {
      return localStorage.getItem('metro_mp_driver_name') || defaultDriverName || 'Street Driver';
    } catch {
      return defaultDriverName || 'Street Driver';
    }
  });
  const [selectedRole, setSelectedRole] = useState<'civilian' | 'cop'>('civilian');
  const [joinCode, setJoinCode] = useState('');
  const [metroStyle, setMetroStyle] = useState<MetroServerStyle>('regular');
  const [serverName, setServerName] = useState<string>(() => `${defaultDriverName || 'Metro'}'s Metro City`);
  const [isPublicServer, setIsPublicServer] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(16);
  const [aiPoliceEnabled, setAiPoliceEnabled] = useState(true);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [crewFeedback, setCrewFeedback] = useState<string | null>(null);
  const [invitedPeerIds, setInvitedPeerIds] = useState<Record<string, number>>({});
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const citySave = loadMetroCitySave();
  const activeCar = CITY_STREET_CARS.find((c) => c.id === citySave.selectedCarId) || CITY_STREET_CARS[0];
  const activeTrimId = citySave.activeTrimByCar?.[activeCar.id] || activeCar.trims[0]?.id;
  const bodyColorHex = citySave.customPaintByCar?.[activeCar.id] || activeCar.defaultColor;

  const refreshServers = useCallback(async () => {
    setIsLoadingServers(true);
    try {
      const list = await multiplayerService.listMetroServers();
      setPublicServers(list);
    } finally {
      setIsLoadingServers(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const existing = multiplayerService.getRoom();
    if (existing && existing.mode === 'metro_city') {
      setRoom(existing);
      setChatMessages(existing.chat || []);
    } else {
      setRoom(null);
      setChatMessages([]);
    }
    multiplayerService.connect();
    refreshServers();

    const unsubRoom = multiplayerService.subscribeRoom((updated) => {
      if (updated && updated.mode === 'metro_city') {
        setRoom(updated);
      } else {
        setRoom(null);
      }
    });
    const unsubChat = multiplayerService.onChat((msg) => {
      setChatMessages((prev) => [...prev.slice(-45), msg]);
    });
    const unsubErr = multiplayerService.onError((err) => {
      setErrorMsg(err);
    });

    const interval = setInterval(() => {
      if (!multiplayerService.getRoom() || multiplayerService.getRoom()?.mode !== 'metro_city') {
        refreshServers();
      }
    }, 4000);

    return () => {
      unsubRoom();
      unsubChat();
      unsubErr();
      clearInterval(interval);
    };
  }, [isOpen, refreshServers]);

  if (!isOpen) return null;

  const saveDriverNameLocal = (val: string) => {
    setDriverName(val);
    try {
      localStorage.setItem('metro_mp_driver_name', val);
    } catch {}
  };

  const buildPlayerPayload = (roleOverride?: 'cop' | 'civilian') => ({
    name: driverName.trim() || defaultDriverName || 'Street Driver',
    role: roleOverride || selectedRole,
    streetCarId: activeCar.id,
    trimId: activeTrimId,
    bodyColorHex,
  });

  const handleSelectMetroStyle = (nextStyle: MetroServerStyle) => {
    setMetroStyle(nextStyle);
    const defaultPrefix = defaultDriverName || 'Metro';
    if (nextStyle === 'regular') {
      setAiPoliceEnabled(true);
      if (serverName === `${defaultPrefix}'s Cops & Robbers`) {
        setServerName(`${defaultPrefix}'s Metro City`);
      }
    } else {
      setAiPoliceEnabled(false);
      if (serverName === `${defaultPrefix}'s Metro City`) {
        setServerName(`${defaultPrefix}'s Cops & Robbers`);
      }
    }
  };

  const handleHostServer = async () => {
    setErrorMsg(null);
    setBusyAction('host');
    try {
      const res = await multiplayerService.hostMetroServer({
        serverName: serverName.trim() || `${driverName.trim() || 'Metro'}'s Metro City`,
        metroStyle,
        isPublic: isPublicServer,
        maxPlayers,
        aiPoliceEnabled,
        player: buildPlayerPayload(),
      });
      if (!res.success || !res.room) {
        setErrorMsg(res.error || 'Could not create Metro City server.');
        return;
      }
      setRoom(res.room);
      setChatMessages(res.room.chat || []);
      onEnterMetroServer(res.room);
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinByCode = async (targetCode?: string) => {
    const codeToUse = (targetCode ?? joinCode).trim().toUpperCase();
    if (codeToUse.length !== 4) {
      setErrorMsg('Enter a 4-digit server code to join.');
      return;
    }
    setErrorMsg(null);
    setBusyAction(`join_${codeToUse}`);
    try {
      const res = await multiplayerService.joinMetroServer({
        code: codeToUse,
        player: buildPlayerPayload(),
      });
      if (!res.success || !res.room) {
        setErrorMsg(res.error || `Could not join server #${codeToUse}.`);
        return;
      }
      setRoom(res.room);
      setChatMessages(res.room.chat || []);
      onEnterMetroServer(res.room);
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuickJoin = async () => {
    setErrorMsg(null);
    setBusyAction('quick');
    try {
      const res = await multiplayerService.quickJoinMetroServer({
        serverName: `${driverName.trim() || 'Metro'}'s Metro City`,
        metroStyle: 'regular',
        maxPlayers: 16,
        aiPoliceEnabled: true,
        player: buildPlayerPayload(),
      });
      if (!res.success || !res.room) {
        setErrorMsg(res.error || 'Quick Join failed.');
        return;
      }
      setRoom(res.room);
      setChatMessages(res.room.chat || []);
      onEnterMetroServer(res.room);
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = () => {
    if (!room?.code) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleRoleSwitchInRoom = async (nextRole: 'cop' | 'civilian') => {
    setErrorMsg(null);
    const res = await multiplayerService.setMetroRole(nextRole);
    if (!res.success) {
      setErrorMsg(res.error || 'Cannot switch role right now.');
      return;
    }
    onSwitchInCityRole?.(nextRole);
  };

  const handleLeaveServer = () => {
    multiplayerService.leaveRoom();
    setRoom(null);
    onLeaveMetroServer?.();
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    multiplayerService.sendChat(chatInput.trim());
    setChatInput('');
  };

  const handleCreateCrew = async () => {
    setErrorMsg(null);
    setCrewFeedback(null);
    setBusyAction('crew_create');
    try {
      const res = await multiplayerService.crewAction('create');
      if (!res.success) {
        setErrorMsg(res.error || 'Could not create Heist Crew.');
      } else {
        setCrewFeedback('Heist Crew formed. Invite or have friends join to split payouts and escalate bots.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoinCrew = async (crewId: string) => {
    setErrorMsg(null);
    setCrewFeedback(null);
    setBusyAction(`crew_join_${crewId}`);
    try {
      const res = await multiplayerService.crewAction('join', { crewId });
      if (!res.success) {
        setErrorMsg(res.error || 'Could not join Heist Crew.');
      } else {
        setCrewFeedback('Joined Heist Crew! Bank heist payouts will split evenly across crewmates.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleLeaveCrew = async () => {
    setErrorMsg(null);
    setCrewFeedback(null);
    setBusyAction('crew_leave');
    try {
      const res = await multiplayerService.crewAction('leave');
      if (!res.success) {
        setErrorMsg(res.error || 'Could not leave Heist Crew.');
      } else {
        setCrewFeedback('Left Heist Crew.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleInviteToCrew = async (targetPlayerId: string, targetName: string) => {
    setErrorMsg(null);
    setCrewFeedback(null);
    if (!localPlayer?.crewId) {
      const createRes = await multiplayerService.crewAction('create');
      if (!createRes.success) {
        setErrorMsg(createRes.error || 'Create a crew first before inviting.');
        return;
      }
    }
    multiplayerService.sendCrewInvite(targetPlayerId);
    setInvitedPeerIds((prev) => ({ ...prev, [targetPlayerId]: Date.now() }));
    setCrewFeedback(`Sent crew invite to ${targetName}.`);
  };

  const localPlayerId = multiplayerService.getLocalPlayerId();
  const localPlayer = room?.players.find((p) => p.id === localPlayerId);
  const localIsCop = Boolean(localPlayer?.isPoliceOnDuty || localPlayer?.role === 'cop');
  const localCrewId = localPlayer?.crewId || null;
  const localCrewName = localPlayer?.crewName || null;
  const localCrewMembers = localCrewId && room
    ? room.players.filter((p) => p.crewId === localCrewId)
    : [];
  const serverMaxCrewSize = room
    ? Math.max(
        1,
        ...Object.values(
          room.players.reduce<Record<string, number>>((acc, p) => {
            if (p.crewId) acc[p.crewId] = (acc[p.crewId] || 0) + 1;
            return acc;
          }, {})
        )
      )
    : 1;
  const extraBotLevel = Math.max(0, serverMaxCrewSize - 1);
  const extraCopsDeployed = room?.aiPoliceEnabled === false ? 0 : Math.min(20, extraBotLevel * 5);
  const extraStreetBotsDeployed = Math.min(48, extraBotLevel * 16);

  return (
    <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl bg-zinc-950 border border-sky-500/35 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-zinc-100">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-950 via-zinc-900 to-sky-950/60 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center text-sky-300 shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
                METRO CITY ONLINE MULTIPLAYER
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Host or join live servers · Cops vs. Bank Robbers · Real-time arrests &amp; pursuits
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close multiplayer modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 px-3.5 py-2.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-medium flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-red-300 hover:text-white font-bold cursor-pointer shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {/* Active Server View vs Browser/Host View */}
        {room ? (
          <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-zinc-900/90 border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-sky-400 font-mono font-bold uppercase">
                  <span>{room.metroStyle === 'cops_and_robbers' ? 'Cops & Robbers PvP' : 'Regular Metro City'}</span>
                  <span className="text-zinc-600">·</span>
                  <span className="text-zinc-300">{room.isPublic === false ? 'Private' : 'Public'}</span>
                  <span className="text-zinc-600">·</span>
                  <span className="tabular-nums text-emerald-300">
                    {room.players.length}/{room.maxPlayers || 16} Online
                  </span>
                </div>
                <h3 className="text-lg font-black text-white truncate mt-0.5">
                  {room.serverName || `Metro City #${room.code}`}
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-zinc-400 font-mono">
                  <span>
                    AI Patrol Cops: <strong className="text-zinc-200">{room.aiPoliceEnabled === false ? 'OFF (PvP Only)' : 'ON'}</strong>
                  </span>
                  <span className="text-zinc-600">·</span>
                  <span className="tabular-nums">
                    Bot Escalation: <strong className={extraBotLevel > 0 ? 'text-amber-300' : 'text-zinc-200'}>x{serverMaxCrewSize}</strong>
                    {extraBotLevel > 0 ? ` (+${extraCopsDeployed} AI Cops, +${extraStreetBotsDeployed} Street Bots)` : ' (Standard Traffic)'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3.5 py-2 rounded-xl bg-black border border-sky-400/50 hover:border-sky-300 text-sky-300 font-mono font-black text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                >
                  <span>#{room.code}</span>
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                {!isCurrentlyInCity && (
                  <button
                    type="button"
                    onClick={() => {
                      onEnterMetroServer(room);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Enter Server
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLeaveServer}
                  className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white border border-white/10 font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Leave Server</span>
                </button>
              </div>
            </div>

            {/* Role Toggle Bar */}
            <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white">Your Active Role in Server</div>
                <div className="text-[11px] text-zinc-400">
                  Switch between MCPD Police Officer (arrest robbers with [F]) and Street Driver / Robber (rob banks with [R])
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRoleSwitchInRoom('civilian')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase border cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    localPlayer?.role !== 'cop' && !localPlayer?.isPoliceOnDuty
                      ? 'bg-amber-500 text-black border-amber-300 shadow-lg'
                      : 'bg-zinc-900 text-zinc-300 border-white/10 hover:text-white'
                  }`}
                >
                  Street Driver / Robber
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitchInRoom('cop')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase border cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    localPlayer?.role === 'cop' || localPlayer?.isPoliceOnDuty
                      ? 'bg-sky-500 text-black border-sky-300 shadow-lg'
                      : 'bg-zinc-900 text-sky-300 border-sky-500/30 hover:bg-sky-950'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>MCPD Officer</span>
                </button>
              </div>
            </div>

            {/* Heist Crew & Team Up Bar */}
            <div className="p-3.5 rounded-2xl bg-zinc-900/75 border border-emerald-500/25 flex flex-col gap-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5 uppercase tracking-wide">
                    <Handshake className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {localCrewId
                        ? `${localCrewName || 'Heist Crew'} (${localCrewMembers.length}/6)`
                        : 'Heist Crew & Team Up'}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {localIsCop
                      ? 'MCPD Officers enforce the law solo or alongside AI patrol units. Switch to Street Driver to join a Heist Crew.'
                      : localCrewId
                      ? `Equal ${localCrewMembers.length}-way cash split on safehouse getaway · Crewmates cannot arrest each other · Escalates AI cops & street bots`
                      : 'Team up with other drivers (up to 6) to split bank heist payouts evenly and trigger larger AI police & street bot responses.'}
                  </div>
                </div>
                {!localIsCop && (
                  <div className="flex items-center gap-2 shrink-0">
                    {localCrewId ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleLeaveCrew}
                        className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white border border-white/10 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Leave Crew
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleCreateCrew}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{busyAction === 'crew_create' ? 'Creating...' : 'Create Heist Crew'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              {crewFeedback && (
                <div className="text-[11px] font-medium text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg px-3 py-1.5">
                  {crewFeedback}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Roster */}
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-white/10 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-400" />
                    Connected Players ({room.players.length})
                  </span>
                </div>
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {room.players.map((p) => {
                    const isSelf = p.id === localPlayerId;
                    const isCop = p.isPoliceOnDuty || p.role === 'cop';
                    const isRobbing = Boolean(p.isRobbingBank);
                    const hasLoot = (p.carryingLoot || 0) > 0;
                    const isSameCrew = Boolean(localCrewId && p.crewId && p.crewId === localCrewId);
                    const recentlyInvited = Boolean(
                      invitedPeerIds[p.id] && Date.now() - invitedPeerIds[p.id] < 10000
                    );
                    const pCar = CITY_STREET_CARS.find((c) => c.id === p.streetCarId);
                    return (
                      <div
                        key={p.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          isSelf
                            ? 'bg-sky-950/40 border-sky-400/50'
                            : isSameCrew
                            ? 'bg-emerald-950/30 border-emerald-400/40'
                            : 'bg-black/40 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: isCop ? '#38bdf8' : isSameCrew ? '#34d399' : isRobbing || hasLoot ? '#ef4444' : p.bodyColorHex || '#10b981' }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {p.name}
                              {isSelf ? ' (You)' : ''}
                              {p.isHost ? ' · Host' : ''}
                              {isSameCrew && !isSelf ? ' · Crewmate' : ''}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate tabular-nums">
                              {pCar?.name || 'Street Car'}
                              {p.crewName ? ` · ${p.crewName}` : ''}
                              {isRobbing ? ` · Robbing ${p.robberyTargetName}` : ''}
                              {hasLoot ? ` · Carrying $${(p.carryingLoot || 0).toLocaleString()}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isSelf && !localIsCop && !isCop && !isSameCrew && (
                            p.crewId ? (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => handleJoinCrew(p.crewId!)}
                                className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-black border border-emerald-400/40 font-black text-[10px] uppercase cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                              >
                                Join Crew
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction !== null || recentlyInvited}
                                onClick={() => handleInviteToCrew(p.id, p.name)}
                                className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-emerald-500 text-zinc-200 hover:text-black border border-white/15 font-black text-[10px] uppercase cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
                              >
                                {recentlyInvited ? 'Invited' : 'Invite'}
                              </button>
                            )
                          )}
                          <span
                            className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded shrink-0 ${
                              isCop
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                                : isRobbing || hasLoot
                                ? 'bg-red-500/20 text-red-300 border border-red-400/40'
                                : isSameCrew
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-zinc-800 text-zinc-300 border border-white/10'
                            }`}
                          >
                            {p.isArrested ? 'CUSTODY' : isCop ? 'MCPD COP' : isRobbing ? 'ROBBING' : hasLoot ? `WANTED ★${p.wantedStars || 5}` : isSameCrew ? 'CREW' : 'DRIVER'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dispatch & Chat */}
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-white/10 flex flex-col gap-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Siren className="w-3.5 h-3.5 text-amber-400" />
                  Server Radio &amp; 911 Dispatch
                </div>
                <div className="flex-1 min-h-[150px] max-h-52 overflow-y-auto space-y-1.5 bg-black/50 rounded-xl p-2.5 border border-white/5 text-xs">
                  {chatMessages.length === 0 ? (
                    <div className="text-zinc-500 text-[11px]">
                      Live robbery dispatches, arrests, and radio messages appear here.
                    </div>
                  ) : (
                    chatMessages.map((m, idx) => (
                      <div key={`${m.timestamp}_${idx}`} className="leading-snug">
                        <span
                          className="font-bold mr-1.5"
                          style={{ color: m.teamColor || '#38bdf8' }}
                        >
                          [{m.sender}]
                        </span>
                        <span className="text-zinc-200">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSendChat} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send server radio message..."
                    maxLength={140}
                    className="flex-1 bg-black border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-black text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
            {/* Driver Identity & Role Strip */}
            <div className="p-4 rounded-2xl bg-zinc-900/80 border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                  Driver / Officer Name
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => saveDriverNameLocal(e.target.value)}
                  maxLength={24}
                  placeholder="Enter your name"
                  className="w-full bg-black border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                  Equipped Vehicle
                </label>
                <div className="px-3 py-2 rounded-xl bg-black/70 border border-white/10 text-xs font-bold text-zinc-200 flex items-center gap-2 truncate">
                  <Car className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{activeCar.name}</span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                  Starting Role
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('civilian')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-black uppercase border cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                      selectedRole === 'civilian'
                        ? 'bg-amber-500 text-black border-amber-300'
                        : 'bg-black text-zinc-300 border-white/15 hover:text-white'
                    }`}
                  >
                    Driver / Robber
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole('cop')}
                    className={`py-2 px-2.5 rounded-xl text-xs font-black uppercase border cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                      selectedRole === 'cop'
                        ? 'bg-sky-500 text-black border-sky-300'
                        : 'bg-black text-sky-300 border-sky-500/30 hover:bg-sky-950'
                    }`}
                  >
                    MCPD Cop
                  </button>
                </div>
              </div>
            </div>

            {/* Mode Switcher Tabs + Quick Join */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('join')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    activeTab === 'join'
                      ? 'bg-sky-500 text-black'
                      : 'bg-zinc-900 text-zinc-300 border border-white/10 hover:text-white'
                  }`}
                >
                  Browse &amp; Join Servers
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('host')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    activeTab === 'host'
                      ? 'bg-emerald-500 text-black'
                      : 'bg-zinc-900 text-zinc-300 border border-white/10 hover:text-white'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Host a Server</span>
                </button>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleQuickJoin}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{busyAction === 'quick' ? 'Connecting...' : 'Quick Join Public Server'}</span>
              </button>
            </div>

            {activeTab === 'join' ? (
              <div className="flex flex-col gap-4">
                {/* Direct 4-digit join */}
                <div className="p-4 rounded-2xl bg-zinc-900/70 border border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="flex-1">
                    <div className="text-xs font-bold text-white">Join by 4-Digit Server Code</div>
                    <div className="text-[11px] text-zinc-400">
                      Enter a friend&apos;s server code to drop directly into their Metro City world
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
                      placeholder="e.g. 4821"
                      maxLength={4}
                      className="w-28 bg-black border border-sky-400/50 rounded-xl px-3 py-2 text-center font-mono font-black text-sm text-white tracking-widest focus:outline-none focus:border-sky-300"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleJoinByCode()}
                      className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Join Code</span>
                    </button>
                  </div>
                </div>

                {/* Live Public Servers */}
                <div className="p-4 rounded-2xl bg-zinc-900/50 border border-white/10 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-300">
                      Live Public Metro City Servers ({publicServers.length})
                    </span>
                    <button
                      type="button"
                      onClick={refreshServers}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoadingServers ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {publicServers.length === 0 ? (
                    <div className="py-8 px-4 text-center rounded-xl bg-black/40 border border-white/5">
                      <p className="text-xs font-bold text-zinc-300">
                        No public Metro City servers are online right now.
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Host a public server so other players can join as MCPD Officers or Bank Robbers!
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('host')}
                        className="mt-3 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase cursor-pointer"
                      >
                        Host Public Server
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {publicServers.map((srv) => {
                        const host = srv.players.find((p) => p.id === srv.hostId);
                        const copsCount = srv.players.filter((p) => p.isPoliceOnDuty || p.role === 'cop').length;
                        const robbersCount = srv.players.length - copsCount;
                        const isFull = srv.players.length >= (srv.maxPlayers || 16);
                        return (
                          <div
                            key={srv.code}
                            className="p-3 rounded-xl bg-black/60 border border-white/10 hover:border-sky-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-black text-xs text-sky-400 tabular-nums">
                                  #{srv.code}
                                </span>
                                <span className="text-sm font-black text-white truncate">
                                  {srv.serverName || `Metro City #${srv.code}`}
                                </span>
                              </div>
                              <div className="text-[11px] text-zinc-400 mt-0.5 flex flex-wrap items-center gap-2">
                                <span className={srv.metroStyle === 'cops_and_robbers' ? 'text-rose-300 font-bold' : 'text-emerald-300 font-bold'}>
                                  {srv.metroStyle === 'cops_and_robbers' ? 'Cops & Robbers' : 'Regular Metro City'}
                                </span>
                                <span>·</span>
                                <span>Host: {host?.name || 'Driver'}</span>
                                <span>·</span>
                                <span className="tabular-nums text-sky-300">{copsCount} Cops</span>
                                <span>·</span>
                                <span className="tabular-nums text-amber-300">{robbersCount} Drivers</span>
                                <span>·</span>
                                <span>{srv.aiPoliceEnabled === false ? 'Pure PvP Cops' : 'AI + PvP Cops'}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="text-xs font-mono font-bold text-zinc-300 tabular-nums">
                                {srv.players.length}/{srv.maxPlayers || 16}
                              </span>
                              <button
                                type="button"
                                disabled={isFull || busyAction !== null}
                                onClick={() => handleJoinByCode(srv.code)}
                                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-black text-xs uppercase cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
                              >
                                {isFull ? 'Full' : busyAction === `join_${srv.code}` ? 'Joining...' : 'Join Server'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Host a Server */
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-white/10 flex flex-col gap-4">
                <div>
                  <label className="text-[11px] font-bold text-zinc-400 block mb-1.5">
                    Server Experience
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectMetroStyle('regular')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        metroStyle === 'regular'
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-black/60 border-white/15 text-zinc-300 hover:border-white/30'
                      }`}
                    >
                      <div className="text-xs font-black uppercase tracking-wide text-emerald-300">
                        Regular Metro City
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Open-world free roam, jobs, houses, heist crews with equal cash splits, AI Police &amp; scaled bots
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectMetroStyle('cops_and_robbers')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        metroStyle === 'cops_and_robbers'
                          ? 'bg-sky-500/15 border-sky-400 text-white'
                          : 'bg-black/60 border-white/15 text-zinc-300 hover:border-white/30'
                      }`}
                    >
                      <div className="text-xs font-black uppercase tracking-wide text-sky-300">
                        Cops &amp; Robbers PvP
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Focused player cops vs. bank robbers &amp; heist crews (AI Police optional)
                      </div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                      Server Name
                    </label>
                    <input
                      type="text"
                      value={serverName}
                      onChange={(e) => setServerName(e.target.value)}
                      maxLength={40}
                      placeholder="e.g. Baltimore Metro City"
                      className="w-full bg-black border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                      Server Visibility
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPublicServer(true)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          isPublicServer
                            ? 'bg-emerald-500 text-black border-emerald-300 font-black'
                            : 'bg-black text-zinc-300 border-white/15'
                        }`}
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Public Browser</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPublicServer(false)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          !isPublicServer
                            ? 'bg-amber-500 text-black border-amber-300 font-black'
                            : 'bg-black text-zinc-300 border-white/15'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Private Code</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                      Max Players
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[4, 8, 12, 16, 20].map((cap) => (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => setMaxPlayers(cap)}
                          className={`py-2 rounded-xl text-xs font-mono font-black border cursor-pointer tabular-nums ${
                            maxPlayers === cap
                              ? 'bg-sky-500 text-black border-sky-300'
                              : 'bg-black text-zinc-300 border-white/15 hover:text-white'
                          }`}
                        >
                          {cap}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-zinc-400 block mb-1">
                      AI Police Cruisers
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAiPoliceEnabled(false)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                          !aiPoliceEnabled
                            ? 'bg-sky-500 text-black border-sky-300 font-black'
                            : 'bg-black text-zinc-300 border-white/15'
                        }`}
                      >
                        OFF (Pure PvP Cops)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiPoliceEnabled(true)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                          aiPoliceEnabled
                            ? 'bg-amber-500 text-black border-amber-300 font-black'
                            : 'bg-black text-zinc-300 border-white/15'
                        }`}
                      >
                        ON (AI + Player Cops)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-white/10 text-xs text-zinc-300 leading-relaxed">
                  Team up in a <strong className="text-emerald-300">Heist Crew</strong> to rob banks (<strong className="text-red-300">[R]</strong>) together — cash splits evenly across crewmates when you escape to a safehouse, while teaming up automatically deploys <strong className="text-amber-300">more AI police &amp; rival street bots</strong>. Anyone can also clock in as an <strong className="text-sky-300">MCPD Officer</strong> to chase and arrest robbers (<strong className="text-amber-300">[F]</strong>).
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleHostServer}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 hover:from-emerald-400 hover:to-sky-300 text-black font-black text-sm uppercase tracking-wider shadow-xl cursor-pointer transition-all disabled:opacity-50"
                >
                  {busyAction === 'host'
                    ? 'Creating Metro City Server...'
                    : `Host & Enter Metro City (${selectedRole === 'cop' ? 'As MCPD Officer' : 'As Driver / Robber'})`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
