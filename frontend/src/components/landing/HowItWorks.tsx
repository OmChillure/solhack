import drawing from "./art/how-it-works.svg?raw";
import { HOW } from "./content";
import { Art, Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

/** "One table every issuer and chain": the pitch, four feature cards and the table drawing. */
export function HowItWorks() {
  return (
    <Frame id="how" label="How it works" lines="bottom">
      <div className="flex items-center justify-between gap-[90px] py-20 px-[30px] tablet:flex-col tablet:gap-14 tablet:py-[60px] tablet:px-5 phone:items-start phone:gap-10 phone:px-3">
        <div className="flex flex-col items-start gap-[70px] max-w-[586px] tablet:max-w-none tablet:w-full tablet:gap-[42px] phone:gap-9">
          <Reveal y={24} className="flex flex-col items-start gap-5 tablet:gap-4">
            <Heading
              lead={HOW.lead}
              rest={HOW.rest}
              className="max-w-[526px] text-[56px] leading-[60px] tracking-[-2px] tablet:max-w-[320px] tablet:text-[38px] tablet:leading-[44px] phone:max-w-[300px] phone:text-[36px] phone:leading-10"
            />
            <p className={cx(body, "m-0 max-w-[586px]")}>{HOW.intro}</p>
          </Reveal>

          <Reveal y={24} delay={0.1} className="grid w-full grid-cols-2 gap-x-2.5 gap-y-4 phone:grid-cols-1 phone:gap-y-3">
            {HOW.cards.map((card, i) => {
              const active = i === 0;
              return (
                <div key={card.title} className={cx("flex flex-col gap-[18px] py-3.5 px-[18px] rounded-[4px]", active && "bg-white", HOW.cards.length % 2 === 1 && i === HOW.cards.length - 1 && "col-span-2 phone:col-span-1")}>
                  <h3 className={cx("m-0 font-display text-[20px] leading-6 max-[599px]:text-[18px] font-medium tracking-[-0.6px]", active ? "text-ink" : "text-ink-4")}>
                    {card.title}
                  </h3>
                  <p className={cx(body, "m-0 max-w-[252px]", !active && "text-ink-4")}>{card.text}</p>
                </div>
              );
            })}
          </Reveal>
        </div>

        <Reveal y={40} delay={0.2} className="w-[512px] max-w-full h-[400px] flex-none rounded-2xl overflow-hidden phone:w-full">
          <Art svg={drawing} className="w-full h-full" />
        </Reveal>
      </div>
    </Frame>
  );
}
