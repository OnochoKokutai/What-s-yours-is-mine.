import { getNationUnitFlavor } from './nationFlavor';
import { PROVINCE_MAP } from './worldData';

export type ResearchUnitType =
  | 'battleship'
  | 'transportShip'
  | 'fighter'
  | 'transportPlane'
  | 'bomber';

export type UnitType = 'infantry' | ResearchUnitType;

export type ResearchTier = 0 | 1 | 2 | 3;

export interface ProvinceResearch {
  battleship: ResearchTier;
  transportShip: ResearchTier;
  fighter: ResearchTier;
  transportPlane: ResearchTier;
  bomber: ResearchTier;
}

export interface ActiveProvinceResearch {
  unit: ResearchUnitType;
  targetTier: 1 | 2 | 3;
  remaining: number;
  duration: number;
}

export interface ProvinceStock {
  battleship: number;
  transportShip: number;
  fighter: number;
  transportPlane: number;
  bomber: number;
}

export interface ActiveProvinceProduction {
  unit: ResearchUnitType;
  tier: 1 | 2 | 3;
  remaining: number;
  duration: number;
}

export interface ProductionCostSpec {
  goldCost: number;
  foodCost: number;
  durationSec: number;
}

export interface UnitTierSpec {
  goldCost: number;
  foodCost: number;
  durationSec: number;
  maxTroops: number;
  attackMult: number;
  speedMult: number;
}

export interface BomberSortieSpec {
  sortieGold: number;
  damage: number;
  moraleDrop: number;
  durationMult: number;
}

export interface ResearchUnitDef {
  id: ResearchUnitType;
  name: string;
  shortName: string;
  category: 'combat' | 'transport' | 'bomber';
  domain: 'sea' | 'air';
  rangePx: number; // Infinity = global
  rangeLabel: string;
  desc: string;
  accent: string;
  tiers: Record<1 | 2 | 3, UnitTierSpec>;
}

export const RESEARCH_UNIT_IDS: ResearchUnitType[] = [
  'battleship',
  'transportShip',
  'fighter',
  'transportPlane',
  'bomber',
];

export const TIER_ROMAN: Record<ResearchTier, string> = {
  0: '未',
  1: 'Ⅰ',
  2: 'Ⅱ',
  3: 'Ⅲ',
};

export const UNIT_SHORT_CODE: Record<UnitType, string> = {
  infantry: '',
  battleship: 'b',
  transportShip: 's',
  fighter: 'f',
  transportPlane: 'p',
  bomber: 'm',
};

export const UNIT_FROM_CODE: Record<string, UnitType> = {
  b: 'battleship',
  s: 'transportShip',
  f: 'fighter',
  p: 'transportPlane',
  m: 'bomber',
};

export const BOMBER_SORTIE_SPECS: Record<1 | 2 | 3, BomberSortieSpec> = {
  1: { sortieGold: 220, damage: 22, moraleDrop: 12, durationMult: 1.0 },
  2: { sortieGold: 310, damage: 38, moraleDrop: 18, durationMult: 0.9 },
  3: { sortieGold: 420, damage: 60, moraleDrop: 26, durationMult: 0.8 },
};

// Hefty per-unit build costs & build times (1 ship or 1 aircraft per build)
export const PRODUCTION_SPECS: Record<ResearchUnitType, Record<1 | 2 | 3, ProductionCostSpec>> = {
  battleship: {
    1: { goldCost: 260, foodCost: 45, durationSec: 10 },
    2: { goldCost: 420, foodCost: 70, durationSec: 13 },
    3: { goldCost: 650, foodCost: 105, durationSec: 16 },
  },
  transportShip: {
    1: { goldCost: 160, foodCost: 30, durationSec: 7 },
    2: { goldCost: 270, foodCost: 50, durationSec: 9 },
    3: { goldCost: 410, foodCost: 75, durationSec: 12 },
  },
  fighter: {
    1: { goldCost: 240, foodCost: 35, durationSec: 8 },
    2: { goldCost: 390, foodCost: 60, durationSec: 11 },
    3: { goldCost: 580, foodCost: 90, durationSec: 14 },
  },
  transportPlane: {
    1: { goldCost: 190, foodCost: 30, durationSec: 7 },
    2: { goldCost: 310, foodCost: 50, durationSec: 9 },
    3: { goldCost: 460, foodCost: 75, durationSec: 12 },
  },
  bomber: {
    1: { goldCost: 280, foodCost: 40, durationSec: 9 },
    2: { goldCost: 440, foodCost: 65, durationSec: 12 },
    3: { goldCost: 660, foodCost: 100, durationSec: 15 },
  },
};

export function isNavalUnit(unit: UnitType): boolean {
  return unit === 'battleship' || unit === 'transportShip';
}

