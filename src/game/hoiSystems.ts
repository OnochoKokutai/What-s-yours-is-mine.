import type { ScenarioId } from './types';
import { PROVINCE_MAP } from './worldData';

export type FocusBranchId = 'industry' | 'army' | 'navyAir' | 'diplomacy';

export type FocusId =
  | 'ind_1'
  | 'ind_2'
  | 'ind_3'
  | 'arm_1'
  | 'arm_2'
  | 'arm_3'
  | 'nav_1'
  | 'nav_2'
  | 'nav_3'
  | 'dip_1'
  | 'dip_2'
  | 'dip_3';

export interface FocusDef {
  id: FocusId;
  branch: FocusBranchId;
  tier: 1 | 2 | 3;
  name: string;
  shortDesc: string;
  durationSec: number;
  ppCost: number;
  requires?: FocusId;
  goldBonus?: number;
  foodBonus?: number;
  stabilityBonus?: number;
  warSupportBonus?: number;
  mods: {
    goldMult?: number;
    foodMult?: number;
    foodUpkeepMult?: number;
    regenMult?: number;
    capMult?: number;
    attackMult?: number;
    defenseMult?: number;
    speedMult?: number;
    researchSpeedMult?: number;
    ppMult?: number;
    giftBonus?: number;
    justifySpeedMult?: number;
  };
}

export interface ActiveFocusState {
  focusId: FocusId;
  remaining: number;
  duration: number;
}

export interface WarJustificationState {
  targetId: string;
  remaining: number;
  duration: number;
  ready: boolean;
}

export interface FocusModifiers {
  goldMult: number;
  foodMult: number;
  foodUpkeepMult: number;
  regenMult: number;
  capMult: number;
  attackMult: number;
  defenseMult: number;
  speedMult: number;
  researchSpeedMult: number;
  ppMult: number;
  giftBonus: number;
  justifySpeedMult: number;
}

export const FOCUS_BRANCHES: Array<{
  id: FocusBranchId;
  label: string;
  accent: string;
  borderClass: string;
  bgActiveClass: string;
}> = [
  {
    id: 'industry',
    label: '工業',
    accent: '#FBBF24',
    borderClass: 'border-amber-400/50',
    bgActiveClass: 'bg-amber-500/20',
  },
  {
    id: 'army',
    label: '陸軍',
    accent: '#F87171',
    borderClass: 'border-rose-400/50',
    bgActiveClass: 'bg-rose-500/20',
  },
  {
    id: 'navyAir',
    label: '海空',
    accent: '#38BDF8',
    borderClass: 'border-sky-400/50',
    bgActiveClass: 'bg-sky-500/20',
  },
  {
    id: 'diplomacy',
    label: '外交',
    accent: '#34D399',
    borderClass: 'border-emerald-400/50',
    bgActiveClass: 'bg-emerald-500/20',
  },
];

