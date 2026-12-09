import { useEffect, useRef } from "react";

/**
 * The New York Stock Exchange front rebuilt from small tinted symbols, after the "Symbols effect"
 * (https://design.how/vault/sandbox). The photo is split into square cells; each cell samples
 * the photo at its centre, its brightness picks one of four bands, and the band stamps its own
 * symbol in its own colour over the page. The darkest band is a navy frame, then a cobalt ring, a
 * light dot, and the brightest stone is left as paper. Drawn on a 2D canvas (no three.js); it
 * reveals top to bottom once, and on hover a few tiles flip to a brighter shade and back.
 */

const SRC = "/hero/nyse-front.webp";
/** Cell size in px at a 600px-wide box; scales with the box so density stays the same. */
const CELL = 5;
/** Where the four brightness bands split (0 = black, 1 = white). */
const BAND_STOPS = [0, 0.32, 0.56, 0.84, 1];
/** Band colours, darkest first: deep navy, cobalt, light cobalt, and paper for the lightest. */
const COLORS = ["#0f2a6b", "#1d5bd8", "#8fb0f5", ""];
const MASK_SIZE = 32;
const SHINE = "#4a82ff";
const SHINE_SOFT = "#b9ceff";
/** Load-in: each tile pops in on its own, in a sweep from the top-left corner toward the right. */
const SWEEP_X = 1100;
const SWEEP_Y = 350;
const JITTER = 220;
const TILE_MS = 300;
const REVEAL_MS = SWEEP_X + SWEEP_Y + JITTER + TILE_MS;
/** Brush radius in px. */
const BRUSH = 26;
const FLIP_MS = 420;
/** How long a flipped tile shows its cobalt side before flipping back (plus some jitter). */
const HOLD_MS = 500;
/** Share of brushed tiles that actually flip. */
const DUST = 0.2;
/** Edge boost for the photo: how far each cell is pushed away from its neighbours' average. */
const SHARPEN = 1.2;
/** Where the photo is anchored when it covers a box of another shape (0–1 across and down): right of centre keeps the glass tower out. */
const FOCUS = { x: 0.7, y: 0.4 };

/** Deterministic 0–1 noise per cell. */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

type Draw = (ctx: CanvasRenderingContext2D) => void;
const C = MASK_SIZE / 2;
/** Symbols from the effect's glyph set, drawn on a 32×32 canvas. Darkest band first. */
const SYMBOLS: Draw[] = [
  // frame
  (ctx) => { ctx.beginPath(); ctx.rect(C - 10, C - 10, 20, 20); ctx.rect(C - 5, C - 5, 10, 10); ctx.fill("evenodd"); },
  // ring
  (ctx) => { ctx.beginPath(); ctx.arc(C, C, 9, 0, Math.PI * 2); ctx.arc(C, C, 5.5, 0, Math.PI * 2, true); ctx.fill("evenodd"); },
  // dot
  (ctx) => { ctx.beginPath(); ctx.arc(C, C, 4.5, 0, Math.PI * 2); ctx.fill(); },
  // empty: the stone stays paper
  () => {},
];

function stamp(draw: Draw, color: string) {
  const c = document.createElement("canvas");
  c.width = c.height = MASK_SIZE;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = ctx.strokeStyle = color || "#000";
  draw(ctx);
  return c;
}

