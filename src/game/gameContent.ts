import type {
  AccessoryDef,
  AccessoryId,
  AchievementDef,
  ActiveWorldEvent,
  BubbleIcon,
  GameMetaData,
  NationTrait,
  PowerTier,
  ScenarioId,
  VictoryRecord,
} from './types';

export interface ScenarioDef {
  id: ScenarioId;
  name: string;
  shortName: string;
  yearLabel: string;
  desc: string;
  nukeLabel: string;
  nukeButtonLabel: string;
  nukeDesc: string;
  nukeCostMult: number;
  playableNations: string[];
  nationNameOverrides: Record<string, string>;
  nationAccentOverrides: Record<string, string>;
  // Maps province ID -> initial owner ID (overrides modern borders to reshape empires)
  initialOwners: Record<string, string>;
  initialAlliances: Array<[string, string]>;
  initialWars: Array<[string, string]>;
  warmPairs: Array<[string, string, number]>;
  // Extra starting boosts per nation for historical power balance
  startBoosts: Record<string, { troops?: number; gold?: number; econ?: number; factory?: number; agri?: number; fort?: number }>;
  defaultFocusNation: string;
}

export const SCENARIO_ORDER: ScenarioId[] = ['modern', 'ww2', 'ww1', 'edo'];

export const SCENARIOS: Record<ScenarioId, ScenarioDef> = {
  modern: {
    id: 'modern',
    name: '現代世界大戦',
    shortName: '現代',
    yearLabel: '2025年',
    desc: '現在の世界地図と国力バランス。米露中印英仏独伊土などの大国がひしめく王道戦役。',
    nukeLabel: '核爆弾',
    nukeButtonLabel: '核爆弾を投下',
    nukeDesc: '対象国の兵力・要塞を壊滅させ、隣接他国にも50%の爆風被害。DEFCON低下・核報復に注意',
    nukeCostMult: 1,
    playableNations: ['392', '840', '643', '156', '356', '826', '250', '276', '380', '792', '076', '410'],
    nationNameOverrides: {},
    nationAccentOverrides: {},
    initialOwners: {},
    initialAlliances: [],
    initialWars: [],
    warmPairs: [
      ['392', '840', 28],
      ['840', '124', 36],
      ['840', '826', 32],
      ['276', '250', 26],
      ['036', '554', 38],
      ['392', '036', 24],
      ['392', '158', 28],
      ['616', '804', 26],
    ],
    startBoosts: {},
    defaultFocusNation: '392',
  },
  ww2: {
    id: 'ww2',
    name: '第二次世界大戦',
    shortName: 'WW2',
    yearLabel: '1939年',
    desc: '圧倒的な国力の連合国（英・仏・米・ソ・中）に、枢軸国（日・独・伊）が挑む逆転劇シナリオ。',
    nukeLabel: '原子爆弾',
    nukeButtonLabel: '原子爆弾を投下',
    nukeDesc: '戦局を一変させる決戦兵器。投下すると国際緊張が高まり超大国の報復を招く恐れあり',
    nukeCostMult: 1,
    playableNations: ['392', '276', '380', '826', '250', '840', '643', '156', '616', '792', '076', '036'],
    nationNameOverrides: {
      '392': '大日本帝国',
      '276': 'ドイツ国',
      '380': 'イタリア王国',
      '643': 'ソビエト連邦',
      '826': '大英帝国',
      '250': 'フランス第三共和政',
      '156': '中華民国',
      '840': 'アメリカ合衆国',
      '792': 'トルコ共和国',
    },
    nationAccentOverrides: {
      '276': '#334155',
      '643': '#B91C1C',
      '392': '#DC2626',
      '826': '#1D4ED8',
      '250': '#2563EB',
    },
    initialOwners: {
      // Germany expands into Austria & Czechoslovakia
      '040': '276',
      '203': '276',
      '703': '276',
      // Soviet Union
      '804': '643',
      '112': '643',
      '398': '643',
      '860': '643',
      '795': '643',
      '417': '643',
      '762': '643',
      '268': '643',
      '051': '643',
      '031': '643',
      // Empire of Japan
      '410': '392',
      '408': '392',
      '158': '392',
      // British Empire
      '356': '826',
      '586': '826',
      '050': '826',
      '144': '826',
      '104': '826',
      '458': '826',
      '818': '826',
      '729': '826',
      '404': '826',
      '566': '826',
      '710': '826',
      '288': '826',
      // French Empire
      '012': '250',
      '788': '250',
      '504': '250',
      '686': '250',
      '466': '250',
      '562': '250',
      '148': '250',
      '760': '250',
      '422': '250',
      '450': '250',
      '704': '250',
      '418': '250',
      '116': '250',
      // Kingdom of Italy
      '434': '380',
      '231': '380',
      '232': '380',
      // Netherlands East Indies
      '360': '528',
    },
    initialAlliances: [
      ['276', '380'],
      ['276', '392'],
      ['826', '250'],
      ['826', '616'],
      ['250', '616'],
      ['826', '840'],
      ['826', '036'],
      ['826', '124'],
    ],
    initialWars: [
      ['276', '616'],
      ['276', '826'],
      ['276', '250'],
      ['380', '826'],
      ['380', '250'],
      ['392', '156'],
    ],
    warmPairs: [
      ['840', '250', 48],
      ['840', '156', 44],
      ['643', '826', 25],
      ['643', '276', -28],
      ['840', '392', -35],
    ],
    startBoosts: {
      // Axis starts lean and outnumbered
      '276': { troops: 6, gold: 45, factory: 1 },
      '392': { troops: 4, gold: 35 },
      '380': { troops: 2, gold: 20 },
      // Allies, USSR, USA, China command massive industrial & manpower depth
      '826': { troops: 20, gold: 260, econ: 2, fort: 1 },
      '643': { troops: 24, gold: 200, agri: 2, factory: 1 },
      '840': { troops: 22, gold: 340, econ: 2, factory: 1 },
      '250': { troops: 14, gold: 150, fort: 2 },
      '156': { troops: 18, gold: 110, agri: 1, fort: 1 },
      '616': { troops: 8, gold: 80, fort: 1 },
    },
    defaultFocusNation: '392',
  },
  ww1: {
    id: 'ww1',
    name: '第一次世界大戦',
    shortName: 'WW1',
    yearLabel: '1914年',
    desc: 'ドイツ帝国・オーストリア=ハンガリー・オスマン帝国 vs 三国協商（英・仏・露）の欧州大戦。',
    nukeLabel: '超重巨砲弾',
    nukeButtonLabel: '超重巨砲で砲撃',
    nukeDesc: '戦略級の超破壊砲撃。敵軍と要塞を吹き飛ばし周辺にも大被害。国際非難と報復に注意',
    nukeCostMult: 1,
    playableNations: ['276', '040', '792', '826', '250', '643', '380', '392', '840', '688', '752', '156'],
    nationNameOverrides: {
      '276': 'ドイツ帝国',
      '040': 'オーストリア=ハンガリー',
      '792': 'オスマン帝国',
      '643': 'ロシア帝国',
      '826': '大英帝国',
      '250': 'フランス第三共和政',
      '380': 'イタリア王国',
      '392': '大日本帝国',
      '156': '中華民国',
      '840': 'アメリカ合衆国',
    },
    nationAccentOverrides: {
      '276': '#475569',
      '040': '#B45309',
      '792': '#047857',
      '643': '#15803D',
    },
    initialOwners: {
      // Austria-Hungary
      '203': '040',
      '703': '040',
      '348': '040',
      '191': '040',
      '070': '040',
      // Ottoman Empire
      '760': '792',
      '368': '792',
      '422': '792',
      '400': '792',
      '275': '792',
      '376': '792',
      // Russian Empire
      '804': '643',
      '112': '643',
      '616': '643',
      '246': '643',
      '233': '643',
      '428': '643',
      '440': '643',
      '398': '643',
      '860': '643',
      '795': '643',
      '417': '643',
      '762': '643',
      '268': '643',
      '051': '643',
      '031': '643',
      // British Empire
      '356': '826',
      '586': '826',
      '050': '826',
      '144': '826',
      '104': '826',
      '818': '826',
      '729': '826',
      '566': '826',
      '710': '826',
      '372': '826',
      // French Empire
      '012': '250',
      '788': '250',
      '504': '250',
      '686': '250',
      '466': '250',
      '562': '250',
      '148': '250',
      '704': '250',
      '418': '250',
      '116': '250',
      '450': '250',
      // Italy in Libya
      '434': '380',
      // Japan in Korea & Taiwan
      '410': '392',
      '408': '392',
      '158': '392',
    },
    initialAlliances: [
      ['276', '040'],
      ['276', '792'],
      ['040', '792'],
      ['826', '250'],
      ['826', '643'],
      ['250', '643'],
    ],
    initialWars: [
      ['040', '688'],
      ['276', '250'],
      ['276', '826'],
      ['276', '643'],
      ['040', '643'],
    ],
    warmPairs: [
      ['392', '826', 35],
      ['840', '826', 30],
      ['380', '826', 18],
    ],
    startBoosts: {
      '276': { troops: 18, gold: 140, factory: 1, fort: 1 },
      '040': { troops: 12, gold: 100 },
      '792': { troops: 10, gold: 95, fort: 1 },
      '826': { troops: 12, gold: 165, econ: 1 },
      '250': { troops: 14, gold: 115, fort: 1 },
      '643': { troops: 16, gold: 90, agri: 1 },
      '392': { troops: 10, gold: 110 },
    },
    defaultFocusNation: '276',
  },
  edo: {
    id: 'edo',
    name: '江戸時代・大帝国群雄',
    shortName: '江戸時代',
    yearLabel: '1650年',
    desc: '徳川幕府・清朝・オスマン帝国・ムガル帝国・スペイン帝国が覇を競う大航海・鎖国の時代。',
    nukeLabel: '黒船大艦隊砲撃',
    nukeButtonLabel: '黒船大艦隊を投入',
    nukeDesc: '大海原から禁断の艦砲射撃を叩き込みます。敵城と軍勢を壊滅させ、周辺国も震撼させます',
    nukeCostMult: 1,
    playableNations: ['392', '156', '792', '356', '643', '724', '620', '250', '826', '276', '528', '752'],
    nationNameOverrides: {
      '392': '徳川幕府',
      '156': '清朝',
      '410': '朝鮮王国',
      '356': 'ムガル帝国',
      '792': 'オスマン帝国',
      '643': 'ロシア・ツァーリ国',
      '364': 'サファヴィー朝',
      '724': 'スペイン帝国',
      '620': 'ポルトガル王国',
      '250': 'フランス王国',
      '826': 'イングランド',
      '276': '神聖ローマ圏',
      '528': 'オランダ共和国',
      '752': 'スウェーデン帝国',
      '616': 'ポーランド=リトアニア',
    },
    nationAccentOverrides: {
      '392': '#B45309',
      '156': '#CA8A04',
      '792': '#DC2626',
      '356': '#15803D',
      '724': '#991B1B',
      '643': '#1E40AF',
    },
    initialOwners: {
      // Qing Dynasty
      '496': '156',
      '158': '156',
      // Unified Joseon Korea
      '408': '410',
      // Mughal Empire
      '586': '356',
      '050': '356',
      // Ottoman Empire peak
      '300': '792',
      '100': '792',
      '688': '792',
      '070': '792',
      '642': '792',
      '760': '792',
      '368': '792',
      '422': '792',
      '400': '792',
      '275': '792',
      '376': '792',
      '818': '792',
      '434': '792',
      '788': '792',
      '012': '792',
      '682': '792',
      // Spanish Empire
      '484': '724',
      '192': '724',
      '320': '724',
      '340': '724',
      '222': '724',
      '558': '724',
      '188': '724',
      '591': '724',
      '170': '724',
      '862': '724',
      '218': '724',
      '604': '724',
      '068': '724',
      '600': '724',
      '152': '724',
      '032': '724',
      '858': '724',
      '608': '724',
      '056': '724',
      // Portuguese Empire
      '076': '620',
      '024': '620',
      '508': '620',
      // Poland-Lithuania
      '440': '616',
      '112': '616',
      '804': '616',
      // Sweden Baltic Empire
      '246': '752',
      '233': '752',
      '428': '752',
      // British Isles
      '372': '826',
    },
    initialAlliances: [],
    initialWars: [
      ['792', '040'],
      ['724', '250'],
    ],
    warmPairs: [
      ['392', '528', 36], // Japan - Dutch trade in Dejima
      ['392', '410', 22], // Joseon embassies
      ['620', '826', 28],
    ],
    startBoosts: {
      '392': { troops: 16, gold: 130, fort: 2, agri: 1 },
      '156': { troops: 18, gold: 150, agri: 1, econ: 1 },
      '792': { troops: 16, gold: 130, fort: 1 },
      '356': { troops: 14, gold: 135, econ: 1 },
      '724': { troops: 12, gold: 190, econ: 1 },
      '250': { troops: 12, gold: 125, factory: 1 },
      '643': { troops: 12, gold: 100 },
      '528': { troops: 8, gold: 170, econ: 1 },
    },
    defaultFocusNation: '392',
  },
};