export function getUnitCounterLabel(unit: ResearchUnitType): string {
  return isNavalUnit(unit) ? '隻' : '機';
}

export const UNIT_RESEARCH_DEFS: Record<ResearchUnitType, ResearchUnitDef> = {
  battleship: {
    id: 'battleship',
    name: '戦艦 大和',
    shortName: '大和',
    category: 'combat',
    domain: 'sea',
    rangePx: 450,
    rangeLabel: '隣接・航路・中長距離',
    desc: '46cm主砲を備えた超弩級戦艦「大和」。隣接国や海越えの敵国へ圧倒的火力で強襲します。',
    accent: '#38BDF8',
    tiers: {
      1: { goldCost: 110, foodCost: 30, durationSec: 8, maxTroops: 35, attackMult: 1.45, speedMult: 0.62 },
      2: { goldCost: 220, foodCost: 60, durationSec: 14, maxTroops: 65, attackMult: 1.9, speedMult: 0.72 },
      3: { goldCost: 380, foodCost: 100, durationSec: 22, maxTroops: 110, attackMult: 2.5, speedMult: 0.85 },
    },
  },
  transportShip: {
    id: 'transportShip',
    name: '戦時標準船',
    shortName: '標準船',
    category: 'transport',
    domain: 'sea',
    rangePx: 520,
    rangeLabel: '隣接・航路・中長距離',
    desc: '大量生産された戦時標準型貨物船。同盟国へ多くの援軍と物資を海上輸送します。',
    accent: '#34D399',
    tiers: {
      1: { goldCost: 80, foodCost: 20, durationSec: 7, maxTroops: 25, attackMult: 1.0, speedMult: 0.58 },
      2: { goldCost: 160, foodCost: 45, durationSec: 12, maxTroops: 55, attackMult: 1.05, speedMult: 0.68 },
      3: { goldCost: 280, foodCost: 80, durationSec: 18, maxTroops: 100, attackMult: 1.15, speedMult: 0.8 },
    },
  },
  fighter: {
    id: 'fighter',
    name: '零式艦上戦闘機',
    shortName: '零戦',
    category: 'combat',
    domain: 'air',
    rangePx: Infinity,
    rangeLabel: '全マップ射程',
    desc: '軽快な航続力を持つ零戦。海や国境を越えて世界中の敵国へ強襲できます。',
    accent: '#F59E0B',
    tiers: {
      1: { goldCost: 130, foodCost: 25, durationSec: 9, maxTroops: 20, attackMult: 1.35, speedMult: 1.18 },
      2: { goldCost: 250, foodCost: 55, durationSec: 15, maxTroops: 40, attackMult: 1.75, speedMult: 1.32 },
      3: { goldCost: 420, foodCost: 95, durationSec: 24, maxTroops: 75, attackMult: 2.3, speedMult: 1.48 },
    },
  },
  transportPlane: {
    id: 'transportPlane',
    name: '零式輸送機',
    shortName: '零式輸',
    category: 'transport',
    domain: 'air',
    rangePx: Infinity,
    rangeLabel: '全マップ射程',
    desc: '双発の零式輸送機（L2D）。世界中のどの同盟国へも迅速に援軍を空輸できます。',
    accent: '#A78BFA',
    tiers: {
      1: { goldCost: 100, foodCost: 25, durationSec: 8, maxTroops: 20, attackMult: 1.0, speedMult: 1.05 },
      2: { goldCost: 195, foodCost: 50, durationSec: 13, maxTroops: 45, attackMult: 1.05, speedMult: 1.18 },
      3: { goldCost: 330, foodCost: 85, durationSec: 20, maxTroops: 85, attackMult: 1.15, speedMult: 1.32 },
    },
  },
  bomber: {
    id: 'bomber',
    name: '彗星六五型',
    shortName: '彗星六五型',
    category: 'bomber',
    domain: 'air',
    rangePx: Infinity,
    rangeLabel: '全マップ射程（遠距離爆撃）',
    desc: '遠方の敵国へ急降下爆撃する「彗星六五型」。先制砲撃が届かない遠距離へ大打撃を与えます。',
    accent: '#FB7185',
    tiers: {
      1: { goldCost: 140, foodCost: 30, durationSec: 10, maxTroops: 0, attackMult: 1.0, speedMult: 1.1 },
      2: { goldCost: 270, foodCost: 65, durationSec: 16, maxTroops: 0, attackMult: 1.0, speedMult: 1.22 },
      3: { goldCost: 450, foodCost: 110, durationSec: 25, maxTroops: 0, attackMult: 1.0, speedMult: 1.35 },
    },
  },
};

export function createEmptyResearch(): ProvinceResearch {
  return {
    battleship: 0,
    transportShip: 0,
    fighter: 0,
    transportPlane: 0,
    bomber: 0,
  };
}

