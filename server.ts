import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

export type RoomMode = 'f1' | 'metro_city' | 'heist_arena';
export type MetroServerStyle = 'regular' | 'cops_and_robbers';
export type HeistArenaStyle = '1v1' | 'solos';
export type MetroRole = 'cop' | 'civilian' | 'robber';

export interface HeistArenaVaultState {
  id: string;
  floor: number;
  label: string;
  cashShare: number;
  unlocked: boolean;
  lootedBy: string | null;
  lootedByName: string | null;
}

export interface HeistArenaBotState {
  id: number;
  floor: number;
  alive: boolean;
  respawnAt?: number;
}

export interface HeistArenaState {
  style: HeistArenaStyle;
  targetId: string;
  targetName: string;
  targetCategory: 'BANK' | 'JEWELRY' | 'STORE' | 'HOUSE' | 'ARENA';
  payoutCash: number;
  streetLocation: string;
  icon: string;
  botsEnabled: boolean;
  matchState: 'lobby' | 'playing' | 'finished';
  roundNumber: number;
  matchStartedAt: number;
  roundDurationSec: number;
  vaults: HeistArenaVaultState[];
  bots: HeistArenaBotState[];
  winnerId: string | null;
  winnerName: string | null;
  winReason: string | null;
}

export interface RoomPlayer {
  id: string;
  ws?: WebSocket;
  name: string;
  carNumber: number;
  teamId: string;
  teamColor: string;
  accentColor: string;
  isHost: boolean;
  isReady: boolean;
  gridSlot: number;
  progress: number;
  lap: number;
  speedKmh: number;
  lateralOffset: number;
  position: number;
  finished: boolean;
  finishTime?: number;
  lastActive: number;
  // Metro City Multiplayer fields
  role?: MetroRole;
  streetCarId?: string;
  trimId?: string;
  bodyColorHex?: string;
  x?: number;
  y?: number;
  z?: number;
  heading?: number;
  isPoliceOnDuty?: boolean;
  sirenActive?: boolean;
  isRobbingBank?: boolean;
  robberyTargetId?: string;
  robberyTargetName?: string;
  robberyX?: number;
  robberyZ?: number;
  robberyPotentialCash?: number;
  robberyStartedAt?: number;
  carryingLoot?: number;
  wantedStars?: number;
  isArrested?: boolean;
  arrestedUntil?: number;
  arrestsCount?: number;
  crewId?: string;
  crewName?: string;
  // Combat Arena (1v1 & Solos) fields
  arenaColor?: string;
  arenaSpawnSlot?: number;
  arenaFloor?: number;
  arenaX?: number;
  arenaY?: number;
  arenaAimAngle?: number;
  arenaWalkCycle?: number;
  arenaHp?: number;
  arenaMaxHp?: number;
  arenaAlive?: boolean;
  arenaKills?: number;
  arenaDeaths?: number;
  arenaLootCash?: number;
  arenaDamageDealt?: number;
  lastArenaHitRecvAt?: number;
  arenaRespawnAt?: number;
  arenaSpawnProtectedUntil?: number;
  disconnectedAt?: number;
}

export interface ChatMessage {
  sender: string;
  carNumber: number;
  teamColor: string;
  text: string;
  timestamp: number;
  role?: MetroRole;
  isSystem?: boolean;
}

export interface RoomPublicState {
  code: string;
  mode: RoomMode;
  metroStyle?: MetroServerStyle;
  serverName?: string;
  isPublic?: boolean;
  maxPlayers?: number;
  aiPoliceEnabled?: boolean;
  hostId: string;
  circuitId: string;
  laps: number;
  botCount: number;
  botDifficulty: 'rookie' | 'pro' | 'legend';
  hasTeammates: boolean;
  status: 'lobby' | 'countdown' | 'racing' | 'finished';
  players: {
    id: string;
    name: string;
    carNumber: number;
    teamId: string;
    teamColor: string;
    accentColor: string;
    isHost: boolean;
    isReady: boolean;
    gridSlot: number;
    progress: number;
    lap: number;
    speedKmh: number;
    position: number;
    finished: boolean;
    finishTime?: number;
    role?: MetroRole;
    streetCarId?: string;
    trimId?: string;
    bodyColorHex?: string;
    x?: number;
    y?: number;
    z?: number;
    heading?: number;
    isPoliceOnDuty?: boolean;
    sirenActive?: boolean;
    isRobbingBank?: boolean;
    robberyTargetId?: string;
    robberyTargetName?: string;
    robberyX?: number;
    robberyZ?: number;
    robberyPotentialCash?: number;
    carryingLoot?: number;
    wantedStars?: number;
    isArrested?: boolean;
    arrestedUntil?: number;
    arrestsCount?: number;
    crewId?: string;
    crewName?: string;
    arenaColor?: string;
    arenaSpawnSlot?: number;
    arenaFloor?: number;
    arenaX?: number;
    arenaY?: number;
    arenaAimAngle?: number;
    arenaWalkCycle?: number;
    arenaHp?: number;
    arenaMaxHp?: number;
    arenaAlive?: boolean;
    arenaKills?: number;
    arenaDeaths?: number;
    arenaLootCash?: number;
    arenaDamageDealt?: number;
  }[];
  heistArena?: HeistArenaState;
  createdAt: number;
  chat?: ChatMessage[];
}

interface Room {
  code: string;
  mode: RoomMode;
  metroStyle?: MetroServerStyle;
  serverName?: string;
  isPublic: boolean;
  maxPlayers: number;
  aiPoliceEnabled: boolean;
  hostId: string;
  circuitId: string;
  laps: number;
  botCount: number;
  botDifficulty: 'rookie' | 'pro' | 'legend';
  hasTeammates: boolean;
  status: 'lobby' | 'countdown' | 'racing' | 'finished';
  players: Map<string, RoomPlayer>;
  chatMessages: ChatMessage[];
  processedArrestIds: Set<string>;
  heistArena?: HeistArenaState;
  heistEvents?: Array<{ seq: number; type: string; payload: any }>;
  heistEventSeq?: number;
  metroEvents?: Array<{ seq: number; type: string; payload: any; targetPlayerId?: string }>;
  metroEventSeq?: number;
  createdAt: number;
  lastActive: number;
}

const rooms = new Map<string, Room>();
const socketToRoom = new Map<WebSocket, { code: string; playerId: string }>();

function generate4DigitCode(): string {
  let attempts = 0;
  while (attempts < 100) {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    if (!rooms.has(code)) return code;
    attempts++;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sanitizePlayerName(raw: any, fallback: string): string {
  const s = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 28);
  return s || fallback;
}

function sanitizeServerName(raw: any, fallback: string): string {
  const s = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 44);
  return s || fallback;
}

function getPublicRoomState(room: Room): RoomPublicState {
  const now = Date.now();
  return {
    code: room.code,
    mode: room.mode,
    metroStyle: room.metroStyle,
    serverName: room.serverName,
    isPublic: room.isPublic,
    maxPlayers: room.maxPlayers,
    aiPoliceEnabled: room.aiPoliceEnabled,
    hostId: room.hostId,
    circuitId: room.circuitId,
    laps: room.laps,
    botCount: room.botCount,
    botDifficulty: room.botDifficulty,
    hasTeammates: room.hasTeammates,
    status: room.status,
    createdAt: room.createdAt,
    chat: room.chatMessages.slice(-40),
    players: Array.from(room.players.values()).map((p) => {
      const stillArrested = Boolean(p.isArrested && p.arrestedUntil && p.arrestedUntil > now);
      if (p.isArrested && !stillArrested) {
        p.isArrested = false;
        p.arrestedUntil = 0;
      }
      return {
        id: p.id,
        name: p.name,
        carNumber: p.carNumber,
        teamId: p.teamId,
        teamColor: p.teamColor,
        accentColor: p.accentColor,
        isHost: p.isHost,
        isReady: p.isReady,
        gridSlot: p.gridSlot,
        progress: p.progress,
        lap: p.lap,
        speedKmh: p.speedKmh,
        position: p.position,
        finished: p.finished,
        finishTime: p.finishTime,
        role: p.role,
        streetCarId: p.streetCarId,
        trimId: p.trimId,
        bodyColorHex: p.bodyColorHex,
        x: p.x,
        y: p.y,
        z: p.z,
        heading: p.heading,
        isPoliceOnDuty: p.isPoliceOnDuty,
        sirenActive: p.sirenActive,
        isRobbingBank: p.isRobbingBank,
        robberyTargetId: p.robberyTargetId,
        robberyTargetName: p.robberyTargetName,
        robberyX: p.robberyX,
        robberyZ: p.robberyZ,
        robberyPotentialCash: p.robberyPotentialCash,
        carryingLoot: p.carryingLoot,
        wantedStars: p.wantedStars,
        isArrested: stillArrested,
        arrestedUntil: stillArrested ? p.arrestedUntil : 0,
        arrestsCount: p.arrestsCount || 0,
        crewId: p.crewId,
        crewName: p.crewName,
        arenaColor: p.arenaColor,
        arenaSpawnSlot: p.arenaSpawnSlot,
        arenaFloor: p.arenaFloor,
        arenaX: p.arenaX,
        arenaY: p.arenaY,
        arenaAimAngle: p.arenaAimAngle,
        arenaWalkCycle: p.arenaWalkCycle,
        arenaHp: p.arenaHp,
        arenaMaxHp: p.arenaMaxHp,
        arenaAlive: p.arenaAlive,
        arenaKills: p.arenaKills,
        arenaDeaths: p.arenaDeaths ?? 0,
        arenaLootCash: p.arenaLootCash,
        arenaDamageDealt: p.arenaDamageDealt,
      };
    }),
    heistArena: room.heistArena
      ? {
          ...room.heistArena,
          vaults: room.heistArena.vaults.map((v) => ({ ...v })),
          bots: room.heistArena.bots.map((b) => ({ ...b })),
        }
      : undefined,
  };
}

function recordRoomEvent(room: Room, message: { type?: string; payload?: any }, targetPlayerId?: string) {
  const mType = String(message?.type || '');
  if (!mType) return;
  if (
    room.mode === 'heist_arena' &&
    mType.startsWith('heist_') &&
    mType !== 'heist_peer_state'
  ) {
    if (!room.heistEvents) room.heistEvents = [];
    const seq = (room.heistEventSeq || 0) + 1;
    room.heistEventSeq = seq;
    room.heistEvents.push({ seq, type: mType, payload: message.payload });
    if (room.heistEvents.length > 150) {
      room.heistEvents.splice(0, room.heistEvents.length - 150);
    }
  } else if (
    room.mode === 'metro_city' &&
    (mType === 'metro_robbery_alert' ||
      mType === 'metro_robbery_escape' ||
      mType === 'metro_robbery_escaped' ||
      mType === 'metro_heist_payout' ||
      mType === 'metro_arrest_confirmed' ||
      mType === 'metro_crew_invite' ||
      mType === 'metro_peer_left')
  ) {
    if (!room.metroEvents) room.metroEvents = [];
    const seq = (room.metroEventSeq || 0) + 1;
    room.metroEventSeq = seq;
    room.metroEvents.push({ seq, type: mType, payload: message.payload, targetPlayerId });
    if (room.metroEvents.length > 120) {
      room.metroEvents.splice(0, room.metroEvents.length - 120);
    }
  }
}

function broadcastToRoom(room: Room, message: { type: string; payload?: any }, excludeWs?: WebSocket) {
  recordRoomEvent(room, message);
  const data = JSON.stringify(message);
  for (const player of room.players.values()) {
    if (player.ws && player.ws !== excludeWs && player.ws.readyState === WebSocket.OPEN) {
      try {
        player.ws.send(data);
      } catch (err) {
        console.error('Error broadcasting to player', player.id, err);
      }
    }
  }
}

function rebindPlayerSocket(ws: WebSocket, room: Room, player: RoomPlayer) {
  for (const [existingWs, link] of socketToRoom.entries()) {
    if (existingWs !== ws && link.code === room.code && link.playerId === player.id) {
      socketToRoom.delete(existingWs);
    }
  }
  player.ws = ws;
  player.disconnectedAt = undefined;
  player.lastActive = Date.now();
  socketToRoom.set(ws, { code: room.code, playerId: player.id });
}

// Internal Helper Functions shared between WebSocket & REST
function createRoomCore(params: any, ws?: WebSocket): { room: Room; playerId: string; code: string } {
  const playerId = 'p_' + Math.random().toString(36).substring(2, 9);
  const p = params.player || {};
  const hostName = sanitizePlayerName(p.name || params.hostName || params.playerName, 'Driver 1');
  const carNumber = Number(p.carNumber ?? params.carNumber ?? 1);
  const teamId = p.teamId || params.teamId || 'ferrari';
  const teamColor = p.teamColor || params.teamColor || '#E80020';
  const accentColor = p.accentColor || params.accentColor || '#FFFFFF';

  const code = generate4DigitCode();
  const safeBotCount = Math.max(0, Math.min(19, Number(params.botCount ?? 15)));

  const room: Room = {
    code,
    mode: 'f1',
    isPublic: true,
    maxPlayers: 20,
    aiPoliceEnabled: true,
    hostId: playerId,
    circuitId: params.circuitId || 'bahrain',
    laps: Math.max(1, Math.min(20, Number(params.laps ?? 5))),
    botCount: safeBotCount,
    botDifficulty: params.botDifficulty || 'pro',
    hasTeammates: Boolean(params.hasTeammates ?? true),
    status: 'lobby',
    players: new Map(),
    chatMessages: [],
    processedArrestIds: new Set(),
    createdAt: Date.now(),
    lastActive: Date.now(),
  };

  const hostPlayer: RoomPlayer = {
    id: playerId,
    ws,
    name: hostName,
    carNumber,
    teamId,
    teamColor,
    accentColor,
    isHost: true,
    isReady: true,
    gridSlot: 1,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    lateralOffset: 0,
    position: 1,
    finished: false,
    lastActive: Date.now(),
  };

  room.players.set(playerId, hostPlayer);
  rooms.set(code, room);
  if (ws) {
    socketToRoom.set(ws, { code, playerId });
  }

  return { room, playerId, code };
}

function joinRoomCore(params: any, ws?: WebSocket): { success: boolean; error?: string; room?: Room; playerId?: string } {
  const code = String(params.code || '').trim().toUpperCase();
  const room = rooms.get(code);

  if (!room) {
    return { success: false, error: `Grand Prix Room ${code} not found. Please verify the 4-digit code.` };
  }

  if (room.mode === 'metro_city') {
    return { success: false, error: `Room ${code} is a Metro City server. Join it from Metro City Multiplayer!` };
  }

  if (room.status === 'racing') {
    return { success: false, error: `Grand Prix ${code} is currently in progress!` };
  }

  if (room.players.size >= 20) {
    return { success: false, error: `Room ${code} is full (max 20 drivers)!` };
  }

  const playerId = 'p_' + Math.random().toString(36).substring(2, 9);
  const p = params.player || {};
  const playerName = sanitizePlayerName(p.name || params.playerName, 'Rival Driver');
  const carNumber = Number(p.carNumber ?? params.carNumber ?? 87);
  const teamId = p.teamId || params.teamId || 'mercedes';
  const teamColor = p.teamColor || params.teamColor || '#00A19B';
  const accentColor = p.accentColor || params.accentColor || '#FFFFFF';

  // Adjust bot count so total cars (players + bots) <= 20
  const maxBots = Math.max(0, 20 - (room.players.size + 1));
  if (room.botCount > maxBots) {
    room.botCount = maxBots;
  }

  const newPlayer: RoomPlayer = {
    id: playerId,
    ws,
    name: playerName,
    carNumber,
    teamId,
    teamColor,
    accentColor,
    isHost: false,
    isReady: false,
    gridSlot: room.players.size + 1,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    lateralOffset: 0,
    position: room.players.size + 1,
    finished: false,
    lastActive: Date.now(),
  };

  room.players.set(playerId, newPlayer);
  room.lastActive = Date.now();
  if (ws) {
    socketToRoom.set(ws, { code, playerId });
  }

  broadcastToRoom(room, {
    type: 'room_updated',
    payload: { room: getPublicRoomState(room) },
  });

  return { success: true, room, playerId };
}

// =========================================================================
// METRO CITY MULTIPLAYER SERVER HELPERS (Host / Join / Cops & Robbers PvP)
// =========================================================================
function createMetroServerCore(params: any, ws?: WebSocket): { room: Room; playerId: string; code: string } {
  const playerId = 'mc_' + Math.random().toString(36).substring(2, 10);
  const p = params?.player || {};
  const hostName = sanitizePlayerName(p.name || params?.hostName, 'Street Driver');
  const startingRole: MetroRole = p.role === 'cop' ? 'cop' : 'civilian';
  const metroStyle: MetroServerStyle =
    params?.metroStyle === 'cops_and_robbers'
      ? 'cops_and_robbers'
      : params?.metroStyle === 'regular'
      ? 'regular'
      : params?.aiPoliceEnabled === false
      ? 'cops_and_robbers'
      : 'regular';
  const serverName = sanitizeServerName(
    params?.serverName,
    metroStyle === 'regular' ? `${hostName}'s Metro City` : `${hostName}'s Cops & Robbers`
  );
  const isPublic = params?.isPublic !== false;
  const maxPlayers = Math.max(2, Math.min(20, Number(params?.maxPlayers ?? 16)));
  const aiPoliceEnabled =
    typeof params?.aiPoliceEnabled === 'boolean' ? params.aiPoliceEnabled : metroStyle === 'regular';
  const code = generate4DigitCode();

  const spawnX = startingRole === 'cop' ? 1295 : Number(p.x ?? -332);
  const spawnZ = startingRole === 'cop' ? -224 : Number(p.z ?? 670);

  const room: Room = {
    code,
    mode: 'metro_city',
    metroStyle,
    serverName,
    isPublic,
    maxPlayers,
    aiPoliceEnabled,
    hostId: playerId,
    circuitId: 'city_driving_metro',
    laps: 99,
    botCount: 0,
    botDifficulty: 'pro',
    hasTeammates: false,
    status: 'racing',
    players: new Map(),
    chatMessages: [
      {
        sender: 'Metro Dispatch',
        carNumber: 911,
        teamColor: '#38bdf8',
        text:
          metroStyle === 'regular'
            ? `Server "${serverName}" (#${code}) is live in Regular Metro City mode! Team up in crews, split heist loot, or patrol!`
            : `Server "${serverName}" (#${code}) is live in Cops & Robbers mode!`,
        timestamp: Date.now(),
        isSystem: true,
      },
    ],
    processedArrestIds: new Set(),
    createdAt: Date.now(),
    lastActive: Date.now(),
  };

  const hostPlayer: RoomPlayer = {
    id: playerId,
    ws,
    name: hostName,
    carNumber: Number(p.carNumber ?? 1),
    teamId: 'metro_city',
    teamColor: startingRole === 'cop' ? '#38bdf8' : String(p.bodyColorHex || '#ef4444'),
    accentColor: '#ffffff',
    isHost: true,
    isReady: true,
    gridSlot: 1,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    lateralOffset: 0,
    position: 1,
    finished: false,
    lastActive: Date.now(),
    role: startingRole,
    streetCarId: String(p.streetCarId || 'honda_civic_type_r').slice(0, 64),
    trimId: p.trimId ? String(p.trimId).slice(0, 64) : undefined,
    bodyColorHex: String(p.bodyColorHex || '#ef4444').slice(0, 24),
    x: spawnX,
    y: 0.33,
    z: spawnZ,
    heading: startingRole === 'cop' ? 0 : 0,
    isPoliceOnDuty: startingRole === 'cop',
    sirenActive: false,
    isRobbingBank: false,
    carryingLoot: 0,
    wantedStars: 0,
    isArrested: false,
    arrestedUntil: 0,
    arrestsCount: 0,
  };

  room.players.set(playerId, hostPlayer);
  rooms.set(code, room);
  if (ws) {
    socketToRoom.set(ws, { code, playerId });
  }
  return { room, playerId, code };
}

