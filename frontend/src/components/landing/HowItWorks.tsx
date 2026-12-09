import drawing from "./art/how-it-works.svg?raw";
import { HOW } from "./content";
import { Art, Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

/** How a Tape fund is built: three steps beside the table drawing. (Replaces the separate Fund data section.) */
export function HowItWorks() {
  return (
    <Frame id="how" label="How it works" lines="bottom">
      <div className="flex items-center justify-between gap-[90px] py-20 px-[30px] tablet:flex-col tablet:gap-14 tablet:py-[60px] tablet:px-5 phone:items-start phone:gap-10 phone:px-3">
        <div className="flex flex-col items-start gap-[70px] max-w-[586px] tablet:max-w-none tablet:w-full tablet:gap-[42px] phone:gap-9">
          <Reveal y={24}>
            <Heading
              lead={HOW.lead}
              rest={HOW.rest}
              className="max-w-[526px] text-[56px] leading-[60px] tracking-[-2px] tablet:max-w-[320px] tablet:text-[38px] tablet:leading-[44px] phone:max-w-[300px] phone:text-[36px] phone:leading-10"
            />
          </Reveal>

          <Reveal y={24} delay={0.1} className="w-full">
            <div role="list" className="flex flex-col gap-7 phone:gap-6">
              {HOW.steps.map((step, i) => (
                <div role="listitem" key={step.title} className="flex gap-4">
                  <span className="w-8 flex-none font-display text-[15px] leading-6 text-ink-4 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <h3 className="m-0 font-display text-[20px] leading-6 max-[599px]:text-[18px] font-medium tracking-[-0.6px] text-ink">{step.title}</h3>
                    <p className={cx(body, "m-0 max-w-[440px]")}>{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>

        <Reveal y={40} delay={0.2} className="w-[512px] max-w-full h-[400px] flex-none rounded-2xl overflow-hidden phone:w-full">
          <Art svg={drawing} className="w-full h-full" />
        </Reveal>
      </div>
    </Frame>
  );
}