export function createEmptyStock(): ProvinceStock {
  return {
    battleship: 0,
    transportShip: 0,
    fighter: 0,
    transportPlane: 0,
    bomber: 0,
  };
}

export function normalizeStock(raw: Partial<ProvinceStock> | undefined | null): ProvinceStock {
  const clamp = (v: unknown): number => Math.max(0, Math.min(99, Math.floor(Number(v) || 0)));
  return {
    battleship: clamp(raw?.battleship),
    transportShip: clamp(raw?.transportShip),
    fighter: clamp(raw?.fighter),
    transportPlane: clamp(raw?.transportPlane),
    bomber: clamp(raw?.bomber),
  };
}

export function packStock(s: ProvinceStock | undefined): string {
  if (!s) return '';
  const vals = [
    Math.max(0, Math.min(99, Math.floor(s.battleship || 0))),
    Math.max(0, Math.min(99, Math.floor(s.transportShip || 0))),
    Math.max(0, Math.min(99, Math.floor(s.fighter || 0))),
    Math.max(0, Math.min(99, Math.floor(s.transportPlane || 0))),
    Math.max(0, Math.min(99, Math.floor(s.bomber || 0))),
  ];
  if (vals.every((v) => v === 0)) return '';
  return vals.join(',');
}

export function unpackStock(raw: unknown): ProvinceStock {
  if (typeof raw !== 'string' || !raw) return createEmptyStock();
  const parts = raw.split(',');
  const num = (i: number) => Math.max(0, Math.min(99, Math.floor(Number(parts[i]) || 0)));
  return {
    battleship: num(0),
    transportShip: num(1),
    fighter: num(2),
    transportPlane: num(3),
    bomber: num(4),
  };
}

export function packActiveProduction(p: ActiveProvinceProduction | null | undefined): string {
  if (!p) return '';
  const code = UNIT_SHORT_CODE[p.unit];
  if (!code) return '';
  return `${code}${p.tier}:${Math.max(0, Math.round(p.remaining * 10) / 10)}:${Math.round(p.duration)}`;
}

export function unpackActiveProduction(raw: unknown): ActiveProvinceProduction | null {
  if (typeof raw !== 'string' || raw.length < 4) return null;
  const code = raw[0];
  const unit = UNIT_FROM_CODE[code];
  if (!isResearchUnitType(unit)) return null;
  const rest = raw.slice(1).split(':');
  const tierNum = Math.floor(Number(rest[0]) || 0);
  if (tierNum < 1 || tierNum > 3) return null;
  const remaining = Math.max(0, Number(rest[1]) || 0);
  const duration = Math.max(1, Number(rest[2]) || PRODUCTION_SPECS[unit][tierNum as 1 | 2 | 3].durationSec);
  return {
    unit,
    tier: tierNum as 1 | 2 | 3,
    remaining,
    duration,
  };
}

export function normalizeResearch(raw: Partial<ProvinceResearch> | undefined | null): ProvinceResearch {
  const clamp = (v: unknown): ResearchTier => {
    const n = Math.floor(Number(v) || 0);
    if (n >= 3) return 3;
    if (n === 2) return 2;
    if (n === 1) return 1;
    return 0;
  };
  return {
    battleship: clamp(raw?.battleship),
    transportShip: clamp(raw?.transportShip),
    fighter: clamp(raw?.fighter),
    transportPlane: clamp(raw?.transportPlane),
    bomber: clamp(raw?.bomber),
  };
}

export function isResearchUnitType(val: string | undefined | null): val is ResearchUnitType {
  return (
    val === 'battleship' ||
    val === 'transportShip' ||
    val === 'fighter' ||
    val === 'transportPlane' ||
    val === 'bomber'
  );
}

export function isUnitType(val: string | undefined | null): val is UnitType {
  return val === 'infantry' || isResearchUnitType(val);
}

export function isCombatUnit(unit: UnitType): boolean {
  return unit === 'infantry' || unit === 'battleship' || unit === 'fighter';
}

export function isTransportUnit(unit: UnitType): boolean {
  return unit === 'transportShip' || unit === 'transportPlane';
}

export function getUnitDisplayName(
  unit: UnitType,
  tier: ResearchTier = 0,
  nationId?: string | null
): string {
  if (unit === 'infantry') return '歩兵';
  const def = UNIT_RESEARCH_DEFS[unit];
  const short = nationId ? getNationUnitFlavor(nationId, unit).shortName : def.shortName;
  return tier > 0 ? `${short} ${TIER_ROMAN[tier]}` : short;
}