function joinMetroServerCore(params: any, ws?: WebSocket): { success: boolean; error?: string; room?: Room; playerId?: string } {
  const code = String(params?.code || '').trim().toUpperCase();
  const room = rooms.get(code);

  if (!room || room.mode !== 'metro_city') {
    return { success: false, error: `Metro City server #${code} was not found or has closed.` };
  }

  if (room.players.size >= room.maxPlayers) {
    return { success: false, error: `Server "${room.serverName || code}" is full (${room.players.size}/${room.maxPlayers}).` };
  }

  const p = params?.player || {};
  const playerId = 'mc_' + Math.random().toString(36).substring(2, 10);
  const playerName = sanitizePlayerName(p.name, 'Street Driver');
  const startingRole: MetroRole = p.role === 'cop' ? 'cop' : 'civilian';
  const spawnX = startingRole === 'cop' ? 1295 : Number(p.x ?? -332);
  const spawnZ = startingRole === 'cop' ? -224 : Number(p.z ?? 670);

  const newPlayer: RoomPlayer = {
    id: playerId,
    ws,
    name: playerName,
    carNumber: Number(p.carNumber ?? (room.players.size + 1)),
    teamId: 'metro_city',
    teamColor: startingRole === 'cop' ? '#38bdf8' : String(p.bodyColorHex || '#10b981'),
    accentColor: '#ffffff',
    isHost: false,
    isReady: true,
    gridSlot: room.players.size + 1,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    lateralOffset: 0,
    position: room.players.size + 1,
    finished: false,
    lastActive: Date.now(),
    role: startingRole,
    streetCarId: String(p.streetCarId || 'honda_civic_type_r').slice(0, 64),
    trimId: p.trimId ? String(p.trimId).slice(0, 64) : undefined,
    bodyColorHex: String(p.bodyColorHex || '#10b981').slice(0, 24),
    x: spawnX,
    y: 0.33,
    z: spawnZ,
    heading: 0,
    isPoliceOnDuty: startingRole === 'cop',
    sirenActive: false,
    isRobbingBank: false,
    carryingLoot: 0,
    wantedStars: 0,
    isArrested: false,
    arrestedUntil: 0,
    arrestsCount: 0,
  };

  room.players.set(playerId, newPlayer);
  room.lastActive = Date.now();
  if (ws) {
    socketToRoom.set(ws, { code, playerId });
  }

  const joinMsg: ChatMessage = {
    sender: 'Metro Dispatch',
    carNumber: 911,
    teamColor: startingRole === 'cop' ? '#38bdf8' : '#10b981',
    text: `${playerName} joined as ${startingRole === 'cop' ? 'MCPD Officer' : 'Street Driver'}.`,
    timestamp: Date.now(),
    isSystem: true,
  };
  room.chatMessages.push(joinMsg);
  if (room.chatMessages.length > 50) room.chatMessages.shift();

  broadcastToRoom(room, {
    type: 'room_updated',
    payload: { room: getPublicRoomState(room) },
  });
  broadcastToRoom(room, {
    type: 'chat_broadcast',
    payload: joinMsg,
  });

  return { success: true, room, playerId };
}

function updateMetroPlayerTelemetryCore(room: Room, player: RoomPlayer, payload: any) {
  const now = Date.now();
  if (player.isArrested && player.arrestedUntil && now >= player.arrestedUntil) {
    player.isArrested = false;
    player.arrestedUntil = 0;
  }

  if (typeof payload.x === 'number' && Number.isFinite(payload.x)) player.x = payload.x;
  if (typeof payload.y === 'number' && Number.isFinite(payload.y)) player.y = payload.y;
  if (typeof payload.z === 'number' && Number.isFinite(payload.z)) player.z = payload.z;
  if (typeof payload.heading === 'number' && Number.isFinite(payload.heading)) player.heading = payload.heading;
  if (typeof payload.speedKmh === 'number' && Number.isFinite(payload.speedKmh)) player.speedKmh = payload.speedKmh;
  if (typeof payload.streetCarId === 'string') player.streetCarId = payload.streetCarId.slice(0, 64);
  if (typeof payload.trimId === 'string') player.trimId = payload.trimId.slice(0, 64);
  if (typeof payload.bodyColorHex === 'string') player.bodyColorHex = payload.bodyColorHex.slice(0, 24);
  if (typeof payload.sirenActive === 'boolean') player.sirenActive = payload.sirenActive;
  if (typeof payload.isPoliceOnDuty === 'boolean') {
    // Prevent wanted/robbing suspect from instantly becoming cop to escape arrest
    if (!(payload.isPoliceOnDuty && (player.isRobbingBank || (player.carryingLoot || 0) > 0 || (player.wantedStars || 0) > 0))) {
      player.isPoliceOnDuty = payload.isPoliceOnDuty;
      if (payload.isPoliceOnDuty) {
        player.role = 'cop';
      } else if (player.role === 'cop') {
        player.role = (player.isRobbingBank || (player.carryingLoot || 0) > 0 || (player.wantedStars || 0) >= 3) ? 'robber' : 'civilian';
      }
    }
  }
  if (typeof payload.wantedStars === 'number' && Number.isFinite(payload.wantedStars)) {
    const serverFloor = player.isRobbingBank || (player.carryingLoot || 0) > 0 ? 5 : 0;
    player.wantedStars = Math.max(serverFloor, Math.min(5, Math.round(payload.wantedStars)));
  }
  player.lastActive = now;
  room.lastActive = now;
}

function buildMetroPeerTelemetryPacket(p: RoomPlayer) {
  const now = Date.now();
  const isArrested = Boolean(p.isArrested && p.arrestedUntil && p.arrestedUntil > now);
  return {
    playerId: p.id,
    name: p.name,
    role: p.role || 'civilian',
    streetCarId: p.streetCarId || 'honda_civic_type_r',
    trimId: p.trimId,
    bodyColorHex: p.bodyColorHex || '#ef4444',
    x: p.x ?? 0,
    y: p.y ?? 0.33,
    z: p.z ?? 0,
    heading: p.heading ?? 0,
    speedKmh: p.speedKmh ?? 0,
    isPoliceOnDuty: Boolean(p.isPoliceOnDuty),
    sirenActive: Boolean(p.sirenActive),
    isRobbingBank: Boolean(p.isRobbingBank),
    robberyTargetId: p.robberyTargetId,
    robberyTargetName: p.robberyTargetName,
    robberyX: p.robberyX,
    robberyZ: p.robberyZ,
    robberyPotentialCash: p.robberyPotentialCash || 0,
    carryingLoot: p.carryingLoot || 0,
    wantedStars: p.wantedStars || 0,
    isArrested,
    jailRemainingSec: isArrested && p.arrestedUntil ? Math.ceil((p.arrestedUntil - now) / 1000) : 0,
    crewId: p.crewId,
    crewName: p.crewName,
  };
}

function getMetroCrewMembers(room: Room, crewId?: string): RoomPlayer[] {
  if (!crewId) return [];
  return Array.from(room.players.values()).filter((p) => p.crewId === crewId);
}

function handleMetroCrewActionCore(
  room: Room,
  player: RoomPlayer,
  action: 'create' | 'join' | 'leave',
  opts?: { crewId?: string; crewName?: string; targetPlayerId?: string }
): { success: boolean; error?: string; crewId?: string; crewName?: string } {
  if (room.mode !== 'metro_city') {
    return { success: false, error: 'Crews are only available in Metro City servers.' };
  }
  const now = Date.now();
  if (action === 'leave') {
    const oldCrewName = player.crewName;
    player.crewId = undefined;
    player.crewName = undefined;
    room.lastActive = now;
    if (oldCrewName) {
      const msg: ChatMessage = {
        sender: 'Crew Radio',
        carNumber: 1,
        teamColor: '#10b981',
        text: `${player.name} left ${oldCrewName}.`,
        timestamp: now,
        isSystem: true,
      };
      room.chatMessages.push(msg);
      if (room.chatMessages.length > 50) room.chatMessages.shift();
      broadcastToRoom(room, { type: 'chat_broadcast', payload: msg });
    }
    broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
    broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
    return { success: true };
  }

  if (player.isPoliceOnDuty || player.role === 'cop') {
    return { success: false, error: 'Go Off-Duty first to team up in a Heist Crew!' };
  }

  if (action === 'create') {
    const crewId = 'crew_' + Math.random().toString(36).substring(2, 8);
    const crewName = sanitizeServerName(opts?.crewName, `${player.name}'s Crew`).slice(0, 32);
    player.crewId = crewId;
    player.crewName = crewName;
    room.lastActive = now;
    const msg: ChatMessage = {
      sender: 'Crew Radio',
      carNumber: 1,
      teamColor: '#10b981',
      text: `${player.name} formed crew "${crewName}"! Teammates split heist payouts and trigger escalated city bots.`,
      timestamp: now,
      isSystem: true,
    };
    room.chatMessages.push(msg);
    if (room.chatMessages.length > 50) room.chatMessages.shift();
    broadcastToRoom(room, { type: 'chat_broadcast', payload: msg });
    broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
    broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
    return { success: true, crewId, crewName };
  }

  // join
  let targetCrewId = opts?.crewId ? String(opts.crewId).trim() : '';
  let targetCrewName = '';
  if (!targetCrewId && opts?.targetPlayerId) {
    const mate = room.players.get(String(opts.targetPlayerId).trim());
    if (!mate) return { success: false, error: 'Target player not found in server.' };
    if (mate.isPoliceOnDuty || mate.role === 'cop') {
      return { success: false, error: `${mate.name} is currently an on-duty police officer.` };
    }
    if (!mate.crewId) {
      mate.crewId = 'crew_' + Math.random().toString(36).substring(2, 8);
      mate.crewName = `${mate.name}'s Crew`.slice(0, 32);
      broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(mate) });
    }
    targetCrewId = mate.crewId;
    targetCrewName = mate.crewName || `${mate.name}'s Crew`;
  } else if (targetCrewId) {
    const existingMembers = getMetroCrewMembers(room, targetCrewId);
    if (existingMembers.length === 0) {
      return { success: false, error: 'That crew is no longer active.' };
    }
    targetCrewName = existingMembers[0].crewName || 'Street Crew';
  }

  if (!targetCrewId) {
    return { success: false, error: 'Specify a crew or teammate to join.' };
  }

  const currentMembers = getMetroCrewMembers(room, targetCrewId);
  if (currentMembers.length >= 6 && player.crewId !== targetCrewId) {
    return { success: false, error: `${targetCrewName} is full (max 6 crewmates).` };
  }

  player.crewId = targetCrewId;
  player.crewName = targetCrewName;
  room.lastActive = now;
  const newSize = getMetroCrewMembers(room, targetCrewId).length;
  const msg: ChatMessage = {
    sender: 'Crew Radio',
    carNumber: 1,
    teamColor: '#10b981',
    text: `${player.name} joined ${targetCrewName} (${newSize} members · Bots scaled up · Heist cash splits ${newSize} ways)!`,
    timestamp: now,
    isSystem: true,
  };
  room.chatMessages.push(msg);
  if (room.chatMessages.length > 50) room.chatMessages.shift();
  broadcastToRoom(room, { type: 'chat_broadcast', payload: msg });
  broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
  broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
  return { success: true, crewId: targetCrewId, crewName: targetCrewName };
}

function executeMetroRobberyLaunderCore(
  room: Room,
  player: RoomPlayer,
  rawLootAmount?: number,
  rawTargetName?: string
) {
  const now = Date.now();
  const serverTracked = Math.max(player.carryingLoot || 0, player.robberyPotentialCash || 0);
  const clientReported =
    typeof rawLootAmount === 'number' && Number.isFinite(rawLootAmount)
      ? Math.max(0, Math.min(500000, Math.round(rawLootAmount)))
      : 0;
  const totalBanked = Math.max(serverTracked, clientReported);
  const targetName = sanitizeServerName(
    rawTargetName || player.robberyTargetName,
    'Metro City Heist'
  );

  // Split among all active, non-cop, non-arrested crew members in the same crew
  let recipients: RoomPlayer[] = [player];
  if (player.crewId) {
    const crewMates = getMetroCrewMembers(room, player.crewId).filter(
      (m) =>
        m.id === player.id ||
        (!m.isPoliceOnDuty && m.role !== 'cop' && !(m.isArrested && m.arrestedUntil && m.arrestedUntil > now))
    );
    if (crewMates.length > 0) {
      recipients = crewMates;
    }
  }

  const splitCount = Math.max(1, recipients.length);
  const shareAmount = totalBanked > 0 ? Math.max(1, Math.round(totalBanked / splitCount)) : 0;

  for (const r of recipients) {
    r.isRobbingBank = false;
    r.carryingLoot = 0;
    r.wantedStars = 0;
    r.robberyTargetId = undefined;
    r.robberyTargetName = undefined;
    r.robberyPotentialCash = 0;
    r.role = r.isPoliceOnDuty ? 'cop' : 'civilian';
  }
  room.lastActive = now;

  if (totalBanked > 0) {
    const payoutPayload = {
      payoutId: 'pay_' + now + '_' + Math.random().toString(36).substring(2, 6),
      earnerId: player.id,
      earnerName: player.name,
      crewId: player.crewId || null,
      crewName: player.crewName || null,
      targetName,
      totalBanked,
      splitCount,
      shareAmount,
      isCrewSplit: splitCount > 1,
      recipientIds: recipients.map((r) => r.id),
      recipientNames: recipients.map((r) => r.name),
      timestamp: now,
    };

    broadcastToRoom(room, {
      type: 'metro_heist_payout',
      payload: payoutPayload,
    });
    broadcastToRoom(room, {
      type: 'metro_robbery_escaped',
      payload: {
        robberId: player.id,
        robberName: player.name,
        bankedCash: totalBanked,
        splitCount,
        shareAmount,
      },
    });

    const summaryMsg: ChatMessage = {
      sender: splitCount > 1 ? 'Crew Payout' : 'Metro Dispatch',
      carNumber: 1,
      teamColor: '#10b981',
      text:
        splitCount > 1
          ? `💰 ${player.crewName || 'Heist Crew'} escaped ${targetName}! $${totalBanked.toLocaleString()} split ${splitCount} ways → $${shareAmount.toLocaleString()} each!`
          : `💨 ${player.name} escaped with $${totalBanked.toLocaleString()} from ${targetName}!`,
      timestamp: now,
      isSystem: true,
    };
    room.chatMessages.push(summaryMsg);
    if (room.chatMessages.length > 50) room.chatMessages.shift();
    broadcastToRoom(room, { type: 'chat_broadcast', payload: summaryMsg });
  }

  for (const r of recipients) {
    broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(r) });
  }
  broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
}

function executeServerAuthoritativeArrest(
  room: Room,
  cop: RoomPlayer,
  targetPlayerId: string,
  clientArrestId?: string
): { success: boolean; error?: string; arrestData?: any } {
  if (room.mode !== 'metro_city') {
    return { success: false, error: 'Arrests are only valid in Metro City servers.' };
  }
  if (!cop.isPoliceOnDuty && cop.role !== 'cop') {
    return { success: false, error: 'You must be clocked in as an MCPD Police Officer to arrest suspects.' };
  }
  const now = Date.now();
  if (cop.isArrested && cop.arrestedUntil && cop.arrestedUntil > now) {
    return { success: false, error: 'You cannot make an arrest while in custody.' };
  }

  const target = room.players.get(targetPlayerId);
  if (!target) {
    return { success: false, error: 'Suspect is no longer in this Metro City server.' };
  }
  if (target.id === cop.id) {
    return { success: false, error: 'You cannot arrest yourself.' };
  }
  if (cop.crewId && target.crewId && cop.crewId === target.crewId) {
    return { success: false, error: `You cannot arrest your crew teammate ${target.name}!` };
  }
  if (target.isArrested && target.arrestedUntil && target.arrestedUntil > now) {
    return { success: false, error: `${target.name} has already been arrested!` };
  }

  if (clientArrestId && room.processedArrestIds.has(clientArrestId)) {
    return { success: false, error: 'Arrest request already processed.' };
  }

  const eligibleFelon = Boolean(
    target.isRobbingBank || (target.carryingLoot || 0) > 0 || (target.wantedStars || 0) >= 3
  );
  if (!eligibleFelon) {
    return {
      success: false,
      error: `${target.name} is not currently robbing a bank, carrying heist loot, or wanted for a felony.`,
    };
  }

  const copX = cop.x ?? 0;
  const copZ = cop.z ?? 0;
  const targetX = target.x ?? 0;
  const targetZ = target.z ?? 0;
  const distToCar = Math.hypot(copX - targetX, copZ - targetZ);
  const distToBank =
    target.isRobbingBank && typeof target.robberyX === 'number' && typeof target.robberyZ === 'number'
      ? Math.hypot(copX - target.robberyX, copZ - target.robberyZ)
      : Infinity;
  const effectiveDist = Math.min(distToCar, distToBank);

  if (target.isRobbingBank) {
    if (effectiveDist > 34) {
      return {
        success: false,
        error: `Too far from ${target.robberyTargetName || 'the bank'} (${Math.round(effectiveDist)}m). Pull within 34m to breach and arrest!`,
      };
    }
  } else {
    if (distToCar > 26) {
      return {
        success: false,
        error: `Too far from ${target.name} (${Math.round(distToCar)}m). Get within 26m to arrest!`,
      };
    }
    const targetSpeedAbs = Math.abs(target.speedKmh || 0);
    if (targetSpeedAbs > 85 && distToCar > 16) {
      return {
        success: false,
        error: `${target.name} is fleeing at ${Math.round(targetSpeedAbs)} km/h! Box them in or get bumper-to-bumper (<16m) to takedown!`,
      };
    }
  }

  if (clientArrestId) {
    room.processedArrestIds.add(clientArrestId);
    if (room.processedArrestIds.size > 300) {
      const first = room.processedArrestIds.values().next().value;
      if (first) room.processedArrestIds.delete(first);
    }
  }

  const seizedLoot = target.carryingLoot || 0;
  const bankName = target.robberyTargetName || (seizedLoot > 0 ? 'Bank Heist Escape' : 'Metro City Felony');
  const copReward = target.isRobbingBank
    ? 25000 + Math.round((target.robberyPotentialCash || 20000) * 0.25)
    : seizedLoot > 0
    ? 22500 + Math.round(seizedLoot * 0.35)
    : 15000;
  const robberFine = target.isRobbingBank
    ? Math.max(10000, Math.round((target.robberyPotentialCash || 20000) * 0.5))
    : seizedLoot > 0
    ? Math.max(12000, Math.round(seizedLoot * 0.6))
    : 7500;
  const jailSec = 8;

  target.isRobbingBank = false;
  target.robberyTargetId = undefined;
  target.robberyTargetName = undefined;
  target.robberyX = undefined;
  target.robberyZ = undefined;
  target.robberyPotentialCash = 0;
  target.carryingLoot = 0;
  target.wantedStars = 0;
  target.role = 'civilian';
  target.speedKmh = 0;
  target.isArrested = true;
  target.arrestedUntil = now + jailSec * 1000;
  // Respawn target in custody outside Baltimore Police HQ
  target.x = 1308;
  target.z = -222;

  cop.arrestsCount = (cop.arrestsCount || 0) + 1;
  room.lastActive = now;

  const arrestId = 'arr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const arrestData = {
    arrestId,
    copId: cop.id,
    copName: cop.name,
    targetId: target.id,
    targetName: target.name,
    bankName,
    seizedLoot,
    copReward,
    robberFine,
    jailSec,
    timestamp: now,
  };

  const dispatchMsg: ChatMessage = {
    sender: 'Metro Dispatch',
    carNumber: 911,
    teamColor: '#38bdf8',
    text: `⚖️ Officer ${cop.name} ARRESTED ${target.name} (${bankName})! Bounty +$${copReward.toLocaleString()}!`,
    timestamp: now,
    isSystem: true,
  };
  room.chatMessages.push(dispatchMsg);
  if (room.chatMessages.length > 50) room.chatMessages.shift();

  broadcastToRoom(room, {
    type: 'metro_arrest_confirmed',
    payload: arrestData,
  });
  broadcastToRoom(room, {
    type: 'chat_broadcast',
    payload: dispatchMsg,
  });
  broadcastToRoom(room, {
    type: 'room_updated',
    payload: { room: getPublicRoomState(room) },
  });

  return { success: true, arrestData };
}

