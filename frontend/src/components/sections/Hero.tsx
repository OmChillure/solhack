import { FUNDS_URL } from "../../config/links";
import HeroFacade from "./HeroFacade";
import HeroSymbols from "./HeroSymbols";

/** "pixels" = the second card's pixel blocks, flat and small, in the background; "asciiDense" = the first card's mixed characters; "ascii" = the dark card's ASCII facade, flat and small, in the background; "facade" = the cobalt tile facade. */
type Art = "symbols" | "symbolsPhoto" | "ascii" | "asciiDense" | "pixels" | "facade";
const DEFAULT_ART: Art = "symbolsPhoto";
/** For comparing in dev: ?hero=symbols, ?hero=symbolsPhoto, ?hero=pixels, ?hero=asciiDense, ?hero=ascii or ?hero=facade overrides the default. */
const ART: Art = (() => {
  const q = import.meta.env.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("hero") : null;
  return q === "symbols" || q === "symbolsPhoto" || q === "ascii" || q === "asciiDense" || q === "pixels" || q === "facade" ? q : DEFAULT_ART;
})();

export default function Hero() {
  return (
    <div className="relative overflow-hidden pt-24 max-[1023px]:pt-[84px] bg-[#fafafb] text-(--ink) [font-family:Geist,'Geist_Sans','Inter_Tight',sans-serif] antialiased [--ink:#111113] [--muted:#52525a] [--quiet:#6b6b74] [--line:rgba(17,17,19,0.14)]">
      {ART !== "symbols" && ART !== "symbolsPhoto" && <HeroFacade variant={ART === "facade" ? "tiles" : ART} />}
      <section
        className="relative z-10 grid grid-cols-[minmax(400px,560px)_minmax(0,1fr)] gap-x-[clamp(24px,3vw,48px)] items-stretch w-full h-auto min-h-0 pb-6 m-0 pt-0 pr-[clamp(24px,3vw,48px)] pl-[clamp(32px,4vw,72px)] overflow-visible max-[1023px]:flex max-[1023px]:flex-col max-[1023px]:h-auto max-[1023px]:pt-3 max-[1023px]:px-5 max-[1023px]:pb-10"
        id="hero"
        aria-labelledby="weir-title"
      >
        <div className="relative z-10 pt-[72px] pb-8 max-[1023px]:pt-2 max-[1023px]:pb-0 max-[1023px]:text-center max-[1023px]:bg-[radial-gradient(ellipse_70%_60%_at_50%_50%,rgba(250,250,251,0.92)_45%,rgba(250,250,251,0)_100%)]">
          <h1
            id="weir-title"
            className="max-w-[640px] m-0 max-[1023px]:mx-auto text-(--ink) [font-family:Manrope,Geist,sans-serif] text-[60px] leading-[1.05] font-medium tracking-[-0.03em] max-[1100px]:text-[46px] max-[599px]:text-[clamp(26px,8vw,32px)] max-[599px]:leading-[1.12]"
          >
            <span className="block whitespace-nowrap">Wall Street Funds</span>
            <span className="block">Onchain.</span>
          </h1>
          <p className="max-w-[476px] mt-6 mb-0 mx-0 max-[1023px]:mx-auto text-(--muted) text-[18px] font-normal tracking-[-0.02em] leading-[28px] max-[599px]:text-[16px] max-[599px]:leading-[24px]">
            Trade what the big funds hold, from BlackRock and ARK to the S&P 500's top 50.
          </p>
          <div className="flex items-center gap-6 mt-8 max-[1023px]:justify-center">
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
          {/* The facade versions are drawn into this slot, under the buttons. */}
          {ART !== "symbols" && ART !== "symbolsPhoto" && <div data-hero-art className="mt-12 h-[228px]" aria-hidden="true" />}
        </div>
        {ART === "symbols" || ART === "symbolsPhoto" ? (
          // The full drawn facade (or the full-height NYSE photo), in symbols, in the right half beside the copy.
          <div className="min-w-0 self-start pt-0 -mt-6 -ml-[clamp(0px,3vw,48px)] max-[1023px]:ml-0 max-[1023px]:absolute max-[1023px]:inset-x-0 max-[1023px]:top-0 max-[1023px]:mt-0 max-[1023px]:pt-0 max-[1023px]:opacity-60 max-[1023px]:pointer-events-none max-[1023px]:z-0" aria-hidden="true">
            <div className={`w-full mx-auto ${ART === "symbols" ? "aspect-[48/38] max-w-[560px] max-[1023px]:max-w-[420px]" : "aspect-[6/5] max-h-[min(780px,calc(100svh-150px))] max-[1023px]:max-h-none max-[1023px]:aspect-[726/824] max-[1023px]:max-w-[420px]"}`}>
              <HeroSymbols source={ART === "symbols" ? "facade" : "photo"} />
            </div>
          </div>
        ) : (
          <div className="min-w-0 max-[1023px]:hidden" aria-hidden="true" />
        )}
      </section>
    </div>
  );
}
