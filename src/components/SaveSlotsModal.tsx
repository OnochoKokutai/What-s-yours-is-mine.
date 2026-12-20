import { FolderOpen, Play, Save, Trash2, X } from 'lucide-react';
import { SCENARIOS } from '../game/gameContent';
import type { Difficulty, SaveSummary } from '../game/types';
import { NATION_MAP } from '../game/worldData';
import { CountryBallIcon } from './CountryBallIcon';

interface SaveSlotsModalProps {
  slots: Array<SaveSummary | null>;
  activeSlot: number | null;
  canSave: boolean;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onDeleteSlot: (slot: number) => void;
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

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export function SaveSlotsModal({
  slots,
  activeSlot,
  canSave,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onClose,
}: SaveSlotsModalProps) {
  const usedCount = slots.filter(Boolean).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-[#0f1c2e] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-emerald-300" />
            <div>
              <h2 className="text-base font-bold text-slate-50">セーブスロット管理</h2>
              <p className="text-[11px] text-slate-400">
                使用中 {usedCount}/{slots.length}枠
                {canSave
                  ? activeSlot !== null
                    ? ` · 自動セーブ先: スロット ${activeSlot + 1}`
                    : ' · 空き枠なし（保存先を選択してください）'
                  : ' · ブラウザに自動保存'}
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

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-2.5">
          {slots.map((summary, idx) => {
            const isActive = canSave && activeSlot === idx;
            const scen = summary ? SCENARIOS[summary.scenario] : null;
            const nationName = summary
              ? scen?.nationNameOverrides[summary.playerNationId] ??
                NATION_MAP[summary.playerNationId]?.name ??
                '国家'
              : null;

            return (
              <div
                key={idx}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-emerald-500/12 border-emerald-400/50'
                    : summary
                    ? 'bg-slate-900/70 border-white/12'
                    : 'bg-slate-950/45 border-white/8 border-dashed'
                }`}
              >
                <div className="flex flex-col items-center justify-center w-14 shrink-0">
                  <span
                    className={`text-[10px] font-mono font-semibold ${
                      isActive ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    SLOT {idx + 1}
                  </span>
                  {isActive ? (
                    <span className="text-[9px] text-emerald-300/90 mt-0.5">自動保存</span>
                  ) : null}
                </div>

                {summary ? (
                  <>
                    <CountryBallIcon flagId={summary.playerNationId} size={30} mood="happy" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 truncate">
                        <span>{nationName}</span>
                        <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-slate-800 border border-white/10 text-slate-300 shrink-0">
                          {scen?.shortName ?? '現代'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums truncate mt-0.5">
                        {summary.playerProvinces}領 · {formatTime(summary.elapsedSeconds)} ·{' '}
                        {DIFF_LABEL[summary.difficulty]} · {formatSavedAt(summary.savedAt)}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 min-w-0 py-1.5 text-xs text-slate-500">
                    空きスロット
                  </div>
                )}

                <div className="flex items-center gap-1.5 shrink-0">
                  {canSave ? (
                    <button
                      type="button"
                      onClick={() => onSaveSlot(idx)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        summary
                          ? 'bg-slate-800 hover:bg-amber-500/20 border-white/15 hover:border-amber-400/50 text-slate-200 hover:text-amber-100'
                          : 'bg-emerald-600/25 hover:bg-emerald-600/40 border-emerald-400/45 text-emerald-100'
                      }`}
                      title={summary ? `スロット ${idx + 1} を上書き保存` : `スロット ${idx + 1} に保存`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{summary ? '上書き' : '保存'}</span>
                    </button>
                  ) : null}

                  {summary ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onLoadSlot(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap"
                        title={`スロット ${idx + 1} から再開`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>再開</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(idx)}
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition-colors"
                        aria-label={`スロット ${idx + 1} を削除`}
                        title={`スロット ${idx + 1} を削除`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-white/10 bg-slate-950/40 text-[11px] text-slate-400 flex items-center justify-between gap-2">
          <span>
            {canSave
              ? '選択中のスロットに30秒ごと自動で上書きされます。'
              : '新規ゲーム開始時は空きスロットが自動選択されます。'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors shrink-0"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