// =========================================================================
// ROBBER ARENA MULTIPLAYER HELPERS (1v1 Duel & Solos FFA)
// =========================================================================
const HEIST_ARENA_PALETTE = [
  '#facc15', // Gold
  '#ef4444', // Crimson
  '#38bdf8', // Sky
  '#10b981', // Emerald
  '#a855f7', // Violet
  '#f97316', // Orange
  '#ec4899', // Pink
  '#22d3ee', // Cyan
  '#84cc16', // Lime
  '#f43f5e', // Rose
  '#6366f1', // Indigo
  '#14b8a6', // Teal
  '#eab308', // Amber
  '#d946ef', // Fuchsia
  '#60a5fa', // Blue
  '#fb7185', // Coral
];

function createHeistRoomCore(params: any, ws?: WebSocket): { room: Room; playerId: string; code: string } {
  const playerId = 'ha_' + Math.random().toString(36).substring(2, 10);
  const p = params?.player || {};
  const hostName = sanitizePlayerName(p.name || params?.hostName, 'Striker');
  const style: HeistArenaStyle = params?.style === '1v1' ? '1v1' : 'solos';
  const maxPlayers = style === '1v1' ? 2 : Math.max(4, Math.min(16, Number(params?.maxPlayers ?? 12)));
  const isPublic = params?.isPublic !== false;
  const serverName = sanitizeServerName(
    params?.serverName,
    style === '1v1' ? `${hostName}'s 1v1 Arena` : `${hostName}'s Combat FFA`
  );
  const code = generate4DigitCode();

  const targetId = String(params?.targetId || 'arena_neon_warehouse').slice(0, 64);
  const targetName = String(params?.targetName || 'Neon Cargo Hangar').slice(0, 80);
  const targetCategory: 'BANK' | 'JEWELRY' | 'STORE' | 'HOUSE' | 'ARENA' =
    params?.targetCategory === 'JEWELRY' ||
    params?.targetCategory === 'STORE' ||
    params?.targetCategory === 'HOUSE' ||
    params?.targetCategory === 'BANK'
      ? params.targetCategory
      : 'ARENA';
  const payoutCash = Math.max(0, Math.round(Number(params?.payoutCash ?? 0)));
  const streetLocation = String(params?.streetLocation || '1440×940 · Large FFA').slice(0, 80);
  const icon = String(params?.icon || '🏭').slice(0, 8);
  const isPureCombatArena = targetCategory === 'ARENA' || targetId.startsWith('arena_');
  const botsEnabled = isPureCombatArena ? false : params?.botsEnabled !== false;
  const roundDurationSec = 0;

  const room: Room = {
    code,
    mode: 'heist_arena',
    serverName,
    isPublic,
    maxPlayers,
    aiPoliceEnabled: botsEnabled,
    hostId: playerId,
    circuitId: targetId,
    laps: 1,
    botCount: 0,
    botDifficulty: 'pro',
    hasTeammates: false,
    status: 'lobby',
    players: new Map(),
    chatMessages: [
      {
        sender: 'Combat Arena',
        carNumber: 1,
        teamColor: '#facc15',
        text: `${serverName} (#${code}) opened in ${style === '1v1' ? '1v1 Duel' : `Free-For-All (${maxPlayers}P)`} on ${targetName}!`,
        timestamp: Date.now(),
        isSystem: true,
      },
    ],
    processedArrestIds: new Set(),
    heistArena: {
      style,
      targetId,
      targetName,
      targetCategory,
      payoutCash,
      streetLocation,
      icon,
      botsEnabled,
      matchState: 'lobby',
      roundNumber: 1,
      matchStartedAt: 0,
      roundDurationSec,
      vaults: [],
      bots: [],
      winnerId: null,
      winnerName: null,
      winReason: null,
    },
    createdAt: Date.now(),
    lastActive: Date.now(),
  };

  const hostPlayer: RoomPlayer = {
    id: playerId,
    ws,
    name: hostName,
    carNumber: 1,
    teamId: 'heist_arena',
    teamColor: HEIST_ARENA_PALETTE[0],
    accentColor: '#ffffff',
    isHost: true,
    isReady: true,
    gridSlot: 1,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    lateralOffset: 0,
    position: 1,
    finished: false,
    lastActive: Date.now(),
    arenaColor: HEIST_ARENA_PALETTE[0],
    arenaSpawnSlot: 0,
    arenaFloor: 1,
    arenaX: 180,
    arenaY: 420,
    arenaAimAngle: -Math.PI / 2,
    arenaWalkCycle: 0,
    arenaHp: 100,
    arenaMaxHp: 100,
    arenaAlive: true,
    arenaKills: 0,
    arenaDeaths: 0,
    arenaLootCash: 0,
    arenaDamageDealt: 0,
    arenaRespawnAt: 0,
    arenaSpawnProtectedUntil: 0,
  };

  room.players.set(playerId, hostPlayer);
  rooms.set(code, room);
  if (ws) {
    socketToRoom.set(ws, { code, playerId });
  }
  return { room, playerId, code };
}

function joinHeistRoomCore(params: any, ws?: WebSocket): { success: boolean; error?: string; room?: Room; playerId?: string } {
  const code = String(params?.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena' || !room.heistArena) {
    return { success: false, error: `Combat Arena #${code} not found or closed.` };
  }
  if (room.players.size >= room.maxPlayers) {
    return { success: false, error: `Combat Arena #${code} is full (${room.players.size}/${room.maxPlayers}).` };
  }
  if (room.heistArena.matchState === 'playing') {
    return { success: false, error: `Match #${code} is already in progress! Wait for next round or join another lobby.` };
  }

  const playerId = 'ha_' + Math.random().toString(36).substring(2, 10);
  const p = params?.player || {};
  const playerName = sanitizePlayerName(p.name, `Fighter ${room.players.size + 1}`);
  const usedSlots = new Set(Array.from(room.players.values()).map((pl) => pl.arenaSpawnSlot ?? 0));
  let spawnSlot = 0;
  while (usedSlots.has(spawnSlot) && spawnSlot < 20) spawnSlot++;
  const color = HEIST_ARENA_PALETTE[spawnSlot % HEIST_ARENA_PALETTE.length];

  const newPlayer: RoomPlayer = {
    id: playerId,
    ws,
    name: playerName,
    carNumber: spawnSlot + 1,
    teamId: 'heist_arena',
    teamColor: color,
    accentColor: '#ffffff',
    isHost: false,
    isReady: true,
    gridSlot: spawnSlot + 1,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    lateralOffset: 0,
    position: spawnSlot + 1,
    finished: false,
    lastActive: Date.now(),
    arenaColor: color,
    arenaSpawnSlot: spawnSlot,
    arenaFloor: 1,
    arenaX: 180 + (spawnSlot % 4) * 140,
    arenaY: 420,
    arenaAimAngle: -Math.PI / 2,
    arenaWalkCycle: 0,
    arenaHp: 100,
    arenaMaxHp: 100,
    arenaAlive: true,
    arenaKills: 0,
    arenaDeaths: 0,
    arenaLootCash: 0,
    arenaDamageDealt: 0,
    arenaRespawnAt: 0,
    arenaSpawnProtectedUntil: 0,
  };

  room.players.set(playerId, newPlayer);
  room.lastActive = Date.now();
  if (ws) {
    socketToRoom.set(ws, { code, playerId });
  }

  const sysMsg: ChatMessage = {
    sender: 'Combat Arena',
    carNumber: 1,
    teamColor: color,
    text: `${playerName} joined the arena (${room.players.size}/${room.maxPlayers}).`,
    timestamp: Date.now(),
    isSystem: true,
  };
  room.chatMessages.push(sysMsg);
  if (room.chatMessages.length > 50) room.chatMessages.shift();

  broadcastToRoom(room, { type: 'chat_broadcast', payload: sysMsg });
  broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });

  return { success: true, room, playerId };
}

function startHeistMatchCore(
  room: Room,
  opts?: {
    vaults?: Array<{ id: string; floor: number; label: string; cashShare: number }>;
    bots?: Array<{ id: number; floor: number }>;
  }
): { success: boolean; error?: string } {
  const arena = room.heistArena;
  if (!arena) return { success: false, error: 'Not an Arena room.' };
  if (room.players.size < 2) {
    return {
      success: false,
      error: arena.style === '1v1'
        ? 'Need 2 players in the lobby to start a 1v1 Duel!'
        : 'Need at least 2 players in the lobby to start a Free-For-All match!',
    };
  }

  const now = Date.now();
  const isPureCombatArena = arena.targetCategory === 'ARENA' || arena.targetId.startsWith('arena_');
  const botsEnabled = isPureCombatArena ? false : arena.botsEnabled;
  if (isPureCombatArena) {
    arena.botsEnabled = false;
    room.aiPoliceEnabled = false;
  }
  const rawBots: HeistArenaBotState[] = !isPureCombatArena && botsEnabled && Array.isArray(opts?.bots)
    ? opts.bots.map((b) => ({
        id: Number(b.id),
        floor: Number(b.floor ?? 1),
        alive: true,
        respawnAt: 0,
      }))
    : [];

  const rawVaults: HeistArenaVaultState[] = isPureCombatArena
    ? []
    : Array.isArray(opts?.vaults) && opts.vaults.length > 0
    ? opts.vaults.map((v) => {
        const fl = Number(v.floor ?? 1);
        const floorHasBots = rawBots.some((b) => b.alive && b.floor === fl);
        return {
          id: String(v.id),
          floor: fl,
          label: String(v.label || 'MAIN VAULT'),
          cashShare: Math.max(1000, Math.round(Number(v.cashShare || arena.payoutCash))),
          unlocked: !botsEnabled || !floorHasBots,
          lootedBy: null,
          lootedByName: null,
        };
      })
    : [];

  arena.bots = rawBots;
  arena.vaults = rawVaults;
  arena.matchState = 'playing';
  arena.matchStartedAt = now;
  arena.winnerId = null;
  arena.winnerName = null;
  arena.winReason = null;
  room.status = 'racing';
  room.lastActive = now;

  let slotIdx = 0;
  for (const player of room.players.values()) {
    player.arenaSpawnSlot = slotIdx;
    player.arenaColor = HEIST_ARENA_PALETTE[slotIdx % HEIST_ARENA_PALETTE.length];
    player.arenaFloor = 1;
    player.arenaHp = 100;
    player.arenaMaxHp = 100;
    player.arenaAlive = true;
    player.arenaKills = 0;
    player.arenaDeaths = 0;
    player.arenaLootCash = 0;
    player.arenaDamageDealt = 0;
    player.lastArenaHitRecvAt = 0;
    player.arenaRespawnAt = 0;
    player.arenaSpawnProtectedUntil = now + 1500;
    slotIdx++;
  }

  const pub = getPublicRoomState(room);
  broadcastToRoom(room, { type: 'heist_match_started', payload: { room: pub } });
  broadcastToRoom(room, { type: 'room_updated', payload: { room: pub } });
  return { success: true };
}

function getHeistSortedStandings(room: Room) {
  const players = Array.from(room.players.values());
  return players
    .sort((a, b) => {
      if (Boolean(b.arenaAlive) !== Boolean(a.arenaAlive)) {
        return b.arenaAlive ? 1 : -1;
      }
      if ((b.arenaKills || 0) !== (a.arenaKills || 0)) {
        return (b.arenaKills || 0) - (a.arenaKills || 0);
      }
      if ((a.arenaDeaths || 0) !== (b.arenaDeaths || 0)) {
        return (a.arenaDeaths || 0) - (b.arenaDeaths || 0);
      }
      if ((b.arenaDamageDealt || 0) !== (a.arenaDamageDealt || 0)) {
        return (b.arenaDamageDealt || 0) - (a.arenaDamageDealt || 0);
      }
      return (b.arenaHp || 0) - (a.arenaHp || 0);
    })
    .map((p, idx) => ({
      rank: idx + 1,
      playerId: p.id,
      name: p.name,
      color: p.arenaColor || '#facc15',
      alive: Boolean(p.arenaAlive),
      hp: p.arenaHp ?? 0,
      kills: p.arenaKills ?? 0,
      deaths: p.arenaDeaths ?? 0,
      lootCash: p.arenaLootCash ?? 0,
      damageDealt: p.arenaDamageDealt ?? 0,
    }));
}

function finishHeistMatchCore(room: Room, explicitWinner: RoomPlayer | null, winReason: string) {
  const arena = room.heistArena;
  if (!arena || arena.matchState === 'finished') return;
  const standings = getHeistSortedStandings(room);
  const top = explicitWinner
    ? room.players.get(explicitWinner.id) || explicitWinner
    : room.players.get(standings[0]?.playerId || '');

  arena.matchState = 'finished';
  arena.winnerId = top?.id || standings[0]?.playerId || null;
  arena.winnerName = top?.name || standings[0]?.name || 'No Winner';
  arena.winReason = winReason;
  room.status = 'finished';
  room.lastActive = Date.now();

  const sysMsg: ChatMessage = {
    sender: 'Combat Arena',
    carNumber: 1,
    teamColor: '#facc15',
    text: `🏆 ${arena.winnerName} WON Round #${arena.roundNumber} (${winReason}) with ${top?.arenaKills ?? 0} KO(s)!`,
    timestamp: Date.now(),
    isSystem: true,
  };
  room.chatMessages.push(sysMsg);
  if (room.chatMessages.length > 50) room.chatMessages.shift();

  const pub = getPublicRoomState(room);
  broadcastToRoom(room, {
    type: 'heist_match_ended',
    payload: {
      winnerId: arena.winnerId,
      winnerName: arena.winnerName,
      winReason,
      roundNumber: arena.roundNumber,
      standings,
      room: pub,
    },
  });
  broadcastToRoom(room, { type: 'chat_broadcast', payload: sysMsg });
  broadcastToRoom(room, { type: 'room_updated', payload: { room: pub } });
}

function checkHeistMatchEndConditions(room: Room) {
  const arena = room.heistArena;
  if (!arena || arena.matchState !== 'playing') return;
  if (room.players.size <= 1) {
    const remaining = Array.from(room.players.values())[0] || null;
    finishHeistMatchCore(room, remaining, 'Opponent Disconnected');
    return;
  }
  const alivePlayers = Array.from(room.players.values()).filter((p) => Boolean(p.arenaAlive));
  if (alivePlayers.length <= 1) {
    finishHeistMatchCore(room, alivePlayers[0] || null, 'Last Fighter Standing Wins!');
  }
}

