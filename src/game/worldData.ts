import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { feature, merge, neighbors } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, Geometry } from 'geojson';
import worldAtlas from 'world-atlas/countries-50m.json';
import { COUNTRY_META } from './countryMeta';
import type { NationDef, ProvinceDef } from './types';

export const MAP_WIDTH = 1280;
export const MAP_HEIGHT = 680;

// Skip Antarctica & tiny unmapped territories
const SKIP_IDS = new Set(['010', '260']);

// Merge just a handful of Europe's smallest overlapping states seamlessly into neighbors
// so Country Balls & labels breathe cleanly without leaving gaps on the map
const MERGE_INTO_NEIGHBOR: Record<string, string> = {
  '442': '056', // Luxembourg -> Belgium
  '498': '642', // Moldova -> Romania
  '705': '191', // Slovenia -> Croatia
  '499': '688', // Montenegro -> Serbia
  '807': '688', // North Macedonia -> Serbia
  '008': '300', // Albania -> Greece
  '020': '250', // Andorra -> France
  '492': '250', // Monaco -> France
  '674': '380', // San Marino -> Italy
  '336': '380', // Vatican -> Italy
  '438': '040', // Liechtenstein -> Austria
  '702': '458', // Singapore -> Malaysia
  '344': '156', // Hong Kong -> China
  '446': '156', // Macao -> China
};

// Territories in world-atlas/countries-50m.json that have no numeric ISO id
// Merge them into neighboring countries so land renders cleanly without lakes/gaps
const MERGE_BY_NAME_INTO_NEIGHBOR: Record<string, string> = {
  Somaliland: '706', // Somaliland -> Somalia
  Kosovo: '688', // Kosovo -> Serbia
  'N. Cyprus': '196', // Northern Cyprus -> Cyprus
  'Siachen Glacier': '356', // Siachen Glacier -> India
};

// Extra strategic sea links (strait crossings & trans-oceanic routes)
const SEA_LINKS: Array<[string, string]> = [
  // East Asia & Pacific
  ['392', '410'], // Japan - South Korea
  ['392', '156'], // Japan - China
  ['392', '643'], // Japan - Russia
  ['392', '158'], // Japan - Taiwan
  ['392', '608'], // Japan - Philippines
  ['392', '840'], // Japan - USA (Pacific)
  ['392', '036'], // Japan - Australia
  ['158', '156'], // Taiwan - China
  ['158', '608'], // Taiwan - Philippines
  ['608', '704'], // Philippines - Vietnam
  ['608', '458'], // Philippines - Malaysia
  ['608', '360'], // Philippines - Indonesia
  ['360', '458'], // Indonesia - Malaysia
  ['360', '036'], // Indonesia - Australia
  ['360', '598'], // Indonesia - PNG
  ['360', '626'], // Indonesia - Timor-Leste
  ['598', '036'], // PNG - Australia
  ['598', '090'], // PNG - Solomon Is.
  ['090', '548'], // Solomon Is. - Vanuatu
  ['548', '540'], // Vanuatu - New Caledonia
  ['548', '242'], // Vanuatu - Fiji
  ['540', '036'], // New Caledonia - Australia
  ['540', '554'], // New Caledonia - NZ
  ['242', '554'], // Fiji - NZ
  ['036', '554'], // Australia - NZ
  ['356', '144'], // India - Sri Lanka
  ['096', '458'], // Brunei - Malaysia
  // Europe & Atlantic
  ['826', '372'], // UK - Ireland
  ['826', '250'], // UK - France
  ['826', '056'], // UK - Belgium
  ['826', '528'], // UK - Netherlands
  ['826', '578'], // UK - Norway
  ['826', '208'], // UK - Denmark
  ['826', '352'], // UK - Iceland
  ['826', '840'], // UK - USA (North Atlantic)
  ['826', '124'], // UK - Canada
  ['352', '304'], // Iceland - Greenland
  ['352', '578'], // Iceland - Norway
  ['304', '124'], // Greenland - Canada
  ['208', '578'], // Denmark - Norway
  ['208', '752'], // Denmark - Sweden
  ['752', '276'], // Sweden - Germany
  ['752', '616'], // Sweden - Poland
  ['752', '233'], // Sweden - Estonia
  ['752', '246'], // Sweden - Finland
  ['246', '233'], // Finland - Estonia
  // Mediterranean & Red Sea
  ['724', '504'], // Spain - Morocco
  ['250', '012'], // France - Algeria
  ['380', '788'], // Italy - Tunisia
  ['380', '434'], // Italy - Libya
  ['380', '300'], // Italy - Greece
  ['300', '792'], // Greece - Turkey
  ['300', '818'], // Greece - Egypt
  ['300', '196'], // Greece - Cyprus
  ['792', '196'], // Turkey - Cyprus
  ['682', '729'], // Saudi Arabia - Sudan
  ['887', '262'], // Yemen - Djibouti
  ['887', '706'], // Yemen - Somalia
  // Africa & South Atlantic
  ['450', '508'], // Madagascar - Mozambique
  ['450', '710'], // Madagascar - South Africa
  ['076', '566'], // Brazil - Nigeria
  ['076', '686'], // Brazil - Senegal
  ['032', '238'], // Argentina - Falklands
  // Caribbean & North America
  ['840', '044'], // USA - Bahamas
  ['840', '192'], // USA - Cuba
  ['840', '643'], // USA - Russia (Bering Strait)
  ['484', '192'], // Mexico - Cuba
  ['192', '388'], // Cuba - Jamaica
  ['192', '332'], // Cuba - Haiti
  ['192', '044'], // Cuba - Bahamas
  ['214', '630'], // Dominican Rep - Puerto Rico
  ['388', '332'], // Jamaica - Haiti
  ['862', '780'], // Venezuela - Trinidad
];

