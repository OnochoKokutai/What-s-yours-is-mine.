import { drawCountryBall } from './drawBall';
import {
  ACHIEVEMENTS,
  SCENARIOS,
  WORLD_EVENTS,
  BUBBLE_LINES,
  addVictoryRecord,
  getDisplayedAccessory,
  getNationTrait,
  instantiateWorldEvent,
  loadGameMeta,
  pickLine,
  saveGameMeta,
} from './gameContent';
import { SoundEngine } from './sound';
import {
  FOCUS_MAP,
  JUSTIFY_PP_COST,
  TENSION_FREE_WAR_THRESHOLD,
  computeFocusModifiers,
  computeJustifyDuration,
  computeSupplyMap,
  getInitialStability,
  getInitialWarSupport,
  getInitialWorldTension,
  getStabilityGoldMult,
  getStabilityPPMult,
  getWarSupportAttackMult,
  getWarSupportRegenMult,
  isFocusId,
  packFocusState,
  packJustifications,
  unpackFocusState,
  unpackJustifications,
  type FocusId,
} from './hoiSystems';
import {
  CONSCRIPTION_LAW_MAP,
  DECISION_MAP,
  ECONOMY_LAW_MAP,
  MINISTER_MAP,
  PP_MAX,
  computePoliticsModifiers,
  createDefaultPolitics,
  isConscriptionLawId,
  isDecisionId,
  isEconomyLawId,
  isMinisterId,
  normalizePolitics,
  packPolitics,
  unpackPolitics,
  type ConscriptionLawId,
  type DecisionId,
  type EconomyLawId,
  type MinisterId,
  type PoliticsModifiers,
} from './politics';
import {
  formatJapaneseTroops,
  parseTroopLabel,
  type StudyChapter,
  type StudyScenarioId,
} from './studyData';
import type {
  RtcRealtimeEvent,
  RtcShellEvent,
  RtcSquadEvent,
} from './onlineRtc';
import type {
  CompactNationSnapshot,
  CompactProvinceSnapshot,
  CompactShellSnapshot,
  CompactSquadSnapshot,
  OnlineActionDoc,
  OnlineActionType,
  OnlineSessionInfo,
  OnlineWorldSnapshot,
} from './onlineTypes';
import type {
  AccessoryDef,
  AccessoryId,
  AchievementDef,
  ActiveWorldEvent,
  AlliedPing,
  ArtilleryShell,
  BallMood,
  BubbleIcon,
  Difficulty,
  DiplomaticStatus,
  FloatingLabel,
  GameMetaData,
  GameState,
  HudSnapshot,
  MapParticle,
  MarchingSquad,
  NationState,
  NewsEntry,
  PowerTier,
  ProvinceState,
  RelationState,
  SaveSummary,
  ScenarioId,
  SpeechBubble,
  TimelapseFrame,
} from './types';
import { getNationFocusName, getNationUnitFlavor } from './nationFlavor';
import { getSeaRoute, isCoastalProvince, sampleSeaRoute } from './seaRouter';
import {
  BOMBER_SORTIE_SPECS,
  PRODUCTION_SPECS,
  RESEARCH_UNIT_IDS,
  TIER_ROMAN,
  UNIT_FROM_CODE,
  UNIT_RESEARCH_DEFS,
  UNIT_SHORT_CODE,
  createEmptyResearch,
  createEmptyStock,
  getUnitCounterLabel,
  getUnitDisplayName,
  getUnitStats,
  isCombatUnit,
  isNavalUnit,
  isResearchUnitType,
  isTransportUnit,
  isUnitInRange,
  isUnitType,
  normalizeResearch,
  normalizeStock,
  packActiveProduction,
  packActiveResearch,
  packResearch,
  packStock,
  pickBestTransportForRoute,
  unpackActiveProduction,
  unpackActiveResearch,
  unpackResearch,
  unpackStock,
  type ProvinceResearch,
  type ResearchTier,
  type ResearchUnitType,
  type UnitType,
} from './unitResearch';
import {
  GRATICULE_PATH_STR,
  MAP_HEIGHT,
  MAP_WIDTH,
  NATION_MAP,
  NATIONS,
  PROVINCE_MAP,
  PROVINCES,
  SPHERE_PATH_STR,
  getAreaCapBonus,
  getAreaDefenseMult,
  getAreaRegenMult,
  projectLonLat,
} from './worldData';

const STORAGE_KEY = 'countryballs_ww_best_v2';
const SAVE_SLOT_KEYS = [
  'countryballs_ww_save_v1', // スロット1（既存セーブデータをそのまま保持）
  'countryballs_ww_save_slot_1',
  'countryballs_ww_save_slot_2',
  'countryballs_ww_save_slot_3',
  'countryballs_ww_save_slot_4',
] as const;
export const MAX_SAVE_SLOTS = SAVE_SLOT_KEYS.length;
const AUTO_SAVE_INTERVAL = 30;
const CONQUEST_RATIO = 0.65;
const MAX_TIMELAPSE_FRAMES = 120;

function clampSaveSlot(slot: number): number {
  if (!Number.isFinite(slot)) return 0;
  return Math.max(0, Math.min(MAX_SAVE_SLOTS - 1, Math.floor(slot)));
}

function getSaveKey(slot: number): string {
  return SAVE_SLOT_KEYS[clampSaveSlot(slot)];
}

interface SavePayload {
  version: 1;
  savedAt: number;
  playerNationId: string;
  difficulty: Difficulty;
  scenario?: ScenarioId;
  speed: 0 | 1 | 2;
  elapsedSeconds: number;
  sendRatio: 0.25 | 0.5 | 0.75 | 1;
  selectedProvinceId: string | null;
  camX: number;
  camY: number;
  zoom: number;
  nextId: number;
  defcon?: 1 | 2 | 3 | 4 | 5;
  nukeThreat?: number;
  worldTension?: number;
  nukesUsed?: number;
  activeEvent?: ActiveWorldEvent | null;
  alliedPing?: AlliedPing | null;
  timelapse?: TimelapseFrame[];
  nations: Record<string, NationState>;
  provinces: Record<string, ProvinceState>;
  relations: Record<string, RelationState>;
  squads: MarchingSquad[];
  shells: ArtilleryShell[];
  news: NewsEntry[];
  stats: {
    captures: number;
    enemiesDefeated: number;
    alliancesFormed: number;
    nukesUsed?: number;
    bestWinSeconds: number | null;
  };
}

function readSavePayload(slot: number): SavePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getSaveKey(slot));
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SavePayload>;
    if (
      !data ||
      data.version !== 1 ||
      typeof data.playerNationId !== 'string' ||
      !NATION_MAP[data.playerNationId] ||
      !data.nations ||
      !data.provinces ||
      !data.relations
    ) {
      return null;
    }
    return data as SavePayload;
  } catch {
    return null;
  }
}

function buildSaveSummary(payload: SavePayload | null, slot: number): SaveSummary | null {
  if (!payload) return null;
  let playerProvinces = 0;
  for (const p of Object.values(payload.provinces)) {
    if (p && p.ownerId === payload.playerNationId) playerProvinces += 1;
  }
  const scenario: ScenarioId =
    payload.scenario && payload.scenario in SCENARIOS ? payload.scenario : 'modern';
  return {
    slot: clampSaveSlot(slot),
    savedAt: Number.isFinite(payload.savedAt) ? payload.savedAt : Date.now(),
    playerNationId: payload.playerNationId,
    scenario,
    difficulty:
      payload.difficulty === 'easy' || payload.difficulty === 'hard'
        ? payload.difficulty
        : 'normal',
    elapsedSeconds: Math.max(0, Math.floor(Number(payload.elapsedSeconds) || 0)),
    playerProvinces,
    totalProvinces: PROVINCES.length,
  };
}

export const COSTS = {
  economy: (lv: number) => 55 + lv * 45,
  agri: (lv: number) => 45 + lv * 38,
  factory: (lv: number) => 65 + lv * 52,
  festival: 45,
  moveCapital: 250,
  recruit: 50,
  recruitFood: 20,
  fort: (lv: number) => 55 + lv * 48,
  artillery: 160,
  nuke: 100000,
  techAttack: (lv: number) => 85 + lv * 65,
  techDefense: (lv: number) => 80 + lv * 60,
  techSpeed: (lv: number) => 70 + lv * 55,
  gift: 60,
  nap: 45,
  peace: 75,
  callAlly: 40,
};

function loadBestWin(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function saveBestWin(seconds: number): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = loadBestWin();
    if (prev === null || seconds < prev) {
      window.localStorage.setItem(STORAGE_KEY, String(Math.round(seconds)));
    }
  } catch {
    // ignore storage errors
  }
}

// Major regional powers given larger starting armies & visibility priority
const MAJOR_POWERS = new Set([
  '392', // Japan
  '840', // USA
  '156', // China
  '643', // Russia
  '276', // Germany
  '250', // France
  '826', // UK
  '076', // Brazil
  '356', // India
  '036', // Australia
  '124', // Canada
  '032', // Argentina
  '792', // Turkey
  '818', // Egypt
  '710', // South Africa
  '484', // Mexico
  '360', // Indonesia
  '380', // Italy
  '724', // Spain
  '616', // Poland
  '804', // Ukraine
  '682', // Saudi Arabia
  '364', // Iran
  '410', // South Korea
]);

