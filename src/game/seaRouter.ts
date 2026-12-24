import { MAP_HEIGHT, MAP_WIDTH, PROVINCE_MAP, PROVINCES, SPHERE_PATH_STR } from './worldData';

export interface SeaRoute {
  points: Array<[number, number]>;
  cumDist: number[];
  totalDist: number;
  isWater: boolean;
}

const GRID_W = 256;
const GRID_H = 136;
const CELL_W = MAP_WIDTH / GRID_W;
const CELL_H = MAP_HEIGHT / GRID_H;

// 8-direction neighbor offsets
const DIRS: Array<[number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.4142],
  [-1, 1, 1.4142],
  [1, -1, 1.4142],
  [-1, -1, 1.4142],
];

let waterGrid: Uint8Array | null = null;
let coastPenalty: Uint8Array | null = null;
let coastalSet: Set<string> | null = null;
const routeCache = new Map<string, SeaRoute>();

function ensureGrid(): Uint8Array | null {
  if (waterGrid) return waterGrid;
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = GRID_W;
  canvas.height = GRID_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, GRID_W, GRID_H);
  ctx.save();
  ctx.scale(GRID_W / MAP_WIDTH, GRID_H / MAP_HEIGHT);

  // Fill entire globe sphere as navigable water (value 255 in alpha/blue)
  ctx.fillStyle = '#0000FF';
  ctx.fill(new Path2D(SPHERE_PATH_STR));

  // Cut out all country land polygons (value 0 in blue)
  ctx.fillStyle = '#000000';
  for (const p of PROVINCES) {
    if (p.pathStr) {
      ctx.fill(new Path2D(p.pathStr));
    }
  }
  ctx.restore();

  const img = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
  const grid = new Uint8Array(GRID_W * GRID_H);
  for (let i = 0; i < GRID_W * GRID_H; i++) {
    // Blue channel > 128 means inside sphere and NOT covered by land
    grid[i] = img[i * 4 + 2] > 128 ? 1 : 0;
  }

  // Build subtle coastal proximity penalty so ships gracefully keep off shorelines
  const pen = new Uint8Array(GRID_W * GRID_H);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const idx = y * GRID_W + x;
      if (grid[idx] === 0) continue;
      let touchesLand = false;
      for (let dy = -1; dy <= 1 && !touchesLand; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
            if (grid[ny * GRID_W + nx] === 0) {
              touchesLand = true;
              break;
            }
          }
        }
      }
      pen[idx] = touchesLand ? 1 : 0;
    }
  }

  waterGrid = grid;
  coastPenalty = pen;
  return grid;
}

function toGridX(wx: number): number {
  return Math.max(0, Math.min(GRID_W - 1, Math.floor(wx / CELL_W)));
}

function toGridY(wy: number): number {
  return Math.max(0, Math.min(GRID_H - 1, Math.floor(wy / CELL_H)));
}

function toWorldX(gx: number): number {
  return (gx + 0.5) * CELL_W;
}

function toWorldY(gy: number): number {
  return (gy + 0.5) * CELL_H;
}

