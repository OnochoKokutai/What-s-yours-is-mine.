import { COUNTRY_META } from './countryMeta';
import type { AccessoryId, BallMood } from './types';

const BACK_ACCESSORIES = new Set<AccessoryId>(['hussar_wings']);
const EYE_ACCESSORIES = new Set<AccessoryId>(['sunglasses']);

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
    accessory?: AccessoryId | null;
  }
): void {
  const mood = options?.mood ?? 'calm';
  const facing = options?.facing ?? 0;
  const sx = options?.squashX ?? 1;
  const sy = options?.squashY ?? 1;
  const showShadow = options?.shadow ?? true;
  const tiny = options?.tiny ?? false;
  const accessory = options?.accessory ?? null;

  ctx.save();
  ctx.scale(sx, sy);

  if (showShadow) {
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.92, radius * 0.82, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.fill();
  }

  // Back-layered accessories (e.g. Polish Hussar wings)
  if (accessory && BACK_ACCESSORIES.has(accessory) && !tiny) {
    drawAccessoryBack(ctx, accessory, radius);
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

  if (accessory && !BACK_ACCESSORIES.has(accessory) && !tiny) {
    drawAccessoryFront(ctx, accessory, radius, facing);
  }

  const hasHeadwear = Boolean(
    accessory && !BACK_ACCESSORIES.has(accessory) && !EYE_ACCESSORIES.has(accessory) && !tiny
  );

  if (options?.isCapital && !tiny && radius >= 12) {
    ctx.save();
    if (hasHeadwear) {
      // Jaunty miniature side-crown so headwear and capital status are both visible
      ctx.translate(-radius * 0.56, -radius * 0.78);
      ctx.rotate(-0.42);
      ctx.scale(0.68, 0.68);
    } else {
      ctx.translate(0, -radius * 0.96);
    }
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

function drawAccessoryBack(
  ctx: CanvasRenderingContext2D,
  accessory: AccessoryId,
  r: number
): void {
  if (accessory !== 'hussar_wings') return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.0, r * 0.07);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Curved wooden strut
    ctx.beginPath();
    ctx.moveTo(r * 0.55, r * 0.45);
    ctx.quadraticCurveTo(r * 1.15, -r * 0.25, r * 0.92, -r * 1.32);
    ctx.lineWidth = Math.max(1.6, r * 0.14);
    ctx.strokeStyle = '#78350F';
    ctx.stroke();
    // White feathers fanning backwards
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(0.9, r * 0.055);
    for (let i = 0; i < 4; i++) {
      const fy = -r * (1.12 - i * 0.32);
      const len = r * (0.58 - i * 0.06);
      ctx.beginPath();
      ctx.moveTo(r * 0.95 - i * r * 0.05, fy);
      ctx.quadraticCurveTo(r * 1.35 + len * 0.4, fy - r * 0.14, r * 1.05 + len * 0.55, fy + r * 0.14);
      ctx.quadraticCurveTo(r * 1.0, fy + r * 0.18, r * 0.88 - i * r * 0.05, fy + r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawAccessoryFront(
  ctx: CanvasRenderingContext2D,
  accessory: AccessoryId,
  r: number,
  facing: number
): void {
  const lw = Math.max(1.0, r * 0.075);
  ctx.save();
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';

  switch (accessory) {
    case 'kabuto': {
      // Samurai Kabuto helmet with golden crescent kuwagata
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0, -r * 0.48, r * 0.72, Math.PI * 1.02, Math.PI * 1.98);
      ctx.lineTo(r * 0.96, -r * 0.34);
      ctx.quadraticCurveTo(0, -r * 0.62, -r * 0.96, -r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold kuwagata antlers
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(0.8, lw * 0.85);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.72);
        ctx.quadraticCurveTo(side * r * 0.25, -r * 0.92, side * r * 0.62, -r * 1.48);
        ctx.quadraticCurveTo(side * r * 0.56, -r * 0.96, side * r * 0.12, -r * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Center crest
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, -r * 0.72, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sunglasses': {
      const ox = facing * r * 0.16;
      const sy = -r * 0.08;
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = Math.max(1.0, r * 0.07);
      // Bridge
      ctx.beginPath();
      ctx.moveTo(ox - r * 0.12, sy - r * 0.04);
      ctx.lineTo(ox + r * 0.12, sy - r * 0.04);
      ctx.stroke();
      for (const side of [-1, 1]) {
        const cx = ox + side * r * 0.33;
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.27, sy - r * 0.16);
        ctx.lineTo(cx + r * 0.27, sy - r * 0.16);
        ctx.quadraticCurveTo(cx + r * 0.28, sy + r * 0.22, cx, sy + r * 0.22);
        ctx.quadraticCurveTo(cx - r * 0.28, sy + r * 0.22, cx - r * 0.27, sy - r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gloss glint
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = Math.max(0.8, r * 0.05);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.14, sy - r * 0.08);
        ctx.lineTo(cx - r * 0.02, sy + r * 0.08);
        ctx.stroke();
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = Math.max(1.0, r * 0.07);
      }
      break;
    }

    case 'tophat_monocle': {
      // Classic UK top hat
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.72, r * 0.88, r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-r * 0.46, -r * 1.56, r * 0.92, r * 0.84);
      ctx.strokeRect(-r * 0.46, -r * 1.56, r * 0.92, r * 0.84);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-r * 0.46, -r * 0.96, r * 0.92, r * 0.18);
      // Golden monocle on right eye
      const mx = facing * r * 0.16 + r * 0.31;
      const my = -r * 0.04;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(1.1, r * 0.07);
      ctx.beginPath();
      ctx.arc(mx, my, r * 0.27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mx + r * 0.24, my + r * 0.12);
      ctx.quadraticCurveTo(mx + r * 0.44, my + r * 0.48, mx + r * 0.22, my + r * 0.72);
      ctx.stroke();
      break;
    }

    case 'beret': {
      ctx.save();
      ctx.translate(-r * 0.12, -r * 0.72);
      ctx.rotate(-0.2);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.26);
      ctx.lineTo(r * 0.04, -r * 0.46);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'pickelhaube': {
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(0, -r * 0.56, r * 0.62, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold visor & spike
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, -r * 1.1);
      ctx.lineTo(0, -r * 1.72);
      ctx.lineTo(r * 0.14, -r * 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-r * 0.66, -r * 0.62, r * 1.32, r * 0.14);
      ctx.strokeRect(-r * 0.66, -r * 0.62, r * 1.32, r * 0.14);
      ctx.beginPath();
      ctx.arc(0, -r * 0.78, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ushanka': {
      ctx.fillStyle = '#78716C';
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, -r * 1.24, r * 1.56, r * 0.66, r * 0.24);
      ctx.fill();
      ctx.stroke();
      // Ear flaps
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(side * r * 0.66 - r * 0.18, -r * 0.78, r * 0.36, r * 0.68, r * 0.12);
        ctx.fill();
        ctx.stroke();
      }
      // Red star emblem
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, -r * 0.9, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bamboo_hat': {
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.38);
      ctx.lineTo(r * 1.18, -r * 0.56);
      ctx.quadraticCurveTo(0, -r * 0.42, -r * 1.18, -r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(0.7, lw * 0.65);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.36);
      ctx.lineTo(-r * 0.45, -r * 0.53);
      ctx.moveTo(0, -r * 1.36);
      ctx.lineTo(r * 0.45, -r * 0.53);
      ctx.stroke();
      break;
    }

    case 'turban': {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.72, r * 0.84, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#C2410C';
      ctx.lineWidth = Math.max(0.8, lw * 0.7);
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.62);
      ctx.quadraticCurveTo(0, -r * 1.05, r * 0.72, -r * 0.62);
      ctx.stroke();
      // Jewel
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(0.8, lw * 0.75);
      ctx.beginPath();
      ctx.arc(0, -r * 0.78, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'chef_hat': {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.36, -r * 1.24, r * 0.34, 0, Math.PI * 2);
      ctx.arc(r * 0.36, -r * 1.24, r * 0.34, 0, Math.PI * 2);
      ctx.arc(0, -r * 1.38, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-r * 0.52, -r * 1.12, r * 1.04, r * 0.46);
      ctx.strokeRect(-r * 0.52, -r * 1.12, r * 1.04, r * 0.46);
      break;
    }

    case 'fez': {
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, -r * 0.66);
      ctx.lineTo(-r * 0.34, -r * 1.36);
      ctx.lineTo(r * 0.34, -r * 1.36);
      ctx.lineTo(r * 0.48, -r * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.36);
      ctx.quadraticCurveTo(r * 0.54, -r * 1.28, r * 0.58, -r * 0.78);
      ctx.stroke();
      break;
    }

    case 'gat': {
      // Korean traditional wide-brimmed gat hat
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.64, r * 1.08, r * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-r * 0.34, -r * 1.32, r * 0.68, r * 0.68);
      ctx.strokeRect(-r * 0.34, -r * 1.32, r * 0.68, r * 0.68);
      break;
    }

    case 'carnival': {
      const colors = ['#FACC15', '#16A34A', '#38BDF8', '#EC4899', '#FACC15'];
      for (let i = 0; i < 5; i++) {
        const ang = -0.78 + i * 0.39;
        ctx.save();
        ctx.translate(0, -r * 0.74);
        ctx.rotate(ang);
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.46, r * 0.17, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(-r * 0.6, -r * 0.84, r * 1.2, r * 0.22, r * 0.1);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'safari_hat': {
      ctx.fillStyle = '#A16207';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.66, r * 1.02, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-r * 0.48, -r * 1.22, r * 0.96, r * 0.58, r * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#713F12';
      ctx.fillRect(-r * 0.48, -r * 0.8, r * 0.96, r * 0.14);
      break;
    }

    case 'alpine_hat': {
      ctx.fillStyle = '#365314';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.66, r * 0.9, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.68);
      ctx.lineTo(-r * 0.36, -r * 1.24);
      ctx.lineTo(r * 0.36, -r * 1.24);
      ctx.lineTo(r * 0.52, -r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White feather
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(r * 0.52, -r * 1.18, r * 0.12, r * 0.42, 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sajkaca': {
      ctx.fillStyle = '#4D7C0F';
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.58);
      ctx.lineTo(-r * 0.42, -r * 1.18);
      ctx.lineTo(0, -r * 0.96);
      ctx.lineTo(r * 0.42, -r * 1.18);
      ctx.lineTo(r * 0.62, -r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'viking_helmet': {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(0, -r * 0.56, r * 0.64, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.54, -r * 0.72);
        ctx.quadraticCurveTo(side * r * 1.12, -r * 0.88, side * r * 1.0, -r * 1.48);
        ctx.quadraticCurveTo(side * r * 0.76, -r * 1.05, side * r * 0.48, -r * 0.94);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'montera': {
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 1.12, r * 1.44, r * 0.46, r * 0.22);
      ctx.fill();
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * r * 0.72, -r * 0.8, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'tricorn': {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(-r * 0.98, -r * 0.58);
      ctx.quadraticCurveTo(0, -r * 1.56, r * 0.98, -r * 0.58);
      ctx.quadraticCurveTo(0, -r * 0.44, -r * 0.98, -r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(0.8, lw * 0.65);
      ctx.stroke();
      break;
    }

    case 'tulip': {
      // Green stem
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = Math.max(1.3, r * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.82);
      ctx.quadraticCurveTo(r * 0.08, -r * 1.05, r * 0.04, -r * 1.24);
      ctx.stroke();
      // Orange tulip petals
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(0.9, lw * 0.75);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, -r * 1.22);
      ctx.lineTo(-r * 0.2, -r * 1.62);
      ctx.lineTo(0, -r * 1.44);
      ctx.lineTo(r * 0.2, -r * 1.62);
      ctx.lineTo(r * 0.26, -r * 1.22);
      ctx.quadraticCurveTo(0, -r * 1.02, -r * 0.26, -r * 1.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'laurel': {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(0.8, lw * 0.65);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.translate(side * (r * 0.2 + i * r * 0.22), -r * (0.94 - i * 0.09));
          ctx.rotate(side * (0.35 + i * 0.35));
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.22, r * 0.11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }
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
