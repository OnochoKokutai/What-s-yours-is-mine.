import type { FocusId } from './hoiSystems';
import type { ResearchUnitType, UnitType } from './unitResearch';

export interface NationUnitText {
  name: string;
  shortName: string;
  desc: string;
}

export interface NationUnitFlavorSet {
  battleship: NationUnitText;
  transportShip: NationUnitText;
  fighter: NationUnitText;
  transportPlane: NationUnitText;
  bomber: NationUnitText;
}

export interface NationFocusOverride {
  name: string;
  shortDesc?: string;
}

export const DEFAULT_UNIT_FLAVOR: NationUnitFlavorSet = {
  battleship: {
    name: '主力戦艦',
    shortName: '戦艦',
    desc: '大口径主砲を備えた主力戦艦。隣接国や海越えの敵国へ圧倒的火力で強襲します。',
  },
  transportShip: {
    name: '輸送貨物船',
    shortName: '輸送船',
    desc: '大量生産された軍用輸送船。同盟国へ多くの援軍と物資を海上輸送します。',
  },
  fighter: {
    name: '主力戦闘機',
    shortName: '戦闘機',
    desc: '優れた航続力を持つ主力戦闘機。海や国境を越えて世界中の敵国へ強襲できます。',
  },
  transportPlane: {
    name: '軍用輸送機',
    shortName: '輸送機',
    desc: '双発の軍用輸送機。世界中のどの同盟国へも迅速に援軍を空輸できます。',
  },
  bomber: {
    name: '急降下爆撃機',
    shortName: '爆撃機',
    desc: '遠方の敵国へ急降下爆撃する主力爆撃機。先制砲撃が届かない遠距離へ大打撃を与えます。',
  },
};

