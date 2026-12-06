/** Weir hero map: field of chain “masses”, orbital wireframe, and a 12s settle loop. */

export const LOOP = 12;
export const AMOUNT = 48210;
export const UNIT = "USD";
export const SETTLE_SECONDS = 2.4;

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const COLUMN = 3;

const INK: RGB = [17, 17, 19];
const SURFACE: RGB = [255, 255, 255];
const TEXT2: RGB = [82, 82, 90];
const TEXT4: RGB = [138, 138, 147];
const ACCENT: RGB = [36, 104, 240];
const FLOW: RGB = [127, 178, 255];

const NAMES: Record<string, string> = {
  treasury: "TABLE",
  arb: "ONDO",
  base: "XSTOCK",
  eth: "SOL",
  op: "GOLD",
};

const LATS = [-20, 5, 30, 52];
const LONS: number[] = [];
for (let lon = 6; lon < 360; lon += 36) LONS.push(lon);

const easeOut = cubic(0.08, 0.494, 0.14, 1);
const easeDraw = cubic(0.1, 0.4, 0.15, 1);
const easeIn = cubic(0.83, 0, 0.17, 1);

type RGB = [number, number, number];

type MassDef = {
  id: string;
  fx: number;
  fy: number;
  w: number;
  h: number;
  live?: boolean;
  dest?: boolean;
  dense?: boolean;
  nolabel?: boolean;
};

type Layout = {
  kind: "split" | "stacked" | "phone";
  seed: [number, number];
  grid: number;
  fade: number;
  dome: { fx: number; top: number; R: number; e: number };
  masses: MassDef[];
  card: { x: number; yFromBottom: number; w?: number };
  inEdgeFromRight: number;
  points: number;
  pitch: number;
};

export type Box = { x: number; y: number; w: number; h: number };
type Seg = { x: number; y0: number; y1: number; w: number; cls: number; ph: number; k: number; lv: number };
type Mass = MassDef & { x: number; y: number; segs: Seg[]; box: Box; label: string };
type Bar = { x: number; y: number; w: number; h: number; kind: number; a: number; t: number; leg: number };
type Dot = { x: number; y: number; leg?: number; t?: number };

export type Scene = {
  W: number;
  H: number;
  kind: Layout["kind"];
  fade: number;
  masses: Mass[];
  bars: Bar[];
  routeDots: Dot[];
  idleDots: Dot[];
  paths: Array<Array<[number, number]>>;
  gridLines: number[][];
  ticks: number[][];
  inner: Box;
  innerLabel: string;
  hair: [number, number, number, number];
  card: { x: number; y: number; w: number };
  conn: { kind: "h" | "v"; x0: number; y0: number; x1: number; y1: number } | null;
  dome: { cx: number; cy: number; R: number; e: number };
  pts: Array<{ lat: number; lon: number; hi: number; rank: number }>;
};

export type Frame = {
  t: number;
  still: boolean;
  legDraw: number[];
  legLet: number;
  boxes: Record<string, number>;
  inner: number;
  hair: number;
  fill: number;
  breath: number;
  rot: number;
};

export type CardFrame = {
  settled: boolean;
  statusShift: number;
  seconds: number;
  amountShift: number;
  amountText: string;
};

const SPLIT: Layout = {
  kind: "split",
  seed: [640, 72],
  grid: 96,
  fade: 120,
  dome: { fx: 0.5, top: 78, R: 760, e: 18 },
  masses: [
    { id: "treasury", fx: 0.54, fy: 0.86, w: 560, h: 340, live: true, dest: true, dense: true },
    { id: "arb", fx: 0.22, fy: 0.37, w: 150, h: 88, live: true },
    { id: "base", fx: 0.7, fy: 0.25, w: 136, h: 78, live: true },
    { id: "eth", fx: 0.04, fy: 0.58, w: 88, h: 50 },
    { id: "op", fx: 0.8, fy: 0.52, w: 92, h: 52 },
  ],
  card: { x: 24, yFromBottom: 176 },
  inEdgeFromRight: 96,
  points: 24,
  pitch: 6,
};

const STACKED: Layout = {
  kind: "stacked",
  seed: [0, 601],
  grid: 90,
  fade: -1,
  dome: { fx: 0.58, top: 70, R: 700, e: 18 },
  masses: [
    { id: "treasury", fx: 0.62, fy: 0.84, w: 470, h: 300, live: true, dest: true, dense: true },
    { id: "arb", fx: 0.25, fy: 0.33, w: 140, h: 82, live: true },
    { id: "base", fx: 0.78, fy: 0.2, w: 128, h: 74, live: true },
    { id: "eth", fx: 0.08, fy: 0.56, w: 80, h: 46 },
    { id: "op", fx: 0.94, fy: 0.46, w: 84, h: 48 },
  ],
  card: { x: 24, yFromBottom: 156 },
  inEdgeFromRight: 60,
  points: 24,
  pitch: 6,
};

