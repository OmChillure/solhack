import { useEffect, useMemo, useRef, useState } from "react";
import drawing from "./art/wallets.svg?raw";
import { useFunds } from "./live";
import { Art } from "./primitives";
import { LogoStack } from "./ProductCards";
import type { LandingFund } from "./snapshot";
import { cx } from "./styles";
import { useWipeIn } from "./Wallets";

/**
 * How it works, on the isometric cube drawing: a fund's stocks (left cubes) run through Tape
 * (the glass cube), come out as their tokens on Solana (right cubes), and join up again as the
 * rebuilt fund (the card on the far right, added to the original drawing).
 */

// The original drawing is 1110 × 505; it is widened to make room for the last step.
const VB_W = 1400;
const VB_H = 505;
const LAYER_W = 1240;

// Each cube face holds its picture in a 34-unit square at (13.6, 13.5) of the face's own space.
const SLOT = { x: 13.6, y: 13.5, s: 34 };

// Face anchors as they appear in the drawing's markup: left cubes, right cubes, the glass cube.
const LEFT = ["57.5 371.3882", "136.5 303.3882", "221.5 243.3882"];
const RIGHT = ["866.5 237.3882", "946.5 167.3882", "1032.5 99.3882"];
const CORE = ["0.866 -0.5 0 1 522 211.3882", "0.866 0.5 0 1 468.5 181"];

/** Swaps the inner picture group of the face at `matrix(...)` for `inner`. */
function swapFace(svg: string, matrix: string, inner: string) {
  const head = `<g transform="matrix(${matrix})">`;
  const start = svg.indexOf(head);
  if (start < 0) return svg;
  let i = start + head.length;
  let depth = 1;
  const tag = /<(\/?)g\b[^>]*?(\/?)>/g;
  tag.lastIndex = i;
  for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
    if (m[2]) continue;
    depth += m[1] ? -1 : 1;
    if (depth === 0) {
      i = m.index + m[0].length;
      break;
    }
  }
  return svg.slice(0, start) + head + inner + "</g>" + svg.slice(i);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const ticker = (t: LandingFund["top"][number]) =>
  `<text x="${SLOT.x + SLOT.s / 2}" y="${SLOT.y + 17}" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="12" font-weight="600" fill="#17181B">${esc(t.ticker)}</text>` +
  `<text x="${SLOT.x + SLOT.s / 2}" y="${SLOT.y + 29}" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="8.5" fill="#8a8a93">${Math.round(t.weight * 100)}%</text>`;

const token = (t: LandingFund["top"][number], i: number) => {
  const r = SLOT.s / 2;
  const cx = SLOT.x + r;
  const cy = SLOT.y + r;
  return t.icon
    ? `<clipPath id="tb-tk-${i}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><image href="${esc(t.icon)}" x="${SLOT.x}" y="${SLOT.y}" width="${SLOT.s}" height="${SLOT.s}" clip-path="url(#tb-tk-${i})" preserveAspectRatio="xMidYMid slice"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ececef"/>`;
};

// Tape's mark (see TapeMark.tsx), in white on the glass cube's dark core.
const MARK_S = SLOT.s / 74.5;
const mark = `<g transform="translate(${SLOT.x} ${SLOT.y + 1.5}) scale(${MARK_S}) translate(-10.25 -15.25)" fill="none" stroke="#fff" stroke-width="8.5" stroke-linecap="round"><circle cx="50" cy="50" r="9"/><path d="M28.79 71.21 A30 30 0 0 0 80 50 A30 30 0 0 0 50 20 A30 30 0 0 0 20 50 L20 60 Q20 66 15 71.5"/></g>`;