// WebSocket connection lifecycle
wss.on('connection', (ws: WebSocket) => {
  let boundPlayerId: string | null = null;
  let boundCode: string | null = null;

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());

      if (msg.type === 'create_room') {
        const { room, playerId, code } = createRoomCore(msg.payload || {}, ws);
        boundPlayerId = playerId;
        boundCode = code;

        ws.send(
          JSON.stringify({
            type: 'room_created',
            payload: {
              room: getPublicRoomState(room),
              yourId: playerId,
              playerId,
            },
          })
        );
      } else if (msg.type === 'join_room') {
        const res = joinRoomCore(msg.payload || {}, ws);
        if (!res.success || !res.room || !res.playerId) {
          ws.send(
            JSON.stringify({
              type: 'error',
              payload: { message: res.error || 'Failed to join room' },
            })
          );
          return;
        }

        boundPlayerId = res.playerId;
        boundCode = res.room.code;

        ws.send(
          JSON.stringify({
            type: 'room_joined',
            payload: {
              room: getPublicRoomState(res.room),
              yourId: res.playerId,
              playerId: res.playerId,
            },
          })
        );
      } else if (msg.type === 'update_settings') {
        const link = socketToRoom.get(ws);
        if (!link) return;
        const room = rooms.get(link.code);
        if (!room || room.hostId !== link.playerId) return;

        const { circuitId, laps, botCount, botDifficulty, hasTeammates } = msg.payload || {};
        if (circuitId) room.circuitId = circuitId;
        if (typeof laps === 'number') room.laps = Math.max(1, Math.min(20, laps));
        if (typeof botCount === 'number') {
          const maxBots = Math.max(0, 20 - room.players.size);
          room.botCount = Math.min(maxBots, Math.max(0, botCount));
        }
        if (botDifficulty) room.botDifficulty = botDifficulty;
        if (typeof hasTeammates === 'boolean') room.hasTeammates = hasTeammates;
        room.lastActive = Date.now();

        broadcastToRoom(room, {
          type: 'room_updated',
          payload: { room: getPublicRoomState(room) },
        });
      } else if (msg.type === 'toggle_ready') {
        const link = socketToRoom.get(ws);
        if (!link) return;
        const room = rooms.get(link.code);
        if (!room) return;
        const player = room.players.get(link.playerId);
        if (player) {
          player.isReady = !player.isReady;
          room.lastActive = Date.now();
          broadcastToRoom(room, {
            type: 'room_updated',
            payload: { room: getPublicRoomState(room) },
          });
        }
      } else if (msg.type === 'start_race') {
        const link = socketToRoom.get(ws);
        if (!link) return;
        const room = rooms.get(link.code);
        if (!room || room.hostId !== link.playerId) return;

        room.status = 'racing';
        room.lastActive = Date.now();

        let slot = 1;
        for (const p of room.players.values()) {
          p.gridSlot = slot++;
          p.lap = 1;
          p.progress = 0;
          p.speedKmh = 0;
          p.finished = false;
        }

        broadcastToRoom(room, {
          type: 'race_started',
          payload: {
            room: getPublicRoomState(room),
            circuitId: room.circuitId,
            laps: room.laps,
            botCount: room.botCount,
            botDifficulty: room.botDifficulty,
            hasTeammates: room.hasTeammates,
          },
        });
      } else if (msg.type === 'telemetry') {
        const link = socketToRoom.get(ws);
        if (!link) return;
        const room = rooms.get(link.code);
        if (!room || room.status !== 'racing') return;
        const player = room.players.get(link.playerId);
        if (!player) return;

        const { progress, lap, speedKmh, lateralOffset, heading, carPos, position } = msg.payload || {};
        player.progress = progress ?? player.progress;
        player.lap = lap ?? player.lap;
        player.speedKmh = speedKmh ?? player.speedKmh;
        player.lateralOffset = lateralOffset ?? player.lateralOffset;
        player.position = position ?? player.position;
        player.lastActive = Date.now();

        broadcastToRoom(
          room,
          {
            type: 'peer_telemetry',
            payload: {
              playerId: player.id,
              name: player.name,
              carNumber: player.carNumber,
              teamId: player.teamId,
              teamColor: player.teamColor,
              accentColor: player.accentColor,
              progress,
              lap,
              speedKmh,
              lateralOffset,
              heading,
              carPos,
              position,
            },
          },
          ws
        );
      } else if (msg.type === 'player_finished') {
        const link = socketToRoom.get(ws);
        if (!link) return;
        const room = rooms.get(link.code);
        if (!room) return;
        const player = room.players.get(link.playerId);
        if (player) {
          player.finished = true;
          player.finishTime = msg.payload?.finishTime || Date.now();
          broadcastToRoom(room, {
            type: 'player_finished',
            payload: {
              playerId: player.id,
              name: player.name,
              finishTime: player.finishTime,
            },
          });
        }
      } else if (msg.type === 'chat_message') {
        const link = socketToRoom.get(ws);
        if (!link) return;
        const room = rooms.get(link.code);
        if (!room) return;
        const player = room.players.get(link.playerId);
        if (player && msg.payload?.text) {
          const chatMsg: ChatMessage = {
            sender: player.name,
            carNumber: player.carNumber,
            teamColor: player.teamColor,
            text: String(msg.payload.text).slice(0, 140),
            timestamp: Date.now(),
          };
          room.chatMessages.push(chatMsg);
          if (room.chatMessages.length > 50) room.chatMessages.shift();
          broadcastToRoom(room, {
            type: 'chat_broadcast',
            payload: chatMsg,
          });
        }
      } else if (msg.type === 'metro_create_server') {
        handleDisconnect(ws, true);
        const { room, playerId, code } = createMetroServerCore(msg.payload || {}, ws);
        boundPlayerId = playerId;
        boundCode = code;
        ws.send(
          JSON.stringify({
            type: 'metro_server_created',
            payload: {
              room: getPublicRoomState(room),
              yourId: playerId,
              playerId,
            },
          })
        );
      } else if (msg.type === 'metro_join_server') {
        handleDisconnect(ws, true);
        const res = joinMetroServerCore(msg.payload || {}, ws);
        if (!res.success || !res.room || !res.playerId) {
          ws.send(
            JSON.stringify({
              type: 'error',
              payload: { message: res.error || 'Failed to join Metro City server.' },
            })
          );
          return;
        }
        boundPlayerId = res.playerId;
        boundCode = res.room.code;
        ws.send(
          JSON.stringify({
            type: 'metro_server_joined',
            payload: {
              room: getPublicRoomState(res.room),
              yourId: res.playerId,
              playerId: res.playerId,
            },
          })
        );
      } else if (msg.type === 'rebind_player') {
        const code = String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        const player = room?.players.get(playerId);
        if (room && player) {
          rebindPlayerSocket(ws, room, player);
          boundPlayerId = playerId;
          boundCode = code;
          ws.send(
            JSON.stringify({
              type: 'room_updated',
              payload: { room: getPublicRoomState(room), yourId: playerId, playerId },
            })
          );
          if (room.mode === 'metro_city') {
            for (const other of room.players.values()) {
              if (other.id !== player.id) {
                ws.send(JSON.stringify({ type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(other) }));
              }
            }
          } else if (room.mode === 'heist_arena') {
            for (const other of room.players.values()) {
              if (other.id !== player.id) {
                ws.send(
                  JSON.stringify({
                    type: 'heist_peer_state',
                    payload: {
                      playerId: other.id,
                      name: other.name,
                      color: other.arenaColor || '#facc15',
                      floor: other.arenaFloor ?? 1,
                      x: other.arenaX ?? 180,
                      y: other.arenaY ?? 420,
                      aimAngle: other.arenaAimAngle ?? 0,
                      walkCycle: other.arenaWalkCycle ?? 0,
                      hp: other.arenaHp ?? 100,
                      maxHp: other.arenaMaxHp ?? 100,
                      alive: Boolean(other.arenaAlive),
                      kills: other.arenaKills ?? 0,
                      lootCash: other.arenaLootCash ?? 0,
                    },
                  })
                );
              }
            }
          }
        }
      } else if (msg.type === 'metro_player_state') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        if (!link) {
          player.ws = ws;
          socketToRoom.set(ws, { code, playerId });
        }
        updateMetroPlayerTelemetryCore(room, player, msg.payload || {});
        broadcastToRoom(
          room,
          {
            type: 'metro_peer_state',
            payload: buildMetroPeerTelemetryPacket(player),
          },
          ws
        );
      } else if (msg.type === 'metro_set_role') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        const desiredRole: MetroRole = msg.payload?.role === 'cop' ? 'cop' : 'civilian';
        if (desiredRole === 'cop' && (player.isRobbingBank || (player.carryingLoot || 0) > 0 || (player.wantedStars || 0) > 0)) {
          ws.send(
            JSON.stringify({
              type: 'error',
              payload: { message: 'Cannot clock in as Police Officer while actively robbing or wanted!' },
            })
          );
          return;
        }
        player.role = desiredRole;
        player.isPoliceOnDuty = desiredRole === 'cop';
        if (desiredRole === 'cop') {
          player.crewId = undefined;
          player.crewName = undefined;
        }
        if (!player.isPoliceOnDuty) player.sirenActive = false;
        room.lastActive = Date.now();
        broadcastToRoom(room, {
          type: 'metro_peer_state',
          payload: buildMetroPeerTelemetryPacket(player),
        });
        broadcastToRoom(room, {
          type: 'room_updated',
          payload: { room: getPublicRoomState(room) },
        });
      } else if (msg.type === 'metro_crew_action') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        const action = msg.payload?.action === 'create' ? 'create' : msg.payload?.action === 'leave' ? 'leave' : 'join';
        const res = handleMetroCrewActionCore(room, player, action, {
          crewId: msg.payload?.crewId,
          crewName: msg.payload?.crewName,
          targetPlayerId: msg.payload?.targetPlayerId,
        });
        if (!res.success) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: res.error || 'Crew action failed.' } }));
        }
      } else if (msg.type === 'metro_crew_invite') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const sender = room.players.get(playerId);
        const targetId = String(msg.payload?.targetPlayerId || '').trim();
        const target = room.players.get(targetId);
        if (!sender || !target) return;
        if (sender.isPoliceOnDuty || sender.role === 'cop') {
          ws.send(JSON.stringify({ type: 'error', payload: { message: 'Go Off-Duty before inviting players to a Heist Crew.' } }));
          return;
        }
        if (target.isPoliceOnDuty || target.role === 'cop') {
          ws.send(JSON.stringify({ type: 'error', payload: { message: `${target.name} is an on-duty police officer.` } }));
          return;
        }
        if (!sender.crewId) {
          handleMetroCrewActionCore(room, sender, 'create', { crewName: `${sender.name}'s Crew` });
        }
        const invitePayload = {
          inviteId: 'inv_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          fromPlayerId: sender.id,
          fromPlayerName: sender.name,
          crewId: sender.crewId,
          crewName: sender.crewName || `${sender.name}'s Crew`,
          crewSize: getMetroCrewMembers(room, sender.crewId).length,
        };
        recordRoomEvent(room, { type: 'metro_crew_invite', payload: invitePayload }, target.id);
        if (target.ws && target.ws.readyState === WebSocket.OPEN) {
          target.ws.send(
            JSON.stringify({
              type: 'metro_crew_invite',
              payload: invitePayload,
            })
          );
        }
      } else if (msg.type === 'metro_crew_accept') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        const res = handleMetroCrewActionCore(room, player, 'join', {
          crewId: msg.payload?.crewId,
          targetPlayerId: msg.payload?.fromPlayerId,
        });
        if (!res.success) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: res.error || 'Could not join crew.' } }));
        }
      } else if (msg.type === 'metro_robbery_start') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        if (player.isPoliceOnDuty || player.role === 'cop') {
          ws.send(JSON.stringify({ type: 'error', payload: { message: 'Sworn officers cannot rob banks!' } }));
          return;
        }
        if (player.isArrested && player.arrestedUntil && player.arrestedUntil > Date.now()) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: 'Cannot rob while in custody!' } }));
          return;
        }

        const pld = msg.payload || {};
        player.isRobbingBank = true;
        player.role = 'robber';
        player.wantedStars = 5;
        player.robberyTargetId = String(pld.targetId || 'bank_central').slice(0, 64);
        player.robberyTargetName = String(pld.targetName || 'Metro City Bank').slice(0, 80);
        player.robberyX = typeof pld.x === 'number' ? pld.x : (player.x ?? 1255);
        player.robberyZ = typeof pld.z === 'number' ? pld.z : (player.z ?? -245);
        player.robberyPotentialCash = Math.max(1000, Math.round(Number(pld.potentialCash || 25000)));
        player.robberyStartedAt = Date.now();
        room.lastActive = Date.now();

        const crewMembers = player.crewId ? getMetroCrewMembers(room, player.crewId) : [];
        const crewSize = Math.max(1, crewMembers.length);

        const alertPayload = {
          robberId: player.id,
          robberName: player.name,
          crewId: player.crewId || undefined,
          crewName: player.crewName || undefined,
          crewSize,
          targetId: player.robberyTargetId,
          targetName: player.robberyTargetName,
          category: String(pld.category || 'BANK').slice(0, 24),
          x: player.robberyX,
          z: player.robberyZ,
          potentialCash: player.robberyPotentialCash,
          startedAt: player.robberyStartedAt,
        };

        const alertMsg: ChatMessage = {
          sender: '911 DISPATCH',
          carNumber: 911,
          teamColor: '#ef4444',
          text:
            crewSize > 1
              ? `🚨 CREW ROBBERY (${crewSize}x) at ${player.robberyTargetName}! ${player.crewName || player.name} ($${player.robberyPotentialCash.toLocaleString()} · Escalated Police Bots!)`
              : `🚨 ARMED ROBBERY IN PROGRESS at ${player.robberyTargetName}! Suspect: ${player.name} ($${player.robberyPotentialCash.toLocaleString()})`,
          timestamp: Date.now(),
          isSystem: true,
        };
        room.chatMessages.push(alertMsg);
        if (room.chatMessages.length > 50) room.chatMessages.shift();

        broadcastToRoom(room, { type: 'metro_robbery_alert', payload: alertPayload });
        broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
        broadcastToRoom(room, { type: 'chat_broadcast', payload: alertMsg });
        broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
      } else if (msg.type === 'metro_robbery_complete') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;

        const lootAdded = Math.max(0, Math.round(Number(msg.payload?.lootAmount ?? player.robberyPotentialCash ?? 25000)));
        player.isRobbingBank = false;
        player.carryingLoot = (player.carryingLoot || 0) + lootAdded;
        player.wantedStars = 5;
        player.role = 'robber';
        room.lastActive = Date.now();

        broadcastToRoom(room, {
          type: 'metro_robbery_escape',
          payload: {
            robberId: player.id,
            robberName: player.name,
            targetName: player.robberyTargetName || 'Metro City Vault',
            carryingLoot: player.carryingLoot,
            x: player.x ?? 0,
            z: player.z ?? 0,
          },
        });
        broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
        broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
      } else if (msg.type === 'metro_robbery_abort') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        player.isRobbingBank = false;
        player.wantedStars = Math.max(player.wantedStars || 0, 3);
        player.role = 'robber';
        room.lastActive = Date.now();
        broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
        broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
      } else if (msg.type === 'metro_robbery_laundered') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const player = room.players.get(playerId);
        if (!player) return;
        executeMetroRobberyLaunderCore(
          room,
          player,
          msg.payload?.lootAmount,
          msg.payload?.targetName
        );
      } else if (msg.type === 'metro_arrest_attempt') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'metro_city') return;
        const cop = room.players.get(playerId);
        if (!cop) return;
        const targetId = String(msg.payload?.targetPlayerId || '').trim();
        const arrestClientId = msg.payload?.arrestClientId ? String(msg.payload.arrestClientId) : undefined;
        const res = executeServerAuthoritativeArrest(room, cop, targetId, arrestClientId);
        if (!res.success) {
          ws.send(
            JSON.stringify({
              type: 'metro_arrest_denied',
              payload: { message: res.error || 'Arrest failed' },
            })
          );
        }
      } else if (msg.type === 'heist_create_room') {
        handleDisconnect(ws, true);
        const { room, playerId, code } = createHeistRoomCore(msg.payload || {}, ws);
        boundPlayerId = playerId;
        boundCode = code;
        ws.send(
          JSON.stringify({
            type: 'heist_room_created',
            payload: { room: getPublicRoomState(room), yourId: playerId, playerId },
          })
        );
      } else if (msg.type === 'heist_join_room') {
        handleDisconnect(ws, true);
        const res = joinHeistRoomCore(msg.payload || {}, ws);
        if (!res.success || !res.room || !res.playerId) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: res.error || 'Failed to join Heist Arena.' } }));
          return;
        }
        boundPlayerId = res.playerId;
        boundCode = res.room.code;
        ws.send(
          JSON.stringify({
            type: 'heist_room_joined',
            payload: { room: getPublicRoomState(res.room), yourId: res.playerId, playerId: res.playerId },
          })
        );
      } else if (msg.type === 'heist_update_config') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || !room.heistArena) return;
        if (room.hostId !== playerId || room.heistArena.matchState !== 'lobby') return;
        const p = msg.payload || {};
        if (p.style === '1v1' || p.style === 'solos') {
          room.heistArena.style = p.style;
          room.heistArena.roundDurationSec = 0;
          room.maxPlayers = p.style === '1v1' ? 2 : Math.max(room.players.size, Math.min(16, Number(p.maxPlayers ?? room.maxPlayers)));
        }
        if (typeof p.maxPlayers === 'number' && room.heistArena.style === 'solos') {
          room.maxPlayers = Math.max(Math.max(2, room.players.size), Math.min(16, p.maxPlayers));
        }
        if (p.targetId) {
          room.heistArena.targetId = String(p.targetId).slice(0, 64);
          room.heistArena.targetName = String(p.targetName || room.heistArena.targetName).slice(0, 80);
          room.heistArena.targetCategory =
            p.targetCategory === 'JEWELRY' ||
            p.targetCategory === 'STORE' ||
            p.targetCategory === 'HOUSE' ||
            p.targetCategory === 'BANK'
              ? p.targetCategory
              : 'ARENA';
          room.heistArena.payoutCash = Math.max(0, Math.round(Number(p.payoutCash ?? room.heistArena.payoutCash ?? 0)));
          room.heistArena.streetLocation = String(p.streetLocation || room.heistArena.streetLocation).slice(0, 80);
          room.heistArena.icon = String(p.icon || '🏭').slice(0, 8);
          room.circuitId = room.heistArena.targetId;
        }
        const isPureArenaNow =
          room.heistArena.targetCategory === 'ARENA' || room.heistArena.targetId.startsWith('arena_');
        if (isPureArenaNow) {
          room.heistArena.botsEnabled = false;
          room.aiPoliceEnabled = false;
        } else if (typeof p.botsEnabled === 'boolean') {
          room.heistArena.botsEnabled = p.botsEnabled;
          room.aiPoliceEnabled = p.botsEnabled;
        }
        room.lastActive = Date.now();
        broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
      } else if (msg.type === 'heist_toggle_ready') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena') return;
        const player = room.players.get(playerId);
        if (!player) return;
        player.isReady = typeof msg.payload?.isReady === 'boolean' ? msg.payload.isReady : !player.isReady;
        broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
      } else if (msg.type === 'heist_start_match') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena') return;
        if (room.hostId !== playerId) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: 'Only the host can start the Heist match.' } }));
          return;
        }
        const res = startHeistMatchCore(room, {
          vaults: msg.payload?.vaults,
          bots: msg.payload?.bots,
        });
        if (!res.success) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: res.error || 'Could not start match.' } }));
        }
      } else if (msg.type === 'heist_rematch') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || !room.heistArena) return;
        if (room.hostId !== playerId) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: 'Only the host can restart the round.' } }));
          return;
        }
        room.heistArena.roundNumber += 1;
        if (typeof msg.payload?.targetId === 'string' && msg.payload.targetId.trim()) {
          room.heistArena.targetId = String(msg.payload.targetId).slice(0, 64);
        }
        if (typeof msg.payload?.targetName === 'string' && msg.payload.targetName.trim()) {
          room.heistArena.targetName = String(msg.payload.targetName).slice(0, 80);
        }
        if (typeof msg.payload?.streetLocation === 'string' && msg.payload.streetLocation.trim()) {
          room.heistArena.streetLocation = String(msg.payload.streetLocation).slice(0, 80);
        }
        if (typeof msg.payload?.icon === 'string' && msg.payload.icon.trim()) {
          room.heistArena.icon = String(msg.payload.icon).slice(0, 16);
        }
        if (msg.payload?.immediateStart) {
          startHeistMatchCore(room, {
            vaults: msg.payload?.vaults,
            bots: msg.payload?.bots,
          });
        } else {
          room.heistArena.matchState = 'lobby';
          room.heistArena.winnerId = null;
          room.heistArena.winnerName = null;
          room.heistArena.winReason = null;
          room.status = 'lobby';
          for (const pl of room.players.values()) {
            pl.arenaHp = 100;
            pl.arenaAlive = true;
            pl.arenaKills = 0;
            pl.arenaDeaths = 0;
            pl.arenaLootCash = 0;
            pl.arenaDamageDealt = 0;
            pl.arenaRespawnAt = 0;
            pl.arenaSpawnProtectedUntil = 0;
          }
          broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
        }
      } else if (msg.type === 'heist_player_state') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || !room.heistArena) return;
        const player = room.players.get(playerId);
        if (!player) return;
        if (!link) rebindPlayerSocket(ws, room, player);
        const p = msg.payload || {};
        player.lastActive = Date.now();
        if (typeof p.floor === 'number') player.arenaFloor = p.floor;
        if (typeof p.x === 'number') player.arenaX = p.x;
        if (typeof p.y === 'number') player.arenaY = p.y;
        if (typeof p.aimAngle === 'number') player.arenaAimAngle = p.aimAngle;
        if (typeof p.walkCycle === 'number') player.arenaWalkCycle = p.walkCycle;

        broadcastToRoom(
          room,
          {
            type: 'heist_peer_state',
            payload: {
              playerId: player.id,
              name: player.name,
              color: player.arenaColor || '#facc15',
              floor: player.arenaFloor ?? 1,
              x: player.arenaX ?? 180,
              y: player.arenaY ?? 420,
              aimAngle: player.arenaAimAngle ?? 0,
              walkCycle: player.arenaWalkCycle ?? 0,
              hp: player.arenaHp ?? 100,
              maxHp: player.arenaMaxHp ?? 100,
              alive: Boolean(player.arenaAlive),
              kills: player.arenaKills ?? 0,
              lootCash: player.arenaLootCash ?? 0,
            },
          },
          ws
        );
      } else if (msg.type === 'heist_shoot') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') return;
        const player = room.players.get(playerId);
        if (!player || !player.arenaAlive) return;
        if (!link) rebindPlayerSocket(ws, room, player);
        const p = msg.payload || {};
        broadcastToRoom(
          room,
          {
            type: 'heist_peer_shoot',
            payload: {
              playerId: player.id,
              color: player.arenaColor || '#facc15',
              floor: Number(p.floor ?? player.arenaFloor ?? 1),
              x: Number(p.x ?? player.arenaX ?? 0),
              y: Number(p.y ?? player.arenaY ?? 0),
              vx: Number(p.vx ?? 0),
              vy: Number(p.vy ?? 0),
            },
          },
          ws
        );
      } else if (msg.type === 'heist_hit_player') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const shooterId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const targetId = String(msg.payload?.targetPlayerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') return;
        processHeistHitCore(room, shooterId, targetId, Number(msg.payload?.damage ?? 25));
      } else if (msg.type === 'heist_bot_kill') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const botId = Number(msg.payload?.botId);
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') return;
        const player = room.players.get(playerId);
        if (!player || !player.arenaAlive) return;
        const bot = room.heistArena.bots.find((b) => b.id === botId);
        if (!bot || !bot.alive) return;
        bot.alive = false;
        bot.respawnAt = 0;
        broadcastToRoom(room, {
          type: 'heist_bot_killed',
          payload: { botId: bot.id, floor: bot.floor, killerId: player.id, killerName: player.name, respawnInMs: 0 },
        });
        const remainingOnFloor = room.heistArena.bots.filter((b) => b.alive && b.floor === bot.floor).length;
        if (remainingOnFloor === 0 && room.heistArena.vaults.length > 0) {
          for (const v of room.heistArena.vaults) {
            if (v.floor === bot.floor && !v.unlocked) {
              v.unlocked = true;
              broadcastToRoom(room, {
                type: 'heist_vault_unlocked',
                payload: { vaultId: v.id, floor: v.floor, label: v.label },
              });
            }
          }
        }
      } else if (msg.type === 'heist_claim_vault') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const vaultId = String(msg.payload?.vaultId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') return;
        const player = room.players.get(playerId);
        if (!player || !player.arenaAlive) return;
        const vault = room.heistArena.vaults.find((v) => v.id === vaultId);
        if (!vault || !vault.unlocked || vault.lootedBy) return;

        vault.lootedBy = player.id;
        vault.lootedByName = player.name;
        player.arenaLootCash = (player.arenaLootCash ?? 0) + vault.cashShare;
        broadcastToRoom(room, {
          type: 'heist_vault_claimed',
          payload: {
            vaultId: vault.id,
            floor: vault.floor,
            label: vault.label,
            cashShare: vault.cashShare,
            claimerId: player.id,
            claimerName: player.name,
          },
        });
        broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
      } else if (msg.type === 'heist_extract_win') {
        const link = socketToRoom.get(ws);
        const code = link?.code || String(msg.payload?.code || '').trim().toUpperCase();
        const playerId = link?.playerId || String(msg.payload?.playerId || '').trim();
        const room = rooms.get(code);
        if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') return;
        const player = room.players.get(playerId);
        if (!player || !player.arenaAlive) return;
        const allVaultsLooted =
          room.heistArena.vaults.length > 0 && room.heistArena.vaults.every((v) => Boolean(v.lootedBy));
        if (!allVaultsLooted && (player.arenaLootCash || 0) <= 0) return;
        if (allVaultsLooted) {
          player.arenaLootCash = (player.arenaLootCash ?? 0) + 5000;
          finishHeistMatchCore(room, null, 'Vaults Cleared & Extracted — Richest Robber Wins');
        }
      } else if (msg.type === 'leave_room') {
        handleDisconnect(ws, true);
      }
    } catch (e) {
      console.error('WebSocket parse error:', e);
    }
  });

  ws.on('close', () => {
    handleDisconnect(ws, false);
  });
});