export const FOCUS_DEFS: FocusDef[] = [
  // 工業ルート
  {
    id: 'ind_1',
    branch: 'industry',
    tier: 1,
    name: '公共事業拡張',
    shortDesc: '税収+12% · 食料+10%',
    durationSec: 18,
    ppCost: 20,
    mods: { goldMult: 1.12, foodMult: 1.1 },
  },
  {
    id: 'ind_2',
    branch: 'industry',
    tier: 2,
    name: '軍需工業化',
    shortDesc: '増兵+15% · 資金+180',
    durationSec: 22,
    ppCost: 30,
    requires: 'ind_1',
    goldBonus: 180,
    mods: { regenMult: 1.15 },
  },
  {
    id: 'ind_3',
    branch: 'industry',
    tier: 3,
    name: '経済大国化',
    shortDesc: '税+18% · 上限+12% · 安定+10',
    durationSec: 26,
    ppCost: 40,
    requires: 'ind_2',
    stabilityBonus: 10,
    mods: { goldMult: 1.18, capMult: 1.12 },
  },

  // 陸軍ルート
  {
    id: 'arm_1',
    branch: 'army',
    tier: 1,
    name: '軍制改革',
    shortDesc: '攻撃+8% · 協力+8',
    durationSec: 18,
    ppCost: 20,
    warSupportBonus: 8,
    mods: { attackMult: 1.08 },
  },
  {
    id: 'arm_2',
    branch: 'army',
    tier: 2,
    name: '兵站近代化',
    shortDesc: '速度+12% · 食料消費-15%',
    durationSec: 22,
    ppCost: 30,
    requires: 'arm_1',
    mods: { speedMult: 1.12, foodUpkeepMult: 0.85 },
  },
  {
    id: 'arm_3',
    branch: 'army',
    tier: 3,
    name: '精鋭師団編成',
    shortDesc: '攻撃+12% · 防衛+10%',
    durationSec: 26,
    ppCost: 40,
    requires: 'arm_2',
    mods: { attackMult: 1.12, defenseMult: 1.1 },
  },

  // 海空ルート
  {
    id: 'nav_1',
    branch: 'navyAir',
    tier: 1,
    name: '造船・航空廠',
    shortDesc: '研究速度+20%',
    durationSec: 18,
    ppCost: 20,
    mods: { researchSpeedMult: 1.2 },
  },
  {
    id: 'nav_2',
    branch: 'navyAir',
    tier: 2,
    name: '主力機・艦艇量産',
    shortDesc: '研究+15% · 攻+6% · 資金+120',
    durationSec: 22,
    ppCost: 30,
    requires: 'nav_1',
    goldBonus: 120,
    mods: { researchSpeedMult: 1.15, attackMult: 1.06 },
  },
  {
    id: 'nav_3',
    branch: 'navyAir',
    tier: 3,
    name: '機動部隊構想',
    shortDesc: '研究+25% · 攻+8% · 協力+10',
    durationSec: 26,
    ppCost: 40,
    requires: 'nav_2',
    warSupportBonus: 10,
    mods: { researchSpeedMult: 1.25, attackMult: 1.08 },
  },

  // 外交ルート
  {
    id: 'dip_1',
    branch: 'diplomacy',
    tier: 1,
    name: '外交使節団',
    shortDesc: '政治力+25% · 親善+10',
    durationSec: 18,
    ppCost: 20,
    mods: { ppMult: 1.25, giftBonus: 10 },
  },
  {
    id: 'dip_2',
    branch: 'diplomacy',
    tier: 2,
    name: '陣営連携強化',
    shortDesc: '親善+12 · 安定+6 · 協力+6',
    durationSec: 22,
    ppCost: 30,
    requires: 'dip_1',
    stabilityBonus: 6,
    warSupportBonus: 6,
    mods: { giftBonus: 12 },
  },
  {
    id: 'dip_3',
    branch: 'diplomacy',
    tier: 3,
    name: '国際主導権',
    shortDesc: 'PP+30% · 正当化速度+45%',
    durationSec: 26,
    ppCost: 40,
    requires: 'dip_2',
    mods: { ppMult: 1.3, justifySpeedMult: 1.45 },
  },
];

export const FOCUS_MAP: Record<FocusId, FocusDef> = Object.fromEntries(
  FOCUS_DEFS.map((f) => [f.id, f])
) as Record<FocusId, FocusDef>;

export const FOCUS_ORDER: FocusId[] = FOCUS_DEFS.map((f) => f.id);

export function isFocusId(v: string | undefined | null): v is FocusId {
  return Boolean(v && v in FOCUS_MAP);
}

