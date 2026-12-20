import { COUNTRY_META } from './countryMeta';
import type { BallMood } from './types';

export function drawCountryBall(
  ctx: CanvasRenderingContext2D,
  flagId: string,
  radius: number,
  options?: {
    mood?: BallMood;
    facing?: number;
    squashX?: number;
    squashY?: number;
    isCapital?: boolean;
    shadow?: boolean;
    tiny?: boolean;
  }
): void {
  const mood = options?.mood ?? 'calm';
  const facing = options?.facing ?? 0;
  const sx = options?.squashX ?? 1;
  const sy = options?.squashY ?? 1;
  const showShadow = options?.shadow ?? true;
  const tiny = options?.tiny ?? false;

  ctx.save();
  ctx.scale(sx, sy);

  if (showShadow) {
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.92, radius * 0.82, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  drawFlagPattern(ctx, flagId, radius);

  // Sphere shading
  const shade = ctx.createRadialGradient(
    -radius * 0.32,
    -radius * 0.35,
    radius * 0.12,
    0,
    0,
    radius * 1.15
  );
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  shade.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  shade.addColorStop(0.84, 'rgba(15, 23, 42, 0.18)');
  shade.addColorStop(1, 'rgba(15, 23, 42, 0.44)');
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  // Glossy specular highlight
  ctx.beginPath();
  ctx.ellipse(-radius * 0.32, -radius * 0.4, radius * 0.3, radius * 0.14, -0.52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fill();

  ctx.restore();

  // Crisp comic outline
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.3, radius * 0.1);
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  if (!tiny) {
    drawEyes(ctx, radius, mood, facing);
  } else {
    const ex = radius * 0.28;
    const ey = -radius * 0.08;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(0.9, radius * 0.09);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * ex + facing * radius * 0.12, ey, radius * 0.2, radius * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (options?.isCapital && !tiny && radius >= 12) {
    ctx.save();
    ctx.translate(0, -radius * 0.96);
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = Math.max(0.9, radius * 0.06);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.34, radius * 0.12);
    ctx.lineTo(-radius * 0.4, -radius * 0.24);
    ctx.lineTo(-radius * 0.14, -radius * 0.04);
    ctx.lineTo(0, -radius * 0.34);
    ctx.lineTo(radius * 0.14, -radius * 0.04);
    ctx.lineTo(radius * 0.4, -radius * 0.24);
    ctx.lineTo(radius * 0.34, radius * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  r: number,
  mood: BallMood,
  facing: number
): void {
  const offsetX = facing * r * 0.18;
  const eyeY = -r * 0.04;
  const eyeSep = r * 0.31;
  const ew = r * 0.21;
  const eh = r * 0.26;
  const lw = Math.max(1.0, r * 0.085);

  ctx.save();
  ctx.translate(offsetX, 0);
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';

  if (mood === 'happy') {
    for (const side of [-1, 1]) {
      const cx = side * eyeSep;
      ctx.beginPath();
      ctx.arc(cx, eyeY + r * 0.04, r * 0.18, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (mood === 'hurt') {
    for (const side of [-1, 1]) {
      const cx = side * eyeSep;
      const s = r * 0.15;
      ctx.beginPath();
      ctx.moveTo(cx - s, eyeY - s);
      ctx.lineTo(cx + s, eyeY + s);
      ctx.moveTo(cx + s, eyeY - s);
      ctx.lineTo(cx - s, eyeY + s);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  for (const side of [-1, 1]) {
    const cx = side * eyeSep;
    ctx.save();
    ctx.translate(cx, eyeY);

    if (mood === 'angry') {
      ctx.rotate(side * 0.26);
      ctx.beginPath();
      ctx.ellipse(0, 0, ew, eh * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-ew * 1.15, -eh * 0.52);
      ctx.lineTo(ew * 1.15, side === -1 ? -eh * 0.1 : -eh * 0.52);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = lw * 1.15;
      ctx.stroke();
    } else if (mood === 'worried') {
      ctx.beginPath();
      ctx.ellipse(0, 0, ew * 1.08, eh * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (side === 1) {
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(ew * 1.45, -eh * 0.8);
        ctx.quadraticCurveTo(ew * 1.85, -eh * 0.1, ew * 1.45, eh * 0.08);
        ctx.quadraticCurveTo(ew * 1.05, -eh * 0.1, ew * 1.45, -eh * 0.8);
        ctx.fill();
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = lw * 0.65;
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, ew, eh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  ctx.restore();
}

function drawFlagPattern(ctx: CanvasRenderingContext2D, flagId: string, r: number): void {
  const s = r * 2;

  // Hand-crafted iconic flags by ISO numeric code
  switch (flagId) {
    case '392': // Japan
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      return;

    case '410': // South Korea (Taegeuk)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-r * 0.21, 0, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(r * 0.21, 0, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      return;

    case '840': // USA
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#DC2626';
      for (let i = 0; i < 7; i++) {
        ctx.fillRect(-r, -r + i * (s / 6.5), s, s / 13);
      }
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-r, -r, r * 1.05, r * 1.05);
      ctx.fillStyle = '#FFFFFF';
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          ctx.beginPath();
          ctx.arc(-r * 0.72 + col * r * 0.28, -r * 0.72 + row * r * 0.26, r * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;

    case '156': // China
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-r * 0.42, -r * 0.36, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      for (const [sx, sy] of [[-0.08, -0.56], [0.04, -0.38], [0.02, -0.18], [-0.14, -0.06]]) {
        ctx.beginPath();
        ctx.arc(sx * r, sy * r, r * 0.075, 0, Math.PI * 2);
        ctx.fill();
      }
      return;

    case '158': // Taiwan
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-r, -r, r * 1.05, r * 1.02);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.48, -r * 0.48, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      return;

    case '076': // Brazil
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r * 0.82, 0);
      ctx.lineTo(0, r * 0.72);
      ctx.lineTo(-r * 0.82, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      return;

    case '124': // Canada
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.48, -r, r * 0.96, s);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.38);
      ctx.lineTo(r * 0.28, r * 0.05);
      ctx.lineTo(0, r * 0.34);
      ctx.lineTo(-r * 0.28, r * 0.05);
      ctx.closePath();
      ctx.fill();
      return;

    case '826': // UK
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-r, -r, s, s);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = r * 0.34;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(r, r);
      ctx.moveTo(r, -r);
      ctx.lineTo(-r, r);
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
      return;

    case '756': // Switzerland
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.18, -r * 0.5, r * 0.36, r);
      ctx.fillRect(-r * 0.5, -r * 0.18, r, r * 0.36);
      return;

    case '792': // Turkey
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.12, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(r * 0.04, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.38, 0, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      return;

    case '032': // Argentina
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-r, -r, s, s / 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r + s / 3, s, s / 3);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-r, -r + (s * 2) / 3, s, s / 3);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      return;

    case '356': // India
      ctx.fillStyle = '#F97316';
      ctx.fillRect(-r, -r, s, s / 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r + s / 3, s, s / 3);
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(-r, -r + (s * 2) / 3, s, s / 3);
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      return;

    case '036': // Australia
    case '554': // New Zealand
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(-r, -r, s, s);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.45);
      ctx.lineTo(0, -r * 0.45);
      ctx.moveTo(-r * 0.5, -r);
      ctx.lineTo(-r * 0.5, 0);
      ctx.stroke();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.45);
      ctx.lineTo(0, -r * 0.45);
      ctx.moveTo(-r * 0.5, -r);
      ctx.lineTo(-r * 0.5, 0);
      ctx.stroke();
      ctx.fillStyle = flagId === '554' ? '#DC2626' : '#FFFFFF';
      for (const [sx, sy, sr] of [[0.42, -0.35, 0.09], [0.58, 0.0, 0.08], [0.32, 0.1, 0.07], [0.46, 0.44, 0.1]]) {
        ctx.beginPath();
        ctx.arc(sx * r, sy * r, sr * r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;

    case '304': // Greenland
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r, s, r);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, 0, s, r);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(-r * 0.22, 0, r * 0.42, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.22, 0, r * 0.42, 0, Math.PI);
      ctx.fill();
      return;

    case '376': // Israel
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(-r, -r * 0.72, s, r * 0.24);
      ctx.fillRect(-r, r * 0.48, s, r * 0.24);
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = Math.max(1, r * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      return;

    case '710': // South Africa
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r, -r, s, r);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(-r, 0, s, r);
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(0, 0);
      ctx.lineTo(-r, r);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-r * 0.1, -r * 0.18, r * 1.1, r * 0.36);
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.55);
      ctx.lineTo(-r * 0.38, 0);
      ctx.lineTo(-r, r * 0.55);
      ctx.closePath();
      ctx.fill();
      return;

    case '682': // Saudi Arabia
      ctx.fillStyle = '#15803D';
      ctx.fillRect(-r, -r, s, s);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-r * 0.48, -r * 0.1, r * 0.96, r * 0.12);
      ctx.fillRect(-r * 0.42, r * 0.18, r * 0.84, r * 0.08);
      return;
  }

  // Fallback to real-world procedural flag descriptor from countryMeta
  const spec = COUNTRY_META[flagId]?.flag;
  if (!spec) {
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-r, -r, s, s);
    return;
  }

  if (spec.type === 'h3') {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(-r, -r, s, s / 3 + 0.5);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(-r, -r + s / 3, s, s / 3 + 0.5);
    ctx.fillStyle = spec.colors[2];
    ctx.fillRect(-r, -r + (s * 2) / 3, s, s / 3 + 0.5);
    if (spec.emblem) {
      ctx.fillStyle = spec.emblem;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.type === 'v3') {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(-r, -r, s / 3 + 0.5, s);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(-r + s / 3, -r, s / 3 + 0.5, s);
    ctx.fillStyle = spec.colors[2];
    ctx.fillRect(-r + (s * 2) / 3, -r, s / 3 + 0.5, s);
    if (spec.emblem) {
      ctx.fillStyle = spec.emblem;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.type === 'h2') {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(-r, -r, s, r + 0.5);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(-r, 0, s, r + 0.5);
    if (spec.emblem) {
      ctx.fillStyle = spec.emblem;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.type === 'v2') {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(-r, -r, r + 0.5, s);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(0, -r, r + 0.5, s);
    if (spec.emblem) {
      ctx.fillStyle = spec.emblem;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.type === 'nordic') {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(-r, -r, s, s);
    ctx.fillStyle = spec.cross;
    ctx.fillRect(-r, -r * 0.22, s, r * 0.44);
    ctx.fillRect(-r * 0.46, -r, r * 0.44, s);
    if (spec.inner) {
      ctx.fillStyle = spec.inner;
      ctx.fillRect(-r, -r * 0.1, s, r * 0.2);
      ctx.fillRect(-r * 0.34, -r, r * 0.2, s);
    }
  } else if (spec.type === 'diag') {
    ctx.fillStyle = spec.c1;
    ctx.fillRect(-r, -r, s, s);
    ctx.fillStyle = spec.c2;
    ctx.beginPath();
    ctx.moveTo(r, -r);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();
    if (spec.stripe) {
      ctx.strokeStyle = spec.stripe;
      ctx.lineWidth = r * 0.36;
      ctx.beginPath();
      ctx.moveTo(-r, r);
      ctx.lineTo(r, -r);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(-r, -r, s, s);
    if (spec.emblem) {
      ctx.fillStyle = spec.emblem;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
