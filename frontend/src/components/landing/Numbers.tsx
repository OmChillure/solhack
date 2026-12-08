import { useRef } from "react";
import { NUMBERS } from "./content";
import { useCountUp } from "./motion";
import { Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

/** "Built on live market data": four figures that count up when they scroll into view. */
export function Numbers() {
  return (
    <Frame id="numbers" label="In numbers" className="border-b">
      <div className="py-20 tablet:py-[60px]">
        <Heading
          lead={NUMBERS.lead}
          rest={NUMBERS.rest}
          className="text-center text-[56px] leading-[60px] tracking-[-2px] tablet:text-[38px] tablet:leading-[48px] phone:text-[26px] phone:leading-[48px]"
        />
      </div>
      <dl className="m-0 grid grid-cols-3 gap-0 border-t border-hair phone:grid-cols-1">
        {NUMBERS.stats.map((s, i) => (
          <Stat key={s.label} {...s} delay={i * 0.1} />
        ))}
      </dl>
    </Frame>
  );
}

function Stat({ value, label, delay }: { value: number; label: string; delay: number }) {
  const ref = useRef<HTMLElement>(null);
  const shown = useCountUp(ref, value);
  return (
    <Reveal
      y={20}
      delay={delay}
      className="flex flex-col-reverse items-center justify-center gap-2.5 py-[52px] px-[60px] border-r border-hair last:border-r-0 tablet:[&:nth-child(2n)]:border-r-0 tablet:[&:nth-child(-n+2)]:border-b phone:border-r-0 phone:[&:not(:last-child)]:border-b"
    >
      <dt className={cx(body, "text-center")}>{label}</dt>
      <dd ref={ref} className="m-0 font-display text-[48px] leading-none max-[599px]:text-[36px] font-bold text-ink tabular-nums" aria-label={String(value)}>
        {shown}
      </dd>
    </Reveal>
  );
}