export function computeFocusModifiers(completed: FocusId[] | undefined): FocusModifiers {
  const m: FocusModifiers = {
    goldMult: 1,
    foodMult: 1,
    foodUpkeepMult: 1,
    regenMult: 1,
    capMult: 1,
    attackMult: 1,
    defenseMult: 1,
    speedMult: 1,
    researchSpeedMult: 1,
    ppMult: 1,
    giftBonus: 0,
    justifySpeedMult: 1,
  };
  if (!completed || completed.length === 0) return m;
  for (const id of completed) {
    const f = FOCUS_MAP[id];
    if (!f) continue;
    const p = f.mods;
    if (p.goldMult) m.goldMult *= p.goldMult;
    if (p.foodMult) m.foodMult *= p.foodMult;
    if (p.foodUpkeepMult) m.foodUpkeepMult *= p.foodUpkeepMult;
    if (p.regenMult) m.regenMult *= p.regenMult;
    if (p.capMult) m.capMult *= p.capMult;
    if (p.attackMult) m.attackMult *= p.attackMult;
    if (p.defenseMult) m.defenseMult *= p.defenseMult;
    if (p.speedMult) m.speedMult *= p.speedMult;
    if (p.researchSpeedMult) m.researchSpeedMult *= p.researchSpeedMult;
    if (p.ppMult) m.ppMult *= p.ppMult;
    if (p.giftBonus) m.giftBonus += p.giftBonus;
    if (p.justifySpeedMult) m.justifySpeedMult *= p.justifySpeedMult;
  }
  return m;
}

export function getInitialWorldTension(scenario: ScenarioId): number {
  switch (scenario) {
    case 'ww2':
      return 38;
    case 'ww1':
      return 26;
    case 'modern':
      return 12;
    case 'edo':
      return 8;
  }
}

export function getInitialStability(isMajor: boolean): number {
  return isMajor ? 74 : 70;
}

export function getInitialWarSupport(scenario: ScenarioId, isMajor: boolean): number {
  const base = scenario === 'ww2' ? 56 : scenario === 'ww1' ? 50 : 42;
  return isMajor ? base + 4 : base;
}

export const JUSTIFY_BASE_SEC = 18;
export const JUSTIFY_PP_COST = 25;
export const TENSION_FREE_WAR_THRESHOLD = 85;

export function computeJustifyDuration(worldTension: number, justifySpeedMult: number): number {
  const tensionFactor = 1 - Math.min(0.45, (worldTension / 100) * 0.45);
  return Math.max(6, Math.round((JUSTIFY_BASE_SEC * tensionFactor) / Math.max(0.5, justifySpeedMult)));
}

export function getStabilityGoldMult(stability: number): number {
  return 0.78 + (Math.max(0, Math.min(100, stability)) / 100) * 0.42;
}

export function getStabilityPPMult(stability: number): number {
  return 0.8 + (Math.max(0, Math.min(100, stability)) / 100) * 0.35;
}

export function getWarSupportRegenMult(warSupport: number): number {
  return 0.8 + (Math.max(0, Math.min(100, warSupport)) / 100) * 0.4;
}

export function getWarSupportAttackMult(warSupport: number): number {
  return 0.9 + (Math.max(0, Math.min(100, warSupport)) / 100) * 0.22;
}

export function packFocusState(
  completed: FocusId[] | undefined,
  active: ActiveFocusState | null | undefined
): string {
  let mask = 0;
  if (completed) {
    for (const id of completed) {
      const idx = FOCUS_ORDER.indexOf(id);
      if (idx >= 0) mask |= 1 << idx;
    }
  }
  const actStr = active
    ? `${FOCUS_ORDER.indexOf(active.focusId)}:${Math.max(0, Math.round(active.remaining))}:${Math.round(active.duration)}`
    : '';
  if (mask === 0 && !actStr) return '';
  return actStr ? `${mask}|${actStr}` : `${mask}`;
}

