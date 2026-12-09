import { STOCKS_URL } from "../../config/links";
import { STOCKS } from "./content";
import { LogoPile } from "./ProductCards";
import { PILE_STOCKS } from "./snapshot";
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
          <div className="mt-2">
            <LogoPile stocks={PILE_STOCKS} size={48} label="Open a stock in Tape" href={(id) => `${STOCKS_URL}&open=rwa:${id}`} />
          </div>
          <a
            href={STOCKS_URL}
            className="mt-4 inline-flex items-center justify-center h-11 px-[18px] rounded-[999px] bg-[#111113] hover:bg-[#2a2a2e] text-white font-text text-[15px] font-medium no-underline"
          >
            {STOCKS.cta}
          </a>
        </Reveal>

      </div>
    </Frame>
  );
}
