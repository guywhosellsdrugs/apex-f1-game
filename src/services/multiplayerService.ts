/**
 * Real-Time Multiplayer Service for Formula 1 Grand Prix Rooms
 * Universal Quad-Mode Transport:
 * 1. WebSockets (High-performance full-duplex when Node server is active)
 * 2. HTTP REST Polling (Dev/preview fallback)
 * 3. Serverless Firebase Sync (Cloud Firestore & Realtime Database for Netlify / Static hosting)
 * 4. BroadcastChannel (Zero-latency multi-tab sync on same machine)
 *
 * Guarantees multiplayer rooms connect and work seamlessly on Netlify, GitHub Pages, and AI Studio.
 */

import {
  db,
  rtdb,
  ensureFirebaseUserForMultiplayer,
  isFirestoreQuotaError,
  isFirestoreWriteQuotaPaused,
  markFirestoreQuotaExhausted,
} from './firebase';
import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  onSnapshot,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  runTransaction,
  Unsubscribe,
} from 'firebase/firestore';
import {
  ref as rtdbRef,
  set as rtdbSet,
  get as rtdbGet,
  onValue as rtdbOnValue,
  update as rtdbUpdate,
} from 'firebase/database';

const HEIST_ARENA_PALETTE = [
  '#facc15',
  '#ef4444',
  '#38bdf8',
  '#10b981',
  '#a855f7',
  '#f97316',
  '#ec4899',
  '#22d3ee',
  '#84cc16',
  '#f43f5e',
  '#6366f1',
  '#14b8a6',
  '#eab308',
  '#d946ef',
  '#60a5fa',
  '#fb7185',
];

function sanitizeForFirestore<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (typeof input === 'number') {
    return (Number.isFinite(input) ? input : 0) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (v === undefined) continue;
      out[k] = sanitizeForFirestore(v);
    }
    return out as T;
  }
  return input;
}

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

export interface HeistPeerTelemetry {
  playerId: string;
  name: string;
  color: string;
  floor: number;
  x: number;
  y: number;
  aimAngle: number;
  walkCycle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  kills: number;
  lootCash: number;
}

export interface HeistPeerShootEvent {
  playerId: string;
  color: string;
  floor: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface HeistDamageEvent {
  targetId: string;
  shooterId: string;
  hp: number;
  maxHp: number;
}

export interface HeistEliminationEvent {
  targetId: string;
  targetName: string;
  killerId: string;
  killerName: string;
  killerKills: number;
  killerLootCash: number;
  bountyAwarded: number;
  respawnInMs?: number;
  targetDeaths?: number;
  floor: number;
  x: number;
  y: number;
}

export interface HeistPlayerRespawnedEvent {
  playerId: string;
  name: string;
  hp: number;
  maxHp: number;
  spawnSlot: number;
}

export interface HeistBotRespawnedEvent {
  botId: number;
  floor: number;
}

export interface HeistStandingEntry {
  rank: number;
  playerId: string;
  name: string;
  color: string;
  alive: boolean;
  hp: number;
  kills: number;
  deaths?: number;
  lootCash: number;
  damageDealt: number;
}

export interface HeistMatchEndedEvent {
  winnerId: string | null;
  winnerName: string | null;
  winReason: string;
  roundNumber: number;
  standings: HeistStandingEntry[];
  room: RoomPublicState;
}

export interface CreateHeistRoomParams {
  style: HeistArenaStyle;
  serverName?: string;
  isPublic: boolean;
  maxPlayers: number;
  targetId: string;
  targetName: string;
  targetCategory: 'BANK' | 'JEWELRY' | 'STORE' | 'HOUSE' | 'ARENA';
  payoutCash: number;
  streetLocation: string;
  icon: string;
  botsEnabled: boolean;
  player: {
    name: string;
  };
}

export interface JoinHeistRoomParams {
  code: string;
  player: {
    name: string;
  };
}

export interface RoomPlayerPublic {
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
}

export interface RoomPublicState {
  code: string;
  mode?: RoomMode;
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
  players: RoomPlayerPublic[];
  heistArena?: HeistArenaState;
  createdAt: number;
  chat?: ChatMessage[];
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

export interface MetroPeerState {
  playerId: string;
  name: string;
  role: MetroRole;
  streetCarId: string;
  trimId?: string;
  bodyColorHex: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  speedKmh: number;
  isPoliceOnDuty: boolean;
  sirenActive: boolean;
  isRobbingBank: boolean;
  robberyTargetId?: string;
  robberyTargetName?: string;
  robberyX?: number;
  robberyZ?: number;
  robberyPotentialCash: number;
  carryingLoot: number;
  wantedStars: number;
  isArrested: boolean;
  jailRemainingSec: number;
  crewId?: string;
  crewName?: string;
}

export interface MetroRobberyAlert {
  robberId: string;
  robberName: string;
  crewId?: string;
  crewName?: string;
  crewSize?: number;
  targetId: string;
  targetName: string;
  category: string;
  x: number;
  z: number;
  potentialCash: number;
  startedAt: number;
}

export interface MetroHeistPayoutEvent {
  payoutId: string;
  earnerId: string;
  earnerName: string;
  crewId: string | null;
  crewName: string | null;
  targetName: string;
  totalBanked: number;
  splitCount: number;
  shareAmount: number;
  isCrewSplit: boolean;
  recipientIds: string[];
  recipientNames: string[];
  timestamp: number;
}

export interface MetroCrewInviteEvent {
  inviteId: string;
  fromPlayerId: string;
  fromPlayerName: string;
  crewId?: string;
  crewName: string;
  crewSize: number;
}

export interface MetroArrestEvent {
  arrestId: string;
  copId: string;
  copName: string;
  targetId: string;
  targetName: string;
  bankName: string;
  seizedLoot: number;
  copReward: number;
  robberFine: number;
  jailSec: number;
  timestamp: number;
}

export interface CreateMetroServerParams {
  serverName: string;
  metroStyle?: MetroServerStyle;
  isPublic: boolean;
  maxPlayers: number;
  aiPoliceEnabled: boolean;
  player: {
    name: string;
    role: 'cop' | 'civilian';
    streetCarId: string;
    trimId?: string;
    bodyColorHex: string;
    x?: number;
    z?: number;
  };
}

export interface JoinMetroServerParams {
  code: string;
  player: {
    name: string;
    role: 'cop' | 'civilian';
    streetCarId: string;
    trimId?: string;
    bodyColorHex: string;
    x?: number;
    z?: number;
  };
}

export interface CreateRoomParams {
  circuitId: string;
  laps: number;
  botCount: number;
  botDifficulty: 'rookie' | 'pro' | 'legend';
  hasTeammates: boolean;
  player: {
    name: string;
    carNumber: number;
    teamId: string;
    teamColor: string;
    accentColor: string;
  };
}

export interface JoinRoomParams {
  code: string;
  player: {
    name: string;
    carNumber: number;
    teamId: string;
    teamColor: string;
    accentColor: string;
  };
}

export class MultiplayerService {
  private ws: WebSocket | null = null;
  private currentRoom: RoomPublicState | null = null;
  private localPlayerId: string | null = null;
  private listeners: Set<(room: RoomPublicState | null) => void> = new Set();
  private raceStartListeners: Set<(room: RoomPublicState) => void> = new Set();
  private chatListeners: Set<(msg: ChatMessage) => void> = new Set();
  private errorListeners: Set<(err: string) => void> = new Set();
  private telemetryListeners: Set<(sync: { playerId: string; progress: number; lap: number; speedKmh: number; lateralOffset: number; position: number; x?: number; y?: number; z?: number; heading?: number }) => void> = new Set();
  private metroPeerListeners: Set<(peer: MetroPeerState) => void> = new Set();
  private metroPeerLeftListeners: Set<(playerId: string) => void> = new Set();
  private metroRobberyAlertListeners: Set<(alert: MetroRobberyAlert) => void> = new Set();
  private metroArrestListeners: Set<(ev: MetroArrestEvent) => void> = new Set();
  private metroArrestDeniedListeners: Set<(message: string) => void> = new Set();
  private metroHeistPayoutListeners: Set<(ev: MetroHeistPayoutEvent) => void> = new Set();
  private metroCrewInviteListeners: Set<(inv: MetroCrewInviteEvent) => void> = new Set();
  private heistMatchStartListeners: Set<(room: RoomPublicState) => void> = new Set();
  private heistPeerStateListeners: Set<(peer: HeistPeerTelemetry) => void> = new Set();
  private heistPeerShootListeners: Set<(shot: HeistPeerShootEvent) => void> = new Set();
  private heistPeerLeftListeners: Set<(playerId: string) => void> = new Set();
  private heistDamagedListeners: Set<(ev: HeistDamageEvent) => void> = new Set();
  private heistEliminatedListeners: Set<(ev: HeistEliminationEvent) => void> = new Set();
  private heistPlayerRespawnedListeners: Set<(ev: HeistPlayerRespawnedEvent) => void> = new Set();
  private heistBotKilledListeners: Set<(ev: { botId: number; floor: number; killerId: string; killerName: string }) => void> = new Set();
  private heistBotRespawnedListeners: Set<(ev: HeistBotRespawnedEvent) => void> = new Set();
  private heistVaultUnlockedListeners: Set<(ev: { vaultId: string; floor: number; label: string }) => void> = new Set();
  private heistVaultClaimedListeners: Set<(ev: { vaultId: string; floor: number; label: string; cashShare: number; claimerId: string; claimerName: string }) => void> = new Set();
  private heistMatchEndedListeners: Set<(ev: HeistMatchEndedEvent) => void> = new Set();
  private processedArrestIds: Set<string> = new Set();
  private processedPayoutIds: Set<string> = new Set();
  private processedEventIds: Set<string> = new Set();
  private processedChatKeys: Set<string> = new Set();
  private processedHeistEventSeqs: Set<number> = new Set();
  private processedMetroEventSeqs: Set<number> = new Set();
  private heistLastEventSeq: number = 0;
  private metroLastEventSeq: number = 0;
  private broadcastChannel: BroadcastChannel | null = null;
  private pollInterval: any = null;
  private reconnectTimer: any = null;
  private connectPromise: Promise<boolean> | null = null;
  private isConnecting: boolean = false;
  private lastTelemetryPost: number = 0;
  private lastMetroTelemetryPost: number = 0;
  private lastHeistTelemetryPost: number = 0;
  private lastMetroRestPoll: number = 0;
  private lastHeistRestPoll: number = 0;
  private lastFirestoreTelemetryPost: number = 0;
  private lastFirestoreMetroTelemetryPost: number = 0;
  private lastFirestoreHeistTelemetryPost: number = 0;
  private lastFirestoreRoomMirrorAt: number = 0;
  private firestoreUnsub: Unsubscribe | null = null;
  private telemetryUnsub: Unsubscribe | null = null;
  private eventsUnsub: Unsubscribe | null = null;
  private activeMode: 'server' | 'firebase' = 'server';
  private inactivityTimer: any = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.broadcastChannel = new BroadcastChannel('apex26_multiplayer_channel');
        this.broadcastChannel.onmessage = (event) => {
          this.handleBroadcastMessage(event.data);
        };
      } catch (e) {
        console.warn('[Multiplayer] BroadcastChannel not supported:', e);
      }
    }