function processHeistHitCore(room: Room, shooterId: string, targetId: string, rawDamage: number) {
  if (!room.heistArena || room.heistArena.matchState !== 'playing') return;
  const shooter = room.players.get(shooterId);
  const target = room.players.get(targetId);
  if (!shooter || !target || shooter.id === target.id) return;
  if (!shooter.arenaAlive || !target.arenaAlive) return;
  if ((shooter.arenaFloor ?? 1) !== (target.arenaFloor ?? 1)) return;

  const now = Date.now();
  if (target.arenaSpawnProtectedUntil && now < target.arenaSpawnProtectedUntil) return;
  if (target.lastArenaHitRecvAt && now - target.lastArenaHitRecvAt < 55) return;
  target.lastArenaHitRecvAt = now;

  const dmg = Math.max(10, Math.min(35, Math.round(Number(rawDamage || 25))));
  target.arenaHp = Math.max(0, (target.arenaHp ?? 100) - dmg);
  shooter.arenaDamageDealt = (shooter.arenaDamageDealt ?? 0) + dmg;
  room.lastActive = now;

  if (target.arenaHp <= 0) {
    target.arenaAlive = false;
    target.arenaDeaths = (target.arenaDeaths ?? 0) + 1;
    target.arenaRespawnAt = 0;
    shooter.arenaKills = (shooter.arenaKills ?? 0) + 1;

    broadcastToRoom(room, {
      type: 'heist_player_eliminated',
      payload: {
        targetId: target.id,
        targetName: target.name,
        killerId: shooter.id,
        killerName: shooter.name,
        killerKills: shooter.arenaKills,
        killerLootCash: shooter.arenaLootCash ?? 0,
        bountyAwarded: 0,
        respawnInMs: 0,
        targetDeaths: target.arenaDeaths,
        floor: target.arenaFloor ?? 1,
        x: target.arenaX ?? 0,
        y: target.arenaY ?? 0,
      },
    });
    broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
    checkHeistMatchEndConditions(room);
  } else {
    broadcastToRoom(room, {
      type: 'heist_player_damaged',
      payload: {
        targetId: target.id,
        shooterId: shooter.id,
        hp: target.arenaHp,
        maxHp: target.arenaMaxHp ?? 100,
      },
    });
  }
}

function removePlayerFromRoomCore(room: Room, playerId: string) {
  room.players.delete(playerId);

  if (room.mode === 'metro_city') {
    broadcastToRoom(room, {
      type: 'metro_peer_left',
      payload: { playerId },
    });
  } else if (room.mode === 'heist_arena') {
    broadcastToRoom(room, {
      type: 'heist_peer_left',
      payload: { playerId },
    });
  }

  if (room.players.size === 0) {
    rooms.delete(room.code);
  } else {
    if (room.hostId === playerId) {
      const nextPlayer = Array.from(room.players.values())[0];
      if (nextPlayer) {
        room.hostId = nextPlayer.id;
        nextPlayer.isHost = true;
      }
    }
    broadcastToRoom(room, {
      type: 'room_updated',
      payload: { room: getPublicRoomState(room) },
    });
    if (room.mode === 'heist_arena' && room.heistArena?.matchState === 'playing') {
      checkHeistMatchEndConditions(room);
    }
  }
}

function handleDisconnect(ws: WebSocket, explicitLeave = false) {
  const link = socketToRoom.get(ws);
  if (!link) return;
  socketToRoom.delete(ws);

  const room = rooms.get(link.code);
  if (!room) return;
  const player = room.players.get(link.playerId);
  if (!player) return;

  if (!explicitLeave) {
    // Only clear WS reference if this socket is still the player's active socket.
    // Prevents reconnect races from deleting the player or tearing down hosted rooms!
    if (player.ws && player.ws !== ws) return;
    player.ws = undefined;
    player.disconnectedAt = Date.now();
    return;
  }

  removePlayerFromRoomCore(room, link.playerId);
}

// Reap players that have no active WS AND no REST activity for >25s
setInterval(() => {
  const now = Date.now();
  for (const room of Array.from(rooms.values())) {
    for (const player of Array.from(room.players.values())) {
      const hasOpenWs = Boolean(player.ws && player.ws.readyState === WebSocket.OPEN);
      if (hasOpenWs) continue;
      const idleMs = now - Math.max(player.lastActive || 0, player.disconnectedAt || 0);
      // Grace period: 30s during active racing/combat/metro, or 90s while waiting in lobby to share code
      const limitMs = room.status === 'lobby' ? 90000 : 30000;
      if (idleMs >= limitMs) {
        removePlayerFromRoomCore(room, player.id);
      }
    }
  }
}, 5000);

// Automatic room closure after 30 minutes of inactivity if no one else joined
const ROOM_INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes

// 500ms Combat Arena Regeneration + Respawn + Clock check
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') continue;
    const arena = room.heistArena;
    let roomChanged = false;

    // Eliminated bots stay dead permanently (they regenerate HP while alive out of combat, but do not respawn)

    // 2. Regenerate / respawn eliminated players after 2.5s
    for (const pl of room.players.values()) {
      if (!pl.arenaAlive && pl.arenaRespawnAt && now >= pl.arenaRespawnAt) {
        pl.arenaAlive = true;
        pl.arenaHp = pl.arenaMaxHp ?? 100;
        pl.arenaRespawnAt = 0;
        pl.arenaSpawnProtectedUntil = now + 1500;
        pl.lastArenaHitRecvAt = now;
        pl.arenaSpawnSlot = ((pl.arenaSpawnSlot ?? 0) + 1) % 16;
        roomChanged = true;
        broadcastToRoom(room, {
          type: 'heist_player_respawned',
          payload: {
            playerId: pl.id,
            name: pl.name,
            hp: pl.arenaHp,
            maxHp: pl.arenaMaxHp ?? 100,
            spawnSlot: pl.arenaSpawnSlot,
          },
        });
      } else if (
        pl.arenaAlive &&
        (pl.arenaHp ?? 100) < (pl.arenaMaxHp ?? 100) &&
        now - (pl.lastArenaHitRecvAt || 0) >= 2500
      ) {
        pl.arenaHp = Math.min(pl.arenaMaxHp ?? 100, (pl.arenaHp ?? 100) + 6);
        broadcastToRoom(room, {
          type: 'heist_player_damaged',
          payload: {
            targetId: pl.id,
            shooterId: 'regen',
            hp: pl.arenaHp,
            maxHp: pl.arenaMaxHp ?? 100,
          },
        });
      }
    }

    if (roomChanged) {
      broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
    }

    checkHeistMatchEndConditions(room);
  }
}, 500);

// Periodic check for expired single-player lobbies
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    // If room has only 1 player (or empty) and has been active for >= 30 minutes
    if (room.players.size <= 1 && now - room.createdAt >= ROOM_INACTIVITY_LIMIT_MS) {
      console.log(`[Multiplayer] Room ${code} auto-closed after 30 minutes with no other players joining.`);
      broadcastToRoom(room, {
        type: 'room_closed',
        payload: { code, reason: 'Room automatically closed after 30 minutes of inactivity.' },
      });
      rooms.delete(code);
    }
  }
}, 30000);

// REST Endpoints for Fallback & Universal Compatibility
// 1. Get all public active F1 multiplayer rooms (filtering out expired single-player lobbies)
app.get('/api/rooms', (_req, res) => {
  const now = Date.now();
  const activeRooms = Array.from(rooms.values())
    .filter((r) => {
      if (r.mode !== 'f1') return false;
      if (r.status !== 'lobby' || r.players.size >= 20) return false;
      // Exclude rooms older than 30 minutes if nobody else joined
      if (r.players.size <= 1 && now - r.createdAt >= ROOM_INACTIVITY_LIMIT_MS) return false;
      return true;
    })
    .map((r) => getPublicRoomState(r));
  res.json({ success: true, rooms: activeRooms });
});

// 2. Quick Join or Auto-Matchmaking: joins an open F1 lobby or spins one up seamlessly
app.post('/api/rooms/quick-join', (req, res) => {
  const openRoom = Array.from(rooms.values()).find(
    (r) => r.mode === 'f1' && r.status === 'lobby' && r.players.size < 20
  );

  if (openRoom) {
    const result = joinRoomCore({ ...req.body, code: openRoom.code });
    if (result.success && result.room && result.playerId) {
      return res.json({
        success: true,
        code: result.room.code,
        yourId: result.playerId,
        playerId: result.playerId,
        room: getPublicRoomState(result.room),
        isNew: false,
      });
    }
  }

  // No open room found: create one right away
  const { room, playerId, code } = createRoomCore(req.body);
  return res.json({
    success: true,
    code,
    yourId: playerId,
    playerId,
    room: getPublicRoomState(room),
    isNew: true,
  });
});

app.post('/api/rooms/create', (req, res) => {
  const { room, playerId, code } = createRoomCore(req.body);
  res.json({
    success: true,
    code,
    yourId: playerId,
    playerId,
    room: getPublicRoomState(room),
  });
});

app.post('/api/rooms/join', (req, res) => {
  const result = joinRoomCore(req.body);
  if (!result.success || !result.room || !result.playerId) {
    return res.status(400).json({ success: false, error: result.error || 'Failed to join room' });
  }
  res.json({
    success: true,
    code: result.room.code,
    yourId: result.playerId,
    playerId: result.playerId,
    room: getPublicRoomState(result.room),
  });
});

// =========================================================================
// METRO CITY MULTIPLAYER REST ENDPOINTS (Server Browser, Host, Join, PvP)
// =========================================================================
app.get('/api/metro-rooms', (_req, res) => {
  const now = Date.now();
  const activeServers = Array.from(rooms.values())
    .filter((r) => {
      if (r.mode !== 'metro_city' || !r.isPublic) return false;
      if (r.players.size === 0) return false;
      if (r.players.size <= 1 && now - r.createdAt >= ROOM_INACTIVITY_LIMIT_MS) return false;
      return true;
    })
    .map((r) => getPublicRoomState(r));
  res.json({ success: true, rooms: activeServers });
});

app.post('/api/metro-rooms/create', (req, res) => {
  const { room, playerId, code } = createMetroServerCore(req.body);
  res.json({
    success: true,
    code,
    yourId: playerId,
    playerId,
    room: getPublicRoomState(room),
  });
});

app.post('/api/metro-rooms/join', (req, res) => {
  const result = joinMetroServerCore(req.body);
  if (!result.success || !result.room || !result.playerId) {
    return res.status(400).json({ success: false, error: result.error || 'Failed to join Metro City server.' });
  }
  res.json({
    success: true,
    code: result.room.code,
    yourId: result.playerId,
    playerId: result.playerId,
    room: getPublicRoomState(result.room),
  });
});

app.post('/api/metro-rooms/quick-join', (req, res) => {
  const openServer = Array.from(rooms.values()).find(
    (r) => r.mode === 'metro_city' && r.isPublic && r.players.size < r.maxPlayers
  );
  if (openServer) {
    const result = joinMetroServerCore({ ...req.body, code: openServer.code });
    if (result.success && result.room && result.playerId) {
      return res.json({
        success: true,
        code: result.room.code,
        yourId: result.playerId,
        playerId: result.playerId,
        room: getPublicRoomState(result.room),
        isNew: false,
      });
    }
  }
  const { room, playerId, code } = createMetroServerCore(req.body);
  return res.json({
    success: true,
    code,
    yourId: playerId,
    playerId,
    room: getPublicRoomState(room),
    isNew: true,
  });
});

app.post('/api/metro-rooms/:code/telemetry', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'metro_city') {
    return res.status(404).json({ success: false, error: 'Metro City server not found' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const sinceSeq = Number(req.body?.sinceSeq ?? 0);
  const player = room.players.get(playerId);
  if (player) {
    updateMetroPlayerTelemetryCore(room, player, req.body || {});
  }
  const peers = Array.from(room.players.values())
    .filter((p) => p.id !== playerId)
    .map((p) => buildMetroPeerTelemetryPacket(p));
  const events = (room.metroEvents || []).filter(
    (ev) => ev.seq > sinceSeq && (!ev.targetPlayerId || ev.targetPlayerId === playerId)
  );
  res.json({
    success: true,
    peers,
    events,
    lastSeq: room.metroEventSeq || 0,
    room: getPublicRoomState(room),
  });
});

app.post('/api/metro-rooms/:code/crew-invite', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'metro_city') {
    return res.status(404).json({ success: false, error: 'Metro City server not found' });
  }
  const senderId = String(req.body?.playerId || '').trim();
  const targetId = String(req.body?.targetPlayerId || '').trim();
  const sender = room.players.get(senderId);
  const target = room.players.get(targetId);
  if (!sender || !target) {
    return res.status(404).json({ success: false, error: 'Player not found in server' });
  }
  if (sender.isPoliceOnDuty || sender.role === 'cop') {
    return res.status(400).json({ success: false, error: 'Go Off-Duty before inviting players to a Heist Crew.' });
  }
  if (target.isPoliceOnDuty || target.role === 'cop') {
    return res.status(400).json({ success: false, error: `${target.name} is an on-duty police officer.` });
  }
  if (!sender.crewId) {
    handleMetroCrewActionCore(room, sender, 'create', { crewName: `${sender.name}'s Crew` });
  }
  const invitePayload = {
    inviteId: 'inv_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    fromPlayerId: sender.id,
    fromPlayerName: sender.name,
    crewId: sender.crewId,
    crewName: sender.crewName || `${sender.name}'s Crew`,
    crewSize: getMetroCrewMembers(room, sender.crewId).length,
  };
  recordRoomEvent(room, { type: 'metro_crew_invite', payload: invitePayload }, target.id);
  if (target.ws && target.ws.readyState === WebSocket.OPEN) {
    target.ws.send(JSON.stringify({ type: 'metro_crew_invite', payload: invitePayload }));
  }
  res.json({ success: true, invite: invitePayload, room: getPublicRoomState(room) });
});

app.post('/api/metro-rooms/:code/arrest', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'metro_city') {
    return res.status(404).json({ success: false, error: 'Metro City server not found' });
  }
  const copId = String(req.body?.playerId || '').trim();
  const targetPlayerId = String(req.body?.targetPlayerId || '').trim();
  const arrestClientId = req.body?.arrestClientId ? String(req.body.arrestClientId) : undefined;
  const cop = room.players.get(copId);
  if (!cop) {
    return res.status(403).json({ success: false, error: 'You are not connected to this Metro City server.' });
  }
  const result = executeServerAuthoritativeArrest(room, cop, targetPlayerId, arrestClientId);
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  res.json({ success: true, arrest: result.arrestData });
});

app.post('/api/metro-rooms/:code/robbery', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'metro_city') {
    return res.status(404).json({ success: false, error: 'Metro City server not found' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const player = room.players.get(playerId);
  if (!player) {
    return res.status(404).json({ success: false, error: 'Player not found in server' });
  }
  const action = String(req.body?.action || '');
  if (action === 'start') {
    if (player.isPoliceOnDuty || player.role === 'cop') {
      return res.status(400).json({ success: false, error: 'Officers cannot commit robberies.' });
    }
    player.isRobbingBank = true;
    player.role = 'robber';
    player.wantedStars = 5;
    player.robberyTargetId = String(req.body?.targetId || 'bank_central').slice(0, 64);
    player.robberyTargetName = String(req.body?.targetName || 'Metro City Bank').slice(0, 80);
    player.robberyX = typeof req.body?.x === 'number' ? req.body.x : (player.x ?? 1255);
    player.robberyZ = typeof req.body?.z === 'number' ? req.body.z : (player.z ?? -245);
    player.robberyPotentialCash = Math.max(1000, Math.round(Number(req.body?.potentialCash || 25000)));
    player.robberyStartedAt = Date.now();
    const crewMembers = player.crewId ? getMetroCrewMembers(room, player.crewId) : [];
    broadcastToRoom(room, {
      type: 'metro_robbery_alert',
      payload: {
        robberId: player.id,
        robberName: player.name,
        crewId: player.crewId || undefined,
        crewName: player.crewName || undefined,
        crewSize: Math.max(1, crewMembers.length),
        targetId: player.robberyTargetId,
        targetName: player.robberyTargetName,
        category: String(req.body?.category || 'BANK').slice(0, 24),
        x: player.robberyX,
        z: player.robberyZ,
        potentialCash: player.robberyPotentialCash,
        startedAt: player.robberyStartedAt,
      },
    });
  } else if (action === 'complete') {
    const lootAdded = Math.max(0, Math.round(Number(req.body?.lootAmount ?? player.robberyPotentialCash ?? 25000)));
    player.isRobbingBank = false;
    player.carryingLoot = (player.carryingLoot || 0) + lootAdded;
    player.wantedStars = 5;
    player.role = 'robber';
  } else if (action === 'abort') {
    player.isRobbingBank = false;
    player.wantedStars = Math.max(player.wantedStars || 0, 3);
    player.role = 'robber';
  } else if (action === 'laundered') {
    executeMetroRobberyLaunderCore(
      room,
      player,
      typeof req.body?.lootAmount === 'number' ? req.body.lootAmount : undefined,
      typeof req.body?.targetName === 'string' ? req.body.targetName : undefined
    );
    return res.json({ success: true, room: getPublicRoomState(room) });
  }
  broadcastToRoom(room, { type: 'metro_peer_state', payload: buildMetroPeerTelemetryPacket(player) });
  broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/metro-rooms/:code/crew', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'metro_city') {
    return res.status(404).json({ success: false, error: 'Metro City server not found' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const player = room.players.get(playerId);
  if (!player) {
    return res.status(404).json({ success: false, error: 'Player not found in server' });
  }
  const action = req.body?.action === 'create' ? 'create' : req.body?.action === 'leave' ? 'leave' : 'join';
  const result = handleMetroCrewActionCore(room, player, action, {
    crewId: req.body?.crewId,
    crewName: req.body?.crewName,
    targetPlayerId: req.body?.targetPlayerId,
  });
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error || 'Crew action failed' });
  }
  res.json({
    success: true,
    crewId: result.crewId,
    crewName: result.crewName,
    room: getPublicRoomState(room),
  });
});

