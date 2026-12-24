export type ConscriptionLawId = 'volunteer' | 'limited' | 'extensive' | 'all_adults';

export type EconomyLawId = 'civilian' | 'early_mob' | 'war_economy' | 'total_mob';

export type MinisterSlot = 'advisor' | 'military' | 'concern';

export type MinisterId =
  | 'diplomat'
  | 'finance_minister'
  | 'propaganda'
  | 'army_chief'
  | 'defense_minister'
  | 'logistics_chief'
  | 'heavy_industry'
  | 'naval_bureau'
  | 'agri_corp';

export type DecisionId =
  | 'war_bonds'
  | 'emergency_conscription'
  | 'relief_act'
  | 'research_grant'
  | 'food_import'
  | 'national_rally';

export interface NationPoliticsState {
  conscriptionLaw: ConscriptionLawId;
  economyLaw: EconomyLawId;
  ministers: {
    advisor: MinisterId | null;
    military: MinisterId | null;
    concern: MinisterId | null;
  };
  decisionCooldowns: Record<string, number>;
  rallyTimer: number; // seconds remaining for national_rally buff
}

export interface PoliticsModifiers {
  ppMult: number;
  goldMult: number;
  foodMult: number;
  foodUpkeepMult: number;
  regenMult: number;
  capMult: number;
  attackMult: number;
  defenseMult: number;
  speedMult: number;
  researchSpeedMult: number;
  moraleRegenMult: number;
  giftBonus: number;
}

export interface ConscriptionLawDef {
  id: ConscriptionLawId;
  name: string;
  cost: number;
  shortDesc: string;
  mods: Partial<Omit<PoliticsModifiers, 'giftBonus'>>;
}

export interface EconomyLawDef {
  id: EconomyLawId;
  name: string;
  cost: number;
  requiresWar?: boolean;
  shortDesc: string;
  mods: Partial<Omit<PoliticsModifiers, 'giftBonus'>>;
}

export interface MinisterDef {
  id: MinisterId;
  slot: MinisterSlot;
  name: string;
  cost: number;
  shortDesc: string;
  mods: Partial<PoliticsModifiers>;
}

export interface DecisionDef {
  id: DecisionId;
  name: string;
  ppCost: number;
  goldCost?: number;
  cooldownSec: number;
  requiresWar?: boolean;
  requiresActiveResearch?: boolean;
  requiresLowMorale?: boolean;
  requiresLowFood?: boolean;
  desc: string;
  effectBadge: string;
}

export const CONSCRIPTION_LAWS: ConscriptionLawDef[] = [
  {
    id: 'volunteer',
    name: '志願兵制',
    cost: 0,
    shortDesc: '経済+5% · 士気回復+10%',
    mods: { goldMult: 1.05, moraleRegenMult: 1.1 },
  },
  {
    id: 'limited',
    name: '制限徴兵',
    cost: 60,
    shortDesc: '増兵+22% · 上限+12% · 経済-2%',
    mods: { regenMult: 1.22, capMult: 1.12, goldMult: 0.98 },
  },
  {
    id: 'extensive',
    name: '広域徴兵',
    cost: 120,
    shortDesc: '増兵+48% · 上限+28% · 経済-8%',
    mods: { regenMult: 1.48, capMult: 1.28, moraleRegenMult: 0.9, goldMult: 0.92 },
  },
  {
    id: 'all_adults',
    name: '総動員徴兵',
    cost: 200,
    shortDesc: '増兵+80% · 上限+48% · 経済-16%',
    mods: { regenMult: 1.8, capMult: 1.48, moraleRegenMult: 0.8, goldMult: 0.84 },
  },
];

