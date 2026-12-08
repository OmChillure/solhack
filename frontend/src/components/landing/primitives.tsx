import { useRef, type ElementType, type ReactNode } from "react";
import { reducedMotion, useReveal, useTint } from "./motion";
import { cx } from "./styles";

/**
 * A full-width band holding one column of the page. The column has hairlines down both
 * sides (`edge` sets their colour, and that of any border `className` adds); `lines` adds
 * hairlines across the full width, above and/or below.
 * Column width: --tape-wide on desktop, the window less 28px a side on tablets, and the
 * window less 20px a side (at most 580px) on phones.
 */
export function Frame({
  id,
  label,
  lines,
  edge = "border-hair",
  className,
  children,
}: {
  id?: string;
  label?: string;
  lines?: "top" | "bottom" | "both";
  /** colour of the column's side lines */
  edge?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={label}
      className={cx(
        "relative px-[30px] tablet:px-7 phone:px-5 border-hair",
        (lines === "top" || lines === "both") && "border-t",
        (lines === "bottom" || lines === "both") && "border-b",
      )}
    >
      <div className={cx("relative mx-auto w-full max-w-(--tape-wide) tablet:max-w-none phone:max-w-[580px] border-x", edge, className)}>
        {children}
      </div>
    </section>
  );
}

/**
 * A section heading: `lead` is dark, `rest` starts grey and darkens letter by letter as the
 * heading scrolls up the window. Size and alignment come from `className`.
 */
export function Heading({
  lead,
  rest,
  as: Tag = "h2",
  className,
}: {
  lead: string;
  rest: string;
  as?: ElementType;
  className?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useTint(ref);
  const still = reducedMotion();

  const words = `${lead} ${rest}`.split(" ");
  const darkWords = lead.split(" ").length;

  return (
    <Tag ref={ref} className={cx("m-0 font-display font-medium text-ink", className, "max-[599px]:!text-[28px] max-[599px]:!leading-[34px] max-[599px]:!tracking-[-1px]")} aria-label={`${lead} ${rest}`}>
      {words.map((word, w) => {
        const start = w / words.length;
        const step = 1 / words.length / Math.max(1, word.length);
        const dark = w < darkWords;
        return (
          <span key={w} aria-hidden="true">
            <span className="inline-block whitespace-nowrap">
              {dark || still
                ? word
                : [...word].map((ch, i) => (
                    <span key={i} data-tint={start + step * i} data-tint-end={start + step * (i + 1)} style={{ color: "#9a9ba1" }}>
                      {ch}
                    </span>
                  ))}
            </span>
            {w < words.length - 1 && " "}
          </span>
        );
      })}
    </Tag>
  );
}

/** A block that fades up from `y` px when it scrolls into view. */
export function Reveal({
  y = 24,
  delay = 0,
  as: Tag = "div",
  className,
  children,
}: {
  y?: number;
  delay?: number;
  as?: ElementType;
  className?: string;
  children: ReactNode;
}) {
  const ref = useReveal<HTMLElement>(y, delay);
  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}

/** An illustration kept as its own .svg file (imported with ?raw), drawn inline so its CSS animations run. */
export function Art({ svg, className }: { svg: string; className?: string }) {
  return <div className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Small grey label above a centred heading ("Use Cases", "Wallets"). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="m-0 text-center font-text text-[16px] leading-[1.4] tracking-[-0.01em] text-ink-2 max-[599px]:text-[14px]">{children}</p>;
}
