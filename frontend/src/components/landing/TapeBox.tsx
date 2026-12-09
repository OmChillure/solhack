import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TapeMark } from "../TapeMark";
import { useFunds } from "./live";
import { reducedMotion, useInView } from "./motion";
import { cx } from "./styles";

/** Solana's official icon, as CoinGecko serves it (same source as the stock token icons). */
const SOLANA_ICON = "https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756";

/**
 * How it works in one picture: spokes run from the real fund (left) to three of its stocks, each
 * stock points to its token on Solana, and spokes run from the tokens into the Tape fund (right).
 * Laid out on a fixed 1100 × 300 stage and scaled to the width it gets.
 */

const W = 1100;
const H = 300;
const INK = "#17181B";

const CARD_W = 188;
const FUND_L = 60; // left card's left edge
const TAPE_L = W - FUND_L - CARD_W; // right card's left edge
const MID_Y = 150;
const ROWS = [MID_Y - 56, MID_Y, MID_Y + 56];
const STOCK_W = 92;
const ARROW_W = 38;
const TOKEN_W = 116;
const GAP = 8;
const PAIRS_W = STOCK_W + GAP + ARROW_W + GAP + TOKEN_W;
const PAIRS_L = W / 2 - PAIRS_W / 2;
const TOKEN_R = PAIRS_L + PAIRS_W;

/** A gentle S-curve between two points, so the spokes fan out instead of meeting at hard angles. */
const spoke = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
};

function Label({ n, x, y, d, children }: { n: number; x: number; y: number; d: number; children: ReactNode }) {
  return (
    <span className="tb-in absolute -translate-x-1/2 inline-flex items-center gap-1.5 whitespace-nowrap font-text text-[13px] leading-4 text-ink-4" style={{ left: x, top: y, "--d": `${d}s` } as CSSProperties}>
      <span className="tabular-nums text-ink-3">{n}</span>
      {children}
    </span>
  );
}

const card =
  "tb-in absolute -translate-y-1/2 flex flex-col items-start gap-1.5 p-3.5 rounded-xl bg-white border shadow-[0_8px_24px_rgba(17,17,19,0.08)] [font-family:Geist,'Inter_Tight',sans-serif] text-[#111113]";