export const POWER_TIER_LABEL: Record<PowerTier, { label: string; className: string }> = {
  superpower: { label: '超大国', className: 'text-amber-300 bg-amber-500/18 border-amber-400/40' },
  great: { label: '大国', className: 'text-sky-300 bg-sky-500/18 border-sky-400/35' },
  regional: { label: '列強', className: 'text-emerald-300 bg-emerald-500/16 border-emerald-400/30' },
  minor: { label: '一般', className: 'text-slate-300 bg-slate-500/15 border-white/15' },
};

// Intrinsic national strength & unique traits.
// Specifically boosts USA, Russia, China, India, UK, France, Germany, Italy, Turkey (plus Japan & notable powers).
export const NATION_TRAITS: Record<string, NationTrait> = {
  '840': {
    tier: 'superpower',
    title: '覇権経済',
    shortDesc: '税収+30% · 防衛+18% · 核-25%',
    goldMult: 1.3,
    foodMult: 1.15,
    regenMult: 1.15,
    capMult: 1.2,
    attackMult: 1.15,
    defenseMult: 1.18,
    nukeCostMult: 0.75,
    startTroopBonus: 22,
    startGoldBonus: 160,
    startEconLv: 3,
    startFactoryLv: 2,
    startFortLv: 1,
    hasNukeRetaliation: true,
  },
  '643': {
    tier: 'superpower',
    title: '冬将軍と広土',
    shortDesc: '兵上限+25% · 防衛+20% · 要塞Lv2',
    goldMult: 1.1,
    foodMult: 1.2,
    regenMult: 1.18,
    capMult: 1.25,
    attackMult: 1.12,
    defenseMult: 1.2,
    startTroopBonus: 24,
    startGoldBonus: 110,
    startAgriLv: 3,
    startFortLv: 2,
    hasNukeRetaliation: true,
  },
  '156': {
    tier: 'superpower',
    title: '無限の動員力',
    shortDesc: '増兵+28% · 食料+25% · 核報復',
    goldMult: 1.2,
    foodMult: 1.25,
    regenMult: 1.28,
    capMult: 1.25,
    attackMult: 1.1,
    defenseMult: 1.1,
    startTroopBonus: 18,
    startGoldBonus: 130,
    startAgriLv: 3,
    startFactoryLv: 2,
    hasNukeRetaliation: true,
  },
  '356': {
    tier: 'great',
    title: '人口大国',
    shortDesc: '増兵+24% · 兵上限+25% · 核報復',
    goldMult: 1.12,
    foodMult: 1.22,
    regenMult: 1.24,
    capMult: 1.25,
    defenseMult: 1.1,
    startTroopBonus: 15,
    startGoldBonus: 100,
    startAgriLv: 3,
    hasNukeRetaliation: true,
  },
  '826': {
    tier: 'great',
    title: '大洋の金融網',
    shortDesc: '税収+22% · 機動+25% · 核報復',
    goldMult: 1.22,
    regenMult: 1.12,
    speedMult: 1.25,
    defenseMult: 1.14,
    nukeCostMult: 0.9,
    startTroopBonus: 12,
    startGoldBonus: 140,
    startEconLv: 3,
    hasNukeRetaliation: true,
  },
  '250': {
    tier: 'great',
    title: '軍事と外交の要',
    shortDesc: '攻撃+14% · 防衛+14% · 核報復',
    goldMult: 1.16,
    regenMult: 1.12,
    attackMult: 1.14,
    defenseMult: 1.14,
    speedMult: 1.08,
    startTroopBonus: 12,
    startGoldBonus: 110,
    startEconLv: 2,
    startFortLv: 1,
    hasNukeRetaliation: true,
  },
  '276': {
    tier: 'great',
    title: '鉄血の工業力',
    shortDesc: '増兵+25% · 攻撃+18% · 機動+15%',
    goldMult: 1.2,
    regenMult: 1.25,
    attackMult: 1.18,
    defenseMult: 1.1,
    speedMult: 1.15,
    startTroopBonus: 14,
    startGoldBonus: 120,
    startFactoryLv: 2,
    startEconLv: 2,
  },
  '380': {
    tier: 'regional',
    title: '地中海交易',
    shortDesc: '税収+18% · 機動+14% · 防衛+12%',
    goldMult: 1.18,
    regenMult: 1.12,
    attackMult: 1.08,
    defenseMult: 1.12,
    speedMult: 1.14,
    startTroopBonus: 10,
    startGoldBonus: 95,
    startEconLv: 2,
  },
  '792': {
    tier: 'regional',
    title: '海峡の守護者',
    shortDesc: '防衛+22% · 攻撃+12% · 初期要塞',
    goldMult: 1.12,
    regenMult: 1.16,
    attackMult: 1.12,
    defenseMult: 1.22,
    startTroopBonus: 12,
    startGoldBonus: 90,
    startFortLv: 1,
  },
  '392': {
    tier: 'great',
    title: '島国の技術力',
    shortDesc: '防衛+20% · 機動+20% · 増兵+12%',
    goldMult: 1.18,
    regenMult: 1.12,
    defenseMult: 1.2,
    speedMult: 1.2,
    startTroopBonus: 8,
    startGoldBonus: 90,
    startEconLv: 2,
    startFactoryLv: 2,
  },
  '076': {
    tier: 'regional',
    title: '南米の資源庫',
    shortDesc: '食料+25% · 兵上限+18%',
    foodMult: 1.25,
    goldMult: 1.1,
    capMult: 1.18,
    startTroopBonus: 8,
  },
  '410': {
    tier: 'regional',
    title: '高速動員',
    shortDesc: '増兵+18% · 税収+12%',
    goldMult: 1.12,
    regenMult: 1.18,
    defenseMult: 1.12,
    startTroopBonus: 6,
  },
  '756': {
    tier: 'regional',
    title: 'アルプスの要塞',
    shortDesc: '防衛+35% · 税収+20%',
    goldMult: 1.2,
    defenseMult: 1.35,
    startFortLv: 2,
  },
  '036': {
    tier: 'regional',
    title: '南方大陸',
    shortDesc: '防衛+15% · 食料+15%',
    foodMult: 1.15,
    defenseMult: 1.15,
    startTroopBonus: 6,
  },
  '124': {
    tier: 'regional',
    title: '北方の資源国',
    shortDesc: '食料+18% · 防衛+18%',
    foodMult: 1.18,
    defenseMult: 1.18,
    startTroopBonus: 6,
  },
  '724': {
    tier: 'regional',
    title: '大西洋艦隊',
    shortDesc: '税収+12% · 機動+15%',
    goldMult: 1.12,
    speedMult: 1.15,
    startTroopBonus: 6,
  },
  '616': {
    tier: 'regional',
    title: '不屈の騎士',
    shortDesc: '防衛+18% · 増兵+10%',
    defenseMult: 1.18,
    regenMult: 1.1,
    startTroopBonus: 6,
  },
  '804': {
    tier: 'regional',
    title: '欧州の穀倉',
    shortDesc: '食料+25% · 防衛+15%',
    foodMult: 1.25,
    defenseMult: 1.15,
    startTroopBonus: 5,
  },
  '364': {
    tier: 'regional',
    title: '高原の防壁',
    shortDesc: '防衛+18% · 攻撃+8%',
    defenseMult: 1.18,
    attackMult: 1.08,
    startTroopBonus: 6,
  },
  '682': {
    tier: 'regional',
    title: '砂漠の油田',
    shortDesc: '税収+28%',
    goldMult: 1.28,
    startGoldBonus: 110,
  },
  '818': {
    tier: 'regional',
    title: 'ナイルの恵み',
    shortDesc: '食料+18% · 兵上限+12%',
    foodMult: 1.18,
    capMult: 1.12,
  },
  '360': {
    tier: 'regional',
    title: '群島の活力',
    shortDesc: '増兵+15% · 食料+15%',
    regenMult: 1.15,
    foodMult: 1.15,
  },
  '484': {
    tier: 'regional',
    title: '中央の貿易路',
    shortDesc: '税収+12% · 食料+12%',
    goldMult: 1.12,
    foodMult: 1.12,
  },
  '032': {
    tier: 'regional',
    title: 'パンパの牧場',
    shortDesc: '食料+20% · 税収+8%',
    foodMult: 1.2,
    goldMult: 1.08,
  },
};

