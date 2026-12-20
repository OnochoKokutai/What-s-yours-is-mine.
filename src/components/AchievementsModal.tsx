import { useState } from 'react';
import {
  Coins,
  Crown,
  Crosshair,
  Flag,
  Globe,
  Handshake,
  History,
  Radiation,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, SCENARIOS } from '../game/gameContent';
import type { AchievementDef, Difficulty, GameMetaData } from '../game/types';
import { CountryBallIcon } from './CountryBallIcon';

interface AchievementsModalProps {
  meta: GameMetaData;
  onClose: () => void;
}

const DIFF_LABEL: Record<Difficulty, string> = {
  easy: '易しい',
  normal: '標準',
  hard: '難しい',
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function renderIcon(icon: AchievementDef['icon'], unlocked: boolean) {
  const cls = `w-4 h-4 ${unlocked ? 'text-amber-300' : 'text-slate-500'}`;
  switch (icon) {
    case 'trophy': return <Trophy className={cls} />;
    case 'zap': return <Zap className={cls} />;
    case 'globe': return <Globe className={cls} />;
    case 'handshake': return <Handshake className={cls} />;
    case 'dove': return <Sparkles className={cls} />;
    case 'nuke': return <Radiation className={cls} />;
    case 'crown': return <Crown className={cls} />;
    case 'history': return <History className={cls} />;
    case 'shield': return <Shield className={cls} />;
    case 'coins': return <Coins className={cls} />;
    case 'flag': return <Flag className={cls} />;
    case 'target': return <Crosshair className={cls} />;
  }
}

export function AchievementsModal({ meta, onClose }: AchievementsModalProps) {
  const [tab, setTab] = useState<'achievements' | 'records'>('achievements');
  const unlockedCount = Object.keys(meta.unlockedAchievements).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-[#0f1c2e] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base font-bold text-slate-50">実績図鑑・クリア記録</h2>
              <p className="text-[11px] text-slate-400">
                解除済み {unlockedCount}/{ACHIEVEMENTS.length} · 記録 {meta.records.length}件
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="閉じる"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1.5 mx-5 mt-4 bg-slate-950/60 border border-white/10 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setTab('achievements')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'achievements' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            実績 ({unlockedCount}/{ACHIEVEMENTS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('records')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'records' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            最速クリア記録 ({meta.records.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 min-h-0">
          {tab === 'achievements' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = Boolean(meta.unlockedAchievements[ach.id]);
                return (
                  <div
                    key={ach.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                      unlocked
                        ? 'bg-amber-500/12 border-amber-400/40'
                        : 'bg-slate-900/55 border-white/10 opacity-65'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                        unlocked
                          ? 'bg-amber-500/20 border-amber-400/40'
                          : 'bg-slate-950/60 border-white/10'
                      }`}
                    >
                      {renderIcon(ach.icon, unlocked)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${unlocked ? 'text-amber-100' : 'text-slate-200'}`}>
                          {ach.title}
                        </span>
                        {unlocked ? (
                          <span className="text-[10px] text-amber-300 font-medium shrink-0">達成</span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{ach.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : meta.records.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              まだクリア記録がありません。世界大戦に勝利すると、ここに最速ランキングが記録されます。
            </div>
          ) : (
            <div className="space-y-2">
              {meta.records.map((rec, i) => (
                <div
                  key={rec.id}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-900/65 border border-white/10"
                >
                  <span
                    className={`w-6 text-center text-xs font-mono font-bold ${
                      i === 0 ? 'text-amber-300' : i === 1 ? 'text-slate-200' : i === 2 ? 'text-orange-300' : 'text-slate-500'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <CountryBallIcon flagId={rec.nationId} size={26} mood="happy" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100 truncate">
                      <span>{rec.nationName}</span>
                      <span className="text-[10px] font-normal text-slate-400">
                        {SCENARIOS[rec.scenario]?.shortName ?? rec.scenario} · {DIFF_LABEL[rec.difficulty]}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{rec.reason === 'coalition' ? '同盟統一' : '世界制覇'}</span>
                      <span>·</span>
                      <span>{rec.nukesUsed > 0 ? `決戦兵器 ${rec.nukesUsed}発` : '非核クリア'}</span>
                      <span>·</span>
                      <span>{formatDate(rec.date)}</span>
                    </div>
                  </div>
                  <span className="text-sm font-mono tabular-nums text-amber-300 font-semibold shrink-0">
                    {formatTime(rec.elapsedSeconds)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
