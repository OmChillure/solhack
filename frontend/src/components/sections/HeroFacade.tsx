import { useEffect, useRef } from "react";

/**
 * The hero background: a faint grid across the whole hero with grey glyphs rising up it, and the
 * front of a Wall Street exchange in cobalt ASCII tiles, drawn big on the right, cropped by the
 * hero's bottom edge and leaned back in 3D as if seen from the street. It rises into place once;
 * after that only a few tiles change glyph. Static under prefers-reduced-motion.
 */

export const COLS = 48;
export const ROWS = 38;

export type Kind = "pier" | "joint" | "colL" | "colR" | "cap" | "win" | "mull" | "ent" | "dent" | "frieze" | "ped" | "art" | "step" | "stepD";

const FILL: Record<Kind, string> = {
  pier: "#2a63d9",
  joint: "#1d52c2",
  colL: "#4a84f2",
  colR: "#2a63d9",
  cap: "#5b8ff5",
  win: "#ffffff",
  mull: "#17398a",
  ent: "#1d5bd8",
  dent: "#3b74ec",
  frieze: "#1849b0",
  ped: "#1d5bd8",
  art: "#6f9cf7",
  step: "#2a63d9",
  stepD: "#1d52c2",
};

const GLYPHS: Record<Kind, string> = {
  pier: "#%=",
  joint: "-=_",
  colL: "|!",
  colR: "|:",
  cap: "@&%",
  win: ".:",
  mull: "+|",
  ent: "=#",
  dent: "[]",
  frieze: "-~",
  ped: "/\\",
  art: "*%@&",
  step: "=_",
  stepD: "_-",
};

/** How dense each part of the facade reads as ASCII: heavier characters for stone, light for glass. */
export const RAMP: Record<Kind, string> = {
  pier: "#%@",
  joint: "=+",
  colL: "@#",
  colR: "%*",
  cap: "@&$",
  win: " .`",
  mull: ":;",
  ent: "#=",
  dent: "[]",
  frieze: "=-",
  ped: "/\\#",
  art: "$@&%x",
  step: "=_",
  stepD: "-_",
};

export const ALPHA: Record<Kind, number> = {
  pier: 0.82, joint: 0.5, colL: 1, colR: 0.7, cap: 0.95, win: 0.28, mull: 0.4,
  ent: 0.8, dent: 0.6, frieze: 0.55, ped: 0.75, art: 0.9, step: 0.55, stepD: 0.38,
};

/** Pixel background: the facade as solid blocks on the light page; windows stay empty. */
const PIXEL: Partial<Record<Kind, string>> = {
  pier: "#1d5bd8", joint: "#1d5bd8", colL: "#17398a", colR: "#2a63d9", cap: "#4fd1f5",
  ent: "#1d5bd8", dent: "#3d7bf0", frieze: "#3d7bf0", ped: "#1d5bd8", art: "#4fd1f5",
  step: "#6f9cf7", stepD: "#9dbcf8",
};

/** Background facade: one regular character per part, so it reads as a clean drawing. */
const CLEAN: Record<Kind, string> = {
  pier: "#", joint: "=", colL: "|", colR: "|", cap: "=", win: " ", mull: " ", ent: "-",
  dent: ":", frieze: "-", ped: "/", art: "+", step: "_", stepD: "-",
};
function cleanChar(kind: Kind, c: number) {
  if (kind === "ped") return c < 23.5 ? "/" : "\\";
  return CLEAN[kind];
}


export const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/** Six columns, evenly spaced between the outer piers: their left edges, each 3 cells wide. */
const COLUMN_X = [7, 13, 19, 26, 32, 38];

const FRIEZE_TEXT = "WALL STREET";

