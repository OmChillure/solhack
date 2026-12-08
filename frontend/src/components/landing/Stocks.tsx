import { STOCKS_URL } from "../../config/links";
import { STOCKS } from "./content";
import { Eyebrow, Frame, Heading, Reveal } from "./primitives";
import { body, cx } from "./styles";

/** "Rather pick your own stocks?": the single-stock side of Tape, under the funds. */
export function Stocks() {
  return (
    <Frame id="stocks" label="Single stocks" lines="bottom">
      <div className="flex items-start justify-between gap-[90px] py-20 px-[30px] tablet:flex-col tablet:gap-12 tablet:py-[60px] tablet:px-5 phone:gap-10 phone:px-3">
        <Reveal y={24} className="flex flex-col items-start gap-5 max-w-[560px] tablet:max-w-none">
          <Eyebrow>{STOCKS.eyebrow}</Eyebrow>
          <Heading
            lead={STOCKS.lead}
            rest={STOCKS.rest}
            className="max-w-[520px] text-[56px] leading-[60px] tracking-[-2px] tablet:text-[38px] tablet:leading-[44px] phone:text-[36px] phone:leading-10"
          />
          <p className={cx(body, "m-0")}>{STOCKS.intro}</p>
          <ul className="m-0 mt-2 p-0 flex flex-wrap gap-2 list-none" aria-label="Some of the stocks on Tape">
            {STOCKS.tickers.map((t) => (
              <li key={t} className="px-2.5 py-1 rounded-[4px] border border-hair bg-white [font-family:'Geist_Mono',ui-monospace,monospace] text-[12px] leading-4 tracking-[0.02em] text-ink-2">
                {t}
              </li>
            ))}
          </ul>
          <a
            href={STOCKS_URL}
            className="mt-4 inline-flex items-center justify-center h-11 px-[18px] rounded-[999px] bg-[#111113] hover:bg-[#2a2a2e] text-white font-text text-[15px] font-medium no-underline"
          >
            {STOCKS.cta}
          </a>
        </Reveal>

        <Reveal y={24} delay={0.1} className="grid flex-1 grid-cols-2 gap-3.5 w-full max-w-[620px] tablet:max-w-none phone:grid-cols-1">
          {STOCKS.points.map((p) => (
            <div key={p.title} className="flex flex-col gap-3 py-6 px-6 rounded-[4px] bg-white border border-hair">
              <h3 className="m-0 font-display text-[20px] leading-6 max-[599px]:text-[18px] font-medium tracking-[-0.6px] text-ink">{p.title}</h3>
              <p className={cx(body, "m-0")}>{p.text}</p>
            </div>
          ))}
        </Reveal>
      </div>
    </Frame>
  );
}