export function getNationTrait(nationId: string): NationTrait {
  return (
    NATION_TRAITS[nationId] ?? {
      tier: 'minor',
      title: '独立小国',
      shortDesc: '標準的な国力',
    }
  );
}

export interface WorldEventTemplate {
  id: string;
  title: string;
  desc: string;
  tone: 'good' | 'bad' | 'neutral';
  duration: number;
  goldMult?: number;
  foodMult?: number;
  regenMult?: number;
  speedMult?: number;
  instantGold?: number;
  instantTroops?: number;
  moraleDelta?: number;
  bubbleText: string;
  bubbleIcon: BubbleIcon;
}

export const WORLD_EVENTS: WorldEventTemplate[] = [
  {
    id: 'gold_boom',
    title: '世界好況',
    desc: '交易が活発化し、全土の税収が +45%（28秒）',
    tone: 'good',
    duration: 28,
    goldMult: 1.45,
    bubbleText: '景気最高！',
    bubbleIcon: 'star',
  },
  {
    id: 'recession',
    title: '世界恐慌',
    desc: '金融市場が急落し、全土の税収が -35%（24秒）',
    tone: 'bad',
    duration: 24,
    goldMult: 0.65,
    bubbleText: '不景気だ…',
    bubbleIcon: 'sweat',
  },
  {
    id: 'harvest',
    title: '記録的な大豊作',
    desc: '世界中で食料産出 +55%、治安も回復（26秒）',
    tone: 'good',
    duration: 26,
    foodMult: 1.55,
    moraleDelta: 8,
    bubbleText: '豊作だ！',
    bubbleIcon: 'heart',
  },
  {
    id: 'cold_snap',
    title: '大寒波・異常気象',
    desc: '食料産出 -30%、進軍速度が低下（22秒）',
    tone: 'bad',
    duration: 22,
    foodMult: 0.7,
    speedMult: 0.8,
    bubbleText: '寒すぎる！',
    bubbleIcon: 'sweat',
  },
  {
    id: 'volunteers',
    title: '義勇軍の集結',
    desc: '愛国心が高まり、各国で兵力回復 +40%（24秒）',
    tone: 'good',
    duration: 24,
    regenMult: 1.4,
    instantTroops: 6,
    bubbleText: '志願する！',
    bubbleIcon: 'fire',
  },
  {
    id: 'resource_discovery',
    title: '新資源の大発見',
    desc: '自国で希少資源が見つかり、資金 +420 を獲得！',
    tone: 'good',
    duration: 16,
    instantGold: 420,
    bubbleText: 'お宝発見！',
    bubbleIcon: 'star',
  },
  {
    id: 'military_boom',
    title: '軍事技術ブーム',
    desc: '輸送・兵站が革新され、進軍速度 +30%（25秒）',
    tone: 'neutral',
    duration: 25,
    speedMult: 1.3,
    bubbleText: '速いぞ！',
    bubbleIcon: 'fire',
  },
  {
    id: 'unrest',
    title: '世界的な政情不安',
    desc: 'デモや騒乱が拡散し、各国の治安が -10% 低下',
    tone: 'bad',
    duration: 18,
    moraleDelta: -10,
    bubbleText: '大変だ〜！',
    bubbleIcon: 'alert',
  },
  {
    id: 'expo',
    title: '国際博覧会',
    desc: '友好ムードが広がり、税収 +20%・治安 +10%（24秒）',
    tone: 'good',
    duration: 24,
    goldMult: 1.2,
    moraleDelta: 10,
    bubbleText: 'お祭りだ！',
    bubbleIcon: 'heart',
  },
  {
    id: 'coup_rumor',
    title: 'クーデター騒動',
    desc: '一部の前線で混乱が発生し、各地で動揺が広がる',
    tone: 'bad',
    duration: 20,
    regenMult: 0.78,
    moraleDelta: -6,
    bubbleText: '裏切り！？',
    bubbleIcon: 'anger',
  },
];