const PHONE: Layout = {
  kind: "phone",
  seed: [0, 535],
  grid: 78,
  fade: -1,
  dome: { fx: 0.56, top: 60, R: 470, e: 18 },
  masses: [
    { id: "treasury", fx: 0.58, fy: 0.62, w: 330, h: 210, live: true, dest: true, dense: true },
    { id: "arb", fx: 0.2, fy: 0.27, w: 104, h: 62, live: true },
    { id: "base", fx: 0.78, fy: 0.15, w: 96, h: 56, live: true },
    { id: "op", fx: 0.95, fy: 0.4, w: 52, h: 32, nolabel: true },
    { id: "eth", fx: 0.04, fy: 0.48, w: 52, h: 32, nolabel: true },
  ],
  card: { x: 16, yFromBottom: 142, w: -32 },
  inEdgeFromRight: 30,
  points: 14,
  pitch: 5,
};

export function pickLayout(viewportWidth: number): Layout {
  if (viewportWidth >= 1024) return SPLIT;
  if (viewportWidth >= 600) return STACKED;
  return PHONE;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function span(t: number, a: number, b: number) {
  return clamp01((t - a) / (b - a));
}

function cubic(x1: number, y1: number, x2: number, y2: number) {
  const ax = (p1: number, p2: number) => 1 - 3 * p2 + 3 * p1;
  const bx = (p1: number, p2: number) => 3 * p2 - 6 * p1;
  const cx = (p1: number) => 3 * p1;
  const sample = (t: number, p1: number, p2: number) => ((ax(p1, p2) * t + bx(p1, p2)) * t + cx(p1)) * t;
  const slope = (t: number, p1: number, p2: number) => 3 * ax(p1, p2) * t * t + 2 * bx(p1, p2) * t + cx(p1);
  return (x: number) => {
    x = clamp01(x);
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= (sample(t, x1, x2) - x) / d;
    }
    return sample(clamp01(t), y1, y2);
  };
}

function hash(x: number, y: number, z: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x: number, y: number, z: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fy = y - y0;
  const fz = z - z0;
  const fade = (t: number) => t * t * (3 - 2 * t);
  const ux = fade(fx);
  const uy = fade(fy);
  const uz = fade(fz);
  let sum = 0;
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        sum += hash(x0 + ix, y0 + iy, z0 + iz) * (ix ? ux : 1 - ux) * (iy ? uy : 1 - uy) * (iz ? uz : 1 - uz);
      }
    }
  }
  return sum;
}

function money(value: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function field(mass: MassDef & { x: number; y: number }, x: number, y: number) {
  const z = mass.w * 0.013 + mass.h * 0.007;
  const ox = (noise(x * 0.02 + z, y * 0.02, 1.3) - 0.5) * mass.w * 0.35;
  const oy = (noise(x * 0.02, y * 0.02 + z, 2.7) - 0.5) * mass.h * 0.35;
  const nx = (x + ox - mass.x) / (mass.w * 0.5);
  const ny = (y + oy - mass.y) / (mass.h * 0.5);
  const dist = Math.sqrt(nx * nx + ny * ny);
  const falloff = Math.max(0, Math.min(1, (1.05 - dist) / 0.75));
  const grain = noise(x * 0.035 + z * 3, y * 0.05, z) * 0.65 + noise(x * 0.09, y * 0.12, z + 4) * 0.35;
  return falloff * (0.35 + grain) - 0.08 + (mass.dense ? 0.16 * falloff : 0);
}

function band(value: number) {
  if (value > 0.5) return 0;
  if (value > 0.37) return 1;
  if (value > 0.26) return 2;
  if (value > 0.17) return 3;
  return -1;
}

function project(dome: Scene["dome"], lat: number, lon: number): [number, number, number] {
  const cosLat = Math.cos(lat);
  const tilt = dome.e;
  const x = dome.R * cosLat * Math.sin(lon);
  const y = dome.R * (Math.sin(lat) * Math.cos(tilt) - cosLat * Math.cos(lon) * Math.sin(tilt));
  const vis = Math.sin(lat) * Math.sin(tilt) + cosLat * Math.cos(lon) * Math.cos(tilt);
  return [dome.cx + x, dome.cy - y, vis];
}

function curve(from: { x: number; y: number }, to: { x: number; y: number }, bulge: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const cx = (from.x + to.x) / 2 - (dy / len) * bulge * len;
  const cy = (from.y + to.y) / 2 + (dx / len) * bulge * len;
  const steps = Math.ceil(len / 2);
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([u * u * from.x + 2 * u * t * cx + t * t * to.x, u * u * from.y + 2 * u * t * cy + t * t * to.y, t]);
  }
  return pts;
}