export function cellKind(c: number, r: number): Kind | null {
  // Pediment: a low triangle over rows 0–6, as wide as the cornice below it.
  if (r <= 6) {
    const half = 3 + (r / 6) * 20.5;
    const left = 23.5 - half;
    const right = 23.5 + half;
    if (c < left - 0.5 || c > right + 0.5) return null;
    if (c - left < 1.2 || right - c < 1.2 || r === 6) return "ped";
    // Sculpture group in the tympanum: denser towards the middle.
    const d = Math.abs(c - 23.5) / half;
    return hash(c, r, 7) < 0.7 - d * 0.4 ? "art" : "ped";
  }
  if (r === 7) return c >= 0 && c <= 47 ? "ent" : null;
  if (r === 8) return c >= 1 && c <= 46 ? (c % 2 ? "dent" : "ent") : null;
  if (r === 9 || r === 10) return c >= 1 && c <= 46 ? "frieze" : null;
  if (r === 11) return c >= 1 && c <= 46 ? "ent" : null;
  // Outer piers with rusticated joints.
  if (r >= 12 && r <= 31 && (c <= 4 || c >= 43)) return r % 3 === 0 ? "joint" : "pier";
  if (r >= 12 && r <= 31) {
    for (const x of COLUMN_X) {
      if (r <= 13 && c >= x - 1 && c <= x + 3) return "cap";
      if (r >= 14 && c >= x && c <= x + 2) return c === x + 2 ? "colR" : "colL";
    }
    return "win";
  }
  if (r === 32) return COLUMN_X.some((x) => c >= x - 1 && c <= x + 3) || c <= 4 || c >= 43 ? "cap" : "stepD";
  if (r >= 33 && r <= 37) return r % 2 ? "step" : "stepD";
  return null;
}

/** The glyph a facade cell starts with; the frieze spells WALL STREET across its middle. */
function glyphFor(kind: Kind, c: number, r: number) {
  if (r === 9 || r === 10) {
    const start = Math.round(24 - FRIEZE_TEXT.length);
    const i = (c - start) / 2;
    if (r === 9 && Number.isInteger(i) && i >= 0 && i < FRIEZE_TEXT.length && FRIEZE_TEXT[i] !== " ") return FRIEZE_TEXT[i]!;
  }
  const g = GLYPHS[kind];
  return g[Math.floor(hash(c, r, 3) * g.length)]!;
}

type Tile = { c: number; r: number; kind: Kind; glyph: string; ascii: string; dense: string; fixed: boolean; delay: number };

const MONO = '"Geist Mono", ui-monospace, Menlo, monospace';
/** Tiles fill this share of their cell, leaving white space between blocks. */
const TILE = 0.56;
/** The facade is seen from the side too: turned on the Y axis so its left end recedes. */
const TURN = -14;