export const ECONOMY_LAWS: EconomyLawDef[] = [
  {
    id: 'civilian',
    name: '平時経済',
    cost: 0,
    shortDesc: '税収+10% · 食料+12% · 増兵-5%',
    mods: { goldMult: 1.1, foodMult: 1.12, regenMult: 0.95 },
  },
  {
    id: 'early_mob',
    name: '早期動員',
    cost: 70,
    shortDesc: '税収+16% · 増兵+6% · 研究+10%',
    mods: { goldMult: 1.16, foodMult: 1.04, regenMult: 1.06, researchSpeedMult: 1.1 },
  },
  {
    id: 'war_economy',
    name: '戦時経済',
    cost: 140,
    shortDesc: '税収+28% · 増兵+18% · 攻撃+8% · 研究+20%',
    mods: {
      goldMult: 1.28,
      foodMult: 0.96,
      regenMult: 1.18,
      attackMult: 1.08,
      researchSpeedMult: 1.2,
    },
  },
  {
    id: 'total_mob',
    name: '総力戦体制',
    cost: 230,
    requiresWar: true,
    shortDesc: '交戦中限定 · 税+40% · 増兵+32% · 攻+14% · 防+10% · 研+35%',
    mods: {
      goldMult: 1.4,
      foodMult: 0.88,
      regenMult: 1.32,
      attackMult: 1.14,
      defenseMult: 1.1,
      researchSpeedMult: 1.35,
    },
  },
];

export const MINISTER_SLOT_LABELS: Record<MinisterSlot, string> = {
  advisor: '政治顧問',
  military: '軍部閣僚',
  concern: '企業・設計局',
};

export const MINISTERS: MinisterDef[] = [
  {
    id: 'diplomat',
    slot: 'advisor',
    name: '熟練外交官',
    cost: 80,
    shortDesc: '政治力+35% · 親善効果+12',
    mods: { ppMult: 1.35, giftBonus: 12 },
  },
  {
    id: 'finance_minister',
    slot: 'advisor',
    name: '財務大臣',
    cost: 90,
    shortDesc: '税収+18%',
    mods: { goldMult: 1.18 },
  },
  {
    id: 'propaganda',
    slot: 'advisor',
    name: '宣伝大臣',
    cost: 85,
    shortDesc: '士気回復+45% · 政治力+15%',
    mods: { moraleRegenMult: 1.45, ppMult: 1.15 },
  },
  {
    id: 'army_chief',
    slot: 'military',
    name: '陸軍総監',
    cost: 100,
    shortDesc: '攻撃力+12%',
    mods: { attackMult: 1.12 },
  },
  {
    id: 'defense_minister',
    slot: 'military',
    name: '防衛長官',
    cost: 100,
    shortDesc: '防衛力+15%',
    mods: { defenseMult: 1.15 },
  },
  {
    id: 'logistics_chief',
    slot: 'military',
    name: '兵站本部長',
    cost: 95,
    shortDesc: '食料消費-20% · 速度+10%',
    mods: { foodUpkeepMult: 0.8, speedMult: 1.1 },
  },
  {
    id: 'heavy_industry',
    slot: 'concern',
    name: '重工業財閥',
    cost: 110,
    shortDesc: '兵力回復+18% · 税収+6%',
    mods: { regenMult: 1.18, goldMult: 1.06 },
  },
  {
    id: 'naval_bureau',
    slot: 'concern',
    name: '艦政設計局',
    cost: 120,
    shortDesc: '研究速度+30% · 税収+6%',
    mods: { researchSpeedMult: 1.3, goldMult: 1.06 },
  },
  {
    id: 'agri_corp',
    slot: 'concern',
    name: '食糧開発公社',
    cost: 90,
    shortDesc: '食料+25% · 兵力上限+10%',
    mods: { foodMult: 1.25, capMult: 1.1 },
  },
];

export const DECISIONS: DecisionDef[] = [
  {
    id: 'war_bonds',
    name: '戦時公債の発行',
    ppCost: 55,
    cooldownSec: 75,
    requiresWar: true,
    desc: '交戦中に国民から戦費を募り、即座に資金を確保します。',
    effectBadge: '資金+260 · 士気-3%',
  },
  {
    id: 'emergency_conscription',
    name: '緊急動員令',
    ppCost: 85,
    cooldownSec: 90,
    desc: '全国の徴兵所を総動員し、全自国領に即座に兵力を補充します。',
    effectBadge: '全領 兵+6',
  },
  {
    id: 'relief_act',
    name: '民生安定・復興法',
    ppCost: 65,
    cooldownSec: 60,
    requiresLowMorale: true,
    desc: '治安が低下している際に実施。士気を一気に回復し食料も配給します。',
    effectBadge: '全領 士気+18% · 食+120',
  },
  {
    id: 'research_grant',
    name: '特別研究補助金',
    ppCost: 75,
    cooldownSec: 45,
    requiresActiveResearch: true,
    desc: '研究進行中の全領地に予算を集中投入し、残り時間を60%短縮します。',
    effectBadge: '全研究 -60%時間',
  },
  {
    id: 'food_import',
    name: '緊急食糧調達',
    ppCost: 45,
    goldCost: 40,
    cooldownSec: 45,
    requiresLowFood: true,
    desc: '備蓄食料が乏しいとき、資金を使って海外から大量の食料を買い付けます。',
    effectBadge: '食料+260',
  },
  {
    id: 'national_rally',
    name: '挙国一致演説',
    ppCost: 100,
    cooldownSec: 120,
    requiresWar: true,
    desc: '戦時下の士気を奮い立たせ、45秒間全軍の攻撃力と政治力を高めます。',
    effectBadge: '45秒 攻+15% · PP+25%',
  },
];