// The new last step: each token cube's right side runs to one junction, then into the fund card.
const JUNCTION = { x: 1150, y: 262 };
const CARD_LEFT = 1190;
const FEEDS = [
  [918.5, 236],
  [999, 166],
  [1085, 98],
];
const lastStep =
  `<g class="tb-last" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
  FEEDS.map(([x, y]) => `<path d="M${x} ${y} L${JUNCTION.x} ${JUNCTION.y}" stroke="#6c6d73"/>`).join("") +
  `<path d="M${JUNCTION.x} ${JUNCTION.y} L${CARD_LEFT} ${JUNCTION.y}" stroke="#6c6d73"/>` +
  FEEDS.map(
    ([x, y], i) =>
      `<path class="tb-pk tb-pk-${i}" d="M${x} ${y} L${JUNCTION.x} ${JUNCTION.y} L${CARD_LEFT} ${JUNCTION.y}" stroke="#17181B" stroke-width="2.2" pathLength="100" stroke-dasharray="10 90"/>`,
  ).join("") +
  `<circle cx="${JUNCTION.x}" cy="${JUNCTION.y}" r="5" fill="#17181B"/>` +
  `</g>` +
  `<style>.tb-pk{stroke-dashoffset:10;opacity:0}.ai-run .tb-pk{animation:tb-pk 5.6s linear infinite}.ai-run .tb-pk-1{animation-delay:.25s}.ai-run .tb-pk-2{animation-delay:.5s}@keyframes tb-pk{0%,48%{stroke-dashoffset:10;opacity:0}50%{opacity:1}78%{stroke-dashoffset:-90;opacity:1}80%,100%{stroke-dashoffset:-90;opacity:0}}</style>`;

function build(top: LandingFund["top"]) {
  let svg = drawing
    .replace('viewBox="0 0 1110 505"', `viewBox="0 0 ${VB_W} ${VB_H}"`)
    .replace("aspect-ratio:1110/505", `aspect-ratio:${VB_W}/${VB_H}`);
  LEFT.forEach((at, i) => (svg = top[i] ? swapFace(svg, `0.866 -0.5 0 1 ${at}`, ticker(top[i]!)) : svg));
  RIGHT.forEach((at, i) => (svg = top[i] ? swapFace(svg, `0.866 -0.5 0 1 ${at}`, token(top[i]!, i)) : svg));
  CORE.forEach((m) => (svg = swapFace(svg, m, mark)));
  return svg.replace(/<\/svg>\s*$/, `${lastStep}</svg>`);
}

const pct = (x: number, y: number) => ({ left: `${(x / VB_W) * 100}%`, top: `${(y / VB_H) * 100}%` });

function Label({ n, x, y, children }: { n: number; x: number; y: number; children: string }) {
  return (
    <span className="absolute -translate-x-1/2 whitespace-nowrap font-text text-[12px] leading-4 text-ink-4" style={pct(x, y)}>
      <span className="tabular-nums text-ink-3">{n}</span> {children}
    </span>
  );
}

export function TapeBuild({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useWipeIn(ref);
  const fund = useFunds()[0]!;
  const top = fund.top.slice(0, 3);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / LAYER_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const svg = useMemo(() => build(top), [top.map((t) => t.icon).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={ref}
      className={cx("relative w-full aspect-[1400/505] overflow-hidden", className)}
      role="img"
      aria-label={`${fund.name}: its stocks go through Tape, come out as tokens on Solana, and are put back together as one fund`}
    >
      <Art svg={svg} className="ai-root w-full" />

      {/* Labels and the fund card, laid out at 1240px wide and scaled with the drawing. */}
      <div className="absolute left-0 top-0 origin-top-left pointer-events-none" style={{ width: LAYER_W, height: (LAYER_W * VB_H) / VB_W, transform: `scale(${scale})` }}>

      <Label n={1} x={140} y={150}>The fund's stocks</Label>
      <Label n={2} x={521} y={440}>Matched by Tape</Label>
      <Label n={3} x={985} y={340}>Tokens on Solana</Label>

      {/* 4: the fund, rebuilt from the tokens */}
      <div className="absolute -translate-y-1/2" style={pct(CARD_LEFT, JUNCTION.y)}>
        <div className="flex flex-col items-start gap-1.5 p-3 rounded-xl bg-white border border-[#17181B] shadow-[0_8px_24px_rgba(17,17,19,0.1)] [font-family:Geist,'Inter_Tight',sans-serif] text-[#111113]">
          <LogoStack icons={fund.top.map((t) => ({ src: t.icon, alt: t.symbol }))} size={20} max={5} />
          <span className="text-[14px] leading-4 font-semibold whitespace-nowrap">{fund.name}</span>
          <span className="text-[11px] text-[#8a8a93] whitespace-nowrap">Rebuilt on Tape</span>
        </div>
      </div>
      <span className="absolute -translate-x-1/2 whitespace-nowrap font-text text-[12px] leading-4 text-ink-4" style={pct(1290, 340)}>
        <span className="tabular-nums text-ink-3">4</span> One fund again
      </span>
      </div>
    </div>
  );
}