/** "tiles" = cobalt blocks with glyphs; "ascii" = one clean ink character per part; "asciiDense" = the first card's mixed, shimmering characters; "pixels" = solid blocks, like the second card; "symbols" = tickers only (the hero draws the symbols photo itself). */
export default function HeroFacade({ variant = "tiles" }: { variant?: "tiles" | "ascii" | "asciiDense" | "pixels" | "symbols" }) {
  const flat = variant !== "tiles";
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLCanvasElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current, bg = bgRef.current, tilt = tiltRef.current, fg = fgRef.current;
    if (!root || !bg || !tilt || !fg) return;
    const bx = bg.getContext("2d"), fx = fg.getContext("2d");
    if (!bx || !fx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tiles: Tile[] = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const kind = cellKind(c, r);
        if (!kind) continue;
        const glyph = glyphFor(kind, c, r);
        const ramp = RAMP[kind];
        tiles.push({ c, r, kind, glyph, ascii: cleanChar(kind, c), dense: ramp[Math.floor(hash(c, r, 3) * ramp.length)]!, fixed: r === 9 && /^[A-Z]$/.test(glyph), delay: r * 26 + hash(c, r, 5) * 260 });
      }

    let w = 0, h = 0, cell = 14, grid = 14, dpr = 1;

    const size = (cv: HTMLCanvasElement, cw: number, ch: number, ctx: CanvasRenderingContext2D) => {
      cv.width = Math.round(cw * dpr);
      cv.height = Math.round(ch * dpr);
      cv.style.width = `${cw}px`;
      cv.style.height = `${ch}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    /** The hero copy's box (headline to the last line under the buttons), relative to the hero. */
    let text = { left: 0, top: 0, right: 0, bottom: 0 };
    const textBox = () => {
      const r = root.getBoundingClientRect();
      // Headline, description and buttons only; the art slot under them is not copy.
      const hero = root.parentElement?.querySelector<HTMLElement>("#hero");
      const h1 = hero?.querySelector("h1");
      const els = [h1, h1?.nextElementSibling, hero?.querySelector("a")?.parentElement].filter(Boolean) as Element[];
      if (!els.length) return text;
      const bs = els.map((e) => e.getBoundingClientRect());
      text = {
        left: Math.min(...bs.map((b) => b.left)) - r.left,
        top: Math.min(...bs.map((b) => b.top)) - r.top,
        right: Math.max(...bs.map((b) => b.right)) - r.left,
        bottom: Math.max(...bs.map((b) => b.bottom)) - r.top,
      };
      return text;
    };

    /** 1 away from the copy, easing down to a faint 0.12 under it, so the art reads as a background. */
    const fadeAt = (x: number, y: number) => {
      const dx = Math.max(text.left - x, 0, x - text.right);
      const dy = Math.max(text.top - y, 0, y - text.bottom);
      const k = Math.min(1, Math.hypot(dx, dy) / 32);
      return 0.12 + 0.88 * k * k * (3 - 2 * k);
    };
    let facadeLeft = 0, facadeTop = 0;

    const layout = () => {
      const rect = root.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const wide = w >= 1024;
      grid = wide ? 16 : 12;
      size(bg, w, h, bx);
      textBox();
      // The facade sits under the hero text: centred on the text column on wide screens, on the
      // page on narrow ones, cropped by the hero's bottom edge.
      let left: number, top: number;
      if (flat) {
        // Flat, like the card, and zoomed out: the whole facade fits, centred in the hero.
        // Drawn into the slot under the buttons, as large as the slot allows.
        const slot = root.parentElement?.querySelector<HTMLElement>("[data-hero-art]")?.getBoundingClientRect();
        if (slot) {
          cell = Math.max(4, Math.floor(Math.min(slot.width / COLS, slot.height / ROWS)));
          left = slot.left - rect.left;
          top = slot.top - rect.top + (slot.height - ROWS * cell);
        } else {
          cell = 6; left = 0; top = 0;
        }
        size(fg, COLS * cell, ROWS * cell, fx);
      } else {
        cell = wide ? Math.max(12, Math.round(Math.min(w * 0.58, 900) / COLS)) : Math.max(8, Math.round((w * 1.15) / COLS));
        size(fg, COLS * cell, ROWS * cell, fx);
        const textCentre = wide ? Math.max(32, Math.min(72, w * 0.04)) + 260 : w / 2;
        left = textCentre - (COLS * cell) / 2;
        top = wide ? h * 0.12 : h * 0.08;
      }
      facadeLeft = left; facadeTop = top;
      tilt.style.left = `${left}px`;
      tilt.style.top = `${top}px`;
      tilt.style.width = `${COLS * cell}px`;
      tilt.style.height = `${ROWS * cell}px`;
    };

    const drawBg = (_t: number) => {
      bx.clearRect(0, 0, w, h);
      bx.textAlign = "center";
      bx.textBaseline = "middle";
      bx.font = `500 ${Math.round(grid * 0.62)}px ${MONO}`;
    };

    const drawFacade = (t: number) => {
      const fw = COLS * cell, fh = ROWS * cell;
      fx.clearRect(0, 0, fw, fh);
      if (variant === "symbols") return;
      fx.textAlign = "center";
      fx.textBaseline = "middle";
      fx.font = `600 ${Math.round(cell * TILE * 0.78)}px ${MONO}`;
      const inset = (cell * (1 - TILE)) / 2;
      const side = cell * TILE;
      if (variant === "ascii" || variant === "asciiDense") fx.font = `500 ${Math.round(cell * 1.05)}px ${MONO}`;
      for (const tile of tiles) {
        const k = still ? 1 : Math.min(1, Math.max(0, (t - tile.delay) / 320));
        if (k <= 0) continue;
        const x = tile.c * cell, y = tile.r * cell;
        if (variant === "pixels") {
          const fill = PIXEL[tile.kind];
          if (!fill) continue;
          // Scattered like the card: some blocks are missing, a few drop out and come back.
          const step = still ? 0 : Math.floor(t / 900);
          if (hash(tile.c, tile.r, 21 + (hash(tile.c, tile.r, 4) < 0.12 ? step : 0)) < 0.16) continue;
          const s = cell * 0.8;
          fx.globalAlpha = k * fadeAt(facadeLeft + x + cell / 2, facadeTop + y + cell / 2);
          fx.fillStyle = fill;
          fx.fillRect(x + (cell - s) / 2, y + (cell - s) / 2, s, s);
          continue;
        }
        if (variant === "ascii" || variant === "asciiDense") {
          const dense = variant === "asciiDense";
          const ch = dense ? tile.dense : tile.ascii;
          if (ch === " ") continue;
          fx.globalAlpha = k * fadeAt(facadeLeft + x + cell / 2, facadeTop + y + cell / 2) * (dense ? ALPHA[tile.kind] : tile.kind === "colL" || tile.kind === "colR" ? 0.9 : 0.6);
          fx.fillStyle = "#17181b";
          fx.fillText(ch, x + cell / 2, y + cell / 2 + 0.5);
          continue;
        }
        fx.globalAlpha = k;
        fx.fillStyle = FILL[tile.kind];
        fx.fillRect(x + inset, y + inset, side, side);
        fx.fillStyle = tile.fixed ? "#ffffff" : tile.kind === "win" ? "rgba(29,91,216,0.45)" : "rgba(255,255,255,0.62)";
        fx.fillText(tile.glyph, x + cell / 2, y + cell / 2 + 0.5);
      }
      fx.globalAlpha = 1;
    };

    /** Leans the facade back on the Y–Z plane, as if seen from the street; it rises into place once. */
    const setTilt = (t: number) => {
      const rise = still ? 0 : Math.max(0, 1 - t / 1400);
      const ease = rise * rise * (3 - 2 * rise);
      const angle = 8;
      if (flat) { tilt.style.transform = `translateY(${(ease * 24).toFixed(1)}px)`; return; }
      tilt.style.transform = `perspective(${Math.round(w * 1.1)}px) translateY(${(ease * 60).toFixed(1)}px) rotateY(${TURN}deg) rotateX(${angle.toFixed(2)}deg)`;
    };

    let raf = 0, start = 0, visible = true, lastSwap = 0, built = false;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = now - start;
      if (t - lastSwap > 140) {
        lastSwap = t;
        for (let i = 0; i < 6; i++) {
          const tile = tiles[Math.floor(Math.random() * tiles.length)]!;
          if (tile.fixed) continue;
          const g = GLYPHS[tile.kind];
          tile.glyph = g[Math.floor(Math.random() * g.length)]!;
          const a = RAMP[tile.kind];
          tile.dense = a[Math.floor(Math.random() * a.length)]!;
        }
        built = false;
      }
      if (!built) { drawFacade(t); built = t > ROWS * 26 + 600; }
      drawBg(t);
      setTilt(t);
      if (visible) raf = requestAnimationFrame(tick);
    };

    const paintStill = () => { drawBg(0); drawFacade(0); setTilt(0); };
    layout();
    const ro = new ResizeObserver(() => { layout(); built = false; if (still) paintStill(); });
    ro.observe(root);
    if (still) {
      paintStill();
      document.fonts?.ready.then(paintStill);
      return () => ro.disconnect();
    }
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    });
    io.observe(root);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [variant]);

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 overflow-hidden pointer-events-none"
      role="img"
      aria-label="The front of a Wall Street stock exchange in cobalt blue ASCII tiles, leaning back as if seen from the street, with ticker symbols rising behind it."
    >
      <canvas ref={bgRef} className="absolute inset-0 block" />
      {/* The facade sits behind the hero text, toned down so the copy reads on top of it. */}
      <div className={`absolute inset-0 ${variant === "ascii" || variant === "asciiDense" ? "opacity-[0.55]" : variant === "pixels" ? "opacity-[0.85]" : "opacity-[0.28]"}`}>
        <div ref={tiltRef} className="absolute [transform-origin:50%_0%] will-change-transform">
          <canvas ref={fgRef} className="block" />
        </div>
      </div>
    </div>
  );
}
