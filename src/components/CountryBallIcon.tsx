import { useEffect, useRef } from 'react';
import { drawCountryBall } from '../game/drawBall';
import type { AccessoryId, BallMood } from '../game/types';

interface CountryBallIconProps {
  flagId: string;
  size: number;
  mood?: BallMood;
  accessory?: AccessoryId | null;
  className?: string;
}

export function CountryBallIcon({
  flagId,
  size,
  mood = 'calm',
  accessory = null,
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
    const hasTallAcc = accessory !== null && accessory !== 'sunglasses';
    ctx.translate(size / 2, hasTallAcc ? size * 0.59 : size / 2);
    const radius = hasTallAcc ? size * 0.32 : size * 0.42;
    drawCountryBall(ctx, flagId, radius, { mood, shadow: false, accessory });
    ctx.restore();
  }, [flagId, size, mood, accessory]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size }}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
