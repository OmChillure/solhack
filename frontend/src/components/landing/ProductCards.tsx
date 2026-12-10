import type { CSSProperties } from "react";
import type { LandingAsset, LandingFund } from "./snapshot";
import { cx } from "./styles";

/** Small copies of the app's own cards, for the landing. Divs only: the landing template styles lists. */

const SERIES = ["#3d7bf0", "#e8792f", "#3fae7a", "#e0b23a", "#e889b0"];
const GOOD = "#1f9d55";
const BAD = "#d64545";
const card =
  "bg-white border border-hair rounded-2xl shadow-[0_14px_36px_rgba(17,17,19,0.09)] text-left [font-family:Geist,'Inter_Tight',sans-serif] text-[#111113]";

export function Change({ value, className }: { value: number | null; className?: string }) {
  if (value == null) return <span className={cx("text-[#9a9aa2]", className)}>—</span>;
  const up = value >= 0;
  return (
    <span className={cx("inline-flex items-center gap-1 tabular-nums font-medium", className)} style={{ color: up ? GOOD : BAD }}>
      <span className="text-[0.7em]">{up ? "▲" : "▼"}</span>
      {Math.abs(value).toFixed(2)}%
    </span>
  );
}

function Icon({ src, alt, size, className }: { src: string | null; alt: string; size: number; className?: string }) {
  const style: CSSProperties = { width: size, height: size };
  return src ? (
    <img src={src} alt={alt} loading="lazy" style={style} className={cx("rounded-full bg-white object-cover flex-none", className)} />
  ) : (
    <span style={style} className={cx("rounded-full bg-[#ececef] flex-none", className)} aria-hidden="true" />
  );
}

export function LogoStack({ icons, size = 22, max = 4 }: { icons: { src: string | null; alt: string }[]; size?: number; max?: number }) {
  return (
    <span className="flex items-center">
      {icons.slice(0, max).map((i, n) => (
        <Icon key={n} src={i.src} alt={i.alt} size={size} className={cx("ring-2 ring-white", n > 0 && "-ml-2")} />
      ))}
    </span>
  );
}

export function FundCardMini({ fund, className, style }: { fund: LandingFund; className?: string; style?: CSSProperties }) {
  const shown = fund.top.reduce((s, t) => s + t.weight, 0);
  const others = Math.max(0, 1 - shown);
  return (
    <div className={cx(card, "flex flex-col gap-4 w-[320px] p-5", className)} style={style} aria-label={fund.name}>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.01em]">{fund.name}</span>
          <LogoStack icons={fund.top.map((t) => ({ src: t.icon, alt: t.ticker }))} />
        </div>
        <span className="text-[13px] leading-snug text-[#6b6b74]">{fund.tagline}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            ["1 month", fund.change30d],
            ["3 months", fund.change90d],
            ["6 months", fund.change180d],
            ["1 year", fund.change365d],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[11px] text-[#8a8a93]">{label}</span>
            <Change value={v} className="text-[13px]" />
          </div>
        ))}
      </div>
      <div className="flex h-1.5 rounded-full overflow-hidden gap-[2px]" aria-hidden="true">
        {fund.top.map((t, i) => (
          <span key={t.ticker} style={{ flex: t.weight, background: SERIES[i % SERIES.length] }} />
        ))}
        {others > 0 && <span style={{ flex: others, background: "#d4d4d8" }} />}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#52525a]">
        {fund.top.map((t, i) => (
          <span key={t.ticker} className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-[2px]" style={{ background: SERIES[i % SERIES.length] }} />
            {t.ticker} <span className="text-[#8a8a93] tabular-nums">{Math.round(t.weight * 100)}%</span>
          </span>
        ))}
        {others > 0 && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-[2px] bg-[#d4d4d8]" />
            Others ({Math.max(0, fund.holdingsCount - fund.top.length)}) <span className="text-[#8a8a93] tabular-nums">{Math.round(others * 100)}%</span>
          </span>
        )}
      </div>
    </div>
  );
}

function Spark({ points, up }: { points: number[]; up: boolean }) {
  if (points.length < 2) return <div className="h-[88px]" />;
  const W = 280, H = 88;
  const lo = Math.min(...points), hi = Math.max(...points);
  const xy = points.map((p, i) => [(i / (points.length - 1)) * W, H - 6 - ((p - lo) / (hi - lo || 1)) * (H - 12)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const color = up ? GOOD : BAD;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[88px]" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={color} opacity="0.08" />
      <path d={line} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const usd = (v: number | null) =>
  v == null ? "—" : v.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TYPE: Record<string, string> = { stock: "Stock", etf: "ETF", commodity: "Commodity" };

export function AssetCardMini({ asset, className, style }: { asset: LandingAsset; className?: string; style?: CSSProperties }) {
  const up = (asset.change7d ?? asset.change24h ?? 0) >= 0;
  return (
    <div className={cx(card, "flex flex-col gap-3 w-[320px] p-5", className)} style={style} aria-label={asset.name}>
      <div className="flex items-center gap-3">
        <Icon src={asset.image} alt="" size={36} />
        <div className="flex flex-col min-w-0">
          <span className="text-[16px] font-semibold truncate">{asset.name}</span>
          <span className="flex items-center gap-1.5 text-[12px] text-[#6b6b74]">
            {asset.symbol}
            <span className="px-1.5 py-px rounded-full bg-[#f1f1f4] text-[11px]">{TYPE[asset.type] ?? asset.type}</span>
          </span>
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[26px] font-semibold tracking-[-0.02em] tabular-nums">{usd(asset.price)}</span>
        <Change value={asset.change24h} className="text-[13px]" />
        <span className="text-[11px] text-[#8a8a93]">24H</span>
      </div>
      <Spark points={asset.spark} up={up} />
      <div className="flex items-center justify-between text-[12px] text-[#6b6b74]">
        <span>Last 7 days</span>
        <Change value={asset.change7d} className="text-[12px]" />
      </div>
    </div>
  );
}

/** Stock logos piled on top of each other; each one lifts on hover, shows its name and opens its page. */
export function LogoPile({ stocks, size = 44, label, href }: { stocks: { id: string; name: string; icon: string }[]; size?: number; label: string; href: (id: string) => string }) {
  return (
    <div className="flex items-center" role="list" aria-label={label}>
      {stocks.map((s, n) => (
        <a
          key={s.id}
          role="listitem"
          href={href(s.id)}
          aria-label={s.name}
          className={cx(
            "group relative rounded-full no-underline transition-transform duration-200 ease-out hover:z-10 hover:-translate-y-1.5 hover:scale-110 focus-visible:z-10 focus-visible:-translate-y-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111113]",
            n > 0 && "-ml-3",
          )}
        >
          <Icon src={s.icon} alt="" size={size} className="ring-[3px] ring-[#fafafb] shadow-[0_2px_6px_rgba(17,17,19,0.12)]" />
          <span className="pointer-events-none absolute left-1/2 bottom-full mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#111113] px-2 py-1 font-text text-[12px] leading-none text-white opacity-0 translate-y-1 transition-[opacity,transform] duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0">
            {s.name}
          </span>
        </a>
      ))}
    </div>
  );
}