export const NATION_UNIT_FLAVORS: Record<string, NationUnitFlavorSet> = {
  // 日本 (Japan)
  '392': {
    battleship: {
      name: '戦艦 大和',
      shortName: '大和',
      desc: '46cm主砲を備えた超弩級戦艦「大和」。隣接国や海越えの敵国へ圧倒的火力で強襲します。',
    },
    transportShip: {
      name: '戦時標準船',
      shortName: '標準船',
      desc: '大量生産された戦時標準型貨物船。同盟国へ多くの援軍と物資を海上輸送します。',
    },
    fighter: {
      name: '零式艦上戦闘機',
      shortName: '零戦',
      desc: '軽快な航続力を持つ零戦。海や国境を越えて世界中の敵国へ強襲できます。',
    },
    transportPlane: {
      name: '零式輸送機',
      shortName: '零式輸',
      desc: '双発の零式輸送機（L2D）。世界中のどの同盟国へも迅速に援軍を空輸できます。',
    },
    bomber: {
      name: '彗星六五型',
      shortName: '彗星六五型',
      desc: '遠方の敵国へ急降下爆撃する「彗星六五型」。先制砲撃が届かない遠距離へ大打撃を与えます。',
    },
  },
  // アメリカ合衆国 (USA)
  '840': {
    battleship: {
      name: 'アイオワ級戦艦',
      shortName: 'アイオワ',
      desc: '高速と16インチ主砲を兼ね備えた米海軍主力戦艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'リバティ船',
      shortName: 'リバティ',
      desc: '驚異的な速度で量産された戦時標準輸送船。世界中の同盟国へ大量の援軍を送ります。',
    },
    fighter: {
      name: 'P-51 マスタング',
      shortName: 'P-51',
      desc: '圧倒的な航続距離を誇る米軍の傑作護衛戦闘機。遠方の敵国へも強襲できます。',
    },
    transportPlane: {
      name: 'C-47 スカイトレイン',
      shortName: 'C-47',
      desc: '連合軍の補給を支えた名機。世界中の同盟国へ迅速に援軍を空輸します。',
    },
    bomber: {
      name: 'SBD ドーントレス',
      shortName: 'SBD',
      desc: '高い命中精度を誇る米海軍の主力急降下爆撃機。遠距離の敵国へ大打撃を与えます。',
    },
  },
  // イギリス (UK)
  '826': {
    battleship: {
      name: 'キング・ジョージ5世級',
      shortName: 'KGV級',
      desc: '大英帝国の制海権を守る主力戦艦。隣接国や海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'エンパイア型貨物船',
      shortName: 'エンパイア',
      desc: '大西洋船団を支えた英軍の輸送船。同盟国へ多くの援軍と物資を運びます。',
    },
    fighter: {
      name: 'スピットファイア',
      shortName: 'スピット',
      desc: 'バトル・オブ・ブリテンを戦い抜いた英国の象徴。優れた機動力で敵を強襲します。',
    },
    transportPlane: {
      name: 'ダコタ輸送機',
      shortName: 'ダコタ',
      desc: '英軍で広く運用された信頼性の高い双発輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'モスキート',
      shortName: 'モスキート',
      desc: '木製構造で驚異の高速を発揮した多用途爆撃機。遠距離の敵国へ奇襲爆撃します。',
    },
  },
  // ドイツ (Germany)
  '276': {
    battleship: {
      name: '戦艦 ビスマルク',
      shortName: 'ビスマルク',
      desc: '重装甲と38cm主砲を備えた独海軍の象徴。海上の敵国へ強力な一撃を加えます。',
    },
    transportShip: {
      name: 'ハンザ型輸送船',
      shortName: 'ハンザ船',
      desc: '独軍の補給を担う戦時標準貨物船。同盟国へ多くの援軍を海上輸送します。',
    },
    fighter: {
      name: 'Bf 109',
      shortName: 'Bf109',
      desc: 'ドイツ空軍の主力単発戦闘機。鋭い上昇力と火力で各地の敵国へ強襲します。',
    },
    transportPlane: {
      name: 'Ju 52',
      shortName: 'Ju52',
      desc: '三発の頑丈な主力輸送機。世界中の同盟国へ確実に援軍を空輸します。',
    },
    bomber: {
      name: 'Ju 87 スツーカ',
      shortName: 'スツーカ',
      desc: '電撃戦を象徴する急降下爆撃機。敵拠点の兵力と士気を大きく削ります。',
    },
  },
  // ソ連 / ロシア (USSR / Russia)
  '643': {
    battleship: {
      name: 'ガングート級戦艦',
      shortName: 'ガングート',
      desc: '北方と黒海を守るソ連海軍の主力戦艦。海越えの敵国へ砲火を浴びせます。',
    },
    transportShip: {
      name: '北方補給船団',
      shortName: '補給船',
      desc: '過酷な海域を越えて同盟国へ援軍と物資を届ける主力輸送船。',
    },
    fighter: {
      name: 'Yak-3',
      shortName: 'Yak-3',
      desc: '軽量高機動で恐れられたソ連の主力戦闘機。素早く敵国へ強襲します。',
    },
    transportPlane: {
      name: 'Li-2',
      shortName: 'Li-2',
      desc: '広大な戦線を結んだソ連の主力双発輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'IL-2 シュトゥルモヴィク',
      shortName: 'IL-2',
      desc: '「空飛ぶ戦車」と称された重装甲攻撃・爆撃機。敵兵力へ痛烈な打撃を与えます。',
    },
  },
  // フランス (France)
  '250': {
    battleship: {
      name: '戦艦 リシュリュー',
      shortName: 'リシュリュー',
      desc: '前方集中38cm砲を備えた仏海軍の精鋭戦艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '共和商船隊',
      shortName: '商船隊',
      desc: '地中海と植民地を結ぶ仏軍の輸送船団。同盟国へ援軍と物資を届けます。',
    },
    fighter: {
      name: 'D.520',
      shortName: 'D.520',
      desc: '洗練された空力を持つ仏空軍の主力戦闘機。高い運動性能で敵を強襲します。',
    },
    transportPlane: {
      name: 'Potez 650',
      shortName: 'Potez',
      desc: '植民地連絡と部隊輸送を担った仏軍輸送機。同盟国へ迅速に援軍を空輸します。',
    },
    bomber: {
      name: 'LN.401',
      shortName: 'LN.401',
      desc: '逆ガル翼を持つ仏軍の急降下爆撃機。遠距離の敵国へ精密爆撃を行います。',
    },
  },
  // イタリア (Italy)
  '380': {
    battleship: {
      name: '戦艦 ヴィットリオ・ヴェネト',
      shortName: 'ヴェネト',
      desc: '地中海艦隊の中核をなす高速主力戦艦。海上の敵国へ強襲します。',
    },
    transportShip: {
      name: '地中海輸送船',
      shortName: '輸送船',
      desc: '地中海航路で同盟国へ多くの援軍と物資を送り届ける主力輸送船。',
    },
    fighter: {
      name: 'C.202 フォルゴーレ',
      shortName: 'C.202',
      desc: '「稲妻」の名を持つ伊空軍の傑作戦闘機。高い高速性で敵国を強襲します。',
    },
    transportPlane: {
      name: 'SM.81',
      shortName: 'SM.81',
      desc: '信頼性の高い伊軍の三発輸送機。世界中の同盟国へ確実に援軍を空輸します。',
    },
    bomber: {
      name: 'SM.79 スパルヴィエロ',
      shortName: 'SM.79',
      desc: '三発の高速雷撃・爆撃機。遠方の敵拠点へ大打撃を与えます。',
    },
  },
  // 中華民国 / 中国 (China)
  '156': {
    battleship: {
      name: '海容級巡洋艦',
      shortName: '海容級',
      desc: '沿岸防衛と海戦を担う中華艦隊の主力艦。海越えの敵国へ攻撃します。',
    },
    transportShip: {
      name: '長江輸送船',
      shortName: '長江船',
      desc: '河川と沿岸で兵員・物資を大量輸送する輸送船。同盟国へ援軍を送ります。',
    },
    fighter: {
      name: 'P-40 ウォーホーク',
      shortName: 'P-40',
      desc: '義勇隊と空軍を支えた堅牢な主力戦闘機。各地の敵国へ強襲します。',
    },
    transportPlane: {
      name: 'C-46 コマンドー',
      shortName: 'C-46',
      desc: '険しい山岳を越えて物資を運んだ大型輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'SB-2 爆撃機',
      shortName: 'SB-2',
      desc: '高速を活かした主力双発爆撃機。遠方の敵国へ打撃を与えます。',
    },
  },
  // ポーランド (Poland)
  '616': {
    battleship: {
      name: '駆逐艦 ブリスカヴィツァ',
      shortName: 'ブリスカ',
      desc: 'バルト海の快速主力艦。海越えの敵国へ俊敏に強襲します。',
    },
    transportShip: {
      name: 'バルト補給船',
      shortName: '補給船',
      desc: '同盟国へ援軍と補給物資を届ける輸送船団。',
    },
    fighter: {
      name: 'PZL P.11',
      shortName: 'P.11',
      desc: 'ガル翼が特徴のポーランド主力戦闘機。果敢に敵国へ出撃します。',
    },
    transportPlane: {
      name: 'LWD ズフ',
      shortName: 'ズフ',
      desc: '前線と後方を結ぶ連絡輸送機。同盟国へ援軍を空輸します。',
    },
    bomber: {
      name: 'PZL.37 ウォシ',
      shortName: 'ウォシ',
      desc: '洗練された設計で知られる主力双発爆撃機。遠距離の敵国へ爆撃します。',
    },
  },
  // カナダ (Canada)
  '124': {
    battleship: {
      name: 'トライバル級駆逐艦',
      shortName: 'トライバル',
      desc: '大西洋で護衛・戦闘を担う主力艦艇。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'パーク型貨物船',
      shortName: 'パーク船',
      desc: 'カナダで大量建造された戦時輸送船。同盟国へ多くの援軍を送ります。',
    },
    fighter: {
      name: 'ハリケーン Mk.XII',
      shortName: 'ハリケーン',
      desc: '頑丈で整備性の高い主力戦闘機。遠方の敵国へ強襲します。',
    },
    transportPlane: {
      name: 'ノースマン',
      shortName: 'ノースマン',
      desc: '苛酷な環境でも運航できる汎用輸送機。同盟国へ援軍を空輸します。',
    },
    bomber: {
      name: 'ランカスター',
      shortName: 'ランカスター',
      desc: '巨大な搭載量を誇る主力重爆撃機。遠距離の敵拠点へ大打撃を与えます。',
    },
  },
  // オーストラリア (Australia)
  '036': {
    battleship: {
      name: 'カウンティ級重巡',
      shortName: 'カウンティ',
      desc: '太平洋・インド洋を駆ける豪海軍の主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '太平洋輸送船',
      shortName: '輸送船',
      desc: '広大な太平洋で同盟国へ援軍を送り届ける主力輸送船。',
    },
    fighter: {
      name: 'ブーメラン',
      shortName: 'ブーメラン',
      desc: '国産で緊急開発された主力戦闘機。敵国へ果敢に強襲します。',
    },
    transportPlane: {
      name: 'ダコタ輸送機',
      shortName: 'ダコタ',
      desc: '島嶼戦線を結んだ主力輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'ボーファイター',
      shortName: 'ボーファイター',
      desc: '強火力で知られた双発襲撃・爆撃機。遠方の敵国へ痛打を与えます。',
    },
  },
  // トルコ (Turkey)
  '792': {
    battleship: {
      name: '巡洋戦艦 ヤウズ',
      shortName: 'ヤウズ',
      desc: '黒海と海峡に威容を誇る主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '海峡輸送船',
      shortName: '輸送船',
      desc: '海峡と地中海を結ぶ主力輸送船。同盟国へ援軍を届けます。',
    },
    fighter: {
      name: 'ホーカー・ハリケーン',
      shortName: 'ハリケーン',
      desc: 'トルコ空軍の主力として運用された堅牢な戦闘機。敵国へ強襲します。',
    },
    transportPlane: {
      name: 'Ju 52',
      shortName: 'Ju52',
      desc: '国内と前線を結ぶ三発輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'フェアリー・バトル',
      shortName: 'バトル',
      desc: '軽快な単発爆撃機。遠方の敵国へ打撃を与えます。',
    },
  },
  // ブラジル (Brazil)
  '076': {
    battleship: {
      name: 'ミナス・ジェライス級',
      shortName: 'ミナス級',
      desc: '南大西洋を代表する主力弩級戦艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '大西洋輸送船',
      shortName: '輸送船',
      desc: '遠征軍と補給物資を同盟国へ運ぶ主力輸送船。',
    },
    fighter: {
      name: 'P-47 サンダーボルト',
      shortName: 'P-47',
      desc: '重装甲と強火力を誇る主力戦闘爆撃機。遠方の敵国へ強襲します。',
    },
    transportPlane: {
      name: 'C-47 スカイトレイン',
      shortName: 'C-47',
      desc: '南米と戦線を結ぶ信頼の双発輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'A-20 ハボック',
      shortName: 'A-20',
      desc: '高速の双発攻撃・爆撃機。遠距離の敵国へ爆撃します。',
    },
  },
  // インド (India)
  '356': {
    battleship: {
      name: 'リアンダー級巡洋艦',
      shortName: 'リアンダー',
      desc: 'インド洋の制海権を守る主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'インド洋補給船',
      shortName: '補給船',
      desc: '大洋を越えて同盟国へ援軍と物資を輸送します。',
    },
    fighter: {
      name: 'ホーカー・テンペスト',
      shortName: 'テンペスト',
      desc: '圧倒的な高速性を誇る主力戦闘機。敵国へ鋭く強襲します。',
    },
    transportPlane: {
      name: 'C-47 ダコタ',
      shortName: 'ダコタ',
      desc: 'ビルマ戦線などの輸送を支えた双発機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'ブレンハイム',
      shortName: 'ブレンハイム',
      desc: '迅速に展開できる主力双発爆撃機。遠方の敵国へ打撃を与えます。',
    },
  },
  // 韓国 (South Korea)
  '410': {
    battleship: {
      name: '世宗大王級イージス艦',
      shortName: '世宗大王',
      desc: '強大な火力を誇る主力艦艇。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '沿岸輸送船',
      shortName: '輸送船',
      desc: '同盟国へ迅速に援軍と物資を届ける輸送船。',
    },
    fighter: {
      name: 'F-51D マスタング',
      shortName: 'F-51',
      desc: '歴史を刻んだ主力戦闘機。海や国境を越えて敵国へ強襲します。',
    },
    transportPlane: {
      name: 'C-47 輸送機',
      shortName: 'C-47',
      desc: '長距離空輸を担う主力輸送機。世界中の同盟国へ援軍を届けます。',
    },
    bomber: {
      name: 'T-6 テキサン',
      shortName: 'T-6',
      desc: '対地支援で活躍した航空機。遠方の敵国へ打撃を与えます。',
    },
  },
  // オーストリア / オーストリア=ハンガリー (Austria)
  '040': {
    battleship: {
      name: 'テゲトフ級戦艦',
      shortName: 'テゲトフ',
      desc: 'アドリア海を守る帝国主力戦艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'アドリア輸送船',
      shortName: '輸送船',
      desc: '同盟国へ援軍と補給物資を運ぶ主力輸送船。',
    },
    fighter: {
      name: 'アルバトロス D.III',
      shortName: 'D.III',
      desc: '空を駆け抜けた主力複葉戦闘機。敵国へ果敢に強襲します。',
    },
    transportPlane: {
      name: 'Ju 52',
      shortName: 'Ju52',
      desc: '山岳を越えて援軍を届ける三発輸送機。',
    },
    bomber: {
      name: 'ゴータ爆撃機',
      shortName: 'ゴータ',
      desc: '戦略爆撃の草分けとなる大型爆撃機。遠距離の敵国へ打撃を与えます。',
    },
  },
  // スウェーデン (Sweden)
  '752': {
    battleship: {
      name: 'スヴェリエ級海防戦艦',
      shortName: 'スヴェリエ',
      desc: '北欧海域を守る精鋭主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'バルト商船',
      shortName: 'バルト船',
      desc: 'バルト海を通じて同盟国へ援軍と物資を運びます。',
    },
    fighter: {
      name: 'FFVS J22',
      shortName: 'J22',
      desc: 'スウェーデン独自の軽量主力戦闘機。敵国へ素早く強襲します。',
    },
    transportPlane: {
      name: 'Tp 79',
      shortName: 'Tp79',
      desc: '北欧を結ぶ主力輸送機。世界中の同盟国へ援軍を空輸します。',
    },
    bomber: {
      name: 'サーブ 17',
      shortName: 'サーブ17',
      desc: '北欧の過酷な空を飛ぶ国産急降下爆撃機。遠方の敵国へ打撃を与えます。',
    },
  },
  // フィンランド (Finland)
  '246': {
    battleship: {
      name: 'イルマリネン級海防戦艦',
      shortName: 'イルマリネン',
      desc: '厳寒の海域を守るフィンランド主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'フィンランド輸送船',
      shortName: '輸送船',
      desc: 'バルト海を越えて同盟国へ援軍を輸送します。',
    },
    fighter: {
      name: 'B-239 バッファロー',
      shortName: 'バッファロー',
      desc: '北欧の空で驚異の戦果を挙げた主力戦闘機。',
    },
    transportPlane: {
      name: 'DC-2',
      shortName: 'DC-2',
      desc: '同盟国へ確実に援軍を届ける双発輸送機。',
    },
    bomber: {
      name: 'ブレンハイム',
      shortName: 'ブレンハイム',
      desc: '遠距離の敵国へ精密爆撃を加える主力爆撃機。',
    },
  },
  // オランダ (Netherlands)
  '528': {
    battleship: {
      name: 'デ・ロイテル級巡洋艦',
      shortName: 'ロイテル',
      desc: '東印度と欧州を結ぶ主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '東印度商船',
      shortName: '東印度船',
      desc: '海洋貿易を支える輸送船団。同盟国へ多くの援軍を送ります。',
    },
    fighter: {
      name: 'フォッカー D.XXI',
      shortName: 'D.XXI',
      desc: '堅牢で整備性に優れた主力戦闘機。敵国へ果敢に強襲します。',
    },
    transportPlane: {
      name: 'フォッカー F.VII',
      shortName: 'F.VII',
      desc: '長距離路線で活躍した信頼の輸送機。世界中の同盟国へ空輸します。',
    },
    bomber: {
      name: 'フォッカー T.V',
      shortName: 'T.V',
      desc: '双発の主力爆撃機。遠距離の敵国へ打撃を与えます。',
    },
  },
  // スペイン (Spain)
  '724': {
    battleship: {
      name: 'カナリアス級重巡',
      shortName: 'カナリアス',
      desc: '大西洋と地中海を守る主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: 'イベリア輸送船',
      shortName: '輸送船',
      desc: '同盟国へ援軍と補給物資を運ぶ主力輸送船。',
    },
    fighter: {
      name: 'I-16 モスカ',
      shortName: 'I-16',
      desc: '俊敏な旋回を誇る主力戦闘機。敵国へ素早く強襲します。',
    },
    transportPlane: {
      name: 'Ju 52',
      shortName: 'Ju52',
      desc: '頑丈な三発輸送機。世界中の同盟国へ援軍を空輸します。',
    },
    bomber: {
      name: 'He 111',
      shortName: 'He111',
      desc: '主力双発爆撃機。遠方の敵国へ大打撃を与えます。',
    },
  },
  // ルーマニア (Romania)
  '642': {
    battleship: {
      name: 'レジェーレ級駆逐艦',
      shortName: 'レジェーレ',
      desc: '黒海の制海権を守る主力艦。海越えの敵国へ強襲します。',
    },
    transportShip: {
      name: '黒海輸送船',
      shortName: '黒海船',
      desc: '黒海航路で同盟国へ援軍と物資を輸送します。',
    },
    fighter: {
      name: 'IAR 80',
      shortName: 'IAR80',
      desc: 'ルーマニア独自の洗練された主力戦闘機。敵国へ鋭く強襲します。',
    },
    transportPlane: {
      name: 'S.79',
      shortName: 'S.79',
      desc: '前線への輸送を担う三発輸送機。',
    },
    bomber: {
      name: 'IAR 39',
      shortName: 'IAR39',
      desc: '偵察と爆撃をこなす主力航空機。遠方の敵国へ打撃を与えます。',
    },
  },
  // ハンガリー (Hungary)
  '348': {
    battleship: {
      name: 'ドナウ砲艦隊',
      shortName: '砲艦隊',
      desc: '内陸水路と沿岸を守る主力艦隊。',
    },
    transportShip: {
      name: 'ドナウ輸送船',
      shortName: '輸送船',
      desc: '同盟国へ援軍と物資を届ける主力輸送船。',
    },
    fighter: {
      name: 'ヘヤ II',
      shortName: 'ヘヤII',
      desc: 'ハンガリー空軍の主力戦闘機。敵国へ果敢に強襲します。',
    },
    transportPlane: {
      name: 'Ju 52',
      shortName: 'Ju52',
      desc: '頑丈な三発輸送機。同盟国へ援軍を空輸します。',
    },
    bomber: {
      name: 'Ca.135',
      shortName: 'Ca.135',
      desc: '遠方の敵国へ打撃を与える主力双発爆撃機。',
    },
  },
};