export const CONSCRIPTION_LAW_MAP: Record<ConscriptionLawId, ConscriptionLawDef> = Object.fromEntries(
  CONSCRIPTION_LAWS.map((d) => [d.id, d])
) as Record<ConscriptionLawId, ConscriptionLawDef>;

export const ECONOMY_LAW_MAP: Record<EconomyLawId, EconomyLawDef> = Object.fromEntries(
  ECONOMY_LAWS.map((d) => [d.id, d])
) as Record<EconomyLawId, EconomyLawDef>;

export const MINISTER_MAP: Record<MinisterId, MinisterDef> = Object.fromEntries(
  MINISTERS.map((d) => [d.id, d])
) as Record<MinisterId, MinisterDef>;

export const DECISION_MAP: Record<DecisionId, DecisionDef> = Object.fromEntries(
  DECISIONS.map((d) => [d.id, d])
) as Record<DecisionId, DecisionDef>;

export const PP_MAX = 999;

export function createDefaultPolitics(): NationPoliticsState {
  return {
    conscriptionLaw: 'volunteer',
    economyLaw: 'civilian',
    ministers: {
      advisor: null,
      military: null,
      concern: null,
    },
    decisionCooldowns: {},
    rallyTimer: 0,
  };
}

export function isConscriptionLawId(v: string | undefined | null): v is ConscriptionLawId {
  return v === 'volunteer' || v === 'limited' || v === 'extensive' || v === 'all_adults';
}

export function isEconomyLawId(v: string | undefined | null): v is EconomyLawId {
  return v === 'civilian' || v === 'early_mob' || v === 'war_economy' || v === 'total_mob';
}

export function isMinisterId(v: string | undefined | null): v is MinisterId {
  return Boolean(v && v in MINISTER_MAP);
}

export function isDecisionId(v: string | undefined | null): v is DecisionId {
  return Boolean(v && v in DECISION_MAP);
}

export function normalizePolitics(raw: Partial<NationPoliticsState> | undefined | null): NationPoliticsState {
  const def = createDefaultPolitics();
  if (!raw) return def;
  const cd: Record<string, number> = {};
  if (raw.decisionCooldowns && typeof raw.decisionCooldowns === 'object') {
    for (const [k, val] of Object.entries(raw.decisionCooldowns)) {
      const n = Number(val);
      if (Number.isFinite(n) && n > 0) cd[k] = n;
    }
  }
  return {
    conscriptionLaw: isConscriptionLawId(raw.conscriptionLaw) ? raw.conscriptionLaw : 'volunteer',
    economyLaw: isEconomyLawId(raw.economyLaw) ? raw.economyLaw : 'civilian',
    ministers: {
      advisor: isMinisterId(raw.ministers?.advisor) ? raw.ministers!.advisor : null,
      military: isMinisterId(raw.ministers?.military) ? raw.ministers!.military : null,
      concern: isMinisterId(raw.ministers?.concern) ? raw.ministers!.concern : null,
    },
    decisionCooldowns: cd,
    rallyTimer: Number.isFinite(raw.rallyTimer) ? Math.max(0, Number(raw.rallyTimer)) : 0,
  };
}