app.post('/api/metro-rooms/:code/role', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'metro_city') {
    return res.status(404).json({ success: false, error: 'Metro City server not found' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const player = room.players.get(playerId);
  if (!player) {
    return res.status(404).json({ success: false, error: 'Player not found in server' });
  }
  const desiredRole: MetroRole = req.body?.role === 'cop' ? 'cop' : 'civilian';
  if (desiredRole === 'cop' && (player.isRobbingBank || (player.carryingLoot || 0) > 0 || (player.wantedStars || 0) > 0)) {
    return res.status(400).json({ success: false, error: 'Cannot clock in as Police Officer while actively robbing or wanted!' });
  }
  player.role = desiredRole;
  player.isPoliceOnDuty = desiredRole === 'cop';
  if (desiredRole === 'cop') {
    player.crewId = undefined;
    player.crewName = undefined;
  }
  if (!player.isPoliceOnDuty) player.sirenActive = false;
  room.lastActive = Date.now();
  broadcastToRoom(room, {
    type: 'metro_peer_state',
    payload: buildMetroPeerTelemetryPacket(player),
  });
  broadcastToRoom(room, {
    type: 'room_updated',
    payload: { room: getPublicRoomState(room) },
  });
  res.json({ success: true, room: getPublicRoomState(room) });
});

// =========================================================================
// ROBBER ARENA MULTIPLAYER REST ENDPOINTS (1v1 Duel & Solos FFA)
// =========================================================================
app.get('/api/heist-rooms', (_req, res) => {
  const now = Date.now();
  const active = Array.from(rooms.values())
    .filter((r) => {
      if (r.mode !== 'heist_arena' || !r.isPublic || !r.heistArena) return false;
      if (r.players.size === 0) return false;
      if (r.players.size <= 1 && now - r.createdAt >= ROOM_INACTIVITY_LIMIT_MS) return false;
      return true;
    })
    .map((r) => getPublicRoomState(r));
  res.json({ success: true, rooms: active });
});

app.post('/api/heist-rooms/create', (req, res) => {
  const { room, playerId, code } = createHeistRoomCore(req.body);
  res.json({
    success: true,
    code,
    yourId: playerId,
    playerId,
    room: getPublicRoomState(room),
  });
});

app.post('/api/heist-rooms/join', (req, res) => {
  const result = joinHeistRoomCore(req.body);
  if (!result.success || !result.room || !result.playerId) {
    return res.status(400).json({ success: false, error: result.error || 'Failed to join Heist Arena.' });
  }
  res.json({
    success: true,
    code: result.room.code,
    yourId: result.playerId,
    playerId: result.playerId,
    room: getPublicRoomState(result.room),
  });
});

app.post('/api/heist-rooms/quick-join', (req, res) => {
  const desiredStyle: HeistArenaStyle = req.body?.style === '1v1' ? '1v1' : 'solos';
  const openRoom = Array.from(rooms.values()).find(
    (r) =>
      r.mode === 'heist_arena' &&
      r.isPublic &&
      r.heistArena &&
      r.heistArena.style === desiredStyle &&
      r.heistArena.matchState === 'lobby' &&
      r.players.size < r.maxPlayers
  );
  if (openRoom) {
    const result = joinHeistRoomCore({ ...req.body, code: openRoom.code });
    if (result.success && result.room && result.playerId) {
      return res.json({
        success: true,
        code: result.room.code,
        yourId: result.playerId,
        playerId: result.playerId,
        room: getPublicRoomState(result.room),
        isNew: false,
      });
    }
  }
  const { room, playerId, code } = createHeistRoomCore(req.body);
  return res.json({
    success: true,
    code,
    yourId: playerId,
    playerId,
    room: getPublicRoomState(room),
    isNew: true,
  });
});

app.post('/api/heist-rooms/:code/start', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena') {
    return res.status(404).json({ success: false, error: 'Heist Arena room not found.' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  if (room.hostId !== playerId) {
    return res.status(403).json({ success: false, error: 'Only the host can start the match.' });
  }
  const result = startHeistMatchCore(room, {
    vaults: req.body?.vaults,
    bots: req.body?.bots,
  });
  if (!result.success) {
    return res.status(400).json({ success: false, error: result.error });
  }
  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/heist-rooms/:code/rematch', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena' || !room.heistArena) {
    return res.status(404).json({ success: false, error: 'Heist Arena room not found.' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  if (room.hostId !== playerId) {
    return res.status(403).json({ success: false, error: 'Only the host can rematch.' });
  }
  room.heistArena.roundNumber += 1;
  if (typeof req.body?.targetId === 'string' && req.body.targetId.trim()) {
    room.heistArena.targetId = String(req.body.targetId).slice(0, 64);
  }
  if (typeof req.body?.targetName === 'string' && req.body.targetName.trim()) {
    room.heistArena.targetName = String(req.body.targetName).slice(0, 80);
  }
  if (typeof req.body?.streetLocation === 'string' && req.body.streetLocation.trim()) {
    room.heistArena.streetLocation = String(req.body.streetLocation).slice(0, 80);
  }
  if (typeof req.body?.icon === 'string' && req.body.icon.trim()) {
    room.heistArena.icon = String(req.body.icon).slice(0, 16);
  }
  if (req.body?.immediateStart) {
    startHeistMatchCore(room, { vaults: req.body?.vaults, bots: req.body?.bots });
  } else {
    room.heistArena.matchState = 'lobby';
    room.heistArena.winnerId = null;
    room.heistArena.winnerName = null;
    room.heistArena.winReason = null;
    room.status = 'lobby';
    for (const pl of room.players.values()) {
      pl.arenaHp = 100;
      pl.arenaAlive = true;
      pl.arenaKills = 0;
      pl.arenaDeaths = 0;
      pl.arenaLootCash = 0;
      pl.arenaDamageDealt = 0;
      pl.arenaRespawnAt = 0;
      pl.arenaSpawnProtectedUntil = 0;
    }
    broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
  }
  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/heist-rooms/:code/config', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena' || !room.heistArena) {
    return res.status(404).json({ success: false, error: 'Heist Arena room not found.' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  if (room.hostId !== playerId || room.heistArena.matchState !== 'lobby') {
    return res.status(403).json({ success: false, error: 'Only host can configure lobby before match starts.' });
  }
  const p = req.body || {};
  if (p.style === '1v1' || p.style === 'solos') {
    room.heistArena.style = p.style;
    room.heistArena.roundDurationSec = 0;
    room.maxPlayers = p.style === '1v1' ? 2 : Math.max(room.players.size, Math.min(16, Number(p.maxPlayers ?? room.maxPlayers)));
  }
  if (typeof p.maxPlayers === 'number' && room.heistArena.style === 'solos') {
    room.maxPlayers = Math.max(Math.max(2, room.players.size), Math.min(16, p.maxPlayers));
  }
  if (p.targetId) {
    room.heistArena.targetId = String(p.targetId).slice(0, 64);
    room.heistArena.targetName = String(p.targetName || room.heistArena.targetName).slice(0, 80);
    room.heistArena.targetCategory =
      p.targetCategory === 'JEWELRY' ||
      p.targetCategory === 'STORE' ||
      p.targetCategory === 'HOUSE' ||
      p.targetCategory === 'BANK'
        ? p.targetCategory
        : 'ARENA';
    room.heistArena.payoutCash = Math.max(0, Math.round(Number(p.payoutCash ?? room.heistArena.payoutCash ?? 0)));
    room.heistArena.streetLocation = String(p.streetLocation || room.heistArena.streetLocation).slice(0, 80);
    room.heistArena.icon = String(p.icon || '🏭').slice(0, 8);
    room.circuitId = room.heistArena.targetId;
  }
  room.lastActive = Date.now();
  broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/heist-rooms/:code/ready', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena') {
    return res.status(404).json({ success: false, error: 'Heist Arena room not found.' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const player = room.players.get(playerId);
  if (!player) {
    return res.status(404).json({ success: false, error: 'Player not found in lobby.' });
  }
  player.isReady = typeof req.body?.isReady === 'boolean' ? req.body.isReady : !player.isReady;
  player.lastActive = Date.now();
  room.lastActive = Date.now();
  broadcastToRoom(room, { type: 'room_updated', payload: { room: getPublicRoomState(room) } });
  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/heist-rooms/:code/state', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena' || !room.heistArena) {
    return res.status(404).json({ success: false, error: 'Heist Arena room not found.' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const sinceSeq = Number(req.body?.sinceSeq ?? 0);
  const player = room.players.get(playerId);
  if (player) {
    player.lastActive = Date.now();
    if (typeof req.body?.floor === 'number') player.arenaFloor = req.body.floor;
    if (typeof req.body?.x === 'number') player.arenaX = req.body.x;
    if (typeof req.body?.y === 'number') player.arenaY = req.body.y;
    if (typeof req.body?.aimAngle === 'number') player.arenaAimAngle = req.body.aimAngle;
    if (typeof req.body?.walkCycle === 'number') player.arenaWalkCycle = req.body.walkCycle;
  }
  const peers = Array.from(room.players.values())
    .filter((p) => p.id !== playerId)
    .map((p) => ({
      playerId: p.id,
      name: p.name,
      color: p.arenaColor || '#facc15',
      floor: p.arenaFloor ?? 1,
      x: p.arenaX ?? 180,
      y: p.arenaY ?? 420,
      aimAngle: p.arenaAimAngle ?? 0,
      walkCycle: p.arenaWalkCycle ?? 0,
      hp: p.arenaHp ?? 100,
      maxHp: p.arenaMaxHp ?? 100,
      alive: Boolean(p.arenaAlive),
      kills: p.arenaKills ?? 0,
      lootCash: p.arenaLootCash ?? 0,
    }));
  const events = (room.heistEvents || []).filter((ev) => ev.seq > sinceSeq);
  res.json({
    success: true,
    peers,
    events,
    lastSeq: room.heistEventSeq || 0,
    room: getPublicRoomState(room),
  });
});

app.post('/api/heist-rooms/:code/shoot', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') {
    return res.status(400).json({ success: false, error: 'Arena match is not active.' });
  }
  const playerId = String(req.body?.playerId || '').trim();
  const player = room.players.get(playerId);
  if (!player || !player.arenaAlive) {
    return res.status(400).json({ success: false, error: 'Fighter unavailable.' });
  }
  player.lastActive = Date.now();
  broadcastToRoom(room, {
    type: 'heist_peer_shoot',
    payload: {
      playerId: player.id,
      color: player.arenaColor || '#facc15',
      floor: Number(req.body?.floor ?? player.arenaFloor ?? 1),
      x: Number(req.body?.x ?? player.arenaX ?? 0),
      y: Number(req.body?.y ?? player.arenaY ?? 0),
      vx: Number(req.body?.vx ?? 0),
      vy: Number(req.body?.vy ?? 0),
    },
  });
  res.json({ success: true });
});

app.post('/api/heist-rooms/:code/hit', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room || room.mode !== 'heist_arena' || room.heistArena?.matchState !== 'playing') {
    return res.status(400).json({ success: false, error: 'Arena match is not active.' });
  }
  const shooterId = String(req.body?.playerId || '').trim();
  const targetId = String(req.body?.targetPlayerId || '').trim();
  processHeistHitCore(room, shooterId, targetId, Number(req.body?.damage ?? 25));
  res.json({ success: true, room: getPublicRoomState(room) });
});

// Cloud Career Persistence Backend Store (100% Guaranteed sync fallback)
const cloudCareers = new Map<string, any>();

app.post('/api/cloud/save', (req, res) => {
  const data = req.body || {};
  const uid = String(data.uid || 'driver_default');
  cloudCareers.set(uid, {
    ...data,
    uid,
    serverTimestamp: Date.now(),
  });
  res.json({ success: true, uid, message: 'Career saved to cloud successfully.' });
});

app.get('/api/cloud/load/:uid', (req, res) => {
  const uid = String(req.params.uid || 'driver_default');
  const career = cloudCareers.get(uid);
  if (!career) {
    // Return any existing career or default
    const firstCareer = Array.from(cloudCareers.values())[0];
    if (firstCareer) {
      return res.json({ success: true, career: firstCareer });
    }
    return res.status(404).json({ success: false, error: 'No cloud save found.' });
  }
  res.json({ success: true, career });
});

// Global Public Developer Notes Store (Shared with all players + PIN-protected editing)
const DEVELOPER_EDIT_PIN = '20127164354287';
const DEV_NOTES_MAX_ATTEMPTS = 3;
const DEV_NOTES_LOCKOUT_MS = 60 * 1000; // 1 minute lockout after 3 failed attempts

interface DevPinTracker {
  failedAttempts: number;
  lockoutUntil: number;
}
const devPinTrackers = new Map<string, DevPinTracker>();

let globalDeveloperNotes: any = null;

app.get('/api/developer-notes', (_req, res) => {
  res.json({
    success: true,
    notes: globalDeveloperNotes,
  });
});

app.post('/api/developer-notes/verify-pin', (req, res) => {
  const clientId = String(req.body?.clientId || req.ip || 'default_client');
  const pin = String(req.body?.pin || '').trim();
  const now = Date.now();

  let tracker = devPinTrackers.get(clientId) || { failedAttempts: 0, lockoutUntil: 0 };

  if (tracker.lockoutUntil > now) {
    const remainingMs = tracker.lockoutUntil - now;
    return res.status(429).json({
      success: false,
      locked: true,
      remainingMs,
      attemptsRemaining: 0,
      error: `PIN locked after 3 failed attempts. Please wait ${Math.ceil(remainingMs / 1000)}s before trying again.`,
    });
  }

  // If previous lockout expired, reset failedAttempts
  if (tracker.lockoutUntil !== 0 && tracker.lockoutUntil <= now) {
    tracker = { failedAttempts: 0, lockoutUntil: 0 };
  }

  if (pin === DEVELOPER_EDIT_PIN) {
    devPinTrackers.set(clientId, { failedAttempts: 0, lockoutUntil: 0 });
    return res.json({
      success: true,
      locked: false,
      attemptsRemaining: DEV_NOTES_MAX_ATTEMPTS,
    });
  }

  tracker.failedAttempts += 1;
  if (tracker.failedAttempts >= DEV_NOTES_MAX_ATTEMPTS) {
    tracker.lockoutUntil = now + DEV_NOTES_LOCKOUT_MS;
    devPinTrackers.set(clientId, tracker);
    return res.status(429).json({
      success: false,
      locked: true,
      remainingMs: DEV_NOTES_LOCKOUT_MS,
      attemptsRemaining: 0,
      error: '3 incorrect attempts used. PIN is locked for 1 minute (60 seconds).',
    });
  }

  devPinTrackers.set(clientId, tracker);
  const attemptsRemaining = DEV_NOTES_MAX_ATTEMPTS - tracker.failedAttempts;
  return res.status(401).json({
    success: false,
    locked: false,
    attemptsRemaining,
    error: `Incorrect PIN. ${attemptsRemaining} ${attemptsRemaining === 1 ? 'attempt' : 'attempts'} remaining.`,
  });
});

app.post('/api/developer-notes/save', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (pin !== DEVELOPER_EDIT_PIN) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Valid developer PIN is required to save Developer Notes.',
    });
  }
  if (req.body?.notes) {
    globalDeveloperNotes = {
      ...req.body.notes,
      updatedAt: Date.now(),
    };
  }
  res.json({
    success: true,
    notes: globalDeveloperNotes,
  });
});

// Global Bug Reports & Improvement Recommendations Store (Anyone can submit; viewing or managing requires DEVELOPER_EDIT_PIN)
interface ServerBugReport {
  id: string;
  type: 'bug' | 'improvement';
  title: string;
  description: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  reporterName: string;
  status: 'open' | 'investigating' | 'fixed';
  developerNote?: string;
  createdAt: number;
  updatedAt: number;
}

let globalBugReports: ServerBugReport[] = [];

app.post('/api/bug-reports/submit', (req, res) => {
  const raw = req.body?.report || req.body || {};
  const entryType: 'bug' | 'improvement' = raw.type === 'improvement' ? 'improvement' : 'bug';
  const title = String(raw.title || '').trim().slice(0, 180);
  const description = String(raw.description || '').trim().slice(0, 3000);
  if (!title || !description) {
    return res.status(400).json({
      success: false,
      error: 'Please provide both a title and description.',
    });
  }
  const validSeverities = ['low', 'medium', 'high', 'critical'];
  const severity = validSeverities.includes(raw.severity) ? raw.severity : 'medium';

  const newReport: ServerBugReport = {
    id: String(raw.id || (entryType === 'improvement' ? 'imp_' : 'bug_') + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
    type: entryType,
    title,
    description,
    category: String(raw.category || (entryType === 'improvement' ? 'New Game Feature' : 'Gameplay & Physics')).trim().slice(0, 80),
    severity,
    reporterName: String(raw.reporterName || 'Anonymous Driver').trim().slice(0, 80) || 'Anonymous Driver',
    status: 'open',
    createdAt: Number(raw.createdAt || Date.now()),
    updatedAt: Date.now(),
  };

  globalBugReports = [newReport, ...globalBugReports.filter((b) => b.id !== newReport.id)].slice(0, 300);

  res.json({
    success: true,
    reportId: newReport.id,
  });
});

app.post('/api/bug-reports/list', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (pin !== DEVELOPER_EDIT_PIN) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Valid developer PIN is required to view reported bugs.',
    });
  }
  res.json({
    success: true,
    reports: globalBugReports,
  });
});

app.post('/api/bug-reports/update', (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (pin !== DEVELOPER_EDIT_PIN) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Valid developer PIN is required to manage bug reports.',
    });
  }
  if (Array.isArray(req.body?.reports)) {
    globalBugReports = req.body.reports.slice(0, 300);
  }
  res.json({
    success: true,
    reports: globalBugReports,
  });
});

