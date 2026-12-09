import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useFunds } from "./live";
import { reducedMotion, useInView } from "./motion";
import { LogoStack } from "./ProductCards";
import { cx } from "./styles";

/** Solana's official icon, as CoinGecko serves it (same source as the stock token icons). */
const SOLANA_ICON = "https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756";

// Drawn on a fixed 580 × 360 stage (coordinates in % of it) and scaled down to fit narrow screens.
const W = 580;
const H = 360;
const MID = 44; // the funnel's centre line, % of height
const MOUTH = { x: 26, half: 38 };
const TIP = { x: 76, half: 8 };
const SPOUT = 81;
const FUND_X = 11;
const OUT_X = 90;
const STOCK = { x: 37, ys: [16, 30, 44, 58, 72] };
const TOKEN = { x: 55, ys: [26.5, 35.2, 44, 52.8, 61.5] };

const card =
  "flex flex-col items-start gap-1.5 w-[112px] p-3 rounded-xl bg-white border border-hair shadow-[0_8px_24px_rgba(17,17,19,0.08)] [font-family:Geist,'Inter_Tight',sans-serif] text-[#111113]";

const at = (x: number, y: number, d: number): CSSProperties => ({ left: `${x}%`, top: `${y}%`, "--d": `${d}s` }) as CSSProperties;

function Caption({ x, d, align = "center", children }: { x: number; d: number; align?: "left" | "center" | "right"; children: ReactNode }) {
  const shift = align === "left" ? "translateX(-56px)" : align === "right" ? "translateX(calc(-100% + 56px))" : "translateX(-50%)";
  return (
    <div className="ff-in absolute" style={{ left: `${x}%`, top: "91%", "--d": `${d}s` } as CSSProperties}>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-text text-[12px] leading-4 text-ink-4" style={{ transform: shift }}>
        {children}
      </span>
    </div>
  );
}

const Num = ({ n }: { n: number }) => <span className="tabular-nums text-ink-3">{n}</span>;

/**
 * How it works, as a funnel lying on its side: the real fund on the left splits into its stocks
 * across the funnel's wide mouth, each stock narrows to its token on Solana, and the fund comes
 * out of the tip on the right, rebuilt. Plays once when it scrolls into view.
 */