export function TapeBox({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { seen } = useInView(ref, 0.2);
  const still = reducedMotion();
  const fund = useFunds()[0]!;
  const top = fund.top.slice(0, 3);

  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1.15, el.clientWidth / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const inSpokes = ROWS.map((y) => spoke(FUND_L + CARD_W, MID_Y, PAIRS_L, y));
  const outSpokes = ROWS.map((y) => spoke(TOKEN_R, y, TAPE_L, MID_Y));

  return (
    <div ref={ref} className={cx("relative w-full", className)} style={{ height: H * scale }}>
      <div
        className={cx("tb absolute left-1/2 top-0 select-none", (seen || still) && "tb-play", still && "tb-still")}
        style={{ width: W, height: H, transform: `translateX(-50%) scale(${scale})`, transformOrigin: "top center" }}
        role="img"
        aria-label={`The real ${fund.name} fund splits into its stocks, each stock is matched to its token on Solana, and the tokens make up the Tape fund`}
      >
        <style>{`
          .tb .tb-in { opacity: 0; }
          .tb-play .tb-in { animation: tb-in .55s cubic-bezier(.2,.7,.2,1) var(--d, 0s) both; }
          .tb .tb-pk { opacity: 0; }
          .tb-play .tb-pk { animation: tb-pk 3.6s linear var(--d, 0s) infinite; }
          .tb-still .tb-in { animation: none; opacity: 1; }
          .tb-still .tb-pk { display: none; }
          @keyframes tb-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
          @keyframes tb-pk { 0% { stroke-dashoffset: 12; opacity: 1; } 40% { stroke-dashoffset: -88; opacity: 1; } 41%, 100% { stroke-dashoffset: -88; opacity: 0; } }
        `}</style>

        {/* The spokes, with a dot running along each. */}
        <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <g fill="none" strokeLinecap="round">
            {[...inSpokes, ...outSpokes].map((d, i) => (
              <path key={`s${i}`} className="tb-in" d={d} stroke="#b4b5bc" style={{ "--d": `${i < 3 ? 0.35 : 1.6}s` } as CSSProperties} />
            ))}
            {inSpokes.map((d, i) => (
              <path key={`pi${i}`} className="tb-pk" d={d} stroke={INK} strokeWidth="2.2" pathLength="100" strokeDasharray="12 88" style={{ "--d": `${1 + i * 0.15}s` } as CSSProperties} />
            ))}
            {outSpokes.map((d, i) => (
              <path key={`po${i}`} className="tb-pk" d={d} stroke={INK} strokeWidth="2.2" pathLength="100" strokeDasharray="12 88" style={{ "--d": `${2.4 + i * 0.15}s` } as CSSProperties} />
            ))}
            <circle className="tb-in" cx={FUND_L + CARD_W} cy={MID_Y} r="4" fill={INK} style={{ "--d": "0.35s" } as CSSProperties} />
            <circle className="tb-in" cx={TAPE_L} cy={MID_Y} r="4" fill={INK} style={{ "--d": "1.6s" } as CSSProperties} />
          </g>
        </svg>

        {/* 1: the real fund */}
        <div className={cx(card, "border-hair")} style={{ left: FUND_L, top: MID_Y, width: CARD_W, "--d": "0s" } as CSSProperties}>
          <img src="/logos/ishares.svg" alt="iShares" className="h-4 w-auto" />
          <span className="text-[15px] leading-5 font-semibold">{fund.name}</span>
          <span className="text-[12px] text-[#8a8a93]">The real fund, {fund.holdingsCount} stocks</span>
        </div>
        <Label n={1} x={FUND_L + CARD_W / 2} y={MID_Y + 62} d={0}>The real fund</Label>

        {/* 2 and 3: three stocks beside their tokens on Solana */}
        <div className="tb-in absolute flex justify-between font-text text-[12px] leading-4 text-ink-4" style={{ left: PAIRS_L, width: PAIRS_W, top: ROWS[0]! - 46, "--d": "0.5s" } as CSSProperties}>
          <span><span className="tabular-nums text-ink-3">2</span> Its stocks</span>
          <span className="inline-flex items-center gap-1">
            <span className="tabular-nums text-ink-3">3</span> Tokens on
            <img src={SOLANA_ICON} alt="" className="w-3 h-3 rounded-full" />
            Solana
          </span>
        </div>
        {top.map((t, i) => (
          <div
            key={t.ticker}
            className="tb-in absolute flex items-center -translate-y-1/2"
            style={{ left: PAIRS_L, width: PAIRS_W, top: ROWS[i], gap: GAP, "--d": `${0.7 + i * 0.25}s` } as CSSProperties}
          >
            <span className="flex items-center justify-center gap-1 h-8 rounded-md bg-white border border-hair [font-family:'Geist_Mono',ui-monospace,monospace] text-[12px] text-ink-2" style={{ width: STOCK_W }}>
              {t.ticker}
              <span className="text-ink-4 tabular-nums">{Math.round(t.weight * 100)}%</span>
            </span>
            <svg width={ARROW_W} height="8" viewBox={`0 0 ${ARROW_W} 8`} aria-hidden="true" className="flex-none">
              <path d={`M1 4H${ARROW_W - 3}M${ARROW_W - 7} 1L${ARROW_W - 3} 4L${ARROW_W - 7} 7`} fill="none" stroke="#9a9ba1" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="flex items-center gap-1.5 h-8 pl-1 pr-2.5 rounded-full bg-white border border-hair [font-family:'Geist_Mono',ui-monospace,monospace] text-[12px] text-ink-2" style={{ width: TOKEN_W }}>
              {t.icon ? <img src={t.icon} alt="" className="w-6 h-6 rounded-full" /> : <span className="w-6 h-6 rounded-full bg-[#ececef]" />}
              {t.symbol}
            </span>
          </div>
        ))}

        {/* 4: the Tape fund */}
        <div className={cx(card, "border-[#17181B]")} style={{ left: TAPE_L, top: MID_Y, width: CARD_W, "--d": "2.1s" } as CSSProperties}>
          <span className="inline-flex items-center gap-[0.24em] font-wordmark text-[17px] leading-none font-extrabold tracking-[-0.03em] [font-synthesis:none] text-[#0a0a0b]">
            <TapeMark />
            tape.
          </span>
          <span className="text-[15px] leading-5 font-semibold">{fund.name}</span>
          <span className="text-[12px] text-[#8a8a93]">Rebuilt from tokens</span>
        </div>
        <Label n={4} x={TAPE_L + CARD_W / 2} y={MID_Y + 62} d={2.1}>
          The
          <span className="inline-flex items-center gap-[0.2em] font-wordmark font-extrabold tracking-[-0.03em] [font-synthesis:none] text-ink-2">
            <TapeMark color="currentColor" />
            tape.
          </span>
          fund
        </Label>
      </div>
    </div>
  );
}