export function instantiateWorldEvent(tpl: WorldEventTemplate): ActiveWorldEvent {
  return {
    id: tpl.id,
    title: tpl.title,
    desc: tpl.desc,
    tone: tpl.tone,
    remaining: tpl.duration,
    duration: tpl.duration,
    goldMult: tpl.goldMult,
    foodMult: tpl.foodMult,
    regenMult: tpl.regenMult,
    speedMult: tpl.speedMult,
  };
}

export const BUBBLE_LINES = {
  warDeclare: ['宣戦布告！', 'いざ尋常に！', '許さん！', 'かかってこい！'],
  warReceive: ['なっ…！？', '売られた喧嘩だ', '迎え撃て！', 'うそだろ！？'],
  alliance: ['友よ！', 'よろしくな！', '同盟成立！', '強いぞ俺たち'],
  capture: ['制圧完了！', 'やったー！', 'ここは俺の領土', '万歳！'],
  capitalLost: ['首都がぁ…！', '撤退だ〜！', 'まずいぞ！'],
  nukeLaunch: ['発射せよ！', '最終兵器だ…', 'さらばだ…'],
  nukeHit: ['ぎゃああ！', '終わった…', 'なんてことを！'],
  nukeRetaliate: ['報復だ！！', '許さんぞ！', '目には目を！'],
  lowTroops: ['助けて〜', '兵が足りない', 'ピンチだ…'],
  pingAttack: ['ここを攻めろ！', '総攻撃！'],
  pingDefend: ['ここを守れ！', '増援頼む！'],
  capitalMoved: ['ここが新首都！', '遷都完了！'],
} as const;