function findNearestWaterCell(grid: Uint8Array, sx: number, sy: number, maxRadius = 26): [number, number] | null {
  const sIdx = sy * GRID_W + sx;
  if (grid[sIdx] === 1) return [sx, sy];

  for (let r = 1; r <= maxRadius; r++) {
    let best: [number, number] | null = null;
    let bestDistSq = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      const y = sy + dy;
      if (y < 0 || y >= GRID_H) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const x = sx + dx;
        if (x < 0 || x >= GRID_W) continue;
        if (grid[y * GRID_W + x] === 1) {
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            best = [x, y];
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

function isSegmentClearWater(grid: Uint8Array, x0: number, y0: number, x1: number, y1: number): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(2, Math.ceil(dist * 2.2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const gx = Math.round(x0 + (x1 - x0) * t);
    const gy = Math.round(y0 + (y1 - y0) * t);
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return false;
    if (grid[gy * GRID_W + gx] === 0) return false;
  }
  return true;
}

// Simple binary min-heap for fast A*
class MinHeap {
  private nodes: number[] = [];
  private scores: number[] = [];
  get size(): number {
    return this.nodes.length;
  }
  push(node: number, score: number): void {
    this.nodes.push(node);
    this.scores.push(score);
    let i = this.nodes.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.scores[p] <= this.scores[i]) break;
      this.swap(i, p);
      i = p;
    }
  }
  pop(): number {
    const top = this.nodes[0];
    const lastN = this.nodes.pop()!;
    const lastS = this.scores.pop()!;
    if (this.nodes.length > 0) {
      this.nodes[0] = lastN;
      this.scores[0] = lastS;
      let i = 0;
      const len = this.nodes.length;
      while (true) {
        let best = i;
        const l = (i << 1) + 1;
        const r = l + 1;
        if (l < len && this.scores[l] < this.scores[best]) best = l;
        if (r < len && this.scores[r] < this.scores[best]) best = r;
        if (best === i) break;
        this.swap(i, best);
        i = best;
      }
    }
    return top;
  }
  private swap(a: number, b: number): void {
    const tn = this.nodes[a];
    this.nodes[a] = this.nodes[b];
    this.nodes[b] = tn;
    const ts = this.scores[a];
    this.scores[a] = this.scores[b];
    this.scores[b] = ts;
  }
}

function buildRouteObject(points: Array<[number, number]>, isWater: boolean): SeaRoute {
  const cumDist: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    cumDist.push(total);
  }
  return {
    points,
    cumDist,
    totalDist: Math.max(1, total),
    isWater,
  };
}

function runSeaAStar(
  grid: Uint8Array,
  sx: number,
  sy: number,
  tx: number,
  ty: number
): Array<[number, number]> | null {
  const totalCells = GRID_W * GRID_H;
  const gScore = new Float32Array(totalCells);
  gScore.fill(1e9);
  const cameFrom = new Int32Array(totalCells);
  cameFrom.fill(-1);
  const closed = new Uint8Array(totalCells);

  const startIdx = sy * GRID_W + sx;
  const goalIdx = ty * GRID_W + tx;
  gScore[startIdx] = 0;

  const heap = new MinHeap();
  heap.push(startIdx, Math.hypot(tx - sx, ty - sy));
  const pen = coastPenalty;

  let expanded = 0;
  const maxExpand = 22000;

  while (heap.size > 0 && expanded < maxExpand) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    if (cur === goalIdx) {
      // Reconstruct path
      const raw: Array<[number, number]> = [];
      let p = cur;
      while (p !== -1) {
        const px = p % GRID_W;
        const py = (p - px) / GRID_W;
        raw.push([px, py]);
        if (p === startIdx) break;
        p = cameFrom[p];
      }
      raw.reverse();

      // Greedy line-of-sight smoothing strictly over water
      if (raw.length <= 2) {
        return raw.map(([gx, gy]) => [toWorldX(gx), toWorldY(gy)]);
      }
      const smooth: Array<[number, number]> = [raw[0]];
      let i = 0;
      while (i < raw.length - 1) {
        let furthest = i + 1;
        for (let j = raw.length - 1; j > i + 1; j--) {
          if (isSegmentClearWater(grid, raw[i][0], raw[i][1], raw[j][0], raw[j][1])) {
            furthest = j;
            break;
          }
        }
        smooth.push(raw[furthest]);
        i = furthest;
      }
      return smooth.map(([gx, gy]) => [toWorldX(gx), toWorldY(gy)]);
    }
    closed[cur] = 1;
    expanded++;

    const cx = cur % GRID_W;
    const cy = (cur - cx) / GRID_W;
    const curG = gScore[cur];

    for (const [dx, dy, stepCost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
      const nIdx = ny * GRID_W + nx;
      if (closed[nIdx] || grid[nIdx] === 0) continue;

      // Prevent diagonal corner-cutting across land
      if (dx !== 0 && dy !== 0) {
        if (grid[cy * GRID_W + nx] === 0 || grid[ny * GRID_W + cx] === 0) continue;
      }

      const coastalAdd = pen && pen[nIdx] ? 0.35 : 0;
      const tentG = curG + stepCost + coastalAdd;
      if (tentG < gScore[nIdx]) {
        gScore[nIdx] = tentG;
        cameFrom[nIdx] = cur;
        const h = Math.hypot(tx - nx, ty - ny);
        heap.push(nIdx, tentG + h);
      }
    }
  }

  return null;
}