export function unpackFocusState(raw: unknown): {
  completed: FocusId[];
  active: ActiveFocusState | null;
} {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { completed: [], active: null };
  }
  const [maskPart, actPart] = raw.split('|');
  const mask = Math.floor(Number(maskPart) || 0);
  const completed: FocusId[] = [];
  for (let i = 0; i < FOCUS_ORDER.length; i++) {
    if ((mask & (1 << i)) !== 0) completed.push(FOCUS_ORDER[i]);
  }
  let active: ActiveFocusState | null = null;
  if (actPart) {
    const [idxStr, remStr, durStr] = actPart.split(':');
    const idx = Math.floor(Number(idxStr) ?? -1);
    const focusId = FOCUS_ORDER[idx];
    if (focusId) {
      const dur = Math.max(1, Number(durStr) || FOCUS_MAP[focusId].durationSec);
      const rem = Math.max(0, Number(remStr) || 0);
      active = { focusId, remaining: rem, duration: dur };
    }
  }
  return { completed, active };
}

export function packJustifications(list: WarJustificationState[] | undefined): string {
  if (!list || list.length === 0) return '';
  return list
    .slice(0, 6)
    .map((j) => `${j.targetId}:${j.ready ? 'r' : Math.max(0, Math.round(j.remaining))}:${Math.round(j.duration)}`)
    .join(',');
}

export function unpackJustifications(raw: unknown): WarJustificationState[] {
  if (typeof raw !== 'string' || raw.length === 0) return [];
  const out: WarJustificationState[] = [];
  for (const part of raw.split(',')) {
    const [targetId, remStr, durStr] = part.split(':');
    if (!targetId) continue;
    const ready = remStr === 'r';
    const dur = Math.max(1, Number(durStr) || JUSTIFY_BASE_SEC);
    const remaining = ready ? 0 : Math.max(0, Number(remStr) || 0);
    out.push({ targetId, remaining, duration: dur, ready });
  }
  return out;
}

/**
 * Compute supply connectivity for every province.
 * A province is supplied if it can reach its owner's capital (or largest owned province)
 * through provinces owned by the same nation OR its allies, via land neighbors or seaLinks.
 * Nations with <= 1 province are always considered supplied at their capital/home.
 */
export function computeSupplyMap(
  provinces: Record<string, { ownerId: string; isCapital: boolean; troops: number }>,
  areAllied: (a: string, b: string) => boolean
): Record<string, boolean> {
  const byOwner = new Map<string, string[]>();
  const capitalByOwner = new Map<string, string>();

  for (const [id, p] of Object.entries(provinces)) {
    let list = byOwner.get(p.ownerId);
    if (!list) {
      list = [];
      byOwner.set(p.ownerId, list);
    }
    list.push(id);
    if (p.isCapital && !capitalByOwner.has(p.ownerId)) {
      capitalByOwner.set(p.ownerId, id);
    }
  }

  const supplied: Record<string, boolean> = {};
  for (const [ownerId, ownedIds] of byOwner.entries()) {
    if (ownedIds.length === 0) continue;
    if (ownedIds.length === 1) {
      supplied[ownedIds[0]] = true;
      continue;
    }

    let hubId = capitalByOwner.get(ownerId);
    if (!hubId) {
      hubId = ownedIds[0];
      let bestTroops = provinces[hubId]?.troops ?? 0;
      for (const id of ownedIds) {
        const t = provinces[id]?.troops ?? 0;
        if (t > bestTroops) {
          bestTroops = t;
          hubId = id;
        }
      }
    }

    // BFS across friendly (own or allied) provinces via land neighbors & seaLinks
    const visited = new Set<string>([hubId]);
    const queue: string[] = [hubId];
    while (queue.length > 0) {
      const curId = queue.shift()!;
      const def = PROVINCE_MAP[curId];
      if (!def) continue;
      const links = def.seaLinks ? def.neighbors.concat(def.seaLinks) : def.neighbors;
      for (const nbId of links) {
        if (visited.has(nbId)) continue;
        const nbProv = provinces[nbId];
        if (!nbProv) continue;
        if (nbProv.ownerId === ownerId || areAllied(ownerId, nbProv.ownerId)) {
          visited.add(nbId);
          queue.push(nbId);
        }
      }
    }

    for (const id of ownedIds) {
      supplied[id] = visited.has(id);
    }
  }
  return supplied;
}
