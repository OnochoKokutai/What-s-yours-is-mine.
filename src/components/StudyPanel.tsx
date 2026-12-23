import { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Swords,
  XCircle,
} from 'lucide-react';
import { CountryBallIcon } from './CountryBallIcon';
import {
  formatJapaneseTroops,
  type StudyChapter,
  type StudyScenarioId,
} from '../game/studyData';

export interface LiveStudyTroopEntry {
  current: number;
  initial: number;
  label: string;
}

type StudyTab = 'lesson' | 'forces' | 'quiz';

interface StudyPanelProps {
  scenario: StudyScenarioId;
  chapterIndex: number;
  chapters: StudyChapter[];
  liveTroops: Record<string, LiveStudyTroopEntry>;
  autoPlay: boolean;
  onChangeScenario: (scenario: StudyScenarioId) => void;
  onSelectChapter: (index: number) => void;
  onReplay: () => void;
  onToggleAutoPlay: () => void;
  onExit: () => void;
}

const PHASE_STYLE: Record<StudyChapter['phase'], string> = {
  開戦: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
  拡大: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
  膠着: 'bg-slate-500/20 text-slate-200 border-slate-400/35',
  転換点: 'bg-amber-500/18 text-amber-200 border-amber-400/45',
  反攻: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
  終戦: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35',
};

const SIDE_META = {
  axis_central: {
    dot: 'bg-rose-400',
    bar: 'bg-rose-400/85',
    badge: 'text-rose-200 bg-rose-500/12 border-rose-400/30',
  },
  allies_entente: {
    dot: 'bg-sky-400',
    bar: 'bg-sky-400/85',
    badge: 'text-sky-200 bg-sky-500/12 border-sky-400/30',
  },
  neutral: {
    dot: 'bg-slate-400',
    bar: 'bg-slate-400/70',
    badge: 'text-slate-300 bg-slate-700/40 border-white/10',
  },
} as const;

