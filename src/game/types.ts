import type {
  ActiveProvinceProduction,
  ActiveProvinceResearch,
  ProvinceResearch,
  ProvinceStock,
  ResearchTier,
  ResearchUnitType,
  UnitType,
} from './unitResearch';
import type {
  ActiveFocusState,
  FocusId,
  WarJustificationState,
} from './hoiSystems';
import type { NationPoliticsState, PoliticsModifiers } from './politics';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type ScenarioId = 'modern' | 'ww2' | 'ww1' | 'edo';

export type PowerTier = 'superpower' | 'great' | 'regional' | 'minor';

export type DiplomaticStatus = 'neutral' | 'war' | 'nap' | 'alliance';

export type AiPersonality = 'aggressive' | 'defensive' | 'merchant' | 'diplomatic';

export type CommandTab = 'domestic' | 'military' | 'research' | 'diplomacy';

export type BallMood = 'calm' | 'angry' | 'happy' | 'worried' | 'hurt';

export type BubbleIcon = 'anger' | 'sweat' | 'fire' | 'heart' | 'crown' | 'alert' | 'star' | 'skull' | 'shield';

export interface NationDef {
  id: string;
  name: string;
  region: string;
  flag: string;
  accent: string;
  personality: AiPersonality;
  playable: boolean;
}

export interface NationTrait {
  tier: PowerTier;
  title: string;
  shortDesc: string;
  goldMult?: number;
  foodMult?: number;
  regenMult?: number;
  capMult?: number;
  attackMult?: number;
  defenseMult?: number;
  speedMult?: number;
  nukeCostMult?: number;
  startTroopBonus?: number;
  startGoldBonus?: number;
  startEconLv?: number;
  startFactoryLv?: number;
  startAgriLv?: number;
  startFortLv?: number;
  hasNukeRetaliation?: boolean;
}

export interface ProvinceDef {
  id: string;
  name: string;
  startingOwner: string;
  x: number; // Logical map coordinates (1280 x 680)
  y: number;
  neighbors: string[];
  seaLinks?: string[]; // Neighbor ids connected by dashed naval routes
  polygon: Array<[number, number]>; // Relative to logical map space
}

export interface ProvinceState {
  id: string;
  ownerId: string;
  troops: number;
  economyLv: number; // 1..5 -> gold income
  agriLv: number;    // 1..5 -> food income & troop cap
  factoryLv: number; // 1..5 -> troop regen speed
  fortLv: number;    // 0..4 -> defensive reduction
  morale: number;    // 20..100 -> combat & income multiplier
  isCapital: boolean;
  hitFlash: number;
  moodTimer: number;
  lastMood: BallMood;
  captureFlash: number;
  research?: ProvinceResearch;
  activeResearch?: ActiveProvinceResearch | null;
  stock?: ProvinceStock;
  activeProduction?: ActiveProvinceProduction | null;
  supplied?: boolean;
}

export interface NationTech {
  attackLv: number;  // 1..5
  defenseLv: number; // 1..5
  speedLv: number;   // 1..5
}

export interface NationState {
  id: string;
  gold: number;
  food: number;
  politicalPower?: number;
  politics?: NationPoliticsState;
  stability?: number;
  warSupport?: number;
  completedFocuses?: FocusId[];
  activeFocus?: ActiveFocusState | null;
  warJustifications?: WarJustificationState[];
  tech: NationTech;
  eliminated: boolean;
  aiTimer: number;
}

export interface RelationState {
  status: DiplomaticStatus;
  opinion: number;    // -100..100
  napTimer: number;   // seconds remaining for Non-Aggression Pact
  warTime: number;    // seconds spent at war
  giftCooldown: number;
}

export interface MarchingSquad {
  id: number;
  ownerId: string;
  fromId: string;
  toId: string;
  troops: number;
  progress: number; // 0..1
  speed: number;    // progress per second
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  isReinforce: boolean;
  unitType?: UnitType;
  unitTier?: ResearchTier;
}

export interface ArtilleryShell {
  id: number;
  ownerId: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  targetProvinceId: string;
  progress: number;
  duration: number;
  damage: number;
  kind?: 'artillery' | 'nuke' | 'bomber';
  tier?: ResearchTier;
}

export interface SpeechBubble {
  id: number;
  provinceId: string;
  text: string;
  icon?: BubbleIcon;
  tone?: 'normal' | 'war' | 'peace' | 'panic' | 'gold';
  life: number;
  maxLife: number;
}

export interface AlliedPing {
  provinceId: string;
  mode: 'attack' | 'defend';
  createdAt: number;
  expiresAt: number;
}

export interface ActiveWorldEvent {
  id: string;
  title: string;
  desc: string;
  tone: 'good' | 'bad' | 'neutral';
  remaining: number;
  duration: number;
  goldMult?: number;
  foodMult?: number;
  regenMult?: number;
  speedMult?: number;
}

export interface TimelapseFrame {
  t: number; // elapsed seconds
  owners: Record<string, string>;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: 'trophy' | 'zap' | 'globe' | 'handshake' | 'dove' | 'nuke' | 'crown' | 'history' | 'shield' | 'coins' | 'flag' | 'target';
}

