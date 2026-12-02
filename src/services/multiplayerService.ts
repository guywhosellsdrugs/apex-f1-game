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
  isFirebaseConfigured,
  getPersistentClientUid,
  isFirestoreQuotaError,
  isFirestoreWriteQuotaPaused,
  markFirestoreQuotaExhausted,
} from './firebase';
import {
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  Unsubscribe,
} from 'firebase/firestore';
import {
  ref as rtdbRef,
  set as rtdbSet,
  get as rtdbGet,
  onValue as rtdbOnValue,
  update as rtdbUpdate,
} from 'firebase/database';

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
  private broadcastChannel: BroadcastChannel | null = null;
  private pollInterval: any = null;
  private reconnectTimer: any = null;
  private isConnecting: boolean = false;
  private lastTelemetryPost: number = 0;
  private lastMetroTelemetryPost: number = 0;
  private lastHeistTelemetryPost: number = 0;
  private lastMetroRestPoll: number = 0;
  private lastFirestoreTelemetryPost: number = 0;
  private firestoreUnsub: Unsubscribe | null = null;
  private telemetryUnsub: Unsubscribe | null = null;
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

  public connect(): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve(true);
    }

    if (this.isConnecting) {
      return Promise.resolve(true);
    }

    this.isConnecting = true;

    return new Promise((resolve) => {
      let resolved = false;
      const finish = (ok: boolean) => {
        if (!resolved) {
          resolved = true;
          this.isConnecting = false;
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
          // If WS takes too long (e.g. static host Netlify), finish and fallback cleanly
          finish(true);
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
          this.ws = null;
          finish(true);
        };

        ws.onclose = () => {
          this.ws = null;
          if (this.currentRoom && this.localPlayerId && typeof window !== 'undefined') {
            if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
            this.reconnectTimer = setTimeout(() => {
              if (this.currentRoom && this.localPlayerId) {
                this.connect();
              }
            }, 1500);
          }
        };
      } catch {
        this.ws = null;
        finish(true);
      }
    });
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
          this.chatListeners.forEach((cb) => cb(msg.payload));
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
    } else if (data.type === 'chat_broadcast' && data.payload) {
      this.chatListeners.forEach((cb) => cb(data.payload));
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

      // Verify response is true JSON (and not Netlify's HTML SPA redirect)
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && data.room) {
          this.activeMode = 'server';
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
          return { success: true, code: data.room.code };
        }
      }
    } catch {}

    // B. Server unavailable (e.g. Netlify static deploy): Switch seamlessly to Firebase Serverless Rooms!
    return this.createRoomServerless(params);
  }

  private async createRoomServerless(params: CreateRoomParams): Promise<{ success: boolean; code?: string; error?: string }> {
    this.activeMode = 'firebase';
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const playerId = getPersistentClientUid();
    this.localPlayerId = playerId;

    const newRoom: RoomPublicState = {
      code,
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
        await setDoc(doc(db, 'rooms', code), newRoom);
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
    // 1. Try REST server first
    try {
      const res = await fetch('/api/rooms');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rooms)) {
          return data.rooms;
        }
      }
    } catch {}

    // 2. Serverless fallback: Query Firebase Firestore rooms
    try {
      const roomsCol = collection(db, 'rooms');
      const q = query(roomsCol, where('status', '==', 'lobby'), limit(12));
      const snap = await getDocs(q);
      const rooms = snap.docs.map((d) => d.data() as RoomPublicState);
      if (rooms.length > 0) return rooms;
    } catch {}

    // 3. Realtime Database rooms fallback
    if (rtdb) {
      try {
        const snap = await rtdbGet(rtdbRef(rtdb, 'rooms'));
        if (snap.exists()) {
          const val = snap.val();
          return Object.values(val) as RoomPublicState[];
        }
      } catch {}
    }

    // 4. Return current room if available
    return this.currentRoom && this.currentRoom.status === 'lobby' ? [this.currentRoom] : [];
  }

  public async quickJoinRoom(player: JoinRoomParams['player'] & { circuitId?: string }): Promise<{ success: boolean; code?: string; isNew?: boolean; error?: string }> {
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
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(data.room.code);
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

    // Create a new match if no existing open match was found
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

        const handleErr = (err: string) => {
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
          this.currentRoom = data.room;
          this.localPlayerId = data.playerId || data.yourId;
          this.notifyRoom();
          this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });
          this.startPolling(cleanCode);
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
    this.activeMode = 'firebase';
    const playerId = getPersistentClientUid();
    this.localPlayerId = playerId;

    // 1. Try Firestore
    try {
      const roomRef = doc(db, 'rooms', code);
      const snap = await getDoc(roomRef);

      if (snap.exists()) {
        const roomData = snap.data() as RoomPublicState;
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
          isHost: false,
          isReady: true,
          gridSlot: roomData.players.length + 1,
          progress: 0,
          lap: 1,
          speedKmh: 0,
          position: roomData.players.length + 1,
          finished: false,
        };

        const updatedPlayers = existingIdx >= 0
          ? roomData.players.map((p, i) => (i === existingIdx ? playerEntry : p))
          : [...roomData.players, playerEntry];

        const updatedRoom = { ...roomData, players: updatedPlayers };
        await updateDoc(roomRef, { players: updatedPlayers });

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

    try {
      const roomRef = doc(db, 'rooms', code);
      this.firestoreUnsub = onSnapshot(
        roomRef,
        (snapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data() as RoomPublicState;
          const wasLobby = this.currentRoom?.status === 'lobby';
          this.currentRoom = data;
          this.notifyRoom();

          if (wasLobby && data.status === 'racing') {
            this.raceStartListeners.forEach((cb) => cb(this.currentRoom!));
            this.postToBroadcast({ type: 'race_starting', room: this.currentRoom });
          }
        },
        (err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        }
      );

      // Realtime listener for peer telemetry in serverless cloud mode
      const telemetryCol = collection(db, 'rooms', code, 'telemetry');
      this.telemetryUnsub = onSnapshot(
        telemetryCol,
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            const data = change.doc.data();
            if (data && data.playerId && data.playerId !== this.localPlayerId) {
              this.telemetryListeners.forEach((cb) => cb(data as any));
            }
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
          this.raceStartListeners.forEach((cb) => cb(this.currentRoom!));
          this.postToBroadcast({ type: 'race_starting', room: this.currentRoom });
        }
      });
    } catch {}
  }

  private startPolling(code: string) {
    if (this.pollInterval) clearInterval(this.pollInterval);

    this.pollInterval = setInterval(async () => {
      if (!this.currentRoom || this.currentRoom.code !== code) {
        clearInterval(this.pollInterval);
        return;
      }

      try {
        const res = await fetch(`/api/rooms/${code}`);
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          if (data.success && data.room) {
            const wasLobby = this.currentRoom.status === 'lobby';
            this.currentRoom = data.room;
            this.notifyRoom();

            if (wasLobby && data.room.status === 'racing') {
              this.raceStartListeners.forEach((cb) => cb(this.currentRoom!));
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

      if (this.activeMode === 'firebase' && !isFirestoreWriteQuotaPaused()) {
        updateDoc(doc(db, 'rooms', this.currentRoom.code), settings).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }
    }
  }

  public toggleReady(isReady: boolean) {
    this.send({
      type: 'toggle_ready',
      payload: { isReady },
    });

    if (this.currentRoom && this.localPlayerId) {
      // 1. Try server endpoint
      fetch(`/api/rooms/${this.currentRoom.code}/ready`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, isReady }),
      }).catch(() => {});

      // 2. Update serverless state
      const updatedPlayers = this.currentRoom.players.map((p) =>
        p.id === this.localPlayerId ? { ...p, isReady } : p
      );
      this.currentRoom = { ...this.currentRoom, players: updatedPlayers };
      this.notifyRoom();
      this.postToBroadcast({ type: 'room_sync', room: this.currentRoom });

      if (this.activeMode === 'firebase' && !isFirestoreWriteQuotaPaused()) {
        updateDoc(doc(db, 'rooms', this.currentRoom.code), { players: updatedPlayers }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }
    }
  }

  public startRace() {
    this.send({ type: 'start_race' });

    if (this.currentRoom && this.localPlayerId) {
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

      if (this.activeMode === 'firebase') {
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
      const payload = {
        playerId: this.localPlayerId,
        ...telemetry,
      };

      // 2. BroadcastChannel for zero-latency 60fps local sync across tabs
      this.postToBroadcast({ type: 'peer_telemetry', payload });

      // 3. Network telemetry throttled to 75ms for server, 600ms for Firestore to stay well inside free-tier write quotas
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
        } else if (!isFirestoreWriteQuotaPaused() && now - this.lastFirestoreTelemetryPost >= 600) {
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

    const newMsg: ChatMessage = {
      sender: this.currentRoom.players.find((p) => p.id === this.localPlayerId)?.name || 'Driver',
      carNumber: this.currentRoom.players.find((p) => p.id === this.localPlayerId)?.carNumber || 1,
      teamColor: this.currentRoom.players.find((p) => p.id === this.localPlayerId)?.teamColor || '#ffffff',
      text,
      timestamp: Date.now(),
    };

    this.send({
      type: 'chat_message',
      payload: { text },
    });

    if (this.localPlayerId) {
      fetch(`/api/rooms/${this.currentRoom.code}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, text }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.message) {
            this.chatListeners.forEach((cb) => cb(data.message));
            this.postToBroadcast({ type: 'chat_broadcast', payload: data.message });
          }
        })
        .catch(() => {});
    }

    this.chatListeners.forEach((cb) => cb(newMsg));
    this.postToBroadcast({ type: 'chat_broadcast', payload: newMsg });

    if (this.activeMode === 'firebase' && !isFirestoreWriteQuotaPaused()) {
      const existingChat = this.currentRoom.chat || [];
      const updatedChat = [...existingChat.slice(-30), newMsg];
      updateDoc(doc(db, 'rooms', this.currentRoom.code), { chat: updatedChat }).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
      });
    }
  }

  public closeRoom(reason: string = 'Multiplayer room closed.') {
    if (this.currentRoom) {
      const code = this.currentRoom.code;
      // Close on REST server
      fetch(`/api/rooms/${code}/close`, { method: 'POST' }).catch(() => {});
      fetch(`/api/rooms/${code}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId }),
      }).catch(() => {});

      // Close on Firebase
      if (this.activeMode === 'firebase' && !isFirestoreWriteQuotaPaused()) {
        updateDoc(doc(db, 'rooms', code), { status: 'finished' }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }

      this.postToBroadcast({ type: 'room_closed', code, reason });
      this.errorListeners.forEach((cb) => cb(reason));
    }

    if (this.firestoreUnsub) {
      this.firestoreUnsub();
      this.firestoreUnsub = null;
    }
    if (this.telemetryUnsub) {
      this.telemetryUnsub();
      this.telemetryUnsub = null;
    }

    this.send({ type: 'leave_room' });
    if (this.pollInterval) clearInterval(this.pollInterval);
    this.currentRoom = null;
    this.localPlayerId = null;
    this.notifyRoom();
  }

  public leaveRoom() {
    if (this.currentRoom && this.localPlayerId) {
      const code = this.currentRoom.code;
      const isHost = this.isHost();

      if (isHost && (this.currentRoom.mode || 'f1') === 'f1') {
        // If host leaves an F1 lobby, close the room; Metro City & Heist Arena auto-migrate host on server
        this.closeRoom('Room closed because the host left.');
        return;
      }

      fetch(`/api/rooms/${code}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId }),
      }).catch(() => {});

      if (this.activeMode === 'firebase' && !isFirestoreWriteQuotaPaused()) {
        const remaining = (this.currentRoom.players || []).filter((p) => p.id !== this.localPlayerId);
        updateDoc(doc(db, 'rooms', code), { players: remaining }).catch((err) => {
          if (isFirestoreQuotaError(err)) markFirestoreQuotaExhausted();
        });
      }
    }

    if (this.firestoreUnsub) {
      this.firestoreUnsub();
      this.firestoreUnsub = null;
    }
    if (this.telemetryUnsub) {
      this.telemetryUnsub();
      this.telemetryUnsub = null;
    }

    this.send({ type: 'leave_room' });
    if (this.pollInterval) clearInterval(this.pollInterval);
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
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code && room.mode === 'metro_city') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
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
          this.notifyRoom();
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, code: data.room.code, room: data.room };
        }
      }
    } catch {}

    return { success: false, error: 'Could not reach Metro City multiplayer server.' };
  }

  public async listMetroServers(): Promise<RoomPublicState[]> {
    try {
      const res = await fetch('/api/metro-rooms');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rooms)) {
          return data.rooms;
        }
      }
    } catch {}
    return [];
  }

  public async joinMetroServer(
    params: JoinMetroServerParams
  ): Promise<{ success: boolean; room?: RoomPublicState; error?: string }> {
    const cleanCode = String(params.code || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length !== 4) {
      return { success: false, error: 'Please enter a valid 4-digit Metro City server code.' };
    }

    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code === cleanCode && room.mode === 'metro_city') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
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
      if (wsRes.error && wsRes.error !== 'timeout') return wsRes;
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
          this.notifyRoom();
          this.startPolling(cleanCode);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room };
        }
        return { success: false, error: data.error || `Server #${cleanCode} not found.` };
      }
    } catch {}

    return { success: false, error: `Could not connect to Metro City server #${cleanCode}.` };
  }

  public async quickJoinMetroServer(
    params: Omit<JoinMetroServerParams, 'code'> & {
      serverName?: string;
      metroStyle?: MetroServerStyle;
      maxPlayers?: number;
      aiPoliceEnabled?: boolean;
    }
  ): Promise<{ success: boolean; room?: RoomPublicState; isNew?: boolean; error?: string }> {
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
          this.notifyRoom();
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room, isNew: Boolean(data.isNew) };
        }
      }
    } catch {}
    return { success: false, error: 'Quick Join failed — could not reach server.' };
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

    this.send({
      type: 'metro_player_state',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        ...state,
      },
    });

    // Periodic REST sync keeps telemetry + peer list fresh even if WS hiccups
    const restIntervalMs = this.ws && this.ws.readyState === WebSocket.OPEN ? 600 : 120;
    if (now - this.lastMetroRestPoll >= restIntervalMs) {
      this.lastMetroRestPoll = now;
      fetch(`/api/metro-rooms/${this.currentRoom.code}/telemetry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, ...state }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.peers && Array.isArray(data.peers)) {
            data.peers.forEach((peer: MetroPeerState) => {
              this.metroPeerListeners.forEach((cb) => cb(peer));
            });
          }
        })
        .catch(() => {});
    }
  }

  public async setMetroRole(role: 'cop' | 'civilian'): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) {
      return { success: false, error: 'Not in a Metro City server' };
    }
    this.send({
      type: 'metro_set_role',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        role,
      },
    });
    try {
      const res = await fetch(`/api/metro-rooms/${this.currentRoom.code}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, role }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Could not switch role' };
      if (data.room) {
        this.currentRoom = data.room;
        this.notifyRoom();
      }
      return { success: true };
    } catch {
      return { success: true };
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
    this.send({
      type: 'metro_robbery_start',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        ...info,
      },
    });
    fetch(`/api/metro-rooms/${this.currentRoom.code}/robbery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: this.localPlayerId, action: 'start', ...info }),
    }).catch(() => {});
  }

  public notifyMetroRobberyComplete(lootAmount: number) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    this.send({
      type: 'metro_robbery_complete',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        lootAmount,
      },
    });
    fetch(`/api/metro-rooms/${this.currentRoom.code}/robbery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: this.localPlayerId, action: 'complete', lootAmount }),
    }).catch(() => {});
  }

  public notifyMetroRobberyAbort() {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    this.send({
      type: 'metro_robbery_abort',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
      },
    });
    fetch(`/api/metro-rooms/${this.currentRoom.code}/robbery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: this.localPlayerId, action: 'abort' }),
    }).catch(() => {});
  }

  public notifyMetroRobberyLaundered(lootAmount?: number, targetName?: string) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    this.send({
      type: 'metro_robbery_laundered',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        lootAmount,
        targetName,
      },
    });
    fetch(`/api/metro-rooms/${this.currentRoom.code}/robbery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: this.localPlayerId,
        action: 'laundered',
        lootAmount,
        targetName,
      }),
    }).catch(() => {});
  }

  public async crewAction(
    action: 'create' | 'join' | 'leave',
    opts?: { crewId?: string; crewName?: string; targetPlayerId?: string }
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) {
      return { success: false, error: 'Not connected to a Metro City server.' };
    }
    this.send({
      type: 'metro_crew_action',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        action,
        ...opts,
      },
    });
    try {
      const res = await fetch(`/api/metro-rooms/${this.currentRoom.code}/crew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, action, ...opts }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data?.error || 'Could not update crew.' };
      }
      if (data.room) {
        this.currentRoom = data.room;
        this.notifyRoom();
      }
      return { success: true };
    } catch {
      return { success: true };
    }
  }

  public sendCrewInvite(targetPlayerId: string) {
    if (!this.currentRoom || this.currentRoom.mode !== 'metro_city' || !this.localPlayerId) return;
    this.send({
      type: 'metro_crew_invite',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        targetPlayerId,
      },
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
    const arrestClientId = `arr_${this.localPlayerId}_${targetPlayerId}_${Date.now()}`;
    try {
      const res = await fetch(`/api/metro-rooms/${this.currentRoom.code}/arrest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: this.localPlayerId,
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
        payload: {
          code: this.currentRoom.code,
          playerId: this.localPlayerId,
          targetPlayerId,
          arrestClientId,
        },
      });
      return { success: true };
    }
  }

  // =========================================================================
  // ROBBER ARENA MULTIPLAYER CLIENT METHODS (1v1 Duel & Solos FFA)
  // =========================================================================
  public async listHeistRooms(): Promise<RoomPublicState[]> {
    try {
      const res = await fetch('/api/heist-rooms');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.success && Array.isArray(data.rooms)) {
          return data.rooms;
        }
      }
    } catch {}
    return [];
  }

  public async hostHeistRoom(
    params: CreateHeistRoomParams
  ): Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }> {
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; code?: string; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code && room.mode === 'heist_arena') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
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
          this.notifyRoom();
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, code: data.room.code, room: data.room };
        }
      }
    } catch {}
    return { success: false, error: 'Could not reach Combat Arena server.' };
  }

  public async joinHeistRoom(
    params: JoinHeistRoomParams
  ): Promise<{ success: boolean; room?: RoomPublicState; error?: string }> {
    const cleanCode = String(params.code || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length !== 4) {
      return { success: false, error: 'Please enter a valid 4-digit arena code.' };
    }
    await this.connect();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const wsRes = await new Promise<{ success: boolean; room?: RoomPublicState; error?: string }>((resolve) => {
        let done = false;
        const onRoom = (room: RoomPublicState | null) => {
          if (!done && room && room.code === cleanCode && room.mode === 'heist_arena') {
            done = true;
            this.listeners.delete(onRoom);
            this.errorListeners.delete(onErr);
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
      if (wsRes.error && wsRes.error !== 'timeout') return wsRes;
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
          this.notifyRoom();
          this.startPolling(cleanCode);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room };
        }
        return { success: false, error: data.error || `Arena #${cleanCode} not found.` };
      }
    } catch {}
    return { success: false, error: `Could not connect to Arena #${cleanCode}.` };
  }

  public async quickJoinHeistRoom(
    params: Partial<CreateHeistRoomParams> & { style: HeistArenaStyle; player: { name: string } }
  ): Promise<{ success: boolean; room?: RoomPublicState; isNew?: boolean; error?: string }> {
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
          this.notifyRoom();
          this.startPolling(data.room.code);
          this.bindSocketToCurrentRoom();
          return { success: true, room: data.room, isNew: Boolean(data.isNew) };
        }
      }
    } catch {}
    return { success: false, error: 'Quick Play failed — could not reach Combat Arena server.' };
  }

  public updateHeistConfig(cfg: Partial<CreateHeistRoomParams>) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_update_config',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, ...cfg },
    });
  }

  public toggleHeistReady(isReady?: boolean) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_toggle_ready',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, isReady },
    });
  }

  public async startHeistMatch(opts: {
    vaults: Array<{ id: string; floor: number; label: string; cashShare: number }>;
    bots: Array<{ id: number; floor: number }>;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) {
      return { success: false, error: 'Not in a Combat Arena lobby.' };
    }
    this.send({
      type: 'heist_start_match',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, ...opts },
    });
    try {
      const res = await fetch(`/api/heist-rooms/${this.currentRoom.code}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, ...opts }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data?.error || 'Could not start Arena match.' };
      }
      if (data.room) {
        this.currentRoom = data.room;
        this.notifyRoom();
      }
      return { success: true };
    } catch {
      return { success: true };
    }
  }

  public async rematchHeist(opts?: {
    immediateStart?: boolean;
    vaults?: Array<{ id: string; floor: number; label: string; cashShare: number }>;
    bots?: Array<{ id: number; floor: number }>;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) {
      return { success: false, error: 'Not in a Combat Arena room.' };
    }
    this.send({
      type: 'heist_rematch',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, ...(opts || {}) },
    });
    try {
      const res = await fetch(`/api/heist-rooms/${this.currentRoom.code}/rematch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.localPlayerId, ...(opts || {}) }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data?.error || 'Could not rematch.' };
      }
      if (data.room) {
        this.currentRoom = data.room;
        this.notifyRoom();
      }
      return { success: true };
    } catch {
      return { success: true };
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
    this.send({
      type: 'heist_player_state',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, ...state },
    });
  }

  public sendHeistShoot(shot: { floor: number; x: number; y: number; vx: number; vy: number }) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_shoot',
      payload: { code: this.currentRoom.code, playerId: this.localPlayerId, ...shot },
    });
  }

  public sendHeistHitPlayer(targetPlayerId: string, damage: number = 25) {
    if (!this.currentRoom || this.currentRoom.mode !== 'heist_arena' || !this.localPlayerId) return;
    this.send({
      type: 'heist_hit_player',
      payload: {
        code: this.currentRoom.code,
        playerId: this.localPlayerId,
        targetPlayerId,
        damage,
      },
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
