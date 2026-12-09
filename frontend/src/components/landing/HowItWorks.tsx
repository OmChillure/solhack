import { HOW } from "./content";
import { Frame, Heading, Reveal } from "./primitives";
import { TapeBox } from "./TapeBox";

/** How a Tape fund is built: real fund → Tape box (stocks beside their tokens) → Tape fund, over four steps. */
export function HowItWorks() {
  return (
    <Frame id="how" label="How it works" lines="bottom">
      <div className="flex flex-col gap-14 py-20 px-[30px] tablet:gap-10 tablet:py-[60px] tablet:px-5 phone:gap-8 phone:px-3">
        <Reveal y={24}>
          <Heading
            lead={HOW.lead}
            rest={HOW.rest}
            className="max-w-[760px] text-[56px] leading-[60px] tracking-[-2px] tablet:text-[38px] tablet:leading-[44px] phone:text-[36px] phone:leading-10"
          />
        </Reveal>

        <TapeBox />

        <Reveal y={24} delay={0.1} className="w-full">
          <div role="list" className="grid grid-cols-4 gap-8 tablet:grid-cols-2 tablet:gap-x-8 tablet:gap-y-8 phone:gap-x-4 phone:gap-y-6">
            {HOW.steps.map((step, i) => (
              <div role="listitem" key={step.title} className="flex flex-col gap-2 min-w-0">
                <span className="font-display text-[15px] leading-6 text-ink-4 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="m-0 font-display text-[20px] leading-6 max-[599px]:text-[16px] max-[599px]:leading-5 font-medium tracking-[-0.6px] text-ink">{step.title}</h3>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </Frame>
  );
}
