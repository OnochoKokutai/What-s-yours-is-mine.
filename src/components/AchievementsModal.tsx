import { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Crosshair,
  Flag,
  Globe,
  Handshake,
  History,
  Lock,
  Radiation,
  Shield,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCESSORIES,
  ACHIEVEMENTS,
  SCENARIOS,
  getDisplayedAccessory,
} from '../game/gameContent';
import type { AccessoryId, AchievementDef, Difficulty, GameMetaData } from '../game/types';
import { NATION_MAP } from '../game/worldData';
import { CountryBallIcon } from './CountryBallIcon';

interface AchievementsModalProps {
  meta: GameMetaData;
  currentNationId: string;
  currentNationName: string;
  onEquipAccessory: (nationId: string, accessory: AccessoryId | 'none' | null) => void;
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

export function AchievementsModal({
  meta,
  currentNationId,
  currentNationName,
  onEquipAccessory,
  onClose,
}: AchievementsModalProps) {
  const [tab, setTab] = useState<'achievements' | 'accessories' | 'records'>('achievements');
  const unlockedCount = Object.keys(meta.unlockedAchievements).length;
  const unlockedAccCount = Object.keys(meta.unlockedAccessories).length;
  const equippedForCurrent = getDisplayedAccessory(meta, currentNationId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#0f1c2e] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base font-bold text-slate-50">実績・装飾・クリア記録</h2>
              <p className="text-[11px] text-slate-400">
                実績 {unlockedCount}/{ACHIEVEMENTS.length} · 装飾 {unlockedAccCount}/{ACCESSORIES.length} · 記録 {meta.records.length}件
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

        <div className="grid grid-cols-3 gap-1 p-1.5 mx-5 mt-4 bg-slate-950/60 border border-white/10 rounded-lg shrink-0">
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
            onClick={() => setTab('accessories')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'accessories' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            装飾 ({unlockedAccCount}/{ACCESSORIES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('records')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
              tab === 'records' ? 'bg-amber-400 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
            }`}
          >
            記録 ({meta.records.length})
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
          ) : tab === 'accessories' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CountryBallIcon
                    flagId={currentNationId}
                    size={36}
                    mood="happy"
                    accessory={equippedForCurrent}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {currentNationName} の装着中アクセサリ
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {equippedForCurrent
                        ? ACCESSORIES.find((a) => a.id === equippedForCurrent)?.name ?? '装着中'
                        : '未装着（その国でクリアすると自動で解放＆装着）'}
                    </div>
                  </div>
                </div>
                {equippedForCurrent ? (
                  <button
                    type="button"
                    onClick={() => onEquipAccessory(currentNationId, 'none')}
                    className="px-2.5 py-1 text-[11px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 transition-colors shrink-0"
                  >
                    外す
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ACCESSORIES.map((acc) => {
                  const unlocked = Boolean(meta.unlockedAccessories[acc.id]);
                  const previewNationId =
                    acc.nationId && NATION_MAP[acc.nationId] ? acc.nationId : currentNationId;
                  const isEquippedHere = equippedForCurrent === acc.id;

                  return (
                    <div
                      key={acc.id}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                        isEquippedHere
                          ? 'bg-emerald-500/14 border-emerald-400/55'
                          : unlocked
                          ? 'bg-amber-500/10 border-amber-400/35'
                          : 'bg-slate-900/55 border-white/10 opacity-75'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <CountryBallIcon
                          flagId={previewNationId}
                          size={44}
                          mood={unlocked ? 'happy' : 'calm'}
                          accessory={acc.id}
                          className={unlocked ? '' : 'grayscale opacity-55'}
                        />
                        {!unlocked ? (
                          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-900 border border-white/15 flex items-center justify-center">
                            <Lock className="w-2.5 h-2.5 text-slate-400" />
                          </span>
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-semibold truncate ${unlocked ? 'text-slate-100' : 'text-slate-300'}`}>
                            {acc.name}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">{acc.desc}</p>
                      </div>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() =>
                            onEquipAccessory(currentNationId, isEquippedHere ? 'none' : acc.id)
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors shrink-0 ${
                            isEquippedHere
                              ? 'bg-emerald-600/30 border-emerald-400/60 text-emerald-100'
                              : 'bg-slate-800 hover:bg-amber-500/20 border-white/15 hover:border-amber-400/50 text-slate-200 hover:text-amber-100'
                          }`}
                        >
                          {isEquippedHere ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>装着中</span>
                            </>
                          ) : (
                            <span>着ける</span>
                          )}
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-500 shrink-0">未解放</span>
                      )}
                    </div>
                  );
                })}
              </div>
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
                  <CountryBallIcon
                    flagId={rec.nationId}
                    size={28}
                    mood="happy"
                    accessory={getDisplayedAccessory(meta, rec.nationId)}
                  />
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
