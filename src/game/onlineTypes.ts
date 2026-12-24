import type { AccessoryId, Difficulty, ScenarioId } from './types';

export type ServerRoomId =
  | 'server-1'
  | 'server-2'
  | 'server-3'
  | 'server-4'
  | 'server-5';

export interface ServerPreset {
  id: ServerRoomId;
  name: string;
  desc: string;
  scenario: ScenarioId;
  difficulty: Difficulty;
  maxPlayers: number;
}

export const ONLINE_SERVERS: ServerPreset[] = [
  {
    id: 'server-1',
    name: '初級者',
    desc: '気軽に楽しめるサーバー・入室後に時代を自由に選択',
    scenario: 'modern',
    difficulty: 'easy',
    maxPlayers: 12,
  },
  {
    id: 'server-2',
    name: '中級者',
    desc: 'バランスよく戦えるサーバー・入室後に時代を自由に選択',
    scenario: 'modern',
    difficulty: 'normal',
    maxPlayers: 12,
  },
  {
    id: 'server-3',
    name: '上級者',
    desc: '手ごたえを求める人向け・入室後に時代を自由に選択',
    scenario: 'modern',
    difficulty: 'normal',
    maxPlayers: 12,
  },
  {
    id: 'server-4',
    name: 'プロ',
    desc: '熟練プレイヤー向け・入室後に時代を自由に選択',
    scenario: 'modern',
    difficulty: 'hard',
    maxPlayers: 12,
  },
  {
    id: 'server-5',
    name: '神',
    desc: '最上位プレイヤー向け・入室後に時代を自由に選択',
    scenario: 'modern',
    difficulty: 'hard',
    maxPlayers: 12,
  },
];

export const SERVER_ROOM_IDS: ServerRoomId[] = ONLINE_SERVERS.map((s) => s.id);

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface OnlineRoomDoc {
  id: ServerRoomId;
  name: string;
  scenario: ScenarioId;
  difficulty: Difficulty;
  status: RoomStatus;
  hostUid: string;
  winnerNationId: string;
  matchId: string;
  elapsedSeconds: number;
  defcon: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OnlinePlayerDoc {
  uid: string;
  displayName: string;
  nationId: string;
  accessory: string;
  ready: boolean;
  isOnline: boolean;
  joinedAtMs: number;
  lastSeenMs: number;
}

export type OnlineActionType =
  | 'sendSquad'
  | 'upgrade'
  | 'recruit'
  | 'festival'
  | 'moveCapital'
  | 'fort'
  | 'artillery'
  | 'nuke'
  | 'tech'
  | 'gift'
  | 'nap'
  | 'alliance'
  | 'war'
  | 'peace'
  | 'annex'
  | 'callAlly'
  | 'pingAlly'
  | 'cede';

export interface OnlineActionDoc {
  id: string;
  uid: string;
  nationId: string;
  matchId: string;
  type: OnlineActionType;
  provinceId: string;
  targetId: string;
  subType: string;
  ratio: number;
}

export interface CompactProvinceSnapshot {
  o: string; // ownerId
  t: number; // troops (rounded)
  e: number; // economyLv
  a: number; // agriLv
  f: number; // factoryLv
  d: number; // fortLv
  m: number; // morale
  c: number; // isCapital (1 or 0)
  r?: number; // packed per-province unit research (4x2 bits)
  rp?: string; // active research progress e.g. "b1:6.5:8"
  sk?: string; // packed unit stock e.g. "1,0,2,0,1"
  pd?: string; // active production progress e.g. "f2:7.5:11"
}

export interface CompactSquadSnapshot {
  i: number;  // id
  fr: string; // fromId
  to: string; // toId
  t: number;  // troops
  p: number;  // progress (0..1)
  s: number;  // speed (progress/sec)
  r: number;  // isReinforce (1 or 0)
  u?: string; // unit short code ('b'|'s'|'f'|'p')
  lv?: number; // unit tier (1..3)
}

export interface CompactShellSnapshot {
  i: number;  // id
  tp: string; // targetProvinceId
  ox: number; // startX
  oy: number; // startY
  p: number;  // progress (0..1)
  d: number;  // duration (sec)
  k: number;  // kind (0 = artillery, 1 = nuke, 2 = bomber)
  lv?: number; // bomber tier (1..3)
}

export interface CompactNationSnapshot {
  g: number;  // gold
  f: number;  // food
  ak: number; // attackLv
  df: number; // defenseLv
  sp: number; // speedLv
  el: number; // eliminated (1 or 0)
  pp?: number; // political power
  pl?: string; // packed politics state
  st?: number; // stability (0..100)
  ws?: number; // war support (0..100)
  fc?: string; // packed focus state
  jf?: string; // packed war justifications
  wt?: number; // world tension (0..100, carried on host/first nation)
  q?: CompactSquadSnapshot[]; // active marching squads owned by this nation
  h?: CompactShellSnapshot[]; // active artillery/nuke/bomber shells fired by this nation
}

export interface OnlineWorldSnapshot {
  hostUid: string;
  matchId: string;
  seq: number;
  elapsedSeconds: number;
  defcon: 1 | 2 | 3 | 4 | 5;
  nukeThreat: number;
  provinces: Record<string, CompactProvinceSnapshot>;
  nations: Record<string, CompactNationSnapshot>;
}

export interface OnlineSessionInfo {
  roomId: ServerRoomId;
  roomName: string;
  matchId: string;
  myUid: string;
  myNationId: string;
  isHost: boolean;
  players: Array<{
    uid: string;
    displayName: string;
    nationId: string;
    accessory: AccessoryId | null;
    isOnline: boolean;
  }>;
  status: RoomStatus;
}