export function getNationUnitFlavor(
  nationId: string | undefined | null,
  unit: ResearchUnitType
): NationUnitText {
  if (nationId && NATION_UNIT_FLAVORS[nationId]) {
    return NATION_UNIT_FLAVORS[nationId][unit];
  }
  return DEFAULT_UNIT_FLAVOR[unit];
}

export function getNationUnitName(
  nationId: string | undefined | null,
  unit: UnitType,
  short = false
): string {
  if (unit === 'infantry') return '歩兵';
  const f = getNationUnitFlavor(nationId, unit);
  return short ? f.shortName : f.name;
}

export const NATION_FOCUS_OVERRIDES: Record<string, Partial<Record<FocusId, NationFocusOverride>>> = {
  // 日本
  '392': {
    ind_1: { name: '財閥振興' },
    ind_2: { name: '国家総動員' },
    ind_3: { name: '大東亜工業圏' },
    arm_1: { name: '陸軍近代化' },
    arm_2: { name: '大陸兵站線' },
    arm_3: { name: '精鋭師団編成' },
    nav_1: { name: '海軍工廠拡張' },
    nav_2: { name: '大和・零戦量産' },
    nav_3: { name: '第一航空艦隊' },
    dip_1: { name: '大東亜外交' },
    dip_2: { name: '三国同盟強化' },
    dip_3: { name: '東亜新秩序' },
  },
  // アメリカ合衆国
  '840': {
    ind_1: { name: 'ニューディール' },
    ind_2: { name: '民主主義の兵器廠' },
    ind_3: { name: '超大国経済' },
    arm_1: { name: '陸軍大拡張' },
    arm_2: { name: '大西洋補給網' },
    arm_3: { name: '機甲師団編成' },
    nav_1: { name: '二大洋海軍法' },
    nav_2: { name: 'アイオワ・P-51' },
    nav_3: { name: '機動艦隊構想' },
    dip_1: { name: '善隣外交' },
    dip_2: { name: 'レンドリース法' },
    dip_3: { name: '国際連合構想' },
  },
  // ドイツ
  '276': {
    ind_1: { name: 'アウトバーン計画' },
    ind_2: { name: '四カ年計画' },
    ind_3: { name: '総力戦工業' },
    arm_1: { name: '再軍備宣言' },
    arm_2: { name: '電撃戦ドクトリン' },
    arm_3: { name: '国防軍精鋭化' },
    nav_1: { name: 'Z計画造船' },
    nav_2: { name: 'ビスマルク・Bf109' },
    nav_3: { name: 'ルフトヴァッフェ' },
    dip_1: { name: 'ラインラント外交' },
    dip_2: { name: '鋼鉄協約' },
    dip_3: { name: '欧州新秩序' },
  },
  // イギリス
  '826': {
    ind_1: { name: '帝国特恵経済' },
    ind_2: { name: '戦時生産省' },
    ind_3: { name: '英連邦工業網' },
    arm_1: { name: '遠征軍再編' },
    arm_2: { name: '護送船団体制' },
    arm_3: { name: '精鋭機甲軍' },
    nav_1: { name: '王立造船拡張' },
    nav_2: { name: 'スピットファイア量産' },
    nav_3: { name: '海軍航空隊' },
    dip_1: { name: '外交方針転換' },
    dip_2: { name: '大西洋憲章' },
    dip_3: { name: '連合国統帥部' },
  },
  // ソ連 / ロシア
  '643': {
    ind_1: { name: '五カ年計画' },
    ind_2: { name: 'ウラル疎開工場' },
    ind_3: { name: '赤色重工業' },
    arm_1: { name: '赤軍大改革' },
    arm_2: { name: '縦深作戦理論' },
    arm_3: { name: '親衛師団編成' },
    nav_1: { name: '赤色艦隊計画' },
    nav_2: { name: 'Yak-3・IL-2量産' },
    nav_3: { name: '戦略爆撃隊' },
    dip_1: { name: '集団安全保障' },
    dip_2: { name: '統一戦線結成' },
    dip_3: { name: '国際主導権' },
  },
  // フランス
  '250': {
    ind_1: { name: '人民戦線改革' },
    ind_2: { name: '国有軍需廠' },
    ind_3: { name: '仏帝国経済圏' },
    arm_1: { name: 'マジノ線強化' },
    arm_2: { name: '機動防御網' },
    arm_3: { name: '仏精鋭師団' },
    nav_1: { name: '地中海艦隊計画' },
    nav_2: { name: 'リシュリュー・D.520' },
    nav_3: { name: '海軍航空刷新' },
    dip_1: { name: '小協商連携' },
    dip_2: { name: '英仏最高会議' },
    dip_3: { name: '欧州協調主導' },
  },
  // イタリア
  '380': {
    ind_1: { name: '干拓・公共事業' },
    ind_2: { name: '企業国家経済' },
    ind_3: { name: '地中海工業圏' },
    arm_1: { name: '王立陸軍刷新' },
    arm_2: { name: '北アフリカ兵站' },
    arm_3: { name: '精鋭歩兵軍' },
    nav_1: { name: '我らの海艦隊' },
    nav_2: { name: 'ヴェネト・C.202' },
    nav_3: { name: '雷撃航空隊' },
    dip_1: { name: 'バルカン外交' },
    dip_2: { name: '枢軸協力強化' },
    dip_3: { name: '新ローマ帝国' },
  },
  // 中国 / 中華民国
  '156': {
    ind_1: { name: '実業建設運動' },
    ind_2: { name: '奥地軍需工業' },
    ind_3: { name: '抗戦経済確立' },
    arm_1: { name: '中央軍整編' },
    arm_2: { name: '西南補給ルート' },
    arm_3: { name: '精鋭中央師団' },
    nav_1: { name: '航空委員会拡充' },
    nav_2: { name: 'P-40義勇航空隊' },
    nav_3: { name: '防空網整備' },
    dip_1: { name: '統一戦線外交' },
    dip_2: { name: '連合国援華交渉' },
    dip_3: { name: '四大国地位確立' },
  },
  // ポーランド
  '616': {
    ind_1: { name: '中央工業地区' },
    ind_2: { name: '国有兵器廠' },
    ind_3: { name: '産業近代化' },
    arm_1: { name: '国境防衛強化' },
    arm_2: { name: '騎兵機動隊' },
    arm_3: { name: '精鋭歩兵師団' },
    nav_1: { name: 'グディニャ軍港' },
    nav_2: { name: 'P.11・ウォシ増産' },
    nav_3: { name: '空軍防衛網' },
    dip_1: { name: '西側同盟強化' },
    dip_2: { name: '英仏保障条約' },
    dip_3: { name: '中欧連盟構想' },
  },
  // カナダ
  '124': {
    ind_1: { name: '資源開発計画' },
    ind_2: { name: '戦時工業拡充' },
    ind_3: { name: '北米兵器廠' },
    arm_1: { name: '海外派遣軍編成' },
    arm_2: { name: '大西洋護送支援' },
    arm_3: { name: '加機甲師団' },
    nav_1: { name: '護衛艦増産' },
    nav_2: { name: 'ハリケーン量産' },
    nav_3: { name: '英連邦航空訓練' },
    dip_1: { name: '英連邦連携' },
    dip_2: { name: '大西洋共同防衛' },
    dip_3: { name: '戦後国際協調' },
  },
  // オーストラリア
  '036': {
    ind_1: { name: '資源農工振興' },
    ind_2: { name: '南半球軍需廠' },
    ind_3: { name: '太平洋経済圏' },
    arm_1: { name: '豪州帝国軍編成' },
    arm_2: { name: '島嶼兵站整備' },
    arm_3: { name: '精鋭歩兵隊' },
    nav_1: { name: 'シドニー工廠' },
    nav_2: { name: 'ブーメラン増産' },
    nav_3: { name: '海空哨戒網' },
    dip_1: { name: '英連邦外交' },
    dip_2: { name: '太平洋安保連携' },
    dip_3: { name: '南太平洋主導権' },
  },
  // トルコ
  '792': {
    ind_1: { name: '工業五カ年計画' },
    ind_2: { name: 'アナトリア鉄道' },
    ind_3: { name: '産業自立達成' },
    arm_1: { name: '国軍近代化' },
    arm_2: { name: '海峡防衛兵站' },
    arm_3: { name: '精鋭山岳師団' },
    nav_1: { name: '黒海艦隊整備' },
    nav_2: { name: 'ハリケーン導入' },
    nav_3: { name: '防空司令部' },
    dip_1: { name: '中立均衡外交' },
    dip_2: { name: 'バルカン協商' },
    dip_3: { name: '海峡主権確立' },
  },
  // ブラジル
  '076': {
    ind_1: { name: '工業化政策' },
    ind_2: { name: '製鉄所建設' },
    ind_3: { name: '南米経済大国' },
    arm_1: { name: '遠征軍編成' },
    arm_2: { name: '大西洋補給港' },
    arm_3: { name: '精鋭歩兵師団' },
    nav_1: { name: '海軍刷新計画' },
    nav_2: { name: 'P-47航空隊' },
    nav_3: { name: '哨戒航空網' },
    dip_1: { name: '汎米連帯外交' },
    dip_2: { name: '米伯防衛協定' },
    dip_3: { name: '南米主導権' },
  },
  // 韓国
  '410': {
    ind_1: { name: '基幹産業振興' },
    ind_2: { name: '重化学工業化' },
    ind_3: { name: '輸出大国化' },
    arm_1: { name: '国防軍整備' },
    arm_2: { name: '補給線近代化' },
    arm_3: { name: '精鋭機械化師団' },
    nav_1: { name: '海軍艦隊創設' },
    nav_2: { name: 'F-51航空隊' },
    nav_3: { name: '防空レーダー網' },
    dip_1: { name: '同盟外交強化' },
    dip_2: { name: '安全保障協力' },
    dip_3: { name: '国際協調主導' },
  },
  // インド
  '356': {
    ind_1: { name: 'インフラ整備' },
    ind_2: { name: '兵站工廠拡充' },
    ind_3: { name: '亜大陸工業圏' },
    arm_1: { name: '陸軍再編' },
    arm_2: { name: '東部補給線' },
    arm_3: { name: '精鋭山岳師団' },
    nav_1: { name: '沿岸防衛艦隊' },
    nav_2: { name: 'テンペスト隊' },
    nav_3: { name: 'インド洋航空網' },
    dip_1: { name: '連邦内交渉' },
    dip_2: { name: '連合国協調' },
    dip_3: { name: '亜大陸自立外交' },
  },
  // オーストリア / オーストリア=ハンガリー
  '040': {
    ind_1: { name: '鉄道・鉱業振興' },
    ind_2: { name: '軍需工業拡大' },
    ind_3: { name: '帝国経済再興' },
    arm_1: { name: '統帥部改革' },
    arm_2: { name: '山岳兵站強化' },
    arm_3: { name: '帝国精鋭師団' },
    nav_1: { name: 'アドリア造船廠' },
    nav_2: { name: 'テゲトフ・D.III' },
    nav_3: { name: '帝国航空隊' },
    dip_1: { name: '中欧均衡外交' },
    dip_2: { name: '三国同盟連携' },
    dip_3: { name: 'ドナウ主導権' },
  },
};

export function getNationFocusName(
  nationId: string | undefined | null,
  focusId: FocusId,
  fallbackName: string
): string {
  if (nationId) {
    const ov = NATION_FOCUS_OVERRIDES[nationId]?.[focusId];
    if (ov?.name) return ov.name;
  }
  return fallbackName;
}
