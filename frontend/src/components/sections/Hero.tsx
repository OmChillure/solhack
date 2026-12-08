import { FUNDS_URL } from "../../config/links";
import HeroMap from "./HeroMap";

export default function Hero() {
  return (
    <div className="relative pt-24 max-[1023px]:pt-[84px] bg-[#fafafb] text-(--ink) [font-family:Geist,'Geist_Sans','Inter_Tight',sans-serif] antialiased [--ink:#111113] [--muted:#52525a] [--quiet:#6b6b74] [--line:rgba(17,17,19,0.14)]">
      <section
        className="grid grid-cols-[minmax(420px,520px)_minmax(0,1fr)] gap-x-[clamp(48px,5vw,88px)] items-stretch w-full h-[732px] min-h-0 m-0 pt-0 pb-0 pr-[clamp(24px,3vw,48px)] pl-[clamp(32px,4vw,72px)] overflow-visible max-[1023px]:flex max-[1023px]:flex-col max-[1023px]:h-auto max-[1023px]:pt-3 max-[1023px]:px-5 max-[1023px]:pb-2"
        id="hero"
        aria-labelledby="weir-title"
      >
        <div className="pt-[72px] pb-8 max-[1023px]:pt-2 max-[1023px]:pb-0">
          <h1
            id="weir-title"
            className="max-w-[520px] m-0 text-(--ink) [font-family:Manrope,Geist,sans-serif] text-[72px] leading-[72px] font-medium tracking-[-0.03em] max-[1100px]:text-[56px] max-[1100px]:leading-[56px] max-[599px]:text-[44px] max-[599px]:leading-[46px]"
          >
            <span className="block">Wall Street</span>
            <span className="block">funds on-chain.</span>
          </h1>
          <p className="max-w-[476px] mt-6 mb-0 mx-0 text-(--muted) text-[18px] font-normal tracking-[-0.02em] leading-[28px] max-[599px]:text-[16px] max-[599px]:leading-[24px]">
            Tape rebuilds funds like the S&P 500, ARK Innovation and BlackRock’s Factor Rotation from tokenized stocks on Solana, every trading day. Follow the portfolios Wall Street runs, straight from your own wallet.
          </p>
          <div className="flex items-center gap-6 mt-8">
            <a
              className="inline-flex items-center justify-center h-11 px-[18px] rounded-[999px] bg-[#111113] hover:bg-[#2a2a2e] text-white [font:500_15px/21px_Geist,'Geist_Sans',sans-serif] no-underline"
              href={FUNDS_URL}
            >
              Explore funds
            </a>
            <a
              className="inline-flex items-center gap-2 text-[#1d5bd8] hover:text-[#184aaf] text-[16px] font-medium tracking-[-0.02em] leading-[22px] no-underline"
              href="#how"
            >
              How it works
              <svg className="w-4 h-4" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 8h9M8.5 4.5 12.5 8 8.5 11.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
          <div className="grid grid-cols-[max-content_max-content] gap-x-7 gap-y-5 mt-[54px] max-[599px]:gap-x-[18px] [&_p]:flex [&_p]:items-center [&_p]:gap-2 [&_p]:m-0 [&_p]:text-(--quiet) [&_p]:text-[14px] [&_p]:tracking-normal [&_p]:leading-[20px] [&_p]:max-w-[476px] max-[599px]:[&_p]:text-[16px] max-[599px]:[&_p]:leading-[24px]">
            <p>10 funds, rebuilt daily</p>
            <p>Real fund holdings</p>
            <p>Non-custodial</p>
            <p>Single stocks too</p>
          </div>
        </div>
        <div className="relative min-w-0 h-full overflow-hidden max-[1023px]:h-[560px] max-[1023px]:mt-2 max-[599px]:h-[480px]">
          <HeroMap />
        </div>
      </section>
    </div>
  );
}