export function pickLine(list: readonly string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_win', title: '初陣の勝利', desc: 'いずれかの国で世界大戦に勝利する', icon: 'trophy' },
  { id: 'blitzkrieg', title: '電撃戦', desc: '8分以内に勝利を達成する', icon: 'zap' },
  { id: 'conquest_win', title: '世界の覇者', desc: '領土65%制覇で勝利する', icon: 'globe' },
  { id: 'coalition_win', title: '平和の盟主', desc: '自国と同盟国の合計領土が65%に達して勝利する', icon: 'handshake' },
  { id: 'pacifist_nuke', title: '非核の誓い', desc: '核・決戦兵器を1発も使わず勝利する', icon: 'dove' },
  { id: 'nuke_lord', title: '禁断のボタン', desc: '核爆弾（または時代決戦兵器）を投下する', icon: 'nuke' },
  { id: 'capital_move', title: '大遷都', desc: '自国の首都を別の地域に移す', icon: 'crown' },
  { id: 'era_explorer', title: '歴史の旅人', desc: '2つ以上の時代シナリオで勝利する', icon: 'history' },
  { id: 'underdog', title: '下剋上', desc: '「一般」ランクの小国から勝利する', icon: 'flag' },
  { id: 'rich_empire', title: '黄金帝国', desc: '資金を10,000以上貯める', icon: 'coins' },
  { id: 'commander', title: '連合司令官', desc: '同盟国に作戦ピンで指示を出す', icon: 'target' },
  { id: 'hard_win', title: '伝説の総帥', desc: '難易度「難しい」で勝利する', icon: 'shield' },
];

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'kabuto', name: '武将の兜', desc: '日本クリアで解放', nationId: '392' },
  { id: 'sunglasses', name: 'サングラス', desc: 'アメリカクリアで解放', nationId: '840' },
  { id: 'tophat_monocle', name: 'シルクハットと片眼鏡', desc: 'イギリスクリアで解放', nationId: '826' },
  { id: 'beret', name: 'ベレー帽', desc: 'フランスクリアで解放', nationId: '250' },
  { id: 'pickelhaube', name: 'ピッケルハウベ', desc: 'ドイツクリアで解放', nationId: '276' },
  { id: 'ushanka', name: 'ウシャンカ', desc: 'ロシアクリアで解放', nationId: '643' },
  { id: 'bamboo_hat', name: 'すげ笠', desc: '中国クリアで解放', nationId: '156' },
  { id: 'turban', name: 'ターバン', desc: 'インドクリアで解放', nationId: '356' },
  { id: 'chef_hat', name: 'コック帽', desc: 'イタリアクリアで解放', nationId: '380' },
  { id: 'fez', name: 'フェズ帽', desc: 'トルコクリアで解放', nationId: '792' },
  { id: 'gat', name: 'カッ（韓帽）', desc: '韓国クリアで解放', nationId: '410' },
  { id: 'carnival', name: 'カーニバルの羽根冠', desc: 'ブラジルクリアで解放', nationId: '076' },
  { id: 'safari_hat', name: 'ブッシュハット', desc: 'オーストラリアクリアで解放', nationId: '036' },
  { id: 'hussar_wings', name: 'フサリアの翼', desc: 'ポーランドクリアで解放', nationId: '616' },
  { id: 'alpine_hat', name: '羽根つき軍帽', desc: 'オーストリアクリアで解放', nationId: '040' },
  { id: 'sajkaca', name: 'シャイカーチャ', desc: 'セルビアクリアで解放', nationId: '688' },
  { id: 'viking_helmet', name: 'バイキング兜', desc: 'スウェーデンクリアで解放', nationId: '752' },
  { id: 'montera', name: '闘牛士の帽子', desc: 'スペインクリアで解放', nationId: '724' },
  { id: 'tricorn', name: '探検家の三角帽', desc: 'ポルトガルクリアで解放', nationId: '620' },
  { id: 'tulip', name: 'チューリップ', desc: 'オランダクリアで解放', nationId: '528' },
  { id: 'laurel', name: '黄金の月桂冠', desc: 'その他の国でクリアすると解放', nationId: '' },
];

