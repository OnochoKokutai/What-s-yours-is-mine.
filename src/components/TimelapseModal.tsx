import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Pause, Play, RotateCcw, X } from 'lucide-react';
import { SCENARIOS } from '../game/gameContent';
import type { ScenarioId, TimelapseFrame } from '../game/types';
import { MAP_HEIGHT, MAP_WIDTH, NATION_MAP, PROVINCES, SPHERE_PATH_STR } from '../game/worldData';
import { CountryBallIcon } from './CountryBallIcon';

interface TimelapseModalProps {
  frames: TimelapseFrame[];
  scenario: ScenarioId;
  onClose: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function TimelapseModal({ frames, scenario, onClose }: TimelapseModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);

  const scen = SCENARIOS[scenario];

  const pathMap = useMemo(() => {
    const sphere = new Path2D(SPHERE_PATH_STR);
    const map = new Map<string, Path2D>();
    for (const p of PROVINCES) {
      map.set(p.id, new Path2D(p.pathStr));
    }
    return { sphere, map };
  }, []);

  const currentFrame = frames[Math.min(idx, Math.max(0, frames.length - 1))];

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const intervalMs = Math.max(60, Math.round(420 / speed));
    const id = window.setInterval(() => {
      setIdx((prev) => {
        if (prev >= frames.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, speed, frames.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !currentFrame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#091525';
    ctx.fillRect(0, 0, w, h);

    const sx = w / MAP_WIDTH;
    const sy = h / MAP_HEIGHT;
    const scale = Math.min(sx, sy);
    const ox = (w - MAP_WIDTH * scale) / 2;
    const oy = (h - MAP_HEIGHT * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#1b4163';
    ctx.fill(pathMap.sphere);

    for (const p of PROVINCES) {
      const path = pathMap.map.get(p.id);
      if (!path) continue;
      const ownerId = currentFrame.owners[p.id] ?? p.startingOwner;
      const accent = scen.nationAccentOverrides[ownerId] ?? NATION_MAP[ownerId]?.accent ?? '#64748B';
      ctx.fillStyle = '#ECE6D8';
      ctx.fill(path);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.72;
      ctx.fill(path);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke(path);
    }

    ctx.restore();
  }, [currentFrame, pathMap, scen]);

  const topEmpires = useMemo(() => {
    if (!currentFrame) return [];
    const counts: Record<string, number> = {};
    for (const ownerId of Object.values(currentFrame.owners)) {
      counts[ownerId] = (counts[ownerId] ?? 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([id, count]) => ({
        id,
        count,
        name: scen.nationNameOverrides[id] ?? NATION_MAP[id]?.name ?? id,
        accent: scen.nationAccentOverrides[id] ?? NATION_MAP[id]?.accent ?? '#64748B',
      }));
  }, [currentFrame, scen]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl bg-[#0f1c2e] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-50">勢力図タイムラプス再生</h2>
            <p className="text-[11px] text-slate-400">
              {scen.yearLabel}・{scen.name} / 全{frames.length}フレーム
            </p>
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

        <div className="p-4 flex-1 min-h-0 flex flex-col gap-3">
          <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#091525]">
            <canvas
              ref={canvasRef}
              width={960}
              height={510}
              className="w-full h-auto block"
            />
            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#0d1724]/85 border border-white/10 text-xs font-mono tabular-nums text-amber-300">
              {currentFrame ? formatTime(currentFrame.t) : '0:00'}
            </div>
          </div>

          {/* Top Empires Snapshot */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {topEmpires.map((emp, rank) => (
              <div
                key={emp.id}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/75 border border-white/10"
              >
                <span className="text-[10px] font-mono text-slate-400">#{rank + 1}</span>
                <CountryBallIcon flagId={emp.id} size={22} />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-slate-100 truncate">{emp.name}</div>
                  <div className="text-[10px] font-mono tabular-nums text-amber-300">{emp.count}領</div>
                </div>
              </div>
            ))}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (idx >= frames.length - 1) setIdx(0);
                setPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold transition-colors"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? '一時停止' : '再生'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIdx(0);
                setPlaying(true);
              }}
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
              aria-label="最初から再生"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <input
              type="range"
              min={0}
              max={Math.max(0, frames.length - 1)}
              value={Math.min(idx, Math.max(0, frames.length - 1))}
              onChange={(e) => {
                setPlaying(false);
                setIdx(Number(e.target.value));
              }}
              className="flex-1 min-w-[120px] accent-amber-400"
            />

            <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-lg p-0.5">
              {([1, 2, 4] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                    speed === sp ? 'bg-slate-100 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {sp === 4 ? <FastForward className="w-3 h-3 inline mr-0.5" /> : null}
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