export class WorldWarEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound = new SoundEngine();
  private onHudChange: (snapshot: HudSnapshot) => void;

  // Cached Path2D objects for real-world rendering & hit-testing
  private spherePath: Path2D;
  private graticulePath: Path2D;
  private provPaths: Map<string, Path2D> = new Map();

  // Fixed 2x supersampled world-space map caches (ZERO re-baking during pan/zoom!)
  private readonly cacheScale = 2;
  private terrainCacheCanvas: HTMLCanvasElement;
  private terrainCacheCtx: CanvasRenderingContext2D;
  private worldMapCanvas: HTMLCanvasElement;
  private worldMapCtx: CanvasRenderingContext2D;
  private cacheDirty = true;
  private cacheLastBakeTs = 0;

  private rafId: number | null = null;
  private lastTs = 0;
  private animTime = 0;
  private lastHudEmit = 0;

  // Camera state (logical map coordinates at center + zoom factor)
  private camX = MAP_WIDTH / 2;
  private camY = MAP_HEIGHT / 2;
  private zoom = 1;
  private targetCamX = MAP_WIDTH / 2;
  private targetCamY = MAP_HEIGHT / 2;
  private targetZoom = 1;

  private state: GameState = 'TITLE_MENU';
  private scenario: ScenarioId = 'modern';
  private difficulty: Difficulty = 'normal';
  private speed: 0 | 1 | 2 = 1;
  private elapsedSeconds = 0;
  private playerNationId = '392'; // Japan ISO code
  private sendRatio: 0.25 | 0.5 | 0.75 | 1 = 0.5;
  private victoryReason: 'conquest' | 'coalition' | null = null;
  private conquestTarget = Math.ceil(PROVINCES.length * CONQUEST_RATIO);

  // New global systems
  private defcon: 1 | 2 | 3 | 4 | 5 = 5;
  private nukeThreat = 0;
  private worldTension = 12;
  private supplyDirty = true;
  private supplyRecomputeTimer = 0;
  private incomingNukeAlert: string | null = null;
  private activeEvent: ActiveWorldEvent | null = null;
  private nextEventTimer = 34;
  private globalWarIdleTimer = 0;
  private alliedPing: AlliedPing | null = null;
  private speechBubbles: SpeechBubble[] = [];
  private timelapseFrames: TimelapseFrame[] = [];
  private timelapseTimer = 0;
  private meta: GameMetaData = loadGameMeta();
  private latestAchievement: AchievementDef | null = null;
  private latestAccessory: AccessoryDef | null = null;
  private achievementToastTimer = 0;

  private nations: Record<string, NationState> = {};
  private provinces: Record<string, ProvinceState> = {};
  private relations: Record<string, RelationState> = {};
  private squads: MarchingSquad[] = [];
  private shells: ArtilleryShell[] = [];
  private particles: MapParticle[] = [];
  private labels: FloatingLabel[] = [];
  private news: NewsEntry[] = [];

  private nextId = 1;
  private selectedProvinceId: string | null = '392';
  private lastOwnedProvinceId: string | null = '392';
  private selectedUnitType: UnitType = 'infantry';
  private hoveredProvinceId: string | null = null;

  // Pointer interaction state
  private dragFromId: string | null = null;
  private isPanning = false;
  private panStartScreenX = 0;
  private panStartScreenY = 0;
  private panStartCamX = 0;
  private panStartCamY = 0;
  private panMoved = false;
  private pointerMapX = 0;
  private pointerMapY = 0;
  private lastHoverTestTs = 0;
  private lastHoverX = -999;
  private lastHoverY = -999;
  private shakeTime = 0;
  private nukeFlash = 0;

  private stats = {
    captures: 0,
    enemiesDefeated: 0,
    alliancesFormed: 0,
    nukesUsed: 0,
    bestWinSeconds: loadBestWin(),
  };

  private saveSlots: Array<SaveSummary | null> = Array.from({ length: MAX_SAVE_SLOTS }, () => null);
  private activeSaveSlot: number | null = null;
  private saveInfo: SaveSummary | null = null;
  private lastSavedAt: number | null = null;
  private autoSaveTimer = 0;

  private prefersReducedMotion = false;

  // Online multiplayer mode state (never alters single-player saves or flow)
  private onlineMode = false;
  private onlineIsHost = false;
  private onlineMatchId = '';
  private onlineHumanNations: Set<string> = new Set();
  private onlinePlayerAccessories: Record<string, AccessoryId | null> = {};
  private onlineActionCallback:
    | ((action: Omit<OnlineActionDoc, 'id' | 'uid' | 'matchId'>) => void)
    | null = null;
  private onlineWinnerCallback:
    | ((winnerNationId: string, elapsedSeconds: number) => void)
    | null = null;
  private onlineRealtimeEventCallback:
    | ((event: RtcRealtimeEvent) => void)
    | null = null;

  // Historical Study Mode (学習モード) state — fully isolated from solo saves & online mode
  private studyMode = false;
  private studyScenario: StudyScenarioId = 'ww2';
  private studyChapter: StudyChapter | null = null;
  private studyTroopLabels: Record<string, string> = {};
  private studyTroopValues: Map<string, number> = new Map();
  private studyInitialTroops: Map<string, number> = new Map();
  private studySquadLabels: Map<number, string> = new Map();
  private studySquadMeta: Map<
    number,
    { amount: number; damage?: number; reinforce: boolean; capture: boolean }
  > = new Map();
  private studyShellDamage: Map<number, number> = new Map();
  private studyHighlightIds: Set<string> = new Set();
  private studyWarNations: Set<string> = new Set();
  private studyAllyNations: Set<string> = new Set();
  private studyTimers: number[] = [];
  private studyInitialOwners: Record<string, string> = {};
  private onlineRealtimeConnected = false;
  private onlineSeq = 0;
  private lastAppliedSeq = 0;
  private lastSnapshotHostUid = '';
  private lastSnapshotElapsed = -1;
  private lastElapsedAdvanceWallMs = 0;
  private staleSnapshotStreak = 0;
  private lastRafTickTs = 0;
  private lastHostSimTs = 0;
  private hostBgTimerId: number | null = null;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Failed to create 2D context');
    this.ctx = context;
    this.onHudChange = onHudChange;
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.spherePath = new Path2D(SPHERE_PATH_STR);
    this.graticulePath = new Path2D(GRATICULE_PATH_STR);
    for (const p of PROVINCES) {
      this.provPaths.set(p.id, new Path2D(p.pathStr));
    }

    this.terrainCacheCanvas = document.createElement('canvas');
    this.terrainCacheCanvas.width = MAP_WIDTH * this.cacheScale;
    this.terrainCacheCanvas.height = MAP_HEIGHT * this.cacheScale;
    const tCtx = this.terrainCacheCanvas.getContext('2d');
    if (!tCtx) throw new Error('Failed to create terrain cache context');
    this.terrainCacheCtx = tCtx;

    this.worldMapCanvas = document.createElement('canvas');
    this.worldMapCanvas.width = MAP_WIDTH * this.cacheScale;
    this.worldMapCanvas.height = MAP_HEIGHT * this.cacheScale;
    const wCtx = this.worldMapCanvas.getContext('2d');
    if (!wCtx) throw new Error('Failed to create world map cache context');
    this.worldMapCtx = wCtx;

    this.bakeStaticTerrain();
    this.resize();
    this.refreshSaveSlots();
    this.initWorld(this.playerNationId, this.difficulty);
    this.focusJapanImmediate();
    this.emitHud(true);
  }

  private focusJapanImmediate(): void {
    const jp = PROVINCE_MAP['392'];
    if (!jp) return;
    this.targetZoom = 5.0;
    this.targetCamX = jp.x;
    this.targetCamY = jp.y;
    this.clampCamera();
    this.camX = this.targetCamX;
    this.camY = this.targetCamY;
    this.zoom = this.targetZoom;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    const startNow = performance.now();
    this.lastTs = startNow;
    this.lastRafTickTs = startNow;
    this.lastHostSimTs = startNow;
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTs) / 1000));
      if (this.lastRafTickTs > 0 && now - this.lastRafTickTs > 1500) {
        // Re-bake terrain & borders after returning from a background tab or system sleep
        this.cacheDirty = true;
      }
      this.lastTs = now;
      this.lastRafTickTs = now;
      this.animTime += rawDt;

      // Frame-rate independent smooth camera interpolation (panning bypasses lerp for 1:1 response)
      if (!this.isPanning) {
        const lerp = this.prefersReducedMotion ? 1 : 1 - Math.exp(-rawDt * 13);
        this.camX += (this.targetCamX - this.camX) * lerp;
        this.camY += (this.targetCamY - this.camY) * lerp;
        this.zoom += (this.targetZoom - this.zoom) * lerp;
        if (Math.abs(this.targetCamX - this.camX) < 0.05) this.camX = this.targetCamX;
        if (Math.abs(this.targetCamY - this.camY) < 0.05) this.camY = this.targetCamY;
        if (Math.abs(this.targetZoom - this.zoom) < 0.0005) this.zoom = this.targetZoom;
      }

      if (this.state === 'PLAYING' && this.speed > 0) {
        if (this.onlineMode && this.onlineIsHost) {
          // Keep authoritative host clock at true 1.0x speed even during brief frame drops
          let remaining = Math.min(0.5, Math.max(0, (now - this.lastHostSimTs) / 1000));
          this.lastHostSimTs = now;
          while (remaining > 0.0001) {
            const sub = Math.min(0.05, remaining);
            this.step(sub * this.speed);
            remaining -= sub;
          }
        } else {
          this.step(rawDt * this.speed);
        }
      } else if (this.state === 'TITLE_MENU') {
        this.stepVisualsOnly(rawDt);
        this.lastHostSimTs = now;
      } else {
        this.stepVisualsOnly(rawDt * 0.5);
        this.lastHostSimTs = now;
      }

      this.render();
      if (now - this.lastHudEmit > 160) {
        this.emitHud(false);
        this.lastHudEmit = now;
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);

    // Fallback ticker so an online host tab keeps advancing even when backgrounded/hidden
    if (this.hostBgTimerId === null) {
      this.hostBgTimerId = window.setInterval(() => {
        if (!this.onlineMode || !this.onlineIsHost || this.state !== 'PLAYING' || this.speed <= 0) {
          return;
        }
        const now = performance.now();
        if (now - this.lastRafTickTs < 450) return;
        let remaining = Math.min(2.0, Math.max(0, (now - this.lastHostSimTs) / 1000));
        this.lastHostSimTs = now;
        while (remaining > 0.0001) {
          const sub = Math.min(0.05, remaining);
          this.step(sub * this.speed);
          remaining -= sub;
        }
      }, 250);
    }
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.hostBgTimerId !== null) {
      window.clearInterval(this.hostBgTimerId);
      this.hostBgTimerId = null;
    }
  }

  private dpr = 1;
  private cssWidth = MAP_WIDTH;
  private cssHeight = MAP_HEIGHT;

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(rect.width || MAP_WIDTH));
    const h = Math.max(200, Math.round(rect.height || MAP_HEIGHT));
    this.dpr = dpr;
    this.cssWidth = w;
    this.cssHeight = h;
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
  }

  private markMapDirty(): void {
    this.cacheDirty = true;
    this.supplyDirty = true;
  }

  // Camera helpers
  private clampCamera(): void {
    const halfW = MAP_WIDTH / (2 * this.targetZoom);
    const halfH = MAP_HEIGHT / (2 * this.targetZoom);
    const minX = Math.min(MAP_WIDTH / 2, halfW);
    const maxX = Math.max(MAP_WIDTH / 2, MAP_WIDTH - halfW);
    const minY = Math.min(MAP_HEIGHT / 2, halfH);
    const maxY = Math.max(MAP_HEIGHT / 2, MAP_HEIGHT - halfH);
    this.targetCamX = Math.max(minX, Math.min(maxX, this.targetCamX));
    this.targetCamY = Math.max(minY, Math.min(maxY, this.targetCamY));
  }

  public focusRegion(lon: number, lat: number, zoom: number): void {
    const [mx, my] = projectLonLat(lon, lat);
    this.targetZoom = Math.max(1, Math.min(14, zoom));
    this.targetCamX = mx;
    this.targetCamY = my;
    this.clampCamera();
    this.sound.playClick();
  }

  public focusProvince(provId: string, zoomLevel?: number): void {
    const p = PROVINCE_MAP[provId];
    if (!p) return;
    const z = zoomLevel ?? (p.area < 140 ? 3.4 : p.area < 450 ? 2.4 : p.area < 1500 ? 1.85 : 1.45);
    this.targetZoom = Math.max(1, Math.min(14, z));
    this.targetCamX = p.x;
    this.targetCamY = p.y;
    this.clampCamera();
  }

  public zoomBy(factor: number): void {
    this.targetZoom = Math.max(1, Math.min(14, this.targetZoom * factor));
    this.clampCamera();
    this.emitHud(true);
  }

  public resetCamera(): void {
    this.targetZoom = 1;
    this.targetCamX = MAP_WIDTH / 2;
    this.targetCamY = MAP_HEIGHT / 2;
    this.sound.playClick();
    this.emitHud(true);
  }

  private getCanvasTransform(): { scale: number; offsetX: number; offsetY: number } {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const fitScale = Math.min(cw / MAP_WIDTH, ch / MAP_HEIGHT);
    const scale = fitScale * this.zoom;
    const offsetX = cw / 2 - this.camX * scale;
    const offsetY = ch / 2 - this.camY * scale;
    return { scale, offsetX, offsetY };
  }

  private clientToMap(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const dprX = this.canvas.width / Math.max(1, rect.width);
    const dprY = this.canvas.height / Math.max(1, rect.height);
    const px = (clientX - rect.left) * dprX;
    const py = (clientY - rect.top) * dprY;
    const { scale, offsetX, offsetY } = this.getCanvasTransform();
    return {
      x: (px - offsetX) / scale,
      y: (py - offsetY) / scale,
    };
  }

  private relKey(a: string, b: string): string {
    return a < b ? `${a}:${b}` : `${b}:${a}`;
  }

  private getRelation(a: string, b: string): RelationState {
    const key = this.relKey(a, b);
    if (!this.relations[key]) {
      this.relations[key] = {
        status: 'neutral',
        opinion: Math.floor((Math.random() - 0.5) * 32),
        napTimer: 0,
        warTime: 0,
        giftCooldown: 0,
      };
    }
    return this.relations[key];
  }

  private pushNews(text: string, tone: NewsEntry['tone']): void {
    this.news.unshift({ id: this.nextId++, text, tone, time: this.elapsedSeconds });
    if (this.news.length > 20) this.news.length = 20;
  }

  private getNationName(nationId: string): string {
    return SCENARIOS[this.scenario].nationNameOverrides[nationId] ?? NATION_MAP[nationId]?.name ?? nationId;
  }

  private getNationAccent(nationId: string): string {
    return SCENARIOS[this.scenario].nationAccentOverrides[nationId] ?? NATION_MAP[nationId]?.accent ?? '#64748B';
  }

  private getNukeCost(nationId: string): number {
    const trait = getNationTrait(nationId);
    const scen = SCENARIOS[this.scenario];
    return Math.round(COSTS.nuke * (trait.nukeCostMult ?? 1) * scen.nukeCostMult);
  }

  public getTimelapseFrames(): TimelapseFrame[] {
    return this.timelapseFrames;
  }

  public getScenarioAccent(nationId: string): string {
    return this.getNationAccent(nationId);
  }

  public getScenarioNationName(nationId: string): string {
    return this.getNationName(nationId);
  }

  private recordTimelapseFrame(force = false): void {
    if (!force && this.timelapseFrames.length > 0) {
      const last = this.timelapseFrames[this.timelapseFrames.length - 1];
      if (this.elapsedSeconds - last.t < 7.5) return;
    }
    const owners: Record<string, string> = {};
    for (const [id, p] of Object.entries(this.provinces)) {
      owners[id] = p.ownerId;
    }
    this.timelapseFrames.push({ t: Math.floor(this.elapsedSeconds), owners });
    if (this.timelapseFrames.length > MAX_TIMELAPSE_FRAMES) {
      // Keep first frame, thin out every other older frame, keep tail crisp
      const kept: TimelapseFrame[] = [this.timelapseFrames[0]];
      for (let i = 1; i < this.timelapseFrames.length - 20; i += 2) {
        kept.push(this.timelapseFrames[i]);
      }
      for (let i = this.timelapseFrames.length - 20; i < this.timelapseFrames.length; i++) {
        kept.push(this.timelapseFrames[i]);
      }
      this.timelapseFrames = kept;
    }
  }

  private spawnBubble(
    provinceId: string,
    text: string,
    options?: { icon?: BubbleIcon; tone?: SpeechBubble['tone']; duration?: number }
  ): void {
    if (!this.provinces[provinceId]) return;
    // Replace any existing bubble on the same province to keep the map readable
    this.speechBubbles = this.speechBubbles.filter((b) => b.provinceId !== provinceId);
    this.speechBubbles.push({
      id: this.nextId++,
      provinceId,
      text,
      icon: options?.icon,
      tone: options?.tone ?? 'normal',
      life: 0,
      maxLife: options?.duration ?? 3.4,
    });
    if (this.speechBubbles.length > 10) {
      this.speechBubbles.shift();
    }
  }

  private unlockAchievement(id: string): void {
    if (this.meta.unlockedAchievements[id]) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.meta.unlockedAchievements[id] = Date.now();
    saveGameMeta(this.meta);
    this.latestAchievement = def;
    this.achievementToastTimer = 4.6;
    this.sound.playAchievement();
    this.pushNews(`実績解除：「${def.title}」`, 'peace');
    this.emitHud(true);
  }

  private initWorld(playerId: string, diff: Difficulty, scenarioId?: ScenarioId): void {
    this.scenario = scenarioId && scenarioId in SCENARIOS ? scenarioId : this.scenario;
    const scen = SCENARIOS[this.scenario];
    this.playerNationId = NATION_MAP[playerId] ? playerId : scen.defaultFocusNation;
    this.difficulty = diff;
    this.elapsedSeconds = 0;
    this.victoryReason = null;
    this.speed = 1;
    this.defcon = 5;
    this.nukeThreat = 0;
    this.worldTension = getInitialWorldTension(this.scenario);
    this.supplyDirty = true;
    this.incomingNukeAlert = null;
    this.activeEvent = null;
    this.nextEventTimer = 32 + Math.random() * 16;
    this.globalWarIdleTimer = 0;
    this.alliedPing = null;
    this.speechBubbles = [];
    this.timelapseFrames = [];
    this.timelapseTimer = 0;
    this.squads = [];
    this.shells = [];
    this.particles = [];
    this.labels = [];
    this.news = [];
    this.stats = {
      captures: 0,
      enemiesDefeated: 0,
      alliancesFormed: 0,
      nukesUsed: 0,
      bestWinSeconds: loadBestWin(),
    };

    const aiBaseTroops = diff === 'easy' ? 10 : diff === 'hard' ? 22 : 14;
    const aiStartGold = diff === 'easy' ? 70 : diff === 'hard' ? 190 : 110;

    this.nations = {};
    for (const n of NATIONS) {
      const isPlayer = n.id === this.playerNationId;
      const isMajor = MAJOR_POWERS.has(n.id);
      const trait = getNationTrait(n.id);
      const boost = scen.startBoosts[n.id];
      const baseGold = isPlayer ? 220 : isMajor ? aiStartGold + 40 : aiStartGold * 0.75;
      this.nations[n.id] = {
        id: n.id,
        gold: baseGold + (trait.startGoldBonus ?? 0) + (boost?.gold ?? 0),
        food: (isPlayer ? 160 : isMajor ? 115 : 80) + (trait.tier === 'superpower' ? 60 : trait.tier === 'great' ? 30 : 0),
        politicalPower: isPlayer || isMajor ? 100 : 60,
        politics: createDefaultPolitics(),
        stability: getInitialStability(isMajor),
        warSupport: getInitialWarSupport(this.scenario, isMajor),
        completedFocuses: [],
        activeFocus: null,
        warJustifications: [],
        tech: { attackLv: 1, defenseLv: 1, speedLv: 1 },
        eliminated: false,
        aiTimer: 2.0 + Math.random() * 7.5,
      };
    }

    // Track first owned province per nation so each empire gets a true capital
    const capitalAssigned = new Set<string>();
    this.provinces = {};
    for (const p of PROVINCES) {
      const ownerId =
        scen.initialOwners[p.id] && NATION_MAP[scen.initialOwners[p.id]]
          ? scen.initialOwners[p.id]
          : p.startingOwner;
      const isPlayer = ownerId === this.playerNationId;
      const isMajor = MAJOR_POWERS.has(ownerId);
      const trait = getNationTrait(ownerId);
      const boost = scen.startBoosts[ownerId];
      const isHomeland = p.id === ownerId;
      const areaFactor = Math.min(24, Math.floor(Math.sqrt(p.area) * 0.15));

      const baseTroops = isPlayer
        ? 28
        : (isMajor ? aiBaseTroops + 5 : aiBaseTroops - 2) + areaFactor;
      const homelandBonus = isHomeland ? (trait.startTroopBonus ?? 0) + (boost?.troops ?? 0) : Math.round(((trait.startTroopBonus ?? 0) + (boost?.troops ?? 0)) * 0.35);

      const shouldBeCapital = isHomeland || !capitalAssigned.has(ownerId);
      if (isHomeland) capitalAssigned.add(ownerId);

      this.provinces[p.id] = {
        id: p.id,
        ownerId,
        troops: Math.max(6, baseTroops + homelandBonus),
        economyLv: Math.min(5, Math.max(isMajor || isPlayer ? 2 : 1, isHomeland ? (trait.startEconLv ?? 1) + (boost?.econ ?? 0) : 1)),
        agriLv: Math.min(5, Math.max(isMajor || isPlayer ? 2 : 1, isHomeland ? (trait.startAgriLv ?? 1) + (boost?.agri ?? 0) : 1)),
        factoryLv: Math.min(5, Math.max(1, isHomeland ? (trait.startFactoryLv ?? 1) + (boost?.factory ?? 0) : 1)),
        fortLv: Math.min(4, isHomeland ? (trait.startFortLv ?? 0) + (boost?.fort ?? 0) : 0),
        morale: isPlayer ? 84 : 74,
        isCapital: shouldBeCapital && isHomeland,
        hitFlash: 0,
        moodTimer: 0,
        lastMood: 'calm',
        captureFlash: 0,
        research: createEmptyResearch(),
        activeResearch: null,
        stock: createEmptyStock(),
        activeProduction: null,
      };
    }
    this.selectedUnitType = 'infantry';
    this.lastOwnedProvinceId = this.playerNationId;

    // Mark eliminated nations (whose homeland starts annexed in historical scenarios)
    for (const n of NATIONS) {
      const hasLand = Object.values(this.provinces).some((p) => p.ownerId === n.id);
      this.nations[n.id].eliminated = !hasLand;
      if (hasLand && !capitalAssigned.has(n.id)) {
        const first = Object.values(this.provinces).find((p) => p.ownerId === n.id);
        if (first) first.isCapital = true;
      }
    }

    // If selected player nation got annexed in scenario, switch to scenario default
    if (this.nations[this.playerNationId]?.eliminated) {
      this.playerNationId = scen.defaultFocusNation;
    }

    this.relations = {};
    for (const [a, b, op] of scen.warmPairs) {
      if (NATION_MAP[a] && NATION_MAP[b]) {
        this.relations[this.relKey(a, b)] = {
          status: 'neutral',
          opinion: op,
          napTimer: 0,
          warTime: 0,
          giftCooldown: 0,
        };
      }
    }
    for (const [a, b] of scen.initialAlliances) {
      if (NATION_MAP[a] && NATION_MAP[b] && !this.nations[a].eliminated && !this.nations[b].eliminated) {
        this.relations[this.relKey(a, b)] = {
          status: 'alliance',
          opinion: 72,
          napTimer: 0,
          warTime: 0,
          giftCooldown: 0,
        };
      }
    }
    for (const [a, b] of scen.initialWars) {
      if (NATION_MAP[a] && NATION_MAP[b] && !this.nations[a].eliminated && !this.nations[b].eliminated) {
        this.relations[this.relKey(a, b)] = {
          status: 'war',
          opinion: -78,
          napTimer: 0,
          warTime: 0,
          giftCooldown: 0,
        };
      }
    }

    this.selectedProvinceId = this.provinces[this.playerNationId]?.ownerId === this.playerNationId
      ? this.playerNationId
      : Object.values(this.provinces).find((p) => p.ownerId === this.playerNationId)?.id ?? this.playerNationId;

    this.cacheLastBakeTs = 0;
    this.markMapDirty();
    this.recordTimelapseFrame(true);
    this.pushNews(
      `【${scen.yearLabel}・${scen.name}】${this.getNationName(this.playerNationId)}を率いて開戦！`,
      'info'
    );
  }

  public setScenario(scenarioId: ScenarioId): void {
    if (!(scenarioId in SCENARIOS)) return;
    this.scenario = scenarioId;
    const scen = SCENARIOS[scenarioId];
    this.sound.playClick();
    if (this.state === 'TITLE_MENU') {
      const targetNation =
        scen.initialOwners[this.playerNationId] ? scen.defaultFocusNation : this.playerNationId;
      this.playerNationId = targetNation;
      this.initWorld(targetNation, this.difficulty, scenarioId);
      this.focusProvince(this.playerNationId, this.getStartingZoom(this.playerNationId));
    }
    this.emitHud(true);
  }

  public setPlayerNation(nationId: string): void {
    if (!NATION_MAP[nationId]) return;
    if (this.state === 'TITLE_MENU' && this.nations[nationId]?.eliminated) {
      // If clicking an annexed colony province in a historical scenario, select its controlling empire
      const ownerId = this.provinces[nationId]?.ownerId;
      if (ownerId && !this.nations[ownerId]?.eliminated) {
        nationId = ownerId;
      }
    }
    this.playerNationId = nationId;
    this.selectedProvinceId = nationId;
    this.sound.playClick();
    if (this.state === 'TITLE_MENU') {
      this.initWorld(nationId, this.difficulty, this.scenario);
      this.focusProvince(nationId, this.getStartingZoom(nationId));
    }
    this.emitHud(true);
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.sound.playClick();
    if (this.state === 'TITLE_MENU') {
      this.initWorld(this.playerNationId, diff, this.scenario);
    }
    this.emitHud(true);
  }

  public startGame(nationId?: string, diff?: Difficulty): void {
    this.sound.unlock();
    this.sound.playWarHorn();
    const targetId = nationId ?? this.playerNationId;
    this.refreshSaveSlots();
    const emptySlot = this.saveSlots.findIndex((s) => s === null);
    this.activeSaveSlot = emptySlot !== -1 ? emptySlot : null;
    this.autoSaveTimer = 0;
    this.latestAccessory = null;
    this.initWorld(targetId, diff ?? this.difficulty, this.scenario);
    this.state = 'PLAYING';
    const targetProv = PROVINCE_MAP[this.playerNationId];
    if (targetProv && Math.hypot(this.camX - targetProv.x, this.camY - targetProv.y) > 90) {
      this.focusProvince(this.playerNationId, this.getStartingZoom(this.playerNationId));
    }
    this.emitHud(true);
  }

  private getStartingZoom(id: string): number {
    if (id === '643' || id === '840' || id === '076' || id === '156') return 1.55;
    if (id === '392') return 5.0;
    if (id === '410') return 2.85;
    if (id === '276' || id === '250' || id === '826' || id === '380' || id === '792' || id === '040') return 2.65;
    return 1.85;
  }

  private refreshSaveSlots(): void {
    const slots: Array<SaveSummary | null> = [];
    let latest: SaveSummary | null = null;
    for (let i = 0; i < MAX_SAVE_SLOTS; i += 1) {
      const summary = buildSaveSummary(readSavePayload(i), i);
      slots.push(summary);
      if (summary && (!latest || summary.savedAt > latest.savedAt)) {
        latest = summary;
      }
    }
    this.saveSlots = slots;
    this.saveInfo = latest;
    this.lastSavedAt = latest?.savedAt ?? null;
  }

  public saveGame(silent = false, slot?: number): boolean {
    if (this.studyMode || this.onlineMode) return false;
    if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return false;
    if (typeof window === 'undefined') return false;

    const targetSlot =
      typeof slot === 'number'
        ? clampSaveSlot(slot)
        : this.activeSaveSlot !== null
        ? clampSaveSlot(this.activeSaveSlot)
        : silent
        ? null
        : 0;
    if (targetSlot === null) return false;

    try {
      const savedAt = Date.now();
      const cleanProvinces: Record<string, ProvinceState> = {};
      for (const [id, p] of Object.entries(this.provinces)) {
        cleanProvinces[id] = {
          ...p,
          hitFlash: 0,
          captureFlash: 0,
        };
      }
      const payload: SavePayload = {
        version: 1,
        savedAt,
        playerNationId: this.playerNationId,
        difficulty: this.difficulty,
        scenario: this.scenario,
        speed: this.speed,
        elapsedSeconds: this.elapsedSeconds,
        sendRatio: this.sendRatio,
        selectedProvinceId: this.selectedProvinceId,
        camX: this.camX,
        camY: this.camY,
        zoom: this.zoom,
        nextId: this.nextId,
        defcon: this.defcon,
        nukeThreat: this.nukeThreat,
        worldTension: this.worldTension,
        nukesUsed: this.stats.nukesUsed,
        activeEvent: this.activeEvent,
        alliedPing: this.alliedPing,
        timelapse: this.timelapseFrames.slice(-MAX_TIMELAPSE_FRAMES),
        nations: this.nations,
        provinces: cleanProvinces,
        relations: this.relations,
        squads: this.squads,
        shells: this.shells,
        news: this.news.slice(0, 6),
        stats: { ...this.stats },
      };

      window.localStorage.setItem(getSaveKey(targetSlot), JSON.stringify(payload));
      this.activeSaveSlot = targetSlot;
      this.refreshSaveSlots();
      this.autoSaveTimer = 0;

      if (!silent) {
        this.sound.playClick();
        this.pushNews(`スロット ${targetSlot + 1} にセーブしました`, 'info');
      }
      this.emitHud(true);
      return true;
    } catch {
      if (!silent) {
        this.pushNews('セーブに失敗しました（容量不足の可能性があります）', 'war');
        this.emitHud(true);
      }
      return false;
    }
  }

  public loadGame(slot?: number): boolean {
    this.refreshSaveSlots();
    const targetSlot =
      typeof slot === 'number'
        ? clampSaveSlot(slot)
        : this.saveInfo?.slot ?? 0;
    const payload = readSavePayload(targetSlot);
    if (!payload) {
      this.refreshSaveSlots();
      this.emitHud(true);
      return false;
    }

    this.sound.unlock();
    this.sound.playClick();

    this.playerNationId = NATION_MAP[payload.playerNationId] ? payload.playerNationId : '392';
    this.scenario =
      payload.scenario && payload.scenario in SCENARIOS ? payload.scenario : 'modern';
    this.difficulty =
      payload.difficulty === 'easy' || payload.difficulty === 'hard'
        ? payload.difficulty
        : 'normal';
    this.speed = payload.speed === 0 || payload.speed === 2 ? payload.speed : 1;
    this.elapsedSeconds = Math.max(0, Number(payload.elapsedSeconds) || 0);
    this.sendRatio =
      payload.sendRatio === 0.25 ||
      payload.sendRatio === 0.5 ||
      payload.sendRatio === 0.75 ||
      payload.sendRatio === 1
        ? payload.sendRatio
        : 0.5;
    this.defcon =
      payload.defcon === 1 || payload.defcon === 2 || payload.defcon === 3 || payload.defcon === 4 || payload.defcon === 5
        ? payload.defcon
        : 5;
    this.nukeThreat = Number.isFinite(payload.nukeThreat) ? Math.max(0, Number(payload.nukeThreat)) : 0;
    this.worldTension = Number.isFinite(payload.worldTension)
      ? Math.max(0, Math.min(100, Number(payload.worldTension)))
      : getInitialWorldTension(this.scenario);
    this.supplyDirty = true;
    this.incomingNukeAlert = null;
    this.activeEvent = payload.activeEvent ?? null;
    this.alliedPing = payload.alliedPing ?? null;
    this.nextEventTimer = 28 + Math.random() * 14;
    this.globalWarIdleTimer = 0;
    this.speechBubbles = [];
    this.timelapseFrames = Array.isArray(payload.timelapse) ? payload.timelapse.slice(-MAX_TIMELAPSE_FRAMES) : [];
    this.victoryReason = null;
    this.autoSaveTimer = 0;

    // Restore nations safely with fallback defaults for any newly added country
    this.nations = {};
    for (const n of NATIONS) {
      const saved = payload.nations[n.id];
      const isMajor = MAJOR_POWERS.has(n.id);
      this.nations[n.id] = saved
        ? {
            id: n.id,
            gold: Number.isFinite(saved.gold) ? saved.gold : 95,
            food: Number.isFinite(saved.food) ? saved.food : 80,
            politicalPower: Number.isFinite(saved.politicalPower)
              ? Math.max(0, Math.min(PP_MAX, Number(saved.politicalPower)))
              : 80,
            politics: normalizePolitics(saved.politics),
            stability: Number.isFinite(saved.stability)
              ? Math.max(0, Math.min(100, Number(saved.stability)))
              : getInitialStability(isMajor),
            warSupport: Number.isFinite(saved.warSupport)
              ? Math.max(0, Math.min(100, Number(saved.warSupport)))
              : getInitialWarSupport(this.scenario, isMajor),
            completedFocuses: Array.isArray(saved.completedFocuses)
              ? saved.completedFocuses.filter((f): f is FocusId => isFocusId(f))
              : [],
            activeFocus:
              saved.activeFocus && isFocusId(saved.activeFocus.focusId)
                ? {
                    focusId: saved.activeFocus.focusId,
                    remaining: Math.max(0, Number(saved.activeFocus.remaining) || 0),
                    duration: Math.max(1, Number(saved.activeFocus.duration) || FOCUS_MAP[saved.activeFocus.focusId].durationSec),
                  }
                : null,
            warJustifications: Array.isArray(saved.warJustifications) ? [...saved.warJustifications] : [],
            tech: {
              attackLv: Math.max(1, Math.min(5, Math.floor(saved.tech?.attackLv || 1))),
              defenseLv: Math.max(1, Math.min(5, Math.floor(saved.tech?.defenseLv || 1))),
              speedLv: Math.max(1, Math.min(5, Math.floor(saved.tech?.speedLv || 1))),
            },
            eliminated: Boolean(saved.eliminated),
            aiTimer: Number.isFinite(saved.aiTimer) ? saved.aiTimer : 3,
          }
        : {
            id: n.id,
            gold: 95,
            food: 80,
            politicalPower: 80,
            politics: createDefaultPolitics(),
            stability: getInitialStability(isMajor),
            warSupport: getInitialWarSupport(this.scenario, isMajor),
            completedFocuses: [],
            activeFocus: null,
            warJustifications: [],
            tech: { attackLv: 1, defenseLv: 1, speedLv: 1 },
            eliminated: false,
            aiTimer: 3 + Math.random() * 5,
          };
    }

    // Restore provinces safely with fallback for any missing id
    this.provinces = {};
    for (const p of PROVINCES) {
      const saved = payload.provinces[p.id];
      const validOwner =
        saved && typeof saved.ownerId === 'string' && NATION_MAP[saved.ownerId]
          ? saved.ownerId
          : p.startingOwner;
      this.provinces[p.id] = saved
        ? {
            id: p.id,
            ownerId: validOwner,
            troops: Number.isFinite(saved.troops) ? Math.max(0, saved.troops) : 10,
            economyLv: Math.max(1, Math.min(5, Math.floor(saved.economyLv || 1))),
            agriLv: Math.max(1, Math.min(5, Math.floor(saved.agriLv || 1))),
            factoryLv: Math.max(1, Math.min(5, Math.floor(saved.factoryLv || 1))),
            fortLv: Math.max(0, Math.min(4, Math.floor(saved.fortLv || 0))),
            morale: Number.isFinite(saved.morale) ? Math.max(20, Math.min(100, saved.morale)) : 75,
            isCapital: Boolean(saved.isCapital),
            hitFlash: 0,
            moodTimer: 0,
            lastMood: 'calm',
            captureFlash: 0,
            research: normalizeResearch(saved.research),
            activeResearch: saved.activeResearch && isResearchUnitType(saved.activeResearch.unit)
              ? {
                  unit: saved.activeResearch.unit,
                  targetTier: Math.max(1, Math.min(3, Math.floor(saved.activeResearch.targetTier || 1))) as 1 | 2 | 3,
                  remaining: Math.max(0, Number(saved.activeResearch.remaining) || 0),
                  duration: Math.max(1, Number(saved.activeResearch.duration) || 8),
                }
              : null,
            stock: normalizeStock(saved.stock),
            activeProduction:
              saved.activeProduction && isResearchUnitType(saved.activeProduction.unit)
                ? {
                    unit: saved.activeProduction.unit,
                    tier: Math.max(1, Math.min(3, Math.floor(saved.activeProduction.tier || 1))) as 1 | 2 | 3,
                    remaining: Math.max(0, Number(saved.activeProduction.remaining) || 0),
                    duration: Math.max(
                      1,
                      Number(saved.activeProduction.duration) ||
                        PRODUCTION_SPECS[saved.activeProduction.unit][
                          Math.max(1, Math.min(3, Math.floor(saved.activeProduction.tier || 1))) as 1 | 2 | 3
                        ].durationSec
                    ),
                  }
                : null,
          }
        : {
            id: p.id,
            ownerId: p.startingOwner,
            troops: 10,
            economyLv: 1,
            agriLv: 1,
            factoryLv: 1,
            fortLv: 0,
            morale: 74,
            isCapital: true,
            hitFlash: 0,
            moodTimer: 0,
            lastMood: 'calm',
            captureFlash: 0,
            research: createEmptyResearch(),
            activeResearch: null,
            stock: createEmptyStock(),
            activeProduction: null,
          };
    }

    // Restore relations
    this.relations = {};
    for (const [key, rel] of Object.entries(payload.relations)) {
      if (!rel) continue;
      this.relations[key] = {
        status:
          rel.status === 'war' || rel.status === 'nap' || rel.status === 'alliance'
            ? rel.status
            : 'neutral',
        opinion: Number.isFinite(rel.opinion) ? Math.max(-100, Math.min(100, rel.opinion)) : 0,
        napTimer: Number.isFinite(rel.napTimer) ? Math.max(0, rel.napTimer) : 0,
        warTime: Number.isFinite(rel.warTime) ? Math.max(0, rel.warTime) : 0,
        giftCooldown: Number.isFinite(rel.giftCooldown) ? Math.max(0, rel.giftCooldown) : 0,
      };
    }

    this.squads = Array.isArray(payload.squads)
      ? payload.squads.filter((s) => s && PROVINCE_MAP[s.fromId] && PROVINCE_MAP[s.toId] && NATION_MAP[s.ownerId])
      : [];
    this.shells = Array.isArray(payload.shells)
      ? payload.shells.filter((s) => s && PROVINCE_MAP[s.targetProvinceId] && NATION_MAP[s.ownerId])
      : [];
    this.particles = [];
    this.labels = [];
    this.news = Array.isArray(payload.news) ? payload.news.slice(0, 6) : [];
    this.nextId = Number.isFinite(payload.nextId) && payload.nextId > 0 ? payload.nextId : 100;

    const currentBest = loadBestWin();
    const savedBest = payload.stats?.bestWinSeconds ?? null;
    this.stats = {
      captures: Number(payload.stats?.captures) || 0,
      enemiesDefeated: Number(payload.stats?.enemiesDefeated) || 0,
      alliancesFormed: Number(payload.stats?.alliancesFormed) || 0,
      nukesUsed: Number(payload.stats?.nukesUsed ?? payload.nukesUsed) || 0,
      bestWinSeconds:
        currentBest !== null && savedBest !== null
          ? Math.min(currentBest, savedBest)
          : currentBest ?? savedBest,
    };
    if (this.timelapseFrames.length === 0) {
      this.recordTimelapseFrame(true);
    }

    this.selectedProvinceId =
      payload.selectedProvinceId && PROVINCE_MAP[payload.selectedProvinceId]
        ? payload.selectedProvinceId
        : this.playerNationId;

    this.targetZoom = Math.max(1, Math.min(14, Number(payload.zoom) || this.getStartingZoom(this.playerNationId)));
    this.targetCamX = Number.isFinite(payload.camX) ? payload.camX : PROVINCE_MAP[this.playerNationId]?.x ?? MAP_WIDTH / 2;
    this.targetCamY = Number.isFinite(payload.camY) ? payload.camY : PROVINCE_MAP[this.playerNationId]?.y ?? MAP_HEIGHT / 2;
    this.clampCamera();
    this.camX = this.targetCamX;
    this.camY = this.targetCamY;
    this.zoom = this.targetZoom;

    this.state = this.speed === 0 ? 'PAUSED' : 'PLAYING';
    this.activeSaveSlot = targetSlot;
    this.refreshSaveSlots();
    this.cacheLastBakeTs = 0;
    this.markMapDirty();
    this.pushNews(`スロット ${targetSlot + 1} を読み込みました`, 'info');
    this.emitHud(true);
    return true;
  }

  public deleteSave(slot?: number): void {
    const targetSlot =
      typeof slot === 'number'
        ? clampSaveSlot(slot)
        : this.saveInfo?.slot ?? 0;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(getSaveKey(targetSlot));
      } catch {
        // ignore storage errors
      }
    }
    if (this.activeSaveSlot === targetSlot) {
      this.activeSaveSlot = null;
    }
    this.refreshSaveSlots();
    this.sound.playClick();
    this.emitHud(true);
  }

  public startOnlineGame(params: {
    nationId: string;
    scenario: ScenarioId;
    difficulty: Difficulty;
    isHost: boolean;
    matchId: string;
    players: OnlineSessionInfo['players'];
    onLocalAction: (action: Omit<OnlineActionDoc, 'id' | 'uid' | 'matchId'>) => void;
    onMatchFinished?: (winnerNationId: string, elapsedSeconds: number) => void;
    onRealtimeEvent?: (event: RtcRealtimeEvent) => void;
  }): void {
    this.sound.unlock();
    this.sound.playWarHorn();
    this.clearStudyTimers();
    this.studyMode = false;
    this.studyChapter = null;
    this.onlineMode = true;
    this.onlineIsHost = params.isHost;
    this.onlineMatchId = params.matchId;
    this.onlineSeq = 0;
    this.lastAppliedSeq = 0;
    this.lastSnapshotHostUid = '';
    this.lastSnapshotElapsed = -1;
    this.lastElapsedAdvanceWallMs = Date.now();
    this.staleSnapshotStreak = 0;
    this.onlineRealtimeConnected = false;
    this.lastHostSimTs = performance.now();
    this.onlineActionCallback = params.onLocalAction;
    this.onlineWinnerCallback = params.onMatchFinished ?? null;
    this.onlineRealtimeEventCallback = params.onRealtimeEvent ?? null;
    this.updateOnlinePlayers(params.players, params.isHost);
    this.activeSaveSlot = null;
    this.autoSaveTimer = 0;
    this.latestAccessory = null;
    this.scenario = params.scenario;
    this.difficulty = params.difficulty;
    this.initWorld(params.nationId, params.difficulty, params.scenario);
    this.state = 'PLAYING';
    this.speed = 1;
    this.focusProvince(this.playerNationId, this.getStartingZoom(this.playerNationId));
    this.emitHud(true);
  }

  public setOnlineRealtimeConnected(connected: boolean): void {
    this.onlineRealtimeConnected = connected;
  }

  private emitRealtimeSquad(sq: MarchingSquad): void {
    if (!this.onlineMode || !this.onlineIsHost || !this.onlineRealtimeEventCallback) return;
    this.onlineRealtimeEventCallback({
      kind: 'squad',
      data: {
        id: sq.id,
        ownerId: sq.ownerId,
        fromId: sq.fromId,
        toId: sq.toId,
        troops: Math.max(1, Math.round(sq.troops)),
        speed: sq.speed,
        isReinforce: sq.isReinforce,
        unitType: sq.unitType ?? 'infantry',
        unitTier: sq.unitTier ?? 0,
      },
    });
  }

  private emitRealtimeShell(sh: ArtilleryShell): void {
    if (!this.onlineMode || !this.onlineIsHost || !this.onlineRealtimeEventCallback) return;
    this.onlineRealtimeEventCallback({
      kind: 'shell',
      data: {
        id: sh.id,
        ownerId: sh.ownerId,
        startX: sh.startX,
        startY: sh.startY,
        endX: sh.endX,
        endY: sh.endY,
        targetProvinceId: sh.targetProvinceId,
        duration: sh.duration,
        kind: sh.kind === 'nuke' ? 'nuke' : sh.kind === 'bomber' ? 'bomber' : 'artillery',
        ...(sh.kind === 'bomber' && sh.tier ? { tier: sh.tier } : {}),
      },
    });
  }

  public applyRealtimeSquad(ev: RtcSquadEvent): void {
    if (!this.onlineMode || this.onlineIsHost) return;
    const srcDef = PROVINCE_MAP[ev.fromId];
    const dstDef = PROVINCE_MAP[ev.toId];
    if (!srcDef || !dstDef || !NATION_MAP[ev.ownerId]) return;
    const remoteId = -(Math.abs(Math.floor(Number(ev.id) || 0)) + 1);
    if (this.squads.some((s) => s.id === remoteId)) return;
    // Remove matching optimistic local copy to avoid doubled sprites
    this.squads = this.squads.filter(
      (ls) =>
        !(
          ls.id > 0 &&
          ls.ownerId === ev.ownerId &&
          ls.fromId === ev.fromId &&
          ls.toId === ev.toId &&
          ls.progress < 0.75
        )
    );
    this.squads.push({
      id: remoteId,
      ownerId: ev.ownerId,
      fromId: ev.fromId,
      toId: ev.toId,
      troops: Math.max(1, Math.round(Number(ev.troops) || 1)),
      progress: 0,
      speed: Math.max(0.05, Number(ev.speed) || 0.25),
      startX: srcDef.x,
      startY: srcDef.y,
      endX: dstDef.x,
      endY: dstDef.y,
      isReinforce: Boolean(ev.isReinforce),
      unitType: isUnitType(ev.unitType) ? ev.unitType : 'infantry',
      unitTier: Math.max(0, Math.min(3, Math.floor(Number(ev.unitTier) || 0))) as ResearchTier,
    });
  }

  public applyRealtimeShell(ev: RtcShellEvent): void {
    if (!this.onlineMode || this.onlineIsHost) return;
    const targetDef = PROVINCE_MAP[ev.targetProvinceId];
    if (!targetDef || !NATION_MAP[ev.ownerId]) return;
    const remoteId = -(Math.abs(Math.floor(Number(ev.id) || 0)) + 1);
    if (this.shells.some((s) => s.id === remoteId)) return;
    const kind: 'artillery' | 'nuke' | 'bomber' =
      ev.kind === 'nuke' ? 'nuke' : ev.kind === 'bomber' ? 'bomber' : 'artillery';
    const tier =
      kind === 'bomber'
        ? (Math.max(1, Math.min(3, Math.floor(Number(ev.tier) || 1))) as ResearchTier)
        : undefined;
    // Remove matching optimistic local copy to avoid doubled shells
    this.shells = this.shells.filter(
      (lsh) =>
        !(
          lsh.id > 0 &&
          lsh.ownerId === ev.ownerId &&
          lsh.targetProvinceId === ev.targetProvinceId &&
          (lsh.kind ?? 'artillery') === kind
        )
    );
    this.shells.push({
      id: remoteId,
      ownerId: ev.ownerId,
      startX: Number.isFinite(ev.startX) ? ev.startX : targetDef.x,
      startY: Number.isFinite(ev.startY) ? ev.startY : targetDef.y,
      endX: Number.isFinite(ev.endX) ? ev.endX : targetDef.x,
      endY: Number.isFinite(ev.endY) ? ev.endY : targetDef.y,
      targetProvinceId: ev.targetProvinceId,
      progress: 0,
      duration: Math.max(0.2, Number(ev.duration) || 0.7),
      damage: kind === 'nuke' ? 9999 : 12,
      kind,
      ...(tier ? { tier } : {}),
    });
    if (kind === 'nuke') {
      this.sound.playSiren();
    } else if (kind === 'bomber') {
      this.sound.playMarch();
    } else {
      this.sound.playBoom(0.45);
    }
  }

  public updateOnlinePlayers(
    players: OnlineSessionInfo['players'],
    isHost: boolean
  ): void {
    const becameHost = !this.onlineIsHost && isHost;
    this.onlineIsHost = isHost;
    if (becameHost) {
      // Continue snapshot sequence monotonically after host migration
      this.onlineSeq = Math.max(this.onlineSeq, this.lastAppliedSeq);
      this.lastHostSimTs = performance.now();
    }
    this.onlineHumanNations = new Set(players.map((p) => p.nationId));
    if (this.onlineMode && this.playerNationId) {
      this.onlineHumanNations.add(this.playerNationId);
    }
    const accMap: Record<string, AccessoryId | null> = {};
    for (const p of players) {
      accMap[p.nationId] = p.accessory ?? null;
    }
    this.onlinePlayerAccessories = accMap;
  }

  public switchPlayerNation(nationId: string): boolean {
    if (!NATION_MAP[nationId]) return false;
    const owned = Object.values(this.provinces).filter((p) => p.ownerId === nationId);
    if (owned.length === 0) return false;

    this.playerNationId = nationId;
    this.nations[nationId].eliminated = false;
    if (this.onlineMode) {
      this.onlineHumanNations.add(nationId);
    }
    const capital = owned.find((p) => p.isCapital) ?? owned[0];
    this.selectedProvinceId = capital.id;
    this.focusProvince(capital.id, this.getStartingZoom(nationId));

    if (!this.onlineMode && this.state === 'DEFEAT') {
      this.state = 'PLAYING';
      this.speed = 1;
    }

    this.markMapDirty();
    this.sound.playClick();
    this.pushNews(`${this.getNationName(nationId)}として参戦しました`, 'info');
    this.emitHud(true);
    return true;
  }

  public exitOnlineMode(): void {
    this.onlineMode = false;
    this.onlineIsHost = false;
    this.onlineMatchId = '';
    this.onlineHumanNations.clear();
    this.onlinePlayerAccessories = {};
    this.onlineActionCallback = null;
    this.onlineWinnerCallback = null;
    this.onlineRealtimeEventCallback = null;
    this.onlineRealtimeConnected = false;
    this.onlineSeq = 0;
    this.lastAppliedSeq = 0;
    this.lastSnapshotHostUid = '';
    this.lastSnapshotElapsed = -1;
    this.lastElapsedAdvanceWallMs = 0;
    this.staleSnapshotStreak = 0;
    this.state = 'TITLE_MENU';
    this.speed = 1;
    this.initWorld(this.playerNationId, this.difficulty, this.scenario);
    this.focusProvince(this.playerNationId, this.getStartingZoom(this.playerNationId));
    this.emitHud(true);
  }

  public exportOnlineSnapshot(): OnlineWorldSnapshot {
    this.onlineSeq += 1;
    const provinces: Record<string, CompactProvinceSnapshot> = {};
    for (const [id, p] of Object.entries(this.provinces)) {
      const rPacked = packResearch(p.research);
      const rpPacked = packActiveResearch(p.activeResearch);
      const skPacked = packStock(p.stock);
      const pdPacked = packActiveProduction(p.activeProduction);
      provinces[id] = {
        o: p.ownerId,
        t: Math.max(0, Math.round(p.troops)),
        e: p.economyLv,
        a: p.agriLv,
        f: p.factoryLv,
        d: p.fortLv,
        m: Math.max(20, Math.min(100, Math.round(p.morale))),
        c: p.isCapital ? 1 : 0,
        ...(rPacked > 0 ? { r: rPacked } : {}),
        ...(rpPacked ? { rp: rpPacked } : {}),
        ...(skPacked ? { sk: skPacked } : {}),
        ...(pdPacked ? { pd: pdPacked } : {}),
      };
    }
    const nations: Record<string, CompactNationSnapshot> = {};
    let tensionAttached = false;
    for (const [id, n] of Object.entries(this.nations)) {
      const packedPol = packPolitics(n.politics);
      const packedFocus = packFocusState(n.completedFocuses, n.activeFocus);
      const packedJust = packJustifications(n.warJustifications);
      const ppVal = Math.max(0, Math.min(PP_MAX, Math.round(n.politicalPower ?? 0)));
      const wtField = !tensionAttached ? { wt: Math.round(this.worldTension) } : {};
      tensionAttached = true;
      nations[id] = {
        g: Math.max(0, Math.round(n.gold)),
        f: Math.max(0, Math.round(n.food)),
        ak: n.tech.attackLv,
        df: n.tech.defenseLv,
        sp: n.tech.speedLv,
        el: n.eliminated ? 1 : 0,
        ...(ppVal > 0 ? { pp: ppVal } : {}),
        ...(packedPol ? { pl: packedPol } : {}),
        ...(Number.isFinite(n.stability) ? { st: Math.round(n.stability!) } : {}),
        ...(Number.isFinite(n.warSupport) ? { ws: Math.round(n.warSupport!) } : {}),
        ...(packedFocus ? { fc: packedFocus } : {}),
        ...(packedJust ? { jf: packedJust } : {}),
        ...wtField,
      };
    }

    // Embed up to 60 active marching squads inside each owner nation (no rules change needed)
    const maxSyncedSquads = 60;
    let squadCount = 0;
    for (const sq of this.squads) {
      if (squadCount >= maxSyncedSquads) break;
      const entry = nations[sq.ownerId];
      if (!entry) continue;
      if (!entry.q) entry.q = [];
      const uCode = sq.unitType ? UNIT_SHORT_CODE[sq.unitType] : '';
      entry.q.push({
        i: sq.id,
        fr: sq.fromId,
        to: sq.toId,
        t: Math.max(1, Math.round(sq.troops)),
        p: Math.max(0, Math.min(0.99, Math.round(sq.progress * 100) / 100)),
        s: Math.max(0.05, Math.round(sq.speed * 1000) / 1000),
        r: sq.isReinforce ? 1 : 0,
        ...(uCode ? { u: uCode, lv: sq.unitTier ?? 1 } : {}),
      } satisfies CompactSquadSnapshot);
      squadCount += 1;
    }

    // Embed up to 24 active artillery/nuke shells (prioritize nukes first)
    const sortedShells = [...this.shells].sort((a, b) => (b.kind === 'nuke' ? 1 : 0) - (a.kind === 'nuke' ? 1 : 0));
    let shellCount = 0;
    for (const sh of sortedShells) {
      if (shellCount >= 24) break;
      const entry = nations[sh.ownerId];
      if (!entry) continue;
      if (!entry.h) entry.h = [];
      entry.h.push({
        i: sh.id,
        tp: sh.targetProvinceId,
        ox: Math.round(sh.startX),
        oy: Math.round(sh.startY),
        p: Math.max(0, Math.min(0.99, Math.round(sh.progress * 100) / 100)),
        d: Math.max(0.2, Math.round(sh.duration * 100) / 100),
        k: sh.kind === 'nuke' ? 1 : sh.kind === 'bomber' ? 2 : 0,
        ...(sh.kind === 'bomber' && sh.tier ? { lv: sh.tier } : {}),
      } satisfies CompactShellSnapshot);
      shellCount += 1;
    }

    return {
      hostUid: '',
      matchId: this.onlineMatchId,
      seq: this.onlineSeq,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      defcon: this.defcon,
      nukeThreat: Math.round(this.nukeThreat),
      provinces,
      nations,
    };
  }

  public applyOnlineSnapshot(snapshot: OnlineWorldSnapshot): void {
    if (!this.onlineMode || this.onlineIsHost) return;
    if (snapshot.matchId !== this.onlineMatchId) return;
    const incomingHostUid = typeof snapshot.hostUid === 'string' ? snapshot.hostUid : '';
    const hostChanged = incomingHostUid !== '' && incomingHostUid !== this.lastSnapshotHostUid;
    if (!hostChanged && snapshot.seq <= this.lastAppliedSeq) return;
    if (hostChanged) {
      this.lastSnapshotHostUid = incomingHostUid;
      this.lastSnapshotElapsed = -1;
      this.staleSnapshotStreak = 0;
    }
    this.lastAppliedSeq = snapshot.seq;

    const nowWall = Date.now();
    const snapElapsed = Math.max(0, Number(snapshot.elapsedSeconds) || 0);
    if (hostChanged || this.lastSnapshotElapsed < 0 || snapElapsed > this.lastSnapshotElapsed) {
      this.staleSnapshotStreak = 0;
      this.lastSnapshotElapsed = snapElapsed;
      this.lastElapsedAdvanceWallMs = nowWall;
      this.elapsedSeconds = snapElapsed;
    } else if (nowWall - this.lastElapsedAdvanceWallMs > 2400) {
      // Only treat host as stalled if wall clock passes >2.4s without elapsedSeconds advancing
      // (180ms WebRTC snapshots naturally share the same integer second briefly)
      this.staleSnapshotStreak += 1;
    }
    // If an older host client is frozen (e.g. backgrounded tab before refresh),
    // skip overwriting advancing local resources so gold never rubber-bands forever.
    const ignoreFrozenResources = this.staleSnapshotStreak >= 1;

    if (
      snapshot.defcon === 1 ||
      snapshot.defcon === 2 ||
      snapshot.defcon === 3 ||
      snapshot.defcon === 4 ||
      snapshot.defcon === 5
    ) {
      this.defcon = snapshot.defcon;
    }
    this.nukeThreat = Math.max(0, Number(snapshot.nukeThreat) || 0);

    let mapChanged = false;
    if (snapshot.provinces && typeof snapshot.provinces === 'object') {
      for (const [id, cp] of Object.entries(snapshot.provinces)) {
        const p = this.provinces[id];
        if (!p || !cp) continue;
        if (typeof cp.o === 'string' && NATION_MAP[cp.o] && p.ownerId !== cp.o) {
          p.ownerId = cp.o;
          p.captureFlash = 1;
          mapChanged = true;
        }
        if (!ignoreFrozenResources && Number.isFinite(cp.t)) p.troops = Math.max(0, cp.t);
        if (Number.isFinite(cp.e)) p.economyLv = Math.max(1, Math.min(5, cp.e));
        if (Number.isFinite(cp.a)) p.agriLv = Math.max(1, Math.min(5, cp.a));
        if (Number.isFinite(cp.f)) p.factoryLv = Math.max(1, Math.min(5, cp.f));
        if (Number.isFinite(cp.d)) p.fortLv = Math.max(0, Math.min(4, cp.d));
        if (!ignoreFrozenResources && Number.isFinite(cp.m)) p.morale = Math.max(20, Math.min(100, cp.m));
        p.isCapital = Boolean(cp.c);
        if (cp.r !== undefined) {
          p.research = unpackResearch(cp.r);
        } else if (!p.research) {
          p.research = createEmptyResearch();
        }
        if (cp.rp) {
          p.activeResearch = unpackActiveResearch(cp.rp);
        } else if (!ignoreFrozenResources) {
          p.activeResearch = null;
        }
        if (cp.sk !== undefined) {
          p.stock = unpackStock(cp.sk);
        } else if (!ignoreFrozenResources) {
          p.stock = createEmptyStock();
        }
        if (cp.pd) {
          p.activeProduction = unpackActiveProduction(cp.pd);
        } else if (!ignoreFrozenResources) {
          p.activeProduction = null;
        }
      }
    }

    const incomingSquadIds = new Set<number>();
    const incomingShellIds = new Set<number>();
    const existingSquadById = new Map<number, MarchingSquad>();
    for (const sq of this.squads) {
      if (sq.id < 0) existingSquadById.set(sq.id, sq);
    }
    const existingShellById = new Map<number, ArtilleryShell>();
    for (const sh of this.shells) {
      if (sh.id < 0) existingShellById.set(sh.id, sh);
    }

    if (snapshot.nations && typeof snapshot.nations === 'object') {
      for (const [id, cn] of Object.entries(snapshot.nations)) {
        const n = this.nations[id];
        if (!n || !cn) continue;
        if (!ignoreFrozenResources) {
          if (Number.isFinite(cn.g)) n.gold = Math.max(0, cn.g);
          if (Number.isFinite(cn.f)) n.food = Math.max(0, cn.f);
          if (Number.isFinite(cn.pp)) n.politicalPower = Math.max(0, Math.min(PP_MAX, Number(cn.pp)));
          if (typeof cn.pl === 'string') {
            n.politics = unpackPolitics(cn.pl, n.politics);
          } else if (cn.pl === undefined) {
            n.politics = unpackPolitics('', n.politics);
          }
          if (Number.isFinite(cn.st)) n.stability = Math.max(0, Math.min(100, Number(cn.st)));
          if (Number.isFinite(cn.ws)) n.warSupport = Math.max(0, Math.min(100, Number(cn.ws)));
          if (typeof cn.fc === 'string') {
            const uf = unpackFocusState(cn.fc);
            n.completedFocuses = uf.completed;
            n.activeFocus = uf.active;
          } else if (cn.fc === undefined) {
            n.completedFocuses = [];
            n.activeFocus = null;
          }
          if (typeof cn.jf === 'string') {
            n.warJustifications = unpackJustifications(cn.jf);
          } else if (cn.jf === undefined) {
            n.warJustifications = [];
          }
        }
        if (Number.isFinite(cn.wt)) {
          this.worldTension = Math.max(0, Math.min(100, Number(cn.wt)));
        }
        if (Number.isFinite(cn.ak)) n.tech.attackLv = Math.max(1, Math.min(5, cn.ak));
        if (Number.isFinite(cn.df)) n.tech.defenseLv = Math.max(1, Math.min(5, cn.df));
        if (Number.isFinite(cn.sp)) n.tech.speedLv = Math.max(1, Math.min(5, cn.sp));
        n.eliminated = Boolean(cn.el);

        // Merge live marching squads (AI + other players) using negative IDs
        if (Array.isArray(cn.q)) {
          for (const cs of cn.q) {
            if (!cs || !PROVINCE_MAP[cs.fr] || !PROVINCE_MAP[cs.to]) continue;
            const remoteId = -(Math.abs(Math.floor(Number(cs.i) || 0)) + 1);
            incomingSquadIds.add(remoteId);
            const cur = existingSquadById.get(remoteId);
            const targetProgress = Math.max(0, Math.min(0.99, Number(cs.p) || 0));
            const speed = Math.max(0.05, Number(cs.s) || 0.25);
            const troops = Math.max(1, Math.round(Number(cs.t) || 1));
            if (cur) {
              cur.troops = troops;
              cur.speed = speed;
              // Gently resync only when drift is noticeable so marching stays silky smooth
              if (Math.abs(cur.progress - targetProgress) > 0.22) {
                cur.progress = targetProgress;
              }
            } else {
              // Remove matching optimistic local guest copy to avoid doubled sprites
              this.squads = this.squads.filter(
                (ls) =>
                  !(
                    ls.id > 0 &&
                    ls.ownerId === id &&
                    ls.fromId === cs.fr &&
                    ls.toId === cs.to &&
                    ls.progress < 0.75
                  )
              );
              const srcDef = PROVINCE_MAP[cs.fr];
              const dstDef = PROVINCE_MAP[cs.to];
              const uType: UnitType = cs.u && UNIT_FROM_CODE[cs.u] ? UNIT_FROM_CODE[cs.u] : 'infantry';
              const uTier = (Math.max(0, Math.min(3, Math.floor(Number(cs.lv) || 0)))) as ResearchTier;
              this.squads.push({
                id: remoteId,
                ownerId: id,
                fromId: cs.fr,
                toId: cs.to,
                troops,
                progress: targetProgress,
                speed,
                startX: srcDef.x,
                startY: srcDef.y,
                endX: dstDef.x,
                endY: dstDef.y,
                isReinforce: Boolean(cs.r),
                unitType: uType,
                unitTier: uTier,
              });
            }
          }
        }

        // Merge live artillery & nuke shells using negative IDs
        if (Array.isArray(cn.h)) {
          for (const csh of cn.h) {
            if (!csh || !PROVINCE_MAP[csh.tp]) continue;
            const remoteId = -(Math.abs(Math.floor(Number(csh.i) || 0)) + 1);
            incomingShellIds.add(remoteId);
            const cur = existingShellById.get(remoteId);
            const targetProgress = Math.max(0, Math.min(0.99, Number(csh.p) || 0));
            const duration = Math.max(0.2, Number(csh.d) || 0.7);
              const kind: 'artillery' | 'nuke' | 'bomber' =
                csh.k === 1 ? 'nuke' : csh.k === 2 ? 'bomber' : 'artillery';
              const tier =
                kind === 'bomber'
                  ? (Math.max(1, Math.min(3, Math.floor(Number(csh.lv) || 1))) as ResearchTier)
                  : undefined;
              if (cur) {
                if (Math.abs(cur.progress - targetProgress) > 0.25) {
                  cur.progress = targetProgress;
                }
              } else {
                // Remove matching optimistic local guest copy to avoid doubled shells
                this.shells = this.shells.filter(
                  (lsh) =>
                    !(
                      lsh.id > 0 &&
                      lsh.ownerId === id &&
                      lsh.targetProvinceId === csh.tp &&
                      (lsh.kind ?? 'artillery') === kind
                    )
                );
                const targetDef = PROVINCE_MAP[csh.tp];
                this.shells.push({
                  id: remoteId,
                  ownerId: id,
                  startX: Number.isFinite(csh.ox) ? csh.ox : targetDef.x,
                  startY: Number.isFinite(csh.oy) ? csh.oy : targetDef.y,
                  endX: targetDef.x,
                  endY: targetDef.y,
                  targetProvinceId: csh.tp,
                  progress: targetProgress,
                  duration,
                  damage: kind === 'nuke' ? 9999 : 12,
                  kind,
                  ...(tier ? { tier } : {}),
                });
                if (targetProgress < 0.45) {
                  if (kind === 'nuke') {
                    this.sound.playSiren();
                  } else if (kind === 'bomber') {
                    this.sound.playMarch();
                  } else {
                    this.sound.playBoom(0.45);
                  }
                }
              }
          }
        }
      }
    }

    if (!ignoreFrozenResources) {
      // Prune remote squads/shells that already finished on the host
      // (Keep freshly arrived WebRTC units with progress < 0.25 so instant events never flicker out)
      this.squads = this.squads.filter(
        (sq) =>
          sq.id > 0 ||
          incomingSquadIds.has(sq.id) ||
          (this.onlineRealtimeConnected && sq.progress < 0.25)
      );
      this.shells = this.shells.filter(
        (sh) =>
          sh.id > 0 ||
          incomingShellIds.has(sh.id) ||
          (this.onlineRealtimeConnected && sh.progress < 0.25)
      );
    }

    if (mapChanged) {
      this.markMapDirty();
    }
    // On high-frequency WebRTC snapshots, let the regular 160ms loop emit HUD smoothly
    if (!this.onlineRealtimeConnected || mapChanged) {
      this.emitHud(true);
    }
  }

  private emitOnlineAction(
    type: OnlineActionType,
    payload: {
      provinceId?: string;
      targetId?: string;
      subType?: string;
      ratio?: number;
    } = {}
  ): void {
    if (!this.onlineMode || this.onlineIsHost || !this.onlineActionCallback) return;
    this.onlineActionCallback({
      nationId: this.playerNationId,
      type,
      provinceId: payload.provinceId ?? '',
      targetId: payload.targetId ?? '',
      subType: payload.subType ?? '',
      ratio: payload.ratio ?? 0.5,
    });
  }

  public applyRemoteAction(action: OnlineActionDoc): void {
    if (!this.onlineMode || !this.onlineIsHost) return;
    if (action.matchId !== this.onlineMatchId) return;
    const actorId = action.nationId;
    const actor = this.nations[actorId];
    if (!actor || actor.eliminated) return;

    switch (action.type) {
      case 'sendSquad': {
        const src = this.provinces[action.provinceId];
        if (!src || src.ownerId !== actorId) return;
        const ratio = Math.max(0.1, Math.min(1, Number(action.ratio) || 0.5));
        const unit = isUnitType(action.subType) ? action.subType : undefined;
        this.trySendSquad(action.provinceId, action.targetId, ratio, true, unit);
        break;
      }
      case 'upgrade': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId !== actorId) return;
        if (action.subType === 'economy' && p.economyLv < 5) {
          const cost = COSTS.economy(p.economyLv);
          if (actor.gold >= cost) {
            actor.gold -= cost;
            p.economyLv += 1;
          }
        } else if (action.subType === 'agri' && p.agriLv < 5) {
          const cost = COSTS.agri(p.agriLv);
          if (actor.gold >= cost) {
            actor.gold -= cost;
            p.agriLv += 1;
            p.morale = Math.min(100, p.morale + 4);
          }
        } else if (action.subType === 'factory' && p.factoryLv < 5) {
          const cost = COSTS.factory(p.factoryLv);
          if (actor.gold >= cost) {
            actor.gold -= cost;
            p.factoryLv += 1;
          }
        }
        break;
      }
      case 'festival': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId !== actorId || p.morale >= 100) return;
        if (actor.gold >= COSTS.festival) {
          actor.gold -= COSTS.festival;
          p.morale = Math.min(100, p.morale + 22);
        }
        break;
      }
      case 'moveCapital': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId !== actorId || p.isCapital) return;
        if (actor.gold >= COSTS.moveCapital) {
          actor.gold -= COSTS.moveCapital;
          for (const prov of Object.values(this.provinces)) {
            if (prov.ownerId === actorId) prov.isCapital = false;
          }
          p.isCapital = true;
          p.morale = Math.min(100, p.morale + 12);
        }
        break;
      }
      case 'recruit': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId !== actorId) return;
        if (actor.gold < COSTS.recruit || actor.food < COSTS.recruitFood) return;
        const cap = this.getProvinceCap(p);
        if (p.troops >= cap) return;
        actor.gold -= COSTS.recruit;
        actor.food -= COSTS.recruitFood;
        p.troops += Math.min(12, Math.max(1, Math.ceil(cap - p.troops)));
        break;
      }
      case 'fort': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId !== actorId || p.fortLv >= 4) return;
        const cost = COSTS.fort(p.fortLv);
        if (actor.gold >= cost) {
          actor.gold -= cost;
          p.fortLv += 1;
        }
        break;
      }
      case 'tech': {
        if (action.subType.startsWith('res:')) {
          const u = action.subType.slice(4);
          if (isResearchUnitType(u) && action.provinceId) {
            this.executeStartResearch(actorId, action.provinceId, u, true);
          }
          break;
        }
        if (action.subType.startsWith('prd:')) {
          const u = action.subType.slice(4);
          if (isResearchUnitType(u) && action.provinceId) {
            this.executeStartProduction(actorId, action.provinceId, u, true);
          }
          break;
        }
        if (action.subType.startsWith('p:c:')) {
          const lawId = action.subType.slice(4);
          if (isConscriptionLawId(lawId)) {
            this.executeSetConscriptionLaw(actorId, lawId, true);
          }
          break;
        }
        if (action.subType.startsWith('p:e:')) {
          const lawId = action.subType.slice(4);
          if (isEconomyLawId(lawId)) {
            this.executeSetEconomyLaw(actorId, lawId, true);
          }
          break;
        }
        if (action.subType.startsWith('p:m:')) {
          const minId = action.subType.slice(4);
          if (isMinisterId(minId)) {
            this.executeAppointMinister(actorId, minId, true);
          }
          break;
        }
        if (action.subType.startsWith('p:d:')) {
          const raw = action.subType.slice(4);
          const decId = raw === 'em_con' ? 'emergency_conscription' : raw;
          if (isDecisionId(decId)) {
            this.executeDecisionImpl(actorId, decId, true);
          }
          break;
        }
        if (action.subType.startsWith('f:s:')) {
          const fid = action.subType.slice(4);
          if (isFocusId(fid)) {
            this.executeStartFocus(actorId, fid, true);
          }
          break;
        }
        if (action.subType.startsWith('j:')) {
          const tid = action.subType.slice(2);
          if (this.nations[tid]) {
            this.executeStartJustifyWar(actorId, tid, true);
          }
          break;
        }
        if (action.subType === 'attack' && actor.tech.attackLv < 5) {
          const c = COSTS.techAttack(actor.tech.attackLv);
          if (actor.gold >= c) {
            actor.gold -= c;
            actor.tech.attackLv += 1;
          }
        } else if (action.subType === 'defense' && actor.tech.defenseLv < 5) {
          const c = COSTS.techDefense(actor.tech.defenseLv);
          if (actor.gold >= c) {
            actor.gold -= c;
            actor.tech.defenseLv += 1;
          }
        } else if (action.subType === 'speed' && actor.tech.speedLv < 5) {
          const c = COSTS.techSpeed(actor.tech.speedLv);
          if (actor.gold >= c) {
            actor.gold -= c;
            actor.tech.speedLv += 1;
          }
        }
        break;
      }
      case 'artillery': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId === actorId) return;
        const rel = this.getRelation(actorId, p.ownerId);
        if (rel.status === 'alliance' || rel.status === 'nap') return;
        const targetDef = PROVINCE_MAP[p.id];
        if (!targetDef) return;

        // Suisei dive-bomber strike reuses 'artillery' action type (no Firestore rules change)
        if (action.subType === 'bomber') {
          let launchProv = action.targetId ? this.provinces[action.targetId] : null;
          if (!launchProv || launchProv.ownerId !== actorId || (launchProv.research?.bomber ?? 0) < 1) {
            launchProv =
              Object.values(this.provinces)
                .filter((pr) => pr.ownerId === actorId && (pr.research?.bomber ?? 0) >= 1)
                .sort((a, b) => (b.research?.bomber ?? 0) - (a.research?.bomber ?? 0))[0] ?? null;
          }
          if (!launchProv) return;
          const tier = (launchProv.research?.bomber ?? 0) as ResearchTier;
          if (tier < 1) return;
          const spec = BOMBER_SORTIE_SPECS[tier as 1 | 2 | 3];
          if (actor.gold < spec.sortieGold) return;
          const originDef = PROVINCE_MAP[launchProv.id];
          if (!originDef) return;
          actor.gold -= spec.sortieGold;
          if (rel.status !== 'war') {
            rel.status = 'war';
            rel.opinion = Math.max(-100, rel.opinion - 35);
            this.markMapDirty();
          }
          const dist = Math.hypot(targetDef.x - originDef.x, targetDef.y - originDef.y);
          const duration = Math.max(2.2, Math.min(8.5, (dist / 85) * spec.durationMult));
          const bomberShell: ArtilleryShell = {
            id: this.nextId++,
            ownerId: actorId,
            startX: originDef.x,
            startY: originDef.y,
            endX: targetDef.x,
            endY: targetDef.y,
            targetProvinceId: p.id,
            progress: 0,
            duration,
            damage: spec.damage + actor.tech.attackLv * 2,
            kind: 'bomber',
            tier,
          };
          this.shells.push(bomberShell);
          this.emitRealtimeShell(bomberShell);
          break;
        }

        // Standard artillery is strictly limited to adjacent provinces
        if (actor.gold < COSTS.artillery) return;
        const adjOriginId = targetDef.neighbors.find((nbId) => this.provinces[nbId]?.ownerId === actorId);
        if (!adjOriginId) return;
        const originDef = PROVINCE_MAP[adjOriginId];
        if (!originDef) return;

        actor.gold -= COSTS.artillery;
        if (rel.status !== 'war') {
          rel.status = 'war';
          rel.opinion = Math.max(-100, rel.opinion - 35);
          this.markMapDirty();
        }
        const artShell: ArtilleryShell = {
          id: this.nextId++,
          ownerId: actorId,
          startX: originDef.x,
          startY: originDef.y,
          endX: targetDef.x,
          endY: targetDef.y,
          targetProvinceId: p.id,
          progress: 0,
          duration: 0.7,
          damage: 10 + actor.tech.attackLv * 2,
          kind: 'artillery',
        };
        this.shells.push(artShell);
        this.emitRealtimeShell(artShell);
        break;
      }
      case 'nuke': {
        const p = this.provinces[action.provinceId];
        if (!p || p.ownerId === actorId) return;
        const nukeCost = this.getNukeCost(actorId);
        if (actor.gold < nukeCost) return;
        const targetDef = PROVINCE_MAP[p.id];
        if (!targetDef) return;
        let originDef = PROVINCE_MAP[actorId] ?? targetDef;
        let bestDist = Infinity;
        for (const prov of Object.values(this.provinces)) {
          if (prov.ownerId !== actorId) continue;
          const d = PROVINCE_MAP[prov.id];
          const dist = Math.hypot(d.x - targetDef.x, d.y - targetDef.y);
          if (dist < bestDist) {
            bestDist = dist;
            originDef = d;
          }
        }
        actor.gold -= nukeCost;
        const rel = this.getRelation(actorId, p.ownerId);
        if (rel.status !== 'war') {
          rel.status = 'war';
          rel.napTimer = 0;
          rel.warTime = 0;
          this.markMapDirty();
        }
        rel.opinion = -100;
        this.nukeThreat += 35;
        this.defcon = Math.max(1, this.defcon - 1) as 1 | 2 | 3 | 4 | 5;
        const nukeShell: ArtilleryShell = {
          id: this.nextId++,
          ownerId: actorId,
          startX: originDef.x,
          startY: originDef.y,
          endX: targetDef.x,
          endY: targetDef.y,
          targetProvinceId: p.id,
          progress: 0,
          duration: 1.45,
          damage: 9999,
          kind: 'nuke',
        };
        this.shells.push(nukeShell);
        this.emitRealtimeShell(nukeShell);
        this.pushNews(
          `${this.getNationName(actorId)}が${this.getNationName(p.ownerId)}へ${SCENARIOS[this.scenario].nukeLabel}を発射！`,
          'war'
        );
        this.sound.playSiren();
        break;
      }
      case 'gift': {
        if (!this.nations[action.targetId]) return;
        const rel = this.getRelation(actorId, action.targetId);
        if (actor.gold < COSTS.gift || rel.giftCooldown > 0) return;
        actor.gold -= COSTS.gift;
        rel.opinion = Math.min(100, rel.opinion + 26);
        rel.giftCooldown = 8;
        break;
      }
      case 'nap': {
        if (!this.nations[action.targetId]) return;
        const rel = this.getRelation(actorId, action.targetId);
        if (rel.status !== 'neutral' || actor.gold < COSTS.nap || rel.opinion < -10) return;
        actor.gold -= COSTS.nap;
        rel.status = 'nap';
        rel.napTimer = 70;
        rel.opinion = Math.min(100, rel.opinion + 16);
        break;
      }
      case 'alliance': {
        if (!this.nations[action.targetId]) return;
        const rel = this.getRelation(actorId, action.targetId);
        if (rel.status === 'war' || rel.status === 'alliance' || rel.opinion < 45) return;
        rel.status = 'alliance';
        rel.napTimer = 0;
        rel.opinion = Math.min(100, rel.opinion + 15);
        this.markMapDirty();
        break;
      }
      case 'war': {
        if (!this.nations[action.targetId]) return;
        const rel = this.getRelation(actorId, action.targetId);
        if (rel.status === 'war') return;
        rel.status = 'war';
        rel.napTimer = 0;
        rel.warTime = 0;
        rel.opinion = Math.max(-100, rel.opinion - 48);
        this.addWorldTension(8);
        this.adjustWarSupport(action.targetId, 12);
        this.markMapDirty();
        this.pushNews(
          `${this.getNationName(actorId)}が${this.getNationName(action.targetId)}に宣戦布告！`,
          'war'
        );
        break;
      }
      case 'peace': {
        if (!this.nations[action.targetId]) return;
        const rel = this.getRelation(actorId, action.targetId);
        if (rel.status !== 'war') return;
        const free =
          this.getNationTroops(actorId) >= this.getNationTroops(action.targetId) * 1.15 ||
          rel.warTime > 25;
        const cost = free ? 0 : COSTS.peace;
        if (actor.gold < cost) return;
        actor.gold -= cost;
        rel.status = 'neutral';
        rel.warTime = 0;
        rel.opinion = Math.min(20, rel.opinion + 20);
        this.markMapDirty();
        break;
      }
      case 'annex': {
        const targetProvs = Object.values(this.provinces).filter(
          (p) => p.ownerId === action.targetId
        );
        if (targetProvs.length !== 1) return;
        const reqMult = this.getAnnexRequiredMultiplier(actorId);
        if (this.getNationTroops(actorId) < this.getNationTroops(action.targetId) * reqMult) return;
        const p = targetProvs[0];
        p.ownerId = actorId;
        p.isCapital = false;
        p.captureFlash = 1;
        p.morale = Math.max(55, p.morale - 15);
        this.nations[action.targetId].eliminated = true;
        this.markMapDirty();
        this.checkVictory();
        break;
      }
      case 'callAlly': {
        const rel = this.getRelation(actorId, action.targetId);
        if (rel.status !== 'alliance' || actor.gold < COSTS.callAlly) return;
        for (const p of Object.values(this.provinces)) {
          if (p.ownerId !== action.targetId || p.troops < 6) continue;
          const enemyNeighbor = PROVINCE_MAP[p.id].neighbors.find((nbId) => {
            const nb = this.provinces[nbId];
            if (nb.ownerId === action.targetId || nb.ownerId === actorId) return false;
            return this.getRelation(actorId, nb.ownerId).status === 'war';
          });
          if (enemyNeighbor) {
            actor.gold -= COSTS.callAlly;
            this.trySendSquad(p.id, enemyNeighbor, 0.55, true);
            break;
          }
        }
        break;
      }
      case 'pingAlly':
        break;
      case 'cede': {
        this.executeCedeProvince(actorId, action.provinceId, action.targetId, true);
        break;
      }
    }
    this.emitHud(true);
  }

  private clearStudyTimers(): void {
    for (const id of this.studyTimers) {
      window.clearTimeout(id);
    }
    this.studyTimers = [];
  }

  private resetStudyNumbers(chapter: StudyChapter): void {
    this.studyTroopLabels = { ...chapter.troopLabels };
    this.studyTroopValues.clear();
    this.studyInitialTroops.clear();
    for (const [id, label] of Object.entries(chapter.troopLabels)) {
      const parsed = parseTroopLabel(label);
      if (parsed !== null) {
        this.studyTroopValues.set(id, parsed);
        this.studyInitialTroops.set(id, parsed);
      }
    }
    for (const [provId, ownerId] of Object.entries(this.studyInitialOwners)) {
      const prov = this.provinces[provId];
      if (prov) {
        prov.ownerId = ownerId;
        prov.hitFlash = 0;
        prov.captureFlash = 0;
        prov.moodTimer = 0;
      }
    }
    this.markMapDirty();
  }

  public getStudyTroopSnapshot(): Record<string, { current: number; initial: number; label: string }> {
    const out: Record<string, { current: number; initial: number; label: string }> = {};
    for (const [id, initial] of this.studyInitialTroops.entries()) {
      const current = this.studyTroopValues.get(id) ?? initial;
      out[id] = {
        current,
        initial,
        label: this.studyTroopLabels[id] ?? formatJapaneseTroops(current),
      };
    }
    return out;
  }

  private setStudyTroopValue(id: string, nextVal: number): void {
    const clamped = Math.max(10000, Math.round(nextVal));
    this.studyTroopValues.set(id, clamped);
    this.studyTroopLabels[id] = formatJapaneseTroops(clamped);
  }

  private scheduleStudyAnimations(chapter: StudyChapter): void {
    this.clearStudyTimers();
    this.squads = [];
    this.shells = [];
    this.particles = [];
    this.labels = [];
    this.speechBubbles = [];
    this.studySquadLabels.clear();
    this.studySquadMeta.clear();
    this.studyShellDamage.clear();
    this.resetStudyNumbers(chapter);

    for (const b of chapter.bubbles ?? []) {
      const tone =
        b.tone === 'war' || b.tone === 'peace' || b.tone === 'panic' || b.tone === 'gold'
          ? b.tone
          : 'normal';
      this.spawnBubble(b.provinceId, b.text, {
        tone,
        duration: 6.2,
      });
    }

    for (const atk of chapter.attacks) {
      const delayMs = Math.max(80, Math.round((atk.delay ?? 0.25) * 600));
      const timerId = window.setTimeout(() => {
        if (!this.studyMode || this.studyChapter?.id !== chapter.id) return;
        const fromDef = PROVINCE_MAP[atk.from];
        const toDef = PROVINCE_MAP[atk.to];
        if (!fromDef || !toDef) return;
        const amount = parseTroopLabel(atk.troopsLabel) ?? 200000;
        const isReinforce = Boolean(atk.reinforce);
        // Deduct attacker expedition force on launch so both sides visibly shift right away
        const srcCur = this.studyTroopValues.get(atk.from);
        if (!isReinforce && srcCur !== undefined && srcCur > 40000) {
          const sentCost = Math.min(Math.round(srcCur * 0.28), Math.round(amount * 0.42));
          if (sentCost >= 10000) {
            this.setStudyTroopValue(atk.from, srcCur - sentCost);
            this.spawnLabel(fromDef.x, fromDef.y - 16, `出撃 -${formatJapaneseTroops(sentCost)}`, '#FDE047');
          }
        }
        const sqId = this.nextId++;
        this.studySquadLabels.set(sqId, atk.troopsLabel);
        this.studySquadMeta.set(sqId, {
          amount,
          damage: atk.damage,
          reinforce: isReinforce,
          capture: Boolean(atk.capture),
        });
        this.squads.push({
          id: sqId,
          ownerId: atk.owner,
          fromId: atk.from,
          toId: atk.to,
          startX: fromDef.x,
          startY: fromDef.y,
          endX: toDef.x,
          endY: toDef.y,
          progress: 0,
          speed: Math.max(0.42, (atk.speed ?? 0.34) * 1.45),
          troops: Math.max(1, Math.round(amount / 10000)),
          isReinforce,
        });
        this.sound.playMarch();
      }, delayMs);
      this.studyTimers.push(timerId);
    }

    for (const sh of chapter.shells ?? []) {
      const delayMs = Math.max(100, Math.round((sh.delay ?? 0.8) * 600));
      const timerId = window.setTimeout(() => {
        if (!this.studyMode || this.studyChapter?.id !== chapter.id) return;
        const fromDef = PROVINCE_MAP[sh.from];
        const toDef = PROVINCE_MAP[sh.to];
        if (!fromDef || !toDef) return;
        if (sh.kind === 'nuke') {
          this.sound.playSiren();
          this.pushNews('【歴史再現】原子爆弾投下！', 'war');
        }
        const shId = this.nextId++;
        if (typeof sh.damage === 'number' && sh.damage > 0) {
          this.studyShellDamage.set(shId, sh.damage);
        }
        this.shells.push({
          id: shId,
          ownerId: sh.owner,
          startX: fromDef.x,
          startY: fromDef.y,
          endX: toDef.x,
          endY: toDef.y,
          progress: 0,
          duration: (sh.duration ?? (sh.kind === 'nuke' ? 2.2 : 1.0)) * 0.82,
          targetProvinceId: sh.to,
          damage: sh.damage ?? 0,
          kind: sh.kind,
        });
      }, delayMs);
      this.studyTimers.push(timerId);
    }
  }

  public startStudyMode(scenario: StudyScenarioId, chapter: StudyChapter): void {
    this.sound.unlock();
    this.sound.playClick();
    if (this.onlineMode) {
      this.exitOnlineMode();
    }
    this.studyMode = true;
    this.studyScenario = scenario;
    this.activeSaveSlot = null;
    this.autoSaveTimer = 0;
    this.latestAchievement = null;
    this.latestAccessory = null;
    this.applyStudyChapter(chapter, scenario);
  }

  public applyStudyChapter(chapter: StudyChapter, scenario?: StudyScenarioId): void {
    if (scenario) this.studyScenario = scenario;
    this.studyMode = true;
    this.studyChapter = chapter;
    this.scenario = this.studyScenario;
    this.clearStudyTimers();

    const focusId = NATION_MAP[chapter.camera.focus] ? chapter.camera.focus : '276';
    this.initWorld(focusId, 'normal', this.studyScenario);

    // Apply historical frontline territory overrides for this chapter
    if (chapter.owners) {
      for (const [provId, ownerId] of Object.entries(chapter.owners)) {
        const prov = this.provinces[provId];
        if (prov && NATION_MAP[ownerId]) {
          prov.ownerId = ownerId;
        }
      }
    }
    // Snapshot initial chapter ownership so Replay resets any captured territories cleanly
    this.studyInitialOwners = {};
    for (const [provId, prov] of Object.entries(this.provinces)) {
      this.studyInitialOwners[provId] = prov.ownerId;
    }

    // Recompute clean diplomatic blocs for this exact historical chapter
    this.relations = {};
    this.studyWarNations.clear();
    this.studyAllyNations.clear();
    for (const [a, b] of chapter.alliances) {
      if (!NATION_MAP[a] || !NATION_MAP[b]) continue;
      this.relations[this.relKey(a, b)] = {
        status: 'alliance',
        opinion: 85,
        napTimer: 0,
        warTime: 0,
        giftCooldown: 0,
      };
      this.studyAllyNations.add(a);
      this.studyAllyNations.add(b);
    }
    for (const [a, b] of chapter.wars) {
      if (!NATION_MAP[a] || !NATION_MAP[b]) continue;
      this.relations[this.relKey(a, b)] = {
        status: 'war',
        opinion: -90,
        napTimer: 0,
        warTime: 0,
        giftCooldown: 0,
      };
      this.studyWarNations.add(a);
      this.studyWarNations.add(b);
    }

    this.studyHighlightIds.clear();
    for (const id of Object.keys(chapter.troopLabels)) this.studyHighlightIds.add(id);
    for (const a of chapter.attacks) {
      this.studyHighlightIds.add(a.from);
      this.studyHighlightIds.add(a.to);
    }
    for (const sh of chapter.shells ?? []) {
      this.studyHighlightIds.add(sh.from);
      this.studyHighlightIds.add(sh.to);
    }
    for (const b of chapter.bubbles ?? []) {
      this.studyHighlightIds.add(b.provinceId);
    }

    this.state = 'PLAYING';
    this.speed = 1;
    this.selectedProvinceId = focusId;
    this.defcon = this.studyScenario === 'ww2' && (chapter.shells ?? []).some((s) => s.kind === 'nuke') ? 1 : 3;
    this.incomingNukeAlert = null;
    this.activeEvent = null;
    this.alliedPing = null;
    this.focusProvince(focusId, chapter.camera.zoom);
    this.markMapDirty();
    this.news = [];
    this.pushNews(`【学習】${chapter.dateLabel}：${chapter.title}`, 'info');
    this.scheduleStudyAnimations(chapter);
    this.emitHud(true);
  }

  public replayStudyChapter(): void {
    if (!this.studyMode || !this.studyChapter) return;
    this.sound.unlock();
    this.sound.playClick();
    this.focusProvince(this.studyChapter.camera.focus, this.studyChapter.camera.zoom);
    this.scheduleStudyAnimations(this.studyChapter);
    this.emitHud(true);
  }

  public exitStudyMode(): void {
    if (!this.studyMode) return;
    this.clearStudyTimers();
    this.studyMode = false;
    this.studyChapter = null;
    this.studyTroopLabels = {};
    this.studyTroopValues.clear();
    this.studyInitialTroops.clear();
    this.studySquadLabels.clear();
    this.studySquadMeta.clear();
    this.studyShellDamage.clear();
    this.studyInitialOwners = {};
    this.studyHighlightIds.clear();
    this.studyWarNations.clear();
    this.studyAllyNations.clear();
    this.squads = [];
    this.shells = [];
    this.speechBubbles = [];
    this.particles = [];
    this.labels = [];
    this.sound.playClick();
    this.state = 'TITLE_MENU';
    this.playerNationId = '392';
    this.scenario = 'modern';
    this.initWorld(this.playerNationId, this.difficulty, this.scenario);
    this.focusProvince(this.playerNationId, this.getStartingZoom(this.playerNationId));
    this.emitHud(true);
  }

  public returnToTitle(): void {
    if (this.studyMode) {
      this.exitStudyMode();
      return;
    }
    if (this.onlineMode) {
      this.exitOnlineMode();
      this.sound.playClick();
      return;
    }
    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      this.saveGame(true);
    }
    this.sound.playClick();
    this.state = 'TITLE_MENU';
    this.initWorld(this.playerNationId, this.difficulty, this.scenario);
    this.focusProvince(this.playerNationId, this.getStartingZoom(this.playerNationId));
    this.emitHud(true);
  }

  public setSpeed(speed: 0 | 1 | 2): void {
    if (this.onlineMode || this.studyMode) return;
    if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
    this.speed = speed;
    this.state = speed === 0 ? 'PAUSED' : 'PLAYING';
    this.sound.playClick();
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.onlineMode || this.studyMode) return;
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.speed = 0;
      this.sound.playClick();
      this.emitHud(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.speed = 1;
      this.sound.playClick();
      this.emitHud(true);
    }
  }

  public toggleMute(): void {
    this.sound.toggleMute();
    this.emitHud(true);
  }

  public setSendRatio(ratio: 0.25 | 0.5 | 0.75 | 1): void {
    if (this.state !== 'PLAYING') return;
    this.sendRatio = ratio;
    this.sound.playClick();
    this.emitHud(true);
  }

  public selectProvinceById(id: string, focus = false): void {
    if (!this.provinces[id]) return;
    this.selectedProvinceId = id;
    if (this.provinces[id].ownerId === this.playerNationId) {
      this.lastOwnedProvinceId = id;
    }
    if (focus) this.focusProvince(id);
    this.sound.playClick();
    this.emitHud(true);
  }

  public selectNation(nationId: string, focus = true): void {
    const owned = Object.values(this.provinces).find((p) => p.ownerId === nationId);
    if (!owned) return;
    this.selectedProvinceId = owned.id;
    if (owned.ownerId === this.playerNationId) {
      this.lastOwnedProvinceId = owned.id;
    }
    if (focus) this.focusProvince(owned.id);
    this.sound.playClick();
    this.emitHud(true);
  }

  public setSelectedUnitType(unit: UnitType): void {
    this.selectedUnitType = unit;
    this.sound.playClick();
    this.emitHud(true);
  }

  // Pixel-perfect hit testing against cached Path2D + exact visible Country Ball circles
  private findProvinceAt(mapX: number, mapY: number): string | null {
    const { scale } = this.getCanvasTransform();
    const screenScale = Math.max(0.1, scale / this.dpr);
    // Check Country Balls first so small islands/nations are easy to click (closest ball wins)
    let bestBallId: string | null = null;
    let bestDistSq = Infinity;
    for (const p of PROVINCES) {
      if (!this.shouldShowBall(p)) continue;
      const pState = this.provinces[p.id];
      const r = this.getBallRadius(
        p.id,
        this.selectedProvinceId === p.id,
        pState?.ownerId === this.playerNationId
      );
      const hitR = (r + 2) / screenScale;
      const dx = mapX - p.x;
      const dy = mapY - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= hitR * hitR && dSq < bestDistSq) {
        bestDistSq = dSq;
        bestBallId = p.id;
      }
    }
    if (bestBallId) return bestBallId;
    // Check exact land polygon shapes (small area first so enclaves like Lesotho win)
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    let hit: string | null = null;
    let bestArea = Infinity;
    for (const p of PROVINCES) {
      const [minX, minY, maxX, maxY] = p.bbox;
      if (mapX < minX || mapX > maxX || mapY < minY || mapY > maxY) continue;
      const path = this.provPaths.get(p.id);
      if (path && ctx.isPointInPath(path, mapX, mapY) && p.area < bestArea) {
        hit = p.id;
        bestArea = p.area;
      }
    }
    ctx.restore();
    return hit;
  }

  public handleWheel(clientX: number, clientY: number, deltaY: number): void {
    const before = this.clientToMap(clientX, clientY);
    const factor = deltaY < 0 ? 1.22 : 1 / 1.22;
    this.targetZoom = Math.max(1, Math.min(14, this.targetZoom * factor));

    // Anchor zoom smoothly toward pointer location
    const rect = this.canvas.getBoundingClientRect();
    const dprX = this.canvas.width / Math.max(1, rect.width);
    const dprY = this.canvas.height / Math.max(1, rect.height);
    const px = (clientX - rect.left) * dprX;
    const py = (clientY - rect.top) * dprY;
    const fitScale = Math.min(this.canvas.width / MAP_WIDTH, this.canvas.height / MAP_HEIGHT);
    const nextScale = fitScale * this.targetZoom;

    this.targetCamX = before.x - (px - this.canvas.width / 2) / nextScale;
    this.targetCamY = before.y - (py - this.canvas.height / 2) / nextScale;
    this.clampCamera();
    this.emitHud(true);
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    const pt = this.clientToMap(clientX, clientY);
    this.pointerMapX = pt.x;
    this.pointerMapY = pt.y;

    if (this.isPanning) {
      const dx = clientX - this.panStartScreenX;
      const dy = clientY - this.panStartScreenY;
      if (Math.hypot(dx, dy) > 4) this.panMoved = true;
      const { scale } = this.getCanvasTransform();
      const cssScale = scale / this.dpr;
      this.targetCamX = this.panStartCamX - dx / cssScale;
      this.targetCamY = this.panStartCamY - dy / cssScale;
      this.clampCamera();
      // Lock camera 1:1 to pointer while dragging (eliminates rubbery lag)
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      return;
    }

    const now = performance.now();
    if (
      Math.hypot(clientX - this.lastHoverX, clientY - this.lastHoverY) < 3 &&
      now - this.lastHoverTestTs < 32
    ) {
      return;
    }
    this.lastHoverX = clientX;
    this.lastHoverY = clientY;
    this.lastHoverTestTs = now;
    this.hoveredProvinceId = this.findProvinceAt(pt.x, pt.y);
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    const pt = this.clientToMap(clientX, clientY);
    this.pointerMapX = pt.x;
    this.pointerMapY = pt.y;
    const hitId = this.findProvinceAt(pt.x, pt.y);

    if (
      !this.studyMode &&
      this.state === 'PLAYING' &&
      hitId &&
      this.provinces[hitId].ownerId === this.playerNationId &&
      this.provinces[hitId].troops >= 2
    ) {
      this.dragFromId = hitId;
      this.isPanning = false;
      return;
    }

    this.isPanning = true;
    this.panMoved = false;
    this.panStartScreenX = clientX;
    this.panStartScreenY = clientY;
    this.panStartCamX = this.targetCamX;
    this.panStartCamY = this.targetCamY;
  }

  public handlePointerUp(clientX: number, clientY: number): void {
    const pt = this.clientToMap(clientX, clientY);
    const hitId = this.findProvinceAt(pt.x, pt.y);
    const dragSrc = this.dragFromId;
    const wasPan = this.isPanning && this.panMoved;
    this.dragFromId = null;
    this.isPanning = false;

    if (this.state !== 'PLAYING') {
      if (!wasPan && hitId && this.state === 'TITLE_MENU') {
        this.setPlayerNation(hitId);
      }
      return;
    }

    if (wasPan) return;
    if (!hitId) return;

    if (dragSrc && dragSrc !== hitId) {
      const srcProv = this.provinces[dragSrc];
      const dstProv = this.provinces[hitId];
      const srcDef = PROVINCE_MAP[dragSrc];
      const isAllyDst =
        dstProv &&
        srcProv &&
        dstProv.ownerId !== srcProv.ownerId &&
        this.getRelation(srcProv.ownerId, dstProv.ownerId).status === 'alliance';

      // Decide candidate unit for drag-to-send
      let dragUnit: UnitType = 'infantry';
      if (isAllyDst) {
        const picked = pickBestTransportForRoute(srcProv.research, dragSrc, hitId, this.selectedUnitType, srcProv.stock);
        if (!picked) {
          this.pushNews(
            `${srcDef.name}から同盟国へ援軍を送るには「${getNationUnitFlavor(srcProv.ownerId, 'transportShip').name}」か「${getNationUnitFlavor(srcProv.ownerId, 'transportPlane').name}」の研究と1隻/1機以上の生産が必要です`,
            'info'
          );
          this.selectedProvinceId = hitId;
          this.emitHud(true);
          return;
        }
        dragUnit = picked.unit;
      } else if (
        dstProv &&
        dstProv.ownerId !== srcProv.ownerId &&
        isCombatUnit(this.selectedUnitType) &&
        this.selectedUnitType !== 'infantry' &&
        (srcProv.research?.[this.selectedUnitType] ?? 0) >= 1 &&
        (srcProv.stock?.[this.selectedUnitType] ?? 0) >= 1 &&
        isUnitInRange(this.selectedUnitType, dragSrc, hitId)
      ) {
        dragUnit = this.selectedUnitType;
      }

      if (isUnitInRange(dragUnit, dragSrc, hitId)) {
        const sent = this.trySendSquad(dragSrc, hitId, this.sendRatio, false, dragUnit);
        if (sent) {
          this.selectedProvinceId = hitId;
          if (isAllyDst) {
            const tier = (srcProv.research?.[dragUnit as ResearchUnitType] ?? 1) as ResearchTier;
            this.pushNews(
              `${PROVINCE_MAP[hitId].name}（同盟国）へ${getUnitDisplayName(dragUnit, tier, srcProv.ownerId)}で援軍を派遣しました`,
              'peace'
            );
          }
          this.emitHud(true);
          return;
        }
      }
    }

    this.selectedProvinceId = hitId;
    if (this.provinces[hitId]?.ownerId === this.playerNationId) {
      this.lastOwnedProvinceId = hitId;
    }
    this.sound.playClick();
    this.emitHud(true);
  }

  private findBestLaunchProvince(
    ownerId: string,
    targetId: string,
    unit: UnitType,
    requireTransport = false
  ): { provinceId: string; unit: UnitType; tier: ResearchTier } | null {
    const owned = Object.values(this.provinces).filter(
      (p) => p.ownerId === ownerId && p.id !== targetId && p.troops >= 2
    );
    const ordered = [...owned].sort((a, b) => {
      const aPref = a.id === this.lastOwnedProvinceId ? 1 : 0;
      const bPref = b.id === this.lastOwnedProvinceId ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      if (requireTransport || unit !== 'infantry') {
        const aTier =
          unit === 'infantry'
            ? Math.max(a.research?.transportShip ?? 0, a.research?.transportPlane ?? 0)
            : a.research?.[unit] ?? 0;
        const bTier =
          unit === 'infantry'
            ? Math.max(b.research?.transportShip ?? 0, b.research?.transportPlane ?? 0)
            : b.research?.[unit] ?? 0;
        if (aTier !== bTier) return bTier - aTier;
      }
      return b.troops - a.troops;
    });

    for (const p of ordered) {
      if (requireTransport) {
        const picked = pickBestTransportForRoute(p.research, p.id, targetId, unit, p.stock);
        if (picked) {
          return { provinceId: p.id, unit: picked.unit, tier: picked.tier };
        }
      } else if (unit === 'infantry') {
        if (isUnitInRange('infantry', p.id, targetId)) {
          return { provinceId: p.id, unit: 'infantry', tier: 0 };
        }
      } else {
        const tier = (p.research?.[unit] ?? 0) as ResearchTier;
        const stocked = p.stock?.[unit] ?? 0;
        if (tier >= 1 && stocked >= 1 && isUnitInRange(unit, p.id, targetId)) {
          return { provinceId: p.id, unit, tier };
        }
      }
    }
    return null;
  }

  public launchAttackAtSelected(unitOverride?: UnitType): void {
    if (this.state !== 'PLAYING') return;
    if (!this.selectedProvinceId) return;
    const targetId = this.selectedProvinceId;
    const targetDef = PROVINCE_MAP[targetId];
    const targetProv = this.provinces[targetId];
    if (!targetProv || !targetDef) return;

    const unit = unitOverride ?? this.selectedUnitType;
    const isAllyTarget =
      targetProv.ownerId !== this.playerNationId &&
      this.getRelation(this.playerNationId, targetProv.ownerId).status === 'alliance';

    if (targetProv.ownerId !== this.playerNationId) {
      const rel = this.getRelation(this.playerNationId, targetProv.ownerId);
      if (rel.status === 'nap') {
        this.pushNews(`${NATION_MAP[targetProv.ownerId].name}とは不可侵条約中です`, 'info');
        this.emitHud(true);
        return;
      }
    }

    if (isAllyTarget) {
      const chosen = this.findBestLaunchProvince(this.playerNationId, targetId, unit, true);
      if (!chosen) {
        this.pushNews(
          `同盟国へ援軍を送るには、射程内の自国領で「${getNationUnitFlavor(this.playerNationId, 'transportShip').name}」か「${getNationUnitFlavor(this.playerNationId, 'transportPlane').name}」を研究・生産（1隻/1機以上保有）してください`,
          'info'
        );
        this.emitHud(true);
        return;
      }
      const sent = this.trySendSquad(chosen.provinceId, targetId, this.sendRatio, false, chosen.unit);
      if (sent) {
        this.pushNews(
          `${PROVINCE_MAP[chosen.provinceId].name}から${targetDef.name}（同盟国）へ${getUnitDisplayName(chosen.unit, chosen.tier, this.playerNationId)}で援軍を派遣！`,
          'peace'
        );
      }
      this.emitHud(true);
      return;
    }

    // Hostile or neutral (or own transfer)
    let chosen = this.findBestLaunchProvince(this.playerNationId, targetId, unit, false);
    if (!chosen && unit !== 'infantry') {
      this.pushNews(
        `${getUnitDisplayName(unit, 0, this.playerNationId)}で${targetDef.name}へ出撃できる自国領がありません（研究完了・1${getUnitCounterLabel(unit as ResearchUnitType)}以上の生産・射程・兵力2以上が必要）`,
        'info'
      );
      this.emitHud(true);
      return;
    }
    if (!chosen) {
      this.pushNews(`${targetDef.name}に隣接する自国領がありません`, 'info');
      this.emitHud(true);
      return;
    }

    const sent = this.trySendSquad(chosen.provinceId, targetId, this.sendRatio, false, chosen.unit);
    if (sent && chosen.unit !== 'infantry') {
      this.pushNews(
        `${PROVINCE_MAP[chosen.provinceId].name}から${getUnitDisplayName(chosen.unit, chosen.tier, this.playerNationId)}で${targetDef.name}へ出撃！`,
        'war'
      );
    }
    this.emitHud(true);
  }

  public trySendSquad(
    fromId: string,
    toId: string,
    ratio: number,
    isRemote = false,
    requestedUnit?: UnitType
  ): boolean {
    if (!isRemote && this.state === 'PAUSED') return false;
    const src = this.provinces[fromId];
    const dst = this.provinces[toId];
    if (!src || !dst) return false;
    if (src.troops < 2) return false;

    const ownerId = src.ownerId;
    const isPlayer = ownerId === this.playerNationId;
    let isFriendly = dst.ownerId === ownerId;
    let isAlly = false;
    if (!isFriendly) {
      const rel = this.getRelation(ownerId, dst.ownerId);
      if (rel.status === 'nap') return false;
      if (rel.status === 'alliance') {
        isFriendly = true;
        isAlly = true;
      }
    }

    // Determine unit type & tier for this sortie
    let unitType: UnitType = 'infantry';
    let unitTier: ResearchTier = 0;

    if (isAlly) {
      // Allied reinforcement strictly requires transportShip or transportPlane researched AND stocked in src
      if (isPlayer || (isRemote && requestedUnit && isTransportUnit(requestedUnit))) {
        const picked = pickBestTransportForRoute(src.research, fromId, toId, requestedUnit, isPlayer ? src.stock : null);
        if (!picked) {
          if (isPlayer && !isRemote) {
            this.pushNews(
              `${PROVINCE_MAP[fromId].name}に「${getNationUnitFlavor(ownerId, 'transportShip').name}」か「${getNationUnitFlavor(ownerId, 'transportPlane').name}」の保有がありません（研究タブで生産）`,
              'info'
            );
          }
          return false;
        }
        unitType = picked.unit;
        unitTier = picked.tier;
      } else {
        // AI or legacy calls without transport still obey neighbor limit
        if (!isUnitInRange('infantry', fromId, toId)) return false;
      }
    } else if (requestedUnit && requestedUnit !== 'infantry') {
      const tier = (src.research?.[requestedUnit] ?? 0) as ResearchTier;
      const stocked = src.stock?.[requestedUnit] ?? 0;
      const enforceStock = isPlayer || (!isRemote && !this.onlineHumanNations.has(ownerId));
      if (tier < 1 || (enforceStock && stocked < 1) || !isUnitInRange(requestedUnit, fromId, toId)) {
        return false;
      }
      unitType = requestedUnit;
      unitTier = tier;
    } else {
      if (!isUnitInRange('infantry', fromId, toId)) return false;
    }

    // Declare war only after unit/range validation succeeds
    if (!isFriendly) {
      const rel = this.getRelation(ownerId, dst.ownerId);
      if (rel.status !== 'war') {
        rel.status = 'war';
        rel.opinion = Math.max(-100, rel.opinion - 40);
        rel.warTime = 0;
        if (ownerId === this.playerNationId || dst.ownerId === this.playerNationId) {
          this.markMapDirty();
          this.sound.playWarHorn();
          this.spawnBubble(fromId, pickLine(BUBBLE_LINES.warDeclare), { icon: 'anger', tone: 'war' });
          this.spawnBubble(toId, pickLine(BUBBLE_LINES.warReceive), { icon: 'sweat', tone: 'panic' });
          this.pushNews(
            `${this.getNationName(ownerId)}が${this.getNationName(dst.ownerId)}に宣戦布告！`,
            'war'
          );
        }
      }
    }

    const stats = getUnitStats(unitType, unitTier);
    const desired = Math.max(1, Math.min(Math.floor(src.troops) - 1, Math.floor(src.troops * ratio)));
    const count = Math.max(1, Math.min(desired, stats.maxTroops));
    if (count < 1) return false;
    src.troops -= count;
    // Consume 1 produced vessel/aircraft when dispatching a researched unit
    if (unitType !== 'infantry' && (isPlayer || (!isRemote && !this.onlineHumanNations.has(ownerId)))) {
      if (!src.stock) src.stock = createEmptyStock();
      src.stock[unitType] = Math.max(0, (src.stock[unitType] ?? 0) - 1);
    }

    const srcDef = PROVINCE_MAP[fromId];
    const dstDef = PROVINCE_MAP[toId];
    const isSea = isNavalUnit(unitType);
    const seaRoute = isSea ? getSeaRoute(fromId, toId) : null;
    const dist = seaRoute
      ? seaRoute.totalDist
      : Math.hypot(dstDef.x - srcDef.x, dstDef.y - srcDef.y);
    const speedTech = this.nations[ownerId].tech.speedLv;
    const ownerTrait = getNationTrait(ownerId);
    const ownerPolMods = this.getNationPoliticsMods(ownerId);
    const eventSpeedMult = this.activeEvent?.speedMult ?? 1;
    const pxPerSec =
      (90 + speedTech * 18) *
      (ownerTrait.speedMult ?? 1) *
      ownerPolMods.speedMult *
      eventSpeedMult *
      stats.speedMult;

    const newSquad: MarchingSquad = {
      id: this.nextId++,
      ownerId,
      fromId,
      toId,
      troops: count,
      progress: 0,
      speed: pxPerSec / Math.max(48, dist),
      startX: seaRoute ? seaRoute.points[0][0] : srcDef.x,
      startY: seaRoute ? seaRoute.points[0][1] : srcDef.y,
      endX: seaRoute ? seaRoute.points[seaRoute.points.length - 1][0] : dstDef.x,
      endY: seaRoute ? seaRoute.points[seaRoute.points.length - 1][1] : dstDef.y,
      isReinforce: isFriendly,
      unitType,
      unitTier,
    };
    this.squads.push(newSquad);
    this.emitRealtimeSquad(newSquad);

    if (ownerId === this.playerNationId) {
      this.sound.playMarch();
      if (!isRemote) {
        this.emitOnlineAction('sendSquad', {
          provinceId: fromId,
          targetId: toId,
          ratio,
          subType: unitType,
        });
      }
    }
    return true;
  }

  private executeStartResearch(
    actorId: string,
    provinceId: string,
    unit: ResearchUnitType,
    emitEffects: boolean
  ): boolean {
    const p = this.provinces[provinceId];
    const n = this.nations[actorId];
    if (!p || !n || p.ownerId !== actorId) return false;
    if (!p.research) p.research = createEmptyResearch();
    if (p.activeResearch) return false;
    const curTier = p.research[unit];
    if (curTier >= 3) return false;
    const nextTier = (curTier + 1) as 1 | 2 | 3;
    const def = UNIT_RESEARCH_DEFS[unit];
    const spec = def.tiers[nextTier];
    if (n.gold < spec.goldCost || n.food < spec.foodCost) return false;

    n.gold -= spec.goldCost;
    n.food -= spec.foodCost;
    p.activeResearch = {
      unit,
      targetTier: nextTier,
      remaining: spec.durationSec,
      duration: spec.durationSec,
    };

    if (emitEffects && actorId === this.playerNationId) {
      const pDef = PROVINCE_MAP[p.id];
      const uFlavor = getNationUnitFlavor(actorId, unit);
      if (pDef) {
        this.spawnLabel(pDef.x, pDef.y - 20, `${uFlavor.shortName}${TIER_ROMAN[nextTier]} 研究中`, def.accent);
        this.spawnBurst(pDef.x, pDef.y, def.accent, 6, 'spark');
      }
      this.sound.playCoin();
      this.pushNews(
        `${PROVINCE_MAP[p.id]?.name ?? p.id}で「${uFlavor.name} ${TIER_ROMAN[nextTier]}」の研究を開始（${spec.durationSec}秒）`,
        'info'
      );
    }
    return true;
  }

  public startProvinceResearch(unit: ResearchUnitType, provinceId?: string): boolean {
    if (this.state !== 'PLAYING') return false;
    const pid = provinceId ?? this.selectedProvinceId;
    if (!pid) return false;
    const p = this.provinces[pid];
    if (!p || p.ownerId !== this.playerNationId) return false;
    if (p.activeResearch) {
      this.pushNews(`${PROVINCE_MAP[pid]?.name ?? pid}では別の研究が進行中です`, 'info');
      this.emitHud(true);
      return false;
    }
    const ok = this.executeStartResearch(this.playerNationId, pid, unit, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', {
      provinceId: pid,
      subType: `res:${unit}`,
    });
    this.emitHud(true);
    return true;
  }

  private executeStartProduction(
    actorId: string,
    provinceId: string,
    unit: ResearchUnitType,
    emitEffects: boolean
  ): boolean {
    const p = this.provinces[provinceId];
    const n = this.nations[actorId];
    if (!p || !n || p.ownerId !== actorId) return false;
    const tier = (p.research?.[unit] ?? 0) as ResearchTier;
    if (tier < 1) return false;
    if (isNavalUnit(unit) && !isCoastalProvince(provinceId)) return false;
    if (p.activeProduction) return false;
    const spec = PRODUCTION_SPECS[unit][tier as 1 | 2 | 3];
    if (n.gold < spec.goldCost || n.food < spec.foodCost) return false;
    if (!p.stock) p.stock = createEmptyStock();

    n.gold -= spec.goldCost;
    n.food -= spec.foodCost;
    p.activeProduction = {
      unit,
      tier: tier as 1 | 2 | 3,
      remaining: spec.durationSec,
      duration: spec.durationSec,
    };

    if (emitEffects && actorId === this.playerNationId) {
      const pDef = PROVINCE_MAP[p.id];
      const uFlavor = getNationUnitFlavor(actorId, unit);
      const unitDef = UNIT_RESEARCH_DEFS[unit];
      if (pDef) {
        this.spawnLabel(
          pDef.x,
          pDef.y - 20,
          `${uFlavor.shortName}${TIER_ROMAN[tier]} 生産開始`,
          unitDef.accent
        );
        this.spawnBurst(pDef.x, pDef.y, unitDef.accent, 6, 'spark');
      }
      this.sound.playCoin();
      this.pushNews(
        `${pDef?.name ?? p.id}で「${uFlavor.name} ${TIER_ROMAN[tier]}」1${getUnitCounterLabel(unit)}の生産を開始（${spec.durationSec}秒）`,
        'info'
      );
    }
    return true;
  }

  public startProvinceProduction(unit: ResearchUnitType, provinceId?: string): boolean {
    if (this.state !== 'PLAYING') return false;
    const pid = provinceId ?? this.selectedProvinceId;
    if (!pid) return false;
    const p = this.provinces[pid];
    if (!p || p.ownerId !== this.playerNationId) return false;
    if ((p.research?.[unit] ?? 0) < 1) {
      this.pushNews(`先に研究を完了させると生産できます`, 'info');
      this.emitHud(true);
      return false;
    }
    if (isNavalUnit(unit) && !isCoastalProvince(pid)) {
      this.pushNews(
        `${PROVINCE_MAP[pid]?.name ?? pid}は海に接していないため、戦艦・輸送船は沿岸の領地でのみ生産できます`,
        'info'
      );
      this.emitHud(true);
      return false;
    }
    if (p.activeProduction) {
      this.pushNews(`${PROVINCE_MAP[pid]?.name ?? pid}では別の生産が進行中です`, 'info');
      this.emitHud(true);
      return false;
    }
    const ok = this.executeStartProduction(this.playerNationId, pid, unit, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', {
      provinceId: pid,
      subType: `prd:${unit}`,
    });
    this.emitHud(true);
    return true;
  }

  // === POLITICS & HOI4 HELPERS & ACTIONS ===
  private getNationPoliticsMods(nationId: string): PoliticsModifiers {
    const n = this.nations[nationId];
    const base = computePoliticsModifiers(n?.politics);
    const fm = computeFocusModifiers(n?.completedFocuses);
    const stab = n?.stability ?? 70;
    const ws = n?.warSupport ?? 45;
    return {
      ppMult: base.ppMult * fm.ppMult * getStabilityPPMult(stab),
      goldMult: base.goldMult * fm.goldMult * getStabilityGoldMult(stab),
      foodMult: base.foodMult * fm.foodMult,
      foodUpkeepMult: base.foodUpkeepMult * fm.foodUpkeepMult,
      regenMult: base.regenMult * fm.regenMult * getWarSupportRegenMult(ws),
      capMult: base.capMult * fm.capMult,
      attackMult: base.attackMult * fm.attackMult * getWarSupportAttackMult(ws),
      defenseMult: base.defenseMult * fm.defenseMult,
      speedMult: base.speedMult * fm.speedMult,
      researchSpeedMult: base.researchSpeedMult * fm.researchSpeedMult,
      moraleRegenMult: base.moraleRegenMult,
      giftBonus: base.giftBonus + fm.giftBonus,
    };
  }

  private addWorldTension(delta: number): void {
    this.worldTension = Math.max(0, Math.min(100, this.worldTension + delta));
  }

  private adjustStability(nationId: string, delta: number): void {
    const n = this.nations[nationId];
    if (!n) return;
    n.stability = Math.max(0, Math.min(100, (n.stability ?? 70) + delta));
  }

  private adjustWarSupport(nationId: string, delta: number): void {
    const n = this.nations[nationId];
    if (!n) return;
    n.warSupport = Math.max(0, Math.min(100, (n.warSupport ?? 45) + delta));
  }

  private recomputeSupplyAll(): void {
    const res = computeSupplyMap(this.provinces, (a, b) => this.getRelation(a, b).status === 'alliance');
    for (const [id, p] of Object.entries(this.provinces)) {
      p.supplied = res[id] ?? true;
    }
    this.supplyDirty = false;
  }

  private isNationAtWar(nationId: string): boolean {
    for (const [key, rel] of Object.entries(this.relations)) {
      if (rel.status !== 'war') continue;
      const [a, b] = key.split(':');
      if (a === nationId || b === nationId) {
        return true;
      }
    }
    return false;
  }

  private getNationPPRate(nationId: string, provCount: number): number {
    if (provCount <= 0) return 0;
    const polMods = this.getNationPoliticsMods(nationId);
    return (1.4 + Math.min(2.6, provCount * 0.08)) * polMods.ppMult;
  }

  private ensureNationPolitics(n: NationState) {
    if (!n.politics) n.politics = createDefaultPolitics();
    if (!Number.isFinite(n.politicalPower)) n.politicalPower = 0;
    if (!Number.isFinite(n.stability)) n.stability = 70;
    if (!Number.isFinite(n.warSupport)) n.warSupport = 45;
    if (!Array.isArray(n.completedFocuses)) n.completedFocuses = [];
    if (!Array.isArray(n.warJustifications)) n.warJustifications = [];
    return n.politics;
  }

  private executeStartFocus(actorId: string, focusId: FocusId, emitEffects: boolean): boolean {
    const n = this.nations[actorId];
    if (!n || n.eliminated) return false;
    this.ensureNationPolitics(n);
    const def = FOCUS_MAP[focusId];
    if (!def) return false;
    if (n.activeFocus) return false;
    if (n.completedFocuses!.includes(focusId)) return false;
    if (def.requires && !n.completedFocuses!.includes(def.requires)) return false;
    if ((n.politicalPower ?? 0) < def.ppCost) return false;
    n.politicalPower = Math.max(0, (n.politicalPower ?? 0) - def.ppCost);
    n.activeFocus = {
      focusId,
      remaining: def.durationSec,
      duration: def.durationSec,
    };
    if (emitEffects && actorId === this.playerNationId) {
      this.sound.playCoin();
      const fName = getNationFocusName(actorId, focusId, def.name);
      this.pushNews(`国家方針「${fName}」に着手しました（${def.durationSec}秒）`, 'info');
    }
    return true;
  }

  public startNationalFocus(focusId: FocusId): boolean {
    if (this.state !== 'PLAYING') return false;
    const ok = this.executeStartFocus(this.playerNationId, focusId, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', { subType: `f:s:${focusId}` });
    this.emitHud(true);
    return true;
  }

  private executeStartJustifyWar(actorId: string, targetId: string, emitEffects: boolean): boolean {
    const n = this.nations[actorId];
    const target = this.nations[targetId];
    if (!n || !target || n.eliminated || target.eliminated || actorId === targetId) return false;
    this.ensureNationPolitics(n);
    const rel = this.getRelation(actorId, targetId);
    if (rel.status === 'war' || rel.status === 'alliance' || rel.status === 'nap') return false;
    if (n.warJustifications!.some((j) => j.targetId === targetId)) return false;
    if ((n.politicalPower ?? 0) < JUSTIFY_PP_COST) return false;
    n.politicalPower = Math.max(0, (n.politicalPower ?? 0) - JUSTIFY_PP_COST);
    const fm = computeFocusModifiers(n.completedFocuses);
    const duration = computeJustifyDuration(this.worldTension, fm.justifySpeedMult);
    n.warJustifications!.push({
      targetId,
      remaining: duration,
      duration,
      ready: false,
    });
    this.addWorldTension(3);
    if (emitEffects) {
      if (actorId === this.playerNationId) {
        this.sound.playPing();
      }
      this.pushNews(
        `${this.getNationName(actorId)}が${this.getNationName(targetId)}に対する宣戦理由の正当化を開始（${duration}秒）`,
        'war'
      );
    }
    return true;
  }

  public justifyWar(targetNationId: string): boolean {
    if (this.state !== 'PLAYING') return false;
    const ok = this.executeStartJustifyWar(this.playerNationId, targetNationId, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', { subType: `j:${targetNationId}` });
    this.emitHud(true);
    return true;
  }

  private executeSetConscriptionLaw(
    actorId: string,
    lawId: ConscriptionLawId,
    emitEffects: boolean
  ): boolean {
    const n = this.nations[actorId];
    if (!n || n.eliminated) return false;
    const pol = this.ensureNationPolitics(n);
    if (pol.conscriptionLaw === lawId) return false;
    const def = CONSCRIPTION_LAW_MAP[lawId];
    if (!def || (n.politicalPower ?? 0) < def.cost) return false;
    n.politicalPower = Math.max(0, (n.politicalPower ?? 0) - def.cost);
    pol.conscriptionLaw = lawId;
    if (emitEffects && actorId === this.playerNationId) {
      this.sound.playCoin();
      this.pushNews(`徴兵法を「${def.name}」に変更しました（${def.shortDesc}）`, 'info');
    }
    return true;
  }

  private executeSetEconomyLaw(
    actorId: string,
    lawId: EconomyLawId,
    emitEffects: boolean
  ): boolean {
    const n = this.nations[actorId];
    if (!n || n.eliminated) return false;
    const pol = this.ensureNationPolitics(n);
    if (pol.economyLaw === lawId) return false;
    const def = ECONOMY_LAW_MAP[lawId];
    if (!def || (n.politicalPower ?? 0) < def.cost) return false;
    if (def.requiresWar && !this.isNationAtWar(actorId)) return false;
    n.politicalPower = Math.max(0, (n.politicalPower ?? 0) - def.cost);
    pol.economyLaw = lawId;
    if (emitEffects && actorId === this.playerNationId) {
      this.sound.playCoin();
      this.pushNews(`経済法を「${def.name}」に変更しました（${def.shortDesc}）`, 'info');
    }
    return true;
  }

  private executeAppointMinister(
    actorId: string,
    ministerId: MinisterId,
    emitEffects: boolean
  ): boolean {
    const n = this.nations[actorId];
    if (!n || n.eliminated) return false;
    const pol = this.ensureNationPolitics(n);
    const def = MINISTER_MAP[ministerId];
    if (!def) return false;
    if (pol.ministers[def.slot] === ministerId) return false;
    if ((n.politicalPower ?? 0) < def.cost) return false;
    n.politicalPower = Math.max(0, (n.politicalPower ?? 0) - def.cost);
    pol.ministers[def.slot] = ministerId;
    if (emitEffects && actorId === this.playerNationId) {
      this.sound.playAlliance();
      this.pushNews(`「${def.name}」を任命しました（${def.shortDesc}）`, 'peace');
    }
    return true;
  }

  private executeDecisionImpl(
    actorId: string,
    decisionId: DecisionId,
    emitEffects: boolean
  ): boolean {
    const n = this.nations[actorId];
    if (!n || n.eliminated) return false;
    const pol = this.ensureNationPolitics(n);
    const def = DECISION_MAP[decisionId];
    if (!def) return false;
    if ((pol.decisionCooldowns[decisionId] ?? 0) > 0) return false;
    if ((n.politicalPower ?? 0) < def.ppCost) return false;
    if (def.goldCost && n.gold < def.goldCost) return false;

    const ownedProvs = Object.values(this.provinces).filter((p) => p.ownerId === actorId);
    if (ownedProvs.length === 0) return false;
    if (def.requiresWar && !this.isNationAtWar(actorId)) return false;
    if (def.requiresActiveResearch && !ownedProvs.some((p) => Boolean(p.activeResearch))) return false;
    if (def.requiresLowMorale && !ownedProvs.some((p) => p.morale < 75)) return false;
    if (def.requiresLowFood && n.food >= 120) return false;

    n.politicalPower = Math.max(0, (n.politicalPower ?? 0) - def.ppCost);
    if (def.goldCost) n.gold = Math.max(0, n.gold - def.goldCost);
    pol.decisionCooldowns[decisionId] = def.cooldownSec;

    switch (decisionId) {
      case 'war_bonds': {
        n.gold += 260;
        this.adjustStability(actorId, -4);
        for (const p of ownedProvs) {
          p.morale = Math.max(25, p.morale - 3);
        }
        break;
      }
      case 'emergency_conscription': {
        this.adjustWarSupport(actorId, -5);
        for (const p of ownedProvs) {
          p.troops += 6;
        }
        break;
      }
      case 'relief_act': {
        n.food += 120;
        this.adjustStability(actorId, 10);
        for (const p of ownedProvs) {
          p.morale = Math.min(100, p.morale + 18);
        }
        break;
      }
      case 'research_grant': {
        for (const p of ownedProvs) {
          if (p.activeResearch) {
            p.activeResearch.remaining = Math.max(0.5, p.activeResearch.remaining * 0.4);
          }
        }
        break;
      }
      case 'food_import': {
        n.food += 260;
        break;
      }
      case 'national_rally': {
        pol.rallyTimer = 45;
        this.adjustStability(actorId, 5);
        this.adjustWarSupport(actorId, 14);
        break;
      }
    }

    if (emitEffects && actorId === this.playerNationId) {
      this.sound.playAlliance();
      this.pushNews(`特別政策「${def.name}」を実行！（${def.effectBadge}）`, 'peace');
      const focusProv =
        (this.selectedProvinceId && this.provinces[this.selectedProvinceId]?.ownerId === actorId
          ? this.provinces[this.selectedProvinceId]
          : null) ?? ownedProvs[0];
      const fDef = focusProv ? PROVINCE_MAP[focusProv.id] : null;
      if (fDef) {
        this.spawnBurst(fDef.x, fDef.y, '#A78BFA', 10, 'spark');
        this.spawnLabel(fDef.x, fDef.y - 20, def.name, '#C4B5FD');
      }
    }
    return true;
  }

  public setConscriptionLaw(lawId: ConscriptionLawId): boolean {
    if (this.state !== 'PLAYING') return false;
    const ok = this.executeSetConscriptionLaw(this.playerNationId, lawId, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', { subType: `p:c:${lawId}` });
    this.emitHud(true);
    return true;
  }

  public setEconomyLaw(lawId: EconomyLawId): boolean {
    if (this.state !== 'PLAYING') return false;
    const ok = this.executeSetEconomyLaw(this.playerNationId, lawId, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', { subType: `p:e:${lawId}` });
    this.emitHud(true);
    return true;
  }

  public appointMinister(ministerId: MinisterId): boolean {
    if (this.state !== 'PLAYING') return false;
    const ok = this.executeAppointMinister(this.playerNationId, ministerId, true);
    if (!ok) return false;
    this.emitOnlineAction('tech', { subType: `p:m:${ministerId}` });
    this.emitHud(true);
    return true;
  }

  public executeDecision(decisionId: DecisionId): boolean {
    if (this.state !== 'PLAYING') return false;
    const ok = this.executeDecisionImpl(this.playerNationId, decisionId, true);
    if (!ok) return false;
    const wireId = decisionId === 'emergency_conscription' ? 'em_con' : decisionId;
    this.emitOnlineAction('tech', { subType: `p:d:${wireId}` });
    this.emitHud(true);
    return true;
  }

  // === DOMESTIC ACTIONS ===
  public upgradeEconomy(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId || p.economyLv >= 5) return;
    const cost = COSTS.economy(p.economyLv);
    if (n.gold < cost) return;
    n.gold -= cost;
    p.economyLv += 1;
    p.moodTimer = 1.6;
    p.lastMood = 'happy';
    this.sound.playCoin();
    this.spawnLabel(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y - 18, `経済Lv.${p.economyLv}`, '#15803D');
    this.spawnBurst(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y, '#FACC15', 7, 'coin');
    this.emitOnlineAction('upgrade', { provinceId: p.id, subType: 'economy' });
    this.emitHud(true);
  }

  public upgradeAgri(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId || p.agriLv >= 5) return;
    const cost = COSTS.agri(p.agriLv);
    if (n.gold < cost) return;
    n.gold -= cost;
    p.agriLv += 1;
    p.morale = Math.min(100, p.morale + 4);
    this.sound.playCoin();
    this.spawnLabel(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y - 18, `農業Lv.${p.agriLv}`, '#15803D');
    this.emitOnlineAction('upgrade', { provinceId: p.id, subType: 'agri' });
    this.emitHud(true);
  }

  public upgradeFactory(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId || p.factoryLv >= 5) return;
    const cost = COSTS.factory(p.factoryLv);
    if (n.gold < cost) return;
    n.gold -= cost;
    p.factoryLv += 1;
    this.sound.playCoin();
    this.spawnLabel(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y - 18, `工場Lv.${p.factoryLv}`, '#0369A1');
    this.emitOnlineAction('upgrade', { provinceId: p.id, subType: 'factory' });
    this.emitHud(true);
  }

  public holdFestival(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId || p.morale >= 100) return;
    if (n.gold < COSTS.festival) return;
    n.gold -= COSTS.festival;
    p.morale = Math.min(100, p.morale + 22);
    p.moodTimer = 2.4;
    p.lastMood = 'happy';
    this.sound.playAlliance();
    this.spawnLabel(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y - 18, `治安+22%`, '#B45309');
    this.emitOnlineAction('festival', { provinceId: p.id });
    this.emitHud(true);
  }

  public moveCapital(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId || p.isCapital) return;
    if (n.gold < COSTS.moveCapital) return;
    n.gold -= COSTS.moveCapital;
    for (const prov of Object.values(this.provinces)) {
      if (prov.ownerId === this.playerNationId) prov.isCapital = false;
    }
    p.isCapital = true;
    p.morale = Math.min(100, p.morale + 12);
    p.moodTimer = 2.6;
    p.lastMood = 'happy';
    this.sound.playAlliance();
    this.spawnBurst(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y, '#FACC15', 14, 'spark');
    this.spawnBubble(p.id, pickLine(BUBBLE_LINES.capitalMoved), { icon: 'crown', tone: 'gold' });
    this.pushNews(`${PROVINCE_MAP[p.id].name}に遷都しました！防衛力と士気が上昇`, 'peace');
    this.unlockAchievement('capital_move');
    this.emitOnlineAction('moveCapital', { provinceId: p.id });
    this.emitHud(true);
  }

  // === MILITARY ACTIONS ===
  public recruitTroops(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId) return;
    if (n.gold < COSTS.recruit || n.food < COSTS.recruitFood) return;
    const cap = this.getProvinceCap(p);
    if (p.troops >= cap) return;
    n.gold -= COSTS.recruit;
    n.food -= COSTS.recruitFood;
    const gain = Math.min(12, Math.max(1, Math.ceil(cap - p.troops)));
    p.troops += gain;
    this.sound.playMarch();
    this.spawnLabel(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y - 18, `+${gain}兵`, '#1D4ED8');
    this.emitOnlineAction('recruit', { provinceId: p.id });
    this.emitHud(true);
  }

  public upgradeFort(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId !== this.playerNationId || p.fortLv >= 4) return;
    const cost = COSTS.fort(p.fortLv);
    if (n.gold < cost) return;
    n.gold -= cost;
    p.fortLv += 1;
    this.sound.playClick();
    this.spawnLabel(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y - 18, `要塞Lv.${p.fortLv}`, '#475569');
    this.emitOnlineAction('fort', { provinceId: p.id });
    this.emitHud(true);
  }

  public upgradeTech(kind: 'attack' | 'defense' | 'speed'): void {
    if (this.state !== 'PLAYING') return;
    const n = this.nations[this.playerNationId];
    if (kind === 'attack') {
      if (n.tech.attackLv >= 5) return;
      const cost = COSTS.techAttack(n.tech.attackLv);
      if (n.gold < cost) return;
      n.gold -= cost;
      n.tech.attackLv += 1;
      this.pushNews(`国家技術：攻撃力 Lv.${n.tech.attackLv}`, 'info');
    } else if (kind === 'defense') {
      if (n.tech.defenseLv >= 5) return;
      const cost = COSTS.techDefense(n.tech.defenseLv);
      if (n.gold < cost) return;
      n.gold -= cost;
      n.tech.defenseLv += 1;
      this.pushNews(`国家技術：防衛術 Lv.${n.tech.defenseLv}`, 'info');
    } else {
      if (n.tech.speedLv >= 5) return;
      const cost = COSTS.techSpeed(n.tech.speedLv);
      if (n.gold < cost) return;
      n.gold -= cost;
      n.tech.speedLv += 1;
      this.pushNews(`国家技術：機動力 Lv.${n.tech.speedLv}`, 'info');
    }
    this.sound.playCoin();
    this.emitOnlineAction('tech', { subType: kind });
    this.emitHud(true);
  }

  public fireArtillery(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId === this.playerNationId) return;
    if (n.gold < COSTS.artillery) return;

    const rel = this.getRelation(this.playerNationId, p.ownerId);
    if (rel.status === 'alliance' || rel.status === 'nap') {
      this.pushNews('同盟・不可侵国への砲撃はできません', 'info');
      this.emitHud(true);
      return;
    }

    const targetDef = PROVINCE_MAP[p.id];
    const adjOriginId = targetDef.neighbors.find(
      (nbId) => this.provinces[nbId]?.ownerId === this.playerNationId
    );
    if (!adjOriginId) {
      this.pushNews(
        `先制砲撃支援は隣接国のみ撃てます。遠方は「${getNationUnitFlavor(this.playerNationId, 'bomber').name}」を研究して空爆してください！`,
        'info'
      );
      this.emitHud(true);
      return;
    }
    const originDef = PROVINCE_MAP[adjOriginId];

    n.gold -= COSTS.artillery;
    if (rel.status !== 'war') {
      rel.status = 'war';
      rel.opinion = Math.max(-100, rel.opinion - 35);
      this.markMapDirty();
      this.pushNews(`${NATION_MAP[p.ownerId].name}へ先制砲撃！交戦開始`, 'war');
      this.sound.playWarHorn();
    }

    const artShell: ArtilleryShell = {
      id: this.nextId++,
      ownerId: this.playerNationId,
      startX: originDef.x,
      startY: originDef.y,
      endX: targetDef.x,
      endY: targetDef.y,
      targetProvinceId: p.id,
      progress: 0,
      duration: 0.7,
      damage: 6 + Math.round(n.tech.attackLv * 1.2),
      kind: 'artillery',
    };
    this.shells.push(artShell);
    this.emitRealtimeShell(artShell);
    this.sound.playBoom(0.8);
    this.emitOnlineAction('artillery', { provinceId: p.id });
    this.emitHud(true);
  }

  public launchBomberStrike(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId === this.playerNationId) return;

    const rel = this.getRelation(this.playerNationId, p.ownerId);
    if (rel.status === 'alliance' || rel.status === 'nap') {
      this.pushNews('同盟・不可侵国への爆撃はできません', 'info');
      this.emitHud(true);
      return;
    }

    const ownedWithBomber = Object.values(this.provinces)
      .filter((pr) => pr.ownerId === this.playerNationId && (pr.research?.bomber ?? 0) >= 1)
      .sort((a, b) => {
        const aStock = (a.stock?.bomber ?? 0) >= 1 ? 1 : 0;
        const bStock = (b.stock?.bomber ?? 0) >= 1 ? 1 : 0;
        if (aStock !== bStock) return bStock - aStock;
        const aPref = a.id === this.lastOwnedProvinceId ? 1 : 0;
        const bPref = b.id === this.lastOwnedProvinceId ? 1 : 0;
        if (aPref !== bPref) return bPref - aPref;
        return (b.research?.bomber ?? 0) - (a.research?.bomber ?? 0);
      });

    const launchProv = ownedWithBomber[0];
    const bomberFlavor = getNationUnitFlavor(this.playerNationId, 'bomber');
    if (!launchProv) {
      this.pushNews(`「研究」タブで「${bomberFlavor.name}Ⅰ」を研究・生産すると遠距離爆撃できます`, 'info');
      this.emitHud(true);
      return;
    }
    if ((launchProv.stock?.bomber ?? 0) < 1) {
      this.pushNews(
        `「${bomberFlavor.name}」の保有がありません。「研究」タブで1機ずつ生産してください`,
        'info'
      );
      this.emitHud(true);
      return;
    }

    const tier = (launchProv.research?.bomber ?? 1) as 1 | 2 | 3;
    const spec = BOMBER_SORTIE_SPECS[tier];
    if (n.gold < spec.sortieGold) {
      this.pushNews(`${bomberFlavor.name} ${TIER_ROMAN[tier]} の出撃には資金 ${spec.sortieGold} が必要です`, 'info');
      this.emitHud(true);
      return;
    }

    const originDef = PROVINCE_MAP[launchProv.id];
    const targetDef = PROVINCE_MAP[p.id];
    n.gold -= spec.sortieGold;
    if (!launchProv.stock) launchProv.stock = createEmptyStock();
    launchProv.stock.bomber = Math.max(0, launchProv.stock.bomber - 1);
    if (rel.status !== 'war') {
      rel.status = 'war';
      rel.opinion = Math.max(-100, rel.opinion - 35);
      this.markMapDirty();
      this.pushNews(`${NATION_MAP[p.ownerId].name}へ${bomberFlavor.name} ${TIER_ROMAN[tier]} で急降下爆撃！交戦開始`, 'war');
      this.sound.playWarHorn();
    } else {
      this.pushNews(`${originDef.name}から${bomberFlavor.name} ${TIER_ROMAN[tier]} が${targetDef.name}へ発進！`, 'war');
    }

    const dist = Math.hypot(targetDef.x - originDef.x, targetDef.y - originDef.y);
    const duration = Math.max(2.2, Math.min(8.5, (dist / 85) * spec.durationMult));
    const bomberShell: ArtilleryShell = {
      id: this.nextId++,
      ownerId: this.playerNationId,
      startX: originDef.x,
      startY: originDef.y,
      endX: targetDef.x,
      endY: targetDef.y,
      targetProvinceId: p.id,
      progress: 0,
      duration,
      damage: spec.damage + n.tech.attackLv * 2,
      kind: 'bomber',
      tier,
    };
    this.shells.push(bomberShell);
    this.emitRealtimeShell(bomberShell);
    this.sound.playMarch();
    this.emitOnlineAction('artillery', {
      provinceId: p.id,
      targetId: launchProv.id,
      subType: 'bomber',
    });
    this.emitHud(true);
  }

  public fireNuke(): void {
    if (this.state !== 'PLAYING') return;
    const p = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const n = this.nations[this.playerNationId];
    if (!p || p.ownerId === this.playerNationId) return;
    const nukeCost = this.getNukeCost(this.playerNationId);
    if (n.gold < nukeCost) return;

    const targetDef = PROVINCE_MAP[p.id];
    let originDef = PROVINCE_MAP[this.playerNationId];
    let bestDist = Infinity;
    for (const prov of Object.values(this.provinces)) {
      if (prov.ownerId !== this.playerNationId) continue;
      const d = PROVINCE_MAP[prov.id];
      const dist = Math.hypot(d.x - targetDef.x, d.y - targetDef.y);
      if (dist < bestDist) {
        bestDist = dist;
        originDef = d;
      }
    }

    n.gold -= nukeCost;
    this.stats.nukesUsed += 1;
    const targetOwnerId = p.ownerId;
    const rel = this.getRelation(this.playerNationId, targetOwnerId);
    if (rel.status !== 'war') {
      rel.status = 'war';
      rel.napTimer = 0;
      rel.warTime = 0;
      rel.opinion = -100;
      this.markMapDirty();
      this.sound.playWarHorn();
    } else {
      rel.opinion = -100;
    }

    // DEFCON, World Tension & international outrage
    this.nukeThreat += 35;
    this.addWorldTension(22);
    this.adjustStability(this.playerNationId, -12);
    this.adjustStability(p.ownerId, -18);
    this.adjustWarSupport(p.ownerId, -8);
    this.defcon = Math.max(1, this.defcon - 1) as 1 | 2 | 3 | 4 | 5;
    for (const other of NATIONS) {
      if (other.id === this.playerNationId || this.nations[other.id]?.eliminated) continue;
      const oRel = this.getRelation(this.playerNationId, other.id);
      oRel.opinion = Math.max(-100, oRel.opinion - (oRel.status === 'alliance' ? 18 : 24));
    }

    const nukeShell: ArtilleryShell = {
      id: this.nextId++,
      ownerId: this.playerNationId,
      startX: originDef.x,
      startY: originDef.y,
      endX: targetDef.x,
      endY: targetDef.y,
      targetProvinceId: p.id,
      progress: 0,
      duration: 1.45,
      damage: 9999,
      kind: 'nuke',
    };
    this.shells.push(nukeShell);
    this.emitRealtimeShell(nukeShell);

    const scen = SCENARIOS[this.scenario];
    this.spawnBubble(originDef.id, pickLine(BUBBLE_LINES.nukeLaunch), { icon: 'fire', tone: 'war', duration: 3.6 });
    this.pushNews(`${this.getNationName(targetOwnerId)}に向けて${scen.nukeLabel}を発射！（DEFCON ${this.defcon}）`, 'war');
    this.sound.playSiren();
    this.unlockAchievement('nuke_lord');

    // Chance of coalition reaction when threat gets severe
    if (this.nukeThreat >= 70) {
      for (const other of NATIONS) {
        if (other.id === this.playerNationId || this.nations[other.id]?.eliminated) continue;
        const oRel = this.getRelation(this.playerNationId, other.id);
        if (oRel.status === 'neutral' && oRel.opinion <= -35 && Math.random() < 0.35) {
          oRel.status = 'war';
          oRel.warTime = 0;
          this.markMapDirty();
          this.pushNews(`${this.getNationName(other.id)}が国際制裁として参戦！`, 'war');
        }
      }
    }

    // Nuclear deterrence retaliation from surviving nuclear superpowers!
    this.triggerNuclearRetaliation(targetOwnerId);
    this.emitOnlineAction('nuke', { provinceId: p.id });
    this.emitHud(true);
  }

  private triggerNuclearRetaliation(victimNationId: string): void {
    const victimAlive = !this.nations[victimNationId]?.eliminated;
    const victimTrait = getNationTrait(victimNationId);
    const retaliatorId =
      victimAlive && victimTrait.hasNukeRetaliation && victimNationId !== this.playerNationId
        ? victimNationId
        : this.defcon <= 2
        ? Object.keys(this.nations).find(
            (id) =>
              id !== this.playerNationId &&
              !this.nations[id].eliminated &&
              getNationTrait(id).hasNukeRetaliation &&
              this.getRelation(this.playerNationId, id).status === 'war' &&
              Math.random() < 0.45
          ) ?? null
        : null;

    if (!retaliatorId) return;

    const playerProvs = Object.values(this.provinces).filter((pr) => pr.ownerId === this.playerNationId);
    if (playerProvs.length === 0) return;
    // Pick a frontier or high-troop province (avoid wiping out capital if player only has 2+ lands)
    const nonCap = playerProvs.filter((pr) => !pr.isCapital);
    const pool = nonCap.length > 0 ? nonCap : playerProvs;
    pool.sort((a, b) => b.troops - a.troops);
    const targetProv = pool[0];
    const targetDef = PROVINCE_MAP[targetProv.id];
    const originProv =
      Object.values(this.provinces).find((pr) => pr.ownerId === retaliatorId && pr.isCapital) ??
      Object.values(this.provinces).find((pr) => pr.ownerId === retaliatorId);
    if (!originProv) return;
    const originDef = PROVINCE_MAP[originProv.id];

    const retaliateShell: ArtilleryShell = {
      id: this.nextId++,
      ownerId: retaliatorId,
      startX: originDef.x,
      startY: originDef.y,
      endX: targetDef.x,
      endY: targetDef.y,
      targetProvinceId: targetProv.id,
      progress: 0,
      duration: 2.35,
      damage: 9999,
      kind: 'nuke',
    };
    this.shells.push(retaliateShell);
    this.emitRealtimeShell(retaliateShell);

    this.incomingNukeAlert = `警告：${this.getNationName(retaliatorId)}が${targetDef.name}へ報復発射！`;
    this.spawnBubble(originProv.id, pickLine(BUBBLE_LINES.nukeRetaliate), { icon: 'skull', tone: 'war', duration: 4.0 });
    this.pushNews(this.incomingNukeAlert, 'war');
    this.sound.playSiren();
  }

  // === DIPLOMACY ACTIONS ===
  public sendGift(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const n = this.nations[this.playerNationId];
    const rel = this.getRelation(this.playerNationId, targetNationId);
    if (n.gold < COSTS.gift || rel.giftCooldown > 0) return;
    n.gold -= COSTS.gift;
    const gain = 26 + Math.round(this.getNationPoliticsMods(this.playerNationId).giftBonus);
    rel.opinion = Math.min(100, rel.opinion + gain);
    rel.giftCooldown = 8;
    this.sound.playCoin();
    this.pushNews(`${NATION_MAP[targetNationId].name}へ親善資金を送付（友好度 +${gain}）`, 'peace');
    this.emitOnlineAction('gift', { targetId: targetNationId });
    this.emitHud(true);
  }

  public signNap(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const n = this.nations[this.playerNationId];
    const rel = this.getRelation(this.playerNationId, targetNationId);
    if (rel.status !== 'neutral' || n.gold < COSTS.nap || rel.opinion < -10) return;
    n.gold -= COSTS.nap;
    rel.status = 'nap';
    rel.napTimer = 70;
    rel.opinion = Math.min(100, rel.opinion + 16);
    this.sound.playAlliance();
    this.pushNews(`${NATION_MAP[targetNationId].name}と不可侵条約を締結`, 'peace');
    this.emitOnlineAction('nap', { targetId: targetNationId });
    this.emitHud(true);
  }

  public formAlliance(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const rel = this.getRelation(this.playerNationId, targetNationId);
    if (rel.status === 'war' || rel.status === 'alliance' || rel.opinion < 45) return;
    rel.status = 'alliance';
    rel.napTimer = 0;
    rel.opinion = Math.min(100, rel.opinion + 15);
    this.stats.alliancesFormed += 1;
    if (this.worldTension >= 20) this.addWorldTension(4);
    this.markMapDirty();
    this.sound.playAlliance();
    const allyProv = Object.values(this.provinces).find((pr) => pr.ownerId === targetNationId);
    if (allyProv) {
      this.spawnBubble(allyProv.id, pickLine(BUBBLE_LINES.alliance), { icon: 'heart', tone: 'peace' });
    }
    this.pushNews(`${this.getNationName(targetNationId)}と軍事同盟を締結！`, 'peace');
    this.emitOnlineAction('alliance', { targetId: targetNationId });
    this.checkVictory();
    this.emitHud(true);
  }

  public pingAlly(provinceId: string, mode: 'attack' | 'defend'): void {
    if (this.state !== 'PLAYING') return;
    const prov = this.provinces[provinceId];
    if (!prov) return;
    this.alliedPing = {
      provinceId,
      mode,
      createdAt: this.elapsedSeconds,
      expiresAt: this.elapsedSeconds + 45,
    };
    this.sound.playPing();
    this.spawnBubble(
      provinceId,
      pickLine(mode === 'attack' ? BUBBLE_LINES.pingAttack : BUBBLE_LINES.pingDefend),
      { icon: mode === 'attack' ? 'alert' : 'shield', tone: mode === 'attack' ? 'war' : 'peace' }
    );
    this.pushNews(
      mode === 'attack'
        ? `同盟軍へ作戦指示：${PROVINCE_MAP[provinceId].name}を攻撃目標に指定`
        : `同盟軍へ作戦指示：${PROVINCE_MAP[provinceId].name}への防衛を要請`,
      mode === 'attack' ? 'war' : 'peace'
    );
    this.unlockAchievement('commander');
    this.emitHud(true);
  }

  public clearAlliedPing(): void {
    if (this.state !== 'PLAYING') return;
    this.alliedPing = null;
    this.sound.playClick();
    this.emitHud(true);
  }

  public callAllyAttack(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const n = this.nations[this.playerNationId];
    const rel = this.getRelation(this.playerNationId, targetNationId);
    if (rel.status !== 'alliance' || n.gold < COSTS.callAlly) return;

    let launched = false;
    for (const p of Object.values(this.provinces)) {
      if (p.ownerId !== targetNationId || p.troops < 6) continue;
      const def = PROVINCE_MAP[p.id];
      const enemyNeighbor = def.neighbors.find((nbId) => {
        const nb = this.provinces[nbId];
        if (nb.ownerId === targetNationId || nb.ownerId === this.playerNationId) return false;
        return this.getRelation(this.playerNationId, nb.ownerId).status === 'war';
      });
      if (enemyNeighbor) {
        n.gold -= COSTS.callAlly;
        this.trySendSquad(p.id, enemyNeighbor, 0.55, true);
        this.pushNews(
          `同盟国${NATION_MAP[targetNationId].name}が${PROVINCE_MAP[enemyNeighbor].name}へ出撃！`,
          'war'
        );
        this.emitOnlineAction('callAlly', { targetId: targetNationId });
        launched = true;
        break;
      }
    }
    if (!launched) {
      this.pushNews(`${NATION_MAP[targetNationId].name}に隣接する交戦相手がいません`, 'info');
    }
    this.emitHud(true);
  }

  public declareWar(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const player = this.nations[this.playerNationId];
    if (!player) return;
    this.ensureNationPolitics(player);
    const rel = this.getRelation(this.playerNationId, targetNationId);
    if (rel.status === 'war') return;

    const justIdx = player.warJustifications!.findIndex((j) => j.targetId === targetNationId);
    const hasReadyGoal = justIdx >= 0 && player.warJustifications![justIdx].ready;
    const isFreeTension = this.worldTension >= TENSION_FREE_WAR_THRESHOLD;
    if (!hasReadyGoal && !isFreeTension) {
      // Prompt / kick off justification instead of instant unprovoked war
      if (justIdx >= 0) {
        this.pushNews(
          `${this.getNationName(targetNationId)}への宣戦正当化が進行中です（あと${Math.ceil(player.warJustifications![justIdx].remaining)}秒）`,
          'info'
        );
      } else {
        this.justifyWar(targetNationId);
      }
      this.emitHud(true);
      return;
    }

    if (justIdx >= 0) {
      player.warJustifications!.splice(justIdx, 1);
    }
    rel.status = 'war';
    rel.napTimer = 0;
    rel.warTime = 0;
    rel.opinion = Math.max(-100, rel.opinion - 48);
    this.addWorldTension(8);
    this.adjustStability(this.playerNationId, hasReadyGoal ? -4 : -8);
    this.adjustWarSupport(this.playerNationId, 6 + Math.round(this.worldTension * 0.08));
    this.adjustWarSupport(targetNationId, 12);
    this.markMapDirty();
    this.sound.playWarHorn();
    this.pushNews(`${NATION_MAP[targetNationId].name}に宣戦布告！`, 'war');
    this.emitOnlineAction('war', { targetId: targetNationId });
    this.emitHud(true);
  }

  public proposePeace(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const n = this.nations[this.playerNationId];
    const rel = this.getRelation(this.playerNationId, targetNationId);
    if (rel.status !== 'war') return;
    const playerStr = this.getNationTroops(this.playerNationId);
    const enemyStr = this.getNationTroops(targetNationId);
    const free = playerStr >= enemyStr * 1.15 || rel.warTime > 25;
    const cost = free ? 0 : COSTS.peace;
    if (n.gold < cost) return;
    n.gold -= cost;
    rel.status = 'neutral';
    rel.warTime = 0;
    rel.opinion = Math.min(20, rel.opinion + 20);
    this.markMapDirty();
    this.sound.playAlliance();
    this.pushNews(`${NATION_MAP[targetNationId].name}と和平成立`, 'peace');
    this.emitOnlineAction('peace', { targetId: targetNationId });
    this.emitHud(true);
  }

  private getAnnexRequiredMultiplier(actorId: string): number {
    const counts: Record<string, number> = {};
    for (const p of Object.values(this.provinces)) {
      counts[p.ownerId] = (counts[p.ownerId] ?? 0) + 1;
    }
    const actorCount = counts[actorId] ?? 0;
    let maxOtherCount = 0;
    for (const [ownerId, count] of Object.entries(counts)) {
      if (ownerId !== actorId && count > maxOtherCount) {
        maxOtherCount = count;
      }
    }
    return actorCount > maxOtherCount ? 5 : 30;
  }

  public demandAnnex(targetNationId: string): void {
    if (this.state !== 'PLAYING') return;
    const targetProvs = Object.values(this.provinces).filter((p) => p.ownerId === targetNationId);
    if (targetProvs.length !== 1) return;
    const reqMult = this.getAnnexRequiredMultiplier(this.playerNationId);
    if (this.getNationTroops(this.playerNationId) < this.getNationTroops(targetNationId) * reqMult) return;

    const p = targetProvs[0];
    p.ownerId = this.playerNationId;
    p.isCapital = false;
    p.captureFlash = 1;
    p.morale = Math.max(55, p.morale - 15);
    this.nations[targetNationId].eliminated = true;
    this.stats.captures += 1;
    this.markMapDirty();
    this.sound.playCapture();
    this.spawnBurst(PROVINCE_MAP[p.id].x, PROVINCE_MAP[p.id].y, '#FACC15', 14, 'spark');
    this.pushNews(`${NATION_MAP[targetNationId].name}が無血併合を受け入れました！`, 'capture');
    this.emitOnlineAction('annex', { targetId: targetNationId });
    this.checkVictory();
    this.emitHud(true);
  }

  private executeCedeProvince(
    actorId: string,
    provinceId: string,
    allyNationId: string,
    emitEffects: boolean
  ): boolean {
    if (!provinceId || !allyNationId || actorId === allyNationId) return false;
    const p = this.provinces[provinceId];
    if (!p || p.ownerId !== actorId) return false;
    if (!this.nations[allyNationId] || this.nations[allyNationId].eliminated) return false;

    const rel = this.getRelation(actorId, allyNationId);
    if (rel.status !== 'alliance') return false;

    const actorOwned = Object.values(this.provinces).filter((pr) => pr.ownerId === actorId);
    if (actorOwned.length <= 1) return false;

    const wasCapital = p.isCapital;
    p.ownerId = allyNationId;
    p.isCapital = false;
    p.captureFlash = 1;
    p.moodTimer = 2.2;
    p.lastMood = 'happy';

    if (wasCapital) {
      const remaining = actorOwned
        .filter((pr) => pr.id !== p.id)
        .sort((a, b) => b.troops - a.troops);
      if (remaining[0]) {
        remaining[0].isCapital = true;
      }
    }

    rel.opinion = Math.min(100, rel.opinion + 14);
    this.markMapDirty();

    if (emitEffects) {
      const pDef = PROVINCE_MAP[p.id];
      if (pDef) {
        this.spawnBurst(pDef.x, pDef.y, '#34D399', 10, 'spark');
        this.spawnLabel(pDef.x, pDef.y - 18, `譲渡`, '#10B981');
      }
      if (actorId === this.playerNationId || allyNationId === this.playerNationId) {
        this.sound.playAlliance();
        this.pushNews(
          `${this.getNationName(actorId)}が${PROVINCE_MAP[p.id]?.name ?? p.id}を${this.getNationName(allyNationId)}へ譲渡しました`,
          'peace'
        );
      }
    }

    this.checkVictory();
    return true;
  }

  public cedeProvinceToAlly(allyNationId: string, provinceId?: string): boolean {
    if (this.state !== 'PLAYING') return false;
    const pid = provinceId ?? this.selectedProvinceId;
    if (!pid) return false;
    const ok = this.executeCedeProvince(this.playerNationId, pid, allyNationId, true);
    if (!ok) {
      const actorOwned = Object.values(this.provinces).filter(
        (pr) => pr.ownerId === this.playerNationId
      );
      if (actorOwned.length <= 1) {
        this.pushNews('最後の1領は譲渡できません', 'info');
      }
      this.emitHud(true);
      return false;
    }
    this.emitOnlineAction('cede', { provinceId: pid, targetId: allyNationId });
    this.emitHud(true);
    return true;
  }

  // === SIMULATION LOOP ===
  private stepVisualsOnly(dt: number): void {
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.nukeFlash > 0) this.nukeFlash = Math.max(0, this.nukeFlash - dt * 1.15);
    if (this.achievementToastTimer > 0) {
      this.achievementToastTimer = Math.max(0, this.achievementToastTimer - dt);
      if (this.achievementToastTimer === 0) {
        this.latestAchievement = null;
      }
    }
    for (const p of Object.values(this.provinces)) {
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 3);
      if (p.captureFlash > 0) p.captureFlash = Math.max(0, p.captureFlash - dt * 1.4);
      if (p.moodTimer > 0) p.moodTimer = Math.max(0, p.moodTimer - dt);
    }
    this.speechBubbles.forEach((b) => {
      b.life += dt;
    });
    this.speechBubbles = this.speechBubbles.filter((b) => b.life < b.maxLife);
    this.particles.forEach((pt) => {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'ring') pt.size += dt * 45;
    });
    this.particles = this.particles.filter((pt) => pt.life < pt.maxLife);
    this.labels.forEach((l) => {
      l.life += dt;
      l.y += l.vy * dt;
    });
    this.labels = this.labels.filter((l) => l.life < l.maxLife);
  }

  private triggerRandomWorldEvent(): void {
    const tpl = WORLD_EVENTS[Math.floor(Math.random() * WORLD_EVENTS.length)];
    this.activeEvent = instantiateWorldEvent(tpl);
    this.sound.playEventChime();
    this.pushNews(`【世界イベント】${tpl.title}：${tpl.desc}`, tpl.tone === 'bad' ? 'war' : 'peace');

    const pNation = this.nations[this.playerNationId];
    if (tpl.instantGold && pNation) {
      pNation.gold += tpl.instantGold;
    }
    if (tpl.instantTroops) {
      for (const p of Object.values(this.provinces)) {
        if (p.ownerId === this.playerNationId) {
          p.troops += tpl.instantTroops;
        }
      }
    }
    if (tpl.moraleDelta) {
      for (const p of Object.values(this.provinces)) {
        p.morale = Math.max(20, Math.min(100, p.morale + tpl.moraleDelta));
      }
    }
    const playerProv = Object.values(this.provinces).find((pr) => pr.ownerId === this.playerNationId && pr.isCapital)
      ?? Object.values(this.provinces).find((pr) => pr.ownerId === this.playerNationId);
    if (playerProv) {
      this.spawnBubble(playerProv.id, tpl.bubbleText, {
        icon: tpl.bubbleIcon,
        tone: tpl.tone === 'bad' ? 'panic' : tpl.tone === 'good' ? 'gold' : 'normal',
        duration: 4.0,
      });
    }
    this.emitHud(true);
  }

  private step(dt: number): void {
    if (this.studyMode) {
      this.stepVisualsOnly(dt);
      const arrived: MarchingSquad[] = [];
      for (const sq of this.squads) {
        sq.progress += sq.speed * dt;
        if (sq.progress >= 1) arrived.push(sq);
      }
      if (arrived.length > 0) {
        this.squads = this.squads.filter((s) => s.progress < 1);
        for (const sq of arrived) this.resolveSquadArrival(sq);
      }
      const landed: ArtilleryShell[] = [];
      for (const sh of this.shells) {
        sh.progress += dt / sh.duration;
        if (sh.progress >= 1) landed.push(sh);
      }
      if (landed.length > 0) {
        this.shells = this.shells.filter((s) => s.progress < 1);
        for (const sh of landed) this.resolveShellHit(sh);
      }
      return;
    }

    this.elapsedSeconds += dt;
    this.timelapseTimer += dt;
    if (this.timelapseTimer >= 8) {
      this.timelapseTimer = 0;
      this.recordTimelapseFrame(false);
    }
    if (!this.onlineMode) {
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= AUTO_SAVE_INTERVAL) {
        this.saveGame(true);
      }
    }
    this.stepVisualsOnly(dt);

    // Random world events (single-player or online host only)
    if (this.activeEvent) {
      this.activeEvent.remaining -= dt;
      if (this.activeEvent.remaining <= 0) {
        this.activeEvent = null;
      }
    }
    if (!this.onlineMode || this.onlineIsHost) {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        this.nextEventTimer = 38 + Math.random() * 20;
        this.triggerRandomWorldEvent();
      }
    }

    // Gradual DEFCON & World Tension cooling
    if (this.nukeThreat > 0) {
      this.nukeThreat = Math.max(0, this.nukeThreat - dt * 0.45);
      if (this.nukeThreat < 15 && this.defcon < 5 && this.shells.every((s) => s.kind !== 'nuke')) {
        this.defcon = Math.min(5, this.defcon + 1) as 1 | 2 | 3 | 4 | 5;
      }
    }
    if (this.worldTension > 0 && !Object.values(this.relations).some((r) => r.status === 'war')) {
      this.worldTension = Math.max(0, this.worldTension - dt * 0.08);
    }

    // Recompute supply/encirclement map whenever territory or alliances change
    this.supplyRecomputeTimer -= dt;
    if (this.supplyDirty || this.supplyRecomputeTimer <= 0) {
      this.recomputeSupplyAll();
      this.supplyRecomputeTimer = 1.5;
    }

    // Expire allied ping
    if (this.alliedPing && this.elapsedSeconds >= this.alliedPing.expiresAt) {
      this.alliedPing = null;
    }

    // Track wealth achievement
    if (this.nations[this.playerNationId]?.gold >= 10000) {
      this.unlockAchievement('rich_empire');
    }

    for (const rel of Object.values(this.relations)) {
      if (rel.giftCooldown > 0) rel.giftCooldown = Math.max(0, rel.giftCooldown - dt);
      if (rel.status === 'nap') {
        rel.napTimer -= dt;
        if (rel.napTimer <= 0) {
          rel.status = 'neutral';
          rel.napTimer = 0;
        }
      }
      if (rel.status === 'war') rel.warTime += dt;
    }

    const evGold = this.activeEvent?.goldMult ?? 1;
    const evFood = this.activeEvent?.foodMult ?? 1;
    const evRegen = this.activeEvent?.regenMult ?? 1;

    const stepProvCounts: Record<string, number> = {};
    for (const p of Object.values(this.provinces)) {
      stepProvCounts[p.ownerId] = (stepProvCounts[p.ownerId] ?? 0) + 1;
    }

    const nationPolModsMap: Record<string, PoliticsModifiers> = {};
    for (const n of Object.values(this.nations)) {
      const pol = this.ensureNationPolitics(n);
      if (pol.rallyTimer > 0) pol.rallyTimer = Math.max(0, pol.rallyTimer - dt);
      for (const [k, cd] of Object.entries(pol.decisionCooldowns)) {
        const nextCd = cd - dt;
        if (nextCd <= 0) delete pol.decisionCooldowns[k];
        else pol.decisionCooldowns[k] = nextCd;
      }

      // Tick National Focus timer
      if ((!this.onlineMode || this.onlineIsHost) && n.activeFocus) {
        n.activeFocus.remaining -= dt;
        if (n.activeFocus.remaining <= 0) {
          const done = n.activeFocus;
          n.activeFocus = null;
          if (!n.completedFocuses!.includes(done.focusId)) {
            n.completedFocuses!.push(done.focusId);
          }
          const fDef = FOCUS_MAP[done.focusId];
          if (fDef) {
            if (fDef.goldBonus) n.gold += fDef.goldBonus;
            if (fDef.foodBonus) n.food += fDef.foodBonus;
            if (fDef.stabilityBonus) this.adjustStability(n.id, fDef.stabilityBonus);
            if (fDef.warSupportBonus) this.adjustWarSupport(n.id, fDef.warSupportBonus);
            if (n.id === this.playerNationId) {
              this.sound.playAlliance();
              const fName = getNationFocusName(n.id, done.focusId, fDef.name);
              this.pushNews(`国家方針「${fName}」を達成！（${fDef.shortDesc}）`, 'peace');
            }
          }
        }
      }

      // Tick War Justification timers
      if ((!this.onlineMode || this.onlineIsHost) && n.warJustifications && n.warJustifications.length > 0) {
        for (const j of n.warJustifications) {
          if (j.ready) continue;
          j.remaining -= dt;
          if (j.remaining <= 0) {
            j.remaining = 0;
            j.ready = true;
            if (n.id === this.playerNationId) {
              this.sound.playWarHorn();
              this.pushNews(
                `${this.getNationName(j.targetId)}への宣戦正当化が完了！外交タブから開戦できます。`,
                'war'
              );
            }
          }
        }
      }

      const pMods = this.getNationPoliticsMods(n.id);
      nationPolModsMap[n.id] = pMods;
      const pCount = stepProvCounts[n.id] ?? 0;
      if (pCount > 0 && !n.eliminated) {
        const ppRate = (1.4 + Math.min(2.6, pCount * 0.08)) * pMods.ppMult;
        n.politicalPower = Math.min(PP_MAX, (n.politicalPower ?? 0) + ppRate * dt);
      }
    }

    for (const p of Object.values(this.provinces)) {
      const n = this.nations[p.ownerId];
      if (!n) continue;
      const trait = getNationTrait(p.ownerId);
      const polMods = nationPolModsMap[p.ownerId] ?? this.getNationPoliticsMods(p.ownerId);
      const tierMods = this.getPowerTierMods(p.ownerId, stepProvCounts[p.ownerId] ?? 1);
      const moraleMult = 0.72 + (p.morale / 100) * 0.45;
      const isSupplied = p.supplied !== false;
      const aiBonus =
        p.ownerId === this.playerNationId || (this.onlineMode && this.onlineHumanNations.has(p.ownerId))
          ? 1
          : this.difficulty === 'easy'
          ? 0.8
          : this.difficulty === 'hard'
          ? 1.65
          : 1.12;
      const capBonus = p.isCapital ? 1.18 : 1;

      n.gold +=
        (1.9 + p.economyLv * 1.7) *
        moraleMult *
        aiBonus *
        capBonus *
        tierMods.goldFood *
        (trait.goldMult ?? 1) *
        polMods.goldMult *
        evGold *
        dt;
      n.food +=
        (1.6 + p.agriLv * 2.0) *
        moraleMult *
        aiBonus *
        tierMods.goldFood *
        (trait.foodMult ?? 1) *
        polMods.foodMult *
        evFood *
        dt;

      const foodSupply = n.food > 8 ? 1 : 0.35;
      const area = PROVINCE_MAP[p.id]?.area ?? 0;
      const cap = this.getProvinceCap(p);
      // Encircled / unsupplied provinces halt troop regeneration!
      if (isSupplied && p.troops < cap) {
        p.troops = Math.min(
          cap,
          p.troops +
            (0.45 + p.factoryLv * 0.38) *
              foodSupply *
              moraleMult *
              aiBonus *
              capBonus *
              tierMods.regen *
              (trait.regenMult ?? 1) *
              polMods.regenMult *
              getAreaRegenMult(area) *
              evRegen *
              dt
        );
      }
      n.food = Math.max(0, n.food - p.troops * 0.036 * polMods.foodUpkeepMult * dt);

      if (!isSupplied) p.morale = Math.max(30, p.morale - dt * 0.85);
      else if (n.food <= 1) p.morale = Math.max(25, p.morale - dt * 1.2);
      else if (p.morale < 75) p.morale = Math.min(75, p.morale + dt * 0.6 * polMods.moraleRegenMult);

      // Tick per-province unit research timer (host authoritative in online mode)
      if ((!this.onlineMode || this.onlineIsHost) && p.activeResearch) {
        p.activeResearch.remaining -= dt * polMods.researchSpeedMult * tierMods.industrySpeed;
        if (p.activeResearch.remaining <= 0) {
          const done = p.activeResearch;
          p.activeResearch = null;
          if (!p.research) p.research = createEmptyResearch();
          if (done.targetTier > p.research[done.unit]) {
            p.research[done.unit] = done.targetTier;
          }
          const def = UNIT_RESEARCH_DEFS[done.unit];
          const pDef = PROVINCE_MAP[p.id];
          if (p.ownerId === this.playerNationId) {
            this.sound.playAlliance();
            const uFlavor = getNationUnitFlavor(p.ownerId, done.unit);
            if (pDef) {
              this.spawnBurst(pDef.x, pDef.y, def.accent, 12, 'spark');
              this.spawnLabel(pDef.x, pDef.y - 22, `${uFlavor.shortName}${TIER_ROMAN[done.targetTier]} 完成！`, def.accent);
            }
            this.pushNews(
              `${pDef?.name ?? p.id}：「${uFlavor.name} ${TIER_ROMAN[done.targetTier]}」の研究が完了！同タブで1${getUnitCounterLabel(done.unit)}ずつ生産できます`,
              'peace'
            );
          }
        }
      }

      // Tick active per-province 1-by-1 unit production
      if (p.activeProduction) {
        p.activeProduction.remaining -=
          dt * Math.min(1.5, Math.max(0.9, polMods.researchSpeedMult)) * tierMods.industrySpeed;
        if (p.activeProduction.remaining <= 0) {
          const done = p.activeProduction;
          p.activeProduction = null;
          if (!p.stock) p.stock = createEmptyStock();
          p.stock[done.unit] = Math.min(99, (p.stock[done.unit] ?? 0) + 1);
          const def = UNIT_RESEARCH_DEFS[done.unit];
          const pDef = PROVINCE_MAP[p.id];
          if (p.ownerId === this.playerNationId) {
            this.sound.playAlliance();
            const uFlavor = getNationUnitFlavor(p.ownerId, done.unit);
            const cnt = getUnitCounterLabel(done.unit);
            if (pDef) {
              this.spawnBurst(pDef.x, pDef.y, def.accent, 10, 'spark');
              this.spawnLabel(
                pDef.x,
                pDef.y - 24,
                `${uFlavor.shortName}${TIER_ROMAN[done.tier]} +1${cnt}`,
                def.accent
              );
            }
            this.pushNews(
              `${pDef?.name ?? p.id}：「${uFlavor.name} ${TIER_ROMAN[done.tier]}」が1${cnt}完成！（保有 ${p.stock[done.unit]}${cnt}）`,
              'peace'
            );
          }
        }
      }
    }

    const arrived: MarchingSquad[] = [];
    for (const sq of this.squads) {
      sq.progress += sq.speed * dt;
      if (sq.progress >= 1) arrived.push(sq);
    }
    if (arrived.length > 0) {
      this.squads = this.squads.filter((s) => s.progress < 1);
      for (const sq of arrived) this.resolveSquadArrival(sq);
    }

    const landed: ArtilleryShell[] = [];
    for (const sh of this.shells) {
      sh.progress += dt / sh.duration;
      if (sh.progress >= 1) landed.push(sh);
    }
    if (landed.length > 0) {
      this.shells = this.shells.filter((s) => s.progress < 1);
      for (const sh of landed) this.resolveShellHit(sh);
    }

    // Staggered AI thinking across 160+ countries (host authoritative in online mode)
    if (!this.onlineMode || this.onlineIsHost) {
      for (const n of Object.values(this.nations)) {
        if (
          n.id === this.playerNationId ||
          n.eliminated ||
          (this.onlineMode && this.onlineHumanNations.has(n.id))
        ) {
          continue;
        }
        n.aiTimer -= dt;
        if (n.aiTimer <= 0) {
          n.aiTimer =
            this.difficulty === 'hard'
              ? 1.8 + Math.random() * 2.2
              : this.difficulty === 'easy'
              ? 6.5 + Math.random() * 4.0
              : 3.8 + Math.random() * 3.2;
          this.runAiTurn(n);
        }
      }

      // Global anti-stalemate watchdog: keep at least a couple of fronts active when nations cap out
      const activeAiOffensives = this.squads.filter(
        (s) => !s.isReinforce && s.ownerId !== this.playerNationId && !(this.onlineMode && this.onlineHumanNations.has(s.ownerId))
      ).length;
      if (activeAiOffensives < 2) {
        this.globalWarIdleTimer += dt;
        if (this.globalWarIdleTimer >= 3.5) {
          this.globalWarIdleTimer = 0;
          this.sparkGlobalConflict();
        }
      } else {
        this.globalWarIdleTimer = 0;
      }
    }
  }

  private resolveShellHit(sh: ArtilleryShell): void {
    const prov = this.provinces[sh.targetProvinceId];
    if (!prov) return;
    const def = PROVINCE_MAP[prov.id];

    // In Study Mode: apply realistic live troop reduction + explosion VFX/labels!
    if (this.studyMode) {
      this.studyShellDamage.delete(sh.id);
      const isSameOrAlly =
        sh.ownerId === prov.ownerId ||
        this.getRelation(sh.ownerId, prov.ownerId).status === 'alliance';
      if (isSameOrAlly && sh.kind !== 'nuke') {
        // Territory was already liberated/captured by an ally while shell was in flight — skip friendly fire
        return;
      }
      prov.hitFlash = 1;
      const curVal = this.studyTroopValues.get(prov.id);
      const explicitDmg = this.studyShellDamage.get(sh.id);
      if (sh.kind === 'nuke') {
        const loss =
          curVal !== undefined
            ? Math.max(10000, Math.round(explicitDmg ?? curVal * 0.65))
            : Math.round(explicitDmg ?? 150000);
        if (curVal !== undefined) {
          this.setStudyTroopValue(prov.id, Math.max(10000, curVal - loss));
        }
        prov.moodTimer = 4.5;
        prov.lastMood = 'hurt';
        this.sound.playNukeBoom();
        this.shakeTime = Math.max(this.shakeTime, 0.72);
        if (!this.prefersReducedMotion) this.nukeFlash = 0.92;
        this.particles.push({
          x: def.x, y: def.y, vx: 0, vy: 0, size: 14, color: '#FEF08A', life: 0, maxLife: 1.05, kind: 'ring',
        });
        this.particles.push({
          x: def.x, y: def.y, vx: 0, vy: 0, size: 8, color: '#F97316', life: 0, maxLife: 1.25, kind: 'ring',
        });
        this.spawnBurst(def.x, def.y, '#FEF08A', 22, 'spark');
        this.spawnBurst(def.x, def.y, '#F97316', 20, 'smoke');
        this.spawnBurst(def.x, def.y, '#334155', 16, 'smoke');
        this.spawnLabel(def.x, def.y - 26, `壊滅 -${formatJapaneseTroops(loss)}`, '#FACC15');
        this.spawnBubble(prov.id, pickLine(BUBBLE_LINES.nukeHit), { icon: 'skull', tone: 'panic', duration: 4.5 });
        this.pushNews(`【被害】${this.getNationName(prov.ownerId)}に壊滅的被害（-${formatJapaneseTroops(loss)}）`, 'war');
        this.emitHud(true);
      } else {
        const loss =
          curVal !== undefined
            ? Math.max(10000, Math.round(explicitDmg ?? Math.min(curVal * 0.22, Math.max(60000, curVal * 0.14))))
            : Math.round(explicitDmg ?? 100000);
        if (curVal !== undefined) {
          this.setStudyTroopValue(prov.id, Math.max(10000, curVal - loss));
        }
        prov.moodTimer = 2.4;
        prov.lastMood = 'worried';
        this.sound.playBoom(0.95);
        this.shakeTime = Math.max(this.shakeTime, 0.16);
        this.spawnBurst(def.x, def.y, '#F97316', 12, 'smoke');
        this.spawnLabel(def.x, def.y - 20, `砲撃 -${formatJapaneseTroops(loss)}`, '#F87171');
      }
      return;
    }

    // On online guests for host-synced shells, play full impact VFX/sound without modifying game stats
    if (this.onlineMode && !this.onlineIsHost && sh.id < 0) {
      prov.hitFlash = 1;
      if (sh.kind === 'nuke') {
        this.sound.playNukeBoom();
        this.shakeTime = Math.max(this.shakeTime, 0.72);
        if (!this.prefersReducedMotion) this.nukeFlash = 0.92;
        this.particles.push({
          x: def.x, y: def.y, vx: 0, vy: 0, size: 14, color: '#FEF08A', life: 0, maxLife: 1.05, kind: 'ring',
        });
        this.particles.push({
          x: def.x, y: def.y, vx: 0, vy: 0, size: 8, color: '#F97316', life: 0, maxLife: 1.25, kind: 'ring',
        });
        this.spawnBurst(def.x, def.y, '#FEF08A', 22, 'spark');
        this.spawnBurst(def.x, def.y, '#F97316', 20, 'smoke');
        this.spawnBurst(def.x, def.y, '#334155', 16, 'smoke');
        this.spawnBubble(prov.id, pickLine(BUBBLE_LINES.nukeHit), { icon: 'skull', tone: 'panic', duration: 4.5 });
      } else {
        this.sound.playBoom(0.95);
        this.shakeTime = Math.max(this.shakeTime, 0.14);
        this.spawnBurst(def.x, def.y, '#F97316', 10, 'smoke');
      }
      return;
    }

    if (sh.kind === 'nuke') {
      const primaryKilled = Math.max(0, Math.round(prov.troops - 1));
      prov.troops = 1;
      prov.fortLv = 0;
      prov.morale = 20;
      prov.economyLv = Math.max(1, prov.economyLv - 1);
      prov.agriLv = Math.max(1, prov.agriLv - 1);
      prov.factoryLv = Math.max(1, prov.factoryLv - 1);
      prov.hitFlash = 1;
      prov.moodTimer = 4.5;
      prov.lastMood = 'hurt';

      let totalKilled = primaryKilled;

      // Devastating blast wave splashes nearby foreign countries (never harms player lands)
      for (const nbId of def.neighbors) {
        const nb = this.provinces[nbId];
        if (!nb || nb.ownerId === sh.ownerId) continue;
        const nbDef = PROVINCE_MAP[nbId];
        const splash = Math.max(0, Math.round(nb.troops * 0.5));
        nb.troops = Math.max(1, nb.troops - splash);
        nb.fortLv = Math.max(0, nb.fortLv - 1);
        nb.morale = Math.max(20, nb.morale - 25);
        nb.hitFlash = 0.85;
        nb.moodTimer = 3.2;
        nb.lastMood = 'worried';
        totalKilled += splash;
        if (splash > 0) {
          this.spawnLabel(nbDef.x, nbDef.y - 16, `-${splash}`, '#F97316');
        }
      }

      if (sh.ownerId === this.playerNationId) {
        this.stats.enemiesDefeated += totalKilled;
      }

      this.sound.playNukeBoom();
      this.shakeTime = Math.max(this.shakeTime, 0.72);
      if (!this.prefersReducedMotion) {
        this.nukeFlash = 0.92;
      }

      // Double shockwave rings + mushroom cloud burst
      this.particles.push({
        x: def.x,
        y: def.y,
        vx: 0,
        vy: 0,
        size: 14,
        color: '#FEF08A',
        life: 0,
        maxLife: 1.05,
        kind: 'ring',
      });
      this.particles.push({
        x: def.x,
        y: def.y,
        vx: 0,
        vy: 0,
        size: 8,
        color: '#F97316',
        life: 0,
        maxLife: 1.25,
        kind: 'ring',
      });
      this.spawnBurst(def.x, def.y, '#FEF08A', 22, 'spark');
      this.spawnBurst(def.x, def.y, '#F97316', 20, 'smoke');
      this.spawnBurst(def.x, def.y, '#334155', 16, 'smoke');
      if (sh.ownerId !== this.playerNationId) {
        this.incomingNukeAlert = null;
      }

      this.spawnBubble(prov.id, pickLine(BUBBLE_LINES.nukeHit), { icon: 'skull', tone: 'panic', duration: 4.5 });
      this.spawnLabel(def.x, def.y - 24, `着弾 -${totalKilled}`, '#FACC15');
      this.pushNews(
        `${this.getNationName(prov.ownerId)}に${SCENARIOS[this.scenario].nukeLabel}が着弾！周辺国を含め兵力 ${totalKilled} が壊滅`,
        'war'
      );
      this.emitHud(true);
      return;
    }

    if (sh.kind === 'bomber') {
      const bTier = (sh.tier && sh.tier >= 1 && sh.tier <= 3 ? sh.tier : 1) as 1 | 2 | 3;
      const spec = BOMBER_SORTIE_SPECS[bTier];
      const applied = Math.max(0, Math.round(Math.min(prov.troops - 1, sh.damage * (1 - prov.fortLv * 0.06))));
      prov.troops = Math.max(1, prov.troops - applied);
      prov.hitFlash = 1;
      prov.morale = Math.max(20, prov.morale - spec.moraleDrop);
      prov.moodTimer = 2.6;
      prov.lastMood = 'hurt';
      if (sh.ownerId === this.playerNationId) this.stats.enemiesDefeated += applied;

      this.sound.playBoom(1.15);
      this.shakeTime = Math.max(this.shakeTime, 0.24);
      this.particles.push({
        x: def.x,
        y: def.y,
        vx: 0,
        vy: 0,
        size: 8,
        color: '#FB7185',
        life: 0,
        maxLife: 0.65,
        kind: 'ring',
      });
      this.spawnBurst(def.x, def.y, '#FB7185', 10, 'spark');
      this.spawnBurst(def.x, def.y, '#F97316', 12, 'smoke');
      const bName = getNationUnitFlavor(sh.ownerId, 'bomber').shortName;
      this.spawnLabel(def.x, def.y - 20, `${bName}${TIER_ROMAN[bTier]} -${applied}`, '#FB7185');
      return;
    }

    const applied = Math.max(0, Math.round(Math.min(prov.troops - 1, sh.damage * (1 - prov.fortLv * 0.08))));
    prov.troops = Math.max(1, prov.troops - applied);
    prov.hitFlash = 1;
    prov.morale = Math.max(20, prov.morale - 6);
    prov.moodTimer = 2.0;
    prov.lastMood = 'worried';
    if (sh.ownerId === this.playerNationId) this.stats.enemiesDefeated += applied;

    this.sound.playBoom(1.0);
    this.shakeTime = Math.max(this.shakeTime, 0.16);
    this.spawnBurst(def.x, def.y, '#F97316', 10, 'smoke');
    this.spawnLabel(def.x, def.y - 18, `-${applied}`, '#DC2626');
  }

  private resolveSquadArrival(sq: MarchingSquad): void {
    const dst = this.provinces[sq.toId];
    if (!dst) return;
    const dstDef = PROVINCE_MAP[dst.id];

    // In Study Mode: apply live troop reduction, reinforcement, floating delta labels, moods, and historical captures!
    if (this.studyMode) {
      this.studySquadLabels.delete(sq.id);
      const meta = this.studySquadMeta.get(sq.id);
      this.studySquadMeta.delete(sq.id);
      const amount = meta?.amount ?? 200000;
      const curDst = this.studyTroopValues.get(dst.id);
      const isSameOrAlly =
        sq.ownerId === dst.ownerId ||
        this.getRelation(sq.ownerId, dst.ownerId).status === 'alliance';

      if (meta?.reinforce || isSameOrAlly) {
        if (curDst !== undefined) {
          this.setStudyTroopValue(dst.id, curDst + amount);
        }
        dst.moodTimer = 2.0;
        dst.lastMood = 'happy';
        const labelPrefix = meta?.reinforce ? '増援' : '合流';
        this.spawnLabel(dstDef.x, dstDef.y - 18, `${labelPrefix} +${formatJapaneseTroops(amount)}`, '#34D399');
        this.pushNews(`【${labelPrefix}】${dstDef.name}で同盟軍 ${formatJapaneseTroops(amount)} が合流`, 'peace');
        return;
      }

      // Hostile historical clash
      const loss = Math.max(
        10000,
        Math.round(meta?.damage ?? amount * 0.58)
      );
      if (curDst !== undefined) {
        this.setStudyTroopValue(dst.id, Math.max(10000, curDst - loss));
      }
      dst.hitFlash = 1;
      dst.moodTimer = 2.6;
      dst.lastMood = 'worried';
      this.sound.playBoom(0.65);
      this.shakeTime = Math.max(this.shakeTime, 0.11);
      this.spawnBurst(dstDef.x, dstDef.y, '#F97316', 9, 'smoke');
      this.spawnBurst(dstDef.x, dstDef.y, '#FEF08A', 6, 'spark');

      if (meta?.capture && dst.ownerId !== sq.ownerId) {
        dst.ownerId = sq.ownerId;
        dst.captureFlash = 1;
        dst.lastMood = 'hurt';
        this.markMapDirty();
        this.sound.playCapture();
        this.spawnLabel(dstDef.x, dstDef.y - 24, `陥落 -${formatJapaneseTroops(loss)}`, '#FACC15');
        this.pushNews(
          `【制圧】${dstDef.name}が陥落！（損害 -${formatJapaneseTroops(loss)}）`,
          'capture'
        );
      } else {
        this.spawnLabel(dstDef.x, dstDef.y - 18, `-${formatJapaneseTroops(loss)}`, '#EF4444');
        this.pushNews(
          `【交戦】${dstDef.name}で激戦（損害 -${formatJapaneseTroops(loss)}）`,
          'war'
        );
      }
      return;
    }

    // On online guests for host-synced squads, play subtle arrival VFX without mutating territory
    if (this.onlineMode && !this.onlineIsHost && sq.id < 0) {
      const guestRel = sq.ownerId === dst.ownerId ? null : this.getRelation(sq.ownerId, dst.ownerId);
      if (sq.ownerId !== dst.ownerId && guestRel?.status !== 'alliance' && guestRel?.status !== 'nap') {
        dst.hitFlash = Math.max(dst.hitFlash, 0.65);
        this.spawnBurst(dstDef.x, dstDef.y, '#F97316', 7, 'spark');
      }
      return;
    }

    if (sq.ownerId === dst.ownerId) {
      dst.troops += sq.troops;
      this.spawnLabel(dstDef.x, dstDef.y - 16, `+${sq.troops}`, '#15803D');
      return;
    }

    // Reinforce allied provinces (direct ally send or if an ally captured this province while in flight)
    const arriveRel = this.getRelation(sq.ownerId, dst.ownerId);
    if (arriveRel.status === 'alliance') {
      dst.troops += sq.troops;
      dst.moodTimer = 1.8;
      dst.lastMood = 'happy';
      const uName =
        sq.unitType && sq.unitType !== 'infantry'
          ? getUnitDisplayName(sq.unitType, sq.unitTier ?? 1, sq.ownerId)
          : '援軍';
      this.spawnLabel(dstDef.x, dstDef.y - 16, `${uName} +${sq.troops}`, '#15803D');
      return;
    }
    if (arriveRel.status === 'nap') {
      const src = this.provinces[sq.fromId];
      if (src && src.ownerId === sq.ownerId) {
        src.troops += sq.troops;
      }
      this.spawnLabel(dstDef.x, dstDef.y - 16, '撤退', '#94A3B8');
      return;
    }

    const atkNation = this.nations[sq.ownerId];
    const atkTrait = getNationTrait(sq.ownerId);
    const atkPolMods = this.getNationPoliticsMods(sq.ownerId);
    const unitStats = getUnitStats(sq.unitType ?? 'infantry', sq.unitTier ?? 0);
    const atkFactor =
      (1 + (atkNation.tech.attackLv - 1) * 0.13) *
      (atkTrait.attackMult ?? 1) *
      atkPolMods.attackMult *
      unitStats.attackMult;
    const atkPower = sq.troops * atkFactor;
    const defMult = this.getProvinceDefMult(dst);
    const defPower = dst.troops * defMult;

    dst.hitFlash = 1;
    if (sq.ownerId === this.playerNationId || dst.ownerId === this.playerNationId) {
      this.sound.playBoom(sq.unitType && sq.unitType !== 'infantry' ? 0.85 : 0.65);
      this.shakeTime = Math.max(this.shakeTime, sq.unitType && sq.unitType !== 'infantry' ? 0.16 : 0.1);
      const fxColor =
        sq.unitType === 'battleship'
          ? '#38BDF8'
          : sq.unitType === 'fighter'
          ? '#F59E0B'
          : '#E2E8F0';
      this.spawnBurst(dstDef.x, dstDef.y, fxColor, sq.unitType && sq.unitType !== 'infantry' ? 10 : 6, 'smoke');
    }

    if (atkPower > defPower) {
      const remaining = Math.max(
        1,
        Math.round((atkPower - defPower) / atkFactor)
      );
      const defeated = Math.round(dst.troops);
      const oldOwner = dst.ownerId;
      const wasCapital = dst.isCapital;

      dst.ownerId = sq.ownerId;
      dst.troops = remaining;
      dst.fortLv = Math.max(0, dst.fortLv - 1);
      dst.morale = Math.max(48, dst.morale - 18);
      dst.isCapital = false;
      dst.captureFlash = 1;
      dst.moodTimer = 2.0;
      dst.lastMood = 'happy';
      this.adjustWarSupport(sq.ownerId, 1.2);
      this.adjustStability(oldOwner, wasCapital ? -6 : -1.5);
      this.adjustWarSupport(oldOwner, 1.8);
      if (wasCapital) this.addWorldTension(10);
      this.markMapDirty();

      if (sq.ownerId === this.playerNationId) {
        this.stats.captures += 1;
        this.stats.enemiesDefeated += defeated;
        this.sound.playCapture();
        this.spawnBubble(dst.id, wasCapital ? '首都陥落！' : pickLine(BUBBLE_LINES.capture), {
          icon: wasCapital ? 'crown' : 'star',
          tone: 'gold',
          duration: 3.0,
        });
      }
      if (oldOwner === this.playerNationId) {
        this.stats.enemiesDefeated += Math.round(sq.troops - remaining);
        if (wasCapital) {
          this.spawnBubble(dst.id, pickLine(BUBBLE_LINES.capitalLost), {
            icon: 'sweat',
            tone: 'panic',
            duration: 3.6,
          });
        }
      }

      if (sq.ownerId === this.playerNationId || oldOwner === this.playerNationId || MAJOR_POWERS.has(oldOwner)) {
        this.spawnBurst(dstDef.x, dstDef.y, this.getNationAccent(sq.ownerId), 9, 'spark');
        this.particles.push({
          x: dstDef.x,
          y: dstDef.y,
          vx: 0,
          vy: 0,
          size: 10,
          color: this.getNationAccent(sq.ownerId),
          life: 0,
          maxLife: 0.55,
          kind: 'ring',
        });
      }

      const remainingOld = Object.values(this.provinces).filter((p) => p.ownerId === oldOwner);
      if (remainingOld.length === 0) {
        this.nations[oldOwner].eliminated = true;
        if (sq.ownerId === this.playerNationId || oldOwner === this.playerNationId || MAJOR_POWERS.has(oldOwner)) {
          this.pushNews(`${this.getNationName(oldOwner)}が滅亡（${this.getNationName(sq.ownerId)}に制圧）`, 'capture');
        }
      } else {
        // Assign new capital if former capital fell
        if (wasCapital) {
          remainingOld.sort((a, b) => b.troops - a.troops);
          remainingOld[0].isCapital = true;
          if (oldOwner === this.playerNationId) {
            this.pushNews(`首都が陥落！${PROVINCE_MAP[remainingOld[0].id].name}へ臨時遷都しました`, 'war');
          }
        }
        if (sq.ownerId === this.playerNationId || oldOwner === this.playerNationId) {
          this.pushNews(`${this.getNationName(sq.ownerId)}が${dstDef.name}を制圧！`, 'capture');
        }
      }

      if (sq.ownerId === this.playerNationId || wasCapital) {
        this.recordTimelapseFrame(true);
      }
      this.checkVictory();
    } else {
      const loss = Math.min(dst.troops, Math.round(atkPower / defMult));
      dst.troops = Math.max(1, dst.troops - loss);
      dst.moodTimer = 1.2;
      dst.lastMood = 'angry';
      if (sq.ownerId === this.playerNationId) this.stats.enemiesDefeated += loss;
    }
  }

  private runAiTurn(n: NationState): void {
    const owned = Object.values(this.provinces).filter((p) => p.ownerId === n.id);
    if (owned.length === 0) {
      n.eliminated = true;
      return;
    }

    const def = NATION_MAP[n.id];
    const targetProv = owned[Math.floor(Math.random() * owned.length)];
    const isHard = this.difficulty === 'hard';
    const isNormal = this.difficulty === 'normal';
    const maxUpgradeLv = isHard ? 5 : 4;

    // Special air & naval unit research, production, and combat deployment (Hard & Normal)
    const savingForSpecialUnits =
      (isHard || isNormal) && this.runAiSpecialUnits(n, owned, isHard);

    // Domestic & factory upgrades (hold back reserve on Hard when saving for aircraft/ships)
    const upgradeThreshold = savingForSpecialUnits ? (isHard ? 320 : 420) : isHard ? 85 : 120;
    if (n.gold > upgradeThreshold) {
      if (def.personality === 'merchant' && targetProv.economyLv < maxUpgradeLv && n.gold >= COSTS.economy(targetProv.economyLv)) {
        n.gold -= COSTS.economy(targetProv.economyLv);
        targetProv.economyLv += 1;
      } else if (def.personality === 'defensive' && targetProv.fortLv < (isHard ? 4 : 3) && n.gold >= COSTS.fort(targetProv.fortLv)) {
        n.gold -= COSTS.fort(targetProv.fortLv);
        targetProv.fortLv += 1;
      } else if (targetProv.factoryLv < maxUpgradeLv && n.gold >= COSTS.factory(targetProv.factoryLv) && Math.random() < (isHard ? 0.5 : 0.3)) {
        n.gold -= COSTS.factory(targetProv.factoryLv);
        targetProv.factoryLv += 1;
      } else if (targetProv.economyLv < maxUpgradeLv && n.gold >= COSTS.economy(targetProv.economyLv) && Math.random() < 0.45) {
        n.gold -= COSTS.economy(targetProv.economyLv);
        targetProv.economyLv += 1;
      } else if (targetProv.agriLv < maxUpgradeLv && n.gold >= COSTS.agri(targetProv.agriLv)) {
        n.gold -= COSTS.agri(targetProv.agriLv);
        targetProv.agriLv += 1;
      } else if (isHard && targetProv.fortLv < 4 && n.gold >= COSTS.fort(targetProv.fortLv)) {
        n.gold -= COSTS.fort(targetProv.fortLv);
        targetProv.fortLv += 1;
      }
    }

    // Military technology research (Normal & Hard)
    if ((isHard || isNormal) && !savingForSpecialUnits && n.gold > (isHard ? 160 : 240)) {
      const r = Math.random();
      if (r < 0.4 && n.tech.attackLv < (isHard ? 5 : 4)) {
        const c = COSTS.techAttack(n.tech.attackLv);
        if (n.gold >= c) {
          n.gold -= c;
          n.tech.attackLv += 1;
        }
      } else if (r < 0.78 && n.tech.defenseLv < (isHard ? 5 : 4)) {
        const c = COSTS.techDefense(n.tech.defenseLv);
        if (n.gold >= c) {
          n.gold -= c;
          n.tech.defenseLv += 1;
        }
      } else if (n.tech.speedLv < (isHard ? 5 : 3)) {
        const c = COSTS.techSpeed(n.tech.speedLv);
        if (n.gold >= c) {
          n.gold -= c;
          n.tech.speedLv += 1;
        }
      }
    }

    // Recruitment (full +12 on Normal/Hard, faster on Hard) — pause non-urgent recruiting when saving for aircraft/ships
    const recruitGold = isHard ? COSTS.recruit + 10 : 85;
    if (n.gold >= recruitGold && n.food >= COSTS.recruitFood + 5 && !(savingForSpecialUnits && targetProv.troops >= 16)) {
      const cap = this.getProvinceCap(targetProv);
      if (targetProv.troops < cap - 6) {
        n.gold -= COSTS.recruit;
        n.food -= COSTS.recruitFood;
        targetProv.troops += isHard || isNormal ? 12 : 8;
      }
    }

    // Military expansion (more decisive & higher squad cap on Hard)
    const squadCap = isHard ? 72 : isNormal ? 54 : 44;
    if (this.squads.length > squadCap) return;
    const baseThreshold = isHard
      ? def.personality === 'aggressive'
        ? 14
        : 18
      : def.personality === 'aggressive'
      ? 18
      : 24;

    // Allied AI obeys player's tactical ping!
    const playerRel = this.getRelation(n.id, this.playerNationId);
    if (playerRel.status === 'alliance' && this.alliedPing) {
      const targetId = this.alliedPing.provinceId;
      const targetDef = PROVINCE_MAP[targetId];
      const targetProv = this.provinces[targetId];
      if (targetDef && targetProv) {
        if (this.alliedPing.mode === 'attack' && targetProv.ownerId !== this.playerNationId && targetProv.ownerId !== n.id) {
          const adjOwned = owned.find((p) => p.troops >= 10 && PROVINCE_MAP[p.id].neighbors.includes(targetId));
          if (adjOwned) {
            this.trySendSquad(adjOwned.id, targetId, 0.65);
            return;
          }
        } else if (this.alliedPing.mode === 'defend' && targetProv.ownerId === n.id) {
          const adjDonor = owned.find((p) => p.id !== targetId && p.troops >= 14 && PROVINCE_MAP[p.id].neighbors.includes(targetId));
          if (adjDonor) {
            this.trySendSquad(adjDonor.id, targetId, 0.55);
            return;
          }
        }
      }
    }

    const atkTrait = getNationTrait(n.id);
    const atkPolMods = this.getNationPoliticsMods(n.id);
    const atkMult = (1 + (n.tech.attackLv - 1) * 0.13) * (atkTrait.attackMult ?? 1) * atkPolMods.attackMult;
    const isSingleProvince = owned.length === 1;

    for (const p of owned) {
      const pDef = PROVINCE_MAP[p.id];
      const cap = this.getProvinceCap(p);
      const fillRatio = p.troops / Math.max(1, cap);
      const isFull = fillRatio >= 0.85;
      const candidates = pDef.neighbors
        .map((id) => this.provinces[id])
        .filter((nb) => {
          if (nb.ownerId === n.id) return false;
          const rel = this.getRelation(n.id, nb.ownerId);
          return rel.status !== 'nap' && rel.status !== 'alliance';
        });

      // Push excess interior troops toward adjacent frontline provinces instead of sitting at cap
      if (candidates.length === 0) {
        if (fillRatio >= 0.82 && p.troops >= 16) {
          const ownNeighbors = pDef.neighbors
            .map((id) => this.provinces[id])
            .filter((nb) => nb.ownerId === n.id);
          const frontline = ownNeighbors.filter((nb) =>
            PROVINCE_MAP[nb.id].neighbors.some((nid) => {
              const other = this.provinces[nid];
              if (!other || other.ownerId === n.id) return false;
              const rel = this.getRelation(n.id, other.ownerId);
              return rel.status !== 'nap' && rel.status !== 'alliance';
            })
          );
          if (frontline.length > 0) {
            frontline.sort(
              (a, b) => a.troops / Math.max(1, this.getProvinceCap(a)) - b.troops / Math.max(1, this.getProvinceCap(b))
            );
            const targetFront = frontline[0];
            if (targetFront.troops < this.getProvinceCap(targetFront) * 1.15) {
              this.trySendSquad(p.id, targetFront.id, 0.45);
              break;
            }
          }
        }
        continue;
      }

      // Single-province nations with many hostile/neutral borders keep a stronger home garrison
      const crowdedBorder = isSingleProvince && candidates.length >= 5;
      const threshold = isFull
        ? Math.max(10, Math.floor(cap * 0.5))
        : baseThreshold + (crowdedBorder ? 12 : isSingleProvince && candidates.length >= 3 ? 6 : 0);
      if (p.troops < threshold) continue;

      const sendRatio = isFull
        ? isSingleProvince
          ? 0.56
          : def.personality === 'aggressive'
          ? 0.72
          : 0.66
        : isSingleProvince
        ? crowdedBorder
          ? 0.36
          : 0.44
        : isHard
        ? 0.62
        : 0.54;
      const sendCount = Math.floor(p.troops * sendRatio);
      if (sendCount < 2) continue;

      candidates.sort((a, b) => {
        const relA = this.getRelation(n.id, a.ownerId).status === 'war' ? 0.62 : 1;
        const relB = this.getRelation(n.id, b.ownerId).status === 'war' ? 0.62 : 1;
        const effA = a.troops * this.getProvinceDefMult(a) * relA;
        const effB = b.troops * this.getProvinceDefMult(b) * relB;
        return effA - effB;
      });
      const pick = candidates[0];
      const alreadyAtWar = this.getRelation(n.id, pick.ownerId).status === 'war';
      const advantage = isFull
        ? alreadyAtWar
          ? 0.56
          : 0.68
        : isHard
        ? def.personality === 'aggressive'
          ? 0.94
          : 1.05
        : def.personality === 'aggressive'
        ? 1.02
        : 1.14;

      const pickDefPower = pick.troops * this.getProvinceDefMult(pick);
      const myAttackPower = sendCount * atkMult;
      const breakStalemate = fillRatio >= 0.9 && Math.random() < (isHard ? 0.48 : 0.32);
      if (myAttackPower > pickDefPower * advantage || breakStalemate) {
        this.trySendSquad(p.id, pick.id, sendRatio);
        break;
      }
    }
  }

  private sparkGlobalConflict(): void {
    interface PairCandidate {
      src: ProvinceState;
      dst: ProvinceState;
      atWar: boolean;
      vsPlayer: boolean;
      fillRatio: number;
      score: number;
    }

    const candidates: PairCandidate[] = [];
    for (const src of Object.values(this.provinces)) {
      const ownerId = src.ownerId;
      if (
        ownerId === this.playerNationId ||
        (this.onlineMode && this.onlineHumanNations.has(ownerId))
      ) {
        continue;
      }
      const n = this.nations[ownerId];
      if (!n || n.eliminated) continue;
      const cap = this.getProvinceCap(src);
      const minTroops = Math.max(8, Math.floor(cap * 0.42));
      if (src.troops < minTroops) continue;

      const fillRatio = src.troops / Math.max(1, cap);
      const srcDef = PROVINCE_MAP[src.id];
      if (!srcDef) continue;

      for (const nbId of srcDef.neighbors) {
        const dst = this.provinces[nbId];
        if (!dst || dst.ownerId === ownerId) continue;
        const rel = this.getRelation(ownerId, dst.ownerId);
        if (rel.status === 'nap' || rel.status === 'alliance') continue;
        const vsPlayer =
          dst.ownerId === this.playerNationId ||
          (this.onlineMode && this.onlineHumanNations.has(dst.ownerId));
        const atWar = rel.status === 'war';
        const dstDef = this.getProvinceDefMult(dst);
        // Prefer AI-vs-AI skirmishes, active wars, full garrisons, and softer targets
        const score =
          (atWar ? 2.5 : 0) +
          (vsPlayer ? -4.0 : 1.0) +
          fillRatio * 2.2 -
          Math.min(1.8, (dst.troops * dstDef) / Math.max(12, src.troops * 1.4));
        candidates.push({ src, dst, atWar, vsPlayer, fillRatio, score });
      }
    }

    if (candidates.length === 0) return;

    const aiVsAi = candidates.filter((c) => !c.vsPlayer);
    const pool = aiVsAi.length > 0 ? aiVsAi : candidates;
    const warPool = pool.filter((c) => c.atWar);
    const chosenPool = warPool.length > 0 ? warPool : pool;

    chosenPool.sort((a, b) => b.score - a.score);
    const top = chosenPool.slice(0, Math.min(6, chosenPool.length));
    const pick = top[Math.floor(Math.random() * top.length)];
    const ratio = Math.min(0.68, Math.max(0.52, pick.fillRatio * 0.68));
    const wasAtWar = pick.atWar;
    const preferredUnit: UnitType | undefined =
      this.difficulty === 'hard'
        ? (pick.src.research?.fighter ?? 0) >= 1 && (pick.src.stock?.fighter ?? 0) >= 1 && isUnitInRange('fighter', pick.src.id, pick.dst.id)
          ? 'fighter'
          : (pick.src.research?.battleship ?? 0) >= 1 && (pick.src.stock?.battleship ?? 0) >= 1 && isUnitInRange('battleship', pick.src.id, pick.dst.id)
          ? 'battleship'
          : undefined
        : undefined;
    const launched = this.trySendSquad(pick.src.id, pick.dst.id, ratio, false, preferredUnit);
    if (launched && !wasAtWar) {
      this.spawnBubble(pick.src.id, pickLine(BUBBLE_LINES.warDeclare), { icon: 'anger', tone: 'war' });
      this.spawnBubble(pick.dst.id, pickLine(BUBBLE_LINES.warReceive), { icon: 'sweat', tone: 'panic' });
    }
  }

  private getEffectivePowerTier(nationId: string, ownedCount: number): PowerTier {
    const base = getNationTrait(nationId).tier;
    // Small nations that conquer large empires naturally unlock higher industrial tiers
    if (ownedCount >= 14) return 'superpower';
    if (ownedCount >= 8 && (base === 'regional' || base === 'minor')) return 'great';
    if (ownedCount >= 4 && base === 'minor') return 'regional';
    return base;
  }

  private getPowerTierMods(
    nationId: string,
    ownedCount: number
  ): { goldFood: number; regen: number; industrySpeed: number; tier: PowerTier } {
    const tier = this.getEffectivePowerTier(nationId, ownedCount);
    const isHuman =
      nationId === this.playerNationId || (this.onlineMode && this.onlineHumanNations.has(nationId));
    if (isHuman) {
      if (tier === 'superpower') return { goldFood: 1.25, regen: 1.18, industrySpeed: 1.35, tier };
      if (tier === 'great') return { goldFood: 1.1, regen: 1.08, industrySpeed: 1.15, tier };
      if (tier === 'regional') return { goldFood: 0.94, regen: 0.96, industrySpeed: 0.92, tier };
      return { goldFood: 0.74, regen: 0.82, industrySpeed: 0.74, tier };
    }
    // Stark realistic industrial gap among AI powers
    if (tier === 'superpower') return { goldFood: 1.55, regen: 1.35, industrySpeed: 1.65, tier };
    if (tier === 'great') return { goldFood: 1.28, regen: 1.18, industrySpeed: 1.32, tier };
    if (tier === 'regional') return { goldFood: 0.88, regen: 0.9, industrySpeed: 0.82, tier };
    return { goldFood: 0.52, regen: 0.68, industrySpeed: 0.52, tier };
  }

  /**
   * Drives AI research, 1-by-1 production, bomber sorties, fighter/battleship strikes,
   * and allied transport reinforcements, strictly gated by national PowerTier so superpowers
   * dominate skies and seas while minor nations field modest or infantry-only forces.
   */
  private runAiSpecialUnits(n: NationState, owned: ProvinceState[], isHard: boolean): boolean {
    const powerTier = this.getEffectivePowerTier(n.id, owned.length);
    // Minor nations on Normal stay infantry-only unless they expand into a regional power
    if (powerTier === 'minor' && !isHard) return false;

    const maxTier: 1 | 2 | 3 =
      powerTier === 'superpower'
        ? isHard
          ? 3
          : 2
        : powerTier === 'great'
        ? isHard
          ? 3
          : 2
        : powerTier === 'regional'
        ? isHard
          ? 2
          : 1
        : 1;

    const hasAlliance = Object.values(this.nations).some(
      (other) => other.id !== n.id && !other.eliminated && this.getRelation(n.id, other.id).status === 'alliance'
    );
    const hasSeaLink = owned.some((p) => (PROVINCE_MAP[p.id]?.seaLinks?.length ?? 0) > 0);
    const hasCoastal = owned.some((p) => isCoastalProvince(p.id));

    let wantsUnits: ResearchUnitType[];
    if (powerTier === 'minor') {
      // On Hard, small minor nations can only field a single Tier-1 fighter when rich
      wantsUnits = ['fighter'];
    } else if (powerTier === 'regional') {
      wantsUnits = hasCoastal ? ['fighter', 'battleship'] : ['fighter'];
      if (isHard) wantsUnits.push('bomber');
      if (hasAlliance && hasCoastal) wantsUnits.push('transportShip');
    } else {
      wantsUnits = hasCoastal ? ['fighter', 'bomber', 'battleship'] : ['fighter', 'bomber'];
      if (hasAlliance && hasCoastal) {
        wantsUnits.push('transportPlane', 'transportShip');
      } else if (hasAlliance) {
        wantsUnits.push('transportPlane');
      } else if (hasSeaLink && hasCoastal) {
        wantsUnits.push('transportShip');
      }
    }

    // Rank provinces (capital & high-economy hubs first)
    const hubs = [...owned].sort((a, b) => {
      const capDiff = (b.isCapital ? 1 : 0) - (a.isCapital ? 1 : 0);
      if (capDiff !== 0) return capDiff;
      return b.economyLv - a.economyLv || (PROVINCE_MAP[b.id]?.area ?? 0) - (PROVINCE_MAP[a.id]?.area ?? 0);
    });

    // 1. RESEARCH (concurrent hubs scale dramatically with PowerTier)
    const activeResearchCount = owned.filter((p) => Boolean(p.activeResearch)).length;
    const maxConcurrentResearch =
      powerTier === 'superpower'
        ? isHard
          ? Math.min(4, Math.max(2, Math.ceil(owned.length / 3)))
          : 2
        : powerTier === 'great'
        ? isHard
          ? 2
          : 1
        : 1;
    let needsGoldSave = false;

    if (activeResearchCount < maxConcurrentResearch) {
      const researchHub = hubs.find((p) => {
        if (p.activeResearch) return false;
        const coastal = isCoastalProvince(p.id);
        return wantsUnits.some((u) => (!isNavalUnit(u) || coastal) && (p.research?.[u] ?? 0) < maxTier);
      });
      if (researchHub) {
        const coastal = isCoastalProvince(researchHub.id);
        const resCandidates = wantsUnits
          .filter((u) => (!isNavalUnit(u) || coastal) && (researchHub.research?.[u] ?? 0) < maxTier)
          .sort((a, b) => (researchHub.research?.[a] ?? 0) - (researchHub.research?.[b] ?? 0));
        const pickUnit = resCandidates[0];
        if (pickUnit) {
          const curTier = researchHub.research?.[pickUnit] ?? 0;
          const nextTier = (curTier + 1) as 1 | 2 | 3;
          const spec = UNIT_RESEARCH_DEFS[pickUnit].tiers[nextTier];
          const minBuffer =
            powerTier === 'superpower'
              ? 0
              : powerTier === 'great'
              ? isHard
                ? 0
                : 90
              : powerTier === 'regional'
              ? isHard
                ? 110
                : 200
              : 180;
          if (n.gold >= spec.goldCost + minBuffer && n.food >= spec.foodCost) {
            this.executeStartResearch(n.id, researchHub.id, pickUnit, false);
          } else if (isHard && (powerTier === 'superpower' || powerTier === 'great') && curTier === 0) {
            needsGoldSave = true;
          }
        }
      }
    }

    // 2. PRODUCTION (fleet & airforce depth reflects real industrial power)
    const desiredStock = (u: ResearchUnitType): number => {
      if (powerTier === 'superpower') {
        if (u === 'fighter') return isHard ? 4 : 2;
        if (u === 'bomber' || u === 'battleship') return isHard ? 3 : 2;
        return isHard ? 2 : 1;
      }
      if (powerTier === 'great') {
        if (u === 'fighter') return isHard ? 3 : 1;
        if (u === 'bomber' || u === 'battleship') return isHard ? 2 : 1;
        return 1;
      }
      return 1;
    };

    for (const p of hubs) {
      if (p.activeProduction) continue;
      const coastal = isCoastalProvince(p.id);
      const buildable = wantsUnits
        .filter((u) => (!isNavalUnit(u) || coastal) && (p.research?.[u] ?? 0) >= 1 && (p.stock?.[u] ?? 0) < desiredStock(u))
        .sort((a, b) => {
          const sa = p.stock?.[a] ?? 0;
          const sb = p.stock?.[b] ?? 0;
          if (sa !== sb) return sa - sb;
          const pa = a === 'fighter' ? 0 : a === 'bomber' ? 1 : a === 'battleship' ? 2 : 3;
          const pb = b === 'fighter' ? 0 : b === 'bomber' ? 1 : b === 'battleship' ? 2 : 3;
          return pa - pb;
        });
      if (buildable.length === 0) continue;
      const unit = buildable[0];
      const tier = (p.research?.[unit] ?? 1) as 1 | 2 | 3;
      const spec = PRODUCTION_SPECS[unit][tier];
      const buffer =
        powerTier === 'superpower'
          ? 0
          : powerTier === 'great'
          ? isHard
            ? 25
            : 120
          : powerTier === 'regional'
          ? isHard
            ? 140
            : 220
          : 200;
      const buildChance =
        powerTier === 'superpower'
          ? 1
          : powerTier === 'great'
          ? isHard
            ? 0.9
            : 0.55
          : powerTier === 'regional'
          ? 0.45
          : 0.25;
      if (n.gold >= spec.goldCost + buffer && n.food >= spec.foodCost) {
        if (Math.random() < buildChance) {
          this.executeStartProduction(n.id, p.id, unit, false);
        }
      } else if (isHard && (powerTier === 'superpower' || powerTier === 'great') && (p.stock?.[unit] ?? 0) === 0) {
        needsGoldSave = true;
      }
    }

    // 3. BOMBER SORTIES (remote dive-bombing raids against active wars or Hard-mode rivals)
    const bomberHub = owned.find(
      (p) => (p.research?.bomber ?? 0) >= 1 && (p.stock?.bomber ?? 0) >= 1
    );
    if (bomberHub) {
      const bTier = (bomberHub.research?.bomber ?? 1) as 1 | 2 | 3;
      const bSpec = BOMBER_SORTIE_SPECS[bTier];
      if (n.gold >= bSpec.sortieGold) {
        const warTargets: ProvinceState[] = [];
        const rivalTargets: ProvinceState[] = [];
        for (const tp of Object.values(this.provinces)) {
          if (tp.ownerId === n.id) continue;
          const rel = this.getRelation(n.id, tp.ownerId);
          if (rel.status === 'alliance' || rel.status === 'nap') continue;
          if (rel.status === 'war') {
            warTargets.push(tp);
          } else if (isHard && tp.ownerId !== this.playerNationId && n.gold >= bSpec.sortieGold + 180) {
            rivalTargets.push(tp);
          }
        }
        let target: ProvinceState | null = null;
        if (warTargets.length > 0) {
          warTargets.sort((a, b) => b.troops * this.getProvinceDefMult(b) - a.troops * this.getProvinceDefMult(a));
          target = warTargets[Math.floor(Math.random() * Math.min(3, warTargets.length))];
        } else if (rivalTargets.length > 0 && Math.random() < 0.22) {
          rivalTargets.sort((a, b) => b.troops - a.troops);
          target = rivalTargets[Math.floor(Math.random() * Math.min(5, rivalTargets.length))];
        }
        if (target && (isHard || Math.random() < 0.45)) {
          const originDef = PROVINCE_MAP[bomberHub.id];
          const targetDef = PROVINCE_MAP[target.id];
          if (originDef && targetDef) {
            n.gold -= bSpec.sortieGold;
            if (!bomberHub.stock) bomberHub.stock = createEmptyStock();
            bomberHub.stock.bomber = Math.max(0, bomberHub.stock.bomber - 1);
            const rel = this.getRelation(n.id, target.ownerId);
            if (rel.status !== 'war') {
              rel.status = 'war';
              rel.opinion = Math.max(-100, rel.opinion - 35);
              rel.warTime = 0;
              if (target.ownerId === this.playerNationId) {
                this.markMapDirty();
                this.sound.playWarHorn();
                const bFlavor = getNationUnitFlavor(n.id, 'bomber');
                this.pushNews(
                  `${this.getNationName(n.id)}の${bFlavor.name} ${TIER_ROMAN[bTier]} が${targetDef.name}へ爆撃発進！`,
                  'war'
                );
              }
            }
            const dist = Math.hypot(targetDef.x - originDef.x, targetDef.y - originDef.y);
            const duration = Math.max(2.2, Math.min(8.5, (dist / 85) * bSpec.durationMult));
            const bomberShell: ArtilleryShell = {
              id: this.nextId++,
              ownerId: n.id,
              startX: originDef.x,
              startY: originDef.y,
              endX: targetDef.x,
              endY: targetDef.y,
              targetProvinceId: target.id,
              progress: 0,
              duration,
              damage: bSpec.damage + n.tech.attackLv * 2,
              kind: 'bomber',
              tier: bTier,
            };
            this.shells.push(bomberShell);
            this.emitRealtimeShell(bomberShell);
          }
        }
      } else if (isHard) {
        needsGoldSave = true;
      }
    }

    // 4. FIGHTER & BATTLESHIP STRIKES (long-range/overseas air & naval assaults)
    const squadCap = isHard ? 72 : 54;
    if (this.squads.length <= squadCap) {
      const combatUnits: Array<'fighter' | 'battleship'> = ['fighter', 'battleship'];
      let launchedStrike = false;
      for (const u of combatUnits) {
        if (launchedStrike) break;
        const src = owned.find(
          (p) => (p.research?.[u] ?? 0) >= 1 && (p.stock?.[u] ?? 0) >= 1 && p.troops >= (u === 'fighter' ? 12 : 14)
        );
        if (!src) continue;

        const warTargets: ProvinceState[] = [];
        const otherTargets: ProvinceState[] = [];
        for (const tp of Object.values(this.provinces)) {
          if (tp.ownerId === n.id) continue;
          const rel = this.getRelation(n.id, tp.ownerId);
          if (rel.status === 'alliance' || rel.status === 'nap') continue;
          if (!isUnitInRange(u, src.id, tp.id)) continue;
          if (rel.status === 'war') {
            warTargets.push(tp);
          } else if (isHard || tp.ownerId !== this.playerNationId) {
            otherTargets.push(tp);
          }
        }

        const pool = warTargets.length > 0 ? warTargets : otherTargets;
        if (pool.length === 0) continue;
        // Prefer reachable weak/frontline targets (prefer AI-vs-AI when not yet at war)
        pool.sort((a, b) => {
          const scoreA =
            a.troops * this.getProvinceDefMult(a) *
            (warTargets.length === 0 && a.ownerId === this.playerNationId ? 1.8 : 1);
          const scoreB =
            b.troops * this.getProvinceDefMult(b) *
            (warTargets.length === 0 && b.ownerId === this.playerNationId ? 1.8 : 1);
          return scoreA - scoreB;
        });
        const target = pool[Math.floor(Math.random() * Math.min(3, pool.length))];
        const shouldStrike = warTargets.length > 0 || (isHard ? Math.random() < 0.45 : Math.random() < 0.25);
        if (shouldStrike) {
          launchedStrike = this.trySendSquad(src.id, target.id, 0.58, false, u);
        }
      }

      // 5. ALLIED TRANSPORT REINFORCEMENTS (airlift / sealift to allies at war)
      if (!launchedStrike && hasAlliance) {
        const transports: Array<'transportPlane' | 'transportShip'> = ['transportPlane', 'transportShip'];
        for (const u of transports) {
          const src = owned.find(
            (p) => (p.research?.[u] ?? 0) >= 1 && (p.stock?.[u] ?? 0) >= 1 && p.troops >= 18
          );
          if (!src) continue;
          const allyProv = Object.values(this.provinces).find((tp) => {
            if (tp.ownerId === n.id) return false;
            if (this.getRelation(n.id, tp.ownerId).status !== 'alliance') return false;
            if (!isUnitInRange(u, src.id, tp.id)) return false;
            // Send only if ally borders an active war enemy
            return PROVINCE_MAP[tp.id].neighbors.some((nid) => {
              const nb = this.provinces[nid];
              return nb && this.getRelation(tp.ownerId, nb.ownerId).status === 'war';
            });
          });
          if (allyProv && Math.random() < (isHard ? 0.4 : 0.25)) {
            this.trySendSquad(src.id, allyProv.id, 0.45, false, u);
            break;
          }
        }
      }
    }

    return needsGoldSave;
  }

  private getProvinceCap(p: ProvinceState): number {
    const trait = getNationTrait(p.ownerId);
    const polMods = this.getNationPoliticsMods(p.ownerId);
    const area = PROVINCE_MAP[p.id]?.area ?? 0;
    return Math.round((26 + p.agriLv * 18 + getAreaCapBonus(area)) * (trait.capMult ?? 1) * polMods.capMult);
  }

  private getProvinceDefMult(prov: ProvinceState): number {
    const defNation = this.nations[prov.ownerId];
    const defTrait = getNationTrait(prov.ownerId);
    const defPolMods = this.getNationPoliticsMods(prov.ownerId);
    const area = PROVINCE_MAP[prov.id]?.area ?? 0;
    const supplyMult = prov.supplied === false ? 0.72 : 1;
    return (
      (1 + ((defNation?.tech.defenseLv ?? 1) - 1) * 0.1) *
      (1 + prov.fortLv * 0.18) *
      (prov.isCapital ? 1.24 : 1) *
      (defTrait.defenseMult ?? 1) *
      defPolMods.defenseMult *
      supplyMult *
      getAreaDefenseMult(area) *
      (0.8 + (prov.morale / 100) * 0.3)
    );
  }

  private recordVictoryAchievements(reason: 'conquest' | 'coalition'): void {
    this.recordTimelapseFrame(true);
    saveBestWin(this.elapsedSeconds);
    this.stats.bestWinSeconds = loadBestWin();

    const unlockedAcc = addVictoryRecord(this.meta, {
      id: `${Date.now()}`,
      date: Date.now(),
      nationId: this.playerNationId,
      nationName: this.getNationName(this.playerNationId),
      scenario: this.scenario,
      difficulty: this.difficulty,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      reason,
      nukesUsed: this.stats.nukesUsed,
    });
    if (unlockedAcc) {
      this.latestAccessory = unlockedAcc;
    }
    saveGameMeta(this.meta);

    this.unlockAchievement('first_win');
    if (reason === 'conquest') this.unlockAchievement('conquest_win');
    if (reason === 'coalition') this.unlockAchievement('coalition_win');
    if (this.elapsedSeconds <= 480) this.unlockAchievement('blitzkrieg');
    if (this.stats.nukesUsed === 0) this.unlockAchievement('pacifist_nuke');
    if (this.meta.clearedScenarios.length >= 2) this.unlockAchievement('era_explorer');
    if (getNationTrait(this.playerNationId).tier === 'minor') this.unlockAchievement('underdog');
    if (this.difficulty === 'hard') this.unlockAchievement('hard_win');
  }

  public setEquippedAccessory(nationId: string, accessory: AccessoryId | 'none' | null): void {
    if (accessory === null) {
      delete this.meta.equippedAccessories[nationId];
    } else if (accessory === 'none' || this.meta.unlockedAccessories[accessory]) {
      this.meta.equippedAccessories[nationId] = accessory;
    } else {
      return;
    }
    saveGameMeta(this.meta);
    this.sound.playClick();
    this.emitHud(true);
  }

  private checkVictory(): void {
    if (this.onlineMode && !this.onlineIsHost) return;

    if (this.onlineMode && this.onlineIsHost) {
      const totalProvs = Object.keys(this.provinces).length;
      const counts: Record<string, number> = {};
      for (const p of Object.values(this.provinces)) {
        counts[p.ownerId] = (counts[p.ownerId] ?? 0) + 1;
      }
      for (const [nationId, cnt] of Object.entries(counts)) {
        if (cnt >= totalProvs) {
          this.onlineWinnerCallback?.(nationId, this.elapsedSeconds);
          if (nationId === this.playerNationId) {
            this.victoryReason = 'conquest';
            this.state = 'VICTORY';
            this.speed = 0;
            this.sound.playVictory();
          } else {
            this.state = 'DEFEAT';
            this.speed = 0;
            this.sound.playWarHorn();
          }
          return;
        }
      }
      return;
    }

    let playerCount = 0;
    let alliedCount = 0;
    for (const p of Object.values(this.provinces)) {
      if (p.ownerId === this.playerNationId) {
        playerCount += 1;
      } else if (this.getRelation(this.playerNationId, p.ownerId).status === 'alliance') {
        alliedCount += 1;
      }
    }

    if (playerCount === 0) {
      this.recordTimelapseFrame(true);
      this.state = 'DEFEAT';
      this.speed = 0;
      this.sound.playWarHorn();
      return;
    }

    if (playerCount >= this.conquestTarget) {
      this.victoryReason = 'conquest';
      this.state = 'VICTORY';
      this.speed = 0;
      this.recordVictoryAchievements('conquest');
      this.sound.playVictory();
      return;
    }

    const totalProvs = Object.keys(this.provinces).length;
    if (playerCount + alliedCount >= this.conquestTarget || playerCount + alliedCount >= totalProvs) {
      this.victoryReason = 'coalition';
      this.state = 'VICTORY';
      this.speed = 0;
      this.recordVictoryAchievements('coalition');
      this.sound.playVictory();
    }
  }

  private getNationTroops(nationId: string): number {
    let total = 0;
    for (const p of Object.values(this.provinces)) {
      if (p.ownerId === nationId) total += p.troops;
    }
    return Math.round(total);
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: MapParticle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 18 + Math.random() * 44;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 6,
        size: 2 + Math.random() * 3,
        color,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.28,
        kind,
      });
    }
  }

  private spawnLabel(x: number, y: number, text: string, color: string): void {
    this.labels.push({ x, y, vy: -20, text, color, life: 0, maxLife: 0.95 });
  }

  // Zoom-aware Country Ball radius (compact at regional zoom so neighbors like NK/SK fit cleanly)
  private getBallRadius(pId: string, isSelected: boolean, isPlayerOwned: boolean): number {
    const isMajor = isPlayerOwned || MAJOR_POWERS.has(pId);
    if (this.zoom < 1.8) {
      return isSelected ? 17 : isMajor ? 13.2 : 11;
    }
    const grow = Math.min(4.5, Math.max(0, (this.zoom - 3.0) * 0.7));
    return (isSelected ? 14 : isMajor ? 10.8 : 9.6) + grow;
  }

  // Decide whether a country ball should be rendered at current zoom level (LOD)
  // Deliberately excludes hover state so moving the cursor never pops balls in and out
  private shouldShowBall(p: typeof PROVINCES[number]): boolean {
    if (this.studyMode && this.studyHighlightIds.has(p.id)) return true;
    if (p.id === this.selectedProvinceId) return true;
    const st = this.provinces[p.id];
    if (st && st.ownerId === this.playerNationId) return true;
    if (this.zoom >= 2.2) return true;
    if (this.zoom >= 1.75) return p.area >= 40 || MAJOR_POWERS.has(p.id);
    if (this.zoom >= 1.35) return p.area >= 155 || MAJOR_POWERS.has(p.id);
    return p.area >= 680 || MAJOR_POWERS.has(p.id);
  }

  // Draws ocean sphere, graticule, bathymetry halo, shadow, and parchment land onto the given cache context
  private drawStaticTerrainOnto(tctx: CanvasRenderingContext2D): void {
    const s = this.cacheScale;
    tctx.setTransform(s, 0, 0, s, 0, 0);
    tctx.globalAlpha = 1;
    tctx.globalCompositeOperation = 'source-over';
    tctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    tctx.lineJoin = 'round';
    tctx.lineCap = 'round';

    // Curved ocean sphere
    const oceanGrad = tctx.createRadialGradient(
      MAP_WIDTH * 0.48,
      MAP_HEIGHT * 0.4,
      50,
      MAP_WIDTH / 2,
      MAP_HEIGHT / 2,
      780
    );
    oceanGrad.addColorStop(0, '#326A94');
    oceanGrad.addColorStop(0.55, '#1F4B6E');
    oceanGrad.addColorStop(1, '#102A42');
    tctx.save();
    tctx.fillStyle = oceanGrad;
    tctx.fill(this.spherePath);
    tctx.clip(this.spherePath);

    // Subtle curved latitude/longitude graticule
    tctx.strokeStyle = 'rgba(203, 224, 240, 0.13)';
    tctx.lineWidth = 0.6;
    tctx.stroke(this.graticulePath);

    // Soft coastal continental shelf bathymetry halo
    tctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
    tctx.lineWidth = 3.6;
    for (const p of PROVINCES) {
      const path = this.provPaths.get(p.id);
      if (path) tctx.stroke(path);
    }

    // Subtle coastline drop shadow
    tctx.save();
    tctx.fillStyle = 'rgba(6, 18, 30, 0.34)';
    tctx.translate(0.65, 1.15);
    for (const p of PROVINCES) {
      const path = this.provPaths.get(p.id);
      if (path) tctx.fill(path);
    }
    tctx.restore();

    // Base parchment landmasses
    tctx.fillStyle = '#ECE6D8';
    for (const p of PROVINCES) {
      const path = this.provPaths.get(p.id);
      if (path) tctx.fill(path);
    }

    tctx.restore();

    // Subtle outer globe rim
    tctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
    tctx.lineWidth = 1.4;
    tctx.stroke(this.spherePath);
  }

  private bakeStaticTerrain(): void {
    this.drawStaticTerrainOnto(this.terrainCacheCtx);
  }

  // Re-composite static terrain, owner tints & diplomatic borders directly onto worldMapCanvas
  // so a browser-evicted terrainCacheCanvas can never leave the map dark/transparent.
  private bakeWorldMap(now: number): void {
    if (Object.keys(this.provinces).length === 0) return;
    const s = this.cacheScale;
    const wctx = this.worldMapCtx;
    this.drawStaticTerrainOnto(wctx);

    wctx.setTransform(s, 0, 0, s, 0, 0);
    wctx.globalAlpha = 1;
    wctx.globalCompositeOperation = 'source-over';
    wctx.lineJoin = 'round';
    wctx.lineCap = 'round';

    for (const pDef of PROVINCES) {
      const path = this.provPaths.get(pDef.id);
      if (!path) continue;
      const pState = this.provinces[pDef.id];
      const isPlayerOwned = !this.studyMode && pState.ownerId === this.playerNationId;
      const isStudyWar = this.studyMode && this.studyWarNations.has(pState.ownerId);
      const isStudyAlly = this.studyMode && !isStudyWar && this.studyAllyNations.has(pState.ownerId);
      const rel = !this.studyMode && !isPlayerOwned ? this.getRelation(this.playerNationId, pState.ownerId) : null;

      wctx.fillStyle = this.getNationAccent(pState.ownerId);
      wctx.globalAlpha = this.studyMode
        ? this.studyHighlightIds.has(pDef.id) || this.studyWarNations.has(pState.ownerId)
          ? 0.34
          : 0.16
        : isPlayerOwned
        ? 0.34
        : 0.25;
      wctx.fill(path);

      wctx.globalAlpha = 1;
      wctx.lineWidth = isStudyWar || rel?.status === 'war' ? 1.15 : 0.55;
      wctx.strokeStyle =
        isStudyWar || rel?.status === 'war'
          ? '#EF4444'
          : isStudyAlly || rel?.status === 'alliance'
          ? '#10B981'
          : 'rgba(20, 32, 48, 0.54)';
      wctx.stroke(path);
    }

    this.cacheDirty = false;
    this.cacheLastBakeTs = now;
  }

  // === SMOOTH 60FPS HIGH-DEFINITION RENDER ===
  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const dpr = this.dpr;
    const viewW = cw / dpr;
    const viewH = ch / dpr;
    if (cw <= 0 || ch <= 0) return;

    const now = performance.now();
    // Coalesce rapid captures so gameplay stays silky smooth
    if (this.cacheDirty && (this.cacheLastBakeTs === 0 || now - this.cacheLastBakeTs > 160)) {
      this.bakeWorldMap(now);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const { scale, offsetX, offsetY } = this.getCanvasTransform();
    const shakeX =
      this.shakeTime > 0 && !this.prefersReducedMotion
        ? (Math.random() - 0.5) * Math.min(8, this.shakeTime * 30) * 2
        : 0;
    const shakeY =
      this.shakeTime > 0 && !this.prefersReducedMotion
        ? (Math.random() - 0.5) * Math.min(8, this.shakeTime * 30) * 2
        : 0;

    const toScreenX = (mx: number) => (offsetX + shakeX + mx * scale) / dpr;
    const toScreenY = (my: number) => (offsetY + shakeY + my * scale) / dpr;
    const screenScale = scale / dpr;

    // Outer deep-atlas background
    ctx.fillStyle = '#0a1626';
    ctx.fillRect(0, 0, cw, ch);

    // ---- LAYER A: Single GPU drawImage blit of the fixed 2x supersampled world map ----
    ctx.drawImage(
      this.worldMapCanvas,
      offsetX + shakeX,
      offsetY + shakeY,
      MAP_WIDTH * scale,
      MAP_HEIGHT * scale
    );

    // Dynamic vector detail pass: when deeply zoomed (>= 5.5x), redraw only visible
    // countries in crisp native vector space so coastlines stay razor-sharp up to 14x
    ctx.save();
    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    if (this.zoom >= 5.5) {
      const pad = 20 / scale;
      const visMinX = (-offsetX - shakeX) / scale - pad;
      const visMinY = (-offsetY - shakeY) / scale - pad;
      const visMaxX = (cw - offsetX - shakeX) / scale + pad;
      const visMaxY = (ch - offsetY - shakeY) / scale + pad;

      for (const pDef of PROVINCES) {
        const [bMinX, bMinY, bMaxX, bMaxY] = pDef.bbox;
        if (bMaxX < visMinX || bMinX > visMaxX || bMaxY < visMinY || bMinY > visMaxY) continue;
        const path = this.provPaths.get(pDef.id);
        if (!path) continue;
        const pState = this.provinces[pDef.id];
        const isPlayerOwned = !this.studyMode && pState.ownerId === this.playerNationId;
        const isStudyWar = this.studyMode && this.studyWarNations.has(pState.ownerId);
        const isStudyAlly = this.studyMode && !isStudyWar && this.studyAllyNations.has(pState.ownerId);
        const rel = !this.studyMode && !isPlayerOwned ? this.getRelation(this.playerNationId, pState.ownerId) : null;

        ctx.fillStyle = '#ECE6D8';
        ctx.fill(path);

        ctx.fillStyle = this.getNationAccent(pState.ownerId);
        ctx.globalAlpha = this.studyMode
          ? this.studyHighlightIds.has(pDef.id) || this.studyWarNations.has(pState.ownerId)
            ? 0.34
            : 0.16
          : isPlayerOwned
          ? 0.34
          : 0.25;
        ctx.fill(path);

        ctx.globalAlpha = 1;
        ctx.lineWidth = (isStudyWar || rel?.status === 'war' ? 1.5 : 0.9) / screenScale;
        ctx.strokeStyle =
          isStudyWar || rel?.status === 'war'
            ? '#EF4444'
            : isStudyAlly || rel?.status === 'alliance'
            ? '#10B981'
            : 'rgba(20, 32, 48, 0.56)';
        ctx.stroke(path);
      }
    }

    const drawOverlay = (id: string, isSelected: boolean, isHovered: boolean) => {
      const path = this.provPaths.get(id);
      const pState = this.provinces[id];
      if (!path || !pState) return;

      if (isSelected) {
        ctx.fillStyle = this.getNationAccent(pState.ownerId);
        ctx.globalAlpha = 0.26;
        ctx.fill(path);
      } else if (isHovered) {
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = this.dragFromId ? 0.14 : 0.06;
        ctx.fill(path);
      }
      if (pState.hitFlash > 0) {
        ctx.fillStyle = '#EF4444';
        ctx.globalAlpha = pState.hitFlash * 0.45;
        ctx.fill(path);
      } else if (pState.captureFlash > 0) {
        ctx.fillStyle = '#FACC15';
        ctx.globalAlpha = pState.captureFlash * 0.48;
        ctx.fill(path);
      }
      ctx.globalAlpha = 1;
      if (isSelected) {
        ctx.lineWidth = 2.4 / screenScale;
        ctx.strokeStyle = '#FACC15';
        ctx.stroke(path);
      } else if (isHovered) {
        const isDragTarget =
          this.dragFromId !== null &&
          PROVINCE_MAP[this.dragFromId]?.neighbors.includes(id);
        ctx.lineWidth = (isDragTarget ? 2.0 : 1.1) / screenScale;
        ctx.strokeStyle = isDragTarget
          ? 'rgba(250, 204, 21, 0.85)'
          : 'rgba(255, 255, 255, 0.34)';
        ctx.stroke(path);
      }
    };

    for (const pDef of PROVINCES) {
      const pState = this.provinces[pDef.id];
      const isSelected = this.selectedProvinceId === pDef.id;
      const isHovered = this.hoveredProvinceId === pDef.id;
      if (isSelected || isHovered || pState.hitFlash > 0 || pState.captureFlash > 0) {
        drawOverlay(pDef.id, isSelected, isHovered);
      }
    }

    ctx.restore();

    // ---- LAYER B: Native DPR Screen-Space UI Elements (zero blur, no expensive clip mask!) ----
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();

    // Selected province adjacency & naval routes
    if (this.selectedProvinceId) {
      const selDef = PROVINCE_MAP[this.selectedProvinceId];
      if (selDef) {
        const sx = toScreenX(selDef.x);
        const sy = toScreenY(selDef.y);
        for (const nbId of selDef.neighbors) {
          const nb = PROVINCE_MAP[nbId];
          if (!nb) continue;
          const nx = toScreenX(nb.x);
          const ny = toScreenY(nb.y);
          const isSea = selDef.seaLinks?.includes(nbId);

          ctx.save();
          if (isSea) ctx.setLineDash([5, 5]);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = 1.8;
          if (Math.abs(nb.x - selDef.x) > MAP_WIDTH * 0.55) {
            const dir = selDef.x > MAP_WIDTH / 2 ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + dir * 70, sy);
            ctx.moveTo(nx, ny);
            ctx.lineTo(nx - dir * 70, ny);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(nx, ny);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // Drag-to-Attack arrow (supports researched sea/air unit ranges)
    if (this.dragFromId && this.hoveredProvinceId !== this.dragFromId) {
      const srcDef = PROVINCE_MAP[this.dragFromId];
      const srcProv = this.provinces[this.dragFromId];
      const hovId = this.hoveredProvinceId;
      let validTarget: (typeof PROVINCE_MAP)[string] | null = null;
      let arrowColor = '#FACC15';
      if (hovId && srcProv && this.provinces[hovId]) {
        const dstProv = this.provinces[hovId];
        const isAlly =
          dstProv.ownerId !== srcProv.ownerId &&
          this.getRelation(srcProv.ownerId, dstProv.ownerId).status === 'alliance';
        if (isAlly) {
          const tPick = pickBestTransportForRoute(srcProv.research, this.dragFromId, hovId, this.selectedUnitType, srcProv.stock);
          if (tPick) {
            validTarget = PROVINCE_MAP[hovId];
            arrowColor = tPick.unit === 'transportPlane' ? '#A78BFA' : '#34D399';
          }
        } else if (
          this.selectedUnitType !== 'infantry' &&
          (srcProv.research?.[this.selectedUnitType] ?? 0) >= 1 &&
          (srcProv.stock?.[this.selectedUnitType] ?? 0) >= 1 &&
          isUnitInRange(this.selectedUnitType, this.dragFromId, hovId)
        ) {
          validTarget = PROVINCE_MAP[hovId];
          arrowColor = UNIT_RESEARCH_DEFS[this.selectedUnitType].accent;
        } else if (srcDef.neighbors.includes(hovId)) {
          validTarget = PROVINCE_MAP[hovId];
        }
      }
      const isSeaDrag =
        Boolean(validTarget) &&
        Boolean(hovId) &&
        Boolean(srcProv) &&
        isNavalUnit(
          srcProv &&
            hovId &&
            this.provinces[hovId] &&
            this.provinces[hovId].ownerId !== srcProv.ownerId &&
            this.getRelation(srcProv.ownerId, this.provinces[hovId].ownerId).status === 'alliance'
            ? pickBestTransportForRoute(srcProv.research, this.dragFromId, hovId, this.selectedUnitType, srcProv.stock)?.unit ?? 'infantry'
            : this.selectedUnitType
        );
      const sx = toScreenX(srcDef.x);
      const sy = toScreenY(srcDef.y);
      const ex = toScreenX(validTarget ? validTarget.x : this.pointerMapX);
      const ey = toScreenY(validTarget ? validTarget.y : this.pointerMapY);

      ctx.save();
      ctx.strokeStyle = validTarget ? arrowColor : 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = validTarget ? 3.5 : 2.5;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      let tipX = ex;
      let tipY = ey;
      let angle = Math.atan2(ey - sy, ex - sx);
      if (isSeaDrag && hovId) {
        const seaRt = getSeaRoute(this.dragFromId, hovId);
        const pts = seaRt.points;
        ctx.moveTo(toScreenX(pts[0][0]), toScreenY(pts[0][1]));
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(toScreenX(pts[i][0]), toScreenY(pts[i][1]));
        }
        if (pts.length >= 2) {
          tipX = toScreenX(pts[pts.length - 1][0]);
          tipY = toScreenY(pts[pts.length - 1][1]);
          angle = Math.atan2(
            tipY - toScreenY(pts[pts.length - 2][1]),
            tipX - toScreenX(pts[pts.length - 2][0])
          );
        }
      } else {
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(tipX, tipY);
      ctx.rotate(angle);
      ctx.fillStyle = validTarget ? arrowColor : '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-10, -6.5);
      ctx.lineTo(-10, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Country Balls rendered with deterministic priority (hover never hides neighbors)
    // At zoom >= 2.15, overlap culling turns OFF completely so EVERY neighboring nation stays visible.
    const drawCandidates = PROVINCES.filter((p) => this.shouldShowBall(p)).sort((a, b) => {
      const prio = (p: typeof PROVINCES[number]) => {
        if (this.studyMode && this.studyTroopLabels[p.id]) return 9000 + p.area;
        if (this.studyMode && this.studyHighlightIds.has(p.id)) return 6500 + p.area;
        if (p.id === this.selectedProvinceId) return 10000;
        if (this.provinces[p.id].ownerId === this.playerNationId) return 5000 + p.area;
        if (MAJOR_POWERS.has(p.id)) return 2500 + p.area;
        return p.area;
      };
      return prio(b) - prio(a);
    });

    const cullEnabled = this.zoom < 2.15;
    const cullPadding = this.zoom < 1.6 ? 10 : 3;
    const placedCenters: Array<[number, number, number]> = [];
    const toDraw: Array<{
      pDef: typeof PROVINCES[number];
      sx: number;
      sy: number;
      radius: number;
    }> = [];

    for (const pDef of drawCandidates) {
      const sx = toScreenX(pDef.x);
      const sy = toScreenY(pDef.y);
      if (sx < -60 || sx > viewW + 60 || sy < -60 || sy > viewH + 60) continue;

      const pState = this.provinces[pDef.id];
      const isSelected = this.selectedProvinceId === pDef.id;
      const isPlayerOwned = pState.ownerId === this.playerNationId;
      const radius = this.getBallRadius(pDef.id, isSelected, isPlayerOwned);

      if (cullEnabled && !isSelected && !isPlayerOwned) {
        let collides = false;
        for (const [ox, oy, or] of placedCenters) {
          const dx = sx - ox;
          const dy = sy - oy;
          const minD = or + radius + cullPadding;
          if (dx * dx + dy * dy < minD * minD) {
            collides = true;
            break;
          }
        }
        if (collides) continue;
      }
      placedCenters.push([sx, sy, radius]);
      toDraw.push({ pDef, sx, sy, radius });
    }

    // Draw in reverse priority so selected/player balls render cleanly on top
    for (let i = toDraw.length - 1; i >= 0; i--) {
      const { pDef, sx, sy, radius } = toDraw[i];
      const pState = this.provinces[pDef.id];
      const isSelected = this.selectedProvinceId === pDef.id;
      const isHovered = this.hoveredProvinceId === pDef.id;
      const isPlayerOwned = pState.ownerId === this.playerNationId;

      const bob = Math.sin(this.animTime * 2.5 + pDef.x * 0.05) * 1.4;
      let mood: BallMood = 'calm';
      if (pState.moodTimer > 0) mood = pState.lastMood;
      else if (!isPlayerOwned) {
        const rel = this.getRelation(this.playerNationId, pState.ownerId);
        if (rel.status === 'war') mood = 'angry';
        else if (rel.status === 'alliance') mood = 'happy';
      } else if (pState.morale < 45) {
        mood = 'worried';
      }

      ctx.save();
      ctx.translate(sx, sy + bob);

      if (pState.isCapital) {
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3.2 + Math.sin(this.animTime * 3.2) * 1.1, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.58)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (isSelected) {
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.88, radius * 1.12, radius * 0.38, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      drawCountryBall(ctx, pState.ownerId, radius, {
        mood,
        isCapital: pState.isCapital,
        shadow: true,
        accessory:
          this.onlineMode && pState.ownerId in this.onlinePlayerAccessories
            ? this.onlinePlayerAccessories[pState.ownerId]
            : getDisplayedAccessory(this.meta, pState.ownerId),
      });

      // Tiny fort shield badge if fortified
      if (pState.fortLv > 0) {
        ctx.save();
        ctx.translate(-radius - 2, -radius * 0.25);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(5.5, -3.5);
        ctx.lineTo(4.5, 3);
        ctx.lineTo(0, 6.5);
        ctx.lineTo(-4.5, 3);
        ctx.lineTo(-5.5, -3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 8px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(pState.fortLv), 0, 0.5);
        ctx.restore();
      }

      // Active per-province research ring & completed naval/air dot badge
      if (pState.activeResearch) {
        const resDef = UNIT_RESEARCH_DEFS[pState.activeResearch.unit];
        const frac = Math.max(
          0,
          Math.min(1, 1 - pState.activeResearch.remaining / Math.max(1, pState.activeResearch.duration))
        );
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = resDef.accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.restore();
      } else if (pState.activeProduction) {
        const prdDef = UNIT_RESEARCH_DEFS[pState.activeProduction.unit];
        const frac = Math.max(
          0,
          Math.min(1, 1 - pState.activeProduction.remaining / Math.max(1, pState.activeProduction.duration))
        );
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = prdDef.accent;
        ctx.setLineDash([4, 2]);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (
        pState.research &&
        (pState.research.battleship > 0 ||
          pState.research.transportShip > 0 ||
          pState.research.fighter > 0 ||
          pState.research.transportPlane > 0 ||
          pState.research.bomber > 0)
      ) {
        const hasAir =
          pState.research.fighter > 0 ||
          pState.research.transportPlane > 0 ||
          pState.research.bomber > 0;
        const hasSea = pState.research.battleship > 0 || pState.research.transportShip > 0;
        ctx.save();
        ctx.translate(radius + 1, -radius * 0.35);
        if (hasSea) {
          ctx.fillStyle = '#0EA5E9';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (hasAir) {
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(hasSea ? 0 : 0, hasSea ? 7 : 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Encirclement / unsupplied warning marker on map
      if (!this.studyMode && pState.supplied === false) {
        ctx.save();
        ctx.translate(-radius - 1.5, -radius * 0.55);
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF9C3';
        ctx.font = '800 8px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 0, 0.5);
        ctx.restore();
      }

      // Razor-sharp native-pixel troop badge (in Study Mode show real-scale historical troop counts)
      const compact = this.zoom >= 1.8 && this.zoom < 3.2;
      const labelY = radius + (compact ? 6 : 8.5);
      const troopStr = this.studyMode
        ? this.studyTroopLabels[pDef.id] ?? ''
        : String(Math.floor(pState.troops));
      if (troopStr) {
        ctx.font = compact ? '600 9px "IBM Plex Mono", monospace' : '600 10.5px "IBM Plex Mono", monospace';
        const bw = Math.max(compact ? 18 : 24, Math.ceil(ctx.measureText(troopStr).width) + (compact ? 7 : 10));
        const bh = compact ? 12.5 : 15;
        ctx.fillStyle = isPlayerOwned ? '#0F172A' : '#1E293B';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, labelY - bh / 2, bw, bh, compact ? 3 : 4);
        ctx.fill();
        ctx.strokeStyle =
          this.studyMode && this.studyWarNations.has(pState.ownerId)
            ? '#FACC15'
            : isPlayerOwned
            ? '#FACC15'
            : 'rgba(255,255,255,0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(troopStr, 0, labelY + 0.5);
      }

      ctx.restore();
    }

    // Dedicated Japanese country label pass with strict overlap prevention
    // Iterates highest priority first (toDraw is already priority-descending)
    const compactLabel = this.zoom >= 1.8 && this.zoom < 3.2;
    const placedLabels: Array<[number, number, number, number]> = [];
    for (const item of toDraw) {
      const { pDef, sx, sy, radius } = item;
      const isSelected = this.selectedProvinceId === pDef.id;
      const isHovered = this.hoveredProvinceId === pDef.id;
      if (!isSelected && !isHovered && !(this.zoom >= 1.65 && MAJOR_POWERS.has(pDef.id)) && this.zoom < 3.0) {
        continue;
      }

      const pState = this.provinces[pDef.id];
      const labelText =
        pState.ownerId !== pDef.id
          ? `${pDef.name}`
          : this.getNationName(pState.ownerId);

      const bob = Math.sin(this.animTime * 2.5 + pDef.x * 0.05) * 1.4;
      const bh = compactLabel ? 12.5 : 15;
      const labelOffsetY = radius + (compactLabel ? 6 : 8.5) + bh / 2 + 1.5;
      const lx = sx;
      const ly = sy + bob + labelOffsetY;

      ctx.font = compactLabel
        ? '600 9.5px "Zen Kaku Gothic New", sans-serif'
        : '600 10.5px "Zen Kaku Gothic New", sans-serif';
      const lw = ctx.measureText(labelText).width + 6;
      const lh = compactLabel ? 12 : 13.5;
      const left = lx - lw / 2;
      const right = lx + lw / 2;
      const top = ly;
      const bottom = ly + lh;

      if (!isSelected && !isHovered) {
        let overlaps = false;
        for (const [ol, ot, or, ob] of placedLabels) {
          if (left < or && right > ol && top < ob && bottom > ot) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) {
          // Keep labels clear of neighboring Country Ball faces
          for (const other of toDraw) {
            if (other.pDef.id === pDef.id) continue;
            const cr = other.radius + 2;
            const closestX = Math.max(left, Math.min(other.sx, right));
            const closestY = Math.max(top, Math.min(other.sy, bottom));
            const dx = other.sx - closestX;
            const dy = other.sy - closestY;
            if (dx * dx + dy * dy < cr * cr) {
              overlaps = true;
              break;
            }
          }
        }
        if (overlaps) continue;
      }

      placedLabels.push([left, top, right, bottom]);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.lineWidth = 2.8;
      ctx.strokeText(labelText, lx, ly);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(labelText, lx, ly);
      ctx.restore();
    }

    // Allied Strategic Ping Reticle on the map
    if (this.alliedPing) {
      const targetDef = PROVINCE_MAP[this.alliedPing.provinceId];
      if (targetDef) {
        const px = toScreenX(targetDef.x);
        const py = toScreenY(targetDef.y);
        const pulse = (Math.sin(this.animTime * 6) + 1) * 0.5;
        const isAtk = this.alliedPing.mode === 'attack';
        ctx.save();
        ctx.strokeStyle = isAtk ? '#EF4444' : '#38BDF8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(px, py, 22 + pulse * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isAtk ? '#DC2626' : '#0284C7';
        ctx.beginPath();
        ctx.roundRect(px - 28, py - 46, 56, 17, 6);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 10px "Zen Kaku Gothic New", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isAtk ? '⚔ 攻撃目標' : '🛡 防衛要請', px, py - 37.5);
        ctx.restore();
      }
    }

    // Countryballs Comic Speech Bubbles & Meme Reaction Icons
    for (const b of this.speechBubbles) {
      const pDef = PROVINCE_MAP[b.provinceId];
      if (!pDef) continue;
      const sx = toScreenX(pDef.x);
      const sy = toScreenY(pDef.y);
      const pState = this.provinces[pDef.id];
      const r = this.getBallRadius(b.provinceId, this.selectedProvinceId === b.provinceId, pState?.ownerId === this.playerNationId);
      const progress = b.life / b.maxLife;
      const alpha = progress < 0.12 ? progress / 0.12 : progress > 0.8 ? (1 - progress) / 0.2 : 1;
      const pop = progress < 0.15 ? 0.72 + (progress / 0.15) * 0.34 : progress < 0.22 ? 1.06 - ((progress - 0.15) / 0.07) * 0.06 : 1;

      const iconChar =
        b.icon === 'anger' ? '💢 '
        : b.icon === 'sweat' ? '💦 '
        : b.icon === 'fire' ? '🔥 '
        : b.icon === 'heart' ? '❤️ '
        : b.icon === 'crown' ? '👑 '
        : b.icon === 'alert' ? '❗ '
        : b.icon === 'star' ? '✨ '
        : b.icon === 'skull' ? '☠️ '
        : b.icon === 'shield' ? '🛡 '
        : '';
      const txt = `${iconChar}${b.text}`;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(sx, sy - r - 18);
      ctx.scale(pop, pop);
      ctx.font = '700 11px "Zen Kaku Gothic New", sans-serif';
      const tw = ctx.measureText(txt).width + 14;
      const th = 22;
      const bg =
        b.tone === 'war' ? '#FEF2F2'
        : b.tone === 'peace' ? '#ECFDF5'
        : b.tone === 'panic' ? '#FFFBEB'
        : b.tone === 'gold' ? '#FEF9C3'
        : '#FFFFFF';
      const border =
        b.tone === 'war' ? '#DC2626'
        : b.tone === 'peace' ? '#059669'
        : b.tone === 'panic' ? '#D97706'
        : b.tone === 'gold' ? '#CA8A04'
        : '#0F172A';

      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th, tw, th, 8);
      ctx.fill();
      ctx.stroke();

      // Comic tail
      ctx.beginPath();
      ctx.moveTo(-5, -1);
      ctx.lineTo(0, 6);
      ctx.lineTo(5, -1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = bg;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-4, -1);
      ctx.lineTo(4, -1);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, 0, -th / 2 + 0.5);
      ctx.restore();
    }

    // Historical frontline arrows behind marching balls in Study Mode
    if (this.studyMode && this.studyChapter) {
      for (const atk of this.studyChapter.attacks) {
        const fromDef = PROVINCE_MAP[atk.from];
        const toDef = PROVINCE_MAP[atk.to];
        if (!fromDef || !toDef) continue;
        const x1 = toScreenX(fromDef.x);
        const y1 = toScreenY(fromDef.y);
        const x2 = toScreenX(toDef.x);
        const y2 = toScreenY(toDef.y);
        ctx.save();
        ctx.strokeStyle = this.getNationAccent(atk.owner);
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Marching Ball Squads & Researched Sea/Air Units (crisp screen pixels)
    for (const sq of this.squads) {
      const t = sq.progress;
      const uType = sq.unitType ?? 'infantry';
      const uTier = sq.unitTier ?? 0;
      const seaPt = isNavalUnit(uType)
        ? sampleSeaRoute(getSeaRoute(sq.fromId, sq.toId), t)
        : null;
      const sx = toScreenX(seaPt ? seaPt.x : sq.startX + (sq.endX - sq.startX) * t);
      const sy = toScreenY(seaPt ? seaPt.y : sq.startY + (sq.endY - sq.startY) * t);
      const ex = toScreenX(sq.endX);
      const ey = toScreenY(sq.endY);
      const dx = ex - toScreenX(sq.startX);
      const dy = ey - toScreenY(sq.startY);
      const heading = seaPt ? seaPt.heading : Math.atan2(dy, dx);

      const sqLabel = this.studyMode
        ? this.studySquadLabels.get(sq.id) ?? ''
        : uType === 'infantry'
        ? String(sq.troops)
        : `${TIER_ROMAN[uTier]} ${sq.troops}`;

      if (!this.studyMode && uType !== 'infantry') {
        const isAir = uType === 'fighter' || uType === 'transportPlane';
        const isCombat = uType === 'battleship' || uType === 'fighter';
        const alt = isAir ? 10 + Math.sin(t * Math.PI) * 14 : 0;
        const unitAccent = UNIT_RESEARCH_DEFS[uType].accent;
        const ownerAccent = this.getNationAccent(sq.ownerId);

        ctx.save();
        // Ground shadow for air units or water wake for naval units
        if (isAir) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2, 10, 4.5, heading, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Trailing sea wake
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx - Math.cos(heading) * 6, sy - Math.sin(heading) * 6);
          ctx.lineTo(sx - Math.cos(heading) * 24, sy - Math.sin(heading) * 24);
          ctx.stroke();
        }

        // Draw crisp vector silhouette
        ctx.save();
        ctx.translate(sx, sy - alt);
        ctx.rotate(heading);

        if (uType === 'battleship') {
          // 戦艦 大和 (IJN Yamato super-battleship)
          // Trailing broad V-wake
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.62)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-14, -4.0);
          ctx.lineTo(-24, -7.2);
          ctx.moveTo(-14, 4.0);
          ctx.lineTo(-24, 7.2);
          ctx.stroke();

          // Massive Kure naval gray steel hull with bulbous sharp bow
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.moveTo(16.5, 0);
          ctx.quadraticCurveTo(11.5, -5.2, 3.0, -5.8);
          ctx.lineTo(-10.5, -5.4);
          ctx.quadraticCurveTo(-14.8, -4.2, -15.2, 0);
          ctx.quadraticCurveTo(-14.8, 4.2, -10.5, 5.4);
          ctx.lineTo(3.0, 5.8);
          ctx.quadraticCurveTo(11.5, 5.2, 16.5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Crimson waterline boot-top trim
          ctx.strokeStyle = '#991B1B';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.quadraticCurveTo(9, 4.8, -11, 4.6);
          ctx.moveTo(15, 0);
          ctx.quadraticCurveTo(9, -4.8, -11, -4.6);
          ctx.stroke();

          // Teak wooden armored deck
          ctx.fillStyle = '#A08463';
          ctx.beginPath();
          ctx.moveTo(12.8, 0);
          ctx.quadraticCurveTo(8.5, -3.5, 2.5, -3.9);
          ctx.lineTo(-11.2, -3.5);
          ctx.quadraticCurveTo(-13.2, -2.5, -13.2, 0);
          ctx.quadraticCurveTo(-13.2, 2.5, -11.2, 3.5);
          ctx.lineTo(2.5, 3.9);
          ctx.quadraticCurveTo(8.5, 3.5, 12.8, 0);
          ctx.closePath();
          ctx.fill();

          // Triple 46cm Main Turret A (forward)
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.8;
          ctx.fillStyle = '#64748B';
          ctx.beginPath();
          ctx.roundRect(6.2, -2.2, 3.3, 4.4, 0.8);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(9.3, -1.2); ctx.lineTo(13.8, -1.2);
          ctx.moveTo(9.3, 0);    ctx.lineTo(14.1, 0);
          ctx.moveTo(9.3, 1.2);  ctx.lineTo(13.8, 1.2);
          ctx.stroke();

          // Triple 46cm Main Turret B (superfiring forward)
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.8;
          ctx.fillStyle = '#94A3B8';
          ctx.beginPath();
          ctx.roundRect(2.1, -2.2, 3.4, 4.4, 0.8);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(5.3, -1.2); ctx.lineTo(9.8, -1.2);
          ctx.moveTo(5.3, 0);    ctx.lineTo(10.1, 0);
          ctx.moveTo(5.3, 1.2);  ctx.lineTo(9.8, 1.2);
          ctx.stroke();

          // Triple 46cm Main Turret X (aft, facing stern)
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.8;
          ctx.fillStyle = '#64748B';
          ctx.beginPath();
          ctx.roundRect(-10.4, -2.1, 3.2, 4.2, 0.8);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(-10.2, -1.1); ctx.lineTo(-14.3, -1.1);
          ctx.moveTo(-10.2, 0);    ctx.lineTo(-14.6, 0);
          ctx.moveTo(-10.2, 1.1);  ctx.lineTo(-14.3, 1.1);
          ctx.stroke();

          // Compact Pagoda Bridge Superstructure
          ctx.fillStyle = '#E2E8F0';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.9;
          ctx.fillRect(-2.6, -2.6, 3.8, 5.2);
          ctx.strokeRect(-2.6, -2.6, 3.8, 5.2);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-1.0, -2.0, 1.0, 4.0);

          // Raked Yamato funnel with black cap & owner identification band
          ctx.fillStyle = '#64748B';
          ctx.fillRect(-5.6, -1.8, 2.5, 3.6);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-5.6, -1.2, 1.1, 2.4);
          ctx.fillStyle = ownerAccent;
          ctx.fillRect(-4.1, -1.4, 0.9, 2.8);
        } else if (uType === 'transportShip') {
          // 戦時標準船 (WW2 Japanese wartime standard cargo freighter)
          // Trailing stern wake
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-13, -3.6);
          ctx.lineTo(-22, -6.2);
          ctx.moveTo(-13, 3.6);
          ctx.lineTo(-22, 6.2);
          ctx.stroke();

          // Steel hull with pointed bow & rounded cruiser stern
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(14.5, 0);
          ctx.quadraticCurveTo(10, -4.8, 3, -5.2);
          ctx.lineTo(-10, -5.0);
          ctx.quadraticCurveTo(-13.8, -4.0, -13.8, 0);
          ctx.quadraticCurveTo(-13.8, 4.0, -10, 5.0);
          ctx.lineTo(3, 5.2);
          ctx.quadraticCurveTo(10, 4.8, 14.5, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Rust-red anti-fouling boot-top / waterline trim
          ctx.strokeStyle = '#991B1B';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(13, 0);
          ctx.quadraticCurveTo(8, 4.2, -10, 4.3);
          ctx.moveTo(13, 0);
          ctx.quadraticCurveTo(8, -4.2, -10, -4.3);
          ctx.stroke();

          // Raised forecastle deck at bow
          ctx.fillStyle = '#64748B';
          ctx.beginPath();
          ctx.moveTo(13.2, 0);
          ctx.quadraticCurveTo(9.5, -3.2, 6.2, -3.3);
          ctx.lineTo(6.2, 3.3);
          ctx.quadraticCurveTo(9.5, 3.2, 13.2, 0);
          ctx.closePath();
          ctx.fill();

          // Forward & aft cargo holds / hatch covers
          ctx.fillStyle = '#78716C';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 0.85;
          ctx.fillRect(1.2, -2.7, 4.2, 5.4);
          ctx.strokeRect(1.2, -2.7, 4.2, 5.4);
          ctx.fillRect(-10.2, -2.6, 4.4, 5.2);
          ctx.strokeRect(-10.2, -2.6, 4.4, 5.2);

          // Midship white bridge superstructure
          ctx.fillStyle = '#E2E8F0';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.9;
          ctx.fillRect(-2.6, -3.3, 3.4, 6.6);
          ctx.strokeRect(-2.6, -3.3, 3.4, 6.6);
          // Dark bridge wheelhouse window slit
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-0.5, -2.6, 1.0, 5.2);

          // Single wartime funnel (smokestack) with black soot cap + owner band
          ctx.fillStyle = '#64748B';
          ctx.fillRect(-5.2, -1.7, 2.3, 3.4);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-5.2, -1.2, 1.0, 2.4);
          ctx.fillStyle = ownerAccent;
          ctx.fillRect(-3.8, -1.4, 0.8, 2.8);

          // Subtle funnel exhaust smoke puff
          ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
          ctx.beginPath();
          ctx.arc(-7.6, -0.6, 1.6, 0, Math.PI * 2);
          ctx.arc(-10.4, -1.3, 1.2, 0, Math.PI * 2);
          ctx.fill();

          // Cargo masts / derrick booms
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(5.6, 0);
          ctx.lineTo(1.8, -1.4);
          ctx.moveTo(5.6, 0);
          ctx.lineTo(1.8, 1.4);
          ctx.moveTo(-6.0, 0);
          ctx.lineTo(-9.6, 0);
          ctx.stroke();
        } else if (uType === 'fighter') {
          // 零式艦上戦闘機 (A6M Zero) WWII propeller monoplane silhouette
          const spin = Math.sin(performance.now() * 0.06 + sq.id);
          // Subtle wingtip air streaks
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.42)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-2, -13);
          ctx.lineTo(-14, -13);
          ctx.moveTo(-2, 13);
          ctx.lineTo(-14, 13);
          ctx.stroke();

          // Horizontal tailplane
          ctx.fillStyle = '#526356';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-8, -1);
          ctx.lineTo(-11.5, -5.5);
          ctx.lineTo(-13.5, -5.0);
          ctx.lineTo(-12.5, 0);
          ctx.lineTo(-13.5, 5.0);
          ctx.lineTo(-11.5, 5.5);
          ctx.lineTo(-8, 1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Wide low-mounted elliptical Zero wings
          ctx.fillStyle = '#6B7E6E';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(4.5, -1.8);
          ctx.lineTo(2.2, -12.6);
          ctx.quadraticCurveTo(0.2, -14.2, -2.0, -12.8);
          ctx.lineTo(-3.2, -2.0);
          ctx.lineTo(-3.2, 2.0);
          ctx.lineTo(-2.0, 12.8);
          ctx.quadraticCurveTo(0.2, 14.2, 2.2, 12.6);
          ctx.lineTo(4.5, 1.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Hinomaru-style wing roundels
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(0.4, -9.2, 2.1, 0, Math.PI * 2);
          ctx.arc(0.4, 9.2, 2.1, 0, Math.PI * 2);
          ctx.fill();

          // Tapered fuselage (classic Zero light olive-gray)
          ctx.fillStyle = '#7F9182';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(11.5, -1.6);
          ctx.lineTo(5.5, -2.3);
          ctx.lineTo(-13.5, -0.8);
          ctx.lineTo(-14.2, 0);
          ctx.lineTo(-13.5, 0.8);
          ctx.lineTo(5.5, 2.3);
          ctx.lineTo(11.5, 1.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Black Sakae radial engine cowling
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.moveTo(12.2, -1.4);
          ctx.lineTo(8.5, -2.1);
          ctx.lineTo(8.5, 2.1);
          ctx.lineTo(12.2, 1.4);
          ctx.closePath();
          ctx.fill();

          // Bubble canopy glass highlight
          ctx.fillStyle = '#BAE6FD';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.ellipse(0.5, 0, 3.3, 1.25, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Tail accent dot (owner color)
          ctx.fillStyle = ownerAccent;
          ctx.beginPath();
          ctx.arc(-8.5, 0, 1.3, 0, Math.PI * 2);
          ctx.fill();

          // Spinning propeller disc shimmer
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(13.4, -4.6 * (0.75 + 0.25 * Math.abs(spin)));
          ctx.lineTo(13.4, 4.6 * (0.75 + 0.25 * Math.abs(spin)));
          ctx.stroke();
        } else {
          // 零式輸送機 (L2D / DC-3-derived WW2 twin-engine military transport)
          const spin = Math.sin(performance.now() * 0.055 + sq.id);
          // Twin engine slipstream trails
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-3, -5.5);
          ctx.lineTo(-16, -5.5);
          ctx.moveTo(-3, 5.5);
          ctx.lineTo(-16, 5.5);
          ctx.stroke();

          // Rounded DC-3 horizontal tailplane
          ctx.fillStyle = '#4B5E4F';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-8.2, -1.2);
          ctx.lineTo(-11.4, -6.2);
          ctx.quadraticCurveTo(-13.8, -6.4, -13.8, -3.6);
          ctx.lineTo(-13.0, 0);
          ctx.lineTo(-13.8, 3.6);
          ctx.quadraticCurveTo(-13.8, 6.4, -11.4, 6.2);
          ctx.lineTo(-8.2, 1.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Swept tapered DC-3 style main wings (IJN olive-green)
          ctx.fillStyle = '#586E5C';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(5.0, -2.1);
          ctx.lineTo(1.2, -14.2);
          ctx.quadraticCurveTo(-1.0, -15.4, -2.6, -13.8);
          ctx.lineTo(-3.6, -2.4);
          ctx.lineTo(-3.6, 2.4);
          ctx.lineTo(-2.6, 13.8);
          ctx.quadraticCurveTo(-1.0, 15.4, 1.2, 14.2);
          ctx.lineTo(5.0, 2.1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Twin wing-mounted radial engine nacelles
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.roundRect(0.2, -7.2, 6.0, 3.2, 1.2);
          ctx.roundRect(0.2, 4.0, 6.0, 3.2, 1.2);
          ctx.fill();
          ctx.stroke();

          // Spinning twin propellers
          const propHalf = 3.2 * (0.75 + 0.25 * Math.abs(spin));
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(7.1, -5.6 - propHalf);
          ctx.lineTo(7.1, -5.6 + propHalf);
          ctx.moveTo(7.1, 5.6 - propHalf);
          ctx.lineTo(7.1, 5.6 + propHalf);
          ctx.stroke();

          // Hinomaru wing roundels
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(-0.2, -10.8, 2.1, 0, Math.PI * 2);
          ctx.arc(-0.2, 10.8, 2.1, 0, Math.PI * 2);
          ctx.fill();

          // Distinct plump cigar-shaped L2D fuselage
          ctx.fillStyle = '#6F8672';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(12.6, 0);
          ctx.quadraticCurveTo(12.0, -2.5, 6.0, -2.7);
          ctx.lineTo(-4.0, -2.4);
          ctx.lineTo(-13.8, -0.9);
          ctx.quadraticCurveTo(-14.6, 0, -13.8, 0.9);
          ctx.lineTo(-4.0, 2.4);
          ctx.lineTo(6.0, 2.7);
          ctx.quadraticCurveTo(12.0, 2.5, 12.6, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Cockpit wrap-around glass
          ctx.fillStyle = '#BAE6FD';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(9.4, -1.5);
          ctx.quadraticCurveTo(10.5, 0, 9.4, 1.5);
          ctx.lineTo(7.4, 1.9);
          ctx.lineTo(7.4, -1.9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Rear fuselage band (owner color) + small hinomaru dot
          ctx.fillStyle = ownerAccent;
          ctx.fillRect(-7.2, -1.7, 1.8, 3.4);
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(-1.8, 0, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(-1.8, 0, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Crisp unit troop + tier label
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.2;
        ctx.strokeText(sqLabel, sx, sy - alt - (isAir ? 13 : 9));
        ctx.fillStyle = isCombat ? '#FEF08A' : '#A7F3D0';
        ctx.fillText(sqLabel, sx, sy - alt - (isAir ? 13 : 9));
        ctx.restore();
        continue;
      }

      const hop = Math.abs(Math.sin(t * Math.PI * 6)) * 6;
      const r = this.studyMode ? 12 : 10;

      ctx.save();
      ctx.translate(sx, sy - hop);
      drawCountryBall(ctx, sq.ownerId, r, {
        facing: sq.endX >= sq.startX ? 1 : -1,
        tiny: true,
        shadow: true,
      });
      if (sqLabel) {
        ctx.font = '700 10.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.2;
        ctx.strokeText(sqLabel, 0, -r - 2);
        ctx.fillStyle = this.studyMode ? '#FDE047' : '#FFFFFF';
        ctx.fillText(sqLabel, 0, -r - 2);
      }
      ctx.restore();
    }

    // Arcing Artillery Shells & Ballistic Nuclear Missiles
    for (const sh of this.shells) {
      const t = sh.progress;
      const sx = toScreenX(sh.startX + (sh.endX - sh.startX) * t);
      const ly = toScreenY(sh.startY + (sh.endY - sh.startY) * t);
      const ex = toScreenX(sh.endX);
      const ey = toScreenY(sh.endY);
      const isNuke = sh.kind === 'nuke';
      const isBomber = sh.kind === 'bomber';
      const y = ly - Math.sin(t * Math.PI) * (isNuke ? 180 : isBomber ? 95 : 70);
      ctx.save();
      if (isNuke) {
        // Pulsing hazard target reticle
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, ey, 16 + (1 - t) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, 8 + (1 - t) * 14, 0, Math.PI * 2);
        ctx.stroke();

        // Glowing missile trajectory trail
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.beginPath();
        ctx.arc(sx, y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(sx, y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(sx, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (isBomber) {
        // Dive-bomber 「彗星」 (D4Y Suisei) silhouette + reticle + bomb drop
        const dx = ex - toScreenX(sh.startX);
        const dy = ey - toScreenY(sh.startY);
        const heading = Math.atan2(dy, dx);
        const bTier = (sh.tier && sh.tier >= 1 && sh.tier <= 3 ? sh.tier : 1) as ResearchTier;
        const spin = Math.sin(performance.now() * 0.065 + sh.id);

        // Pulsing dive-bomb target reticle
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ex, ey, 12 + (1 - t) * 18, 0, Math.PI * 2);
        ctx.stroke();

        // Ground shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.beginPath();
        ctx.ellipse(sx, ly + 2, 11, 5, heading, 0, Math.PI * 2);
        ctx.fill();

        // Dropping bomb right before impact
        if (t > 0.72) {
          const bt = (t - 0.72) / 0.28;
          const by = y + (ey - y) * bt;
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sx + (ex - sx) * bt * 0.35, by, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Suisei D4Y silhouette (streamlined inline nose, deep-navy camo)
        ctx.save();
        ctx.translate(sx, y);
        ctx.rotate(heading);

        // Faint slipstream trails
        ctx.strokeStyle = 'rgba(254, 205, 211, 0.5)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-4, -13);
        ctx.lineTo(-18, -13);
        ctx.moveTo(-4, 13);
        ctx.lineTo(-18, 13);
        ctx.stroke();

        // Tailplane
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-9, -1);
        ctx.lineTo(-12.5, -5.8);
        ctx.lineTo(-14.8, -5.2);
        ctx.lineTo(-13.8, 0);
        ctx.lineTo(-14.8, 5.2);
        ctx.lineTo(-12.5, 5.8);
        ctx.lineTo(-9, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Broad straight dive-bomber wings
        ctx.fillStyle = '#253342';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(4.2, -2);
        ctx.lineTo(2.4, -13.5);
        ctx.lineTo(-1.8, -13.2);
        ctx.lineTo(-3.4, -2.2);
        ctx.lineTo(-3.4, 2.2);
        ctx.lineTo(-1.8, 13.2);
        ctx.lineTo(2.4, 13.5);
        ctx.lineTo(4.2, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crimson wing markings
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.arc(0.4, -9.8, 2.1, 0, Math.PI * 2);
        ctx.arc(0.4, 9.8, 2.1, 0, Math.PI * 2);
        ctx.fill();

        // Sleek streamlined pointed inline-engine fuselage
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(14.5, 0);
        ctx.lineTo(7, -2.3);
        ctx.lineTo(-14, -1.0);
        ctx.lineTo(-14.8, 0);
        ctx.lineTo(-14, 1.0);
        ctx.lineTo(7, 2.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Long greenhouse canopy
        ctx.fillStyle = '#BAE6FD';
        ctx.beginPath();
        ctx.ellipse(-0.5, 0, 4.4, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Spinning nose propeller
        ctx.strokeStyle = 'rgba(255, 241, 242, 0.85)';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(15.2, -4.4 * (0.75 + 0.25 * Math.abs(spin)));
        ctx.lineTo(15.2, 4.4 * (0.75 + 0.25 * Math.abs(spin)));
        ctx.stroke();
        ctx.restore();

        // Label
        ctx.font = '700 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        const bLabel = `${getNationUnitFlavor(sh.ownerId, 'bomber').shortName}${TIER_ROMAN[bTier]}`;
        ctx.strokeText(bLabel, sx, y - 14);
        ctx.fillStyle = '#FECDD3';
        ctx.fillText(bLabel, sx, y - 14);
      } else {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, 10 + (1 - t) * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(sx, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(sx, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      const px = toScreenX(pt.x);
      const py = toScreenY(pt.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.6 * alpha;
        ctx.beginPath();
        ctx.arc(px, py, pt.size * screenScale, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Razor-sharp floating text labels
    for (const l of this.labels) {
      const alpha = Math.max(0, 1 - l.life / l.maxLife);
      const lx = toScreenX(l.x);
      const ly = toScreenY(l.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 12px "Zen Kaku Gothic New", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 3.2;
      ctx.strokeText(l.text, lx, ly);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, lx, ly);
      ctx.restore();
    }

    ctx.restore();

    // Nuclear detonation screen flash
    if (this.nukeFlash > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Math.min(0.85, this.nukeFlash);
      ctx.fillStyle = this.nukeFlash > 0.5 ? '#FEFCE8' : '#FDE68A';
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.state === 'TITLE_MENU') return;

    const pNation = this.nations[this.playerNationId];
    let goldRate = 0;
    let foodRate = 0;
    let troopRate = 0;
    let totalTroops = 0;
    let troopCap = 0;
    let playerProvs = 0;
    let alliedProvs = 0;

    const playerTrait = getNationTrait(this.playerNationId);
    const playerPol = normalizePolitics(pNation.politics);
    const playerPolMods = this.getNationPoliticsMods(this.playerNationId);
    const evGold = this.activeEvent?.goldMult ?? 1;
    const evFood = this.activeEvent?.foodMult ?? 1;
    const evRegen = this.activeEvent?.regenMult ?? 1;
    let hasActiveResearch = false;
    let hasLowMoraleProvince = false;
    let unsuppliedPlayerProvinces = 0;

    let initialPlayerProvCount = 0;
    for (const p of Object.values(this.provinces)) {
      if (p.ownerId === this.playerNationId) initialPlayerProvCount += 1;
    }
    const playerTierMods = this.getPowerTierMods(this.playerNationId, Math.max(1, initialPlayerProvCount));

    for (const p of Object.values(this.provinces)) {
      if (p.ownerId === this.playerNationId) {
        const moraleMult = 0.72 + (p.morale / 100) * 0.45;
        const capBonus = p.isCapital ? 1.18 : 1;
        const area = PROVINCE_MAP[p.id]?.area ?? 0;
        goldRate +=
          (1.9 + p.economyLv * 1.7) *
          moraleMult *
          capBonus *
          playerTierMods.goldFood *
          (playerTrait.goldMult ?? 1) *
          playerPolMods.goldMult *
          evGold;
        foodRate +=
          (1.6 + p.agriLv * 2.0) *
          moraleMult *
          playerTierMods.goldFood *
          (playerTrait.foodMult ?? 1) *
          playerPolMods.foodMult *
          evFood;
        if (p.supplied !== false) {
          troopRate +=
            (0.45 + p.factoryLv * 0.38) *
            moraleMult *
            capBonus *
            playerTierMods.regen *
            (playerTrait.regenMult ?? 1) *
            playerPolMods.regenMult *
            getAreaRegenMult(area) *
            evRegen;
        } else {
          unsuppliedPlayerProvinces += 1;
        }
        totalTroops += p.troops;
        troopCap += this.getProvinceCap(p);
        playerProvs += 1;
        if (p.activeResearch) hasActiveResearch = true;
        if (p.morale < 75) hasLowMoraleProvince = true;
      } else if (this.getRelation(this.playerNationId, p.ownerId).status === 'alliance') {
        alliedProvs += 1;
      }
    }
    const playerPPRate = this.getNationPPRate(this.playerNationId, playerProvs);
    const playerAtWar = this.isNationAtWar(this.playerNationId);

    const selProv = this.selectedProvinceId ? this.provinces[this.selectedProvinceId] : null;
    const selOwner = selProv ? this.nations[selProv.ownerId] : null;
    const selRel =
      selProv && selProv.ownerId !== this.playerNationId
        ? { ...this.getRelation(this.playerNationId, selProv.ownerId) }
        : null;

    const provCounts: Record<string, number> = {};
    const troopSums: Record<string, number> = {};
    for (const p of Object.values(this.provinces)) {
      provCounts[p.ownerId] = (provCounts[p.ownerId] ?? 0) + 1;
      troopSums[p.ownerId] = (troopSums[p.ownerId] ?? 0) + p.troops;
    }

    const activeNations = NATIONS.filter((n) => n.id !== this.playerNationId).map((n) => {
      const st = this.nations[n.id];
      const rel = this.getRelation(this.playerNationId, n.id);
      return {
        id: n.id,
        name: this.getNationName(n.id),
        tier: getNationTrait(n.id).tier,
        provinces: provCounts[n.id] ?? 0,
        troops: Math.round(troopSums[n.id] ?? 0),
        status: rel.status as DiplomaticStatus,
        opinion: rel.opinion,
        eliminated: st.eliminated,
        personality: n.personality,
      };
    });

    // Compute researched unit launch availability for the currently selected target
    const ownedProvs = Object.values(this.provinces).filter((p) => p.ownerId === this.playerNationId);
    const orderedOwned = [...ownedProvs].sort((a, b) => {
      const aPref = a.id === this.lastOwnedProvinceId ? 1 : 0;
      const bPref = b.id === this.lastOwnedProvinceId ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      return b.troops - a.troops;
    });

    const unitLaunchOptions: Record<
      ResearchUnitType,
      { provinceId: string; provinceName: string; tier: 1 | 2 | 3; inRange: boolean; stock: number; totalStock: number } | null
    > = {
      battleship: null,
      transportShip: null,
      fighter: null,
      transportPlane: null,
      bomber: null,
    };
    const targetIdForCheck =
      selProv && selProv.ownerId !== this.playerNationId ? selProv.id : null;
    const isSelectedAdjacentToPlayer = Boolean(
      targetIdForCheck &&
        PROVINCE_MAP[targetIdForCheck]?.neighbors.some(
          (nbId) => this.provinces[nbId]?.ownerId === this.playerNationId
        )
    );

    for (const uId of RESEARCH_UNIT_IDS) {
      let bestAny: { provinceId: string; provinceName: string; tier: 1 | 2 | 3; inRange: boolean; stock: number; totalStock: number } | null = null;
      let bestInRange: { provinceId: string; provinceName: string; tier: 1 | 2 | 3; inRange: boolean; stock: number; totalStock: number } | null = null;
      let bestStockedInRange: { provinceId: string; provinceName: string; tier: 1 | 2 | 3; inRange: boolean; stock: number; totalStock: number } | null = null;
      let totalStock = 0;
      for (const op of orderedOwned) {
        totalStock += op.stock?.[uId] ?? 0;
      }
      for (const op of orderedOwned) {
        const tier = (op.research?.[uId] ?? 0) as ResearchTier;
        if (tier < 1) continue;
        const stCount = op.stock?.[uId] ?? 0;
        const inRange = targetIdForCheck ? isUnitInRange(uId, op.id, targetIdForCheck) : true;
        const entry = {
          provinceId: op.id,
          provinceName: PROVINCE_MAP[op.id]?.name ?? op.id,
          tier: tier as 1 | 2 | 3,
          inRange,
          stock: stCount,
          totalStock,
        };
        if (!bestAny || (stCount > 0 && bestAny.stock === 0) || (stCount > 0 === (bestAny.stock > 0) && tier > bestAny.tier)) {
          bestAny = entry;
        }
        if (inRange && (!bestInRange || tier > bestInRange.tier)) bestInRange = entry;
        if (inRange && stCount >= 1 && (!bestStockedInRange || tier > bestStockedInRange.tier)) {
          bestStockedInRange = entry;
        }
      }
      unitLaunchOptions[uId] = bestStockedInRange ?? bestInRange ?? bestAny;
    }

    const researchedProvinces: HudSnapshot['researchedProvinces'] = [];
    for (const op of orderedOwned) {
      const r = normalizeResearch(op.research);
      const sk = normalizeStock(op.stock);
      const hasAny =
        r.battleship > 0 ||
        r.transportShip > 0 ||
        r.fighter > 0 ||
        r.transportPlane > 0 ||
        r.bomber > 0 ||
        Boolean(op.activeResearch) ||
        Boolean(op.activeProduction);
      if (hasAny) {
        researchedProvinces.push({
          id: op.id,
          name: PROVINCE_MAP[op.id]?.name ?? op.id,
          isCoastal: isCoastalProvince(op.id),
          research: r,
          activeResearch: op.activeResearch ? { ...op.activeResearch } : null,
          stock: sk,
          activeProduction: op.activeProduction ? { ...op.activeProduction } : null,
        });
      }
    }

    this.onHudChange({
      state: this.state,
      scenario: this.scenario,
      difficulty: this.difficulty,
      speed: this.speed,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      playerNationId: this.playerNationId,
      playerGold: Math.floor(pNation.gold),
      playerFood: Math.floor(pNation.food),
      playerGoldRate: Number(goldRate.toFixed(1)),
      playerFoodRate: Number(foodRate.toFixed(1)),
      playerTroopRate: Number(troopRate.toFixed(1)),
      playerTotalTroops: Math.round(totalTroops),
      playerTroopCap: troopCap,
      playerProvinces: playerProvs,
      totalProvinces: PROVINCES.length,
      conquestTarget: this.onlineMode ? Object.keys(this.provinces).length : this.conquestTarget,
      zoom: Number(this.targetZoom.toFixed(2)),
      playerTech: { ...pNation.tech },
      defcon: this.defcon,
      nukeThreat: Math.round(this.nukeThreat),
      nukeCost: this.getNukeCost(this.playerNationId),
      nukeLabel: SCENARIOS[this.scenario].nukeLabel,
      incomingNukeAlert: this.incomingNukeAlert,
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      alliedPing: this.alliedPing ? { ...this.alliedPing } : null,
      timelapseCount: this.timelapseFrames.length,
      selectedProvinceId: this.selectedProvinceId,
      selectedProvince: selProv
        ? {
            ...selProv,
            research: normalizeResearch(selProv.research),
            activeResearch: selProv.activeResearch ? { ...selProv.activeResearch } : null,
            stock: normalizeStock(selProv.stock),
            activeProduction: selProv.activeProduction ? { ...selProv.activeProduction } : null,
          }
        : null,
      selectedOwner: selOwner ? { ...selOwner } : null,
      selectedOwnerDisplayName: selProv ? this.getNationName(selProv.ownerId) : null,
      selectedOwnerTrait: selProv ? getNationTrait(selProv.ownerId) : null,
      selectedRelationWithPlayer: selRel,
      activeNations,
      sendRatio: this.sendRatio,
      muted: this.sound.isMuted(),
      news: this.news.slice(0, 6),
      stats: { ...this.stats },
      victoryReason: this.victoryReason,
      alliedProvinces: alliedProvs,
      saveInfo: this.saveInfo,
      saveSlots: [...this.saveSlots],
      activeSaveSlot: this.activeSaveSlot,
      lastSavedAt: this.lastSavedAt,
      meta: {
        unlockedAchievements: { ...this.meta.unlockedAchievements },
        records: [...this.meta.records],
        clearedScenarios: [...this.meta.clearedScenarios],
        unlockedAccessories: { ...this.meta.unlockedAccessories },
        equippedAccessories: { ...this.meta.equippedAccessories },
        clearedNations: [...this.meta.clearedNations],
      },
      latestAchievement: this.latestAchievement,
      latestAccessory: this.latestAccessory,
      selectedUnitType: this.selectedUnitType,
      lastOwnedProvinceId: this.lastOwnedProvinceId,
      isSelectedAdjacentToPlayer,
      unitLaunchOptions,
      researchedProvinces,
      playerPP: Math.floor(pNation.politicalPower ?? 0),
      playerPPRate: Number(playerPPRate.toFixed(1)),
      playerPolitics: {
        conscriptionLaw: playerPol.conscriptionLaw,
        economyLaw: playerPol.economyLaw,
        ministers: { ...playerPol.ministers },
        decisionCooldowns: { ...playerPol.decisionCooldowns },
        rallyTimer: playerPol.rallyTimer,
      },
      playerPoliticsMods: { ...playerPolMods },
      playerAtWar,
      hasActiveResearch,
      hasLowMoraleProvince,
      worldTension: Math.round(this.worldTension),
      playerStability: Math.round(pNation.stability ?? 70),
      playerWarSupport: Math.round(pNation.warSupport ?? 45),
      playerCompletedFocuses: [...(pNation.completedFocuses ?? [])],
      playerActiveFocus: pNation.activeFocus ? { ...pNation.activeFocus } : null,
      playerWarJustifications: (pNation.warJustifications ?? []).map((j) => ({ ...j })),
      selectedProvinceSupplied: selProv ? selProv.supplied !== false : true,
      selectedProvinceIsCoastal: selProv ? isCoastalProvince(selProv.id) : false,
      unsuppliedPlayerProvinces,
    });
  }
}
