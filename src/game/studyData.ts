import { STUDY_ENRICHMENT } from './studyEnrichment';

export type StudyScenarioId = 'ww1' | 'ww2';

export interface StudyAttackAnim {
  from: string;
  to: string;
  owner: string;
  troopsLabel: string; // e.g. '45万'
  speed?: number;      // progress/sec (default ~0.34 so viewers can easily watch)
  delay?: number;      // seconds after chapter starts
  reinforce?: boolean; // true = add troops to ally instead of damaging enemy
  damage?: number;     // explicit defender loss override in real troops
  capture?: boolean;   // true = flip territory owner on arrival
}

export interface StudyShellAnim {
  from: string;
  to: string;
  owner: string;
  kind: 'artillery' | 'nuke';
  delay?: number;
  duration?: number;
  damage?: number;     // explicit target loss in real troops
}

export interface StudyBubbleAnim {
  provinceId: string;
  text: string;
  tone: 'normal' | 'war' | 'peace' | 'panic' | 'gold';
}

export interface StudyQuiz {
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
}

export interface StudyForceEntry {
  nationId: string;
  label: string;
  side: 'axis_central' | 'allies_entente' | 'neutral';
  troopsLabel: string; // e.g. '320万'
}

export interface StudyChapter {
  id: string;
  dateLabel: string;
  phase: '開戦' | '拡大' | '膠着' | '転換点' | '反攻' | '終戦';
  title: string;
  summary: string;
  background?: string;
  aftermath?: string;
  casualties?: string;
  timeline?: Array<{ date: string; event: string }>;
  points: string[];
  keywords: Array<{ term: string; desc: string }>;
  camera: { focus: string; zoom: number };
  // Province ownership overrides applied on top of the scenario's initialOwners
  owners?: Record<string, string>;
  // Alliances & wars to reflect the exact diplomatic blocs of this chapter
  alliances: Array<[string, string]>;
  wars: Array<[string, string]>;
  // Historical troop counts displayed inside Country Ball badges on the map
  troopLabels: Record<string, string>;
  // Side summary cards shown in the study panel
  forces: StudyForceEntry[];
  // Animated marching Country Balls showing the real frontlines
  attacks: StudyAttackAnim[];
  // Optional artillery barrages / strategic strikes / atomic strikes
  shells?: StudyShellAnim[];
  // Key capital bubbles
  bubbles?: StudyBubbleAnim[];
  quiz: StudyQuiz;
  extraQuizzes?: StudyQuiz[];
  captureOnHit?: Record<string, string>;
}

export function formatTroopCount(n: number): string {
  if (n >= 10000) {
    const man = Math.round(n / 10000);
    return `${man}万`;
  }
  return `${n.toLocaleString()}`;
}

export function parseTroopLabel(label: string | undefined): number | null {
  if (!label) return null;
  const manMatch = label.match(/(\d+(?:\.\d+)?)\s*万/);
  if (manMatch) {
    return Math.round(parseFloat(manMatch[1]) * 10000);
  }
  // Ignore calendar dates or non-numeric status strings like '5月降伏', '8月終戦', '中立', '独占領'
  if (/[月年占領中立休戦解体戦勝離脱解放独立終戦降伏混乱]/.test(label)) {
    return null;
  }
  const numMatch = label.replace(/,/g, '').match(/^(\d+)$/);
  if (numMatch) {
    const val = parseInt(numMatch[1], 10);
    return val > 0 ? val : null;
  }
  return null;
}

