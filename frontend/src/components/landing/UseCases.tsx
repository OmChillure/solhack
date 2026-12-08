import { useRef } from "react";
import art1 from "./art/use-case-1.svg?raw";
import art2 from "./art/use-case-2.svg?raw";
import art3 from "./art/use-case-3.svg?raw";
import art4 from "./art/use-case-4.svg?raw";
import art5 from "./art/use-case-5.svg?raw";
import { USE_CASES } from "./content";
import { reducedMotion, useInView } from "./motion";
import { Art, Eyebrow, Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

const ART = [art1, art2, art3, art4, art5];

/** "Find the best version of any real-world asset": two wide cards over three narrow ones. */
export function UseCases() {
  const [first, ...rest] = USE_CASES.cards.map((card, i) => ({ ...card, art: ART[i]! }));
  const wide = [first!, rest[0]!];
  const narrow = rest.slice(1);

  return (
    <Frame id="use-cases" label="Use cases" lines="both">
      <div className="flex flex-col items-center gap-24 py-20 px-[30px] tablet:gap-12 tablet:py-[60px] phone:items-stretch phone:px-3">
        <Reveal y={24} className="flex flex-col items-center gap-2.5">
          <Eyebrow>{USE_CASES.eyebrow}</Eyebrow>
          <Heading
            lead={USE_CASES.lead}
            rest={USE_CASES.rest}
            className="max-w-[801px] text-center text-[56px] leading-[60px] tracking-[-2px] tablet:text-[51px] phone:text-[28px] phone:leading-9"
          />
          <p className={cx(body, "m-0 mt-2.5 max-w-[658px] text-center")}>{USE_CASES.intro}</p>
        </Reveal>

        <div className="flex flex-col gap-3.5 w-full">
          <div className="flex gap-3.5 phone:flex-col">
            {wide.map((c, i) => (
              <Card key={c.title} {...c} delay={i * 0.1} className="px-[38px]" />
            ))}
          </div>
          <div className="flex gap-3.5 phone:flex-col">
            {narrow.map((c, i) => (
              <Card key={c.title} {...c} delay={i * 0.1} className="px-[30px] tablet:p-5 phone:py-[25px] phone:px-[30px]" />
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}

function Card({ title, text, art, delay, className }: { title: string; text: string; art: string; delay: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // the drawing loops only while at least 20% of it is on screen
  const { inView, seen } = useInView(ref, 0.2);
  const still = reducedMotion();

  return (
    <Reveal
      y={26}
      delay={delay}
      className={cx("flex-1 min-w-0 flex flex-col gap-[22px] py-[25px] rounded-[4px] bg-paper border border-hair overflow-clip", className)}
    >
      <div ref={ref} className="h-[263px] overflow-clip">
        <Art svg={art} className={cx("uc-root", !still && seen && "uc-run", !still && seen && !inView && "uc-paused")} />
      </div>
      <div className="flex flex-col gap-3.5">
        <h3 className="m-0 font-display text-[22px] leading-[1.2] max-[599px]:text-[18px] font-medium tracking-[-0.66px] text-ink">{title}</h3>
        <p className={cx(body, "m-0 max-w-[514px]")}>{text}</p>
      </div>
    </Reveal>
  );
}