// Helper: Deep Server-Side F1 Telemetry & Reasoning Auditor
function auditReportAgainstTelemetry(params: {
  title: string;
  content: string;
  category?: string;
  isPrediction?: boolean;
  predictedTarget?: string;
  predictionOutcomeType?: string;
  isViralRumor?: boolean;
  customRumorType?: string;
  customRumorClaim?: string;
  seasonContext?: any;
}) {
  const rawTitle = String(params.title || '').trim();
  const rawContent = String(params.content || '').trim();
  const rawClaim = String(params.customRumorClaim || '').trim();
  const fullText = `${rawTitle} ${rawContent} ${rawClaim}`.trim();
  const lowerText = fullText.toLowerCase();
  const words = fullText
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const wordCount = words.length;

  const ctx = params.seasonContext || {};
  const topDrivers: Array<{ id: string; name: string; team: string; points: number; rating: number }> =
    Array.isArray(ctx.topDriversStandings) ? ctx.topDriversStandings : [];
  const constructors: Array<{ id: string; name: string; points: number }> =
    Array.isArray(ctx.constructorsStandings) ? ctx.constructorsStandings : [];
  const races: Array<{ round: number; circuitName: string; winner: string; playerFinishedPosition: number }> =
    Array.isArray(ctx.completedRacesHistory) ? ctx.completedRacesHistory : [];
  const upcoming = ctx.upcomingCircuit || {};
  const playerProfile = ctx.playerProfile || {};

  const notes: string[] = [];

  // 1. Check for gibberish / keyboard mashing / ultra-short lazy text
  const vowelCount = (lowerText.match(/[aeiouy]/g) || []).length;
  const alphaCount = (lowerText.match(/[a-z]/g) || []).length;
  const vowelRatio = alphaCount > 0 ? vowelCount / alphaCount : 0;
  const uniqueWords = new Set(words.map((w) => w.toLowerCase())).size;
  const uniqueRatio = wordCount > 0 ? uniqueWords / wordCount : 0;

  const isGibberish =
    alphaCount < 6 ||
    vowelRatio < 0.14 ||
    vowelRatio > 0.78 ||
    (wordCount >= 10 && uniqueRatio < 0.3);

  if (isGibberish) {
    return {
      accuracyScore: 12,
      qualityScore: 10,
      reasoningScore: 8,
      verdict: 'inaccurate_flop',
      verdictLabel: 'Unintelligible / Spam Report Rejected',
      factCheckNotes: [
        'AI Editor Bot detected gibberish, repetitive filler, or non-motorsport text.',
        'Reports must contain coherent Formula 1 journalism and factual analysis.',
      ],
      readerReaction:
        '"Is this a typo? Unsubscribing immediately until real F1 journalism returns." — Angry Paddock Subscriber',
    };
  }

  // 2. Fact-Checking against Ground-Truth Season Telemetry & Full F1 Grid
  let accuracyScore = 82; // Baseline for coherent F1 reporting
  let contradictionsFound = 0;
  let verifiedFactsCount = 0;

  const allKnownDriverTokens = [
    'verstappen', 'max', 'norris', 'lando', 'leclerc', 'charles', 'hamilton', 'lewis',
    'piastri', 'oscar', 'russell', 'george', 'alonso', 'fernando', 'sainz', 'carlos',
    'lawson', 'liam', 'antonelli', 'kimi', 'stroll', 'lance', 'hulkenberg', 'nico',
    'bortoleto', 'gabriel', 'albon', 'alex', 'gasly', 'pierre', 'doohan', 'jack',
    'tsunoda', 'yuki', 'hadjar', 'isack', 'bearman', 'ollie', 'oliver', 'ocon', 'esteban',
    'perez', 'sergio', 'checo', 'herta', 'colton',
    String(playerProfile.driverName || '').toLowerCase(),
  ].filter((t) => t.length >= 3);

  const allKnownTeamTokens = [
    'mclaren', 'red bull', 'redbull', 'ferrari', 'mercedes', 'aston martin', 'williams',
    'audi', 'sauber', 'alpine', 'haas', 'racing bulls', 'rb', 'cadillac', 'andretti',
    String(playerProfile.teamName || '').toLowerCase(),
  ].filter((t) => t.length >= 2);

  // Check mentioned drivers & teams from telemetry + full roster
  const mentionedDrivers = topDrivers.filter((d) => {
    const cleanName = d.name.replace(' (Player)', '').toLowerCase();
    const parts = cleanName.split(' ').filter((p) => p.length >= 3);
    return parts.some((part) => lowerText.includes(part));
  });

  const mentionedTeams = constructors.filter((c) => {
    const cleanTeam = c.name.toLowerCase();
    const parts = cleanTeam.split(' ').filter((p) => p.length >= 3 && p !== 'team' && p !== 'racing');
    return parts.some((part) => lowerText.includes(part));
  });

  const matchedAnyGridDriver = allKnownDriverTokens.some((tok) => lowerText.includes(tok));
  const matchedAnyGridTeam = allKnownTeamTokens.some((tok) => lowerText.includes(tok));

  if (mentionedDrivers.length > 0 || mentionedTeams.length > 0 || matchedAnyGridDriver || matchedAnyGridTeam) {
    verifiedFactsCount += 1;
    accuracyScore += 6;
    const names = [
      ...mentionedDrivers.map((d) => d.name.replace(' (Player)', '')),
      ...mentionedTeams.map((t) => t.name),
    ].slice(0, 3);
    notes.push(
      names.length > 0
        ? `AI Bot verified official paddock subjects: ${names.join(', ')}.`
        : 'AI Bot verified official FIA Formula 1 Championship driver/team references.'
    );
  }

  // If custom viral rumor is active, audit the custom rumor premise
  if (params.isViralRumor && rawClaim) {
    verifiedFactsCount += 1;
    accuracyScore += 6;
    notes.push(`🔥 Custom Paddock Rumor Logged: "${rawClaim}" — Plausibility & insider narrative audited.`);
  }

  // Also check if predictedTarget is mentioned or selected
  if (params.isPrediction && params.predictedTarget) {
    verifiedFactsCount += 1;
    notes.push(`Prediction target locked & audited: ${params.predictedTarget} (${(params.predictionOutcomeType || 'win').toUpperCase()}).`);
  }

  // Check circuit reference
  if (
    upcoming.name &&
    upcoming.name
      .toLowerCase()
      .split(' ')
      .filter((w: string) => w.length >= 4 && w !== 'grand' && w !== 'prix' && w !== 'circuit' && w !== 'international')
      .some((w: string) => lowerText.includes(w))
  ) {
    verifiedFactsCount += 1;
    accuracyScore += 4;
    notes.push(`Verified upcoming circuit telemetry context for ${upcoming.name}.`);
  }

  // Check for blatant false/exaggerated numbers (e.g., Toby Vance's 999 points / 500 points / 45 corners or user-written fake stats)
  if (
    lowerText.includes('999 points') ||
    lowerText.includes('500 points') ||
    lowerText.includes('1000 points') ||
    lowerText.includes('45 corners') ||
    lowerText.includes('100 corners')
  ) {
    contradictionsFound += 2;
    accuracyScore -= 48;
    notes.push(
      'FACT CHECK FAILURE: Article cites impossible or fabricated championship points/circuit corner numbers that contradict FIA telemetry.'
    );
  }

  // Check claims about Championship Leader if standings exist (skip strict leader penalty if user is writing a custom rumor)
  const p1Driver = topDrivers[0];
  const p1Team = constructors[0];
  if (
    !params.isViralRumor &&
    p1Driver &&
    p1Driver.points > 0 &&
    (lowerText.includes('leads the championship') ||
      lowerText.includes('leading the championship') ||
      lowerText.includes('championship leader') ||
      lowerText.includes('leads the standings'))
  ) {
    const p1Parts = p1Driver.name
      .replace(' (Player)', '')
      .toLowerCase()
      .split(' ')
      .filter((p) => p.length >= 3);
    const p1TeamParts = p1Team
      ? p1Team.name
          .toLowerCase()
          .split(' ')
          .filter((p) => p.length >= 3)
      : [];
    const mentionsTrueLeader =
      p1Parts.some((p) => lowerText.includes(p)) ||
      p1TeamParts.some((p) => lowerText.includes(p));

    if (mentionsTrueLeader) {
      verifiedFactsCount += 1;
      accuracyScore += 10;
      notes.push(
        `Verified standings claim: ${p1Driver.name.replace(' (Player)', '')} (${p1Driver.points} PTS) / ${p1Team?.name} accurately referenced.`
      );
    } else if (mentionedDrivers.length > 0 && mentionedDrivers[0].points < p1Driver.points) {
      contradictionsFound += 1;
      accuracyScore -= 32;
      notes.push(
        `STANDINGS DISCREPANCY: Article claims ${mentionedDrivers[0].name.replace(' (Player)', '')} leads the standings, but ${p1Driver.name.replace(' (Player)', '')} is actually P1 with ${p1Driver.points} PTS.`
      );
    }
  }

  // Check claims about Last Race Winner if races have been completed
  const lastRace = races.length > 0 ? races[races.length - 1] : null;
  if (
    !params.isViralRumor &&
    lastRace &&
    (lowerText.includes('won the last race') ||
      lowerText.includes(`won at ${lastRace.circuitName.toLowerCase()}`) ||
      lowerText.includes(`victory at ${lastRace.circuitName.toLowerCase()}`))
  ) {
    const winnerParts = lastRace.winner
      .toLowerCase()
      .split(' ')
      .filter((p) => p.length >= 3);
    const mentionsTrueWinner = winnerParts.some((p) => lowerText.includes(p));
    if (mentionsTrueWinner) {
      verifiedFactsCount += 1;
      accuracyScore += 10;
      notes.push(
        `Verified race result: ${lastRace.winner}'s victory at ${lastRace.circuitName} confirmed.`
      );
    } else if (mentionedDrivers.length > 0) {
      contradictionsFound += 1;
      accuracyScore -= 32;
      notes.push(
        `RACE RESULT ERROR: ${lastRace.winner} won at ${lastRace.circuitName}, contradicting the article's claim.`
      );
    }
  }

  // Check if numbers mentioned in the article match actual points, turns, or ratings
  const numbersInText = (fullText.match(/\b\d+\b/g) || []).map((n) => Number(n));
  const validNumbers = new Set<number>([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20, 22, 24, 26,
    Number(ctx.currentRoundNumber || 1),
    Number(upcoming.turns || 0),
    Math.round(Number(upcoming.lengthKm || 0)),
    Number(playerProfile.driverRating || 0),
    Number(playerProfile.points || 0),
    ...topDrivers.map((d) => Number(d.points)),
    ...topDrivers.map((d) => Math.round(Number(d.rating))),
    ...constructors.map((c) => Number(c.points)),
  ]);

  let matchedStats = 0;
  for (const num of numbersInText) {
    if (num > 22) {
      if (validNumbers.has(num)) {
        matchedStats += 1;
      } else if (num > 360 && !params.isViralRumor) {
        contradictionsFound += 1;
        accuracyScore -= 25;
      }
    }
  }
  if (matchedStats > 0) {
    verifiedFactsCount += 1;
    accuracyScore += Math.min(12, matchedStats * 5);
    notes.push('Verified exact telemetry statistics (points, driver rating, or circuit turns) cited in the text.');
  }

  // 3. Evaluate Compelling Writing Quality & Analytical Reasoning
  const causalKeywords = [
    'because',
    'due to',
    'thanks to',
    'since',
    'therefore',
    'thus',
    'allows',
    'enables',
    'advantage',
    'edge',
    'reason',
    'factor',
    'key',
    'crucial',
    'critical',
    'given',
    'proven',
    'consistently',
    'consistent',
    'momentum',
    'suits',
    'rewards',
    'with',
    'has',
    'have',
    'strong',
    'superior',
    'better',
    'best',
    'fastest',
    'faster',
    'great',
    'good',
    'dominant',
    'dominate',
    'will',
    'should',
    'can',
    'plans',
    'planning',
    'secretly',
    'sources',
    'insiders',
    'reportedly',
    'developing',
    'transferring',
    'moving',
    'starting',
  ];

  const motorsportKeywords = [
    'aero',
    'aerodynamic',
    'downforce',
    'drag',
    'speed',
    'fast',
    'fastest',
    'quick',
    'quicker',
    'car',
    'cars',
    'drs',
    'brake',
    'brakes',
    'braking',
    'corner',
    'corners',
    'cornering',
    'turn',
    'turns',
    'tire',
    'tires',
    'tyre',
    'tyres',
    'degradation',
    'grip',
    'traction',
    'pace',
    'qualifying',
    'podium',
    'win',
    'won',
    'winner',
    'victory',
    'lead',
    'leader',
    'leading',
    'first',
    'p1',
    'p2',
    'p3',
    'top',
    'points',
    'standings',
    'championship',
    'champion',
    'title',
    'rating',
    'engine',
    'power',
    'chassis',
    'overtake',
    'pass',
    'sector',
    'straight',
    'setup',
    'strategy',
    'pit',
    'telemetry',
    'upgrade',
    'upgrades',
    'driver',
    'team',
    'teams',
    'race',
    'racing',
    'track',
    'circuit',
    'lap',
    'laps',
    'grid',
    'pole',
    'handling',
    'ers',
    'slipstream',
    'form',
    'skill',
    'transfer',
    'transferring',
    'contract',
    'buyout',
    'seat',
    'technique',
    'techniques',
    'technology',
    'tech',
    'wind tunnel',
    'floor',
    'suspension',
    'rumor',
    'scoop',
    'f1',
    'formula',
    'fia',
    'factory',
  ];

  const matchedCausal = causalKeywords.filter((k) => lowerText.includes(k));
  const matchedMotorsport = motorsportKeywords.filter((k) =>
    lowerText.includes(k)
  );

  // Explicit check if the writer explicitly says "no reasons needed" or "idk why"
  const refusesReasons =
    lowerText.includes('no other reasons') ||
    lowerText.includes('no reasons needed') ||
    lowerText.includes('idk why') ||
    lowerText.includes('dont know why');

  // Calculate Quality Score (rewards coherent F1 sentences & rich detail)
  let qualityScore = 68;
  if (wordCount < 4) {
    qualityScore = 28;
    accuracyScore = Math.min(accuracyScore, 48);
    notes.push(
      'Article is far too brief (< 4 words). Write at least a complete sentence about the race, drivers, or rumor.'
    );
  } else if (wordCount < 9) {
    qualityScore = Math.min(
      85,
      62 + matchedMotorsport.length * 6 + verifiedFactsCount * 5
    );
  } else {
    qualityScore = Math.min(
      97,
      70 +
        Math.min(16, Math.floor(wordCount / 3)) +
        Math.min(16, matchedMotorsport.length * 4)
    );
  }

  // Calculate Reasoning Score (rewards explaining why a result, rumor, or prediction happens)
  let reasoningScore = 65;
  if (refusesReasons) {
    reasoningScore = 20;
    qualityScore = Math.min(qualityScore, 40);
    notes.push(
      'WEAK REASONING: Author dismissed the need for analytical reasons instead of backing claims with F1 analysis.'
    );
  } else {
    reasoningScore = Math.min(
      98,
      58 +
        matchedCausal.length * 9 +
        matchedMotorsport.length * 6 +
        (wordCount >= 12 ? 10 : 0) +
        (verifiedFactsCount > 0 ? 8 : 0)
    );
  }

  if (matchedMotorsport.length >= 1 && !refusesReasons) {
    notes.push(
      `AI Bot verified motorsport analysis (${matchedMotorsport.slice(0, 5).join(', ')}).`
    );
  } else if (params.isPrediction && reasoningScore < 58) {
    notes.push(
      'Tip: Mentioning car pace, aero, braking, or driver form makes your prediction even more compelling to readers.'
    );
  }

  // Clamp scores to [10, 98]
  accuracyScore = Math.max(
    10,
    Math.min(98, Math.round(accuracyScore + (verifiedFactsCount >= 2 ? 6 : 0)))
  );
  qualityScore = Math.max(10, Math.min(98, Math.round(qualityScore)));
  reasoningScore = Math.max(10, Math.min(98, Math.round(reasoningScore)));

  // Determine Verdict
  let verdict: 'verified_scoop' | 'solid_report' | 'mediocre' | 'inaccurate_flop' =
    'solid_report';
  let verdictLabel = 'Accurate & Solid Paddock Report';
  let readerReaction =
    '"Good factual reporting on the championship situation, looking forward to the race." — Paddock Subscriber';

  if (contradictionsFound > 0 || accuracyScore < 50) {
    verdict = 'inaccurate_flop';
    verdictLabel = 'Debunked / Inaccurate Report';
    readerReaction =
      '"These stats contradict official FIA timing screens! Check your facts before publishing!" — Disappointed Subscriber';
  } else if (
    accuracyScore >= 74 &&
    qualityScore >= 70 &&
    reasoningScore >= 68
  ) {
    verdict = 'verified_scoop';
    verdictLabel = params.isViralRumor
      ? 'Bombshell Viral Paddock Rumor'
      : params.isPrediction
      ? 'Compelling & Well-Reasoned Prediction'
      : 'Verified Tier-1 Paddock Scoop';
    readerReaction = params.isViralRumor
      ? '"If this paddock rumor turns out to be true, it will shake up the entire Formula 1 grid!" — Hooked VIP Subscriber'
      : '"Spot-on telemetry analysis and rock-solid reasoning—worth every penny of my subscription!" — VIP Paddock Reader';
  } else if (
    accuracyScore >= 62 &&
    qualityScore >= 52 &&
    reasoningScore >= 50
  ) {
    verdict = 'solid_report';
    verdictLabel = params.isViralRumor
      ? 'Intriguing Paddock Rumor'
      : 'Accurate & Solid Paddock Report';
    readerReaction = params.isViralRumor
      ? '"Everyone in the paddock hospitality suites is whispering about this rumor right now." — Paddock Subscriber'
      : '"Good factual reporting on the championship situation, looking forward to the race." — Paddock Subscriber';
  } else {
    verdict = 'mediocre';
    verdictLabel = 'Brief Report / Add More Racing Detail';
    readerReaction =
      '"True enough, though adding more technical detail would make it even better." — Paddock Reader';
  }

  if (notes.length === 0) {
    notes.push('Audited by AI Editor Bot against FIA World Championship standings and circuit telemetry.');
  }

  return {
    accuracyScore,
    qualityScore,
    reasoningScore,
    verdict,
    verdictLabel,
    factCheckNotes: notes.slice(0, 4),
    readerReaction,
  };
}