export function buildScene(width: number, height: number, layout: Layout): Scene {
  const [ox, oy] = layout.seed;
  const placed = layout.masses.map((mass) => ({ ...mass, x: ox + mass.fx * width, y: oy + mass.fy * height }));
  const masses: Mass[] = [];

  for (const mass of placed) {
    const segs: Seg[] = [];
    const extent = [1e9, 1e9, -1e9, -1e9];
    const x0 = Math.floor((mass.x - mass.w * 0.75) / layout.pitch) * layout.pitch;
    const x1 = mass.x + mass.w * 0.75;
    for (let x = x0; x <= x1; x += layout.pitch) {
      let minY = 1e9;
      let maxY = -1e9;
      let peak = 0;
      let cls = -1;
      let yStart = 0;
      const column: Seg[] = [];
      const phase = hash(x, mass.w, 11) * TAU;
      const k = 1 + Math.floor(hash(x, mass.h, 13) * 3);
      const flush = (y: number) => {
        if (cls < 0) return;
        const w = cls === 0 ? 3.2 : cls === 1 ? 2.6 : cls === 2 ? 2 : 1.2;
        column.push({ x: x - ox, y0: yStart - oy, y1: y - 1 - oy, w, cls, ph: phase + yStart * 0.02, k, lv: 0 });
        cls = -1;
      };
      for (let y = mass.y - mass.h * 0.85; y <= mass.y + mass.h * 0.85; y += COLUMN) {
        const value = field(mass, x, y);
        const next = band(value);
        if (next === 0 || next === 1) {
          extent[0] = Math.min(extent[0], x);
          extent[1] = Math.min(extent[1], y);
          extent[2] = Math.max(extent[2], x);
          extent[3] = Math.max(extent[3], y);
        }
        if (next >= 0) {
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          peak = Math.max(peak, value);
        }
        if (next !== cls || hash(x, y, mass.w) > 0.86) {
          flush(y);
          if (next >= 0) {
            cls = next;
            yStart = y;
          }
        }
      }
      flush(mass.y + mass.h * 0.85);
      const bottom = maxY - oy;
      const top = minY - oy;
      const spanY = Math.max(1, bottom - top);
      for (const seg of column) seg.lv = clamp01((bottom - (seg.y0 + seg.y1) / 2) / spanY);
      segs.push(...column);
      if (peak > 0.62 && hash(x, mass.w, 3) > 0.45) {
        const spark = 6 + hash(x, mass.h, 2) * mass.h * 0.3;
        segs.push({ x: x - ox, y0: minY - spark - oy, y1: minY - 2 - oy, w: 1, cls: 4, ph: phase + 1.7, k, lv: 1 });
        segs.push({ x: x - ox, y0: maxY + 3 - oy, y1: maxY + 3 + spark * 0.7 - oy, w: 1, cls: 4, ph: phase + 2.9, k, lv: 0 });
      }
    }
    segs.sort((a, b) => a.cls - b.cls);
    const bounds = extent[0] > 1e8 ? [mass.x - mass.w / 2, mass.y - mass.h / 2, mass.x + mass.w / 2, mass.y + mass.h / 2] : extent;
    const box = {
      x: Math.round(bounds[0] - 6 - ox) + 0.5,
      y: Math.round(bounds[1] - 12 - oy) + 0.5,
      w: Math.round(bounds[2] - bounds[0] + 12),
      h: Math.round(bounds[3] - bounds[1] + 18),
    };
    const relX = mass.x - ox;
    const relY = mass.y - oy;
    const coord = `${Math.round(relX)}, ${Math.round(relY)}`;
    const label = layout.kind === "phone" && !mass.dest ? NAMES[mass.id] : `${NAMES[mass.id]}  ${coord}`;
    masses.push({ ...mass, x: relX, y: relY, segs, box, label });
  }

  const by = Object.fromEntries(masses.map((mass) => [mass.id, mass]));
  const bars: Bar[] = [];
  const routeDots: Dot[] = [];
  const paths: Array<Array<[number, number]>> = [];
  const inside = (x: number, y: number) =>
    masses.some((mass) => Math.abs(x - ox - mass.x) < mass.w * 0.45 && Math.abs(y - oy - mass.y) < mass.h * 0.45);
  const abs = (mass: Mass) => ({ x: mass.x + ox, y: mass.y + oy });
  const base = by.base;
  const arb = by.arb;
  const treasury = by.treasury;
  const legs: Array<[{ x: number; y: number }, { x: number; y: number }, number, number, boolean]> = [
    [
      { x: width - layout.inEdgeFromRight + ox, y: oy + 2 },
      { x: base.x + base.w * 0.2 + ox, y: base.y - base.h * 0.15 + oy },
      0.08,
      6,
      true,
    ],
    [abs(base), abs(arb), 0.16, 7, false],
    [abs(arb), abs(treasury), -0.1, 8, false],
  ];

  legs.forEach(([from, to, bulge, thickness, incoming], leg) => {
    const pts = curve(from, to, bulge);
    const seen = new Set<string>();
    paths.push(pts.map((pt) => [pt[0] - ox, pt[1] - oy]));
    for (const [x, y, t] of pts) {
      const snapped = Math.round(x / layout.pitch) * layout.pitch;
      const key = `${snapped}_${Math.round(y / COLUMN)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const fade = incoming ? Math.min(1, t * 2.2) : 1;
      const h = thickness * (0.7 + 0.3 * fade);
      bars.push({ x: snapped - 1.6 - ox, y: y - h / 2 - oy, w: 3.2, h: h - 1, kind: 0, a: 0.95 * fade, t, leg, });
      if (hash(snapped, y, 9) > 0.35) {
        bars.push({
          x: snapped + layout.pitch - 1 - ox,
          y: y - h * 0.35 + (hash(snapped, 1, 2) - 0.5) * 4 - oy,
          w: 2,
          h: h * 0.6,
          kind: 1,
          a: 0.75 * fade,
          t,
          leg,
        });
      }
      if (hash(snapped, y, 7) > 0.6) {
        bars.push({ x: snapped - layout.pitch - 1 - ox, y: y - h * 0.3 - oy, w: 2, h: h * 0.5, kind: 2, a: 0.5 * fade, t, leg });
      }
    }
    for (let i = 0; i < pts.length; i += 3) {
      const [x, y, t] = pts[i];
      if (!inside(x, y)) routeDots.push({ x: x - ox, y: y - oy, leg, t });
    }
  });

  const idleDots: Dot[] = [];
  const idle = (a?: Mass, b?: Mass, bulge = 0) => {
    if (!a || !b) return;
    const pts = curve(abs(a), abs(b), bulge);
    for (let i = 0; i < pts.length; i += 3) {
      const [x, y] = pts[i];
      if (!inside(x, y)) idleDots.push({ x: x - ox, y: y - oy });
    }
  };
  idle(by.eth, by.arb, 0.18);
  idle(by.op, by.treasury, -0.15);
  idle(by.base, by.op, -0.2);
  if (layout.kind !== "phone") idle(by.eth, by.treasury, -0.12);

  const gridLines: number[][] = [];
  const ticks: number[][] = [];
  for (let x = layout.grid / 2; x <= width; x += layout.grid) gridLines.push([x, 0, x, height]);
  for (let y = layout.grid / 2; y <= height; y += layout.grid) gridLines.push([0, y, width, y]);
  for (let x = layout.grid / 2; x <= width; x += layout.grid) {
    for (let y = layout.grid / 2; y <= height; y += layout.grid) {
      if (hash(x + ox, y + oy, 1) > 0.86 && y > 90 && !masses.some((mass) => Math.abs(x - mass.x) < mass.w * 0.7 && Math.abs(y - mass.y) < mass.h * 0.7)) {
        ticks.push([x, y]);
      }
    }
  }

  const dest = treasury.box;
  const inner = {
    x: Math.round(dest.x + dest.w * 0.4) + 0.5,
    y: Math.round(dest.y + dest.h * 0.42) + 0.5,
    w: Math.round(dest.w * 0.42),
    h: Math.round(dest.h * 0.46),
  };
  const cardW = layout.card.w ? (layout.card.w < 0 ? width + layout.card.w : layout.card.w) : 248;
  const card = { x: layout.card.x, y: height - layout.card.yFromBottom, w: cardW };
  let conn: Scene["conn"] = null;
  if (layout.kind !== "phone") {
    const x0 = card.x + cardW + 2;
    if (dest.x > x0 + 4) {
      const y = Math.round(Math.min(Math.max(dest.y + dest.h * 0.6, card.y + 18), card.y + 102)) + 0.5;
      conn = { kind: "h", x0, y0: y, x1: dest.x, y1: y };
    }
  } else {
    const x = Math.round(dest.x + dest.w * 0.5) + 0.5;
    if (card.y > dest.y + dest.h + 4) conn = { kind: "v", x0: x, y0: dest.y + dest.h, x1: x, y1: card.y };
  }

  const dome = { cx: layout.dome.fx * width, cy: layout.dome.top + layout.dome.R, R: layout.dome.R, e: layout.dome.e * DEG };
  const candidates: Array<{ lat: number; lon: number; hi: number; x: number; y: number }> = [];
  for (const lat of LATS) {
    for (const lon of LONS) {
      const [x, y, vis] = project(dome, lat * DEG, lon * DEG);
      if (vis > 0.08 && x > 20 && x < width - 8 && y > 60 && y < height - 8) candidates.push({ lat, lon, hi: hash(lat, lon, 5), x, y });
    }
  }
  candidates.sort((a, b) => b.hi - a.hi);
  const pts: Scene["pts"] = [];
  for (const point of candidates) {
    if (pts.length >= layout.points) break;
    const covered = masses.some((mass) => Math.abs(point.x - mass.x) < mass.w / 2 + 26 && Math.abs(point.y - mass.y) < mass.h / 2 + 34);
    if (covered || (layout.fade >= 0 && point.x < layout.fade + 80)) continue;
    pts.push({ lat: point.lat, lon: point.lon, hi: point.hi, rank: point.x });
  }
  pts.sort((a, b) => b.rank - a.rank);
  pts.forEach((point, index) => {
    point.rank = index / Math.max(1, pts.length);
  });

  return {
    W: width,
    H: height,
    kind: layout.kind,
    fade: layout.fade,
    masses,
    bars,
    routeDots,
    idleDots,
    paths,
    gridLines,
    ticks,
    inner,
    innerLabel: layout.kind === "phone" ? "" : `${UNIT} ${money(AMOUNT)}`,
    hair: [arb.box.x + arb.box.w, arb.box.y + arb.box.h, dest.x, dest.y],
    card,
    conn,
    dome,
    pts,
  };
}

const SNAP = { base: 2.25, arb: 4.35, treasury: 6.45 };
const LEGS: Array<[number, number]> = [
  [0.8, 2.4],
  [2.6, 4.5],
  [4.7, 6.6],
];

function slide(t: number, at: number) {
  const n = span(t, at, at + 0.32);
  if (n <= 0 || n >= 1) return 0;
  return n < 0.5 ? -easeIn(n * 2) : 1 - easeIn((n - 0.5) * 2);
}

function loopDistance(t: number, mark: number) {
  let d = Math.abs(t - mark) % LOOP;
  if (d > LOOP / 2) d = LOOP - d;
  return d;
}

export function frameAt(time: number, still: boolean): Frame {
  const t = ((time % LOOP) + LOOP) % LOOP;
  const legDraw = LEGS.map(([a, b]) => easeDraw(span(t, a, b)));
  const legLet = easeDraw(span(t, 10.3, 11.3));
  const box = (at: number) => {
    if (t < at) return -1;
    if (t < 10.5) return Math.min(1, (t - at) / 0.6);
    return 1 + Math.min(1, (t - 10.5) / 0.8);
  };
  const inner = t < 7.45 ? -1 : t < 10.35 ? Math.min(1, (t - 7.45) / 0.55) : 1 + Math.min(1, (t - 10.35) / 0.6);
  const fillIn = easeOut(span(t, 6.6, 7.9));
  const fillOut = easeIn(span(t, 10.6, 11.8));
  return {
    t,
    still,
    legDraw,
    legLet,
    boxes: { base: box(SNAP.base), arb: box(SNAP.arb), treasury: box(SNAP.treasury) },
    inner,
    hair: easeOut(span(t, 6.9, 7.3)) * (1 - easeIn(span(t, 10.35, 10.7))),
    fill: 0.35 + 0.8 * fillIn * (1 - fillOut),
    breath: still ? 0 : 1,
    rot: still ? 0 : 1.5 * DEG * (1 - Math.cos((TAU * t) / LOOP)),
  };
}

export function cardAt(time: number, still: boolean): CardFrame {
  const t = ((time % LOOP) + LOOP) % LOOP;
  const settled = still || (t >= 7.96 && t < 11.16);
  let amount = AMOUNT;
  let amountShift = 0;
  let seconds = SETTLE_SECONDS;
  if (!still) {
    amount = t < 6.6 || t >= 11.26 ? 0 : AMOUNT * easeOut(span(t, 6.6, 8));
    amountShift = slide(t, 11.1);
    seconds = t < 0.8 || t >= 11.16 ? 0 : SETTLE_SECONDS * easeIn(span(t, 0.8, 6.6));
  }
  return {
    settled,
    statusShift: still ? 0 : slide(t, 7.8) + slide(t, 11),
    seconds,
    amountShift,
    amountText: money(Math.round(amount * 100) / 100),
  };
}

function rgba(rgb: RGB, alpha: number) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function legVisible(frame: Frame, leg: number, t: number) {
  if (frame.still) return 1;
  if (frame.legDraw[leg] <= t) return 0;
  const along = (leg + t) / 3;
  return 1 - easeIn(clamp01((frame.legLet * 1.35 - along) / 0.35));
}

function paintChip(
  ctx: CanvasRenderingContext2D,
  box: Box,
  text: string,
  progress: number,
  stroke: RGB,
  mode: "ink" | "accent" | "light" | "accent-bottom",
  width: number,
) {
  if (progress < 0) return;
  const entering = progress <= 1;
  const c = entering ? progress : 2 - progress;
  const dots = entering ? easeOut(clamp01(c / 0.3)) : easeIn(clamp01(c / 0.25));
  const brackets = entering ? easeDraw(clamp01((c - 0.12) / 0.5)) : easeIn(clamp01((c - 0.15) / 0.4));
  const chip = entering ? easeOut(clamp01((c - 0.45) / 0.2)) : easeIn(clamp01((c - 0.5) / 0.15));
  const chars = clamp01(entering ? (c - 0.55) / 0.45 : (c - 0.6) / 0.4);
  const scale = entering ? 1 + 0.12 * (1 - easeOut(clamp01(c / 0.5))) : 1;
  const mx = box.x + box.w / 2;
  const my = box.y + box.h / 2;
  const sx = (x: number) => mx + (x - mx) * scale;
  const sy = (y: number) => my + (y - my) * scale;
  const left = sx(box.x);
  const top = sy(box.y);
  const right = sx(box.x + box.w);
  const bottom = sy(box.y + box.h);

  if (brackets > 0) {
    ctx.strokeStyle = rgba(stroke, 1);
    ctx.lineWidth = 1;
    const hw = ((right - left) / 2) * brackets;
    const hh = ((bottom - top) / 2) * brackets;
    ctx.beginPath();
    ctx.moveTo(left + hw, top);
    ctx.lineTo(left, top);
    ctx.lineTo(left, top + hh);
    ctx.moveTo(right - hw, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, top + hh);
    ctx.moveTo(left + hw, bottom);
    ctx.lineTo(left, bottom);
    ctx.lineTo(left, bottom - hh);
    ctx.moveTo(right - hw, bottom);
    ctx.lineTo(right, bottom);
    ctx.lineTo(right, bottom - hh);
    ctx.stroke();
  }
  if (dots > 0) {
    ctx.fillStyle = rgba(stroke, 1);
    const s = 3 * dots;
    for (const [x, y] of [
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
    ] as const) {
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
  if (!text || chip <= 0) return;
  const chipW = text.length * 6.3 + 10;
  const below = mode === "accent-bottom";
  let x = left - 0.5;
  if (!below && left - 0.5 + chipW > width - 8) x = right - chipW + 0.5;
  const y = below ? bottom - 17.5 : top - 0.5;
  const fill = mode === "ink" ? INK : mode === "light" ? SURFACE : ACCENT;
  ctx.fillStyle = rgba(fill, 1);
  ctx.fillRect(x, y, chipW * chip, 17);
  if (mode === "light") {
    ctx.strokeStyle = rgba(INK, 0.14);
    ctx.strokeRect(x, y, chipW * chip, 17);
  }
  const count = Math.round(chars * text.length);
  if (count <= 0) return;
  ctx.fillStyle = rgba(mode === "light" ? TEXT2 : SURFACE, 1);
  const textX = x + 5;
  const textY = below ? bottom - 5.5 : top + 11.5;
  const shown = text.slice(0, count);
  ctx.fillText(shown, textX, textY);
  if (count < text.length) {
    const advance = ctx.measureText(shown).width;
    ctx.fillRect(textX + advance + 1, textY - 9, 5.5, 11);
  }
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  scratch: CanvasRenderingContext2D,
  scene: Scene,
  frame: Frame,
  intro: number,
  parallaxX: number,
  parallaxY: number,
  dpr: number,
) {
  const { canvas } = ctx;
  const halfX = parallaxX * 0.5;
  const halfY = parallaxY * 0.5;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineWidth = 1;
  ctx.strokeStyle = rgba(INK, 0.04 * clamp01(intro * 2));
  ctx.beginPath();
  for (const line of scene.gridLines) {
    ctx.moveTo(line[0], line[1]);
    ctx.lineTo(line[2], line[3]);
  }
  ctx.stroke();
  ctx.strokeStyle = rgba(TEXT4, clamp01(intro * 2));
  ctx.beginPath();
  for (const [x, y] of scene.ticks) {
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + 4, y);
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 4);
  }
  ctx.stroke();

  const globe = scratch.canvas;
  scratch.setTransform(1, 0, 0, 1, 0, 0);
  scratch.clearRect(0, 0, globe.width, globe.height);
  scratch.setTransform(dpr, 0, 0, dpr, halfX * dpr, halfY * dpr);
  const globeAlpha = 0.35 + 0.65 * easeIn(clamp01(intro / 0.6));
  const projectAt = (lat: number, lon: number) => project(scene.dome, lat, lon + frame.rot);

  scratch.lineWidth = 1;
  scratch.strokeStyle = rgba(TEXT4, 0.36 * globeAlpha);
  scratch.beginPath();
  for (const lat of LATS) {
    let drawing = false;
    for (let lon = 0; lon <= 360; lon += 1) {
      const [x, y, vis] = project(scene.dome, lat * DEG, lon * DEG);
      if (vis > 0) {
        drawing ? scratch.lineTo(x, y) : scratch.moveTo(x, y);
        drawing = true;
      } else drawing = false;
    }
  }
  scratch.stroke();
  scratch.strokeStyle = rgba(TEXT4, 0.42 * globeAlpha);
  scratch.beginPath();
  for (const lon of LONS) {
    let drawing = false;
    for (let lat = -89; lat <= 40; lat++) {
      const [x, y, vis] = projectAt(lat * DEG, lon * DEG);
      if (vis > 0) {
        drawing ? scratch.lineTo(x, y) : scratch.moveTo(x, y);
        drawing = true;
      } else drawing = false;
    }
  }
  scratch.stroke();
  for (let lat = 40; lat < 66; lat++) {
    const fade = Math.max(0, 1 - (lat + 1 - 40) / 26);
    if (fade <= 0) continue;
    scratch.strokeStyle = rgba(TEXT4, 0.42 * fade * globeAlpha);
    scratch.beginPath();
    for (const lon of LONS) {
      const a = projectAt(lat * DEG, lon * DEG);
      const b = projectAt((lat + 1) * DEG, lon * DEG);
      if (a[2] > 0 && b[2] > 0) {
        scratch.moveTo(a[0], a[1]);
        scratch.lineTo(b[0], b[1]);
      }
    }
    scratch.stroke();
  }
  scratch.strokeStyle = rgba(TEXT4, 0.3 * globeAlpha);
  scratch.beginPath();
  scratch.arc(scene.dome.cx, scene.dome.cy, scene.dome.R, 0, TAU);
  scratch.stroke();

  for (const point of scene.pts) {
    const [x, y, vis] = projectAt(point.lat * DEG, point.lon * DEG);
    if (vis <= 0.05) continue;
    let alpha = point.hi > 0.75 ? 0.85 : 0.55;
    if (!frame.still) {
      const pulse = (mark: number) => {
        const d = loopDistance(frame.t, mark);
        return d < 0.7 ? 0.5 + 0.5 * Math.cos((Math.PI * d) / 0.7) : 0;
      };
      const first = point.rank * 5.4 + 0.3;
      alpha = Math.min(1, alpha + 0.4 * Math.max(pulse(first), pulse(first + 6)));
    }
    scratch.fillStyle = rgba(INK, alpha * globeAlpha);
    scratch.fillRect(Math.round(x) - 1.5, Math.round(y) - 1.5, 3, 3);
  }

  scratch.save();
  scratch.globalCompositeOperation = "destination-out";
  if (scene.fade >= 0) {
    const fade = scratch.createLinearGradient(-40 - halfX, 0, 120 - halfX, 0);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    scratch.fillStyle = fade;
    scratch.fillRect(-halfX - 10, -halfY - 10, 140, scene.H + 20);
  }
  for (const mass of scene.masses) {
    scratch.save();
    scratch.translate(mass.x + parallaxX - halfX, mass.y + parallaxY - halfY);
    scratch.scale(mass.w * 0.62, mass.h * 0.62);
    const hole = scratch.createRadialGradient(0, 0, 0, 0, 0, 1);
    hole.addColorStop(0, "rgba(0,0,0,1)");
    hole.addColorStop(0.75, "rgba(0,0,0,1)");
    hole.addColorStop(1, "rgba(0,0,0,0)");
    scratch.fillStyle = hole;
    scratch.beginPath();
    scratch.arc(0, 0, 1, 0, TAU);
    scratch.fill();
    scratch.restore();
  }
  scratch.restore();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(globe, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, parallaxX * dpr, parallaxY * dpr);

  const introDots = clamp01((intro - 0.4) / 0.5);
  ctx.fillStyle = rgba(TEXT4, introDots);
  for (const dot of scene.idleDots) ctx.fillRect(dot.x - 0.75, dot.y - 0.75, 1.5, 1.5);
  for (const dot of scene.routeDots) {
    const alpha = (1 - legVisible(frame, dot.leg ?? 0, dot.t ?? 0)) * introDots;
    if (alpha <= 0.01) continue;
    ctx.fillStyle = rgba(TEXT4, alpha);
    ctx.fillRect(dot.x - 0.75, dot.y - 0.75, 1.5, 1.5);
  }

  const reveal = intro >= 1 ? 2 : easeOut(clamp01((intro - 0.25) / 0.75)) * 1.25;
  const spin = (frame.t / LOOP) * TAU;
  const breath = [0.04, 0.06, 0.1, 0.14, 0.22];
  for (const mass of scene.masses) {
    const live = !!mass.live;
    const color = (cls: number) => {
      if (cls === 4) return rgba(FLOW, live ? 0.38 : 0.28);
      if (live) return cls === 0 ? rgba(ACCENT, 1) : cls === 1 ? rgba(FLOW, 1) : cls === 2 ? rgba(FLOW, 0.6) : rgba(FLOW, 0.4);
      return cls === 0 ? rgba(FLOW, 1) : cls === 1 ? rgba(FLOW, 0.7) : cls === 2 ? rgba(FLOW, 0.4) : rgba(FLOW, 0.3);
    };
    let painted = -1;
    const settling = !!mass.dest && !frame.still;
    for (const seg of mass.segs) {
      if (reveal < 2 && seg.lv > reveal) continue;
      let cls = seg.cls;
      if (settling && cls === 0) cls = 1;
      if (cls !== painted) {
        ctx.fillStyle = color(cls);
        painted = cls;
      }
      const grow = frame.breath ? 1 + breath[seg.cls] * Math.sin(seg.k * spin + seg.ph) : 1;
      const h = (seg.y1 - seg.y0) * grow;
      const shown = reveal < 2 ? clamp01((reveal - seg.lv) / 0.12) : 1;
      if (seg.cls === 4) ctx.fillRect(seg.x - 0.5, seg.lv ? seg.y1 - h * shown : seg.y0, 1, h * shown);
      else ctx.fillRect(seg.x - seg.w / 2, (seg.y0 + seg.y1) / 2 + h / 2 - h * shown, seg.w, h * shown);
    }
    if (settling) {
      ctx.fillStyle = color(0);
      for (const seg of mass.segs) {
        if (seg.cls !== 0 || (reveal < 2 && seg.lv > reveal)) continue;
        const shown = clamp01((frame.fill - seg.lv) / 0.15);
        if (shown <= 0) continue;
        const grow = frame.breath ? 1 + breath[0] * Math.sin(seg.k * spin + seg.ph) : 1;
        const h = (seg.y1 - seg.y0) * grow;
        ctx.fillRect(seg.x - seg.w / 2, (seg.y0 + seg.y1) / 2 + h / 2 - h * shown, seg.w, h * shown);
      }
    }
  }

  for (const bar of scene.bars) {
    const drawn = frame.legDraw[bar.leg];
    if (drawn <= bar.t) continue;
    const opened = clamp01((drawn - bar.t) / 0.08);
    const visible = legVisible(frame, bar.leg, bar.t);
    if (visible <= 0.01) continue;
    const over = (opened >= 1 ? 1 : easeOut(opened) * (1 + 0.2 * Math.sin(Math.PI * opened))) * (0.6 + 0.4 * visible);
    const h = bar.h * over;
    ctx.fillStyle = rgba(bar.kind === 0 ? ACCENT : FLOW, bar.a * visible);
    ctx.fillRect(bar.x, bar.y + bar.h / 2 - h / 2, bar.w, h);
  }

  if (!frame.still) {
    for (let leg = 0; leg < 3; leg++) {
      const drawn = frame.legDraw[leg];
      if (drawn <= 0 || drawn >= 1) continue;
      const path = scene.paths[leg];
      const [x, y] = path[Math.min(path.length - 1, Math.floor(drawn * (path.length - 1)))];
      const alpha = Math.min(1, drawn / 0.06, (1 - drawn) / 0.06);
      ctx.fillStyle = rgba(FLOW, 0.45 * alpha);
      ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.fillStyle = rgba(ACCENT, alpha);
      ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
      ctx.fillStyle = rgba(SURFACE, alpha);
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  }

  if (frame.hair > 0.01) {
    const [x0, y0, x1, y1] = scene.hair;
    ctx.strokeStyle = rgba(ACCENT, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (x1 - x0) * frame.hair, y0 + (y1 - y0) * frame.hair);
    ctx.stroke();
  }

  ctx.font = '500 10.5px "Geist Mono", ui-monospace, monospace';
  ctx.textBaseline = "alphabetic";
  const labels = intro >= 1 ? 1 : clamp01((intro - 0.55) / 0.45);
  for (const mass of scene.masses) {
    if (mass.nolabel) continue;
    const progress = mass.live ? (frame.still ? 1 : frame.boxes[mass.id]) : labels;
    paintChip(ctx, mass.box, mass.label, progress, mass.live ? ACCENT : TEXT4, mass.dest ? "ink" : mass.live ? "accent" : "light", scene.W);
  }
  const innerProgress = frame.still ? 1 : frame.inner;
  paintChip(ctx, scene.inner, scene.innerLabel, innerProgress, ACCENT, "accent-bottom", scene.W);

  const treasuryIn = frame.still ? 1 : frame.boxes.treasury;
  if (scene.conn && treasuryIn > 0) {
    const alpha = treasuryIn <= 1 ? easeOut(treasuryIn) : 1 - easeOut(treasuryIn - 1);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = rgba(ACCENT, alpha);
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(scene.conn.x0, scene.conn.y0);
    ctx.lineTo(scene.conn.x1, scene.conn.y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = rgba(ACCENT, alpha);
    if (scene.conn.kind === "h") ctx.fillRect(scene.conn.x1 - 2.5, scene.conn.y1 - 2.5, 5, 5);
    else ctx.fillRect(scene.conn.x1 - 2.5, scene.conn.y1 - 5, 5, 5);
    ctx.restore();
  }
}