export const projection = geoNaturalEarth1()
  .scale(232)
  .translate([MAP_WIDTH / 2 - 12, MAP_HEIGHT / 2 + 22]);

const pathGen = geoPath(projection);

export const GRATICULE_PATH_STR = pathGen(geoGraticule10()) ?? '';
export const SPHERE_PATH_STR = pathGen({ type: 'Sphere' }) ?? '';

interface RawTopo extends Topology {
  objects: {
    countries: GeometryCollection<{ name?: string }>;
  };
}

const topo = worldAtlas as unknown as RawTopo;
const allGeoms = topo.objects.countries.geometries;
const allNeighborIndices = neighbors(allGeoms);
const allFeatures = feature(topo, topo.objects.countries).features as Array<
  Feature<Geometry, { name?: string }> & { id?: string | number }
>;

export interface BuiltProvince extends ProvinceDef {
  area: number;
  pathStr: string;
  bbox: [number, number, number, number]; // minX, minY, maxX, maxY
}

// Trim sub-pixel vertices while preserving crisp coastlines & main islands
function simplifyPathStr(d: string, minDist = 0.65, minRingSpan = 1.0): string {
  const minDistSq = minDist * minDist;
  const rings = d.split('Z');
  let largestRing = '';
  let largestArea = -1;
  const kept: string[] = [];

  for (const r of rings) {
    if (!r) continue;
    const re = /([ML])([^ML]+)/g;
    let m: RegExpExecArray | null;
    const pts: Array<[number, number]> = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    while ((m = re.exec(r)) !== null) {
      const comma = m[2].indexOf(',');
      const x = parseFloat(m[2].slice(0, comma));
      const y = parseFloat(m[2].slice(comma + 1));
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (pts.length === 0) {
        pts.push([x, y]);
      } else {
        const last = pts[pts.length - 1];
        const dx = x - last[0];
        const dy = y - last[1];
        if (dx * dx + dy * dy >= minDistSq) pts.push([x, y]);
      }
    }
    if (pts.length < 3) continue;

    const span = Math.max(maxX - minX, maxY - minY);
    const areaProxy = (maxX - minX) * (maxY - minY);
    let s = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      s += `L${pts[i][0].toFixed(1)},${pts[i][1].toFixed(1)}`;
    }
    s += 'Z';

    if (areaProxy > largestArea) {
      largestArea = areaProxy;
      largestRing = s;
    }
    if (span >= minRingSpan) kept.push(s);
  }
  return kept.length > 0 ? kept.join('') : largestRing;
}