export function getUnitStats(
  unit: UnitType,
  tier: ResearchTier
): { maxTroops: number; attackMult: number; speedMult: number } {
  if (unit === 'infantry' || tier === 0) {
    return { maxTroops: Infinity, attackMult: 1, speedMult: 1 };
  }
  const spec = UNIT_RESEARCH_DEFS[unit].tiers[tier];
  return {
    maxTroops: spec.maxTroops,
    attackMult: spec.attackMult,
    speedMult: spec.speedMult,
  };
}

export function packResearch(r: ProvinceResearch | undefined): number {
  if (!r) return 0;
  return (
    (r.battleship & 3) |
    ((r.transportShip & 3) << 2) |
    ((r.fighter & 3) << 4) |
    ((r.transportPlane & 3) << 6) |
    ((r.bomber & 3) << 8)
  );
}

export function unpackResearch(packed: unknown): ProvinceResearch {
  const n = Math.floor(Number(packed) || 0);
  return {
    battleship: (n & 3) as ResearchTier,
    transportShip: ((n >> 2) & 3) as ResearchTier,
    fighter: ((n >> 4) & 3) as ResearchTier,
    transportPlane: ((n >> 6) & 3) as ResearchTier,
    bomber: ((n >> 8) & 3) as ResearchTier,
  };
}

export function packActiveResearch(a: ActiveProvinceResearch | null | undefined): string {
  if (!a) return '';
  const code = UNIT_SHORT_CODE[a.unit];
  if (!code) return '';
  return `${code}${a.targetTier}:${Math.max(0, Math.round(a.remaining * 10) / 10)}:${Math.round(a.duration)}`;
}

export function unpackActiveResearch(raw: unknown): ActiveProvinceResearch | null {
  if (typeof raw !== 'string' || raw.length < 4) return null;
  const code = raw[0];
  const unit = UNIT_FROM_CODE[code];
  if (!isResearchUnitType(unit)) return null;
  const rest = raw.slice(1).split(':');
  const tierNum = Math.floor(Number(rest[0]) || 0);
  if (tierNum < 1 || tierNum > 3) return null;
  const remaining = Math.max(0, Number(rest[1]) || 0);
  const duration = Math.max(1, Number(rest[2]) || UNIT_RESEARCH_DEFS[unit].tiers[tierNum as 1 | 2 | 3].durationSec);
  return {
    unit,
    targetTier: tierNum as 1 | 2 | 3,
    remaining,
    duration,
  };
}

export function isUnitInRange(unit: UnitType, fromId: string, toId: string): boolean {
  if (fromId === toId) return false;
  const src = PROVINCE_MAP[fromId];
  const dst = PROVINCE_MAP[toId];
  if (!src || !dst) return false;
  if (unit === 'infantry') {
    return src.neighbors.includes(toId);
  }
  const def = UNIT_RESEARCH_DEFS[unit];
  if (!Number.isFinite(def.rangePx)) return true; // air units: global range
  if (src.neighbors.includes(toId) || src.seaLinks?.includes(toId)) return true;
  const dist = Math.hypot(dst.x - src.x, dst.y - src.y);
  return dist <= def.rangePx;
}

export function pickBestTransportForRoute(
  research: ProvinceResearch | undefined,
  fromId: string,
  toId: string,
  preferred?: UnitType,
  stock?: ProvinceStock | null
): { unit: 'transportShip' | 'transportPlane'; tier: 1 | 2 | 3 } | null {
  if (!research) return null;
  const hasStock = (u: 'transportShip' | 'transportPlane') =>
    stock === undefined || stock === null ? true : (stock[u] ?? 0) >= 1;
  if (
    preferred === 'transportShip' ||
    preferred === 'transportPlane'
  ) {
    if (research[preferred] >= 1 && hasStock(preferred) && isUnitInRange(preferred, fromId, toId)) {
      return {
        unit: preferred,
        tier: research[preferred] as 1 | 2 | 3,
      };
    }
  }
  const candidates: Array<{ unit: 'transportShip' | 'transportPlane'; tier: 1 | 2 | 3; cap: number }> = [];
  if (research.transportShip >= 1 && hasStock('transportShip') && isUnitInRange('transportShip', fromId, toId)) {
    const t = research.transportShip as 1 | 2 | 3;
    candidates.push({
      unit: 'transportShip',
      tier: t,
      cap: UNIT_RESEARCH_DEFS.transportShip.tiers[t].maxTroops,
    });
  }
  if (research.transportPlane >= 1 && hasStock('transportPlane') && isUnitInRange('transportPlane', fromId, toId)) {
    const t = research.transportPlane as 1 | 2 | 3;
    candidates.push({
      unit: 'transportPlane',
      tier: t,
      cap: UNIT_RESEARCH_DEFS.transportPlane.tiers[t].maxTroops,
    });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.cap - a.cap);
  return { unit: candidates[0].unit, tier: candidates[0].tier };
}