export function getSeaRoute(fromId: string, toId: string): SeaRoute {
  const key = `${fromId}>${toId}`;
  const cached = routeCache.get(key);
  if (cached) return cached;

  const src = PROVINCE_MAP[fromId];
  const dst = PROVINCE_MAP[toId];
  if (!src || !dst) {
    return buildRouteObject([[0, 0], [0, 0]], false);
  }

  const grid = ensureGrid();
  if (grid) {
    const startCell = findNearestWaterCell(grid, toGridX(src.x), toGridY(src.y));
    const endCell = findNearestWaterCell(grid, toGridX(dst.x), toGridY(dst.y));
    if (startCell && endCell) {
      const pathPts = runSeaAStar(grid, startCell[0], startCell[1], endCell[0], endCell[1]);
      if (pathPts && pathPts.length >= 2) {
        const route = buildRouteObject(pathPts, true);
        routeCache.set(key, route);
        return route;
      }
    }
  }

  // Fallback for completely landlocked provinces or unreachable inland seas
  const fallback = buildRouteObject([[src.x, src.y], [dst.x, dst.y]], false);
  routeCache.set(key, fallback);
  return fallback;
}

export function sampleSeaRoute(
  route: SeaRoute,
  t: number
): { x: number; y: number; heading: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const pts = route.points;
  if (pts.length === 0) return { x: 0, y: 0, heading: 0 };
  if (pts.length === 1) return { x: pts[0][0], y: pts[0][1], heading: 0 };

  const targetDist = clamped * route.totalDist;
  const cd = route.cumDist;
  let lo = 0;
  let hi = cd.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cd[mid] <= targetDist) lo = mid;
    else hi = mid - 1;
  }

  const segStart = cd[lo];
  const segLen = Math.max(0.0001, cd[lo + 1] - segStart);
  const localT = Math.max(0, Math.min(1, (targetDist - segStart) / segLen));
  const [x1, y1] = pts[lo];
  const [x2, y2] = pts[lo + 1];
  return {
    x: x1 + (x2 - x1) * localT,
    y: y1 + (y2 - y1) * localT,
    heading: Math.atan2(y2 - y1, x2 - x1),
  };
}

/**
 * Returns true if the province physically touches open water on the map
 * (or has explicit seaLinks). Landlocked provinces return false.
 */
export function isCoastalProvince(provinceId: string): boolean {
  const def = PROVINCE_MAP[provinceId];
  if (!def) return false;
  if (def.seaLinks && def.seaLinks.length > 0) return true;

  if (!coastalSet) {
    const set = new Set<string>();
    const grid = ensureGrid();
    if (!grid || typeof document === 'undefined' || typeof Path2D === 'undefined') {
      // Non-browser fallback: only sea-linked provinces are guaranteed coastal
      for (const p of PROVINCES) {
        if (p.seaLinks && p.seaLinks.length > 0) set.add(p.id);
      }
      coastalSet = set;
      return set.has(provinceId);
    }

    const canvas = document.createElement('canvas');
    canvas.width = GRID_W;
    canvas.height = GRID_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      coastalSet = set;
      return false;
    }

    const scaleX = GRID_W / MAP_WIDTH;
    const scaleY = GRID_H / MAP_HEIGHT;
    const totalCells = GRID_W * GRID_H;

    for (const p of PROVINCES) {
      if (p.seaLinks && p.seaLinks.length > 0) {
        set.add(p.id);
        continue;
      }
      if (!p.pathStr) continue;

      ctx.clearRect(0, 0, GRID_W, GRID_H);
      ctx.save();
      ctx.scale(scaleX, scaleY);
      const path = new Path2D(p.pathStr);
      ctx.strokeStyle = '#FF0000';
      // Reach ~4px outward from province border across the shoreline into water cells
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.stroke(path);
      ctx.restore();

      const data = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
      let touchesWater = false;
      for (let i = 0; i < totalCells; i++) {
        if (grid[i] === 1 && data[i * 4] > 80) {
          touchesWater = true;
          break;
        }
      }
      if (touchesWater) {
        set.add(p.id);
      }
    }

    coastalSet = set;
  }

  return coastalSet.has(provinceId);
}
