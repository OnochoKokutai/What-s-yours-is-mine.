// Authentic real-world flag descriptors & Japanese nation metadata keyed by ISO 3166-1 numeric code.
import type { AiPersonality } from './types';

export type FlagPattern =
  | { type: 'h3'; colors: [string, string, string]; emblem?: string }
  | { type: 'v3'; colors: [string, string, string]; emblem?: string }
  | { type: 'h2'; colors: [string, string]; emblem?: string }
  | { type: 'v2'; colors: [string, string]; emblem?: string }
  | { type: 'nordic'; bg: string; cross: string; inner?: string }
  | { type: 'solid'; bg: string; emblem?: string }
  | { type: 'diag'; c1: string; c2: string; stripe?: string };

export interface CountryMeta {
  name: string;
  region: string;
  accent: string;
  personality: AiPersonality;
  playable?: boolean;
  flag: FlagPattern;
  // Optional preferred [lon, lat] capital coordinate so multi-polygon nations
  // (USA, France, Russia, Norway, Indonesia, etc.) place their ball on the real heartland
  anchor?: [number, number];
}

export const COUNTRY_META: Record<string, CountryMeta> = {
  // === EAST ASIA ===
  '392': { name: '日本', region: '東アジア', accent: '#DC2626', personality: 'diplomatic', playable: true, anchor: [138.2, 36.2], flag: { type: 'solid', bg: '#FFFFFF' } },
  '410': { name: '韓国', region: '東アジア', accent: '#1D4ED8', personality: 'diplomatic', anchor: [127.8, 36.5], flag: { type: 'solid', bg: '#FFFFFF' } },
  '408': { name: '北朝鮮', region: '東アジア', accent: '#B91C1C', personality: 'aggressive', anchor: [127.0, 40.0], flag: { type: 'h3', colors: ['#1D4ED8', '#DC2626', '#1D4ED8'], emblem: '#FFFFFF' } },
  '156': { name: '中国', region: '東アジア', accent: '#B91C1C', personality: 'merchant', playable: true, anchor: [108.5, 34.5], flag: { type: 'solid', bg: '#DC2626' } },
  '158': { name: '台湾', region: '東アジア', accent: '#1E40AF', personality: 'merchant', anchor: [121.0, 23.8], flag: { type: 'solid', bg: '#DC2626' } },
  '496': { name: 'モンゴル', region: '東アジア', accent: '#2563EB', personality: 'defensive', anchor: [103.5, 46.8], flag: { type: 'v3', colors: ['#DC2626', '#1D4ED8', '#DC2626'], emblem: '#FACC15' } },

  // === SOUTHEAST ASIA ===
  '704': { name: 'ベトナム', region: '東南アジア', accent: '#DC2626', personality: 'defensive', anchor: [107.0, 15.8], flag: { type: 'solid', bg: '#DC2626', emblem: '#FACC15' } },
  '764': { name: 'タイ', region: '東南アジア', accent: '#1E40AF', personality: 'merchant', anchor: [101.0, 15.0], flag: { type: 'h3', colors: ['#DC2626', '#1E3A8A', '#DC2626'] } },
  '104': { name: 'ミャンマー', region: '東南アジア', accent: '#CA8A04', personality: 'defensive', anchor: [96.2, 20.5], flag: { type: 'h3', colors: ['#FACC15', '#16A34A', '#DC2626'], emblem: '#FFFFFF' } },
  '418': { name: 'ラオス', region: '東南アジア', accent: '#1D4ED8', personality: 'defensive', anchor: [102.8, 18.8], flag: { type: 'h3', colors: ['#DC2626', '#1E3A8A', '#DC2626'], emblem: '#FFFFFF' } },
  '116': { name: 'カンボジア', region: '東南アジア', accent: '#1D4ED8', personality: 'diplomatic', anchor: [105.0, 12.6], flag: { type: 'h3', colors: ['#1D4ED8', '#DC2626', '#1D4ED8'] } },
  '458': { name: 'マレーシア', region: '東南アジア', accent: '#1D4ED8', personality: 'merchant', anchor: [102.2, 3.8], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#DC2626'] } },
  '360': { name: 'インドネシア', region: '東南アジア', accent: '#DC2626', personality: 'merchant', anchor: [113.5, -1.5], flag: { type: 'h2', colors: ['#DC2626', '#FFFFFF'] } },
  '608': { name: 'フィリピン', region: '東南アジア', accent: '#1D4ED8', personality: 'diplomatic', anchor: [122.0, 13.0], flag: { type: 'h2', colors: ['#1D4ED8', '#DC2626'] } },
  '096': { name: 'ブルネイ', region: '東南アジア', accent: '#CA8A04', personality: 'merchant', flag: { type: 'diag', c1: '#FACC15', c2: '#FACC15', stripe: '#FFFFFF' } },
  '626': { name: '東ティモール', region: '東南アジア', accent: '#B91C1C', personality: 'defensive', flag: { type: 'solid', bg: '#DC2626' } },

  // === SOUTH ASIA ===
  '356': { name: 'インド', region: '南アジア', accent: '#EA580C', personality: 'diplomatic', anchor: [79.0, 22.0], flag: { type: 'h3', colors: ['#F97316', '#FFFFFF', '#16A34A'] } },
  '586': { name: 'パキスタン', region: '南アジア', accent: '#15803D', personality: 'aggressive', anchor: [69.5, 30.0], flag: { type: 'v2', colors: ['#FFFFFF', '#15803D'], emblem: '#FFFFFF' } },
  '050': { name: 'バングラデシュ', region: '南アジア', accent: '#15803D', personality: 'defensive', anchor: [90.2, 23.8], flag: { type: 'solid', bg: '#15803D', emblem: '#DC2626' } },
  '144': { name: 'スリランカ', region: '南アジア', accent: '#991B1B', personality: 'merchant', flag: { type: 'solid', bg: '#991B1B', emblem: '#FACC15' } },
  '524': { name: 'ネパール', region: '南アジア', accent: '#BE123C', personality: 'defensive', flag: { type: 'solid', bg: '#DC2626' } },
  '064': { name: 'ブータン', region: '南アジア', accent: '#EA580C', personality: 'defensive', flag: { type: 'diag', c1: '#FACC15', c2: '#EA580C' } },
  '004': { name: 'アフガニスタン', region: '南アジア', accent: '#15803D', personality: 'aggressive', flag: { type: 'v3', colors: ['#18181B', '#DC2626', '#15803D'] } },

  // === CENTRAL ASIA & RUSSIA ===
  '643': { name: 'ロシア', region: 'ユーラシア', accent: '#1D4ED8', personality: 'aggressive', playable: true, anchor: [86.0, 60.0], flag: { type: 'h3', colors: ['#FFFFFF', '#1D4ED8', '#DC2626'] } },
  '398': { name: 'カザフスタン', region: '中央アジア', accent: '#0284C7', personality: 'defensive', anchor: [67.0, 48.0], flag: { type: 'solid', bg: '#0EA5E9', emblem: '#FACC15' } },
  '860': { name: 'ウズベキスタン', region: '中央アジア', accent: '#0284C7', personality: 'merchant', flag: { type: 'h3', colors: ['#0284C7', '#FFFFFF', '#16A34A'] } },
  '795': { name: 'トルクメニスタン', region: '中央アジア', accent: '#15803D', personality: 'defensive', flag: { type: 'solid', bg: '#15803D' } },
  '417': { name: 'キルギス', region: '中央アジア', accent: '#DC2626', personality: 'defensive', flag: { type: 'solid', bg: '#DC2626', emblem: '#FACC15' } },
  '762': { name: 'タジキスタン', region: '中央アジア', accent: '#DC2626', personality: 'defensive', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#15803D'] } },

  // === MIDDLE EAST ===
  '792': { name: 'トルコ', region: '中東', accent: '#DC2626', personality: 'aggressive', anchor: [34.5, 39.0], flag: { type: 'solid', bg: '#DC2626' } },
  '364': { name: 'イラン', region: '中東', accent: '#15803D', personality: 'aggressive', anchor: [53.5, 32.5], flag: { type: 'h3', colors: ['#16A34A', '#FFFFFF', '#DC2626'] } },
  '368': { name: 'イラク', region: '中東', accent: '#991B1B', personality: 'aggressive', anchor: [43.8, 33.2], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#18181B'] } },
  '682': { name: 'サウジアラビア', region: '中東', accent: '#15803D', personality: 'merchant', anchor: [44.8, 24.0], flag: { type: 'solid', bg: '#15803D' } },
  '760': { name: 'シリア', region: '中東', accent: '#B91C1C', personality: 'aggressive', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#18181B'] } },
  '400': { name: 'ヨルダン', region: '中東', accent: '#15803D', personality: 'diplomatic', flag: { type: 'h3', colors: ['#18181B', '#FFFFFF', '#15803D'] } },
  '376': { name: 'イスラエル', region: '中東', accent: '#1D4ED8', personality: 'aggressive', anchor: [34.9, 31.4], flag: { type: 'h3', colors: ['#1D4ED8', '#FFFFFF', '#1D4ED8'] } },
  '422': { name: 'レバノン', region: '中東', accent: '#DC2626', personality: 'merchant', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#DC2626'], emblem: '#15803D' } },
  '275': { name: 'パレスチナ', region: '中東', accent: '#15803D', personality: 'defensive', flag: { type: 'h3', colors: ['#18181B', '#FFFFFF', '#15803D'] } },
  '414': { name: 'クウェート', region: '中東', accent: '#15803D', personality: 'merchant', flag: { type: 'h3', colors: ['#15803D', '#FFFFFF', '#DC2626'] } },
  '634': { name: 'カタール', region: '中東', accent: '#881337', personality: 'merchant', flag: { type: 'v2', colors: ['#FFFFFF', '#881337'] } },
  '784': { name: 'UAE', region: '中東', accent: '#15803D', personality: 'merchant', flag: { type: 'h3', colors: ['#15803D', '#FFFFFF', '#18181B'] } },
  '512': { name: 'オマーン', region: '中東', accent: '#DC2626', personality: 'merchant', flag: { type: 'h3', colors: ['#FFFFFF', '#DC2626', '#15803D'] } },
  '887': { name: 'イエメン', region: '中東', accent: '#DC2626', personality: 'aggressive', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#18181B'] } },
  '196': { name: 'キプロス', region: '中東', accent: '#D97706', personality: 'merchant', flag: { type: 'solid', bg: '#FFFFFF', emblem: '#D97706' } },
  '268': { name: 'ジョージア', region: 'コーカサス', accent: '#DC2626', personality: 'defensive', flag: { type: 'nordic', bg: '#FFFFFF', cross: '#DC2626' } },
  '051': { name: 'アルメニア', region: 'コーカサス', accent: '#DC2626', personality: 'defensive', flag: { type: 'h3', colors: ['#DC2626', '#1D4ED8', '#F59E0B'] } },
  '031': { name: 'アゼルバイジャン', region: 'コーカサス', accent: '#0284C7', personality: 'merchant', flag: { type: 'h3', colors: ['#0284C7', '#DC2626', '#16A34A'] } },

  // === EUROPE ===
  '826': { name: 'イギリス', region: '欧州', accent: '#1E3A8A', personality: 'merchant', playable: true, anchor: [-2.2, 54.0], flag: { type: 'solid', bg: '#1E3A8A' } },
  '372': { name: 'アイルランド', region: '欧州', accent: '#16A34A', personality: 'diplomatic', anchor: [-8.0, 53.3], flag: { type: 'v3', colors: ['#16A34A', '#FFFFFF', '#F97316'] } },
  '250': { name: 'フランス', region: '欧州', accent: '#2563EB', personality: 'diplomatic', playable: true, anchor: [2.2, 46.6], flag: { type: 'v3', colors: ['#1D4ED8', '#FFFFFF', '#DC2626'] } },
  '276': { name: 'ドイツ', region: '欧州', accent: '#D97706', personality: 'aggressive', playable: true, anchor: [10.4, 51.1], flag: { type: 'h3', colors: ['#18181B', '#DC2626', '#FACC15'] } },
  '724': { name: 'スペイン', region: '欧州', accent: '#DC2626', personality: 'merchant', anchor: [-3.7, 40.3], flag: { type: 'h3', colors: ['#DC2626', '#FACC15', '#DC2626'] } },
  '620': { name: 'ポルトガル', region: '欧州', accent: '#15803D', personality: 'merchant', anchor: [-8.2, 39.6], flag: { type: 'v2', colors: ['#15803D', '#DC2626'], emblem: '#FACC15' } },
  '380': { name: 'イタリア', region: '欧州', accent: '#16A34A', personality: 'merchant', anchor: [12.5, 42.8], flag: { type: 'v3', colors: ['#16A34A', '#FFFFFF', '#DC2626'] } },
  '616': { name: 'ポーランド', region: '欧州', accent: '#E11D48', personality: 'defensive', anchor: [19.4, 52.0], flag: { type: 'h2', colors: ['#FFFFFF', '#DC2626'] } },
  '804': { name: 'ウクライナ', region: '欧州', accent: '#0284C7', personality: 'defensive', anchor: [31.5, 49.0], flag: { type: 'h2', colors: ['#0284C7', '#FACC15'] } },
  '112': { name: 'ベラルーシ', region: '欧州', accent: '#DC2626', personality: 'defensive', anchor: [28.0, 53.6], flag: { type: 'h2', colors: ['#DC2626', '#16A34A'] } },
  '578': { name: 'ノルウェー', region: '欧州', accent: '#DC2626', personality: 'merchant', anchor: [9.0, 61.5], flag: { type: 'nordic', bg: '#DC2626', cross: '#FFFFFF', inner: '#1E3A8A' } },
  '752': { name: 'スウェーデン', region: '欧州', accent: '#0284C7', personality: 'diplomatic', anchor: [15.5, 62.0], flag: { type: 'nordic', bg: '#0284C7', cross: '#FACC15' } },
  '246': { name: 'フィンランド', region: '欧州', accent: '#1D4ED8', personality: 'defensive', anchor: [25.8, 63.2], flag: { type: 'nordic', bg: '#FFFFFF', cross: '#1E3A8A' } },
  '208': { name: 'デンマーク', region: '欧州', accent: '#DC2626', personality: 'merchant', anchor: [9.5, 56.0], flag: { type: 'nordic', bg: '#DC2626', cross: '#FFFFFF' } },
  '352': { name: 'アイスランド', region: '欧州', accent: '#1D4ED8', personality: 'defensive', anchor: [-19.0, 64.9], flag: { type: 'nordic', bg: '#1D4ED8', cross: '#FFFFFF', inner: '#DC2626' } },
  '528': { name: 'オランダ', region: '欧州', accent: '#EA580C', personality: 'merchant', anchor: [5.5, 52.2], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#1D4ED8'] } },
  '056': { name: 'ベルギー', region: '欧州', accent: '#D97706', personality: 'diplomatic', anchor: [4.5, 50.6], flag: { type: 'v3', colors: ['#18181B', '#FACC15', '#DC2626'] } },
  '442': { name: 'ルクセンブルク', region: '欧州', accent: '#0284C7', personality: 'merchant', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#0EA5E9'] } },
  '756': { name: 'スイス', region: '欧州', accent: '#DC2626', personality: 'defensive', anchor: [8.2, 46.8], flag: { type: 'solid', bg: '#DC2626' } },
  '040': { name: 'オーストリア', region: '欧州', accent: '#DC2626', personality: 'diplomatic', anchor: [14.2, 47.6], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#DC2626'] } },
  '203': { name: 'チェコ', region: '欧州', accent: '#1D4ED8', personality: 'merchant', anchor: [15.5, 49.8], flag: { type: 'h2', colors: ['#FFFFFF', '#DC2626'] } },
  '703': { name: 'スロバキア', region: '欧州', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h3', colors: ['#FFFFFF', '#1D4ED8', '#DC2626'] } },
  '348': { name: 'ハンガリー', region: '欧州', accent: '#16A34A', personality: 'defensive', anchor: [19.4, 47.1], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#16A34A'] } },
  '642': { name: 'ルーマニア', region: '欧州', accent: '#CA8A04', personality: 'defensive', anchor: [24.8, 45.9], flag: { type: 'v3', colors: ['#1D4ED8', '#FACC15', '#DC2626'] } },
  '498': { name: 'モルドバ', region: '欧州', accent: '#0284C7', personality: 'defensive', flag: { type: 'v3', colors: ['#1D4ED8', '#FACC15', '#DC2626'] } },
  '100': { name: 'ブルガリア', region: '欧州', accent: '#16A34A', personality: 'defensive', anchor: [25.2, 42.7], flag: { type: 'h3', colors: ['#FFFFFF', '#16A34A', '#DC2626'] } },
  '300': { name: 'ギリシャ', region: '欧州', accent: '#0284C7', personality: 'merchant', anchor: [22.0, 39.2], flag: { type: 'nordic', bg: '#0284C7', cross: '#FFFFFF' } },
  '688': { name: 'セルビア', region: '欧州', accent: '#B91C1C', personality: 'aggressive', flag: { type: 'h3', colors: ['#DC2626', '#1D4ED8', '#FFFFFF'] } },
  '191': { name: 'クロアチア', region: '欧州', accent: '#DC2626', personality: 'merchant', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#1D4ED8'] } },
  '705': { name: 'スロベニア', region: '欧州', accent: '#1D4ED8', personality: 'merchant', flag: { type: 'h3', colors: ['#FFFFFF', '#1D4ED8', '#DC2626'] } },
  '070': { name: 'ボスニア', region: '欧州', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'diag', c1: '#1E3A8A', c2: '#FACC15' } },
  '008': { name: 'アルバニア', region: '欧州', accent: '#DC2626', personality: 'defensive', flag: { type: 'solid', bg: '#DC2626', emblem: '#18181B' } },
  '807': { name: '北マケドニア', region: '欧州', accent: '#DC2626', personality: 'defensive', flag: { type: 'solid', bg: '#DC2626', emblem: '#FACC15' } },
  '499': { name: 'モンテネグロ', region: '欧州', accent: '#B91C1C', personality: 'defensive', flag: { type: 'solid', bg: '#DC2626', emblem: '#FACC15' } },
  '233': { name: 'エストニア', region: '欧州', accent: '#0284C7', personality: 'merchant', flag: { type: 'h3', colors: ['#0284C7', '#18181B', '#FFFFFF'] } },
  '428': { name: 'ラトビア', region: '欧州', accent: '#991B1B', personality: 'defensive', flag: { type: 'h3', colors: ['#991B1B', '#FFFFFF', '#991B1B'] } },
  '440': { name: 'リトアニア', region: '欧州', accent: '#CA8A04', personality: 'defensive', flag: { type: 'h3', colors: ['#FACC15', '#16A34A', '#DC2626'] } },

  // === AFRICA ===
  '818': { name: 'エジプト', region: 'アフリカ', accent: '#B45309', personality: 'defensive', anchor: [30.8, 26.8], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#18181B'], emblem: '#D97706' } },
  '434': { name: 'リビア', region: 'アフリカ', accent: '#15803D', personality: 'aggressive', anchor: [17.5, 27.0], flag: { type: 'h3', colors: ['#DC2626', '#18181B', '#15803D'] } },
  '788': { name: 'チュニジア', region: 'アフリカ', accent: '#DC2626', personality: 'merchant', flag: { type: 'solid', bg: '#DC2626', emblem: '#FFFFFF' } },
  '012': { name: 'アルジェリア', region: 'アフリカ', accent: '#15803D', personality: 'defensive', anchor: [2.5, 28.0], flag: { type: 'v2', colors: ['#15803D', '#FFFFFF'], emblem: '#DC2626' } },
  '504': { name: 'モロッコ', region: 'アフリカ', accent: '#B91C1C', personality: 'merchant', anchor: [-6.5, 32.0], flag: { type: 'solid', bg: '#DC2626', emblem: '#15803D' } },
  '732': { name: '西サハラ', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'h3', colors: ['#18181B', '#FFFFFF', '#15803D'] } },
  '478': { name: 'モーリタニア', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'solid', bg: '#15803D', emblem: '#FACC15' } },
  '466': { name: 'マリ', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'v3', colors: ['#16A34A', '#FACC15', '#DC2626'] } },
  '562': { name: 'ニジェール', region: 'アフリカ', accent: '#EA580C', personality: 'defensive', flag: { type: 'h3', colors: ['#F97316', '#FFFFFF', '#16A34A'], emblem: '#F97316' } },
  '148': { name: 'チャド', region: 'アフリカ', accent: '#1D4ED8', personality: 'aggressive', flag: { type: 'v3', colors: ['#1E3A8A', '#FACC15', '#DC2626'] } },
  '729': { name: 'スーダン', region: 'アフリカ', accent: '#15803D', personality: 'aggressive', anchor: [30.0, 15.8], flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#18181B'] } },
  '728': { name: '南スーダン', region: 'アフリカ', accent: '#0284C7', personality: 'defensive', flag: { type: 'h3', colors: ['#18181B', '#DC2626', '#16A34A'] } },
  '232': { name: 'エリトリア', region: 'アフリカ', accent: '#DC2626', personality: 'defensive', flag: { type: 'diag', c1: '#16A34A', c2: '#0EA5E9', stripe: '#DC2626' } },
  '262': { name: 'ジブチ', region: 'アフリカ', accent: '#0284C7', personality: 'merchant', flag: { type: 'h2', colors: ['#38BDF8', '#16A34A'] } },
  '231': { name: 'エチオピア', region: 'アフリカ', accent: '#15803D', personality: 'diplomatic', anchor: [40.0, 9.0], flag: { type: 'h3', colors: ['#16A34A', '#FACC15', '#DC2626'], emblem: '#1D4ED8' } },
  '706': { name: 'ソマリア', region: 'アフリカ', accent: '#0284C7', personality: 'merchant', anchor: [47.5, 5.5], flag: { type: 'solid', bg: '#38BDF8', emblem: '#FFFFFF' } },
  '404': { name: 'ケニア', region: 'アフリカ', accent: '#15803D', personality: 'merchant', anchor: [37.9, 0.5], flag: { type: 'h3', colors: ['#18181B', '#DC2626', '#15803D'] } },
  '800': { name: 'ウガンダ', region: 'アフリカ', accent: '#CA8A04', personality: 'defensive', flag: { type: 'h3', colors: ['#18181B', '#FACC15', '#DC2626'] } },
  '834': { name: 'タンザニア', region: 'アフリカ', accent: '#0284C7', personality: 'diplomatic', anchor: [35.0, -6.2], flag: { type: 'diag', c1: '#16A34A', c2: '#0284C7', stripe: '#18181B' } },
  '646': { name: 'ルワンダ', region: 'アフリカ', accent: '#0284C7', personality: 'merchant', flag: { type: 'h3', colors: ['#0EA5E9', '#FACC15', '#16A34A'] } },
  '108': { name: 'ブルンジ', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'diag', c1: '#DC2626', c2: '#16A34A', stripe: '#FFFFFF' } },
  '566': { name: 'ナイジェリア', region: 'アフリカ', accent: '#15803D', personality: 'merchant', anchor: [8.0, 9.2], flag: { type: 'v3', colors: ['#15803D', '#FFFFFF', '#15803D'] } },
  '288': { name: 'ガーナ', region: 'アフリカ', accent: '#CA8A04', personality: 'diplomatic', flag: { type: 'h3', colors: ['#DC2626', '#FACC15', '#15803D'], emblem: '#18181B' } },
  '384': { name: 'コートジボワール', region: 'アフリカ', accent: '#EA580C', personality: 'merchant', flag: { type: 'v3', colors: ['#F97316', '#FFFFFF', '#16A34A'] } },
  '686': { name: 'セネガル', region: 'アフリカ', accent: '#15803D', personality: 'diplomatic', flag: { type: 'v3', colors: ['#16A34A', '#FACC15', '#DC2626'], emblem: '#16A34A' } },
  '270': { name: 'ガンビア', region: 'アフリカ', accent: '#1D4ED8', personality: 'merchant', flag: { type: 'h3', colors: ['#DC2626', '#1D4ED8', '#16A34A'] } },
  '324': { name: 'ギニア', region: 'アフリカ', accent: '#DC2626', personality: 'defensive', flag: { type: 'v3', colors: ['#DC2626', '#FACC15', '#16A34A'] } },
  '624': { name: 'ギニアビサウ', region: 'アフリカ', accent: '#CA8A04', personality: 'defensive', flag: { type: 'h2', colors: ['#FACC15', '#16A34A'] } },
  '694': { name: 'シエラレオネ', region: 'アフリカ', accent: '#0284C7', personality: 'defensive', flag: { type: 'h3', colors: ['#16A34A', '#FFFFFF', '#0284C7'] } },
  '430': { name: 'リベリア', region: 'アフリカ', accent: '#DC2626', personality: 'diplomatic', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#DC2626'] } },
  '854': { name: 'ブルキナファソ', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'h2', colors: ['#DC2626', '#16A34A'], emblem: '#FACC15' } },
  '768': { name: 'トーゴ', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'h3', colors: ['#15803D', '#FACC15', '#15803D'] } },
  '204': { name: 'ベナン', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'h2', colors: ['#FACC15', '#DC2626'] } },
  '120': { name: 'カメルーン', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'v3', colors: ['#15803D', '#DC2626', '#FACC15'], emblem: '#FACC15' } },
  '140': { name: '中央アフリカ', region: 'アフリカ', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h3', colors: ['#1D4ED8', '#FFFFFF', '#FACC15'] } },
  '178': { name: 'コンゴ共和国', region: 'アフリカ', accent: '#16A34A', personality: 'defensive', flag: { type: 'diag', c1: '#16A34A', c2: '#DC2626', stripe: '#FACC15' } },
  '180': { name: 'コンゴ民主', region: 'アフリカ', accent: '#0284C7', personality: 'merchant', anchor: [23.6, -2.5], flag: { type: 'diag', c1: '#0284C7', c2: '#0284C7', stripe: '#DC2626' } },
  '266': { name: 'ガボン', region: 'アフリカ', accent: '#16A34A', personality: 'merchant', flag: { type: 'h3', colors: ['#16A34A', '#FACC15', '#0284C7'] } },
  '226': { name: '赤道ギニア', region: 'アフリカ', accent: '#16A34A', personality: 'defensive', flag: { type: 'h3', colors: ['#16A34A', '#FFFFFF', '#DC2626'] } },
  '024': { name: 'アンゴラ', region: 'アフリカ', accent: '#B91C1C', personality: 'aggressive', anchor: [17.8, -11.5], flag: { type: 'h2', colors: ['#DC2626', '#18181B'], emblem: '#FACC15' } },
  '894': { name: 'ザンビア', region: 'アフリカ', accent: '#15803D', personality: 'merchant', flag: { type: 'solid', bg: '#15803D', emblem: '#F97316' } },
  '454': { name: 'マラウイ', region: 'アフリカ', accent: '#18181B', personality: 'defensive', flag: { type: 'h3', colors: ['#18181B', '#DC2626', '#15803D'] } },
  '508': { name: 'モザンビーク', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'h3', colors: ['#15803D', '#18181B', '#FACC15'] } },
  '716': { name: 'ジンバブエ', region: 'アフリカ', accent: '#15803D', personality: 'defensive', flag: { type: 'h3', colors: ['#15803D', '#FACC15', '#DC2626'] } },
  '072': { name: 'ボツワナ', region: 'アフリカ', accent: '#0284C7', personality: 'merchant', flag: { type: 'h3', colors: ['#38BDF8', '#18181B', '#38BDF8'] } },
  '516': { name: 'ナミビア', region: 'アフリカ', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'diag', c1: '#1D4ED8', c2: '#16A34A', stripe: '#DC2626' } },
  '710': { name: '南アフリカ', region: 'アフリカ', accent: '#15803D', personality: 'merchant', anchor: [24.5, -29.0], flag: { type: 'h3', colors: ['#DC2626', '#15803D', '#1D4ED8'] } },
  '426': { name: 'レソト', region: 'アフリカ', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h3', colors: ['#1D4ED8', '#FFFFFF', '#16A34A'] } },
  '748': { name: 'エスワティニ', region: 'アフリカ', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h3', colors: ['#1D4ED8', '#DC2626', '#1D4ED8'] } },
  '450': { name: 'マダガスカル', region: 'アフリカ', accent: '#DC2626', personality: 'defensive', anchor: [46.8, -19.0], flag: { type: 'h2', colors: ['#DC2626', '#16A34A'] } },

  // === NORTH & CENTRAL AMERICA ===
  '124': { name: 'カナダ', region: '北米', accent: '#DC2626', personality: 'defensive', anchor: [-102.0, 56.5], flag: { type: 'v3', colors: ['#DC2626', '#FFFFFF', '#DC2626'] } },
  '304': { name: 'グリーンランド', region: '北米', accent: '#DC2626', personality: 'defensive', anchor: [-42.0, 71.0], flag: { type: 'h2', colors: ['#FFFFFF', '#DC2626'], emblem: '#DC2626' } },
  '840': { name: 'アメリカ', region: '北米', accent: '#2563EB', personality: 'aggressive', playable: true, anchor: [-98.5, 39.2], flag: { type: 'solid', bg: '#1E3A8A' } },
  '484': { name: 'メキシコ', region: '北米', accent: '#047857', personality: 'merchant', anchor: [-102.5, 23.8], flag: { type: 'v3', colors: ['#15803D', '#FFFFFF', '#DC2626'] } },
  '192': { name: 'キューバ', region: '中米', accent: '#1D4ED8', personality: 'defensive', anchor: [-79.2, 21.8], flag: { type: 'h3', colors: ['#1D4ED8', '#FFFFFF', '#1D4ED8'] } },
  '388': { name: 'ジャマイカ', region: '中米', accent: '#16A34A', personality: 'merchant', flag: { type: 'diag', c1: '#16A34A', c2: '#18181B', stripe: '#FACC15' } },
  '332': { name: 'ハイチ', region: '中米', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h2', colors: ['#1D4ED8', '#DC2626'] } },
  '214': { name: 'ドミニカ共和国', region: '中米', accent: '#1D4ED8', personality: 'merchant', flag: { type: 'nordic', bg: '#1D4ED8', cross: '#FFFFFF' } },
  '044': { name: 'バハマ', region: '中米', accent: '#06B6D4', personality: 'merchant', flag: { type: 'h3', colors: ['#06B6D4', '#FACC15', '#06B6D4'] } },
  '630': { name: 'プエルトリコ', region: '中米', accent: '#DC2626', personality: 'merchant', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#DC2626'] } },
  '320': { name: 'グアテマラ', region: '中米', accent: '#0284C7', personality: 'defensive', flag: { type: 'v3', colors: ['#38BDF8', '#FFFFFF', '#38BDF8'] } },
  '084': { name: 'ベリーズ', region: '中米', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'solid', bg: '#1D4ED8', emblem: '#FFFFFF' } },
  '340': { name: 'ホンジュラス', region: '中米', accent: '#0284C7', personality: 'defensive', flag: { type: 'h3', colors: ['#0284C7', '#FFFFFF', '#0284C7'] } },
  '222': { name: 'エルサルバドル', region: '中米', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h3', colors: ['#1D4ED8', '#FFFFFF', '#1D4ED8'] } },
  '558': { name: 'ニカラグア', region: '中米', accent: '#0284C7', personality: 'defensive', flag: { type: 'h3', colors: ['#0284C7', '#FFFFFF', '#0284C7'] } },
  '188': { name: 'コスタリカ', region: '中米', accent: '#1D4ED8', personality: 'diplomatic', flag: { type: 'h3', colors: ['#1D4ED8', '#DC2626', '#1D4ED8'] } },
  '591': { name: 'パナマ', region: '中米', accent: '#DC2626', personality: 'merchant', flag: { type: 'h2', colors: ['#FFFFFF', '#1D4ED8'] } },
  '780': { name: 'トリニダード', region: '中米', accent: '#DC2626', personality: 'merchant', flag: { type: 'diag', c1: '#DC2626', c2: '#DC2626', stripe: '#18181B' } },

  // === SOUTH AMERICA ===
  '076': { name: 'ブラジル', region: '南米', accent: '#15803D', personality: 'diplomatic', playable: true, anchor: [-52.0, -10.5], flag: { type: 'solid', bg: '#16A34A' } },
  '032': { name: 'アルゼンチン', region: '南米', accent: '#0284C7', personality: 'defensive', anchor: [-64.5, -35.0], flag: { type: 'h3', colors: ['#38BDF8', '#FFFFFF', '#38BDF8'] } },
  '152': { name: 'チリ', region: '南米', accent: '#DC2626', personality: 'merchant', anchor: [-70.5, -32.0], flag: { type: 'h2', colors: ['#FFFFFF', '#DC2626'] } },
  '170': { name: 'コロンビア', region: '南米', accent: '#CA8A04', personality: 'merchant', anchor: [-73.5, 4.0], flag: { type: 'h3', colors: ['#FACC15', '#1D4ED8', '#DC2626'] } },
  '862': { name: 'ベネズエラ', region: '南米', accent: '#CA8A04', personality: 'aggressive', anchor: [-66.5, 7.2], flag: { type: 'h3', colors: ['#FACC15', '#1D4ED8', '#DC2626'] } },
  '604': { name: 'ペルー', region: '南米', accent: '#DC2626', personality: 'defensive', anchor: [-75.5, -9.8], flag: { type: 'v3', colors: ['#DC2626', '#FFFFFF', '#DC2626'] } },
  '218': { name: 'エクアドル', region: '南米', accent: '#CA8A04', personality: 'merchant', flag: { type: 'h3', colors: ['#FACC15', '#1D4ED8', '#DC2626'] } },
  '068': { name: 'ボリビア', region: '南米', accent: '#15803D', personality: 'defensive', anchor: [-64.5, -16.8], flag: { type: 'h3', colors: ['#DC2626', '#FACC15', '#16A34A'] } },
  '600': { name: 'パラグアイ', region: '南米', accent: '#DC2626', personality: 'defensive', flag: { type: 'h3', colors: ['#DC2626', '#FFFFFF', '#1D4ED8'] } },
  '858': { name: 'ウルグアイ', region: '南米', accent: '#0284C7', personality: 'diplomatic', flag: { type: 'h3', colors: ['#FFFFFF', '#0284C7', '#FFFFFF'] } },
  '328': { name: 'ガイアナ', region: '南米', accent: '#16A34A', personality: 'defensive', flag: { type: 'solid', bg: '#16A34A', emblem: '#FACC15' } },
  '740': { name: 'スリナム', region: '南米', accent: '#16A34A', personality: 'defensive', flag: { type: 'h3', colors: ['#16A34A', '#DC2626', '#16A34A'] } },
  '238': { name: 'フォークランド', region: '南米', accent: '#1E3A8A', personality: 'defensive', flag: { type: 'solid', bg: '#1E3A8A' } },

  // === OCEANIA ===
  '036': { name: 'オーストラリア', region: 'オセアニア', accent: '#1E40AF', personality: 'defensive', anchor: [134.0, -25.0], flag: { type: 'solid', bg: '#1E3A8A' } },
  '554': { name: 'ニュージーランド', region: 'オセアニア', accent: '#1E3A8A', personality: 'diplomatic', anchor: [172.8, -41.5], flag: { type: 'solid', bg: '#1E3A8A' } },
  '598': { name: 'パプアニューギニア', region: 'オセアニア', accent: '#B91C1C', personality: 'defensive', anchor: [144.0, -6.2], flag: { type: 'diag', c1: '#DC2626', c2: '#18181B', stripe: '#FACC15' } },
  '242': { name: 'フィジー', region: 'オセアニア', accent: '#0EA5E9', personality: 'merchant', flag: { type: 'solid', bg: '#38BDF8' } },
  '090': { name: 'ソロモン諸島', region: 'オセアニア', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'diag', c1: '#1D4ED8', c2: '#16A34A', stripe: '#FACC15' } },
  '548': { name: 'バヌアツ', region: 'オセアニア', accent: '#16A34A', personality: 'defensive', flag: { type: 'h2', colors: ['#DC2626', '#16A34A'] } },
  '540': { name: 'ニューカレドニア', region: 'オセアニア', accent: '#1D4ED8', personality: 'defensive', flag: { type: 'h3', colors: ['#1D4ED8', '#DC2626', '#16A34A'] } },
};