export const ACCESSORY_MAP: Record<AccessoryId, AccessoryDef> = Object.fromEntries(
  ACCESSORIES.map((a) => [a.id, a])
) as Record<AccessoryId, AccessoryDef>;

const NATION_ACCESSORY_ID: Record<string, AccessoryId> = Object.fromEntries(
  ACCESSORIES.filter((a) => a.nationId).map((a) => [a.nationId, a.id])
) as Record<string, AccessoryId>;

export function getAccessoryForNation(nationId: string): AccessoryDef {
  const id = NATION_ACCESSORY_ID[nationId] ?? 'laurel';
  return ACCESSORY_MAP[id];
}

export function getDisplayedAccessory(
  meta: GameMetaData | null | undefined,
  nationId: string
): AccessoryId | null {
  if (!meta) return null;
  const equipped = meta.equippedAccessories?.[nationId];
  if (equipped === 'none') return null;
  if (equipped && ACCESSORY_MAP[equipped] && meta.unlockedAccessories?.[equipped]) {
    return equipped;
  }
  // Auto-display a nation's signature accessory once unlocked via clearing with that nation
  const sigId = NATION_ACCESSORY_ID[nationId];
  if (sigId && meta.unlockedAccessories?.[sigId]) {
    return sigId;
  }
  if (meta.clearedNations?.includes(nationId) && meta.unlockedAccessories?.laurel) {
    return 'laurel';
  }
  return null;
}