const NATIONS_LIST: NationDef[] = [];
const PROVINCES_LIST: BuiltProvince[] = [];
const ID_TO_INDEX = new Map<string, number>();
const VALID_IDS = new Set<string>();

function getMergedTargetId(feat: (typeof allFeatures)[number]): string | undefined {
  const rawId = feat.id !== undefined ? String(feat.id).padStart(3, '0') : '';
  if (rawId && MERGE_INTO_NEIGHBOR[rawId]) return MERGE_INTO_NEIGHBOR[rawId];
  const name = feat.properties?.name;
  if (name && MERGE_BY_NAME_INTO_NEIGHBOR[name]) return MERGE_BY_NAME_INTO_NEIGHBOR[name];
  return undefined;
}

// Track which child TopoJSON geometries merge into each parent country ID
const MERGED_CHILDREN = new Map<string, number[]>();
allFeatures.forEach((feat, idx) => {
  const target = getMergedTargetId(feat);
  if (target) {
    const list = MERGED_CHILDREN.get(target) ?? [];
    list.push(idx);
    MERGED_CHILDREN.set(target, list);
  }
});

// Deduplicate duplicate ISO IDs in world-atlas (e.g. Australia 036 vs Ashmore and Cartier Is.)
// by always keeping the feature with the largest projected area.
const BEST_FEATURE_BY_ID = new Map<
  string,
  { feat: (typeof allFeatures)[number]; idx: number; area: number }
>();
allFeatures.forEach((feat, idx) => {
  const rawId = feat.id !== undefined ? String(feat.id).padStart(3, '0') : '';
  if (!rawId || SKIP_IDS.has(rawId) || getMergedTargetId(feat)) return;
  if (!COUNTRY_META[rawId]) return;
  const area = pathGen.area(feat);
  const existing = BEST_FEATURE_BY_ID.get(rawId);
  if (!existing || area > existing.area) {
    BEST_FEATURE_BY_ID.set(rawId, { feat, idx, area });
  }
});

// First pass: register each unique valid country (dissolving any merged tiny European neighbors)
BEST_FEATURE_BY_ID.forEach(({ feat, idx, area }, rawId) => {
  const meta = COUNTRY_META[rawId];
  if (!meta) return;

  const childIdxs = MERGED_CHILDREN.get(rawId);
  let renderFeat: Feature<Geometry, { name?: string }> = feat;
  let effectiveArea = area;
  if (childIdxs && childIdxs.length > 0) {
    const geomsToMerge = [allGeoms[idx], ...childIdxs.map((ci) => allGeoms[ci])].filter(
      (g): g is Extract<(typeof allGeoms)[number], { type: 'Polygon' | 'MultiPolygon' }> =>
        g.type === 'Polygon' || g.type === 'MultiPolygon'
    );
    const mergedGeom = merge(topo, geomsToMerge);
    renderFeat = { type: 'Feature', properties: feat.properties, geometry: mergedGeom };
    effectiveArea = pathGen.area(renderFeat);
  }

  // Determine visual ball anchor: preferred [lon, lat] or d3-geo centroid
  let x = 0;
  let y = 0;
  if (meta.anchor) {
    const pt = projection(meta.anchor);
    if (pt) {
      x = pt[0];
      y = pt[1];
    }
  }
  if (!x && !y) {
    const c = pathGen.centroid(renderFeat);
    x = Number.isFinite(c[0]) ? c[0] : 0;
    y = Number.isFinite(c[1]) ? c[1] : 0;
  }
  if (!Number.isFinite(x) || !Number.isFinite(y) || (x === 0 && y === 0)) return;

  const rawPathStr = pathGen(renderFeat);
  if (!rawPathStr) return;
  const pathStr = simplifyPathStr(rawPathStr);
  if (!pathStr) return;
  const bounds = pathGen.bounds(renderFeat);
  area = effectiveArea;

  ID_TO_INDEX.set(rawId, idx);
  VALID_IDS.add(rawId);

  NATIONS_LIST.push({
    id: rawId,
    name: meta.name,
    region: meta.region,
    flag: rawId,
    accent: meta.accent,
    personality: meta.personality,
    playable: Boolean(meta.playable),
  });

  PROVINCES_LIST.push({
    id: rawId,
    name: meta.name,
    startingOwner: rawId,
    x,
    y,
    neighbors: [],
    seaLinks: [],
    polygon: [],
    area: Math.max(4, area),
    pathStr,
    bbox: [bounds[0][0], bounds[0][1], bounds[1][0], bounds[1][1]],
  });
});

