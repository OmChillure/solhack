import { useId, useState } from "react";
import { FAQ } from "./content";
import { Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

/** "Your questions answered": one answer open at a time; the first starts open. */
export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();

  return (
    <Frame id="faq" label="FAQ" edge="border-[#e2e2e2]">
      <div className="flex items-start justify-between gap-10 py-[100px] px-[30px] tablet:py-20 phone:flex-col phone:gap-12 phone:py-[60px] phone:px-5">
        <Reveal y={24} className="flex flex-col items-start gap-4 max-w-[388px]">
          <Heading
            lead={FAQ.lead}
            rest={FAQ.rest}
            className="text-[56px] leading-[60px] tracking-[-3px] tablet:text-[38px] tablet:leading-[48px] phone:text-[36px] phone:leading-[42px]"
          />
          <p className={cx(body, "m-0")}>{FAQ.intro}</p>
        </Reveal>

        <Reveal y={24} delay={0.1} as="ul" className="m-0 p-0 list-none flex flex-col gap-3.5 w-full max-w-[660px]">
          {FAQ.items.map((item, i) => {
            const on = open === i;
            return (
              <li key={item.q} className="relative p-6 bg-white border border-hair tablet:p-[18px] phone:p-4">
                <h3 className="m-0">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={`${id}-${i}`}
                    onClick={() => setOpen(on ? null : i)}
                    className="flex w-full items-start gap-6 p-0 border-0 bg-transparent text-left cursor-pointer after:absolute after:inset-0 after:content-['']"
                  >
                    <span className="flex-1 font-display text-[18px] leading-[1.3] max-[599px]:text-[16px] font-normal uppercase text-ink">{item.q}</span>
                    <PlusMinus open={on} />
                  </button>
                </h3>
                <div id={`${id}-${i}`} hidden={!on} className="mt-4 max-w-[640px] animate-[landing-fade_0.35s_ease_both] motion-reduce:animate-none">
                  <p className={cx(body, "m-0")}>{item.a}</p>
                </div>
              </li>
            );
          })}
        </Reveal>
      </div>
    </Frame>
  );
}

/** Plus that turns into a minus: the cross bar lies flat, the upright one shrinks away. */
function PlusMinus({ open }: { open: boolean }) {
  const bar = "absolute left-0.5 top-[11px] w-5 h-0.5 rounded-[2px] bg-black transition-[transform,opacity] duration-300 ease-out";
  return (
    <span className="relative flex-none w-6 h-6" aria-hidden="true">
      <span className={cx(bar, open ? "rotate-180" : "rotate-0")} />
      <span className={cx(bar, open ? "opacity-0 scale-0" : "rotate-90")} />
    </span>
  );
}