export function formatJapaneseTroops(n: number): string {
  const clamped = Math.max(0, Math.round(n));
  if (clamped >= 100000) {
    return `${Math.round(clamped / 10000)}万`;
  }
  if (clamped >= 10000) {
    const val = clamped / 10000;
    return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}万`;
  }
  return clamped.toLocaleString();
}

const ENRICHED_CACHE: Partial<Record<StudyScenarioId, StudyChapter[]>> = {};

export function getStudyChapters(scenario: StudyScenarioId): StudyChapter[] {
  const cached = ENRICHED_CACHE[scenario];
  if (cached) return cached;
  const merged = STUDY_DATA[scenario].map((ch) => {
    const extra = STUDY_ENRICHMENT[ch.id];
    if (!extra) return ch;
    const captureMap = extra.captureOnHit ?? {};
    const combinedAttacks: StudyAttackAnim[] = [
      ...ch.attacks,
      ...(extra.waveAttacks ?? []),
    ].map((atk) => {
      if (captureMap[atk.to] && captureMap[atk.to] === atk.owner) {
        return { ...atk, capture: true };
      }
      return atk;
    });
    const combinedShells: StudyShellAnim[] = [
      ...(ch.shells ?? []),
      ...(extra.waveShells ?? []),
    ];
    return {
      ...ch,
      background: extra.background,
      aftermath: extra.aftermath,
      casualties: extra.casualties,
      timeline: extra.timeline,
      points: [...ch.points, ...extra.extraPoints],
      keywords: [...ch.keywords, ...extra.extraKeywords],
      attacks: combinedAttacks,
      shells: combinedShells.length > 0 ? combinedShells : ch.shells,
      extraQuizzes: extra.extraQuizzes,
      captureOnHit: extra.captureOnHit,
    };
  });
  ENRICHED_CACHE[scenario] = merged;
  return merged;
}

export const STUDY_DATA: Record<StudyScenarioId, StudyChapter[]> = {
  ww1: [
    {
      id: 'ww1-1',
      dateLabel: '1914年6〜8月',
      phase: '開戦',
      title: 'サラエボ事件と大戦の勃発',
      summary:
        'ボスニアのサラエボでオーストリア皇太子夫妻がセルビア人青年に暗殺された事件を機に、欧州の同盟網が連鎖反応を起こして世界大戦へ発展しました。ドイツは二正面作戦を避けるため、中立国ベルギーを突破するシュリーフェン計画を実行します。',
      points: [
        'オーストリアがセルビアに宣戦布告すると、ロシア・フランス・イギリスが次々と参戦',
        'ドイツ軍がベルギーの中立を侵犯したため、イギリスが対独宣戦に踏み切った',
        '「クリスマスには終わる」と楽観視されていたが、両陣営とも数百万規模の総動員に突入',
      ],
      keywords: [
        { term: 'サラエボ事件', desc: '1914年6月28日、オーストリア皇太子フランツ=フェルディナントが暗殺された事件。' },
        { term: 'シュリーフェン計画', desc: 'ロシアの動員完了前にベルギー経由でフランスを速戦即決で降伏させるドイツの作戦。' },
        { term: '三国協商 / 三国同盟', desc: '英・仏・露の協商側と、独・墺（および開戦時中立の伊）の同盟側が対立。' },
      ],
      camera: { focus: '276', zoom: 4.3 },
      alliances: [
        ['276', '040'],
        ['826', '250'],
        ['826', '643'],
        ['250', '643'],
        ['643', '688'],
      ],
      wars: [
        ['276', '250'],
        ['276', '826'],
        ['276', '056'],
        ['276', '643'],
        ['040', '688'],
        ['040', '643'],
      ],
      troopLabels: {
        '276': '185万',
        '040': '110万',
        '250': '165万',
        '826': '25万',
        '643': '140万',
        '688': '35万',
        '056': '12万',
        '380': '中立',
        '792': '動員中',
      },
      forces: [
        { nationId: '276', label: 'ドイツ帝国', side: 'axis_central', troopsLabel: '185万' },
        { nationId: '040', label: 'オーストリア=ハンガリー', side: 'axis_central', troopsLabel: '110万' },
        { nationId: '250', label: 'フランス', side: 'allies_entente', troopsLabel: '165万' },
        { nationId: '643', label: 'ロシア帝国', side: 'allies_entente', troopsLabel: '140万' },
      ],
      attacks: [
        { from: '276', to: '056', owner: '276', troopsLabel: '75万', speed: 0.34, delay: 0.1 },
        { from: '056', to: '250', owner: '276', troopsLabel: '60万', speed: 0.30, delay: 0.9 },
        { from: '040', to: '688', owner: '040', troopsLabel: '40万', speed: 0.28, delay: 0.5 },
        { from: '643', to: '276', owner: '643', troopsLabel: '45万', speed: 0.24, delay: 0.8 },
      ],
      bubbles: [
        { provinceId: '276', text: 'パリを40日で落とす！', tone: 'war' },
        { provinceId: '826', text: 'ベルギーの中立を守れ！', tone: 'panic' },
      ],
      quiz: {
        question: 'イギリスが1914年8月にドイツへ宣戦布告した直接のきっかけはどれ？',
        choices: [
          'ドイツ軍のベルギー中立侵犯',
          'ドイツによる無制限潜水艦作戦',
          'サラエボ事件での皇太子暗殺',
          'オスマン帝国の参戦',
        ],
        answerIndex: 0,
        explanation:
          'ドイツがシュリーフェン計画に沿って中立国ベルギーへ侵攻したため、その中立を保障していたイギリスが参戦しました。',
      },
    },
    {
      id: 'ww1-2',
      dateLabel: '1914年9〜11月',
      phase: '膠着',
      title: 'マルヌの会戦と塹壕戦の始まり',
      summary:
        'パリ手前約40kmまで迫ったドイツ軍に対し、フランス・イギリス軍がマルヌ川で総反撃し、速戦即決の計画を挫きました。これ以降、北海からスイス国境まで約700kmにわたる塹壕線が築かれ、機関銃と砲兵が支配する長期の膠着戦が始まります。',
      points: [
        'マルヌの会戦でドイツのシュリーフェン計画が頓挫',
        '両軍が「海への競争」で側面を突き合った結果、強固な塹壕線が完成',
        '機関銃・有刺鉄線・重砲の登場により、従来の突撃戦術が通用しなくなった',
      ],
      keywords: [
        { term: 'マルヌの会戦', desc: '1914年9月、パリ近郊で仏英軍がドイツ軍の前進を止めた決定的な戦い。' },
        { term: '塹壕戦', desc: '地面に深い溝（塹壕）を掘って防御する消耗戦。数メートル進むのに多大な犠牲が出た。' },
        { term: '総力戦', desc: '軍人だけでなく、工場・食糧・女性労働・世論まで国家のすべてを動員する戦争。' },
      ],
      camera: { focus: '250', zoom: 5.4 },
      owners: {
        '056': '276',
      },
      alliances: [
        ['276', '040'],
        ['276', '792'],
        ['826', '250'],
        ['826', '643'],
        ['250', '643'],
      ],
      wars: [
        ['276', '250'],
        ['276', '826'],
        ['276', '643'],
        ['040', '643'],
        ['040', '688'],
      ],
      troopLabels: {
        '276': '160万',
        '250': '150万',
        '826': '45万',
        '056': '独占領',
        '643': '180万',
        '040': '120万',
        '792': '45万',
      },
      forces: [
        { nationId: '250', label: 'フランス', side: 'allies_entente', troopsLabel: '150万' },
        { nationId: '826', label: 'イギリス', side: 'allies_entente', troopsLabel: '45万' },
        { nationId: '276', label: 'ドイツ帝国', side: 'axis_central', troopsLabel: '160万' },
      ],
      attacks: [
        { from: '250', to: '276', owner: '250', troopsLabel: '50万', speed: 0.25, delay: 0.2 },
        { from: '826', to: '056', owner: '826', troopsLabel: '20万', speed: 0.28, delay: 0.6 },
        { from: '276', to: '250', owner: '276', troopsLabel: '45万', speed: 0.25, delay: 0.9 },
      ],
      shells: [
        { from: '276', to: '250', owner: '276', kind: 'artillery', delay: 0.4, duration: 0.85 },
        { from: '250', to: '056', owner: '250', kind: 'artillery', delay: 1.0, duration: 0.85 },
      ],
      bubbles: [
        { provinceId: '250', text: 'パリを守り抜くぞ！', tone: 'war' },
        { provinceId: '276', text: '塹壕で戦線を固めよ', tone: 'normal' },
      ],
      quiz: {
        question: 'マルヌの会戦の後、西部戦線で見られるようになった戦いの特徴はどれ？',
        choices: [
          '騎兵による電撃的な包囲戦',
          '長い塹壕線を挟んだ消耗戦・膠着戦',
          '原子爆弾を用いた戦略爆撃',
          '航空母艦中心の海戦',
        ],
        answerIndex: 1,
        explanation:
          '機関銃と重砲の発達によって突撃が極めて困難となり、約4年間ほぼ動かない塹壕戦と国家総力戦が続きました。',
      },
    },
    {
      id: 'ww1-3',
      dateLabel: '1914年8〜11月',
      phase: '拡大',
      title: '東部戦線・オスマン参戦と日本の動き',
      summary:
        '東部戦線ではドイツがタンネンベルクの戦いでロシア軍に大勝し、一方でオスマン帝国が同盟国側で参戦して中東・黒海方面に戦線が拡大しました。東アジアでは日本が日英同盟を理由にドイツへ宣戦し、山東半島の青島と南洋諸島を占領しました。',
      points: [
        'タンネンベルクの戦いでヒンデンブルク率いるドイツ軍がロシア軍を撃破',
        'オスマン帝国の参戦により、ロシアの黒海からの輸出入ルートが遮断',
        '日本は青島とドイツ領南洋諸島を占領し、1915年には対華二十一カ条要求を提出',
      ],
      keywords: [
        { term: 'タンネンベルクの戦い', desc: '1914年8月、東部戦線でドイツ軍がロシア軍を包囲殲滅した戦い。' },
        { term: '日英同盟', desc: '日本が第一次世界大戦に協商側で参戦する根拠とした同盟（1902年締結）。' },
        { term: '対華二十一カ条要求', desc: '1915年、大隈重信内閣が袁世凱政権に突きつけた山東権益などの要求。' },
      ],
      camera: { focus: '616', zoom: 3.1 },
      owners: {
        '056': '276',
      },
      alliances: [
        ['276', '040'],
        ['276', '792'],
        ['826', '250'],
        ['826', '643'],
        ['826', '392'],
      ],
      wars: [
        ['276', '643'],
        ['040', '643'],
        ['792', '643'],
        ['792', '826'],
        ['392', '276'],
      ],
      troopLabels: {
        '276': '175万',
        '643': '220万',
        '040': '135万',
        '792': '50万',
        '392': '60万',
        '156': '中立',
        '826': '85万',
      },
      forces: [
        { nationId: '643', label: 'ロシア帝国', side: 'allies_entente', troopsLabel: '220万' },
        { nationId: '276', label: 'ドイツ帝国', side: 'axis_central', troopsLabel: '175万' },
        { nationId: '792', label: 'オスマン帝国', side: 'axis_central', troopsLabel: '50万' },
        { nationId: '392', label: '大日本帝国', side: 'allies_entente', troopsLabel: '60万' },
      ],
      attacks: [
        { from: '276', to: '616', owner: '276', troopsLabel: '35万', speed: 0.30, delay: 0.2 },
        { from: '643', to: '040', owner: '643', troopsLabel: '60万', speed: 0.26, delay: 0.6 },
        { from: '792', to: '643', owner: '792', troopsLabel: '15万', speed: 0.25, delay: 1.0 },
      ],
      bubbles: [
        { provinceId: '792', text: '同盟国側で参戦！', tone: 'war' },
        { provinceId: '392', text: '日英同盟により青島へ', tone: 'normal' },
      ],
      quiz: {
        question: '第一次世界大戦でオスマン帝国が参戦した陣営はどちら？',
        choices: [
          '協商国（英・仏・露側）',
          '同盟国（独・墺側）',
          '最後まで中立を維持した',
          '日本・アメリカだけの独自陣営',
        ],
        answerIndex: 1,
        explanation:
          'オスマン帝国はロシアとの長年の対立などからドイツ・オーストリア側（同盟国側）で参戦しました。',
      },
    },
    {
      id: 'ww1-4',
      dateLabel: '1915年',
      phase: '拡大',
      title: 'イタリア参戦とガリポリ・毒ガス戦',
      summary:
        '開戦時は中立を守っていたイタリアが、未回収のイタリアの獲得を約束したロンドン秘密条約によって協商国側で参戦しました。一方、英仏軍は黒海への補給路を開こうとオスマン帝国のガリポリ半島へ上陸しましたが大敗し、西部戦線では毒ガスが初めて実戦投入されました。',
      points: [
        'イタリアが三国同盟を離脱し、ロンドン秘密条約で協商国側へ転換',
        'ガリポリの戦いで英仏・ANZAC軍が敗退し、ムスタファ=ケマルが名を上げた',
        'イープルでドイツ軍が塩素ガスを使用し、兵器が一段と非人道化',
      ],
      keywords: [
        { term: 'ロンドン秘密条約', desc: '1915年、イタリア参戦の見返りに南チロル・トリエステ等の割譲を約束した密約。' },
        { term: 'ガリポリの戦い', desc: 'ダーダネルス海峡の奪取を狙った英仏の上陸作戦。オスマン帝国が守り抜いた。' },
        { term: '毒ガス（化学兵器）', desc: '1915年のイープルの戦い以降、塩素・マスタードガス等が投入された。' },
      ],
      camera: { focus: '380', zoom: 4.1 },
      owners: {
        '056': '276',
        '616': '276',
      },
      alliances: [
        ['276', '040'],
        ['276', '792'],
        ['276', '100'],
        ['826', '250'],
        ['826', '380'],
        ['250', '380'],
      ],
      wars: [
        ['380', '040'],
        ['826', '792'],
        ['250', '792'],
        ['276', '250'],
        ['276', '643'],
      ],
      troopLabels: {
        '380': '100万',
        '040': '140万',
        '792': '65万',
        '826': '110万',
        '250': '175万',
        '276': '210万',
        '643': '260万',
        '100': '45万',
      },
      forces: [
        { nationId: '380', label: 'イタリア王国', side: 'allies_entente', troopsLabel: '100万' },
        { nationId: '040', label: 'オーストリア=ハンガリー', side: 'axis_central', troopsLabel: '140万' },
        { nationId: '792', label: 'オスマン帝国', side: 'axis_central', troopsLabel: '65万' },
      ],
      attacks: [
        { from: '380', to: '040', owner: '380', troopsLabel: '40万', speed: 0.28, delay: 0.3 },
        { from: '826', to: '792', owner: '826', troopsLabel: '25万', speed: 0.26, delay: 0.7 },
        { from: '100', to: '688', owner: '100', troopsLabel: '25万', speed: 0.28, delay: 1.0 },
      ],
      shells: [
        { from: '792', to: '826', owner: '792', kind: 'artillery', delay: 1.2, duration: 0.9 },
      ],
      bubbles: [
        { provinceId: '380', text: '未回収のイタリアを！', tone: 'war' },
        { provinceId: '792', text: '海峡は一歩も通さん', tone: 'normal' },
      ],
      quiz: {
        question: 'イタリアが協商国側で参戦する条件として結んだ密約は？',
        choices: [
          'サイクス=ピコ協定',
          'ロンドン秘密条約',
          'バルフォア宣言',
          'ラパロ条約',
        ],
        answerIndex: 1,
        explanation:
          '1915年のロンドン秘密条約で南チロルなどの領土割譲が約束されました（戦後の会議で不十分とされ不満が残りました）。',
      },
    },
    {
      id: 'ww1-5',
      dateLabel: '1916年',
      phase: '膠着',
      title: 'ヴェルダン・ソンムとユトランド沖海戦',
      summary:
        '1916年は第一次世界大戦でも最悪の消耗戦が繰り広げられた年でした。ヴェルダンの戦い（独の「出血作戦」）とソンムの戦い（英が戦車を初投入）だけで、両軍合わせて150万人超の死傷者を出しました。海上ではユトランド沖海戦が戦われ、英の制海権が維持されます。',
      points: [
        'ヴェルダン・ソンムの両戦線とも、莫大な犠牲に対し戦線の変化はわずか数km',
        'ソンムの戦いでイギリス軍が史上初めて戦車（タンク）を投入',
        'ユトランド沖海戦後もドイツ主力艦隊は港に閉じ込められ、潜水艦戦へ傾倒',
      ],
      keywords: [
        { term: 'ヴェルダンの戦い', desc: '1916年2〜12月。ドイツがフランス軍の出血消耗を狙い猛攻したが失敗。' },
        { term: 'ソンムの戦い', desc: '1916年7〜11月。英仏の大攻勢で戦車が初登場。1日で英軍に約6万人の死傷者。' },
        { term: 'ユトランド沖海戦', desc: '1916年5月、北海で行われた史上最大級の戦艦同士の海戦。' },
      ],
      camera: { focus: '250', zoom: 5.2 },
      owners: {
        '056': '276',
        '616': '276',
        '688': '040',
      },
      alliances: [
        ['276', '040'],
        ['276', '792'],
        ['826', '250'],
        ['826', '643'],
        ['250', '380'],
      ],
      wars: [
        ['276', '250'],
        ['276', '826'],
        ['276', '643'],
        ['040', '643'],
        ['040', '380'],
      ],
      troopLabels: {
        '276': '280万',
        '250': '210万',
        '826': '160万',
        '643': '320万',
        '040': '160万',
        '380': '130万',
      },
      forces: [
        { nationId: '643', label: 'ロシア帝国', side: 'allies_entente', troopsLabel: '320万' },
        { nationId: '276', label: 'ドイツ帝国', side: 'axis_central', troopsLabel: '280万' },
        { nationId: '250', label: 'フランス', side: 'allies_entente', troopsLabel: '210万' },
        { nationId: '826', label: 'イギリス', side: 'allies_entente', troopsLabel: '160万' },
      ],
      attacks: [
        { from: '276', to: '250', owner: '276', troopsLabel: '80万', speed: 0.24, delay: 0.2 },
        { from: '826', to: '056', owner: '826', troopsLabel: '60万', speed: 0.24, delay: 0.6 },
        { from: '643', to: '040', owner: '643', troopsLabel: '90万', speed: 0.25, delay: 0.9 },
      ],
      shells: [
        { from: '276', to: '250', owner: '276', kind: 'artillery', delay: 0.2, duration: 0.7 },
        { from: '250', to: '276', owner: '250', kind: 'artillery', delay: 0.6, duration: 0.75 },
        { from: '826', to: '276', owner: '826', kind: 'artillery', delay: 1.0, duration: 0.85 },
      ],
      bubbles: [
        { provinceId: '250', text: '絶対に突破させぬ！', tone: 'panic' },
        { provinceId: '826', text: '新兵器「戦車」投入！', tone: 'war' },
      ],
      quiz: {
        question: '1916年のソンムの戦いで初めて実戦投入された新兵器はどれ？',
        choices: ['潜水艦', '戦車（タンク）', '弾道ミサイル', 'レーダー'],
        answerIndex: 1,
        explanation:
          '塹壕と有刺鉄線を突破するためにイギリスが開発した戦車（タンク）がソンムの戦いで初登場しました。',
      },
    },
    {
      id: 'ww1-6',
      dateLabel: '1917年2〜11月',
      phase: '転換点',
      title: 'アメリカ参戦とロシア革命',
      summary:
        '戦局を決定づけた2大事件が1917年に起きました。ドイツの無制限潜水艦作戦再開とツィンメルマン電報を機に、工業力・金融力で圧倒的なアメリカが4月に参戦。一方ロシアでは三月（二月）革命で帝政が倒れ、十一月（十月）革命でレーニンらのソヴィエト政権が成立しました。',
      points: [
        'ドイツの無制限潜水艦作戦再開＋ツィンメルマン電報で米世論が一気に参戦へ',
        'ロシアの三月革命でロマノフ朝滅亡、十一月革命で社会主義政権が樹立',
        '中東ではイギリスがバルフォア宣言（ユダヤ人国家支持）を発表し矛盾した三枚舌外交に',
      ],
      keywords: [
        { term: '無制限潜水艦作戦', desc: '警告なしに中立国商船まで撃沈するドイツの作戦。米国の参戦を招いた。' },
        { term: 'ツィンメルマン電報', desc: 'ドイツがメキシコに米国攻撃を呼びかけた暗号電報。英国が解読し公表。' },
        { term: 'ロシア革命（1917年）', desc: '戦争疲れと食糧難を背景に帝政が崩壊し、レーニン指導のボリシェヴィキが政権奪取。' },
      ],
      camera: { focus: '826', zoom: 2.1 },
      owners: {
        '056': '276',
        '616': '276',
        '688': '040',
      },
      alliances: [
        ['276', '040'],
        ['276', '792'],
        ['826', '250'],
        ['826', '840'],
        ['250', '840'],
      ],
      wars: [
        ['840', '276'],
        ['826', '276'],
        ['250', '276'],
        ['276', '643'],
        ['380', '040'],
      ],
      troopLabels: {
        '840': '動員200万',
        '826': '190万',
        '250': '210万',
        '276': '310万',
        '643': '革命混乱',
        '040': '160万',
      },
      forces: [
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '動員200万' },
        { nationId: '276', label: 'ドイツ帝国', side: 'axis_central', troopsLabel: '310万' },
        { nationId: '643', label: 'ロシア（革命）', side: 'neutral', troopsLabel: '戦線離脱へ' },
      ],
      attacks: [
        { from: '840', to: '250', owner: '840', troopsLabel: '遠征軍 120万', speed: 0.42, delay: 0.15, reinforce: true },
        { from: '840', to: '826', owner: '840', troopsLabel: '輸送船団 80万', speed: 0.42, delay: 0.45, reinforce: true },
      ],
      bubbles: [
        { provinceId: '840', text: '民主主義のため参戦！', tone: 'gold' },
        { provinceId: '643', text: 'パンと平和を！', tone: 'panic' },
      ],
      quiz: {
        question: '1917年にアメリカが参戦する直接の要因になった組み合わせはどれ？',
        choices: [
          '真珠湾攻撃と三国軍事同盟',
          '無制限潜水艦作戦の再開とツィンメルマン電報',
          'バルフォア宣言とサイクス=ピコ協定',
          'タンネンベルクの戦いとガリポリの戦い',
        ],
        answerIndex: 1,
        explanation:
          'Uボートによる無制限潜水艦作戦と、メキシコへの対米参戦工作（ツィンメルマン電報）が米国の参戦を決定づけました。',
      },
    },
    {
      id: 'ww1-7',
      dateLabel: '1918年3〜9月',
      phase: '反攻',
      title: 'ブレスト=リトフスク条約と百日攻勢',
      summary:
        'ソヴィエト政権は1918年3月にドイツと単独講和（ブレスト=リトフスク条約）を結び離脱しました。ドイツは東部から西部へ大兵力を移して春季攻勢をかけましたが、米軍が続々上陸する連合軍の「百日攻勢」に押し返され、同盟国側の戦線は崩壊に向かいます。',
      points: [
        'ブレスト=リトフスク条約でロシアはウクライナ・バルト海沿岸等の広大な地域を放棄',
        'ドイツの春季攻勢は補給限界に達し失敗、夏以降は連合軍が主導権を完全に掌握',
        'ウィルソン米大統領が「十四カ条の平和原則」（民族自決・国際連盟など）を発表',
      ],
      keywords: [
        { term: 'ブレスト=リトフスク条約', desc: '1918年3月、ソヴィエト=ロシアとドイツ間の単独講和条約。' },
        { term: '百日攻勢', desc: '1918年8月から休戦まで、英・仏・米軍がドイツ軍を押し続けた最終大反撃。' },
        { term: '十四カ条の平和原則', desc: '米大統領ウィルソンが示した戦後構想。秘密外交廃止や国際連盟創設を提唱。' },
      ],
      camera: { focus: '276', zoom: 3.9 },
      owners: {
        '056': '276',
        '616': '276',
        '804': '276',
        '112': '276',
      },
      alliances: [
        ['276', '040'],
        ['826', '250'],
        ['826', '840'],
        ['250', '840'],
        ['250', '380'],
      ],
      wars: [
        ['826', '276'],
        ['250', '276'],
        ['840', '276'],
        ['380', '040'],
      ],
      troopLabels: {
        '276': '290万（疲弊）',
        '840': '180万',
        '250': '200万',
        '826': '185万',
        '040': '120万',
        '643': '講和離脱',
      },
      forces: [
        { nationId: '250', label: 'フランス', side: 'allies_entente', troopsLabel: '200万' },
        { nationId: '826', label: 'イギリス', side: 'allies_entente', troopsLabel: '185万' },
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '180万' },
        { nationId: '276', label: 'ドイツ帝国', side: 'axis_central', troopsLabel: '290万' },
      ],
      attacks: [
        { from: '250', to: '056', owner: '250', troopsLabel: '75万', speed: 0.30, delay: 0.2 },
        { from: '826', to: '056', owner: '826', troopsLabel: '65万', speed: 0.30, delay: 0.45 },
        { from: '250', to: '276', owner: '840', troopsLabel: '100万', speed: 0.28, delay: 0.8 },
        { from: '380', to: '040', owner: '380', troopsLabel: '50万', speed: 0.26, delay: 1.0 },
      ],
      bubbles: [
        { provinceId: '276', text: '兵力も食糧も限界だ…', tone: 'panic' },
        { provinceId: '250', text: '総反撃！百日攻勢！', tone: 'war' },
      ],
      quiz: {
        question: '1918年3月にソヴィエト政権がドイツと結んだ単独講和条約はどれ？',
        choices: [
          'ヴェルサイユ条約',
          'ブレスト=リトフスク条約',
          'サン=ジェルマン条約',
          'トリアノン条約',
        ],
        answerIndex: 1,
        explanation:
          'レーニンらは革命防衛を優先し、ブレスト=リトフスク条約で多額の領土割譲をのんで戦争から離脱しました。',
      },
    },
    {
      id: 'ww1-8',
      dateLabel: '1918年11月〜1919年',
      phase: '終戦',
      title: 'ドイツ革命・休戦とヴェルサイユ体制',
      summary:
        'ブルガリア・オスマン帝国・オーストリア=ハンガリーが次々降伏し、11月にキール水兵の反乱（ドイツ革命）が勃発して皇帝ヴィルヘルム2世は退位しました。1918年11月11日に休戦協定が調印され、翌年のヴェルサイユ条約でドイツへの巨額賠償と国際連盟の発足が決まります。',
      points: [
        'ドイツ帝国・オーストリア=ハンガリー・ロシア・オスマンの4大帝国が崩壊',
        'ポーランド・チェコスロヴァキアなど東欧に新たな独立国が誕生',
        'ドイツへの苛酷な賠償と領土縮小が、後のナチス台頭・WW2の火種となった',
      ],
      keywords: [
        { term: 'ドイツ革命（1918年11月）', desc: 'キール軍港の水兵反乱から広がり、帝政が崩壊してヴァイマル共和国が成立。' },
        { term: 'ヴェルサイユ条約', desc: '1919年調印。全植民地喪失・軍備制限・1320億金マルクの賠償をドイツに課した。' },
        { term: '国際連盟', desc: '集団安全保障を目指す初の国際平和機関（ただし米・独・ソは当初不参加）。' },
      ],
      camera: { focus: '276', zoom: 4.3 },
      owners: {
        '616': '616',
        '203': '203',
        '703': '703',
        '348': '348',
        '804': '804',
      },
      alliances: [
        ['826', '250'],
        ['826', '840'],
        ['250', '840'],
      ],
      wars: [],
      troopLabels: {
        '276': '休戦',
        '040': '解体',
        '792': '休戦',
        '250': '戦勝',
        '826': '戦勝',
        '840': '戦勝',
        '616': '再独立',
      },
      forces: [
        { nationId: '826', label: 'イギリス（戦勝）', side: 'allies_entente', troopsLabel: '約90万戦死' },
        { nationId: '250', label: 'フランス（戦勝）', side: 'allies_entente', troopsLabel: '約140万戦死' },
        { nationId: '276', label: 'ドイツ（敗戦）', side: 'axis_central', troopsLabel: '約200万戦死' },
      ],
      attacks: [],
      bubbles: [
        { provinceId: '276', text: '皇帝退位・休戦調印', tone: 'peace' },
        { provinceId: '250', text: '11月11日、大戦終結！', tone: 'gold' },
      ],
      quiz: {
        question: '1919年のヴェルサイユ条約の結果として、最も適切な説明はどれ？',
        choices: [
          'ドイツは巨額の賠償金と軍備制限を課された',
          'アメリカが国際連盟の常任理事国に就任した',
          'オーストリア=ハンガリー帝国が領土を拡大した',
          'オスマン帝国がバルカン半島を回復した',
        ],
        answerIndex: 0,
        explanation:
          'ヴェルサイユ条約はドイツに苛酷な条件を課し、これが戦間期の経済混乱とナチス台頭の遠因となりました。なお米国は上院の反対で国際連盟に不参加でした。',
      },
    },
  ],

  ww2: [
    {
      id: 'ww2-1',
      dateLabel: '1939年9月',
      phase: '開戦',
      title: 'ポーランド侵攻と第二次世界大戦開戦',
      summary:
        'ヒトラー率いるドイツは、直前にソ連と結んだ独ソ不可侵条約の秘密議定書を後ろ盾に、1939年9月1日にポーランドへ電撃戦を開始しました。英仏がドイツに宣戦布告して第二次世界大戦が勃発し、9月17日にはソ連もポーランド東部に進駐しました。',
      points: [
        '独ソ不可侵条約によりドイツは当面の二正面作戦を回避',
        '戦車と急降下爆撃機を連携させたドイツの「電撃戦」が約1か月でポーランドを圧倒',
        '英仏は宣戦布告したものの、西部戦線では大規模戦闘がない「まやかし戦争」が続いた',
      ],
      keywords: [
        { term: '独ソ不可侵条約', desc: '1939年8月締結。秘密議定書で東欧・ポーランドの分割勢力圏を密約していた。' },
        { term: '電撃戦（ブリッツクリーク）', desc: '機甲部隊と航空戦力を集中投入し、敵の指揮系統を麻痺させて短期決戦を図る戦法。' },
        { term: '宥和政策の破綻', desc: 'ミュンヘン会談などで英仏が譲歩し続けた結果、ドイツの拡大を止められなかった。' },
      ],
      camera: { focus: '616', zoom: 4.6 },
      alliances: [
        ['276', '380'],
        ['826', '250'],
        ['826', '616'],
      ],
      wars: [
        ['276', '616'],
        ['643', '616'],
        ['276', '826'],
        ['276', '250'],
      ],
      troopLabels: {
        '276': '150万',
        '616': '95万',
        '643': '60万',
        '250': '120万',
        '826': '40万',
        '380': '中立',
        '840': '中立',
      },
      forces: [
        { nationId: '276', label: 'ドイツ国', side: 'axis_central', troopsLabel: '150万' },
        { nationId: '616', label: 'ポーランド', side: 'allies_entente', troopsLabel: '95万' },
        { nationId: '643', label: 'ソビエト連邦', side: 'neutral', troopsLabel: '60万（東部）' },
      ],
      attacks: [
        { from: '276', to: '616', owner: '276', troopsLabel: '150万', speed: 0.34, delay: 0.15 },
        { from: '643', to: '616', owner: '643', troopsLabel: '60万', speed: 0.28, delay: 0.75 },
      ],
      shells: [
        { from: '276', to: '616', owner: '276', kind: 'artillery', delay: 0.1, duration: 0.65 },
      ],
      bubbles: [
        { provinceId: '276', text: '電撃戦、開始！', tone: 'war' },
        { provinceId: '826', text: '対独宣戦布告！', tone: 'panic' },
      ],
      quiz: {
        question: '1939年9月のポーランド侵攻の直前に、ドイツがソ連と結んでいた条約は？',
        choices: ['防共協定', '独ソ不可侵条約', 'ロカルノ条約', 'ミュンヘン協定'],
        answerIndex: 1,
        explanation:
          'イデオロギーの全く異なる両国が独ソ不可侵条約を結び、秘密議定書でポーランド分割を取り決めていました。',
      },
    },
    {
      id: 'ww2-2',
      dateLabel: '1940年4〜9月',
      phase: '拡大',
      title: 'フランス降伏とバトル・オブ・ブリテン',
      summary:
        'ドイツ軍は強固なマジノ線を迂回してアルデンヌの森・オランダ・ベルギーを突破し、わずか6週間でフランスを降伏に追い込みました（ダンケルク撤退とヴィシー政権樹立）。イタリアも参戦しましたが、英本土上陸を狙った航空戦（バトル・オブ・ブリテン）はレーダーと空軍力を持つイギリスが防ぎきりました。',
      points: [
        'ドイツがデンマーク・ノルウェー・蘭・白を制圧後、パリを陥落（6月）',
        'ド=ゴールはロンドンへ亡命し「自由フランス」を組織して抗戦を継続',
        'イギリスはチャーチル首相のもと本土決戦を耐え抜き、制空権を守った',
      ],
      keywords: [
        { term: 'マジノ線', desc: 'フランスが対独国境に築いた巨大要塞線。ドイツはベルギー方面から迂回した。' },
        { term: 'ヴィシー政権', desc: 'フランス降伏後、南部のヴィシーに置かれたペタン元帥の親独政権。' },
        { term: 'バトル・オブ・ブリテン', desc: '1940年夏〜秋、英空軍と独空軍が英本土の制空権を争った史上最大の航空戦。' },
      ],
      camera: { focus: '250', zoom: 4.8 },
      owners: {
        '616': '276',
        '208': '276',
        '578': '276',
        '528': '528',
        '056': '056',
      },
      alliances: [
        ['276', '380'],
        ['826', '250'],
      ],
      wars: [
        ['276', '250'],
        ['276', '826'],
        ['380', '250'],
        ['380', '826'],
      ],
      troopLabels: {
        '276': '335万',
        '250': '220万',
        '826': '120万',
        '380': '160万',
        '616': '独占領',
        '840': '中立',
      },
      forces: [
        { nationId: '276', label: 'ドイツ国', side: 'axis_central', troopsLabel: '335万' },
        { nationId: '250', label: 'フランス', side: 'allies_entente', troopsLabel: '220万' },
        { nationId: '826', label: 'イギリス', side: 'allies_entente', troopsLabel: '120万' },
        { nationId: '380', label: 'イタリア王国', side: 'axis_central', troopsLabel: '160万' },
      ],
      attacks: [
        { from: '276', to: '528', owner: '276', troopsLabel: '60万', speed: 0.34, delay: 0.1 },
        { from: '056', to: '250', owner: '276', troopsLabel: '180万', speed: 0.30, delay: 0.5 },
        { from: '380', to: '250', owner: '380', troopsLabel: '30万', speed: 0.25, delay: 0.9 },
      ],
      shells: [
        { from: '250', to: '826', owner: '276', kind: 'artillery', delay: 1.0, duration: 0.75 },
        { from: '056', to: '826', owner: '276', kind: 'artillery', delay: 1.35, duration: 0.75 },
      ],
      bubbles: [
        { provinceId: '250', text: 'マジノ線を迂回された！', tone: 'panic' },
        { provinceId: '826', text: '決して降伏しない！', tone: 'war' },
      ],
      quiz: {
        question: '1940年にフランスが降伏した後、ペタン元帥が樹立した親独政権を何と呼ぶ？',
        choices: ['自由フランス', 'ヴィシー政権', '人民戦線内閣', 'ヴァイマル共和国'],
        answerIndex: 1,
        explanation:
          '南部ヴィシーに置かれたペタンのヴィシー政権が対独協力した一方、ド=ゴールはロンドンで「自由フランス」を組織しました。',
      },
    },
    {
      id: 'ww2-3',
      dateLabel: '1941年6〜12月',
      phase: '拡大',
      title: '独ソ戦の開始（バルバロッサ作戦）',
      summary:
        'ドイツは1941年6月22日、独ソ不可侵条約を破って約300万の兵力でソ連へ奇襲侵攻しました。ウクライナやベラルーシを制圧してレニングラードを包囲しモスクワ目前まで迫りましたが、厳しい冬（冬将軍）とソ連の総動員・シベリアからの増援によって進撃を止められました。',
      points: [
        '史上最大規模の陸上戦が開幕し、米英はソ連への軍需物資支援（レンドリース）を実施',
        'ドイツ軍は12月のモスクワ攻防戦で敗退し、短期決戦の目算が崩れた',
        'このころ東欧占領地でホロコースト（ユダヤ人大虐殺）が組織的に拡大',
      ],
      keywords: [
        { term: 'バルバロッサ作戦', desc: 'ドイツの対ソ侵攻作戦。北方・中央・南方の3軍集団でモスクワを目指した。' },
        { term: '冬将軍', desc: 'ロシアの過酷な寒波。冬装備が不足していたドイツ軍の補給と機動を麻痺させた。' },
        { term: '大西洋憲章', desc: '1941年8月、米ルーズヴェルトと英チャーチルが領土不拡大・民族自決を宣言。' },
      ],
      camera: { focus: '804', zoom: 3.2 },
      owners: {
        '616': '276',
        '250': '276',
        '056': '276',
        '528': '276',
        '208': '276',
        '578': '276',
        '112': '643',
        '804': '276',
        '233': '643',
        '428': '643',
        '440': '643',
      },
      alliances: [
        ['276', '380'],
        ['276', '642'],
        ['276', '246'],
        ['826', '643'],
        ['826', '840'],
      ],
      wars: [
        ['276', '643'],
        ['642', '643'],
        ['276', '826'],
      ],
      troopLabels: {
        '276': '380万',
        '643': '420万',
        '826': '160万',
        '840': '支援中',
        '642': '45万',
        '804': '独占領',
      },
      forces: [
        { nationId: '643', label: 'ソビエト連邦', side: 'allies_entente', troopsLabel: '420万' },
        { nationId: '276', label: 'ドイツ国（東部）', side: 'axis_central', troopsLabel: '380万' },
        { nationId: '642', label: 'ルーマニア等', side: 'axis_central', troopsLabel: '45万' },
      ],
      attacks: [
        { from: '616', to: '112', owner: '276', troopsLabel: '120万', speed: 0.30, delay: 0.15 },
        { from: '804', to: '643', owner: '276', troopsLabel: '140万', speed: 0.28, delay: 0.55 },
        { from: '643', to: '804', owner: '643', troopsLabel: '90万', speed: 0.24, delay: 1.1 },
      ],
      shells: [
        { from: '276', to: '643', owner: '276', kind: 'artillery', delay: 0.6, duration: 0.9 },
      ],
      bubbles: [
        { provinceId: '643', text: '大祖国戦争で迎え撃つ！', tone: 'war' },
        { provinceId: '276', text: '寒さと泥濘で補給が…', tone: 'panic' },
      ],
      quiz: {
        question: '1941年8月、米ルーズヴェルトと英チャーチルが戦後の平和原則を示した宣言は？',
        choices: ['ポツダム宣言', '大西洋憲章', 'ヤルタ協定', 'ケロッグ=ブリアン条約'],
        answerIndex: 1,
        explanation:
          '大西洋憲章は領土不拡大・民族自決・経済協力を謳い、後の連合国共同宣言と国際連合の理念につながりました。',
      },
    },
    {
      id: 'ww2-4',
      dateLabel: '1941年12月〜1942年前半',
      phase: '拡大',
      title: '真珠湾攻撃と太平洋戦争勃発',
      summary:
        '南部仏印進駐に対する米国の石油禁輸（ABCD包囲網）とハル=ノートを受けて日米交渉は決裂しました。日本軍は1941年12月8日（現地7日）にハワイ真珠湾を奇襲攻撃し、同時にマレー半島・フィリピン・オランダ領東インドなど東南アジアの資源地帯を短期間で制圧しました。',
      points: [
        '米国が参戦したことで欧州戦線とアジア太平洋戦線が一体化し、名実ともに世界大戦へ',
        '日本軍は開戦半年でシンガポール・ジャワ島・フィリピン等を占領',
        '圧倒的な工業力・石油生産量を持つ米国との長期消耗戦に引き込まれた',
      ],
      keywords: [
        { term: 'ハル=ノート', desc: '1941年11月、米国が中国・仏印からの撤兵と三国同盟の事実上の破棄を求めた提案。' },
        { term: '真珠湾攻撃', desc: '日本海軍の機動部隊が米太平洋艦隊を奇襲。ただし空母3隻は出港中で無事だった。' },
        { term: '大東亜共栄圏', desc: '日本が欧米植民地支配からの解放と経済自立圏の建設を掲げて進めたスローガン。' },
      ],
      camera: { focus: '608', zoom: 2.8 },
      owners: {
        '410': '392',
        '408': '392',
        '158': '392',
        '704': '392',
        '418': '392',
        '116': '392',
        '608': '840',
        '458': '826',
        '360': '528',
        '104': '826',
      },
      alliances: [
        ['392', '276'],
        ['392', '380'],
        ['840', '826'],
        ['840', '156'],
        ['840', '036'],
      ],
      wars: [
        ['392', '840'],
        ['392', '826'],
        ['392', '156'],
        ['392', '036'],
      ],
      troopLabels: {
        '392': '170万',
        '840': '220万',
        '156': '300万',
        '826': '200万',
        '036': '55万',
        '608': '日占領',
        '360': '日占領',
      },
      forces: [
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '220万（急拡大）' },
        { nationId: '156', label: '中華民国', side: 'allies_entente', troopsLabel: '300万' },
        { nationId: '392', label: '大日本帝国', side: 'axis_central', troopsLabel: '170万' },
      ],
      attacks: [
        { from: '392', to: '608', owner: '392', troopsLabel: '20万', speed: 0.30, delay: 0.15 },
        { from: '704', to: '458', owner: '392', troopsLabel: '15万', speed: 0.28, delay: 0.5 },
        { from: '608', to: '360', owner: '392', troopsLabel: '18万', speed: 0.26, delay: 0.85 },
        { from: '392', to: '156', owner: '392', troopsLabel: '65万', speed: 0.22, delay: 1.0 },
      ],
      bubbles: [
        { provinceId: '392', text: '石油資源を確保せよ！', tone: 'war' },
        { provinceId: '840', text: 'Remember Pearl Harbor!', tone: 'panic' },
      ],
      quiz: {
        question: '1941年に日本が対米開戦に踏み切る直前、米国が示した最後通牒的な交渉案は？',
        choices: ['ルーズヴェルト提案', 'ハル=ノート', 'サンフランシスコ案', 'カイロ宣言'],
        answerIndex: 1,
        explanation:
          '国務長官ハルが示したハル=ノートには中国・仏印からの無条件撤兵などが含まれており、日本政府は開戦を決断しました。',
      },
    },
    {
      id: 'ww2-5',
      dateLabel: '1942年6月〜1943年2月',
      phase: '転換点',
      title: 'ミッドウェー・スターリングラード・エルアラメイン',
      summary:
        '戦局の主導権が枢軸国から連合国へ完全に傾いた決定的局面です。太平洋ではミッドウェー海戦で日本海軍が空母4隻を失い、東部戦線ではスターリングラードの戦いでドイツ第6軍が壊滅、北アフリカでもエルアラメインの戦いで英軍が勝利しました。',
      points: [
        '1942年6月 ミッドウェー海戦：太平洋の制海・制空権が米国側へ移動',
        '1942年11月〜43年2月 スターリングラード：独ソ戦の転換点、ドイツは全面後退へ',
        '1942年10月 エルアラメイン：北アフリカでロンメル率いる独伊軍が敗走',
      ],
      keywords: [
        { term: 'ミッドウェー海戦', desc: '暗号解読で待ち伏せた米機動部隊が日本の主力空母4隻を撃沈した海戦。' },
        { term: 'スターリングラード攻防戦', desc: '市街戦の末、ソ連軍がドイツ第6軍を包囲降伏させた大戦最大の転換点。' },
        { term: 'エルアラメインの戦い', desc: 'エジプトで行われた戦い。スエズ運河を守り抜いた英軍が北アフリカを制圧。' },
      ],
      camera: { focus: '818', zoom: 2.65 },
      owners: {
        '616': '276',
        '250': '276',
        '804': '276',
        '112': '276',
        '434': '380',
        '788': '380',
      },
      alliances: [
        ['276', '380'],
        ['276', '392'],
        ['826', '840'],
        ['826', '643'],
        ['840', '643'],
      ],
      wars: [
        ['643', '276'],
        ['826', '276'],
        ['826', '380'],
        ['840', '392'],
      ],
      troopLabels: {
        '643': '550万',
        '276': '360万',
        '826': '240万',
        '840': '400万',
        '380': '140万',
        '392': '210万',
      },
      forces: [
        { nationId: '643', label: 'ソビエト連邦', side: 'allies_entente', troopsLabel: '550万' },
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '400万' },
        { nationId: '276', label: 'ドイツ国', side: 'axis_central', troopsLabel: '360万' },
      ],
      attacks: [
        { from: '643', to: '804', owner: '643', troopsLabel: '160万', speed: 0.28, delay: 0.2 },
        { from: '818', to: '434', owner: '826', troopsLabel: '22万', speed: 0.30, delay: 0.55 },
        { from: '012', to: '788', owner: '840', troopsLabel: '30万', speed: 0.28, delay: 0.9 },
      ],
      shells: [
        { from: '643', to: '804', owner: '643', kind: 'artillery', delay: 0.4, duration: 0.85 },
      ],
      bubbles: [
        { provinceId: '643', text: 'スターリングラード死守！', tone: 'gold' },
        { provinceId: '818', text: 'スエズ運河を守れ！', tone: 'war' },
      ],
      quiz: {
        question: '1942〜43年に起きた「第二次世界大戦の3大転換点」の組み合わせとして正しいのは？',
        choices: [
          'ミッドウェー・スターリングラード・エルアラメイン',
          '真珠湾・ダンケルク・ベルリン',
          'ヴェルダン・ソンム・ユトランド',
          'ノルマンディー・レイテ沖・沖縄',
        ],
        answerIndex: 0,
        explanation:
          '太平洋（ミッドウェー）・東部戦線（スターリングラード）・北アフリカ（エルアラメイン）で同時に連合国が主導権を握りました。',
      },
    },
    {
      id: 'ww2-6',
      dateLabel: '1943年7〜11月',
      phase: '反攻',
      title: 'イタリア降伏とカイロ・テヘラン会談',
      summary:
        '北アフリカを制圧した米英軍はシチリア島へ上陸し、イタリアではムッソリーニが失脚してバドリオ政権が9月に連合国と無条件降伏しました（三国枢軸の一角が崩壊）。年末にはカイロ会談とテヘラン会談が開かれ、対独・対日戦の最終方針が協議されます。',
      points: [
        '1943年9月 イタリアが無条件降伏（北部にはドイツ支援のサロ共和国が成立）',
        'カイロ会談（米・英・中）：日本の満州・台湾・朝鮮の返還/独立方針を明記',
        'テヘラン会談（米・英・ソ）：第二戦線（フランス上陸）の実施を合意',
      ],
      keywords: [
        { term: 'イタリアの降伏', desc: '1943年9月、バドリオ新政権が連合国と休戦。枢軸の一角が崩れた。' },
        { term: 'カイロ宣言', desc: 'ルーズヴェルト・チャーチル・蒋介石が対日無条件降伏と領土処理を確認。' },
        { term: 'テヘラン会談', desc: '米英ソ3首脳の初会談。翌1944年のノルマンディー上陸作戦を決定。' },
      ],
      camera: { focus: '380', zoom: 4.3 },
      owners: {
        '616': '276',
        '250': '276',
        '434': '826',
        '788': '840',
        '012': '840',
        '804': '643',
        '112': '276',
      },
      alliances: [
        ['276', '392'],
        ['826', '840'],
        ['826', '643'],
        ['840', '643'],
        ['840', '156'],
      ],
      wars: [
        ['840', '276'],
        ['826', '276'],
        ['643', '276'],
        ['840', '392'],
      ],
      troopLabels: {
        '380': '9月降伏',
        '276': '350万',
        '643': '600万',
        '840': '520万',
        '826': '270万',
      },
      forces: [
        { nationId: '643', label: 'ソビエト連邦', side: 'allies_entente', troopsLabel: '600万' },
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '520万' },
        { nationId: '276', label: 'ドイツ国', side: 'axis_central', troopsLabel: '350万' },
        { nationId: '380', label: 'イタリア', side: 'neutral', troopsLabel: '降伏・転換' },
      ],
      attacks: [
        { from: '788', to: '380', owner: '840', troopsLabel: '45万', speed: 0.30, delay: 0.2 },
        { from: '434', to: '380', owner: '826', troopsLabel: '30万', speed: 0.28, delay: 0.55 },
        { from: '643', to: '112', owner: '643', troopsLabel: '180万', speed: 0.25, delay: 0.9 },
      ],
      bubbles: [
        { provinceId: '380', text: '9月、連合国と降伏', tone: 'peace' },
        { provinceId: '276', text: '次はフランスが狙われる…', tone: 'panic' },
      ],
      quiz: {
        question: '1943年11月に米・英・ソの3首脳が初めて一堂に会し、フランス上陸を決定した会談は？',
        choices: ['カイロ会談', 'テヘラン会談', 'ヤルタ会談', 'ポツダム会談'],
        answerIndex: 1,
        explanation:
          'イランのテヘランでルーズヴェルト・チャーチル・スターリンが初会談し、ノルマンディー上陸作戦を合意しました。',
      },
    },
    {
      id: 'ww2-7',
      dateLabel: '1944年6〜8月',
      phase: '反攻',
      title: 'ノルマンディー上陸作戦とパリ解放',
      summary:
        '1944年6月6日（D-Day）、アイゼンハワー指揮の米・英・加連合軍が北フランスのノルマンディー海岸へ史上最大の上陸作戦を決行しました。東からもソ連軍の大攻勢（バグラチオン作戦）が呼応し、ドイツは東西の二正面から挟撃されて8月にはパリが解放されます。',
      points: [
        '初日だけで約15万人が上陸し、欧州西部に強固な第二戦線を確立',
        '8月にはド=ゴールの自由フランス軍も入り、パリが4年ぶりに解放',
        '東からソ連軍もポーランド・東欧へ雪崩れ込み、ドイツ本土防衛戦へ',
      ],
      keywords: [
        { term: 'ノルマンディー上陸作戦', desc: '1944年6月6日（D-Day）実施のオーヴァーロード作戦。米英軍が仏本土へ上陸。' },
        { term: 'バグラチオン作戦', desc: '同月にソ連が実施した大攻勢。ドイツ中央軍集団を壊滅させポーランドへ進撃。' },
        { term: '第二戦線', desc: 'スターリンが早期開設を強く求めていた西欧方面の対独戦線。' },
      ],
      camera: { focus: '250', zoom: 4.6 },
      owners: {
        '250': '276',
        '056': '276',
        '528': '276',
        '616': '276',
        '112': '643',
        '804': '643',
        '380': '840',
      },
      alliances: [
        ['840', '826'],
        ['840', '250'],
        ['826', '250'],
        ['840', '643'],
        ['826', '643'],
      ],
      wars: [
        ['840', '276'],
        ['826', '276'],
        ['250', '276'],
        ['643', '276'],
      ],
      troopLabels: {
        '840': '650万',
        '826': '290万',
        '250': '解放',
        '643': '640万',
        '276': '280万',
      },
      forces: [
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '650万' },
        { nationId: '643', label: 'ソビエト連邦', side: 'allies_entente', troopsLabel: '640万' },
        { nationId: '826', label: 'イギリス連邦', side: 'allies_entente', troopsLabel: '290万' },
        { nationId: '276', label: 'ドイツ国', side: 'axis_central', troopsLabel: '280万' },
      ],
      attacks: [
        { from: '826', to: '250', owner: '840', troopsLabel: '120万', speed: 0.30, delay: 0.15 },
        { from: '826', to: '056', owner: '826', troopsLabel: '80万', speed: 0.28, delay: 0.45 },
        { from: '643', to: '616', owner: '643', troopsLabel: '220万', speed: 0.28, delay: 0.7 },
        { from: '250', to: '276', owner: '250', troopsLabel: '40万', speed: 0.25, delay: 1.05 },
      ],
      shells: [
        { from: '826', to: '250', owner: '840', kind: 'artillery', delay: 0.2, duration: 0.7 },
      ],
      bubbles: [
        { provinceId: '250', text: 'パリ解放！自由の勝利！', tone: 'gold' },
        { provinceId: '276', text: '東西から挟まれている…', tone: 'panic' },
      ],
      quiz: {
        question: '1944年6月6日の「D-Day」として知られる上陸作戦はどこで行われた？',
        choices: ['シチリア島', 'ノルマンディー', 'ガリポリ', 'サイパン島'],
        answerIndex: 1,
        explanation:
          '米英加の連合軍が北フランスのノルマンディー海岸に上陸し、パリ解放とドイツ本土進撃の道を開きました。',
      },
    },
    {
      id: 'ww2-8',
      dateLabel: '1945年2〜5月',
      phase: '終戦',
      title: 'ヤルタ会談とドイツの無条件降伏',
      summary:
        '1945年2月のヤルタ会談で米英ソ3首脳は、ドイツの分割占領・国際連合の創設、そしてドイツ降伏後3か月以内のソ連の対日参戦（ヤルタ秘密協定）を決めました。4月末にはソ連軍がベルリンへ突入してヒトラーは自殺し、5月8日にドイツは無条件降伏しました。',
      points: [
        'ヤルタ会談で戦後ドイツの4か国（米英ソ仏）分割管理と東欧の勢力圏が議論された',
        '1945年4月25日、エルベ川で米ソ両軍が邂逅（エルベの誓い）',
        '4月30日ヒトラー自殺、5月8日ドイツ無条件降伏で欧州の戦争が終結',
      ],
      keywords: [
        { term: 'ヤルタ会談', desc: '1945年2月クリミア半島で開催。戦後秩序とソ連対日参戦の密約を結んだ。' },
        { term: 'ヤルタ秘密協定', desc: '千島列島のソ連引き渡し等を条件にソ連が対日参戦を約束した密約。' },
        { term: 'ニュルンベルク裁判', desc: '戦後、ナチス指導者の戦争犯罪・人道に対する罪を裁いた国際軍事裁判。' },
      ],
      camera: { focus: '276', zoom: 4.6 },
      owners: {
        '250': '250',
        '056': '826',
        '528': '826',
        '616': '643',
        '203': '643',
        '703': '643',
        '348': '643',
        '642': '643',
        '100': '643',
      },
      alliances: [
        ['840', '826'],
        ['840', '643'],
        ['826', '643'],
        ['840', '250'],
      ],
      wars: [
        ['643', '276'],
        ['840', '276'],
        ['826', '276'],
      ],
      troopLabels: {
        '643': '650万',
        '840': '700万',
        '826': '290万',
        '276': '180万',
        '616': 'ソ占領',
      },
      forces: [
        { nationId: '643', label: 'ソビエト連邦', side: 'allies_entente', troopsLabel: '650万' },
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '700万' },
        { nationId: '276', label: 'ドイツ（降伏）', side: 'axis_central', troopsLabel: '5月8日終戦' },
      ],
      attacks: [
        { from: '616', to: '276', owner: '643', troopsLabel: '250万', speed: 0.30, delay: 0.15 },
        { from: '250', to: '276', owner: '840', troopsLabel: '180万', speed: 0.28, delay: 0.45 },
      ],
      shells: [
        { from: '616', to: '276', owner: '643', kind: 'artillery', delay: 0.3, duration: 0.7 },
      ],
      bubbles: [
        { provinceId: '276', text: '5月8日、無条件降伏', tone: 'peace' },
        { provinceId: '643', text: 'ベルリン陥落！', tone: 'gold' },
      ],
      quiz: {
        question: '1945年2月のヤルタ会談で密約された、アジアに関する重要な取り決めは？',
        choices: [
          '日本への原爆投下',
          'ドイツ降伏後のソ連の対日参戦',
          '中華人民共和国の建国承認',
          'サンフランシスコ平和条約',
        ],
        answerIndex: 1,
        explanation:
          'ヤルタ秘密協定により、ソ連は千島列島引き渡し等を条件としてドイツ降伏後3か月以内の対日参戦を約束しました。',
      },
    },
    {
      id: 'ww2-9',
      dateLabel: '1945年7〜9月',
      phase: '終戦',
      title: 'ポツダム宣言・原爆投下と日本の降伏',
      summary:
        'ドイツ降伏後の1945年7月、米・英・中はポツダム宣言を発表して日本に無条件降伏を求めました。8月6日広島・9日長崎に原子爆弾が投下され、8月8日にはソ連が日ソ中立条約を破って満州へ侵攻。8月14日にポツダム宣言受諾を決定し、8月15日（玉音放送）で戦争が終結しました。',
      points: [
        '8月6日 広島・8月9日 長崎への原爆投下により計20万人以上の尊い命が失われた',
        '8月8日 ソ連の対日参戦（満州・樺太・千島侵攻）が後の北方領土問題につながる',
        '9月2日 降伏文書調印、10月に国際連合が正式発足し、世界は米ソ冷戦の時代へ',
      ],
      keywords: [
        { term: 'ポツダム宣言', desc: '1945年7月26日、米英中が発表した日本の無条件降伏・民主化を求める宣言。' },
        { term: '原子爆弾投下', desc: 'マンハッタン計画で開発された初の核兵器を広島・長崎に使用。' },
        { term: '国際連合（UN）', desc: '1945年10月発足。拒否権を持つ5常任理事国（米英ソ仏中）を中心に設立。' },
      ],
      camera: { focus: '392', zoom: 3.6 },
      owners: {
        '410': '392',
        '408': '392',
        '158': '392',
      },
      alliances: [
        ['840', '826'],
        ['840', '643'],
        ['840', '156'],
      ],
      wars: [
        ['840', '392'],
        ['643', '392'],
        ['156', '392'],
      ],
      troopLabels: {
        '392': '8月終戦',
        '840': '1200万',
        '643': '160万（満州）',
        '156': '戦勝',
      },
      forces: [
        { nationId: '840', label: 'アメリカ合衆国', side: 'allies_entente', troopsLabel: '総兵力1200万' },
        { nationId: '643', label: 'ソ連（極東軍）', side: 'allies_entente', troopsLabel: '160万' },
        { nationId: '392', label: '日本（降伏）', side: 'axis_central', troopsLabel: '8月15日終戦' },
      ],
      attacks: [
        { from: '643', to: '408', owner: '643', troopsLabel: '150万', speed: 0.26, delay: 0.35 },
      ],
      shells: [
        { from: '840', to: '392', owner: '840', kind: 'nuke', delay: 0.25, duration: 1.45 },
      ],
      bubbles: [
        { provinceId: '392', text: 'ポツダム宣言受諾・終戦', tone: 'peace' },
        { provinceId: '840', text: '9月2日、降伏文書調印', tone: 'gold' },
      ],
      quiz: {
        question: '1945年7月、米・英・中の名で発表され、日本に無条件降伏を求めた宣言は？',
        choices: ['カイロ宣言', 'ポツダム宣言', '大西洋憲章', 'サンフランシスコ宣言'],
        answerIndex: 1,
        explanation:
          'ドイツ降伏後に開催されたポツダム会談から発表されたポツダム宣言を、日本は8月14日に受諾しました。',
      },
    },
  ],
};
