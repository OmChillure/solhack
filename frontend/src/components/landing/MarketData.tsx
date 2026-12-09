import { useState } from "react";
import flow1 from "./art/data-flow-1.svg?raw";
import flow2 from "./art/data-flow-2.svg?raw";
import flow3 from "./art/data-flow-3.svg?raw";
import flow4 from "./art/data-flow-4.svg?raw";
import flow5 from "./art/data-flow-5.svg?raw";
import { DATA } from "./content";
import { Art, Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

/** Each step's drawing: a picture plus the connector dots drawn over it. */
const DRAWINGS = [flow1, flow2, flow3, flow4, flow5].map((flow, i) => ({ src: `/landing/data-${i + 1}.svg`, flow }));

/**
 * "Market data you can check before you buy": five rows, one open at a time. The open row's
 * bar fills over 6s, then the next row opens; hovering the section pauses it, clicking a row
 * opens that one. Each row has its own drawing.
 */
export function MarketData() {
  const [active, setActive] = useState(1);
  // bumps on every change so the bar's fill animation starts over
  const [run, setRun] = useState(0);
  const open = (i: number) => {
    setActive(i);
    setRun((r) => r + 1);
  };

  return (
    <Frame id="data" label="Market data" edge="border-hair-2">
      <div className="group/data flex flex-col gap-[50px] py-20 tablet:gap-10 tablet:py-[60px] phone:gap-9">
        <Reveal y={24} className="flex flex-col items-start gap-5 px-[30px] tablet:px-5 phone:px-3">
          <Heading
            lead={DATA.lead}
            rest={DATA.rest}
            className="max-w-[896px] text-[56px] leading-[60px] tracking-[-2px] tablet:text-[38px] tablet:leading-[48px] phone:text-[28px] phone:leading-[41px] phone:tracking-[-1.8px]"
          />
          <p className={cx(body, "m-0 max-w-[686px]")}>{DATA.intro}</p>
        </Reveal>

        <div className="flex items-center justify-between pr-[45px] border-t border-hair tablet:justify-center tablet:gap-6 tablet:pr-5 phone:flex-col phone:items-stretch phone:gap-6 phone:pr-0">
          <ol className="m-0 p-0 list-none flex flex-col gap-[30px] w-[392px] flex-none pb-1 border-r border-hair phone:w-full phone:border-r-0">
            {DATA.steps.map((step, i) => {
              const on = i === active;
              return (
                <li key={step.title} className="flex flex-col gap-2">
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => open(i)}
                    className={cx(
                      "flex flex-col w-full px-[25px] pb-[26px] text-left bg-transparent border-0 cursor-pointer focus-visible:outline-[1.5px] focus-visible:outline-solid focus-visible:outline-[#111113] focus-visible:outline-offset-[-1.5px]",
                      "transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                      on ? "pt-0" : "pt-[25px]",
                    )}
                  >
                    <span
                      className={cx(
                        "font-display text-[24px] leading-[1.2] font-medium tracking-[-1px] max-[599px]:text-[18px] transition-colors duration-[400ms]",
                        on ? "text-black" : "text-ink-3",
                      )}
                    >
                      {step.title}
                    </span>
                    {/* grows from zero height; collapsed, its -16px margin cancels the gap above */}
                    <span
                      className={cx(
                        "grid grid-cols-1 transition-[grid-template-rows,margin-top,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        on ? "grid-rows-[1fr] mt-4 opacity-100" : "grid-rows-[0fr] mt-0 opacity-0",
                      )}
                    >
                      <span className={cx(body, "block min-h-0 overflow-hidden")}>{step.text}</span>
                    </span>
                  </button>
                  <span className="relative block h-px bg-hair-2 overflow-hidden" aria-hidden="true">
                    {on && (
                      <span
                        key={run}
                        className="absolute inset-0 bg-black origin-left animate-[landing-step_6s_linear_forwards] group-hover/data:[animation-play-state:paused] motion-reduce:animate-none"
                        onAnimationEnd={() => open((i + 1) % DATA.steps.length)}
                      />
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          <Reveal y={40} delay={0.3} className="relative w-full max-w-[738px] aspect-[1474/866] phone:max-w-none">
            {DRAWINGS.map((d, i) => (
              <div
                key={d.src}
                aria-hidden="true"
                className={cx(
                  "absolute inset-0 transition-[opacity,transform] duration-500 ease-out",
                  i === active ? "opacity-100 scale-100" : "opacity-0 scale-[0.98]",
                )}
              >
                <img src={d.src} alt="" className="absolute inset-0 w-full h-full object-cover" loading={i === active ? "eager" : "lazy"} />
                <Art svg={d.flow} className="absolute inset-0" />
              </div>
            ))}
          </Reveal>
        </div>
      </div>
    </Frame>
  );
}