export const META_STORAGE_KEY = 'countryballs_ww_meta_v1';

function createEmptyMeta(): GameMetaData {
  return {
    unlockedAchievements: {},
    records: [],
    clearedScenarios: [],
    unlockedAccessories: {},
    equippedAccessories: {},
    clearedNations: [],
  };
}

export function loadGameMeta(): GameMetaData {
  if (typeof window === 'undefined') {
    return createEmptyMeta();
  }
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return createEmptyMeta();
    const parsed = JSON.parse(raw) as Partial<GameMetaData>;
    const records = Array.isArray(parsed.records) ? parsed.records.slice(0, 30) : [];
    const clearedNations = Array.isArray(parsed.clearedNations)
      ? Array.from(new Set(parsed.clearedNations.filter((id): id is string => typeof id === 'string')))
      : [];
    const unlockedAccessories: Record<string, number> =
      parsed.unlockedAccessories && typeof parsed.unlockedAccessories === 'object'
        ? { ...parsed.unlockedAccessories }
        : {};
    const equippedAccessories: Record<string, AccessoryId | 'none'> = {};
    if (parsed.equippedAccessories && typeof parsed.equippedAccessories === 'object') {
      for (const [k, v] of Object.entries(parsed.equippedAccessories)) {
        if (v === 'none' || (typeof v === 'string' && v in ACCESSORY_MAP)) {
          equippedAccessories[k] = v as AccessoryId | 'none';
        }
      }
    }

    // Retro-unlock accessories for nations already cleared in prior victory records
    for (const rec of records) {
      if (!rec || typeof rec.nationId !== 'string') continue;
      if (!clearedNations.includes(rec.nationId)) {
        clearedNations.push(rec.nationId);
      }
      const acc = getAccessoryForNation(rec.nationId);
      if (!unlockedAccessories[acc.id]) {
        unlockedAccessories[acc.id] = rec.date || Date.now();
      }
    }

    return {
      unlockedAchievements:
        parsed.unlockedAchievements && typeof parsed.unlockedAchievements === 'object'
          ? parsed.unlockedAchievements
          : {},
      records,
      clearedScenarios: Array.isArray(parsed.clearedScenarios)
        ? parsed.clearedScenarios.filter((s): s is ScenarioId => s in SCENARIOS)
        : [],
      unlockedAccessories,
      equippedAccessories,
      clearedNations,
    };
  } catch {
    return createEmptyMeta();
  }
}

export function saveGameMeta(meta: GameMetaData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function addVictoryRecord(meta: GameMetaData, rec: VictoryRecord): AccessoryDef | null {
  meta.records.push(rec);
  meta.records.sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);
  if (meta.records.length > 25) meta.records.length = 25;
  if (!meta.clearedScenarios.includes(rec.scenario)) {
    meta.clearedScenarios.push(rec.scenario);
  }
  if (!meta.clearedNations.includes(rec.nationId)) {
    meta.clearedNations.push(rec.nationId);
  }
  const acc = getAccessoryForNation(rec.nationId);
  if (!meta.unlockedAccessories[acc.id]) {
    meta.unlockedAccessories[acc.id] = rec.date;
    if (!meta.equippedAccessories[rec.nationId]) {
      meta.equippedAccessories[rec.nationId] = acc.id;
    }
    return acc;
  }
  return null;
}