    // 30-minute inactivity auto-close timer check
    if (typeof window !== 'undefined') {
      this.inactivityTimer = setInterval(() => {
        if (this.currentRoom && this.currentRoom.players.length <= 1) {
          const elapsed = Date.now() - (this.currentRoom.createdAt || 0);
          if (elapsed >= 30 * 60 * 1000) {
            console.log('[Multiplayer] 30 minutes elapsed with no one else joining. Auto-closing room.');
            this.closeRoom('Room closed automatically after 30 minutes with no other players joining.');
          }
        }
      }, 30000);
    }
  }

  public getTransportMode(): 'server' | 'firebase' {
    return this.activeMode;
  }

  private resetRoomSessionTrackers() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
    if (this.firestoreUnsub) {
      this.firestoreUnsub();
      this.firestoreUnsub = null;
    }
    if (this.telemetryUnsub) {
      this.telemetryUnsub();
      this.telemetryUnsub = null;
    }
    if (this.eventsUnsub) {
      this.eventsUnsub();
      this.eventsUnsub = null;
    }
    this.heistLastEventSeq = 0;
    this.metroLastEventSeq = 0;
    this.processedHeistEventSeqs.clear();
    this.processedMetroEventSeqs.clear();
    this.processedEventIds.clear();
    this.processedChatKeys.clear();
    this.processedArrestIds.clear();
    this.processedPayoutIds.clear();
  }

  public connect(): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }

    if (this.isConnecting && this.connectPromise) {
      return this.connectPromise;
    }

    this.isConnecting = true;

    this.connectPromise = new Promise((resolve) => {
      let resolved = false;
      const finish = (ok: boolean) => {
        if (!resolved) {
          resolved = true;
          this.isConnecting = false;
          this.connectPromise = null;
          resolve(ok);
        }
      };

      try {
        const protocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = typeof window !== 'undefined' ? window.location.host : 'localhost:3000';
        const wsUrl = `${protocol}//${host}/ws`;

        const ws = new WebSocket(wsUrl);
        this.ws = ws;

        const connectTimeout = setTimeout(() => {
          finish(false);
        }, 1200);

        ws.onopen = () => {
          clearTimeout(connectTimeout);
          this.activeMode = 'server';
          if (this.currentRoom && this.localPlayerId) {
            this.send({
              type: 'rebind_player',
              payload: {
                code: this.currentRoom.code,
                playerId: this.localPlayerId,
              },
            });
          }
          finish(true);
        };

        ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        ws.onerror = () => {
          clearTimeout(connectTimeout);
          if (this.ws === ws) this.ws = null;
          finish(false);
        };

        ws.onclose = () => {
          if (this.ws === ws) this.ws = null;
          finish(false);
          if (this.currentRoom && this.localPlayerId && this.activeMode === 'server' && typeof window !== 'undefined') {
            if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
            this.reconnectTimer = setTimeout(() => {
              if (this.currentRoom && this.localPlayerId && this.activeMode === 'server') {
                this.connect();
              }
            }, 1500);
          }
        };
      } catch {
        this.ws = null;
        finish(false);
      }
    });

    return this.connectPromise;
  }

  private emitMetroArrest(ev: MetroArrestEvent) {
    if (!ev || !ev.arrestId) return;
    if (this.processedArrestIds.has(ev.arrestId)) return;
    this.processedArrestIds.add(ev.arrestId);
    if (this.processedArrestIds.size > 200) {
      const first = this.processedArrestIds.values().next().value;
      if (first) this.processedArrestIds.delete(first);
    }
    this.metroArrestListeners.forEach((cb) => cb(ev));
  }

  private handleMessage(data: string) {
    try {
      const msg = JSON.parse(data);
      switch (msg.type) {
        case 'room_created':
        case 'room_joined':
        case 'room_updated':
        case 'metro_server_created':
        case 'metro_server_joined':
        case 'heist_room_created':
        case 'heist_room_joined': {
          const room = msg.payload?.room;
          if (room) {
            this.currentRoom = room;
            if (msg.payload.playerId || msg.payload.yourId) {
              this.localPlayerId = msg.payload.playerId || msg.payload.yourId;
            }
            this.notifyRoom();
            this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          }
          break;
        }
        case 'heist_match_started': {
          const room = msg.payload?.room;
          if (room) {
            this.currentRoom = room;
            this.notifyRoom();
            this.heistMatchStartListeners.forEach((cb) => cb(room));
          }
          break;
        }
        case 'heist_peer_state': {
          if (msg.payload && msg.payload.playerId !== this.localPlayerId) {
            this.heistPeerStateListeners.forEach((cb) => cb(msg.payload as HeistPeerTelemetry));
          }
          break;
        }
        case 'heist_peer_shoot': {
          if (msg.payload && msg.payload.playerId !== this.localPlayerId) {
            this.heistPeerShootListeners.forEach((cb) => cb(msg.payload as HeistPeerShootEvent));
          }
          break;
        }
        case 'heist_peer_left': {
          if (msg.payload?.playerId) {
            this.heistPeerLeftListeners.forEach((cb) => cb(msg.payload.playerId));
          }
          break;
        }
        case 'heist_player_damaged': {
          if (msg.payload) {
            this.heistDamagedListeners.forEach((cb) => cb(msg.payload as HeistDamageEvent));
          }
          break;
        }
        case 'heist_player_eliminated': {
          if (msg.payload) {
            this.heistEliminatedListeners.forEach((cb) => cb(msg.payload as HeistEliminationEvent));
          }
          break;
        }
        case 'heist_player_respawned': {
          if (msg.payload) {
            this.heistPlayerRespawnedListeners.forEach((cb) => cb(msg.payload as HeistPlayerRespawnedEvent));
          }
          break;
        }
        case 'heist_bot_killed': {
          if (msg.payload) {
            this.heistBotKilledListeners.forEach((cb) => cb(msg.payload));
          }
          break;
        }
        case 'heist_bot_respawned': {
          if (msg.payload) {
            this.heistBotRespawnedListeners.forEach((cb) => cb(msg.payload as HeistBotRespawnedEvent));
          }
          break;
        }
        case 'heist_vault_unlocked': {
          if (msg.payload) {
            this.heistVaultUnlockedListeners.forEach((cb) => cb(msg.payload));
          }
          break;
        }
        case 'heist_vault_claimed': {
          if (msg.payload) {
            this.heistVaultClaimedListeners.forEach((cb) => cb(msg.payload));
          }
          break;
        }
        case 'heist_match_ended': {
          if (msg.payload) {
            const ev = msg.payload as HeistMatchEndedEvent;
            if (ev.room) {
              this.currentRoom = ev.room;
              this.notifyRoom();
            }
            this.heistMatchEndedListeners.forEach((cb) => cb(ev));
          }
          break;
        }
        case 'race_started':
        case 'race_starting': {
          const room = msg.payload.room || this.currentRoom;
          if (room) {
            this.currentRoom = { ...room, status: 'racing' };
            this.notifyRoom();
            this.raceStartListeners.forEach((cb) => cb(this.currentRoom!));
            this.postToBroadcast({ type: 'race_starting', room: this.currentRoom });
          }
          break;
        }
        case 'peer_telemetry':
        case 'telemetry_sync': {
          this.telemetryListeners.forEach((cb) => cb(msg.payload));
          break;
        }
        case 'metro_peer_state': {
          if (msg.payload && msg.payload.playerId !== this.localPlayerId) {
            this.metroPeerListeners.forEach((cb) => cb(msg.payload as MetroPeerState));
          }
          break;
        }
        case 'metro_peer_left': {
          if (msg.payload?.playerId) {
            this.metroPeerLeftListeners.forEach((cb) => cb(msg.payload.playerId));
          }
          break;
        }
        case 'metro_robbery_alert': {
          if (msg.payload) {
            this.metroRobberyAlertListeners.forEach((cb) => cb(msg.payload as MetroRobberyAlert));
          }
          break;
        }
        case 'metro_arrest_confirmed': {
          if (msg.payload) {
            this.emitMetroArrest(msg.payload as MetroArrestEvent);
          }
          break;
        }
        case 'metro_arrest_denied': {
          const errMsg = msg.payload?.message || 'Arrest request denied by server.';
          this.metroArrestDeniedListeners.forEach((cb) => cb(errMsg));
          break;
        }
        case 'metro_heist_payout': {
          const ev = msg.payload as MetroHeistPayoutEvent;
          if (ev && ev.payoutId && !this.processedPayoutIds.has(ev.payoutId)) {
            this.processedPayoutIds.add(ev.payoutId);
            if (this.processedPayoutIds.size > 200) {
              const first = this.processedPayoutIds.values().next().value;
              if (first) this.processedPayoutIds.delete(first);
            }
            this.metroHeistPayoutListeners.forEach((cb) => cb(ev));
          }
          break;
        }
        case 'metro_crew_invite': {
          if (msg.payload) {
            this.metroCrewInviteListeners.forEach((cb) => cb(msg.payload as MetroCrewInviteEvent));
          }
          break;
        }
        case 'chat_broadcast': {
          this.emitChatMessage(msg.payload);
          break;
        }
        case 'error': {
          const errMsg = msg.payload?.message || 'An error occurred';
          this.errorListeners.forEach((cb) => cb(errMsg));
          break;
        }
      }
    } catch (e) {
      console.error('[Multiplayer] Failed to parse message', e);
    }
  }

  private emitChatMessage(msg: ChatMessage) {
    if (!msg || !msg.text) return;
    const key = `${msg.sender || ''}|${msg.timestamp || 0}|${msg.text}`;
    if (this.processedChatKeys.has(key)) return;
    this.processedChatKeys.add(key);
    if (this.processedChatKeys.size > 300) {
      const first = this.processedChatKeys.values().next().value;
      if (first) this.processedChatKeys.delete(first);
    }
    this.chatListeners.forEach((cb) => cb(msg));
  }

  private markEventIdProcessed(eventId?: string): boolean {
    if (!eventId) return false;
    if (this.processedEventIds.has(eventId)) return true;
    this.processedEventIds.add(eventId);
    if (this.processedEventIds.size > 350) {
      const first = this.processedEventIds.values().next().value;
      if (first) this.processedEventIds.delete(first);
    }
    return false;
  }

  private mirrorRoomToFirestore(room: RoomPublicState, force = false) {
    if (!room || !room.code || isFirestoreWriteQuotaPaused()) return;
    const now = Date.now();
    if (!force && now - this.lastFirestoreRoomMirrorAt < 1200) return;
    this.lastFirestoreRoomMirrorAt = now;
    const clean = sanitizeForFirestore({
      ...room,
      mode: room.mode || 'f1',
      isPublic: room.isPublic !== false,
      maxPlayers: room.maxPlayers || 20,
      updatedAt: now,
    });
    setDoc(doc(db, 'rooms', room.code), clean, { merge: true }).catch((err) => {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
    });
    if (rtdb) {
      try {
        rtdbSet(rtdbRef(rtdb, `rooms/${room.code}`), clean);
      } catch {}
    }
  }

  private async publishFirestoreEvent(
    code: string,
    type: string,
    payload: any,
    targetPlayerId?: string
  ) {
    if (!code || isFirestoreWriteQuotaPaused()) return;
    const now = Date.now();
    const eventId = `ev_${now}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const evPayload = sanitizeForFirestore({
        eventId,
        type,
        payload,
        senderId: this.localPlayerId || '',
        targetPlayerId: targetPlayerId || null,
        createdAt: now,
      });
      await setDoc(doc(db, 'rooms', code, 'events', eventId), evPayload);
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
    }
  }

  private dispatchRoomEvent(ev: {
    seq?: number;
    eventId?: string;
    type: string;
    payload?: any;
    targetPlayerId?: string | null;
  }) {
    if (!ev || !ev.type) return;
    if (ev.targetPlayerId && ev.targetPlayerId !== this.localPlayerId) return;
    if (ev.eventId && this.markEventIdProcessed(ev.eventId)) return;

    if (typeof ev.seq === 'number') {
      if (ev.type.startsWith('heist_')) {
        if (this.processedHeistEventSeqs.has(ev.seq)) return;
        this.processedHeistEventSeqs.add(ev.seq);
        if (this.processedHeistEventSeqs.size > 300) {
          const first = this.processedHeistEventSeqs.values().next().value;
          if (typeof first === 'number') this.processedHeistEventSeqs.delete(first);
        }
        this.heistLastEventSeq = Math.max(this.heistLastEventSeq, ev.seq);
      } else if (ev.type.startsWith('metro_')) {
        if (this.processedMetroEventSeqs.has(ev.seq)) return;
        this.processedMetroEventSeqs.add(ev.seq);
        if (this.processedMetroEventSeqs.size > 300) {
          const first = this.processedMetroEventSeqs.values().next().value;
          if (typeof first === 'number') this.processedMetroEventSeqs.delete(first);
        }
        this.metroLastEventSeq = Math.max(this.metroLastEventSeq, ev.seq);
      }
    }

    const p = ev.payload;
    switch (ev.type) {
      case 'heist_match_started': {
        const room = p?.room;
        if (room) {
          this.currentRoom = room;
          this.notifyRoom();
          this.heistMatchStartListeners.forEach((cb) => cb(room));
        }
        break;
      }
      case 'heist_peer_shoot': {
        if (p && p.playerId !== this.localPlayerId) {
          this.heistPeerShootListeners.forEach((cb) => cb(p as HeistPeerShootEvent));
        }
        break;
      }
      case 'heist_peer_left': {
        if (p?.playerId) {
          this.heistPeerLeftListeners.forEach((cb) => cb(p.playerId));
        }
        break;
      }
      case 'heist_player_damaged': {
        if (p) this.heistDamagedListeners.forEach((cb) => cb(p as HeistDamageEvent));
        break;
      }
      case 'heist_player_eliminated': {
        if (p) this.heistEliminatedListeners.forEach((cb) => cb(p as HeistEliminationEvent));
        break;
      }
      case 'heist_player_respawned': {
        if (p) this.heistPlayerRespawnedListeners.forEach((cb) => cb(p as HeistPlayerRespawnedEvent));
        break;
      }
      case 'heist_bot_killed': {
        if (p) this.heistBotKilledListeners.forEach((cb) => cb(p));
        break;
      }
      case 'heist_bot_respawned': {
        if (p) this.heistBotRespawnedListeners.forEach((cb) => cb(p as HeistBotRespawnedEvent));
        break;
      }
      case 'heist_vault_unlocked': {
        if (p) this.heistVaultUnlockedListeners.forEach((cb) => cb(p));
        break;
      }
      case 'heist_vault_claimed': {
        if (p) this.heistVaultClaimedListeners.forEach((cb) => cb(p));
        break;
      }
      case 'heist_match_ended': {
        if (p) {
          const ended = p as HeistMatchEndedEvent;
          if (ended.room) {
            this.currentRoom = ended.room;
            this.notifyRoom();
          }
          this.heistMatchEndedListeners.forEach((cb) => cb(ended));
        }
        break;
      }
      case 'metro_peer_left': {
        if (p?.playerId) {
          this.metroPeerLeftListeners.forEach((cb) => cb(p.playerId));
        }
        break;
      }
      case 'metro_robbery_alert': {
        if (p && p.robberId !== this.localPlayerId) {
          this.metroRobberyAlertListeners.forEach((cb) => cb(p as MetroRobberyAlert));
        }
        break;
      }
      case 'metro_arrest_confirmed': {
        if (p) this.emitMetroArrest(p as MetroArrestEvent);
        break;
      }
      case 'metro_heist_payout': {
        const pay = p as MetroHeistPayoutEvent;
        if (pay && pay.payoutId && !this.processedPayoutIds.has(pay.payoutId)) {
          this.processedPayoutIds.add(pay.payoutId);
          if (this.processedPayoutIds.size > 200) {
            const first = this.processedPayoutIds.values().next().value;
            if (first) this.processedPayoutIds.delete(first);
          }
          this.metroHeistPayoutListeners.forEach((cb) => cb(pay));
        }
        break;
      }
      case 'metro_crew_invite': {
        if (p && p.fromPlayerId !== this.localPlayerId) {
          this.metroCrewInviteListeners.forEach((cb) => cb(p as MetroCrewInviteEvent));
        }
        break;
      }
    }
  }

  private handleBroadcastMessage(data: any) {
    if (!data) return;
    if (data.type === 'room_sync' && data.room) {
      if (this.currentRoom && this.currentRoom.code === data.room.code) {
        this.currentRoom = data.room;
        this.notifyRoom();
      }
    } else if (data.type === 'race_starting' && data.room) {
      if (this.currentRoom && this.currentRoom.code === data.room.code) {
        this.currentRoom = { ...data.room, status: 'racing' };
        this.notifyRoom();
        this.raceStartListeners.forEach((cb) => cb(this.currentRoom!));
      }
    } else if (data.type === 'peer_telemetry' && data.payload) {
      if (data.payload.playerId !== this.localPlayerId) {
        this.telemetryListeners.forEach((cb) => cb(data.payload));
      }
    } else if (data.type === 'metro_peer_state' && data.payload) {
      if (data.payload.playerId !== this.localPlayerId) {
        this.metroPeerListeners.forEach((cb) => cb(data.payload));
      }
    } else if (data.type === 'heist_peer_state' && data.payload) {
      if (data.payload.playerId !== this.localPlayerId) {
        this.heistPeerStateListeners.forEach((cb) => cb(data.payload));
      }
    } else if (data.type === 'room_event' && data.roomCode && data.event) {
      if (this.currentRoom && this.currentRoom.code === data.roomCode) {
        this.dispatchRoomEvent(data.event);
      }
    } else if (data.type === 'chat_broadcast' && data.payload) {
      this.emitChatMessage(data.payload);
    } else if (data.type === 'room_closed' && this.currentRoom?.code === data.code) {
      this.errorListeners.forEach((cb) => cb(data.reason || 'Multiplayer room closed.'));
    }
  }

  private postToBroadcast(data: any) {
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage(data);
      } catch {}
    }
  }

  public async createRoom(params: CreateRoomParams): Promise<{ success: boolean; code?: string; error?: string }> {
    this.resetRoomSessionTrackers();
    await this.connect();

    // 1. Try WebSocket if connected to dedicated Node server
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return new Promise((resolve) => {
        let done = false;
        const handleCreated = (room: RoomPublicState | null) => {
          if (!done && room && room.code) {
            done = true;
            this.listeners.delete(handleCreated);
            this.errorListeners.delete(handleErr);
            this.mirrorRoomToFirestore(room, true);
            this.startPolling(room.code);
            resolve({ success: true, code: room.code });
          }
        };

        const handleErr = () => {
          if (!done) {
            done = true;
            this.listeners.delete(handleCreated);
            this.errorListeners.delete(handleErr);
            this.createRoomFallback(params).then(resolve);
          }
        };

        this.listeners.add(handleCreated);
        this.errorListeners.add(handleErr);

        this.send({
          type: 'create_room',
          payload: params,
        });

        setTimeout(() => {
          if (!done) {
            done = true;
            this.listeners.delete(handleCreated);
            this.errorListeners.delete(handleErr);
            this.createRoomFallback(params).then(resolve);
          }
        }, 1500);
      });
    }

    // 2. Fallback to REST or Serverless Firebase
    return this.createRoomFallback(params);
  }

  private async createRoomFallback(params: CreateRoomParams): Promise<{ success: boolean; code?: string; error?: string }> {
    // A. Try REST endpoint first (dev / preview server)
    try {
      const res = await fetch('/api/rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });

      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, code: data.room.code };
        }
      }
    } catch {}

    // B. Server unavailable: Switch seamlessly to Firebase Serverless Rooms
    return this.createRoomServerless(params);
  }

  private async createRoomServerless(params: CreateRoomParams): Promise<{ success: boolean; code?: string; error?: string }> {
    this.activeMode = 'firebase';
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const playerId = await ensureFirebaseUserForMultiplayer();
    this.localPlayerId = playerId;

    const newRoom: RoomPublicState = {
      code,
      mode: 'f1',
      isPublic: true,
      maxPlayers: 20,
      hostId: playerId,
      circuitId: params.circuitId,
      laps: params.laps,
      botCount: params.botCount,
      botDifficulty: params.botDifficulty,
      hasTeammates: params.hasTeammates,
      status: 'lobby',
      createdAt: Date.now(),
      chat: [
        {
          sender: 'Race Control',
          carNumber: 0,
          teamColor: '#ef4444',
          text: `Paddock room ${code} created. Share code to invite drivers!`,
          timestamp: Date.now(),
        },
      ],
      players: [
        {
          id: playerId,
          name: params.player.name || 'Host Driver',
          carNumber: params.player.carNumber || 1,
          teamId: params.player.teamId || 'redbull',
          teamColor: params.player.teamColor || '#1e41ff',
          accentColor: params.player.accentColor || '#fcd500',
          isHost: true,
          isReady: true,
          gridSlot: 1,
          progress: 0,
          lap: 1,
          speedKmh: 0,
          position: 1,
          finished: false,
        },
      ],
    };

    // 1. Try Firestore
    if (!isFirestoreWriteQuotaPaused()) {
      try {
        await setDoc(doc(db, 'rooms', code), sanitizeForFirestore(newRoom));
        this.currentRoom = newRoom;
        this.subscribeFirestoreRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true, code };
      } catch (err) {
        if (isFirestoreQuotaError(err)) {
          markFirestoreQuotaExhausted();
        } else {
          console.warn('[Multiplayer] Firestore room create failed:', err);
        }
      }
    }

    // 2. Try Realtime Database
    if (rtdb) {
      try {
        await rtdbSet(rtdbRef(rtdb, `rooms/${code}`), newRoom);
        this.currentRoom = newRoom;
        this.subscribeRtdbRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true, code };
      } catch (err) {
        console.warn('[Multiplayer] RTDB room create failed:', err);
      }
    }

    // 3. Fallback: Local & Multi-Tab Broadcast Room
    this.currentRoom = newRoom;
    this.notifyRoom();
    this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
    return { success: true, code };
  }

  public async getPublicRooms(): Promise<RoomPublicState[]> {
    const byCode = new Map<string, RoomPublicState>();

    // 1. Try REST server first
    try {
      const res = await fetch('/api/rooms');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rooms)) {
          for (const r of data.rooms as RoomPublicState[]) {
            if (r?.code) byCode.set(r.code, r);
          }
        }
      }
    } catch {}

    // 2. Merge Firebase Firestore public F1 lobbies
    try {
      const roomsCol = collection(db, 'rooms');
      const q = query(roomsCol, where('status', '==', 'lobby'), limit(25));
      const snap = await getDocs(q);
      const now = Date.now();
      for (const d of snap.docs) {
        const r = d.data() as RoomPublicState;
        if (!r || !r.code || !Array.isArray(r.players) || r.players.length === 0) continue;
        if (r.mode && r.mode !== 'f1') continue;
        if (r.players.length <= 1 && now - (r.createdAt || 0) >= 30 * 60 * 1000) continue;
        if (!byCode.has(r.code)) byCode.set(r.code, r);
      }
    } catch {}

    // 3. Realtime Database rooms fallback
    if (byCode.size === 0 && rtdb) {
      try {
        const snap = await rtdbGet(rtdbRef(rtdb, 'rooms'));
        if (snap.exists()) {
          const val = snap.val();
          for (const r of Object.values(val) as RoomPublicState[]) {
            if (r?.code && (!r.mode || r.mode === 'f1') && r.status === 'lobby' && Array.isArray(r.players) && r.players.length > 0) {
              if (!byCode.has(r.code)) byCode.set(r.code, r);
            }
          }
        }
      } catch {}
    }

    if (this.currentRoom && (!this.currentRoom.mode || this.currentRoom.mode === 'f1') && this.currentRoom.status === 'lobby') {
      if (!byCode.has(this.currentRoom.code)) byCode.set(this.currentRoom.code, this.currentRoom);
    }

    return Array.from(byCode.values()).slice(0, 20);
  }

  public async quickJoinRoom(player: JoinRoomParams['player'] & { circuitId?: string }): Promise<{ success: boolean; code?: string; isNew?: boolean; error?: string }> {
    this.resetRoomSessionTrackers();

    // 1. Try Server quick-join
    try {
      const res = await fetch('/api/rooms/quick-join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          circuitId: player.circuitId || 'bahrain',
          laps: 5,
          botCount: 15,
          botDifficulty: 'pro',
          hasTeammates: true,
          player,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, code: data.room.code, isNew: data.isNew };
        }
      }
    } catch {}

    // 2. Serverless quick-join: look for any open lobby in Firebase or create one
    const publicRooms = await this.getPublicRooms();
    const openRoom = publicRooms.find((r) => r.status === 'lobby' && r.players.length < 20);

    if (openRoom) {
      const joinRes = await this.joinRoom({ code: openRoom.code, player });
      if (joinRes.success) {
        return { success: true, code: openRoom.code, isNew: false };
      }
    }

    const createRes = await this.createRoom({
      circuitId: player.circuitId || 'bahrain',
      laps: 5,
      botCount: 15,
      botDifficulty: 'pro',
      hasTeammates: true,
      player,
    });

    return {
      success: createRes.success,
      code: createRes.code,
      isNew: true,
      error: createRes.error,
    };
  }

  public async joinRoom(params: JoinRoomParams): Promise<{ success: boolean; error?: string }> {
    const cleanCode = String(params.code || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length !== 4) {
      return { success: false, error: 'Please enter a valid 4-character room code.' };
    }

    await this.connect();

    // 1. Try WebSocket if server is active
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return new Promise((resolve) => {
        let done = false;
        const handleJoined = (room: RoomPublicState | null) => {
          if (!done && room && room.code === cleanCode) {
            done = true;
            this.listeners.delete(handleJoined);
            this.errorListeners.delete(handleErr);
            this.startPolling(cleanCode);
            resolve({ success: true });
          }
        };

        const handleErr = () => {
          if (!done) {
            done = true;
            this.listeners.delete(handleJoined);
            this.errorListeners.delete(handleErr);
            this.joinRoomFallback(params).then(resolve);
          }
        };

        this.listeners.add(handleJoined);
        this.errorListeners.add(handleErr);

        this.send({
          type: 'join_room',
          payload: { ...params, code: cleanCode },
        });

        setTimeout(() => {
          if (!done) {
            done = true;
            this.listeners.delete(handleJoined);
            this.errorListeners.delete(handleErr);
            this.joinRoomFallback(params).then(resolve);
          }
        }, 1500);
      });
    }

    return this.joinRoomFallback(params);
  }

  private async joinRoomFallback(params: JoinRoomParams): Promise<{ success: boolean; error?: string }> {
    const cleanCode = String(params.code || '').trim().toUpperCase();

    // A. Try REST endpoint (dev/preview server)
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, code: cleanCode }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.resetRoomSessionTrackers();
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(cleanCode);
          this.bindSocketToCurrentRoom();
          return { success: true };
        }
      }
    } catch {}

    // B. Serverless join via Firebase
    return this.joinRoomServerless(cleanCode, params.player);
  }

  private async joinRoomServerless(
    code: string,
    playerInfo: JoinRoomParams['player']
  ): Promise<{ success: boolean; error?: string }> {
    this.resetRoomSessionTrackers();
    this.activeMode = 'firebase';
    const playerId = await ensureFirebaseUserForMultiplayer();
    this.localPlayerId = playerId;

    // 1. Try Firestore
    try {
      const roomRef = doc(db, 'rooms', code);
      const snap = await getDoc(roomRef);

      if (snap.exists()) {
        const roomData = snap.data() as RoomPublicState;
        if (roomData.mode === 'metro_city') {
          return { success: false, error: `Room ${code} is a Metro City server. Join it from Metro City Multiplayer!` };
        }
        if (roomData.mode === 'heist_arena') {
          return { success: false, error: `Room ${code} is a Combat Arena room. Join it from Combat Arena Online!` };
        }
        if (roomData.status !== 'lobby') {
          return { success: false, error: 'Race in room ' + code + ' has already started.' };
        }

        const existingIdx = roomData.players.findIndex((p) => p.id === playerId);
        const playerEntry: RoomPlayerPublic = {
          id: playerId,
          name: playerInfo.name || 'Driver',
          carNumber: playerInfo.carNumber || 77,
          teamId: playerInfo.teamId || 'ferrari',
          teamColor: playerInfo.teamColor || '#e80020',
          accentColor: playerInfo.accentColor || '#ffffff',
          isHost: existingIdx >= 0 ? roomData.players[existingIdx].isHost : false,
          isReady: true,
          gridSlot: existingIdx >= 0 ? roomData.players[existingIdx].gridSlot : roomData.players.length + 1,
          progress: 0,
          lap: 1,
          speedKmh: 0,
          position: roomData.players.length + 1,
          finished: false,
        };

        const updatedPlayers = existingIdx >= 0
          ? roomData.players.map((p, i) => (i === existingIdx ? playerEntry : p))
          : [...roomData.players, playerEntry];

        const updatedRoom = sanitizeForFirestore({ ...roomData, mode: 'f1' as const, players: updatedPlayers });
        await updateDoc(roomRef, { players: updatedPlayers, mode: 'f1' });

        this.currentRoom = updatedRoom;
        this.subscribeFirestoreRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true };
      }
    } catch (err) {
      console.warn('[Multiplayer] Firestore join fallback:', err);
    }

    // 2. Try Realtime Database
    if (rtdb) {
      try {
        const snap = await rtdbGet(rtdbRef(rtdb, `rooms/${code}`));
        if (snap.exists()) {
          const roomData = snap.val() as RoomPublicState;
          const playerEntry: RoomPlayerPublic = {
            id: playerId,
            name: playerInfo.name || 'Driver',
            carNumber: playerInfo.carNumber || 77,
            teamId: playerInfo.teamId || 'ferrari',
            teamColor: playerInfo.teamColor || '#e80020',
            accentColor: playerInfo.accentColor || '#ffffff',
            isHost: false,
            isReady: true,
            gridSlot: (roomData.players?.length || 0) + 1,
            progress: 0,
            lap: 1,
            speedKmh: 0,
            position: (roomData.players?.length || 0) + 1,
            finished: false,
          };

          const players = [...(roomData.players || []), playerEntry];
          await rtdbUpdate(rtdbRef(rtdb, `rooms/${code}`), { players });

          this.currentRoom = { ...roomData, players };
          this.subscribeRtdbRoom(code);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          return { success: true };
        }
      } catch {}
    }

    return { success: false, error: `Paddock room ${code} not found. Ensure the host has created the lobby.` };
  }

  private subscribeFirestoreRoom(code: string) {
    if (this.firestoreUnsub) {
      this.firestoreUnsub();
      this.firestoreUnsub = null;
    }
    if (this.telemetryUnsub) {
      this.telemetryUnsub();
      this.telemetryUnsub = null;
    }
    if (this.eventsUnsub) {
      this.eventsUnsub();
      this.eventsUnsub = null;
    }

    try {
      const roomRef = doc(db, 'rooms', code);
      const chatListenFloor = Date.now() - 1500;
      this.firestoreUnsub = onSnapshot(
        roomRef,
        (snapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data() as RoomPublicState;
          const prevStatus = this.currentRoom?.status;
          const prevArenaMatch = this.currentRoom?.heistArena?.matchState;
          this.currentRoom = data;
          this.notifyRoom();

          if (Array.isArray(data.chat)) {
            for (const c of data.chat) {
              if (c && (c.timestamp || 0) >= chatListenFloor) {
                this.emitChatMessage(c);
              }
            }
          }

          if (prevStatus === 'lobby' && data.status === 'racing') {
            if (data.mode === 'heist_arena') {
              this.heistMatchStartListeners.forEach((cb) => cb(data));
            } else {
              this.raceStartListeners.forEach((cb) => cb(data));
              this.postToBroadcast({ type: 'race_starting', room: data });
            }
          } else if (
            data.mode === 'heist_arena' &&
            prevArenaMatch !== 'playing' &&
            data.heistArena?.matchState === 'playing'
          ) {
            this.heistMatchStartListeners.forEach((cb) => cb(data));
          }
        },
        (err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        }
      );

      // Realtime listener for peer telemetry (routes to F1, Metro City, or Combat Arena listeners)
      const telemetryCol = collection(db, 'rooms', code, 'telemetry');
      this.telemetryUnsub = onSnapshot(
        telemetryCol,
        (snapshot) => {
          const modeNow = this.currentRoom?.mode || 'f1';
          snapshot.docChanges().forEach((change) => {
            const data = change.doc.data();
            if (!data || !data.playerId || data.playerId === this.localPlayerId) return;
            if (modeNow === 'metro_city') {
              this.metroPeerListeners.forEach((cb) => cb(data as MetroPeerState));
            } else if (modeNow === 'heist_arena') {
              this.heistPeerStateListeners.forEach((cb) => cb(data as HeistPeerTelemetry));
            } else {
              this.telemetryListeners.forEach((cb) => cb(data as any));
            }
          });
        },
        (err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        }
      );

      // Realtime listener for multiplayer events (robbery alerts, payouts, arrests, shoots, hits, eliminations)
      const eventsQuery = query(
        collection(db, 'rooms', code, 'events'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const subscribedAt = Date.now() - 4000;
      this.eventsUnsub = onSnapshot(
        eventsQuery,
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const d = change.doc.data() as any;
            if (!d || !d.type) return;
            if ((d.createdAt || 0) < subscribedAt) return;
            if (d.senderId && d.senderId === this.localPlayerId && d.type === 'heist_peer_shoot') return;
            this.dispatchRoomEvent({
              eventId: d.eventId || change.doc.id,
              type: d.type,
              payload: d.payload,
              targetPlayerId: d.targetPlayerId,
            });
          });
        },
        (err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        }
      );
    } catch {}
  }

  private subscribeRtdbRoom(code: string) {
    if (!rtdb) return;
    try {
      rtdbOnValue(rtdbRef(rtdb, `rooms/${code}`), (snapshot) => {
        if (!snapshot.exists()) return;
        const data = snapshot.val() as RoomPublicState;
        const wasLobby = this.currentRoom?.status === 'lobby';
        this.currentRoom = data;
        this.notifyRoom();

        if (wasLobby && data.status === 'racing') {
          if (data.mode === 'heist_arena') {
            this.heistMatchStartListeners.forEach((cb) => cb(data));
          } else {
            this.raceStartListeners.forEach((cb) => cb(data));
            this.postToBroadcast({ type: 'race_starting', room: data });
          }
        }
      });
    } catch {}
  }

  private startPolling(code: string) {
    if (this.pollInterval) clearInterval(this.pollInterval);
    let consecutive404s = 0;

    this.pollInterval = setInterval(async () => {
      if (!this.currentRoom || this.currentRoom.code !== code) {
        clearInterval(this.pollInterval);
        this.pollInterval = null;
        return;
      }
      if (this.activeMode === 'firebase') return;

      try {
        const res = await fetch(`/api/rooms/${code}`);
        const contentType = res.headers.get('content-type') || '';
        if (res.status === 404) {
          consecutive404s++;
          if (consecutive404s >= 3) {
            try {
              const fbSnap = await getDoc(doc(db, 'rooms', code));
              if (fbSnap.exists()) {
                this.activeMode = 'firebase';
                if (this.pollInterval) {
                  clearInterval(this.pollInterval);
                  this.pollInterval = null;
                }
                this.subscribeFirestoreRoom(code);
                return;
              }
            } catch {}
          }
          return;
        }
        if (res.ok && contentType.includes('application/json')) {
          consecutive404s = 0;
          const data = await res.json();
          if (data.success && data.room) {
            const wasLobby = this.currentRoom.status === 'lobby';
            const prevArenaMatch = this.currentRoom.heistArena?.matchState;
            this.currentRoom = data.room;
            this.notifyRoom();

            if (wasLobby && data.room.status === 'racing') {
              if (data.room.mode === 'heist_arena') {
                this.heistMatchStartListeners.forEach((cb) => cb(data.room));
              } else {
                this.raceStartListeners.forEach((cb) => cb(data.room));
              }
            } else if (
              data.room.mode === 'heist_arena' &&
              prevArenaMatch !== 'playing' &&
              data.room.heistArena?.matchState === 'playing'
            ) {
              this.heistMatchStartListeners.forEach((cb) => cb(data.room));
            }
          }
        }

        // Also pull missed lobby/match events when WS is closed
        if (
          this.currentRoom?.mode === 'heist_arena' &&
          this.localPlayerId &&
          (!this.ws || this.ws.readyState !== WebSocket.OPEN)
        ) {
          const stRes = await fetch(`/api/heist-rooms/${code}/state`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerId: this.localPlayerId, sinceSeq: this.heistLastEventSeq }),
          });
          if (stRes.ok) {
            const st = await stRes.json();
            if (Array.isArray(st.events)) {
              for (const ev of st.events) this.dispatchRoomEvent(ev);
            }
          }
        }
      } catch {}
    }, 750);
  }

  public updateSettings(settings: Partial<RoomPublicState>) {
    this.send({
      type: 'update_settings',
      payload: settings,
    });

    if (this.currentRoom) {
      this.currentRoom = { ...this.currentRoom, ...settings };
      this.notifyRoom();
      this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
      this.mirrorRoomToFirestore(this.currentRoom, true);
    }
  }

  public toggleReady(isReady: boolean) {
    this.send({
      type: 'toggle_ready',
      payload: { isReady },
    });

    if (this.currentRoom && this.localPlayerId) {
      if (this.activeMode === 'server') {
        fetch(`/api/rooms/${this.currentRoom.code}/ready`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: this.localPlayerId, isReady }),
        }).catch(() => {});
      }

      const updatedPlayers = this.currentRoom.players.map((p) =>
        p.id === this.localPlayerId ? { ...p, isReady } : p
      );
      this.currentRoom = { ...this.currentRoom, players: updatedPlayers };
      this.notifyRoom();
      this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });

      if (!isFirestoreWriteQuotaPaused()) {
        updateDoc(doc(db, 'rooms', this.currentRoom.code), sanitizeForFirestore({ players: updatedPlayers })).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }
    }
  }

  public startRace() {
    this.send({ type: 'start_race' });

    if (this.currentRoom && this.localPlayerId && this.activeMode === 'server') {
      fetch(`/api/rooms/${this.currentRoom.code}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId }),
      }).catch(() => {});
    }

    if (this.currentRoom) {
      this.currentRoom = { ...this.currentRoom, status: 'racing' };
      this.notifyRoom();
      this.raceStartListeners.forEach((cb) => cb(this.currentRoom!));
      this.postToBroadcast({ type: 'race_starting', room: this.currentRoom });

      if (!isFirestoreWriteQuotaPaused()) {
        updateDoc(doc(db, 'rooms', this.currentRoom.code), { status: 'racing' }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }
      if (rtdb) {
        try {
          rtdbUpdate(rtdbRef(rtdb, `rooms/${this.currentRoom.code}`), { status: 'racing' });
        } catch {}
      }
    }
  }

  public sendTelemetry(telemetry: {
    progress: number;
    lap: number;
    speedKmh: number;
    lateralOffset: number;
    position: number;
    x?: number;
    y?: number;
    z?: number;
    heading?: number;
  }) {
    // 1. Send via WebSocket if server connected
    this.send({
      type: 'telemetry',
      payload: telemetry,
    });

    if (this.localPlayerId && this.currentRoom) {
      const payload = sanitizeForFirestore({
        playerId: this.localPlayerId,
        ...telemetry,
        updatedAt: Date.now(),
      });

      // 2. BroadcastChannel for zero-latency 60fps local sync across tabs
      this.postToBroadcast({ type: 'peer_telemetry', payload });

      // 3. Network telemetry throttled to 75ms for server, 450ms for Firestore
      const now = Date.now();
      if (now - this.lastTelemetryPost > 75) {
        this.lastTelemetryPost = now;

        if (this.activeMode === 'server') {
          fetch(`/api/rooms/${this.currentRoom.code}/telemetry`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerId: this.localPlayerId, ...telemetry }),
          })
            .then((r) => r.json())
            .then((data) => {
              if (data.peers && Array.isArray(data.peers)) {
                data.peers.forEach((peer: any) => {
                  this.telemetryListeners.forEach((cb) => cb(peer));
                });
              }
            })
            .catch(() => {});
        } else if (!isFirestoreWriteQuotaPaused() && now - this.lastFirestoreTelemetryPost >= 450) {
          this.lastFirestoreTelemetryPost = now;
          setDoc(doc(db, 'rooms', this.currentRoom.code, 'telemetry', this.localPlayerId), payload).catch((err) => {
            if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
          });
        }
      }
    }
  }

  public sendFinish(finishTime: number) {
    this.send({
      type: 'player_finished',
      payload: { finishTime },
    });
  }

  public sendChat(text: string) {
    if (!text.trim() || !this.currentRoom) return;
    const code = this.currentRoom.code;
    const localPlayer = this.currentRoom.players.find((p) => p.id === this.localPlayerId);
    const newMsg: ChatMessage = {
      sender: localPlayer?.name || 'Driver',
      carNumber: localPlayer?.carNumber || 1,
      teamColor: localPlayer?.teamColor || '#ffffff',
      text: text.trim(),
      timestamp: Date.now(),
      role: localPlayer?.role,
    };

    const wsOpen = Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
    if (wsOpen) {
      this.send({
        type: 'chat_message',
        payload: { text: newMsg.text },
      });
    } else if (this.activeMode === 'server' && this.localPlayerId) {
      fetch(`/api/rooms/${code}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, text: newMsg.text }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.message) {
            this.emitChatMessage(data.message);
            this.postToBroadcast({ type: 'chat_broadcast', payload: data.message });
          } else {
            this.emitChatMessage(newMsg);
            this.postToBroadcast({ type: 'chat_broadcast', payload: newMsg });
          }
        })
        .catch(() => {
          this.emitChatMessage(newMsg);
          this.postToBroadcast({ type: 'chat_broadcast', payload: newMsg });
        });
    } else {
      this.emitChatMessage(newMsg);
      this.postToBroadcast({ type: 'chat_broadcast', payload: newMsg });
    }

    if (!isFirestoreWriteQuotaPaused()) {
      const roomRef = doc(db, 'rooms', code);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data() as RoomPublicState;
        const updatedChat = [...(data.chat || []).slice(-35), sanitizeForFirestore(newMsg)];
        tx.update(roomRef, { chat: updatedChat, updatedAt: Date.now() });
      }).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public closeRoom(reason: string = 'Multiplayer room closed.') {
    if (this.currentRoom) {
      const code = this.currentRoom.code;
      const pid = this.localPlayerId;
      fetch(`/api/rooms/${code}/close`, { method: 'POST' }).catch(() => {});
      if (pid) {
        fetch(`/api/rooms/${code}/leave`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: pid }),
        }).catch(() => {});
      }

      if (!isFirestoreWriteQuotaPaused()) {
        updateDoc(doc(db, 'rooms', code), { status: 'finished', updatedAt: Date.now() }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
        if (pid) {
          deleteDoc(doc(db, 'rooms', code, 'telemetry', pid)).catch(() => {});
        }
      }

      this.postToBroadcast({ type: 'room_closed', code, reason });
      this.errorListeners.forEach((cb) => cb(reason));
    }

    this.resetRoomSessionTrackers();
    this.send({ type: 'leave_room' });
    this.currentRoom = null;
    this.localPlayerId = null;
    this.notifyRoom();
  }

  public leaveRoom() {
    if (this.currentRoom && this.localPlayerId) {
      const code = this.currentRoom.code;
      const pid = this.localPlayerId;
      const modeNow = this.currentRoom.mode || 'f1';
      const isHost = this.isHost();

      if (isHost && modeNow === 'f1') {
        this.closeRoom('Room closed because the host left.');
        return;
      }

      fetch(`/api/rooms/${code}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid }),
      }).catch(() => {});

      if (!isFirestoreWriteQuotaPaused()) {
        const roomRef = doc(db, 'rooms', code);
        runTransaction(db, async (tx) => {
          const snap = await tx.get(roomRef);
          if (!snap.exists()) return;
          const r = snap.data() as RoomPublicState;
          let remaining = (r.players || []).filter((p) => p.id !== pid);
          let nextHostId = r.hostId;
          if (r.hostId === pid && remaining.length > 0) {
            nextHostId = remaining[0].id;
            remaining = remaining.map((p, idx) => ({ ...p, isHost: idx === 0 }));
          }
          const nextStatus = remaining.length === 0 ? 'finished' : r.status;
          tx.update(
            roomRef,
            sanitizeForFirestore({
              players: remaining,
              hostId: nextHostId,
              status: nextStatus,
              updatedAt: Date.now(),
            })
          );
        }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
        deleteDoc(doc(db, 'rooms', code, 'telemetry', pid)).catch(() => {});
        if (modeNow === 'metro_city') {
          this.publishFirestoreEvent(code, 'metro_peer_left', { playerId: pid });
        } else if (modeNow === 'heist_arena') {
          this.publishFirestoreEvent(code, 'heist_peer_left', { playerId: pid });
        }
      }
    }

    this.resetRoomSessionTrackers();
    this.send({ type: 'leave_room' });
    this.currentRoom = null;
    this.localPlayerId = null;
    this.notifyRoom();
  }

  // =========================================================================
  // METRO CITY MULTIPLAYER CLIENT METHODS (Host / Browse / Join / Cops & Robbers)
  // =========================================================================
  public async hostMetroServer(
    params: CreateMetroServerParams
  ): Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }> {
    this.resetRoomSessionTrackers();
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code && room.mode === 'metro_city') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            this.mirrorRoomToFirestore(room, true);
            this.startPolling(room.code);
            resolve({ success: true, code: room.code, room });
          }
        };
        const onErr = (err: string) => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: err });
          }
        };
        this.listeners.add(onRoom);
        this.errorListeners.add(onErr);
        this.send({ type: 'metro_create_server', payload: params });
        setTimeout(() => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: 'timeout' });
          }
        }, 1600);
      });
      if (wsRes.success) return wsRes;
    }

    try {
      const res = await fetch('/api/metro-rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, code: data.room.code, room: data.room };
        }
      }
    } catch {}

    // Serverless Firebase Fallback (works across devices even when Express/WS backend is unreachable)
    return this.hostMetroServerServerless(params);
  }

  private async hostMetroServerServerless(
    params: CreateMetroServerParams
  ): Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }> {
    this.activeMode = 'firebase';
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const playerId = await ensureFirebaseUserForMultiplayer();
    this.localPlayerId = playerId;

    const now = Date.now();
    const p = params.player || ({} as CreateMetroServerParams['player']);
    const hostName = String(p.name || 'Street Driver').trim().slice(0, 24) || 'Street Driver';
    const startingRole: MetroRole = p.role === 'cop' ? 'cop' : 'civilian';
    const metroStyle: MetroServerStyle =
      params.metroStyle === 'cops_and_robbers'
        ? 'cops_and_robbers'
        : params.metroStyle === 'regular'
        ? 'regular'
        : params.aiPoliceEnabled === false
        ? 'cops_and_robbers'
        : 'regular';
    const serverName =
      String(params.serverName || '').trim().slice(0, 48) ||
      (metroStyle === 'regular' ? `${hostName}'s Metro City` : `${hostName}'s Cops & Robbers`);
    const maxPlayers = Math.max(2, Math.min(20, Number(params.maxPlayers ?? 16)));
    const aiPoliceEnabled =
      typeof params.aiPoliceEnabled === 'boolean' ? params.aiPoliceEnabled : metroStyle === 'regular';

    const spawnX = startingRole === 'cop' ? 1295 : Number(p.x ?? -332);
    const spawnZ = startingRole === 'cop' ? -224 : Number(p.z ?? 670);

    const hostPlayer: RoomPlayerPublic = {
      id: playerId,
      name: hostName,
      carNumber: 1,
      teamId: 'metro_city',
      teamColor: startingRole === 'cop' ? '#38bdf8' : String(p.bodyColorHex || '#ef4444'),
      accentColor: '#ffffff',
      isHost: true,
      isReady: true,
      gridSlot: 1,
      progress: 0,
      lap: 1,
      speedKmh: 0,
      position: 1,
      finished: false,
      role: startingRole,
      streetCarId: String(p.streetCarId || 'honda_civic_type_r').slice(0, 64),
      trimId: p.trimId ? String(p.trimId).slice(0, 64) : undefined,
      bodyColorHex: String(p.bodyColorHex || '#ef4444').slice(0, 24),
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

    const newRoom: RoomPublicState = sanitizeForFirestore({
      code,
      mode: 'metro_city',
      metroStyle,
      serverName,
      isPublic: params.isPublic !== false,
      maxPlayers,
      aiPoliceEnabled,
      hostId: playerId,
      circuitId: 'city_driving_metro',
      laps: 99,
      botCount: 0,
      botDifficulty: 'pro',
      hasTeammates: false,
      status: 'racing',
      createdAt: now,
      chat: [
        {
          sender: 'Metro Dispatch',
          carNumber: 911,
          teamColor: '#38bdf8',
          text:
            metroStyle === 'regular'
              ? `Server "${serverName}" (#${code}) is live in Regular Metro City mode!`
              : `Server "${serverName}" (#${code}) is live in Cops & Robbers mode!`,
          timestamp: now,
          isSystem: true,
        },
      ],
      players: [hostPlayer],
    });

    if (!isFirestoreWriteQuotaPaused()) {
      try {
        await setDoc(doc(db, 'rooms', code), sanitizeForFirestore({ ...newRoom, updatedAt: now }));
        this.currentRoom = newRoom;
        this.subscribeFirestoreRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true, code, room: newRoom };
      } catch (err) {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      }
    }

    if (rtdb) {
      try {
        await rtdbSet(rtdbRef(rtdb, `rooms/${code}`), newRoom);
        this.currentRoom = newRoom;
        this.subscribeRtdbRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true, code, room: newRoom };
      } catch {}
    }

    this.currentRoom = newRoom;
    this.notifyRoom();
    this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
    return { success: true, code, room: newRoom };
  }

  public async listMetroServers(): Promise<RoomPublicState[]> {
    const byCode = new Map<string, RoomPublicState>();

    // 1. Express Server Metro City list
    try {
      const res = await fetch('/api/metro-rooms');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rooms)) {
          for (const r of data.rooms as RoomPublicState[]) {
            if (r?.code) byCode.set(r.code, r);
          }
        }
      }
    } catch {}

    // 2. Firebase Firestore Metro City registry
    try {
      const q = query(collection(db, 'rooms'), where('mode', '==', 'metro_city'), limit(25));
      const snap = await getDocs(q);
      const now = Date.now();
      for (const d of snap.docs) {
        const r = d.data() as RoomPublicState;
        if (!r || !r.code || r.isPublic === false || r.status === 'finished') continue;
        if (!Array.isArray(r.players) || r.players.length === 0) continue;
        if (r.players.length <= 1 && now - (r.createdAt || 0) >= 30 * 60 * 1000) continue;
        if (!byCode.has(r.code)) byCode.set(r.code, r);
      }
    } catch {}

    // 3. RTDB fallback
    if (byCode.size === 0 && rtdb) {
      try {
        const snap = await rtdbGet(rtdbRef(rtdb, 'rooms'));
        if (snap.exists()) {
          const val = snap.val();
          for (const r of Object.values(val) as RoomPublicState[]) {
            if (
              r?.code &&
              r.mode === 'metro_city' &&
              r.isPublic !== false &&
              r.status !== 'finished' &&
              Array.isArray(r.players) &&
              r.players.length > 0
            ) {
              if (!byCode.has(r.code)) byCode.set(r.code, r);
            }
          }
        }
      } catch {}
    }

    if (
      this.currentRoom &&
      this.currentRoom.mode === 'metro_city' &&
      this.currentRoom.isPublic !== false &&
      this.currentRoom.status !== 'finished'
    ) {
      if (!byCode.has(this.currentRoom.code)) byCode.set(this.currentRoom.code, this.currentRoom);
    }

    return Array.from(byCode.values()).slice(0, 25);
  }

  public async joinMetroServer(
    params: JoinMetroServerParams
  ): Promise<{ success: boolean; room?: RoomPublicState; error?: string }> {
    const cleanCode = String(params.code || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length !== 4) {
      return { success: false, error: 'Please enter a valid 4-digit Metro City server code.' };
    }

    this.resetRoomSessionTrackers();
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code === cleanCode && room.mode === 'metro_city') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            this.mirrorRoomToFirestore(room, true);
            this.startPolling(cleanCode);
            resolve({ success: true, room });
          }
        };
        const onErr = (err: string) => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: err });
          }
        };
        this.listeners.add(onRoom);
        this.errorListeners.add(onErr);
        this.send({ type: 'metro_join_server', payload: { ...params, code: cleanCode } });
        setTimeout(() => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: 'timeout' });
          }
        }, 1600);
      });
      if (wsRes.success) return wsRes;
      if (wsRes.error && wsRes.error !== 'timeout' && !wsRes.error.toLowerCase().includes('not found')) {
        return wsRes;
      }
    }

    try {
      const res = await fetch('/api/metro-rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, code: cleanCode }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(cleanCode);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room };
        }
        if (res.status !== 404 && data?.error && !String(data.error).toLowerCase().includes('not found')) {
          return { success: false, error: data.error };
        }
      }
    } catch {}

    // Serverless Firebase join fallback
    return this.joinMetroServerServerless(cleanCode, params.player);
  }

  private async joinMetroServerServerless(
    code: string,
    playerInfo: JoinMetroServerParams['player']
  ): Promise<{ success: boolean; room?: RoomPublicState; error?: string }> {
    this.activeMode = 'firebase';
    const playerId = await ensureFirebaseUserForMultiplayer();
    this.localPlayerId = playerId;

    try {
      const roomRef = doc(db, 'rooms', code);
      const updatedRoom = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) {
          throw new Error(`Metro City server #${code} was not found or has closed.`);
        }
        const roomData = snap.data() as RoomPublicState;
        if (roomData.mode !== 'metro_city' || roomData.status === 'finished') {
          throw new Error(`Metro City server #${code} was not found or has closed.`);
        }
        const maxPlayers = roomData.maxPlayers || 16;
        const existingIdx = (roomData.players || []).findIndex((p) => p.id === playerId);
        if (existingIdx < 0 && (roomData.players || []).length >= maxPlayers) {
          throw new Error(`Server "${roomData.serverName || code}" is full (${roomData.players.length}/${maxPlayers}).`);
        }

        const now = Date.now();
        const playerName = String(playerInfo?.name || 'Street Driver').trim().slice(0, 24) || 'Street Driver';
        const startingRole: MetroRole = playerInfo?.role === 'cop' ? 'cop' : 'civilian';
        const spawnX = startingRole === 'cop' ? 1295 : Number(playerInfo?.x ?? -332);
        const spawnZ = startingRole === 'cop' ? -224 : Number(playerInfo?.z ?? 670);

        const prevPlayer = existingIdx >= 0 ? roomData.players[existingIdx] : null;
        const newPlayer: RoomPlayerPublic = sanitizeForFirestore({
          id: playerId,
          name: playerName,
          carNumber: prevPlayer?.carNumber ?? (roomData.players.length + 1),
          teamId: 'metro_city',
          teamColor: startingRole === 'cop' ? '#38bdf8' : String(playerInfo?.bodyColorHex || '#10b981'),
          accentColor: '#ffffff',
          isHost: prevPlayer?.isHost ?? false,
          isReady: true,
          gridSlot: prevPlayer?.gridSlot ?? (roomData.players.length + 1),
          progress: 0,
          lap: 1,
          speedKmh: 0,
          position: roomData.players.length + 1,
          finished: false,
          role: startingRole,
          streetCarId: String(playerInfo?.streetCarId || 'honda_civic_type_r').slice(0, 64),
          trimId: playerInfo?.trimId ? String(playerInfo.trimId).slice(0, 64) : undefined,
          bodyColorHex: String(playerInfo?.bodyColorHex || '#10b981').slice(0, 24),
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
          arrestsCount: prevPlayer?.arrestsCount ?? 0,
        });

        const updatedPlayers =
          existingIdx >= 0
            ? roomData.players.map((p, idx) => (idx === existingIdx ? newPlayer : p))
            : [...roomData.players, newPlayer];

        const joinMsg: ChatMessage = {
          sender: 'Metro Dispatch',
          carNumber: 911,
          teamColor: startingRole === 'cop' ? '#38bdf8' : '#10b981',
          text: `${playerName} joined as ${startingRole === 'cop' ? 'MCPD Officer' : 'Street Driver'}.`,
          timestamp: now,
          isSystem: true,
        };
        const updatedChat = [...(roomData.chat || []).slice(-35), joinMsg];
        const nextRoom: RoomPublicState = sanitizeForFirestore({
          ...roomData,
          players: updatedPlayers,
          chat: updatedChat,
        });
        tx.set(roomRef, sanitizeForFirestore({ ...nextRoom, updatedAt: now }), { merge: true });
        return nextRoom;
      });

      this.currentRoom = updatedRoom;
      this.subscribeFirestoreRoom(code);
      this.notifyRoom();
      this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
      return { success: true, room: updatedRoom };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      return {
        success: false,
        error: err?.message || `Could not connect to Metro City server #${code}.`,
      };
    }
  }

  public async quickJoinMetroServer(
    params: Omit<JoinMetroServerParams, 'code'> & {
      serverName?: string;
      metroStyle?: MetroServerStyle;
      maxPlayers?: number;
      aiPoliceEnabled?: boolean;
    }
  ): Promise<{ success: boolean; room?: RoomPublicState; isNew?: boolean; error?: string }> {
    this.resetRoomSessionTrackers();
    await this.connect();

    try {
      const res = await fetch('/api/metro-rooms/quick-join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room, isNew: Boolean(data.isNew) };
        }
      }
    } catch {}

    // Serverless Firebase quick-join
    const servers = await this.listMetroServers();
    const desiredStyle = params.metroStyle || 'regular';
    const openServer =
      servers.find(
        (s) =>
          (s.metroStyle || 'regular') === desiredStyle &&
          (s.players?.length || 0) < (s.maxPlayers || 16)
      ) || servers.find((s) => (s.players?.length || 0) < (s.maxPlayers || 16));

    if (openServer) {
      const joined = await this.joinMetroServer({
        code: openServer.code,
        player: params.player,
      });
      if (joined.success && joined.room) {
        return { success: true, room: joined.room, isNew: false };
      }
    }

    const hosted = await this.hostMetroServer({
      serverName:
        params.serverName ||
        (desiredStyle === 'regular' ? 'Metro City Public' : 'Cops & Robbers Public'),
      metroStyle: desiredStyle,
      isPublic: true,
      maxPlayers: params.maxPlayers || 16,
      aiPoliceEnabled:
        typeof params.aiPoliceEnabled === 'boolean'
          ? params.aiPoliceEnabled
          : desiredStyle === 'regular',
      player: params.player,
    });
    return {
      success: hosted.success,
      room: hosted.room,
      isNew: true,
      error: hosted.error,
    };
  }

  private bindSocketToCurrentRoom() {
    if (this.currentRoom && this.localPlayerId && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({
        type: 'rebind_player',
        payload: {
          code: this.currentRoom.code,
          playerId: this.localPlayerId,
        },
      });
    }
  }

  public sendMetroPlayerState(state: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speedKmh: number;
    streetCarId: string;
    trimId?: string;
    bodyColorHex: string;
    isPoliceOnDuty: boolean;
    sirenActive: boolean;
    wantedStars: number;
  }) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    const now = Date.now();
    if (now - this.lastMetroTelemetryPost < 45) return;
    this.lastMetroTelemetryPost = now;

    const code = this.currentRoom.code;
    const localPlayer = this.currentRoom.players.find((p) => p.id === this.localPlayerId);
    const effectiveRole: MetroRole =
      state.isPoliceOnDuty && !(localPlayer?.isRobbingBank || (localPlayer?.carryingLoot || 0) > 0)
        ? 'cop'
        : localPlayer?.isRobbingBank || (localPlayer?.carryingLoot || 0) > 0 || state.wantedStars >= 3
        ? 'robber'
        : 'civilian';

    const packet: MetroPeerState = sanitizeForFirestore({
      playerId: this.localPlayerId,
      name: localPlayer?.name || 'Street Driver',
      role: effectiveRole,
      streetCarId: state.streetCarId,
      trimId: state.trimId,
      bodyColorHex: state.bodyColorHex,
      x: state.x,
      y: state.y,
      z: state.z,
      heading: state.heading,
      speedKmh: state.speedKmh,
      isPoliceOnDuty: state.isPoliceOnDuty && effectiveRole === 'cop',
      sirenActive: state.sirenActive,
      isRobbingBank: Boolean(localPlayer?.isRobbingBank),
      robberyTargetId: localPlayer?.robberyTargetId,
      robberyTargetName: localPlayer?.robberyTargetName,
      robberyX: localPlayer?.robberyX,
      robberyZ: localPlayer?.robberyZ,
      robberyPotentialCash: localPlayer?.robberyPotentialCash || 0,
      carryingLoot: localPlayer?.carryingLoot || 0,
      wantedStars: Math.max(
        localPlayer?.isRobbingBank || (localPlayer?.carryingLoot || 0) > 0 ? 5 : 0,
        Math.min(5, Math.round(state.wantedStars || 0))
      ),
      isArrested: Boolean(
        localPlayer?.isArrested && localPlayer?.arrestedUntil && localPlayer.arrestedUntil > now
      ),
      jailRemainingSec:
        localPlayer?.isArrested && localPlayer?.arrestedUntil && localPlayer.arrestedUntil > now
          ? Math.ceil((localPlayer.arrestedUntil - now) / 1000)
          : 0,
      crewId: localPlayer?.crewId,
      crewName: localPlayer?.crewName,
    });

    this.send({
      type: 'metro_player_state',
      payload: {
        code,
        playerId: this.localPlayerId,
        ...state,
      },
    });
    this.postToBroadcast({ type: 'metro_peer_state', payload: packet });

    if (this.activeMode === 'server') {
      const restIntervalMs = this.ws && this.ws.readyState === WebSocket.OPEN ? 600 : 120;
      if (now - this.lastMetroRestPoll >= restIntervalMs) {
        this.lastMetroRestPoll = now;
        fetch(`/api/metro-rooms/${code}/telemetry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: this.localPlayerId,
            sinceSeq: this.metroLastEventSeq,
            ...state,
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data?.peers && Array.isArray(data.peers)) {
              data.peers.forEach((peer: MetroPeerState) => {
                this.metroPeerListeners.forEach((cb) => cb(peer));
              });
            }
            if (data?.events && Array.isArray(data.events)) {
              for (const ev of data.events) {
                this.dispatchRoomEvent(ev);
              }
            }
          })
          .catch(() => {});
      }
    } else if (!isFirestoreWriteQuotaPaused() && now - this.lastFirestoreMetroTelemetryPost >= 250) {
      this.lastFirestoreMetroTelemetryPost = now;
      setDoc(
        doc(db, 'rooms', code, 'telemetry', this.localPlayerId),
        sanitizeForFirestore({ ...packet, updatedAt: now })
      ).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public async setMetroRole(role: 'cop' | 'civilian'): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) {
      return { success: false, error: 'Not in a Metro City server' };
    }
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_set_role',
      payload: { code, playerId: pid, role },
    });

    if (this.activeMode === 'server') {
      try {
        const res = await fetch(`/api/metro-rooms/${code}/role`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: pid, role }),
        });
        const data = await res.json();
        if (!res.ok) return { success: false, error: data?.error || 'Could not switch role' };
        if (data.room) {
          this.currentRoom = data.room;
          this.mirrorRoomToFirestore(data.room);
          this.notifyRoom();
        }
        return { success: true };
      } catch {
        return { success: true };
      }
    }

    // Serverless Firebase role update
    try {
      const updatedRoom = await runTransaction(db, async (tx) => {
        const roomRef = doc(db, 'rooms', code);
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return null;
        const r = snap.data() as RoomPublicState;
        const target = r.players.find((p) => p.id === pid);
        if (!target) return null;
        if (role === 'cop' && (target.isRobbingBank || (target.carryingLoot || 0) > 0 || (target.wantedStars || 0) > 0)) {
          throw new Error('Clear your wanted level or finish fleeing before clocking in as MCPD.');
        }
        const updatedPlayers = r.players.map((p) =>
          p.id === pid
            ? {
                ...p,
                role,
                isPoliceOnDuty: role === 'cop',
                sirenActive: false,
                teamColor: role === 'cop' ? '#38bdf8' : p.bodyColorHex || '#10b981',
                crewId: role === 'cop' ? undefined : p.crewId,
                crewName: role === 'cop' ? undefined : p.crewName,
              }
            : p
        );
        const nextRoom = sanitizeForFirestore({ ...r, players: updatedPlayers });
        tx.update(roomRef, { players: nextRoom.players, updatedAt: Date.now() });
        return nextRoom;
      });
      if (updatedRoom) {
        this.currentRoom = updatedRoom;
        this.notifyRoom();
      }
      return { success: true };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      return { success: false, error: err?.message || 'Could not switch role' };
    }
  }

  public notifyMetroRobberyStart(info: {
    targetId: string;
    targetName: string;
    category: string;
    x: number;
    z: number;
    potentialCash: number;
  }) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_robbery_start',
      payload: { code, playerId: pid, ...info },
    });

    if (this.activeMode === 'server') {
      fetch(`/api/metro-rooms/${code}/robbery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, action: 'start', ...info }),
      }).catch(() => {});
      return;
    }

    const now = Date.now();
    const localPlayer = this.currentRoom.players.find((p) => p.id === pid);
    if (!localPlayer || localPlayer.isPoliceOnDuty || localPlayer.role === 'cop') return;
    const crewMembers = localPlayer.crewId
      ? this.currentRoom.players.filter((p) => p.crewId === localPlayer.crewId)
      : [];

    const alertPayload: MetroRobberyAlert = sanitizeForFirestore({
      robberId: pid,
      robberName: localPlayer.name || 'Robber',
      crewId: localPlayer.crewId,
      crewName: localPlayer.crewName,
      crewSize: Math.max(1, crewMembers.length),
      targetId: info.targetId,
      targetName: info.targetName,
      category: info.category || 'BANK',
      x: info.x,
      z: info.z,
      potentialCash: Math.max(1000, Math.round(info.potentialCash || 25000)),
      startedAt: now,
    });

    this.publishFirestoreEvent(code, 'metro_robbery_alert', alertPayload);
    this.postToBroadcast({
      type: 'room_event',
      roomCode: code,
      event: { eventId: `alert_${pid}_${now}`, type: 'metro_robbery_alert', payload: alertPayload },
    });

    if (!isFirestoreWriteQuotaPaused()) {
      const roomRef = doc(db, 'rooms', code);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const r = snap.data() as RoomPublicState;
        const players = r.players.map((p) =>
          p.id === pid
            ? sanitizeForFirestore({
                ...p,
                isRobbingBank: true,
                role: 'robber' as MetroRole,
                wantedStars: 5,
                robberyTargetId: info.targetId,
                robberyTargetName: info.targetName,
                robberyX: info.x,
                robberyZ: info.z,
                robberyPotentialCash: Math.max(1000, Math.round(info.potentialCash || 25000)),
              })
            : p
        );
        tx.update(roomRef, { players, updatedAt: now });
      }).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public notifyMetroRobberyComplete(lootAmount: number) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_robbery_complete',
      payload: { code, playerId: pid, lootAmount },
    });

    if (this.activeMode === 'server') {
      fetch(`/api/metro-rooms/${code}/robbery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, action: 'complete', lootAmount }),
      }).catch(() => {});
      return;
    }

    if (!isFirestoreWriteQuotaPaused()) {
      const roomRef = doc(db, 'rooms', code);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const r = snap.data() as RoomPublicState;
        const players = r.players.map((p) =>
          p.id === pid
            ? sanitizeForFirestore({
                ...p,
                isRobbingBank: false,
                carryingLoot: (p.carryingLoot || 0) + Math.max(0, Math.round(lootAmount || p.robberyPotentialCash || 25000)),
                wantedStars: 5,
                role: 'robber' as MetroRole,
              })
            : p
        );
        tx.update(roomRef, { players, updatedAt: Date.now() });
      }).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public notifyMetroRobberyAbort() {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_robbery_abort',
      payload: { code, playerId: pid },
    });

    if (this.activeMode === 'server') {
      fetch(`/api/metro-rooms/${code}/robbery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, action: 'abort' }),
      }).catch(() => {});
      return;
    }

    if (!isFirestoreWriteQuotaPaused()) {
      const roomRef = doc(db, 'rooms', code);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const r = snap.data() as RoomPublicState;
        const players = r.players.map((p) =>
          p.id === pid
            ? sanitizeForFirestore({
                ...p,
                isRobbingBank: false,
                wantedStars: Math.max(p.wantedStars || 0, 3),
                role: 'robber' as MetroRole,
              })
            : p
        );
        tx.update(roomRef, { players, updatedAt: Date.now() });
      }).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public notifyMetroRobberyLaundered(lootAmount?: number, targetName?: string) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_robbery_laundered',
      payload: { code, playerId: pid, lootAmount, targetName },
    });

    if (this.activeMode === 'server') {
      fetch(`/api/metro-rooms/${code}/robbery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: pid,
          action: 'laundered',
          lootAmount,
          targetName,
        }),
      }).catch(() => {});
      return;
    }

    // Serverless Firebase crew-split launder
    const now = Date.now();
    const roomRef = doc(db, 'rooms', code);
    runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;
      const r = snap.data() as RoomPublicState;
      const player = r.players.find((p) => p.id === pid);
      if (!player) return null;

      const serverTracked = Math.max(player.carryingLoot || 0, player.robberyPotentialCash || 0);
      const clientReported =
        typeof lootAmount === 'number' && Number.isFinite(lootAmount)
          ? Math.max(0, Math.min(500000, Math.round(lootAmount)))
          : 0;
      const totalBanked = Math.max(serverTracked, clientReported);
      const finalTarget = String(targetName || player.robberyTargetName || 'Metro City Heist').slice(0, 64);

      let recipients = [player];
      if (player.crewId) {
        const crewMates = r.players.filter(
          (m) =>
            m.crewId === player.crewId &&
            (m.id === player.id ||
              (!m.isPoliceOnDuty && m.role !== 'cop' && !(m.isArrested && m.arrestedUntil && m.arrestedUntil > now)))
        );
        if (crewMates.length > 0) recipients = crewMates;
      }
      const recipientIds = new Set(recipients.map((m) => m.id));
      const splitCount = Math.max(1, recipients.length);
      const shareAmount = totalBanked > 0 ? Math.max(1, Math.round(totalBanked / splitCount)) : 0;

      const updatedPlayers = r.players.map((p) =>
        recipientIds.has(p.id)
          ? sanitizeForFirestore({
              ...p,
              isRobbingBank: false,
              carryingLoot: 0,
              wantedStars: 0,
              robberyTargetId: undefined,
              robberyTargetName: undefined,
              robberyPotentialCash: 0,
              role: (p.isPoliceOnDuty ? 'cop' : 'civilian') as MetroRole,
            })
          : p
      );

      let updatedChat = r.chat || [];
      let payoutPayload: MetroHeistPayoutEvent | null = null;
      if (totalBanked > 0) {
        payoutPayload = {
          payoutId: `pay_${now}_${Math.random().toString(36).slice(2, 6)}`,
          earnerId: player.id,
          earnerName: player.name,
          crewId: player.crewId || null,
          crewName: player.crewName || null,
          targetName: finalTarget,
          totalBanked,
          splitCount,
          shareAmount,
          isCrewSplit: splitCount > 1,
          recipientIds: recipients.map((m) => m.id),
          recipientNames: recipients.map((m) => m.name),
          timestamp: now,
        };
        updatedChat = [
          ...updatedChat.slice(-35),
          {
            sender: splitCount > 1 ? 'Crew Payout' : 'Metro Dispatch',
            carNumber: 1,
            teamColor: '#10b981',
            text:
              splitCount > 1
                ? `💰 ${player.crewName || 'Heist Crew'} escaped ${finalTarget}! $${totalBanked.toLocaleString()} split ${splitCount} ways → $${shareAmount.toLocaleString()} each!`
                : `💨 ${player.name} escaped with $${totalBanked.toLocaleString()} from ${finalTarget}!`,
            timestamp: now,
            isSystem: true,
          },
        ];
      }

      tx.update(
        roomRef,
        sanitizeForFirestore({
          players: updatedPlayers,
          chat: updatedChat,
          updatedAt: now,
        })
      );
      return payoutPayload;
    })
      .then((payoutPayload) => {
        if (payoutPayload) {
          this.dispatchRoomEvent({
            eventId: payoutPayload.payoutId,
            type: 'metro_heist_payout',
            payload: payoutPayload,
          });
          this.publishFirestoreEvent(code, 'metro_heist_payout', payoutPayload);
          this.postToBroadcast({
            type: 'room_event',
            roomCode: code,
            event: { eventId: payoutPayload.payoutId, type: 'metro_heist_payout', payload: payoutPayload },
          });
        }
      })
      .catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
  }

  public async crewAction(
    action: 'create' | 'join' | 'leave',
    opts?: { crewId?: string; crewName?: string; targetPlayerId?: string }
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) {
      return { success: false, error: 'Not connected to a Metro City server.' };
    }
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_crew_action',
      payload: { code, playerId: pid, action, ...opts },
    });

    if (this.activeMode === 'server') {
      try {
        const res = await fetch(`/api/metro-rooms/${code}/crew`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: pid, action, ...opts }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          return { success: false, error: data?.error || 'Could not update crew.' };
        }
        if (data.room) {
          this.currentRoom = data.room;
          this.mirrorRoomToFirestore(data.room);
          this.notifyRoom();
        }
        return { success: true };
      } catch {
        return { success: true };
      }
    }

    // Serverless Firebase Crew management
    try {
      const updatedRoom = await runTransaction(db, async (tx) => {
        const roomRef = doc(db, 'rooms', code);
        const snap = await tx.get(roomRef);
        if (!snap.exists()) throw new Error('Metro City server not found.');
        const r = snap.data() as RoomPublicState;
        const player = r.players.find((p) => p.id === pid);
        if (!player) throw new Error('Player not found in server.');
        const now = Date.now();
        let nextPlayers = [...r.players];
        let sysText = '';

        if (action === 'leave') {
          const oldName = player.crewName;
          nextPlayers = nextPlayers.map((p) =>
            p.id === pid ? { ...p, crewId: undefined, crewName: undefined } : p
          );
          if (oldName) sysText = `${player.name} left ${oldName}.`;
        } else {
          if (player.isPoliceOnDuty || player.role === 'cop') {
            throw new Error('Go Off-Duty first to team up in a Heist Crew!');
          }
          if (action === 'create') {
            const crewId = `crew_${Math.random().toString(36).slice(2, 8)}`;
            const crewName = String(opts?.crewName || `${player.name}'s Crew`).trim().slice(0, 32);
            nextPlayers = nextPlayers.map((p) => (p.id === pid ? { ...p, crewId, crewName } : p));
            sysText = `${player.name} formed crew "${crewName}"! Teammates split heist payouts and scale city bots.`;
          } else {
            let targetCrewId = opts?.crewId ? String(opts.crewId).trim() : '';
            let targetCrewName = '';
            if (!targetCrewId && opts?.targetPlayerId) {
              const mate = nextPlayers.find((p) => p.id === String(opts.targetPlayerId).trim());
              if (!mate) throw new Error('Target player not found in server.');
              if (mate.isPoliceOnDuty || mate.role === 'cop') {
                throw new Error(`${mate.name} is currently an on-duty police officer.`);
              }
              if (!mate.crewId) {
                const newCid = `crew_${Math.random().toString(36).slice(2, 8)}`;
                const newCname = `${mate.name}'s Crew`.slice(0, 32);
                nextPlayers = nextPlayers.map((p) =>
                  p.id === mate.id ? { ...p, crewId: newCid, crewName: newCname } : p
                );
                targetCrewId = newCid;
                targetCrewName = newCname;
              } else {
                targetCrewId = mate.crewId;
                targetCrewName = mate.crewName || `${mate.name}'s Crew`;
              }
            } else if (targetCrewId) {
              const members = nextPlayers.filter((p) => p.crewId === targetCrewId);
              if (members.length === 0) throw new Error('That crew is no longer active.');
              targetCrewName = members[0].crewName || 'Street Crew';
            }
            if (!targetCrewId) throw new Error('Specify a crew or teammate to join.');
            const members = nextPlayers.filter((p) => p.crewId === targetCrewId);
            if (members.length >= 6 && player.crewId !== targetCrewId) {
              throw new Error(`${targetCrewName} is full (max 6 crewmates).`);
            }
            nextPlayers = nextPlayers.map((p) =>
              p.id === pid ? { ...p, crewId: targetCrewId, crewName: targetCrewName } : p
            );
            const newSize = nextPlayers.filter((p) => p.crewId === targetCrewId).length;
            sysText = `${player.name} joined ${targetCrewName} (${newSize} members · Bots scaled up · Cash splits ${newSize} ways)!`;
          }
        }

        const nextChat = sysText
          ? [
              ...(r.chat || []).slice(-35),
              {
                sender: 'Crew Radio',
                carNumber: 1,
                teamColor: '#10b981',
                text: sysText,
                timestamp: now,
                isSystem: true,
              },
            ]
          : r.chat || [];

        const nextRoom = sanitizeForFirestore({ ...r, players: nextPlayers, chat: nextChat });
        tx.update(roomRef, sanitizeForFirestore({ players: nextRoom.players, chat: nextRoom.chat, updatedAt: now }));
        return nextRoom;
      });
      this.currentRoom = updatedRoom;
      this.notifyRoom();
      return { success: true };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      return { success: false, error: err?.message || 'Could not update crew.' };
    }
  }

  public sendCrewInvite(targetPlayerId: string) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'metro_crew_invite',
      payload: { code, playerId: pid, targetPlayerId },
    });

    if (this.activeMode === 'server') {
      fetch(`/api/metro-rooms/${code}/crew-invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, targetPlayerId }),
      }).catch(() => {});
      return;
    }

    const sender = this.currentRoom.players.find((p) => p.id === pid);
    if (!sender || sender.isPoliceOnDuty || sender.role === 'cop') return;
    const crewMembers = sender.crewId
      ? this.currentRoom.players.filter((p) => p.crewId === sender.crewId)
      : [];
    const invitePayload: MetroCrewInviteEvent = sanitizeForFirestore({
      inviteId: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fromPlayerId: pid,
      fromPlayerName: sender.name || 'Driver',
      crewId: sender.crewId,
      crewName: sender.crewName || `${sender.name}'s Crew`,
      crewSize: Math.max(1, crewMembers.length),
    });
    this.publishFirestoreEvent(code, 'metro_crew_invite', invitePayload, targetPlayerId);
    this.postToBroadcast({
      type: 'room_event',
      roomCode: code,
      event: { eventId: invitePayload.inviteId, type: 'metro_crew_invite', payload: invitePayload, targetPlayerId },
    });
  }

  public async acceptCrewInvite(fromPlayerId: string, crewId?: string): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) {
      return { success: false, error: 'Not connected to a Metro City server.' };
    }
    this.send({
      type: 'metro_crew_accept',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        fromPlayerId,
        crewId,
      },
    });
    return this.crewAction('join', { crewId, targetPlayerId: fromPlayerId });
  }

  public async attemptMetroArrest(
    targetPlayerId: string
  ): Promise<{ success: boolean; error?: string; arrest?: MetroArrestEvent }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) {
      return { success: false, error: 'Not connected to a Metro City multiplayer server.' };
    }
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;
    const arrestClientId = `arr_${pid}_${targetPlayerId}_${Date.now()}`;

    if (this.activeMode === 'server') {
      try {
        const res = await fetch(`/api/metro-rooms/${code}/arrest`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: pid,
            targetPlayerId,
            arrestClientId,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          const err = data?.error || 'Could not arrest suspect.';
          this.metroArrestDeniedListeners.forEach((cb) => cb(err));
          return { success: false, error: err };
        }
        if (data.arrest) {
          this.emitMetroArrest(data.arrest as MetroArrestEvent);
        }
        return { success: true, arrest: data.arrest };
      } catch {
        this.send({
          type: 'metro_arrest_attempt',
          payload: { code, playerId: pid, targetPlayerId, arrestClientId },
        });
        return { success: true };
      }
    }

    // Serverless Firebase Cops & Robbers Arrest Transaction
    try {
      const [copTelemSnap, targetTelemSnap] = await Promise.all([
        getDoc(doc(db, 'rooms', code, 'telemetry', pid)).catch(() => null),
        getDoc(doc(db, 'rooms', code, 'telemetry', targetPlayerId)).catch(() => null),
      ]);
      const copTelem = copTelemSnap?.exists() ? (copTelemSnap.data() as MetroPeerState) : null;
      const targetTelem = targetTelemSnap?.exists() ? (targetTelemSnap.data() as MetroPeerState) : null;

      const arrestEvent = await runTransaction(db, async (tx) => {
        const roomRef = doc(db, 'rooms', code);
        const snap = await tx.get(roomRef);
        if (!snap.exists()) throw new Error('Metro City server not found.');
        const r = snap.data() as RoomPublicState;
        const cop = r.players.find((p) => p.id === pid);
        const target = r.players.find((p) => p.id === targetPlayerId);
        if (!cop || !target) throw new Error('Suspect is no longer in this Metro City server.');
        if (!cop.isPoliceOnDuty && cop.role !== 'cop' && !copTelem?.isPoliceOnDuty) {
          throw new Error('You must be clocked in as an MCPD Police Officer to arrest suspects.');
        }
        const now = Date.now();
        if (cop.id === target.id) throw new Error('You cannot arrest yourself.');
        if (cop.crewId && target.crewId && cop.crewId === target.crewId) {
          throw new Error(`You cannot arrest your crew teammate ${target.name}!`);
        }
        if (target.isArrested && target.arrestedUntil && target.arrestedUntil > now) {
          throw new Error(`${target.name} has already been arrested!`);
        }

        const isRobbing = Boolean(target.isRobbingBank || targetTelem?.isRobbingBank);
        const carryingLoot = Math.max(target.carryingLoot || 0, targetTelem?.carryingLoot || 0);
        const wantedStars = Math.max(target.wantedStars || 0, targetTelem?.wantedStars || 0);
        if (!isRobbing && carryingLoot <= 0 && wantedStars < 3) {
          throw new Error(`${target.name} is not currently robbing a bank, carrying heist loot, or wanted for a felony.`);
        }

        const copX = copTelem?.x ?? cop.x ?? 0;
        const copZ = copTelem?.z ?? cop.z ?? 0;
        const targetX = targetTelem?.x ?? target.x ?? 0;
        const targetZ = targetTelem?.z ?? target.z ?? 0;
        const distToCar = Math.hypot(copX - targetX, copZ - targetZ);
        const rX = target.robberyX ?? targetTelem?.robberyX;
        const rZ = target.robberyZ ?? targetTelem?.robberyZ;
        const distToBank =
          isRobbing && typeof rX === 'number' && typeof rZ === 'number'
            ? Math.hypot(copX - rX, copZ - rZ)
            : Infinity;
        const effectiveDist = Math.min(distToCar, distToBank);

        if (isRobbing) {
          if (effectiveDist > 34) {
            throw new Error(`Too far from ${target.robberyTargetName || 'the bank'} (${Math.round(effectiveDist)}m). Pull within 34m to breach and arrest!`);
          }
        } else {
          if (distToCar > 26) {
            throw new Error(`Too far from ${target.name} (${Math.round(distToCar)}m). Get within 26m to arrest!`);
          }
          const targetSpeedAbs = Math.abs(targetTelem?.speedKmh ?? target.speedKmh ?? 0);
          if (targetSpeedAbs > 85 && distToCar > 16) {
            throw new Error(`${target.name} is fleeing at ${Math.round(targetSpeedAbs)} km/h! Box them in (<16m) to takedown!`);
          }
        }

        const potentialCash = Math.max(target.robberyPotentialCash || 0, targetTelem?.robberyPotentialCash || 0);
        const bankName = target.robberyTargetName || targetTelem?.robberyTargetName || (carryingLoot > 0 ? 'Bank Heist Escape' : 'Metro City Felony');
        const copReward = isRobbing
          ? 25000 + Math.round((potentialCash || 20000) * 0.25)
          : carryingLoot > 0
          ? 22500 + Math.round(carryingLoot * 0.35)
          : 15000;
        const robberFine = isRobbing
          ? Math.max(10000, Math.round((potentialCash || 20000) * 0.5))
          : carryingLoot > 0
          ? Math.max(12000, Math.round(carryingLoot * 0.6))
          : 7500;
        const jailSec = 8;

        const nextPlayers = r.players.map((p) => {
          if (p.id === target.id) {
            return sanitizeForFirestore({
              ...p,
              isRobbingBank: false,
              robberyTargetId: undefined,
              robberyTargetName: undefined,
              robberyX: undefined,
              robberyZ: undefined,
              robberyPotentialCash: 0,
              carryingLoot: 0,
              wantedStars: 0,
              role: 'civilian' as MetroRole,
              speedKmh: 0,
              isArrested: true,
              arrestedUntil: now + jailSec * 1000,
              x: 1308,
              z: -222,
            });
          }
          if (p.id === cop.id) {
            return { ...p, arrestsCount: (p.arrestsCount || 0) + 1 };
          }
          return p;
        });

        const arrestData: MetroArrestEvent = {
          arrestId: `arr_${now}_${Math.random().toString(36).slice(2, 7)}`,
          copId: cop.id,
          copName: cop.name,
          targetId: target.id,
          targetName: target.name,
          bankName,
          seizedLoot: carryingLoot,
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

        tx.update(
          roomRef,
          sanitizeForFirestore({
            players: nextPlayers,
            chat: [...(r.chat || []).slice(-35), dispatchMsg],
            updatedAt: now,
          })
        );
        return arrestData;
      });

      this.emitMetroArrest(arrestEvent);
      this.publishFirestoreEvent(code, 'metro_arrest_confirmed', arrestEvent);
      this.postToBroadcast({
        type: 'room_event',
        roomCode: code,
        event: { eventId: arrestEvent.arrestId, type: 'metro_arrest_confirmed', payload: arrestEvent },
      });
      return { success: true, arrest: arrestEvent };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      const msg = err?.message || 'Could not arrest suspect.';
      this.metroArrestDeniedListeners.forEach((cb) => cb(msg));
      return { success: false, error: msg };
    }
  }

  // =========================================================================
  // COMBAT ARENA MULTIPLAYER CLIENT METHODS (1v1 Duel & Solos FFA)
  // =========================================================================
  public async listHeistRooms(): Promise<RoomPublicState[]> {
    const byCode = new Map<string, RoomPublicState>();

    // 1. Express Server Combat Arena rooms
    try {
      const res = await fetch('/api/heist-rooms');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rooms)) {
          for (const r of data.rooms as RoomPublicState[]) {
            if (r?.code) byCode.set(r.code, r);
          }
        }
      }
    } catch {}

    // 2. Firebase Firestore Combat Arena rooms
    try {
      const q = query(collection(db, 'rooms'), where('mode', '==', 'heist_arena'), limit(25));
      const snap = await getDocs(q);
      const now = Date.now();
      for (const d of snap.docs) {
        const r = d.data() as RoomPublicState;
        if (!r || !r.code || r.isPublic === false || r.status === 'finished') continue;
        if (!Array.isArray(r.players) || r.players.length === 0) continue;
        if (r.players.length <= 1 && now - (r.createdAt || 0) >= 30 * 60 * 1000) continue;
        if (!byCode.has(r.code)) byCode.set(r.code, r);
      }
    } catch {}

    // 3. RTDB fallback
    if (byCode.size === 0 && rtdb) {
      try {
        const snap = await rtdbGet(rtdbRef(rtdb, 'rooms'));
        if (snap.exists()) {
          const val = snap.val();
          for (const r of Object.values(val) as RoomPublicState[]) {
            if (
              r?.code &&
              r.mode === 'heist_arena' &&
              r.isPublic !== false &&
              r.status !== 'finished' &&
              Array.isArray(r.players) &&
              r.players.length > 0
            ) {
              if (!byCode.has(r.code)) byCode.set(r.code, r);
            }
          }
        }
      } catch {}
    }

    if (
      this.currentRoom &&
      this.currentRoom.mode === 'heist_arena' &&
      this.currentRoom.isPublic !== false &&
      this.currentRoom.status !== 'finished'
    ) {
      if (!byCode.has(this.currentRoom.code)) byCode.set(this.currentRoom.code, this.currentRoom);
    }

    return Array.from(byCode.values()).slice(0, 25);
  }

  public async hostHeistRoom(
    params: CreateHeistRoomParams
  ): Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }> {
    this.resetRoomSessionTrackers();
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code && room.mode === 'heist_arena') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            this.mirrorRoomToFirestore(room, true);
            this.startPolling(room.code);
            resolve({ success: true, code: room.code, room });
          }
        };
        const onErr = (err: string) => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: err });
          }
        };
        this.listeners.add(onRoom);
        this.errorListeners.add(onErr);
        this.send({ type: 'heist_create_room', payload: params });
        setTimeout(() => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: 'timeout' });
          }
        }, 1600);
      });
      if (wsRes.success) return wsRes;
    }

    try {
      const res = await fetch('/api/heist-rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, code: data.room.code, room: data.room };
        }
      }
    } catch {}

    // Serverless Firebase Fallback
    return this.hostHeistRoomServerless(params);
  }

  private async hostHeistRoomServerless(
    params: CreateHeistRoomParams
  ): Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }> {
    this.activeMode = 'firebase';
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const playerId = await ensureFirebaseUserForMultiplayer();
    this.localPlayerId = playerId;

    const now = Date.now();
    const hostName = String(params.player?.name || 'Striker').trim().slice(0, 24) || 'Striker';
    const style: HeistArenaStyle = params.style === '1v1' ? '1v1' : 'solos';
    const maxPlayers = style === '1v1' ? 2 : Math.max(4, Math.min(16, Number(params.maxPlayers ?? 12)));
    const targetId = String(params.targetId || 'arena_neon_warehouse').slice(0, 64);
    const targetName = String(params.targetName || 'Neon Cargo Hangar').slice(0, 80);
    const targetCategory: 'BANK' | 'JEWELRY' | 'STORE' | 'HOUSE' | 'ARENA' =
      params.targetCategory === 'JEWELRY' ||
      params.targetCategory === 'STORE' ||
      params.targetCategory === 'HOUSE' ||
      params.targetCategory === 'BANK'
        ? params.targetCategory
        : 'ARENA';
    const isPureCombatArena = targetCategory === 'ARENA' || targetId.startsWith('arena_');
    const botsEnabled = isPureCombatArena ? false : params.botsEnabled !== false;
    const serverName =
      String(params.serverName || '').trim().slice(0, 48) ||
      (style === '1v1' ? `${hostName}'s 1v1 Arena` : `${hostName}'s Combat FFA`);

    const hostPlayer: RoomPlayerPublic = {
      id: playerId,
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
      position: 1,
      finished: false,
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
    };

    const newRoom: RoomPublicState = sanitizeForFirestore({
      code,
      mode: 'heist_arena',
      serverName,
      isPublic: params.isPublic !== false,
      maxPlayers,
      aiPoliceEnabled: botsEnabled,
      hostId: playerId,
      circuitId: targetId,
      laps: 1,
      botCount: 0,
      botDifficulty: 'pro',
      hasTeammates: false,
      status: 'lobby',
      createdAt: now,
      heistArena: {
        style,
        targetId,
        targetName,
        targetCategory,
        payoutCash: Math.max(0, Math.round(Number(params.payoutCash ?? 0))),
        streetLocation: String(params.streetLocation || '1440×940 · Large FFA').slice(0, 80),
        icon: String(params.icon || '🏭').slice(0, 8),
        botsEnabled,
        matchState: 'lobby',
        roundNumber: 1,
        matchStartedAt: 0,
        roundDurationSec: 0,
        vaults: [],
        bots: [],
        winnerId: null,
        winnerName: null,
        winReason: null,
      },
      chat: [
        {
          sender: 'Combat Arena',
          carNumber: 1,
          teamColor: '#facc15',
          text: `${serverName} (#${code}) opened in ${style === '1v1' ? '1v1 Duel' : `Free-For-All (${maxPlayers}P)`} on ${targetName}!`,
          timestamp: now,
          isSystem: true,
        },
      ],
      players: [hostPlayer],
    });

    if (!isFirestoreWriteQuotaPaused()) {
      try {
        await setDoc(doc(db, 'rooms', code), sanitizeForFirestore({ ...newRoom, updatedAt: now }));
        this.currentRoom = newRoom;
        this.subscribeFirestoreRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true, code, room: newRoom };
      } catch (err) {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      }
    }

    if (rtdb) {
      try {
        await rtdbSet(rtdbRef(rtdb, `rooms/${code}`), newRoom);
        this.currentRoom = newRoom;
        this.subscribeRtdbRoom(code);
        this.notifyRoom();
        this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
        return { success: true, code, room: newRoom };
      } catch {}
    }

    this.currentRoom = newRoom;
    this.notifyRoom();
    this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
    return { success: true, code, room: newRoom };
  }

  public async joinHeistRoom(
    params: JoinHeistRoomParams
  ): Promise<{ success: boolean; room?: RoomPublicState; error?: string }> {
    const cleanCode = String(params.code || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length !== 4) {
      return { success: false, error: 'Please enter a valid 4-digit arena code.' };
    }
    this.resetRoomSessionTrackers();
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code === cleanCode && room.mode === 'heist_arena') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            this.mirrorRoomToFirestore(room, true);
            this.startPolling(cleanCode);
            resolve({ success: true, room });
          }
        };
        const onErr = (err: string) => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: err });
          }
        };
        this.listeners.add(onRoom);
        this.errorListeners.add(onErr);
        this.send({ type: 'heist_join_room', payload: { ...params, code: cleanCode } });
        setTimeout(() => {
          if (!done) {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
            resolve({ success: false, error: 'timeout' });
          }
        }, 1600);
      });
      if (wsRes.success) return wsRes;
      if (wsRes.error && wsRes.error !== 'timeout' && !wsRes.error.toLowerCase().includes('not found')) {
        return wsRes;
      }
    }

    try {
      const res = await fetch('/api/heist-rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, code: cleanCode }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(cleanCode);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room };
        }
        if (res.status !== 404 && data?.error && !String(data.error).toLowerCase().includes('not found')) {
          return { success: false, error: data.error };
        }
      }
    } catch {}

    // Serverless Firebase Fallback
    return this.joinHeistRoomServerless(cleanCode, params.player);
  }

  private async joinHeistRoomServerless(
    code: string,
    playerInfo: JoinHeistRoomParams['player']
  ): Promise<{ success: boolean; room?: RoomPublicState; error?: string }> {
    this.activeMode = 'firebase';
    const playerId = await ensureFirebaseUserForMultiplayer();
    this.localPlayerId = playerId;

    try {
      const roomRef = doc(db, 'rooms', code);
      const updatedRoom = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) {
          throw new Error(`Combat Arena #${code} not found or closed.`);
        }
        const roomData = snap.data() as RoomPublicState;
        if (roomData.mode !== 'heist_arena' || !roomData.heistArena || roomData.status === 'finished') {
          throw new Error(`Combat Arena #${code} not found or closed.`);
        }

        const maxPlayers = roomData.maxPlayers || 12;
        const existingIdx = (roomData.players || []).findIndex((p) => p.id === playerId);
        if (existingIdx < 0) {
          if (roomData.players.length >= maxPlayers) {
            throw new Error(`Combat Arena #${code} is full (${roomData.players.length}/${maxPlayers}).`);
          }
          if (roomData.heistArena.matchState === 'playing') {
            throw new Error(`Match #${code} is already in progress! Wait for next round or join another lobby.`);
          }
        }

        const now = Date.now();
        const usedSlots = new Set(roomData.players.map((pl) => pl.arenaSpawnSlot ?? 0));
        let spawnSlot = 0;
        if (existingIdx >= 0) {
          spawnSlot = roomData.players[existingIdx].arenaSpawnSlot ?? 0;
        } else {
          while (usedSlots.has(spawnSlot) && spawnSlot < 20) spawnSlot++;
        }
        const color = HEIST_ARENA_PALETTE[spawnSlot % HEIST_ARENA_PALETTE.length];
        const playerName =
          String(playerInfo?.name || `Fighter ${roomData.players.length + 1}`).trim().slice(0, 24) ||
          `Fighter ${roomData.players.length + 1}`;
        const prev = existingIdx >= 0 ? roomData.players[existingIdx] : null;

        const newPlayer: RoomPlayerPublic = sanitizeForFirestore({
          id: playerId,
          name: playerName,
          carNumber: spawnSlot + 1,
          teamId: 'heist_arena',
          teamColor: color,
          accentColor: '#ffffff',
          isHost: prev?.isHost ?? false,
          isReady: true,
          gridSlot: spawnSlot + 1,
          progress: 0,
          lap: 1,
          speedKmh: 0,
          position: spawnSlot + 1,
          finished: false,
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
          arenaKills: prev?.arenaKills ?? 0,
          arenaDeaths: prev?.arenaDeaths ?? 0,
          arenaLootCash: prev?.arenaLootCash ?? 0,
          arenaDamageDealt: prev?.arenaDamageDealt ?? 0,
        });

        const updatedPlayers =
          existingIdx >= 0
            ? roomData.players.map((p, i) => (i === existingIdx ? newPlayer : p))
            : [...roomData.players, newPlayer];

        const sysMsg: ChatMessage = {
          sender: 'Combat Arena',
          carNumber: 1,
          teamColor: color,
          text: `${playerName} joined the arena (${updatedPlayers.length}/${maxPlayers}).`,
          timestamp: now,
          isSystem: true,
        };

        const nextRoom = sanitizeForFirestore({
          ...roomData,
          players: updatedPlayers,
          chat: [...(roomData.chat || []).slice(-35), sysMsg],
        });
        tx.set(roomRef, sanitizeForFirestore({ ...nextRoom, updatedAt: now }), { merge: true });
        return nextRoom;
      });

      this.currentRoom = updatedRoom;
      this.subscribeFirestoreRoom(code);
      this.notifyRoom();
      this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
      return { success: true, room: updatedRoom };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      return {
        success: false,
        error: err?.message || `Could not connect to Arena #${code}.`,
      };
    }
  }

  public async quickJoinHeistRoom(
    params: Partial<CreateHeistRoomParams> & { style: HeistArenaStyle; player: { name: string } }
  ): Promise<{ success: boolean; room?: RoomPublicState; isNew?: boolean; error?: string }> {
    this.resetRoomSessionTrackers();
    await this.connect();

    try {
      const res = await fetch('/api/heist-rooms/quick-join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room, isNew: Boolean(data.isNew) };
        }
      }
    } catch {}

    // Serverless Firebase Quick Play
    const roomsList = await this.listHeistRooms();
    const openRoom = roomsList.find(
      (r) =>
        r.heistArena?.style === params.style &&
        r.heistArena?.matchState === 'lobby' &&
        (r.players?.length || 0) < (r.maxPlayers || (params.style === '1v1' ? 2 : 12))
    );

    if (openRoom) {
      const joined = await this.joinHeistRoom({
        code: openRoom.code,
        player: params.player,
      });
      if (joined.success && joined.room) {
        return { success: true, room: joined.room, isNew: false };
      }
    }

    const hosted = await this.hostHeistRoom({
      style: params.style,
      serverName:
        params.serverName ||
        (params.style === '1v1' ? `${params.player.name}'s 1v1 Arena` : `${params.player.name}'s Combat FFA`),
      isPublic: params.isPublic !== false,
      maxPlayers: params.style === '1v1' ? 2 : params.maxPlayers ?? 12,
      targetId: params.targetId || 'arena_neon_warehouse',
      targetName: params.targetName || 'Neon Cargo Hangar',
      targetCategory: params.targetCategory || 'ARENA',
      payoutCash: params.payoutCash ?? 0,
      streetLocation: params.streetLocation || '1440×940 · Large FFA',
      icon: params.icon || '🏭',
      botsEnabled: false,
      player: params.player,
    });
    return {
      success: hosted.success,
      room: hosted.room,
      isNew: true,
      error: hosted.error,
    };
  }

  public updateHeistConfig(cfg: Partial<CreateHeistRoomParams>) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({
        type: 'heist_update_config',
        payload: { code, playerId: pid, ...cfg },
      });
    } else if (this.activeMode === 'server') {
      fetch(`/api/heist-rooms/${code}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, ...cfg }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.success && data.room) {
            this.currentRoom = data.room;
            this.mirrorRoomToFirestore(data.room);
            this.notifyRoom();
          }
        })
        .catch(() => {});
    }

    // Apply immediately + sync to Firestore
    if (this.currentRoom.hostId === pid && this.currentRoom.heistArena?.matchState === 'lobby') {
      const nextArena: HeistArenaState = { ...this.currentRoom.heistArena };
      let nextMax = this.currentRoom.maxPlayers || 12;
      if (cfg.style === '1v1' || cfg.style === 'solos') {
        nextArena.style = cfg.style;
        nextArena.roundDurationSec = 0;
        nextMax = cfg.style === '1v1' ? 2 : Math.max(this.currentRoom.players.length, Math.min(16, Number(cfg.maxPlayers ?? nextMax)));
      }
      if (typeof cfg.maxPlayers === 'number' && nextArena.style === 'solos') {
        nextMax = Math.max(Math.max(2, this.currentRoom.players.length), Math.min(16, cfg.maxPlayers));
      }
      if (cfg.targetId) {
        nextArena.targetId = String(cfg.targetId).slice(0, 64);
        nextArena.targetName = String(cfg.targetName || nextArena.targetName).slice(0, 80);
        nextArena.targetCategory =
          cfg.targetCategory === 'JEWELRY' ||
          cfg.targetCategory === 'STORE' ||
          cfg.targetCategory === 'HOUSE' ||
          cfg.targetCategory === 'BANK'
            ? cfg.targetCategory
            : 'ARENA';
        nextArena.payoutCash = Math.max(0, Math.round(Number(cfg.payoutCash ?? nextArena.payoutCash ?? 0)));
        nextArena.streetLocation = String(cfg.streetLocation || nextArena.streetLocation).slice(0, 80);
        nextArena.icon = String(cfg.icon || '🏭').slice(0, 8);
      }
      const isPureArena = nextArena.targetCategory === 'ARENA' || nextArena.targetId.startsWith('arena_');
      if (isPureArena) {
        nextArena.botsEnabled = false;
      } else if (typeof cfg.botsEnabled === 'boolean') {
        nextArena.botsEnabled = cfg.botsEnabled;
      }

      const nextRoom: RoomPublicState = sanitizeForFirestore({
        ...this.currentRoom,
        maxPlayers: nextMax,
        circuitId: nextArena.targetId,
        aiPoliceEnabled: nextArena.botsEnabled,
        heistArena: nextArena,
      });
      this.currentRoom = nextRoom;
      this.notifyRoom();
      this.postToBroadcast({ type: 'room_sync', room: nextRoom });

      if (!isFirestoreWriteQuotaPaused()) {
        updateDoc(
          doc(db, 'rooms', code),
          sanitizeForFirestore({
            maxPlayers: nextMax,
            circuitId: nextArena.targetId,
            aiPoliceEnabled: nextArena.botsEnabled,
            heistArena: nextArena,
            updatedAt: Date.now(),
          })
        ).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }
    }
  }

  public toggleHeistReady(isReady?: boolean) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;
    const curPlayer = this.currentRoom.players.find((p) => p.id === pid);
    const nextReady = typeof isReady === 'boolean' ? isReady : !(curPlayer?.isReady ?? true);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({
        type: 'heist_toggle_ready',
        payload: { code, playerId: pid, isReady: nextReady },
      });
    } else if (this.activeMode === 'server') {
      fetch(`/api/heist-rooms/${code}/ready`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, isReady: nextReady }),
      }).catch(() => {});
    }

    const updatedPlayers = this.currentRoom.players.map((p) =>
      p.id === pid ? { ...p, isReady: nextReady } : p
    );
    this.currentRoom = { ...this.currentRoom, players: updatedPlayers };
    this.notifyRoom();
    this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });

    if (!isFirestoreWriteQuotaPaused()) {
      updateDoc(
        doc(db, 'rooms', code),
        sanitizeForFirestore({ players: updatedPlayers, updatedAt: Date.now() })
      ).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public async startHeistMatch(opts: {
    vaults: Array<{ id: string; floor: number; label: string; cashShare: number }>;
    bots: Array<{ id: number; floor: number }>;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) {
      return { success: false, error: 'Not in a Combat Arena lobby.' };
    }
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'heist_start_match',
      payload: { code, playerId: pid, ...opts },
    });

    if (this.activeMode === 'server') {
      try {
        const res = await fetch(`/api/heist-rooms/${code}/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: pid, ...opts }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          return { success: false, error: data?.error || 'Could not start Arena match.' };
        }
        if (data.room) {
          this.currentRoom = data.room;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
        }
        return { success: true };
      } catch {
        return { success: true };
      }
    }

    // Serverless Firebase Start Match Transaction
    try {
      const startedRoom = await runTransaction(db, async (tx) => {
        const roomRef = doc(db, 'rooms', code);
        const snap = await tx.get(roomRef);
        if (!snap.exists()) throw new Error('Combat Arena room not found.');
        const r = snap.data() as RoomPublicState;
        if (!r.heistArena) throw new Error('Not an Arena room.');
        if (r.hostId !== pid) throw new Error('Only the host can start the Arena match.');
        if (r.players.length < 2) {
          throw new Error(
            r.heistArena.style === '1v1'
              ? 'Need 2 players in the lobby to start a 1v1 Duel!'
              : 'Need at least 2 players in the lobby to start a Free-For-All match!'
          );
        }

        const now = Date.now();
        const isPureCombatArena =
          r.heistArena.targetCategory === 'ARENA' || r.heistArena.targetId.startsWith('arena_');
        const nextPlayers = r.players.map((p, idx) =>
          sanitizeForFirestore({
            ...p,
            arenaSpawnSlot: idx,
            arenaColor: HEIST_ARENA_PALETTE[idx % HEIST_ARENA_PALETTE.length],
            teamColor: HEIST_ARENA_PALETTE[idx % HEIST_ARENA_PALETTE.length],
            arenaFloor: 1,
            arenaHp: 100,
            arenaMaxHp: 100,
            arenaAlive: true,
            arenaKills: 0,
            arenaDeaths: 0,
            arenaLootCash: 0,
            arenaDamageDealt: 0,
          })
        );
        const nextArena: HeistArenaState = sanitizeForFirestore({
          ...r.heistArena,
          botsEnabled: isPureCombatArena ? false : r.heistArena.botsEnabled,
          bots: [],
          vaults: [],
          matchState: 'playing',
          matchStartedAt: now,
          roundDurationSec: 0,
          winnerId: null,
          winnerName: null,
          winReason: null,
        });
        const nextRoom: RoomPublicState = sanitizeForFirestore({
          ...r,
          status: 'racing',
          aiPoliceEnabled: nextArena.botsEnabled,
          heistArena: nextArena,
          players: nextPlayers,
        });
        tx.set(roomRef, sanitizeForFirestore({ ...nextRoom, updatedAt: now }), { merge: true });
        return nextRoom;
      });

      this.currentRoom = startedRoom;
      this.notifyRoom();
      this.heistMatchStartListeners.forEach((cb) => cb(startedRoom));
      this.publishFirestoreEvent(code, 'heist_match_started', { room: startedRoom });
      this.postToBroadcast({ type: 'room_sync', room: startedRoom });
      return { success: true };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      return { success: false, error: err?.message || 'Could not start Arena match.' };
    }
  }

  public async rematchHeist(opts?: {
    immediateStart?: boolean;
    targetId?: string;
    targetName?: string;
    streetLocation?: string;
    icon?: string;
    vaults?: Array<{ id: string; floor: number; label: string; cashShare: number }>;
    bots?: Array<{ id: number; floor: number }>;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) {
      return { success: false, error: 'Not in a Combat Arena room.' };
    }
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;

    this.send({
      type: 'heist_rematch',
      payload: { code, playerId: pid, ...(opts || {}) },
    });

    if (this.activeMode === 'server') {
      try {
        const res = await fetch(`/api/heist-rooms/${code}/rematch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerId: pid, ...(opts || {}) }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          return { success: false, error: data?.error || 'Could not rematch.' };
        }
        if (data.room) {
          this.currentRoom = data.room;
          this.mirrorRoomToFirestore(data.room, true);
          this.notifyRoom();
        }
        return { success: true };
      } catch {
        return { success: true };
      }
    }

    // Serverless Firebase Rematch Transaction
    try {
      const updatedRoom = await runTransaction(db, async (tx) => {
        const roomRef = doc(db, 'rooms', code);
        const snap = await tx.get(roomRef);
        if (!snap.exists()) throw new Error('Combat Arena room not found.');
        const r = snap.data() as RoomPublicState;
        if (!r.heistArena) throw new Error('Not an Arena room.');
        if (r.hostId !== pid) throw new Error('Only the host can restart the round.');
        const now = Date.now();
        const immediate = Boolean(opts?.immediateStart) && r.players.length >= 2;
        const nextRound = (r.heistArena.roundNumber || 1) + 1;
        const nextPlayers = r.players.map((p, idx) =>
          sanitizeForFirestore({
            ...p,
            arenaSpawnSlot: idx,
            arenaColor: HEIST_ARENA_PALETTE[idx % HEIST_ARENA_PALETTE.length],
            arenaFloor: 1,
            arenaHp: 100,
            arenaMaxHp: 100,
            arenaAlive: true,
            arenaKills: 0,
            arenaDeaths: 0,
            arenaLootCash: 0,
            arenaDamageDealt: 0,
          })
        );
        const nextArena: HeistArenaState = sanitizeForFirestore({
          ...r.heistArena,
          ...(opts?.targetId ? { targetId: String(opts.targetId).slice(0, 64) } : {}),
          ...(opts?.targetName ? { targetName: String(opts.targetName).slice(0, 80) } : {}),
          ...(opts?.streetLocation ? { streetLocation: String(opts.streetLocation).slice(0, 80) } : {}),
          ...(opts?.icon ? { icon: String(opts.icon).slice(0, 16) } : {}),
          roundNumber: nextRound,
          matchState: immediate ? 'playing' : 'lobby',
          matchStartedAt: immediate ? now : 0,
          roundDurationSec: 0,
          bots: [],
          vaults: [],
          winnerId: null,
          winnerName: null,
          winReason: null,
        });
        const nextRoom: RoomPublicState = sanitizeForFirestore({
          ...r,
          status: immediate ? 'racing' : 'lobby',
          heistArena: nextArena,
          players: nextPlayers,
        });
        tx.set(roomRef, sanitizeForFirestore({ ...nextRoom, updatedAt: now }), { merge: true });
        return nextRoom;
      });

      this.currentRoom = updatedRoom;
      this.notifyRoom();
      if (updatedRoom.heistArena?.matchState === 'playing') {
        this.heistMatchStartListeners.forEach((cb) => cb(updatedRoom));
        this.publishFirestoreEvent(code, 'heist_match_started', { room: updatedRoom });
      }
      this.postToBroadcast({ type: 'room_sync', room: updatedRoom });
      return { success: true };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      return { success: false, error: err?.message || 'Could not rematch.' };
    }
  }

  public sendHeistPlayerState(state: {
    floor: number;
    x: number;
    y: number;
    aimAngle: number;
    walkCycle: number;
  }) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    const now = Date.now();
    if (now - this.lastHeistTelemetryPost < 45) return;
    this.lastHeistTelemetryPost = now;

    const code = this.currentRoom.code;
    const pid = this.localPlayerId;
    const localPlayer = this.currentRoom.players.find((p) => p.id === pid);

    const packet: HeistPeerTelemetry = sanitizeForFirestore({
      playerId: pid,
      name: localPlayer?.name || 'Striker',
      color: localPlayer?.arenaColor || '#facc15',
      floor: state.floor,
      x: state.x,
      y: state.y,
      aimAngle: state.aimAngle,
      walkCycle: state.walkCycle,
      hp: localPlayer?.arenaHp ?? 100,
      maxHp: localPlayer?.arenaMaxHp ?? 100,
      alive: localPlayer?.arenaAlive !== false,
      kills: localPlayer?.arenaKills ?? 0,
      lootCash: localPlayer?.arenaLootCash ?? 0,
    });

    this.send({
      type: 'heist_player_state',
      payload: { code, playerId: pid, ...state },
    });
    this.postToBroadcast({ type: 'heist_peer_state', payload: packet });

    if (this.activeMode === 'server') {
      const restIntervalMs = this.ws && this.ws.readyState === WebSocket.OPEN ? 500 : 120;
      if (now - this.lastHeistRestPoll >= restIntervalMs) {
        this.lastHeistRestPoll = now;
        fetch(`/api/heist-rooms/${code}/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerId: pid,
            sinceSeq: this.heistLastEventSeq,
            ...state,
          }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (Array.isArray(data?.peers)) {
              data.peers.forEach((peer: HeistPeerTelemetry) => {
                this.heistPeerStateListeners.forEach((cb) => cb(peer));
              });
            }
            if (Array.isArray(data?.events)) {
              for (const ev of data.events) {
                this.dispatchRoomEvent(ev);
              }
            }
          })
          .catch(() => {});
      }
    } else if (!isFirestoreWriteQuotaPaused() && now - this.lastFirestoreHeistTelemetryPost >= 240) {
      this.lastFirestoreHeistTelemetryPost = now;
      setDoc(
        doc(db, 'rooms', code, 'telemetry', pid),
        sanitizeForFirestore({ ...packet, updatedAt: now })
      ).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public sendHeistShoot(shot: { floor: number; x: number; y: number; vx: number; vy: number }) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const pid = this.localPlayerId;
    const localPlayer = this.currentRoom.players.find((p) => p.id === pid);

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({
        type: 'heist_shoot',
        payload: { code, playerId: pid, ...shot },
      });
    } else if (this.activeMode === 'server') {
      fetch(`/api/heist-rooms/${code}/shoot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: pid, ...shot }),
      }).catch(() => {});
    }

    const shootPayload: HeistPeerShootEvent = sanitizeForFirestore({
      playerId: pid,
      color: localPlayer?.arenaColor || '#facc15',
      floor: shot.floor,
      x: shot.x,
      y: shot.y,
      vx: shot.vx,
      vy: shot.vy,
    });
    const evId = `shoot_${pid}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    this.postToBroadcast({
      type: 'room_event',
      roomCode: code,
      event: { eventId: evId, type: 'heist_peer_shoot', payload: shootPayload },
    });

    if (this.activeMode === 'firebase') {
      this.publishFirestoreEvent(code, 'heist_peer_shoot', shootPayload);
    }
  }

  public sendHeistHitPlayer(targetPlayerId: string, damage: number = 25) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    const code = this.currentRoom.code;
    const shooterId = this.localPlayerId;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({
        type: 'heist_hit_player',
        payload: {
          code,
          playerId: shooterId,
          targetPlayerId,
          damage,
        },
      });
      return;
    }

    if (this.activeMode === 'server') {
      fetch(`/api/heist-rooms/${code}/hit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: shooterId, targetPlayerId, damage }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data?.events)) {
            for (const ev of data.events) this.dispatchRoomEvent(ev);
          }
        })
        .catch(() => {});
      return;
    }

    // Serverless Firebase Authoritative-Transaction Combat Hit + Elimination + Match End
    if (isFirestoreWriteQuotaPaused()) return;
    const roomRef = doc(db, 'rooms', code);
    runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;
      const r = snap.data() as RoomPublicState;
      if (!r.heistArena || r.heistArena.matchState !== 'playing') return null;

      const shooter = r.players.find((p) => p.id === shooterId);
      const target = r.players.find((p) => p.id === targetPlayerId);
      if (!shooter || !target || shooter.id === target.id) return null;
      if (shooter.arenaAlive === false || target.arenaAlive === false) return null;

      const now = Date.now();
      if (r.heistArena.matchStartedAt && now - r.heistArena.matchStartedAt < 1500) return null;

      const dmg = Math.max(10, Math.min(35, Math.round(Number(damage || 25))));
      const newHp = Math.max(0, (target.arenaHp ?? 100) - dmg);
      const eliminated = newHp <= 0;

      const nextPlayers = r.players.map((p) => {
        if (p.id === target.id) {
          return sanitizeForFirestore({
            ...p,
            arenaHp: newHp,
            arenaAlive: !eliminated,
            arenaDeaths: eliminated ? (p.arenaDeaths ?? 0) + 1 : (p.arenaDeaths ?? 0),
          });
        }
        if (p.id === shooter.id) {
          return sanitizeForFirestore({
            ...p,
            arenaDamageDealt: (p.arenaDamageDealt ?? 0) + dmg,
            arenaKills: eliminated ? (p.arenaKills ?? 0) + 1 : (p.arenaKills ?? 0),
          });
        }
        return p;
      });

      const updatedShooter = nextPlayers.find((p) => p.id === shooter.id)!;
      const updatedTarget = nextPlayers.find((p) => p.id === target.id)!;
      const alivePlayers = nextPlayers.filter((p) => p.arenaAlive !== false);

      let nextArena = r.heistArena;
      let nextStatus = r.status;
      let nextChat = r.chat || [];
      let endedPayload: HeistMatchEndedEvent | null = null;

      if (eliminated && alivePlayers.length <= 1) {
        const sorted = [...nextPlayers].sort((a, b) => {
          if (Boolean(b.arenaAlive) !== Boolean(a.arenaAlive)) return b.arenaAlive ? 1 : -1;
          if ((b.arenaKills || 0) !== (a.arenaKills || 0)) return (b.arenaKills || 0) - (a.arenaKills || 0);
          if ((a.arenaDeaths || 0) !== (b.arenaDeaths || 0)) return (a.arenaDeaths || 0) - (b.arenaDeaths || 0);
          if ((b.arenaDamageDealt || 0) !== (a.arenaDamageDealt || 0)) {
            return (b.arenaDamageDealt || 0) - (a.arenaDamageDealt || 0);
          }
          return (b.arenaHp || 0) - (a.arenaHp || 0);
        });
        const standings: HeistStandingEntry[] = sorted.map((pl, idx) => ({
          rank: idx + 1,
          playerId: pl.id,
          name: pl.name,
          color: pl.arenaColor || '#facc15',
          alive: Boolean(pl.arenaAlive),
          hp: pl.arenaHp ?? 0,
          kills: pl.arenaKills ?? 0,
          deaths: pl.arenaDeaths ?? 0,
          lootCash: pl.arenaLootCash ?? 0,
          damageDealt: pl.arenaDamageDealt ?? 0,
        }));
        const winner = alivePlayers[0] || sorted[0] || updatedShooter;
        const winReason =
          nextArena.style === '1v1' ? '1v1 Duel KO' : 'Last Survivor Standing';

        nextArena = sanitizeForFirestore({
          ...nextArena,
          matchState: 'finished',
          winnerId: winner.id,
          winnerName: winner.name,
          winReason,
        });
        nextStatus = 'finished';
        nextChat = [
          ...nextChat.slice(-35),
          {
            sender: 'Combat Arena',
            carNumber: 1,
            teamColor: '#facc15',
            text: `🏆 ${winner.name} WON Round #${nextArena.roundNumber} (${winReason}) with ${winner.arenaKills ?? 0} KO(s)!`,
            timestamp: now,
            isSystem: true,
          },
        ];
        const nextRoomSnapshot: RoomPublicState = sanitizeForFirestore({
          ...r,
          status: nextStatus,
          heistArena: nextArena,
          players: nextPlayers,
          chat: nextChat,
        });
        endedPayload = {
          winnerId: nextArena.winnerId,
          winnerName: nextArena.winnerName,
          winReason,
          roundNumber: nextArena.roundNumber,
          standings,
          room: nextRoomSnapshot,
        };
      }

      tx.update(
        roomRef,
        sanitizeForFirestore({
          status: nextStatus,
          heistArena: nextArena,
          players: nextPlayers,
          chat: nextChat,
          updatedAt: now,
        })
      );

      return {
        eliminated,
        damageEv: {
          targetId: target.id,
          shooterId: shooter.id,
          hp: newHp,
          maxHp: target.arenaMaxHp ?? 100,
        } as HeistDamageEvent,
        elimEv: eliminated
          ? ({
              targetId: target.id,
              targetName: target.name,
              killerId: shooter.id,
              killerName: shooter.name,
              killerKills: updatedShooter.arenaKills ?? 1,
              killerLootCash: updatedShooter.arenaLootCash ?? 0,
              bountyAwarded: 0,
              respawnInMs: 0,
              targetDeaths: updatedTarget.arenaDeaths ?? 1,
              floor: target.arenaFloor ?? 1,
              x: target.arenaX ?? 0,
              y: target.arenaY ?? 0,
            } as HeistEliminationEvent)
          : null,
        endedPayload,
      };
    })
      .then((res) => {
        if (!res) return;
        if (res.eliminated && res.elimEv) {
          const evId = `elim_${res.elimEv.targetId}_${Date.now()}`;
          this.dispatchRoomEvent({ eventId: evId, type: 'heist_player_eliminated', payload: res.elimEv });
          this.publishFirestoreEvent(code, 'heist_player_eliminated', res.elimEv);
          this.postToBroadcast({
            type: 'room_event',
            roomCode: code,
            event: { eventId: evId, type: 'heist_player_eliminated', payload: res.elimEv },
          });
          if (res.endedPayload) {
            const endId = `end_${res.endedPayload.roundNumber}_${Date.now()}`;
            this.dispatchRoomEvent({ eventId: endId, type: 'heist_match_ended', payload: res.endedPayload });
            this.publishFirestoreEvent(code, 'heist_match_ended', res.endedPayload);
            this.postToBroadcast({
              type: 'room_event',
              roomCode: code,
              event: { eventId: endId, type: 'heist_match_ended', payload: res.endedPayload },
            });
          }
        } else {
          const dmgId = `dmg_${res.damageEv.targetId}_${Date.now()}`;
          this.dispatchRoomEvent({ eventId: dmgId, type: 'heist_player_damaged', payload: res.damageEv });
          this.publishFirestoreEvent(code, 'heist_player_damaged', res.damageEv);
          this.postToBroadcast({
            type: 'room_event',
            roomCode: code,
            event: { eventId: dmgId, type: 'heist_player_damaged', payload: res.damageEv },
          });
        }
      })
      .catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
  }

  public sendHeistBotKill(botId: number) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_bot_kill',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, botId },
    });
  }

  public sendHeistClaimVault(vaultId: string) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_claim_vault',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, vaultId },
    });
  }

  public sendHeistExtractWin() {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_extract_win',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId },
    });
  }

  private send(msg: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(msg));
      } catch {}
    }
  }

  private notifyRoom() {
    this.listeners.forEach((cb) => cb(this.currentRoom));
  }

  public subscribeRoom(cb: (room: RoomPublicState | null) => void) {
    this.listeners.add(cb);
    cb(this.currentRoom);
    return () => this.listeners.delete(cb);
  }

  public onRaceStarting(cb: (room: RoomPublicState) => void) {
    this.raceStartListeners.add(cb);
    return () => this.raceStartListeners.delete(cb);
  }

  public onChat(cb: (msg: ChatMessage) => void) {
    this.chatListeners.add(cb);
    return () => this.chatListeners.delete(cb);
  }

  public onError(cb: (err: string) => void) {
    this.errorListeners.add(cb);
    return () => this.errorListeners.delete(cb);
  }

  public onTelemetry(cb: (sync: { playerId: string; progress: number; lap: number; speedKmh: number; lateralOffset: number; position: number; x?: number; y?: number; z?: number; heading?: number }) => void) {
    this.telemetryListeners.add(cb);
    return () => this.telemetryListeners.delete(cb);
  }

  public onMetroPeerState(cb: (peer: MetroPeerState) => void) {
    this.metroPeerListeners.add(cb);
    return () => this.metroPeerListeners.delete(cb);
  }

  public onMetroPeerLeft(cb: (playerId: string) => void) {
    this.metroPeerLeftListeners.add(cb);
    return () => this.metroPeerLeftListeners.delete(cb);
  }

  public onMetroRobberyAlert(cb: (alert: MetroRobberyAlert) => void) {
    this.metroRobberyAlertListeners.add(cb);
    return () => this.metroRobberyAlertListeners.delete(cb);
  }

  public onMetroArrest(cb: (ev: MetroArrestEvent) => void) {
    this.metroArrestListeners.add(cb);
    return () => this.metroArrestListeners.delete(cb);
  }

  public onMetroArrestDenied(cb: (message: string) => void) {
    this.metroArrestDeniedListeners.add(cb);
    return () => this.metroArrestDeniedListeners.delete(cb);
  }

  public onMetroHeistPayout(cb: (ev: MetroHeistPayoutEvent) => void) {
    this.metroHeistPayoutListeners.add(cb);
    return () => this.metroHeistPayoutListeners.delete(cb);
  }

  public onMetroCrewInvite(cb: (inv: MetroCrewInviteEvent) => void) {
    this.metroCrewInviteListeners.add(cb);
    return () => this.metroCrewInviteListeners.delete(cb);
  }

  public onHeistMatchStarted(cb: (room: RoomPublicState) => void) {
    this.heistMatchStartListeners.add(cb);
    return () => this.heistMatchStartListeners.delete(cb);
  }

  public onHeistPeerState(cb: (peer: HeistPeerTelemetry) => void) {
    this.heistPeerStateListeners.add(cb);
    return () => this.heistPeerStateListeners.delete(cb);
  }

  public onHeistPeerShoot(cb: (shot: HeistPeerShootEvent) => void) {
    this.heistPeerShootListeners.add(cb);
    return () => this.heistPeerShootListeners.delete(cb);
  }

  public onHeistPeerLeft(cb: (playerId: string) => void) {
    this.heistPeerLeftListeners.add(cb);
    return () => this.heistPeerLeftListeners.delete(cb);
  }

  public onHeistPlayerDamaged(cb: (ev: HeistDamageEvent) => void) {
    this.heistDamagedListeners.add(cb);
    return () => this.heistDamagedListeners.delete(cb);
  }

  public onHeistPlayerEliminated(cb: (ev: HeistEliminationEvent) => void) {
    this.heistEliminatedListeners.add(cb);
    return () => this.heistEliminatedListeners.delete(cb);
  }

  public onHeistPlayerRespawned(cb: (ev: HeistPlayerRespawnedEvent) => void) {
    this.heistPlayerRespawnedListeners.add(cb);
    return () => this.heistPlayerRespawnedListeners.delete(cb);
  }

  public onHeistBotKilled(cb: (ev: { botId: number; floor: number; killerId: string; killerName: string }) => void) {
    this.heistBotKilledListeners.add(cb);
    return () => this.heistBotKilledListeners.delete(cb);
  }

  public onHeistBotRespawned(cb: (ev: HeistBotRespawnedEvent) => void) {
    this.heistBotRespawnedListeners.add(cb);
    return () => this.heistBotRespawnedListeners.delete(cb);
  }

  public onHeistVaultUnlocked(cb: (ev: { vaultId: string; floor: number; label: string }) => void) {
    this.heistVaultUnlockedListeners.add(cb);
    return () => this.heistVaultUnlockedListeners.delete(cb);
  }

  public onHeistVaultClaimed(cb: (ev: { vaultId: string; floor: number; label: string; cashShare: number; claimerId: string; claimerName: string }) => void) {
    this.heistVaultClaimedListeners.add(cb);
    return () => this.heistVaultClaimedListeners.delete(cb);
  }

  public onHeistMatchEnded(cb: (ev: HeistMatchEndedEvent) => void) {
    this.heistMatchEndedListeners.add(cb);
    return () => this.heistMatchEndedListeners.delete(cb);
  }

  public getRoom(): RoomPublicState | null {
    return this.currentRoom;
  }

  public getLocalPlayerId(): string | null {
    return this.localPlayerId;
  }

  public isHost(): boolean {
    if (!this.currentRoom || !this.localPlayerId) return false;
    return this.currentRoom.hostId === this.localPlayerId;
  }
}

export const multiplayerService = new MultiplayerService();