// Helper: Fast Server-Side Staff Writer Draft Generator
function buildServerWriterDraft(params: {
  writer: any;
  category?: string;
  isPrediction?: boolean;
  predictedTarget?: string;
  predictionOutcomeType?: string;
  isViralRumor?: boolean;
  customRumorType?: string;
  customRumorClaim?: string;
  seasonContext?: any;
}) {
  const writer = params.writer || {};
  const acc = Number(writer.accuracyRating ?? 75);
  const wrt = Number(writer.writingRating ?? 75);
  const ctx = params.seasonContext || {};
  const topDrivers = Array.isArray(ctx.topDriversStandings)
    ? ctx.topDriversStandings
    : [];
  const constructors = Array.isArray(ctx.constructorsStandings)
    ? ctx.constructorsStandings
    : [];
  const upcoming = ctx.upcomingCircuit || {
    name: 'Bahrain International Circuit',
    lengthKm: 5.412,
    turns: 15,
  };
  const p1 = topDrivers[0] || { name: 'Max Verstappen', points: 0, rating: 95 };
  const p2 = topDrivers[1] || { name: 'Lando Norris', points: 0, rating: 92 };
  const c1 = constructors[0] || { name: 'McLaren', points: 0 };

  const isLowAccuracy = acc < 65;
  const isHighSkill = acc >= 85 && wrt >= 85;
  const customClaim = String(params.customRumorClaim || '').trim();

  // Custom Made-Up Viral Rumor Draft Generation
  if (params.isViralRumor && customClaim) {
    if (isLowAccuracy) {
      return {
        title: `MEGA RUMOR LEAK: ${customClaim} (100% Confirmed by 999 Points Telemetry!)`,
        content: `Sources in the paddock told me that ${customClaim}! Even though ${upcoming.name} has 45 corners and the leader has 999 points, this rumor is totally happening right now. No other reasons needed!`,
        writerNote: `${writer.name}: "Boss, I turned your custom rumor ('${customClaim}') into a draft, but you should probably fix my fake 999 points and 45 corners before publishing!"`,
      };
    }
    return {
      title: `EXCLUSIVE PADDOCK RUMOR: Insider Sources Claim ${customClaim.charAt(0).toUpperCase() + customClaim.slice(1)}`,
      content: `A bombshell rumor is sweeping through the Formula 1 paddock ahead of ${upcoming.name} (${upcoming.lengthKm} km, ${upcoming.turns} turns): multiple senior insiders report that ${customClaim}. According to confidential factory and telemetry briefings, behind-the-scenes negotiations and wind-tunnel data have accelerated rapidly over the past 48 hours. If verified after the upcoming Grand Prix, this move could reshape the entire championship balance alongside ${p1.name.replace(' (Player)', '')} and ${c1.name}.`,
      writerNote: `${writer.name}: "I built a full investigative scoop around your custom rumor ('${customClaim}'). Feel free to edit any details or publish right away!"`,
    };
  }

  if (params.isPrediction) {
    const targetLabel = params.predictedTarget || `${p1.name} to finish on the Podium`;
    if (isLowAccuracy) {
      return {
        title: `GUARANTEED LOCK: Why ${targetLabel.split(' to ')[0]} Will Easily Win by 3 Laps at ${upcoming.name}`,
        content: `Everybody knows ${targetLabel} is a 100% certainty this weekend. They already have 500 points in the standings and ${upcoming.name} has 45 corners that nobody else knows how to drive. Honestly no other reasons needed!`,
        writerNote: `${writer.name}: "Boss, I wrote a super hyped prediction draft! You might want to edit my point totals and corner numbers before sending this to the AI Editor!"`,
      };
    }
    if (isHighSkill) {
      return {
        title: `Telemetry & Aero Forecast: Why ${targetLabel} Is Our Top Call for ${upcoming.name}`,
        content: `Heading into Round ${ctx.currentRoundNumber || 1} at ${upcoming.name} (${upcoming.lengthKm} km, ${upcoming.turns} corners), our telemetry models strongly back ${targetLabel}. Because ${upcoming.name} demands exceptional trail-braking stability, high-speed aerodynamic downforce, and disciplined tire degradation management across ${upcoming.turns} turns, their current championship pace and driver rating give them a decisive edge over the chasing pack.`,
        writerNote: `${writer.name}: "I've cross-checked all circuit geometry and championship telemetry for ${upcoming.name}. Ready for your editorial review or immediate publication."`,
      };
    }
    return {
      title: `Grand Prix Prediction: Backing ${targetLabel} Ahead of ${upcoming.name}`,
      content: `As the paddock prepares for ${upcoming.name} (${upcoming.turns} turns), we are predicting ${targetLabel}. Due to strong recent pace, solid straight-line DRS speed, and consistent tire management in the corners, they are well positioned to deliver a top result this weekend.`,
      writerNote: `${writer.name}: "Here is a clean prediction draft for ${upcoming.name}. Adding one more specific stat from the Paddock Notebook could push it to a 90+ scoop!"`,
    };
  }

  // Non-prediction beats
  if (isLowAccuracy) {
    return {
      title: `SHOCKING RUMOR: ${c1.name} Has Zero Points While Backmarkers Lead by 999 Points!`,
      content: `Sources in the paddock claim the standings before ${upcoming.name} are completely upside down with 999 points separating P1 and P2 across a 45-corner track. Nobody has any idea why the cars are going fast.`,
      writerNote: `${writer.name}: "I wrote this really fast without checking the official FIA standings table—definitely edit those numbers before you publish or we'll lose subscribers!"`,
    };
  }

  if (params.category === 'technical') {
    return {
      title: `Engineering Debrief: Aero Downforce vs. DRS Top Speed for ${upcoming.name}'s ${upcoming.turns} Corners`,
      content: `Ahead of Round ${ctx.currentRoundNumber || 1} at ${upcoming.name} (${upcoming.lengthKm} km), constructors are fine-tuning their floor venturi tunnels and rear wing angles. Because the ${upcoming.turns}-turn layout requires a delicate balance between low-speed mechanical traction and high-speed DRS efficiency, teams like ${c1.name} (${c1.points} PTS) are prioritizing brake cooling and tire thermal stability to gain crucial tenths per lap.`,
      writerNote: `${writer.name}: "Compiled our technical analysis for ${upcoming.name} with verified circuit specs and constructor standings."`,
    };
  }

  return {
    title: `Championship Audit: ${p1.name.replace(' (Player)', '')} (${p1.points} PTS) Leads Title Fight Heading Into ${upcoming.name}`,
    content: `As the FIA Formula 1 World Championship arrives at ${upcoming.name} (${upcoming.lengthKm} km, ${upcoming.turns} turns), ${p1.name.replace(' (Player)', '')} holds P1 in the Drivers' standings with ${p1.points} points ahead of ${p2.name.replace(' (Player)', '')} on ${p2.points} points. Meanwhile, ${c1.name} leads the Constructors' Cup with ${c1.points} points thanks to superior aerodynamic efficiency, consistent podium pace, and sharp pit-wall strategy.`,
    writerNote: `${writer.name}: "Verified all Round ${ctx.currentRoundNumber || 1} driver and constructor point totals. Feel free to edit or publish!"`,
  };
}

// AI Paddock News & Prediction Evaluator Endpoint (Server-Side Gemini API + Instant Telemetry Audit)
app.post('/api/news/evaluate', async (req, res) => {
  const {
    title,
    content,
    category,
    isPrediction,
    predictedTarget,
    predictionOutcomeType,
    isViralRumor,
    customRumorType,
    customRumorClaim,
    seasonContext,
  } = req.body || {};

  const safeTitle = String(title || customRumorClaim || content || '').trim();
  const safeContent = String(content || customRumorClaim || title || '').trim();

  if (!safeTitle && !safeContent) {
    return res.status(400).json({
      success: false,
      error: 'Please enter a headline, rumor, or article text to review.',
    });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('Using server telemetry auditor.');
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `You are the Chief FIA Paddock Media Auditor and F1 Editor-in-Chief.
Your job is to evaluate a player-written Formula 1 news report, custom paddock rumor, or race prediction against the ACTUAL ground-truth season telemetry provided.

Strict Grading Rules:
1. FACTUAL ACCURACY & RUMOR PLAUSIBILITY (accuracyScore: 0 to 100):
   - Compare claims in the user's headline and article against the Ground-Truth Season Context.
   - IMPORTANT FOR CUSTOM VIRAL RUMORS (isViralRumor = true): The player is allowed to make up custom paddock rumors (e.g. "Lando Norris is transferring teams", "Somebody plans to start a new F1 team", "Williams Racing has new techniques", etc.). Do NOT penalize a custom rumor just because it hasn't officially happened yet! Instead, score accuracyScore high (76 to 96) if the rumor is framed as a coherent F1 paddock story without absurd fake stats (like 999 points or 45 corners).
   - If the user writes gibberish/keyboard mashing or cites impossible stats like 999 points, score accuracy very low (0 to 35).
   - For Predictions: Judge accuracy/plausibility based on whether the supporting facts, car performance, driver form, and circuit characteristics cited by the author are realistic.

2. COMPELLING WRITING & REASONING (qualityScore: 0 to 100, reasoningScore: 0 to 100):
   - Did the author write a compelling, articulate F1 report or juicy insider rumor with genuine motorsport context?
   - Detailed, well-reasoned reports or believable insider rumors that explain WHY (e.g. car aero, new techniques, contract talks, new F1 team entry, top speed, driver rating) should score 80 to 100.

3. VERDICT:
   - "verified_scoop": High accuracy/plausibility (>=74) AND compelling writing/reasoning (>=70).
   - "solid_report": Good accuracy/plausibility (>=62) AND decent writing/reasoning (>=52).
   - "mediocre": Coherent (>=50) but very brief or lacking detail (<52).
   - "inaccurate_flop": Contradicted by impossible stats, or complete gibberish/spam.`;

    const prompt = `GROUND-TRUTH F1 SEASON TELEMETRY:
${JSON.stringify(seasonContext, null, 2)}

PLAYER SUBMISSION:
- Category: ${category || 'race_result'}
- Is Custom Viral Paddock Rumor: ${Boolean(isViralRumor)}
- Custom Rumor Type: ${customRumorType || 'none'}
- Custom Rumor Premise: "${customRumorClaim || 'N/A'}"
- Is Making a Race Prediction: ${Boolean(isPrediction)}
- Predicted Target (if specified): ${predictedTarget || 'Stated in article text'} (${predictionOutcomeType || 'general'})
- Headline: "${safeTitle}"
- Article & Reasoning Body: "${safeContent}"

Evaluate this submission and return JSON matching the schema.`;

    const geminiPromise = ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            accuracyScore: {
              type: Type.INTEGER,
              description: '0 to 100 score for factual accuracy or custom rumor plausibility.',
            },
            qualityScore: {
              type: Type.INTEGER,
              description: '0 to 100 score for compelling journalism, depth, and F1 analysis.',
            },
            reasoningScore: {
              type: Type.INTEGER,
              description: '0 to 100 score for how well the author explained their rumor, report, or prediction.',
            },
            verdict: {
              type: Type.STRING,
              description: 'One of: verified_scoop, solid_report, mediocre, inaccurate_flop',
            },
            verdictLabel: {
              type: Type.STRING,
              description: 'Short editorial verdict label, e.g. "Bombshell Viral Paddock Rumor" or "Compelling & Verified Analysis"',
            },
            factCheckNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 specific bullet points explaining what the AI verified in the user text.',
            },
            readerReaction: {
              type: Type.STRING,
              description: 'A realistic quote from F1 paddock readers reacting to this specific article or rumor.',
            },
          },
          required: [
            'accuracyScore',
            'qualityScore',
            'reasoningScore',
            'verdict',
            'verdictLabel',
            'factCheckNotes',
            'readerReaction',
          ],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), 650)
    );

    const response = await Promise.race([geminiPromise, timeoutPromise]);
    const rawText = response.text;
    if (!rawText) {
      throw new Error('Empty response from Gemini model.');
    }

    const parsed = JSON.parse(rawText.trim());
    return res.json({
      success: true,
      evaluation: parsed,
    });
  } catch (_err: any) {
    // Seamless, deep server-side F1 telemetry & reasoning evaluation
    const evaluation = auditReportAgainstTelemetry({
      title: safeTitle,
      content: safeContent,
      category,
      isPrediction,
      predictedTarget,
      predictionOutcomeType,
      isViralRumor,
      customRumorType,
      customRumorClaim,
      seasonContext,
    });
    return res.json({
      success: true,
      evaluation,
    });
  }
});

// AI Hired Writer Draft Generator Endpoint (Server-Side Gemini API + Fast Server Fallback)
app.post('/api/news/writer-draft', async (req, res) => {
  const {
    writer,
    category,
    isPrediction,
    predictedTarget,
    predictionOutcomeType,
    isViralRumor,
    customRumorType,
    customRumorClaim,
    seasonContext,
  } = req.body || {};

  if (!writer) {
    return res.status(400).json({
      success: false,
      error: 'Writer profile is required.',
    });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('Using server writer draft engine.');
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const acc = Number(writer.accuracyRating ?? 70);
    const wrt = Number(writer.writingRating ?? 70);

    const systemInstruction = `You are roleplaying as "${writer.name}", a hired Formula 1 staff journalist (${writer.role}) working for the player's Paddock News Company.
Your Journalist Attributes:
- Factual Accuracy Skill: ${acc}/100
- Writing & Analytical Skill: ${wrt}/100
- Specialty Beat: ${writer.specialty}

How to write your draft based on your skill ratings:
1. If isViralRumor is true and customRumorClaim is provided, write a juicy, dramatic F1 paddock rumor article centered directly around "${customRumorClaim}".
2. If your Accuracy Skill (${acc}) is HIGH (>=82): Use 100% accurate contextual facts, real point totals, real race winners, and true circuit characteristics from the provided F1 Season Telemetry.
3. If your Accuracy Skill (${acc}) is MEDIUM (65-81): Mostly use real facts from the telemetry, but occasionally be slightly vague so the Editor-in-Chief (the player) can polish it.
4. If your Accuracy Skill (${acc}) is LOW (<65): Slip in 1 or 2 noticeable factual mistakes or exaggerated tabloid claims (e.g. 999 points, 500 points, 45 corners) that the player should catch and edit before publishing!
5. Provide a short "writerNote" (1 sentence from the writer to the boss explaining what they focused on or what the boss might want to double-check).`;

    const prompt = `GROUND-TRUTH F1 SEASON TELEMETRY:
${JSON.stringify(seasonContext, null, 2)}

ASSIGNMENT FOR ${writer.name}:
- Article Beat: ${category || 'race_result'}
- Is Custom Viral Rumor: ${Boolean(isViralRumor)}
- Custom Rumor Claim to Write About: "${customRumorClaim || 'None'}" (${customRumorType || 'general'})
- Include Next-Race Prediction: ${Boolean(isPrediction)}
- Predicted Target (if prediction): ${predictedTarget || 'None'} (${predictionOutcomeType || 'N/A'})

Write a headline, article body (3 to 5 sentences), and a brief writerNote to the Editor-in-Chief.`;

    const geminiPromise = ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.6,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'Draft headline written by this staff writer.',
            },
            content: {
              type: Type.STRING,
              description: 'Draft article body written by this staff writer.',
            },
            writerNote: {
              type: Type.STRING,
              description: 'A 1-sentence note from the staff writer to the player (Editor-in-Chief) about the draft.',
            },
          },
          required: ['title', 'content', 'writerNote'],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_WRITER_TIMEOUT')), 650)
    );

    const response = await Promise.race([geminiPromise, timeoutPromise]);
    const rawText = response.text;
    if (!rawText) {
      throw new Error('Empty response from Gemini writer draft.');
    }

    const parsed = JSON.parse(rawText.trim());
    return res.json({
      success: true,
      draft: parsed,
    });
  } catch (_err: any) {
    const draft = buildServerWriterDraft({
      writer,
      category,
      isPrediction,
      predictedTarget,
      predictionOutcomeType,
      isViralRumor,
      customRumorType,
      customRumorClaim,
      seasonContext,
    });
    return res.json({
      success: true,
      draft,
    });
  }
});

app.get('/api/rooms/:code', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) {
    return res.status(404).json({ success: false, error: `Room ${code} not found.` });
  }
  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/rooms/:code/ready', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const { playerId, isReady } = req.body;
  const room = rooms.get(code);
  if (!room) return res.status(404).json({ success: false, error: 'Room not found' });
  const player = room.players.get(playerId);
  if (!player) return res.status(404).json({ success: false, error: 'Player not in room' });

  player.isReady = typeof isReady === 'boolean' ? isReady : !player.isReady;
  room.lastActive = Date.now();

  broadcastToRoom(room, {
    type: 'room_updated',
    payload: { room: getPublicRoomState(room) },
  });

  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/rooms/:code/start', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const { playerId } = req.body;
  const room = rooms.get(code);
  if (!room) return res.status(404).json({ success: false, error: 'Room not found' });
  if (room.hostId !== playerId) return res.status(403).json({ success: false, error: 'Only host can start race' });

  room.status = 'racing';
  room.lastActive = Date.now();

  let slot = 1;
  for (const p of room.players.values()) {
    p.gridSlot = slot++;
    p.lap = 1;
    p.progress = 0;
    p.speedKmh = 0;
    p.finished = false;
  }

  broadcastToRoom(room, {
    type: 'race_started',
    payload: {
      room: getPublicRoomState(room),
      circuitId: room.circuitId,
      laps: room.laps,
      botCount: room.botCount,
      botDifficulty: room.botDifficulty,
      hasTeammates: room.hasTeammates,
    },
  });

  res.json({ success: true, room: getPublicRoomState(room) });
});

app.post('/api/rooms/:code/telemetry', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const { playerId, progress, lap, speedKmh, lateralOffset, position } = req.body;
  const room = rooms.get(code);
  if (!room) return res.status(404).json({ success: false, error: 'Room not found' });
  const player = room.players.get(playerId);
  if (player) {
    player.progress = progress ?? player.progress;
    player.lap = lap ?? player.lap;
    player.speedKmh = speedKmh ?? player.speedKmh;
    player.lateralOffset = lateralOffset ?? player.lateralOffset;
    player.position = position ?? player.position;
    player.lastActive = Date.now();
  }

  // Return peers telemetry
  const activePeers = Array.from(room.players.values())
    .filter((p) => p.id !== playerId)
    .map((p) => ({
      playerId: p.id,
      name: p.name,
      carNumber: p.carNumber,
      teamId: p.teamId,
      teamColor: p.teamColor,
      accentColor: p.accentColor,
      progress: p.progress,
      lap: p.lap,
      speedKmh: p.speedKmh,
      lateralOffset: p.lateralOffset,
      position: p.position,
    }));

  res.json({ success: true, peers: activePeers, status: room.status });
});

app.post('/api/rooms/:code/chat', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const { playerId, text } = req.body;
  const room = rooms.get(code);
  if (!room) return res.status(404).json({ success: false, error: 'Room not found' });
  const player = room.players.get(playerId);
  if (!player || !text) return res.status(400).json({ success: false, error: 'Invalid message' });

  const chatMsg: ChatMessage = {
    sender: player.name,
    carNumber: player.carNumber,
    teamColor: player.teamColor,
    text: String(text).slice(0, 140),
    timestamp: Date.now(),
  };
  room.chatMessages.push(chatMsg);
  if (room.chatMessages.length > 50) room.chatMessages.shift();

  broadcastToRoom(room, {
    type: 'chat_broadcast',
    payload: chatMsg,
  });

  res.json({ success: true, message: chatMsg });
});

app.get('/api/rooms/:code/chat', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) return res.status(404).json({ success: false, error: 'Room not found' });
  res.json({ success: true, messages: room.chatMessages });
});

app.post('/api/rooms/:code/close', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const room = rooms.get(code);
  if (room) {
    broadcastToRoom(room, {
      type: 'room_closed',
      payload: { code, reason: 'Room closed by host.' },
    });
    rooms.delete(code);
  }
  res.json({ success: true });
});

app.post('/api/rooms/:code/leave', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const { playerId } = req.body;
  const room = rooms.get(code);
  if (room && playerId) {
    room.players.delete(playerId);
    if (room.mode === 'metro_city') {
      broadcastToRoom(room, {
        type: 'metro_peer_left',
        payload: { playerId },
      });
    } else if (room.mode === 'heist_arena') {
      broadcastToRoom(room, {
        type: 'heist_peer_left',
        payload: { playerId },
      });
    }
    if (room.players.size === 0) {
      rooms.delete(code);
    } else {
      if (room.hostId === playerId) {
        const nextPlayer = Array.from(room.players.values())[0];
        if (nextPlayer) {
          room.hostId = nextPlayer.id;
          nextPlayer.isHost = true;
        }
      }
      broadcastToRoom(room, {
        type: 'room_updated',
        payload: { room: getPublicRoomState(room) },
      });
      if (room.mode === 'heist_arena' && room.heistArena?.matchState === 'playing') {
        checkHeistMatchEndConditions(room);
      }
    }
  }
  res.json({ success: true });
});

// Vite Middleware for Dev / Static files for Prod
async function startServer() {
  const portArgIdx = process.argv.indexOf('--port');
  const cliPortRaw =
    portArgIdx !== -1 && process.argv[portArgIdx + 1]
      ? parseInt(process.argv[portArgIdx + 1], 10)
      : NaN;
  const envPort = process.env.PORT ? parseInt(process.env.PORT, 10) : NaN;
  const nginxPort = process.env.NGINX_PORT ? parseInt(process.env.NGINX_PORT, 10) : NaN;
  const defaultAppPort = process.env.DEFAULT_APP_PORT
    ? parseInt(process.env.DEFAULT_APP_PORT, 10)
    : 3000;

  const PORT = Number.isFinite(cliPortRaw)
    ? cliPortRaw
    : process.env.NODE_ENV !== 'production' ||
      (Number.isFinite(envPort) && Number.isFinite(nginxPort) && envPort === nginxPort)
    ? defaultAppPort
    : Number.isFinite(envPort)
    ? envPort
    : 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false,
          watch: null,
        },
        appType: 'spa',
      })
    );
    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });
    app.use((req, res, next) => {
      vitePromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Apex Formula & Metro City Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