export function FundFunnel({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { seen } = useInView(ref, 0.35);
  const still = reducedMotion();
  const fund = useFunds()[0]!;
  const top = fund.top.slice(0, 5);

  // Scale the fixed stage down to the box's width.
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const line = (x1: number, y1: number, x2: number, y2: number, d: number, key: string) => (
    <line key={key} className="ff-line" style={{ "--d": `${d}s` } as CSSProperties} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#b9c6e4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
  );

  return (
    <div ref={ref} className={cx("relative", className)} style={{ height: H * scale }}>
      <div
        className={cx("ff absolute left-0 top-0 select-none origin-top-left", (seen || still) && "ff-play", still && "ff-still")}
        style={{ width: W, height: H, transform: `scale(${scale})` }}
        role="img"
        aria-label={`${fund.name}: the fund, split into its stocks, matched to tokens on Solana and rebuilt as a Tape fund`}
      >
        <style>{`
          .ff .ff-in, .ff .ff-pop, .ff .ff-line { opacity: 0; }
          .ff .ff-pop { transform: translate(-50%, -50%); }
          .ff-play .ff-in { animation: ff-fade .5s ease-out var(--d, 0s) both; }
          .ff-play .ff-pop { animation: ff-pop .45s cubic-bezier(.2,.9,.3,1.25) var(--d, 0s) both; }
          .ff-play .ff-line { animation: ff-fade .5s ease-out var(--d, 0s) both; }
          .ff-still .ff-in, .ff-still .ff-pop, .ff-still .ff-line { animation: none; opacity: 1; }
          @keyframes ff-fade { from { opacity: 0; } to { opacity: 1; } }
          @keyframes ff-pop { from { opacity: 0; transform: translate(-50%, -50%) scale(.6); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
        `}</style>

        {/* The funnel and the connecting lines (x and y in % of the stage). */}
        <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path
            className="ff-in"
            style={{ "--d": "0.5s" } as CSSProperties}
            d={`M${MOUTH.x} ${MID - MOUTH.half} L${TIP.x} ${MID - TIP.half} L${SPOUT} ${MID - TIP.half} L${SPOUT} ${MID + TIP.half} L${TIP.x} ${MID + TIP.half} L${MOUTH.x} ${MID + MOUTH.half} Z`}
            fill="#eef2fb"
            stroke="#d5ddef"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          {STOCK.ys.map((y, i) => line(FUND_X + 10, MID, STOCK.x - 5.5, y, 0.5 + i * 0.05, `a${i}`))}
          {STOCK.ys.map((y, i) => line(STOCK.x + 5.5, y, TOKEN.x - 3, TOKEN.ys[i]!, 1.5 + i * 0.05, `b${i}`))}
          {TOKEN.ys.map((y, i) => line(TOKEN.x + 3, y, OUT_X - 10, MID, 2.6 + i * 0.05, `c${i}`))}
        </svg>

        {/* 1: the real fund */}
        <div className="ff-pop absolute" style={at(FUND_X, MID, 0.05)}>
          <div className={card}>
            <img src="/logos/ishares.svg" alt="iShares" className="h-3.5 w-auto" />
            <span className="text-[13px] leading-4 font-semibold">{fund.name}</span>
            <span className="text-[11px] text-[#8a8a93]">{fund.holdingsCount} stocks</span>
          </div>
        </div>

        {/* 2: its stocks, across the funnel's mouth */}
        {top.map((t, i) => (
          <div key={t.ticker} className="ff-pop absolute" style={at(STOCK.x, STOCK.ys[i]!, 0.9 + i * 0.08)}>
            <span className="flex items-center gap-1 h-7 px-2 rounded-md bg-white border border-hair [font-family:'Geist_Mono',ui-monospace,monospace] text-[11px] text-ink-2 whitespace-nowrap">
              {t.ticker}
              <span className="text-ink-4 tabular-nums">{Math.round(t.weight * 100)}%</span>
            </span>
          </div>
        ))}

        {/* 3: each stock's token on Solana */}
        {top.map((t, i) => (
          <div key={t.symbol} className="ff-pop absolute" style={at(TOKEN.x, TOKEN.ys[i]!, 1.9 + i * 0.08)} title={t.symbol}>
            <span className="relative block">
              {t.icon ? (
                <img src={t.icon} alt={t.symbol} className="block w-7 h-7 rounded-full bg-white ring-2 ring-[#eef2fb]" />
              ) : (
                <span className="block w-7 h-7 rounded-full bg-[#ececef]" />
              )}
              <img src={SOLANA_ICON} alt="" className="absolute -right-1 -bottom-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-[#eef2fb]" />
            </span>
          </div>
        ))}

        {/* 4: the fund, rebuilt, out of the tip */}
        <div className="ff-pop absolute" style={at(OUT_X, MID, 3.1)}>
          <div className={cx(card, "border-[#c9d6f3]")}>
            <LogoStack icons={top.map((t) => ({ src: t.icon, alt: t.symbol }))} size={20} max={5} />
            <span className="text-[13px] leading-4 font-semibold">{fund.name}</span>
            <span className="text-[11px] text-[#8a8a93]">on Tape</span>
          </div>
        </div>

        <Caption x={FUND_X} d={0} align="left"><Num n={1} />The fund</Caption>
        <Caption x={STOCK.x} d={0.7}><Num n={2} />Its stocks</Caption>
        <Caption x={TOKEN.x + 2} d={1.7}>
          <Num n={3} />
          Tokens on
          <img src={SOLANA_ICON} alt="" className="w-3.5 h-3.5 rounded-full" />
          Solana
        </Caption>
        <Caption x={OUT_X} d={2.8} align="right"><Num n={4} />Rebuilt on Tape</Caption>
      </div>
    </div>
  );
}