export default function HeroSymbols() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stamps = SYMBOLS.map((d, i) => stamp(d, COLORS[i]!));
    // The sequins' bright side: each tile keeps its own mark, one shade brighter; paper gets a speck.
    const speck: Draw = (g) => { g.beginPath(); g.arc(C, C, 3, 0, Math.PI * 2); g.fill(); };
    const glow = [stamp(SYMBOLS[0]!, SHINE), stamp(SYMBOLS[1]!, SHINE), stamp(SYMBOLS[2]!, SHINE_SOFT), stamp(speck, SHINE_SOFT)];
    const img = new Image();
    img.decoding = "async";
    img.src = SRC;

    let w = 0, h = 0, cell = CELL, cols = 0, rows = 0;
    let bands: Uint8Array = new Uint8Array(0);
    let raf = 0, start = 0, cancelled = false;

    /** Cover-crops the photo into the box at one pixel per cell and buckets each cell's brightness. */
    const sample = () => {
      if (!img.complete || !img.naturalWidth || !w || !h) return;
      const pw = img.naturalWidth, ph = img.naturalHeight;
      cell = Math.max(4, Math.round((CELL * w) / 600));
      cols = Math.floor(w / cell);
      rows = Math.floor(h / cell);
      const off = document.createElement("canvas");
      off.width = cols;
      off.height = rows;
      const o = off.getContext("2d", { willReadFrequently: true })!;
      // The photo covers the box, trimmed around FOCUS.
      const scale = Math.max(cols / pw, rows / ph);
      const dw = pw * scale, dh = ph * scale;
      o.fillStyle = "#fff";
      o.fillRect(0, 0, cols, rows);
      o.imageSmoothingQuality = "high";
      o.drawImage(img, (cols - dw) * FOCUS.x, (rows - dh) * FOCUS.y, dw, dh);
      const px = o.getImageData(0, 0, cols, rows).data;
      bands = new Uint8Array(cols * rows);
      const lum = new Float32Array(cols * rows);
      for (let i = 0; i < cols * rows; i++) lum[i] = (0.2126 * px[i * 4]! + 0.7152 * px[i * 4 + 1]! + 0.0722 * px[i * 4 + 2]!) / 255;
      // Stretch the photo's own range (1st to 99th percentile), then sharpen against a 3×3 blur so
      // the column edges and fluting survive at one sample per cell.
      const sorted = Float32Array.from(lum).sort();
      const lo = sorted[Math.floor(sorted.length * 0.01)] ?? 0, hi = sorted[Math.floor(sorted.length * 0.99)] ?? 1;
      for (let i = 0; i < lum.length; i++) lum[i] = Math.min(1, Math.max(0, (lum[i]! - lo) / (hi - lo || 1)));
      const blur = new Float32Array(lum.length);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let t = 0, n = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const yy = y + dy, xx = x + dx;
              if (yy >= 0 && yy < rows && xx >= 0 && xx < cols) { t += lum[yy * cols + xx]!; n++; }
            }
          blur[y * cols + x] = t / n;
        }
      for (let i = 0; i < cols * rows; i++) {
        const l = Math.min(1, Math.max(0, lum[i]! + SHARPEN * (lum[i]! - blur[i]!)));
        let b = 3;
        for (let k = 0; k < 4; k++) if (l >= BAND_STOPS[k]! && l <= BAND_STOPS[k + 1]!) { b = k; break; }
        bands[i] = b;
      }
    };

    /** The settled facade, drawn once into its own canvas so the shine only repaints what moves. */
    const base = document.createElement("canvas");
    const bctx = base.getContext("2d")!;
    let baked = false;

    const paint = (g: CanvasRenderingContext2D, t: number) => {
      const ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const b = bands[r * cols + c]!;
          if (b === 3) continue;
          // Tiles pop in one by one, sweeping from the top-left corner across to the right (and a little down).
          const at = (c / Math.max(cols, 1)) * SWEEP_X + (r / Math.max(rows, 1)) * SWEEP_Y + hash(c, r, 29) * JITTER;
          const k = still ? 1 : Math.min(1, Math.max(0, (t - at) / TILE_MS));
          if (k <= 0) continue;
          const e = 1 - (1 - k) * (1 - k); // ease out
          const sz = cell * (0.35 + 0.65 * e);
          g.globalAlpha = e;
          g.drawImage(stamps[b]!, ox + c * cell + (cell - sz) / 2, oy + r * cell + (cell - sz) / 2, sz, sz);
        }
      g.globalAlpha = 1;
    };

    const bake = () => {
      base.width = cv.width;
      base.height = cv.height;
      bctx.setTransform(cv.width / Math.max(w, 1), 0, 0, cv.height / Math.max(h, 1), 0, 0);
      bctx.clearRect(0, 0, w, h);
      paint(bctx, 1e6);
      if (side.length !== cols * rows) { side = new Uint8Array(cols * rows); flips = new Map(); holds = new Map(); }
      for (let i = 0; i < side.length; i++) if (side[i]) { clearTile(bctx, i); tileAt(bctx, i, 1); }
      baked = true;
    };

    // Sequin state per tile: which side is up, and flips in progress (tile index -> start time, target side).
    let side = new Uint8Array(0);
    let flips = new Map<number, { at: number; to: number }>();
    /** Tiles showing their cobalt side, and when each flips back. */
    let holds = new Map<number, number>();
    let now = 0;

    /** One tile at either side, without its neighbours. */
    const tileAt = (g: CanvasRenderingContext2D, i: number, up: number, sx = 1) => {
      const ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2;
      const x = ox + (i % cols) * cell, y = oy + ((i / cols) | 0) * cell;
      const b = bands[i]!;
      const img = up ? glow[b]! : b === 3 ? null : stamps[b]!;
      if (!img) return;
      const wv = cell * sx;
      g.drawImage(img, x + (cell - wv) / 2, y, wv, cell);
    };
    const clearTile = (g: CanvasRenderingContext2D, i: number) => {
      const ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2;
      g.clearRect(ox + (i % cols) * cell, oy + ((i / cols) | 0) * cell, cell, cell);
    };

    /** Brushes the tiles under a pointer stroke from (x0, y0) to (x1, y1) toward one side. */
    const brush = (x0: number, y0: number, x1: number, y1: number) => {
      const dx = x1 - x0, dy = y1 - y0;
      if (!dx && !dy) return;
      const ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (cell / 2)));
      const rc = BRUSH / cell;
      for (let k = 0; k <= steps; k++) {
        const px = x0 + (dx * k) / steps, py = y0 + (dy * k) / steps;
        const pc = (px - ox) / cell, pr = (py - oy) / cell;
        for (let r = Math.max(0, Math.floor(pr - rc)); r <= Math.min(rows - 1, Math.ceil(pr + rc)); r++)
          for (let c = Math.max(0, Math.floor(pc - rc)); c <= Math.min(cols - 1, Math.ceil(pc + rc)); c++) {
            if (Math.hypot(c + 0.5 - pc, r + 0.5 - pr) > rc) continue;
            const i = r * cols + c;
            const f = flips.get(i);
            // Already up or on its way up: keep it up a little longer instead.
            if (f?.to === 1 || (side[i] && !f)) { holds.set(i, now + HOLD_MS + Math.random() * 200); continue; }
            if (f) continue;
            // Pixie dust: only a sparse, shifting few of the tiles under the brush turn.
            if (hash(c, r, (now / 700) | 0) > DUST) continue;
            // Jitter so a stroke ripples instead of flipping in lockstep; the centre goes first.
            const d = Math.hypot(c + 0.5 - pc, r + 0.5 - pr) / rc;
            flips.set(i, { at: now + d * 90 + Math.random() * 60, to: 1 });
          }
      }
    };

    /** Settled facade plus the tiles mid-flip: each squeezes to a sliver, swaps side and opens again. */
    const shine = (t: number) => {
      now = t;
      for (const [i, until] of holds)
        if (t >= until && !flips.has(i)) { holds.delete(i); flips.set(i, { at: t, to: 0 }); }
      if (!flips.size && !holds.size) return false;
      for (const [i, f] of flips) {
        const p = (t - f.at) / FLIP_MS;
        if (p < 0) continue;
        clearTile(ctx, i);
        if (p >= 1) {
          side[i] = f.to;
          flips.delete(i);
          // Bake the new side into the settled image.
          clearTile(bctx, i);
          tileAt(bctx, i, f.to);
          tileAt(ctx, i, f.to);
          if (f.to === 1) holds.set(i, t + HOLD_MS + Math.random() * 200);
          continue;
        }
        // Gentle sine ease through edge-on. Width stays within the tile's own cell.
        const e = (1 - Math.cos(Math.PI * p)) / 2;
        tileAt(ctx, i, e < 0.5 ? 1 - f.to : f.to, Math.abs(Math.cos(Math.PI * e)));
        // The glint: a tiny white sparkle as the sequin turns edge-on.
        const glint = 0.7 * Math.max(0, 1 - Math.abs(e - 0.5) * 4);
        if (glint > 0) {
          const ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2;
          ctx.globalAlpha = glint;
          ctx.fillStyle = "#ffffff";
          const sz = Math.max(1, cell * 0.4);
          ctx.fillRect(ox + (i % cols) * cell + (cell - sz) / 2, oy + ((i / cols) | 0) * cell + (cell - sz) / 2, sz, sz);
          ctx.globalAlpha = 1;
        }
      }
      return true;
    };

    /** Draws one frame; returns whether another is needed. */
    const draw = (t: number) => {
      if (still || t < REVEAL_MS) {
        ctx.clearRect(0, 0, w, h);
        paint(ctx, t);
        return !still;
      }
      if (!baked) {
        bake();
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(base, 0, 0, w, h);
      }
      return shine(t);
    };

    const layout = () => {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sample();
      side = new Uint8Array(0);
      flips = new Map();
      holds = new Map();
      baked = false;
    };

    // Runs only while the facade is on screen and the tab is visible.
    let visible = true;
    const tick = (now: number) => {
      if (cancelled) return;
      if (!start) start = now;
      const more = draw(now - start);
      raf = more && visible && !document.hidden ? requestAnimationFrame(tick) : 0;
    };
    const resume = () => { if (!raf && !still && !cancelled && visible && !document.hidden) raf = requestAnimationFrame(tick); };

    const run = () => {
      if (cancelled) return;
      layout();
      if (still) { draw(0); return; }
      resume();
    };

    // Hover wakes the loop; it stops by itself once the patch has faded out.
    let prev: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !baked) return;
      const rect = cv.getBoundingClientRect();
      const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      now = performance.now() - start;
      if (prev) brush(prev.x, prev.y, p.x, p.y);
      prev = p;
      resume();
    };
    const onLeave = () => { prev = null; };
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerleave", onLeave);

    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; resume(); });
    io.observe(cv);
    document.addEventListener("visibilitychange", resume);
    const ro = new ResizeObserver(() => { layout(); if (still) draw(0); else resume(); });
    img.decode().then(run, run);
    ro.observe(cv);
    return () => { cancelled = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", resume); cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerleave", onLeave); };
  }, []);

  return (
    <canvas
      ref={ref}
      className="block w-full h-full [mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent),linear-gradient(to_bottom,transparent,#000_6%,#000_90%,transparent)] [mask-composite:intersect]"
      role="img"
      aria-label="The front of the New York Stock Exchange rebuilt from small cobalt squares, rings and dots."
    />
  );
}