export const NATIONS: NationDef[] = NATIONS_LIST;
export const PROVINCES: BuiltProvince[] = PROVINCES_LIST;

export const NATION_MAP: Record<string, NationDef> = Object.fromEntries(
  NATIONS.map((n) => [n.id, n])
);

export const PROVINCE_MAP: Record<string, BuiltProvince> = Object.fromEntries(
  PROVINCES.map((p) => [p.id, p])
);

// Second pass: populate exact TopoJSON shared land borders (including borders inherited from merged micro-neighbors)
for (const prov of PROVINCES) {
  const idx = ID_TO_INDEX.get(prov.id);
  if (idx === undefined) continue;
  const allIdxs = [idx, ...(MERGED_CHILDREN.get(prov.id) ?? [])];
  const set = new Set<string>();
  for (const srcIdx of allIdxs) {
    const nbs = allNeighborIndices[srcIdx] ?? [];
    for (const nbIdx of nbs) {
      const nbFeat = allFeatures[nbIdx];
      if (!nbFeat) continue;
      const rawNb = nbFeat.id;
      const rawNbId = rawNb !== undefined ? String(rawNb).padStart(3, '0') : '';
      const nbId = getMergedTargetId(nbFeat) ?? rawNbId;
      if (nbId && VALID_IDS.has(nbId) && nbId !== prov.id) {
        set.add(nbId);
      }
    }
  }
  prov.neighbors = Array.from(set);
}

// Third pass: add curated strategic sea links
for (const [a, b] of SEA_LINKS) {
  const pa = PROVINCE_MAP[a];
  const pb = PROVINCE_MAP[b];
  if (!pa || !pb) continue;
  if (!pa.neighbors.includes(b)) pa.neighbors.push(b);
  if (!pb.neighbors.includes(a)) pb.neighbors.push(a);
  if (!pa.seaLinks) pa.seaLinks = [];
  if (!pb.seaLinks) pb.seaLinks = [];
  if (!pa.seaLinks.includes(b)) pa.seaLinks.push(b);
  if (!pb.seaLinks.includes(a)) pb.seaLinks.push(a);
}

export const PERSONALITY_LABEL: Record<string, string> = {
  aggressive: '好戦的',
  defensive: '防衛重視',
  merchant: '商業志向',
  diplomatic: '外交巧者',
};

// Region presets for quick camera jumps
export const REGION_PRESETS: Array<{ id: string; label: string; lon: number; lat: number; zoom: number }> = [
  { id: 'world', label: '全体', lon: 10, lat: 18, zoom: 1 },
  { id: 'eastasia', label: '東アジア', lon: 120, lat: 34, zoom: 2.35 },
  { id: 'europe', label: '欧州', lon: 14, lat: 51, zoom: 3.1 },
  { id: 'mideast', label: '中東・アフリカ', lon: 28, lat: 12, zoom: 1.9 },
  { id: 'americas', label: '米州', lon: -78, lat: 12, zoom: 1.55 },
];

export function projectLonLat(lon: number, lat: number): [number, number] {
  const pt = projection([lon, lat]);
  return pt ? [pt[0], pt[1]] : [MAP_WIDTH / 2, MAP_HEIGHT / 2];
}

// Landmass-based strategic depth bonuses so vast countries (Russia, USA, China, Canada, Brazil, Australia)
// are not instantly erased as single provinces despite having many borders.
export function getAreaCapBonus(area: number): number {
  return Math.min(55, Math.round(Math.max(0, Math.sqrt(Math.max(0, area)) - 25) * 0.55));
}

export function getAreaRegenMult(area: number): number {
  return 1 + Math.min(0.45, Math.max(0, Math.sqrt(Math.max(0, area)) - 30) * 0.0032);
}

export function getAreaDefenseMult(area: number): number {
  return 1 + Math.min(0.32, Math.max(0, Math.sqrt(Math.max(0, area)) - 45) * 0.0025);
}
