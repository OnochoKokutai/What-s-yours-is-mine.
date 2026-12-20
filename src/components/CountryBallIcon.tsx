import { useEffect, useRef } from 'react';
import { drawCountryBall } from '../game/drawBall';
import type { BallMood } from '../game/types';

interface CountryBallIconProps {
  flagId: string;
  size: number;
  mood?: BallMood;
  className?: string;
}

export function CountryBallIcon({
  flagId,
  size,
  mood = 'calm',
  className = '',
}: CountryBallIconProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    drawCountryBall(ctx, flagId, size * 0.42, { mood, shadow: false });
    ctx.restore();
  }, [flagId, size, mood]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