export interface VictoryRecord {
  id: string;
  date: number;
  nationId: string;
  nationName: string;
  scenario: ScenarioId;
  difficulty: Difficulty;
  elapsedSeconds: number;
  reason: 'conquest' | 'coalition';
  nukesUsed: number;
}

export type AccessoryId =
  | 'kabuto'
  | 'sunglasses'
  | 'tophat_monocle'
  | 'beret'
  | 'pickelhaube'
  | 'ushanka'
  | 'bamboo_hat'
  | 'turban'
  | 'chef_hat'
  | 'fez'
  | 'gat'
  | 'carnival'
  | 'safari_hat'
  | 'hussar_wings'
  | 'alpine_hat'
  | 'sajkaca'
  | 'viking_helmet'
  | 'montera'
  | 'tricorn'
  | 'tulip'
  | 'laurel';

export interface AccessoryDef {
  id: AccessoryId;
  name: string;
  desc: string;
  nationId: string; // Representative nation ID that unlocks it ('' for any other nation -> laurel)
}

export interface GameMetaData {
  unlockedAchievements: Record<string, number>; // id -> unlocked timestamp
  records: VictoryRecord[];
  clearedScenarios: ScenarioId[];
  unlockedAccessories: Record<string, number>; // AccessoryId -> unlocked timestamp
  equippedAccessories: Record<string, AccessoryId | 'none'>; // nationId -> equipped accessory
  clearedNations: string[]; // nationIds cleared at least once
}

export interface MapParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'smoke' | 'spark' | 'ring' | 'coin';
}

export interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface NewsEntry {
  id: number;
  text: string;
  tone: 'info' | 'war' | 'peace' | 'capture';
  time: number;
}

export interface SaveSummary {
  slot: number;
  savedAt: number;
  playerNationId: string;
  scenario: ScenarioId;
  difficulty: Difficulty;
  elapsedSeconds: number;
  playerProvinces: number;
  totalProvinces: number;
}

export interface HudSnapshot {
  state: GameState;
  scenario: ScenarioId;
  difficulty: Difficulty;
  speed: 0 | 1 | 2;
  elapsedSeconds: number;
  playerNationId: string;
  playerGold: number;
  playerFood: number;
  playerGoldRate: number;
  playerFoodRate: number;
  playerTroopRate: number;
  playerTotalTroops: number;
  playerTroopCap: number;
  playerProvinces: number;
  totalProvinces: number;
  conquestTarget: number;
  zoom: number;
  playerTech: NationTech;
  defcon: 1 | 2 | 3 | 4 | 5;
  nukeThreat: number;
  nukeCost: number;
  nukeLabel: string;
  incomingNukeAlert: string | null;
  activeEvent: ActiveWorldEvent | null;
  alliedPing: AlliedPing | null;
  timelapseCount: number;
  selectedProvinceId: string | null;
  selectedProvince: ProvinceState | null;
  selectedOwner: NationState | null;
  selectedOwnerDisplayName: string | null;
  selectedOwnerTrait: NationTrait | null;
  selectedRelationWithPlayer: RelationState | null;
  activeNations: Array<{
    id: string;
    name: string;
    tier: PowerTier;
    provinces: number;
    troops: number;
    status: DiplomaticStatus;
    opinion: number;
    eliminated: boolean;
    personality: AiPersonality;
  }>;
  sendRatio: 0.25 | 0.5 | 0.75 | 1;
  muted: boolean;
  news: NewsEntry[];
  stats: {
    captures: number;
    enemiesDefeated: number;
    alliancesFormed: number;
    nukesUsed: number;
    bestWinSeconds: number | null;
  };
  victoryReason: 'conquest' | 'coalition' | null;
  alliedProvinces: number;
  saveInfo: SaveSummary | null;
  saveSlots: Array<SaveSummary | null>;
  activeSaveSlot: number | null;
  lastSavedAt: number | null;
  meta: GameMetaData;
  latestAchievement: AchievementDef | null;
  latestAccessory: AccessoryDef | null;
  selectedUnitType: UnitType;
  lastOwnedProvinceId: string | null;
  isSelectedAdjacentToPlayer: boolean;
  playerPP: number;
  playerPPRate: number;
  playerPolitics: NationPoliticsState;
  playerPoliticsMods: PoliticsModifiers;
  playerAtWar: boolean;
  hasActiveResearch: boolean;
  hasLowMoraleProvince: boolean;
  worldTension: number;
  playerStability: number;
  playerWarSupport: number;
  playerCompletedFocuses: FocusId[];
  playerActiveFocus: ActiveFocusState | null;
  playerWarJustifications: WarJustificationState[];
  selectedProvinceSupplied: boolean;
  selectedProvinceIsCoastal: boolean;
  unsuppliedPlayerProvinces: number;
  unitLaunchOptions: Record<
    ResearchUnitType,
    { provinceId: string; provinceName: string; tier: 1 | 2 | 3; inRange: boolean; stock: number; totalStock: number } | null
  >;
  researchedProvinces: Array<{
    id: string;
    name: string;
    isCoastal: boolean;
    research: ProvinceResearch;
    activeResearch: ActiveProvinceResearch | null;
    stock: ProvinceStock;
    activeProduction: ActiveProvinceProduction | null;
  }>;
}
