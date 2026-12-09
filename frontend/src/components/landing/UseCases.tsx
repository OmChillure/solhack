import type { CSSProperties } from "react";
import { FUNDS_URL } from "../../config/links";
import { USE_CASES } from "./content";
import { useFunds } from "./live";
import { Eyebrow, Frame, Heading, Reveal } from "./primitives";
import { FundCardMini } from "./ProductCards";

/** The funds, shown as the app's own fund cards fanned out like a hand of cards. */
export function UseCases() {
  const funds = useFunds().slice(0, 5);
  const mid = (funds.length - 1) / 2;

  return (
    <Frame id="use-cases" label="Funds" lines="both">
      <div className="flex flex-col items-center gap-14 py-20 px-[30px] tablet:gap-10 tablet:py-[60px] phone:items-stretch phone:px-3">
        <Reveal y={24} className="flex flex-col items-center gap-2.5">
          <Eyebrow>{USE_CASES.eyebrow}</Eyebrow>
          <Heading
            lead={USE_CASES.lead}
            rest={USE_CASES.rest}
            className="max-w-[801px] text-center text-[56px] leading-[60px] tracking-[-2px] tablet:text-[51px] phone:text-[28px] phone:leading-9"
          />
        </Reveal>

        <Reveal y={30} delay={0.1} className="w-full">
          {/* Fanned on wide screens; a swipeable row on phones. */}
          <div className="relative w-full max-w-[1100px] h-[320px] mx-auto phone:h-auto phone:flex phone:gap-3 phone:overflow-x-auto phone:snap-x phone:snap-mandatory phone:pb-4 phone:-mx-3 phone:px-3 phone:w-auto">
            {funds.map((f, i) => {
              const off = i - mid;
              const vars = {
                "--x": `calc(${off} * clamp(96px, 15vw, 200px))`,
                "--y": `${Math.abs(off) * 22}px`,
                "--r": `${off * 4.5}deg`,
                zIndex: 10 - Math.round(Math.abs(off) * 2),
              } as CSSProperties;
              return (
                <a
                  key={f.slug}
                  href={`${FUNDS_URL}&open=fund:${f.slug}`}
                  aria-label={`Open ${f.name}`}
                  className="absolute left-1/2 top-4 no-underline transition-transform duration-300 ease-out [transform:translateX(calc(-50%_+_var(--x)))_translateY(var(--y))_rotate(var(--r))] hover:!z-30 hover:[transform:translateX(calc(-50%_+_var(--x)))_translateY(calc(var(--y)_-_18px))_rotate(var(--r))] phone:static phone:flex-none phone:snap-center phone:[transform:none] phone:hover:[transform:none]"
                  style={vars}
                >
                  <FundCardMini fund={f} />
                </a>
              );
            })}
          </div>
        </Reveal>

        <a
          href={FUNDS_URL}
          className="inline-flex items-center justify-center h-11 px-[18px] rounded-[999px] bg-[#111113] hover:bg-[#2a2a2e] text-white font-text text-[15px] font-medium no-underline phone:self-center"
        >
          See all funds
        </a>
      </div>
    </Frame>
  );
}