export function computePoliticsModifiers(politics: NationPoliticsState | undefined): PoliticsModifiers {
  const m: PoliticsModifiers = {
    ppMult: 1,
    goldMult: 1,
    foodMult: 1,
    foodUpkeepMult: 1,
    regenMult: 1,
    capMult: 1,
    attackMult: 1,
    defenseMult: 1,
    speedMult: 1,
    researchSpeedMult: 1,
    moraleRegenMult: 1,
    giftBonus: 0,
  };
  if (!politics) return m;

  const apply = (part: Partial<PoliticsModifiers> | undefined) => {
    if (!part) return;
    if (part.ppMult) m.ppMult *= part.ppMult;
    if (part.goldMult) m.goldMult *= part.goldMult;
    if (part.foodMult) m.foodMult *= part.foodMult;
    if (part.foodUpkeepMult) m.foodUpkeepMult *= part.foodUpkeepMult;
    if (part.regenMult) m.regenMult *= part.regenMult;
    if (part.capMult) m.capMult *= part.capMult;
    if (part.attackMult) m.attackMult *= part.attackMult;
    if (part.defenseMult) m.defenseMult *= part.defenseMult;
    if (part.speedMult) m.speedMult *= part.speedMult;
    if (part.researchSpeedMult) m.researchSpeedMult *= part.researchSpeedMult;
    if (part.moraleRegenMult) m.moraleRegenMult *= part.moraleRegenMult;
    if (part.giftBonus) m.giftBonus += part.giftBonus;
  };

  apply(CONSCRIPTION_LAW_MAP[politics.conscriptionLaw]?.mods);
  apply(ECONOMY_LAW_MAP[politics.economyLaw]?.mods);
  if (politics.ministers.advisor) apply(MINISTER_MAP[politics.ministers.advisor]?.mods);
  if (politics.ministers.military) apply(MINISTER_MAP[politics.ministers.military]?.mods);
  if (politics.ministers.concern) apply(MINISTER_MAP[politics.ministers.concern]?.mods);
  if (politics.rallyTimer > 0) {
    m.attackMult *= 1.15;
    m.ppMult *= 1.25;
  }
  return m;
}

const MINISTER_ORDER: Array<MinisterId | null> = [
  null,
  'diplomat',
  'finance_minister',
  'propaganda',
  'army_chief',
  'defense_minister',
  'logistics_chief',
  'heavy_industry',
  'naval_bureau',
  'agri_corp',
];

export function packPolitics(p: NationPoliticsState | undefined): string {
  if (!p) return '';
  const ci = Math.max(0, CONSCRIPTION_LAWS.findIndex((l) => l.id === p.conscriptionLaw));
  const ei = Math.max(0, ECONOMY_LAWS.findIndex((l) => l.id === p.economyLaw));
  const ai = Math.max(0, MINISTER_ORDER.indexOf(p.ministers.advisor));
  const mi = Math.max(0, MINISTER_ORDER.indexOf(p.ministers.military));
  const ki = Math.max(0, MINISTER_ORDER.indexOf(p.ministers.concern));
  const rt = Math.max(0, Math.round(p.rallyTimer));
  if (ci === 0 && ei === 0 && ai === 0 && mi === 0 && ki === 0 && rt === 0) return '';
  return `${ci},${ei},${ai},${mi},${ki},${rt}`;
}

export function unpackPolitics(raw: unknown, prev?: NationPoliticsState): NationPoliticsState {
  const base = prev ? normalizePolitics(prev) : createDefaultPolitics();
  if (typeof raw !== 'string' || raw.length === 0) {
    base.conscriptionLaw = 'volunteer';
    base.economyLaw = 'civilian';
    base.ministers = { advisor: null, military: null, concern: null };
    base.rallyTimer = 0;
    return base;
  }
  const parts = raw.split(',').map((s) => Math.max(0, Math.floor(Number(s) || 0)));
  const cLaw = CONSCRIPTION_LAWS[parts[0]]?.id ?? 'volunteer';
  const eLaw = ECONOMY_LAWS[parts[1]]?.id ?? 'civilian';
  base.conscriptionLaw = cLaw;
  base.economyLaw = eLaw;
  base.ministers = {
    advisor: MINISTER_ORDER[parts[2]] ?? null,
    military: MINISTER_ORDER[parts[3]] ?? null,
    concern: MINISTER_ORDER[parts[4]] ?? null,
  };
  base.rallyTimer = parts[5] ?? 0;
  return base;
}
