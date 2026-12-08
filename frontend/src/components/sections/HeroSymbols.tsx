import { useEffect, useRef } from "react";
import { COLS, ROWS, cellKind, hash, type Kind } from "./HeroFacade";

/**
 * The New York Stock Exchange front rebuilt from small tinted symbols, after the "Symbols effect"
 * (https://design.how/vault/sandbox). The photo is split into square cells; each cell samples
 * the photo at its centre, its brightness picks one of four bands, and the band stamps its own
 * symbol in its own colour over the page. The darkest band is a navy frame, then a cobalt ring, a
 * light dot, and the brightest stone is left as paper. The whole picture fits the box (nothing
 * cropped), the photo's edges fade into the page with no border, and it reveals top to bottom once.
 *
 * The effect's template is a three.js shader for video; for one still photo the same steps run
 * on a 2D canvas, so the page doesn't load three.js.
 */

const SRC = "/hero/nyse-front.webp";
/** Cell size in px at a 600px-wide box; scales with the box so density stays the same. */
const CELL = 5;
/** Where the four brightness bands split (0 = black, 1 = white). */
const BAND_STOPS = [0, 0.32, 0.56, 0.84, 1];
/** Band colours, darkest first: deep navy, cobalt, light cobalt, and paper for the lightest. */
const COLORS = ["#0f2a6b", "#1d5bd8", "#8fb0f5", ""];
const MASK_SIZE = 32;
/** Edge boost for the photo: how far each cell is pushed away from its neighbours' average. */
const SHARPEN = 1.2;
/** Photo zoom: 1 = whole photo; above 1 crops in on the point below (0–1 across and down). */
const ZOOM = 1;
/** Where the photo is anchored when it covers a box of another shape (0–1 across and down): right of centre keeps the glass tower out. */
const FOCUS = { x: 0.7, y: 0.4 };

/** Grey level of each part of the drawn facade (0 black, 1 white): glass dark, lit stone light, shade between. */
const TONE: Record<Kind, number> = {
  win: 0.06, mull: 0.3, colL: 0.6, colR: 0.32, cap: 0.48, pier: 0.58, joint: 0.3,
  ent: 0.52, dent: 0.26, frieze: 0.44, ped: 0.6, art: 0.4, step: 0.62, stepD: 0.34,
};

/** The whole exchange front, uncropped, as a grey image on white: the source for the full-facade look. */
function facadeSource() {
  const px = 20;
  const c = document.createElement("canvas");
  c.width = COLS * px;
  c.height = ROWS * px;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < ROWS; r++)
    for (let col = 0; col < COLS; col++) {
      const kind = cellKind(col, r);
      if (!kind) continue;
      let v = TONE[kind];
      if (kind === "art") v += (hash(col, r, 13) - 0.5) * 0.35; // sculpture reads as broken light and shade
      if (kind === "dent" && col % 2 === 0) v = 0.6;
      const k = Math.round(Math.max(0, Math.min(1, v)) * 255);
      g.fillStyle = `rgb(${k},${k},${k})`;
      g.fillRect(col * px, r * px, px, px);
    }
  return c;
}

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

/** "facade" = the full drawn exchange front; "photo" = the NYSE photo. */
export default function HeroSymbols({ source = "facade" }: { source?: "facade" | "photo" }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stamps = SYMBOLS.map((d, i) => stamp(d, COLORS[i]!));
    const img = new Image();
    img.decoding = "async";
    if (source === "photo") img.src = SRC;
    const drawn = source === "facade" ? facadeSource() : null;

    let w = 0, h = 0, cell = CELL, cols = 0, rows = 0;
    let bands: Uint8Array = new Uint8Array(0);
    let raf = 0, start = 0, cancelled = false;

    /** Cover-crops the photo into the box at one pixel per cell and buckets each cell's brightness. */
    const sample = () => {
      const pic: CanvasImageSource | null = drawn ?? (img.complete && img.naturalWidth ? img : null);
      const fw = drawn ? drawn.width : img.naturalWidth, fh = drawn ? drawn.height : img.naturalHeight;
      // The photo is zoomed in on the columns and pediment; the drawn facade is shown whole.
      const z = drawn ? 1 : ZOOM;
      const pw = fw / z, ph = fh / z;
      const sx = Math.max(0, Math.min(fw - pw, fw * FOCUS.x - pw / 2)), sy = Math.max(0, Math.min(fh - ph, fh * FOCUS.y - ph / 2));
      if (!pic || !w || !h) return;
      cell = Math.max(4, Math.round((CELL * w) / 600));
      cols = Math.floor(w / cell);
      rows = Math.floor(h / cell);
      const off = document.createElement("canvas");
      off.width = cols;
      off.height = rows;
      const o = off.getContext("2d", { willReadFrequently: true })!;
      // The drawn facade fits whole (contain); the photo covers the box, trimmed around FOCUS.
      const scale = drawn ? Math.min(cols / pw, rows / ph) : Math.max(cols / pw, rows / ph);
      const dw = pw * scale, dh = ph * scale;
      o.fillStyle = "#fff";
      o.fillRect(0, 0, cols, rows);
      o.imageSmoothingQuality = "high";
      o.drawImage(pic, drawn ? 0 : sx, drawn ? 0 : sy, pw, ph, drawn ? (cols - dw) / 2 : (cols - dw) * FOCUS.x, drawn ? rows - dh : (rows - dh) * FOCUS.y, dw, dh);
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
        const l = drawn ? lum[i]! : Math.min(1, Math.max(0, lum[i]! + SHARPEN * (lum[i]! - blur[i]!)));
        let b = 3;
        for (let k = 0; k < 4; k++) if (l >= BAND_STOPS[k]! && l <= BAND_STOPS[k + 1]!) { b = k; break; }
        bands[i] = b;
      }
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const ox = (w - cols * cell) / 2, oy = (h - rows * cell) / 2;
      for (let r = 0; r < rows; r++) {
        // Rows come in top to bottom over about a second.
        const k = still ? 1 : Math.min(1, Math.max(0, (t - r * (900 / Math.max(rows, 1))) / 260));
        if (k <= 0) continue;
        ctx.globalAlpha = k;
        for (let c = 0; c < cols; c++) {
          const b = bands[r * cols + c]!;
          if (b === 3) continue;
          ctx.drawImage(stamps[b]!, ox + c * cell, oy + r * cell, cell, cell);
        }
      }
      ctx.globalAlpha = 1;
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
    };

    const run = () => {
      if (cancelled) return;
      layout();
      if (still) { draw(0); return; }
      const tick = (now: number) => {
        if (!start) start = now;
        const t = now - start;
        draw(t);
        if (t < 1400) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    const ro = new ResizeObserver(() => { layout(); draw(still ? 0 : 1e6); });
    if (drawn) run();
    else img.decode().then(run, run);
    ro.observe(cv);
    return () => { cancelled = true; cancelAnimationFrame(raf); ro.disconnect(); };
  }, [source]);

  return (
    <canvas
      ref={ref}
      className={`block w-full h-full ${source === "photo" ? "[mask-image:linear-gradient(to_right,transparent,#000_6%,#000_94%,transparent),linear-gradient(to_bottom,transparent,#000_6%,#000_90%,transparent)] [mask-composite:intersect]" : ""}`}
      role="img"
      aria-label={source === "photo" ? "The front of the New York Stock Exchange rebuilt from small cobalt squares, rings and dots." : "The full front of a Wall Street stock exchange, pediment to steps, built from small cobalt squares, rings and dots."}
    />
  );
}