export function StudyPanel({
  scenario,
  chapterIndex,
  chapters,
  liveTroops,
  autoPlay,
  onChangeScenario,
  onSelectChapter,
  onReplay,
  onToggleAutoPlay,
  onExit,
}: StudyPanelProps) {
  const chapter = chapters[chapterIndex] ?? chapters[0];
  const quizzes = [chapter.quiz, ...(chapter.extraQuizzes ?? [])];
  const [tab, setTab] = useState<StudyTab>('lesson');
  const [answers, setAnswers] = useState<Record<number, number>>({});

  useEffect(() => {
    setAnswers({});
  }, [chapter.id]);

  const sideLabels =
    scenario === 'ww1'
      ? { axis_central: '同盟国側', allies_entente: '協商国側', neutral: '中立' }
      : { axis_central: '枢軸国側', allies_entente: '連合国側', neutral: '中立' };

  const isFirst = chapterIndex <= 0;
  const isLast = chapterIndex >= chapters.length - 1;
  const answeredCount = Object.keys(answers).length;
  const correctCount = quizzes.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.answerIndex ? 1 : 0),
    0
  );

  return (
    <aside className="w-full lg:w-[400px] xl:w-[420px] h-[50%] lg:h-full bg-[#0b1523] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col shrink-0 z-10">
      {/* Top era selector & controls */}
      <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0 bg-[#0d1929]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-amber-300 text-xs font-semibold">
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>学習モード（高校世界史）</span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="text-[11px] text-slate-300 hover:text-white px-2 py-1 rounded-md hover:bg-slate-800 transition-colors"
          >
            閉じる
          </button>
        </div>

        {/* Era toggle */}
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-950/70 border border-white/10">
          <button
            type="button"
            onClick={() => onChangeScenario('ww1')}
            className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
              scenario === 'ww1'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            WW1（1914〜18）
          </button>
          <button
            type="button"
            onClick={() => onChangeScenario('ww2')}
            className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
              scenario === 'ww2'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            WW2（1939〜45）
          </button>
        </div>

        {/* Timeline dots */}
        <div className="flex items-center gap-1">
          {chapters.map((ch, idx) => {
            const active = idx === chapterIndex;
            const passed = idx < chapterIndex;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChapter(idx)}
                title={`${ch.dateLabel}：${ch.title}`}
                className={`h-2 rounded-full transition-all flex-1 ${
                  active
                    ? 'bg-amber-400'
                    : passed
                    ? 'bg-amber-400/40 hover:bg-amber-400/65'
                    : 'bg-slate-700 hover:bg-slate-500'
                }`}
                aria-label={`${idx + 1}章 ${ch.title}`}
              />
            );
          })}
        </div>

        {/* Stepper controls */}
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => onSelectChapter(chapterIndex - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed border border-white/10 text-xs text-slate-100 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>前へ</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-white/10 text-[11px] text-amber-200 transition-colors"
              title="初期兵力に戻して進軍・砲撃を再再生"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>再再生</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutoPlay}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors ${
                autoPlay
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-800/80 border-white/10 text-slate-200 hover:bg-slate-700'
              }`}
              title="自動で次の章へ進める"
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>自動</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isLast}
            onClick={() => onSelectChapter(chapterIndex + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-35 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors"
          >
            <span>次へ</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="grid grid-cols-3 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => setTab('lesson')}
            className={`inline-flex items-center justify-center gap-1 py-1.5 text-[11.5px] font-semibold rounded-lg border transition-colors ${
              tab === 'lesson'
                ? 'bg-slate-800 border-amber-400/55 text-amber-200'
                : 'bg-slate-950/40 border-white/5 text-slate-400 hover:text-slate-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>解説・年表</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('forces')}
            className={`inline-flex items-center justify-center gap-1 py-1.5 text-[11.5px] font-semibold rounded-lg border transition-colors ${
              tab === 'forces'
                ? 'bg-slate-800 border-sky-400/55 text-sky-200'
                : 'bg-slate-950/40 border-white/5 text-slate-400 hover:text-slate-100'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>兵力・用語</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('quiz')}
            className={`inline-flex items-center justify-center gap-1 py-1.5 text-[11.5px] font-semibold rounded-lg border transition-colors ${
              tab === 'quiz'
                ? 'bg-slate-800 border-emerald-400/55 text-emerald-200'
                : 'bg-slate-950/40 border-white/5 text-slate-400 hover:text-slate-100'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>
              クイズ {answeredCount > 0 ? `${correctCount}/${quizzes.length}` : `(${quizzes.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable historical content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
        {/* Compact chapter header always visible */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5">
              <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-300 bg-amber-500/12 border border-amber-400/30 px-2 py-0.5 rounded">
                {chapter.dateLabel}
              </span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  PHASE_STYLE[chapter.phase]
                }`}
              >
                {chapter.phase}
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {chapterIndex + 1} / {chapters.length}
            </span>
          </div>

          <h2
            className="text-lg font-bold text-slate-50 leading-snug"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {chapter.title}
          </h2>
        </div>

        {/* LIVE compact troop bar visible even on lesson tab so drops feel immediate */}
        {tab === 'lesson' ? (
          <>
            <div className="rounded-xl bg-[#101c2d] border border-white/10 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-semibold text-sky-200 flex items-center gap-1">
                  <Swords className="w-3 h-3" />
                  リアルタイム戦況（兵力変動）
                </span>
                <button
                  type="button"
                  onClick={() => setTab('forces')}
                  className="text-slate-400 hover:text-amber-300 transition-colors"
                >
                  詳細へ
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {chapter.forces.slice(0, 4).map((f, i) => {
                  const live = liveTroops[f.nationId];
                  const delta = live ? live.current - live.initial : 0;
                  const pct = live && live.initial > 0 ? Math.max(4, Math.min(100, (live.current / live.initial) * 100)) : 100;
                  const sMeta = SIDE_META[f.side];
                  return (
                    <div
                      key={`${f.nationId}-${i}`}
                      className="rounded-lg bg-slate-900/75 border border-white/6 px-2 py-1.5 space-y-1"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <CountryBallIcon flagId={f.nationId} size={18} mood={delta < 0 ? 'worried' : 'calm'} />
                        <span className="text-[11px] font-medium text-slate-100 truncate">
                          {f.label}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-1 font-mono tabular-nums text-[11px]">
                        <span className="text-slate-50 font-semibold">
                          {live ? live.label : f.troopsLabel}
                        </span>
                        {delta !== 0 ? (
                          <span
                            className={`text-[10px] font-bold ${
                              delta < 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {delta > 0 ? '+' : '-'}
                            {formatJapaneseTroops(Math.abs(delta))}
                          </span>
                        ) : null}
                      </div>
                      <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${sMeta.bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Summary */}
            <p className="text-[12.5px] leading-relaxed text-slate-200/95">
              {chapter.summary}
            </p>

            {/* Background */}
            {chapter.background ? (
              <section className="rounded-xl bg-[#101c2d] border border-white/10 p-3 space-y-1">
                <div className="text-[11px] font-semibold text-amber-300">背景・原因</div>
                <p className="text-[12px] leading-relaxed text-slate-200">
                  {chapter.background}
                </p>
              </section>
            ) : null}

            {/* Timeline */}
            {chapter.timeline && chapter.timeline.length > 0 ? (
              <section className="rounded-xl bg-[#101c2d] border border-white/10 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>主な出来事・年表</span>
                </div>
                <ol className="space-y-2 border-l border-amber-400/35 pl-3 ml-1">
                  {chapter.timeline.map((item, idx) => (
                    <li key={idx} className="relative text-[12px] leading-snug">
                      <span className="absolute -left-[16.5px] top-1.5 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-[#101c2d]" />
                      <div className="font-mono tabular-nums text-[10.5px] text-amber-300 font-semibold">
                        {item.date}
                      </div>
                      <div className="text-slate-100 mt-0.5">{item.event}</div>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {/* Key exam points */}
            <section className="rounded-xl bg-[#101c2d] border border-white/10 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                <BookOpen className="w-3.5 h-3.5" />
                <span>要点整理（高校世界史）</span>
              </div>
              <ul className="space-y-1.5">
                {chapter.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2 text-[12px] leading-snug text-slate-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Aftermath & casualties */}
            {chapter.aftermath || chapter.casualties ? (
              <section className="rounded-xl bg-[#101c2d] border border-emerald-400/20 p-3 space-y-1.5">
                <div className="text-[11px] font-semibold text-emerald-300">結果・その後の影響</div>
                {chapter.aftermath ? (
                  <p className="text-[12px] leading-relaxed text-slate-200">
                    {chapter.aftermath}
                  </p>
                ) : null}
                {chapter.casualties ? (
                  <div className="text-[11px] font-mono tabular-nums text-rose-200 bg-rose-500/10 border border-rose-400/25 rounded-lg px-2.5 py-1.5 mt-1">
                    {chapter.casualties}
                  </div>
                ) : null}
              </section>
            ) : null}
          </>
        ) : null}

        {tab === 'forces' ? (
          <>
            <section className="rounded-xl bg-[#101c2d] border border-white/10 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
                  <Swords className="w-3.5 h-3.5" />
                  <span>兵力データ（初期 → 現在）</span>
                </div>
                <span className="text-[10px] text-slate-400">攻撃・砲撃で減少</span>
              </div>
              <div className="space-y-2">
                {chapter.forces.map((f, i) => {
                  const sMeta = SIDE_META[f.side];
                  const live = liveTroops[f.nationId];
                  const delta = live ? live.current - live.initial : 0;
                  const pct = live && live.initial > 0 ? Math.max(4, Math.min(100, (live.current / live.initial) * 100)) : 100;
                  return (
                    <div
                      key={`${f.nationId}-${i}`}
                      className="px-2.5 py-2 rounded-lg bg-slate-900/70 border border-white/6 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CountryBallIcon flagId={f.nationId} size={24} mood={delta < 0 ? 'worried' : 'calm'} />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              {f.label}
                            </div>
                            <div className="flex items-center gap-1">
                              <span className={`w-1.5 h-1.5 rounded-full ${sMeta.dot}`} />
                              <span className="text-[10px] text-slate-400">
                                {sideLabels[f.side]}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div
                            className={`text-[12px] font-bold px-2 py-0.5 rounded border whitespace-nowrap ${sMeta.badge}`}
                          >
                            {live ? live.label : f.troopsLabel}
                          </div>
                          {live && delta !== 0 ? (
                            <div
                              className={`text-[10px] mt-0.5 font-semibold ${
                                delta < 0 ? 'text-rose-400' : 'text-emerald-400'
                              }`}
                            >
                              初期 {formatJapaneseTroops(live.initial)} ({delta > 0 ? '+' : '-'}
                              {formatJapaneseTroops(Math.abs(delta))})
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${sMeta.bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {chapter.casualties ? (
                <div className="text-[11px] font-mono tabular-nums text-rose-200 bg-rose-500/10 border border-rose-400/25 rounded-lg px-2.5 py-1.5">
                  {chapter.casualties}
                </div>
              ) : null}
            </section>

            {/* Key terms */}
            <section className="rounded-xl bg-[#101c2d] border border-white/10 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
                <Shield className="w-3.5 h-3.5" />
                <span>重要用語（{chapter.keywords.length}語）</span>
              </div>
              <div className="space-y-2.5">
                {chapter.keywords.map((kw, i) => (
                  <div key={i} className="border-l-2 border-emerald-400/60 pl-2.5">
                    <div className="text-xs font-bold text-slate-100">{kw.term}</div>
                    <div className="text-[11.5px] leading-snug text-slate-300 mt-0.5">
                      {kw.desc}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {tab === 'quiz' ? (
          <div className="space-y-3">
            {quizzes.map((q, qIdx) => {
              const picked = answers[qIdx];
              const answered = picked !== undefined;
              const isRight = answered && picked === q.answerIndex;
              return (
                <section
                  key={qIdx}
                  className="rounded-xl bg-[#101c2d] border border-amber-400/25 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>確認クイズ 第{qIdx + 1}問</span>
                    </span>
                    {answered ? (
                      <span className={isRight ? 'text-emerald-300' : 'text-rose-300'}>
                        {isRight ? '正解' : '不正解'}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[12.5px] font-medium text-slate-100 leading-snug">
                    {q.question}
                  </p>
                  <div className="space-y-1.5">
                    {q.choices.map((choice, cIdx) => {
                      const isPicked = picked === cIdx;
                      const isAnswer = cIdx === q.answerIndex;
                      let cls =
                        'bg-slate-900/75 border-white/10 text-slate-200 hover:border-amber-400/50 hover:bg-slate-800/80';
                      if (answered) {
                        if (isAnswer) {
                          cls = 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100';
                        } else if (isPicked) {
                          cls = 'bg-rose-500/20 border-rose-400/70 text-rose-100';
                        } else {
                          cls = 'bg-slate-900/40 border-white/5 text-slate-500';
                        }
                      }
                      return (
                        <button
                          key={cIdx}
                          type="button"
                          disabled={answered}
                          onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: cIdx }))}
                          className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs transition-colors ${cls}`}
                        >
                          <span>{choice}</span>
                          {answered && isAnswer ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                          ) : answered && isPicked ? (
                            <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  {answered ? (
                    <div
                      className={`rounded-lg px-2.5 py-2 text-[11.5px] leading-snug border ${
                        isRight
                          ? 'bg-emerald-950/60 border-emerald-400/40 text-emerald-100'
                          : 'bg-rose-950/60 border-rose-400/40 text-rose-100'
                      }`}
                    >
                      <div className="font-bold mb-0.5">{isRight ? '正解！' : 'おしい！'}</div>
                      <div className="text-slate-100/95">{q.explanation}</div>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : null}

        <div className="text-[10px] leading-relaxed text-slate-500 pb-2">
          ※ 兵力は動員数・主力戦線規模の高校世界史ベースの概数です。「再再生」で初期兵力と領土に戻して何度でも確認できます。
        </div>
      </div>
    </aside>
  );
}
