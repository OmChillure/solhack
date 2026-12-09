import { useEffect, useRef } from 'react'
import { FUNDS_URL, STOCKS_URL } from '../../config/links'
import { startGlyphRain } from './glyphRain'

/** The closing call to action above the footer: heading and two buttons over falling glyphs. */
export default function ClosingCta() {
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!canvas.current || !section.current || !content.current) return
    return startGlyphRain(canvas.current, section.current, content.current)
  }, [])

  return (
    // Sits between the page's vertical border lines: the content column on desktop
    // (--tape-wide, set on .landing in styles/landing.css), 28px in on tablets, 20px in on phones.
    <section
      ref={section}
      className="relative h-[392px] w-[var(--tape-wide)] mx-auto border-x border-[#e2e2e2] max-[1439px]:w-auto max-[1439px]:mx-7 max-[809px]:mx-5 max-[809px]:h-[360px]"
      aria-labelledby="closing-cta"
    >
      <canvas ref={canvas} className="absolute inset-0 w-full h-full" aria-hidden="true" />
      <div className="absolute inset-0 flex items-center justify-center px-6">
        <div ref={content} className="flex flex-col items-center gap-8 max-[809px]:gap-6">
          <h2
            id="closing-cta"
            className="m-0 text-center [font-family:Manrope,sans-serif] text-[56px] font-medium tracking-[-1.4px] leading-[60px] text-[#6b6b74] max-[809px]:text-[44px] max-[809px]:leading-[48px] max-[599px]:text-[28px] max-[599px]:leading-[34px] max-[599px]:tracking-[-0.9px]"
          >
            <span className="text-[#111113]">Wall Street funds,</span> rebuilt onchain every day.
          </h2>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              className="inline-flex items-center h-11 px-[18px] rounded-full bg-[#111113] hover:bg-[#2a2a2e] text-white [font:500_15px/21px_Geist,sans-serif] no-underline transition-colors duration-200"
              href={FUNDS_URL}
            >
              Explore funds
            </a>
            <a
              className="inline-flex items-center h-11 px-[18px] rounded-full bg-[#f4f4f6] hover:bg-[#e9e9ed] text-[#111113] [font:500_15px/21px_Geist,sans-serif] no-underline transition-colors duration-200"
              href={STOCKS_URL}
            >
              Browse stocks
            </a>
          </div>
        </div>
      </div>
      <div
        className="absolute bottom-0 inset-x-0 h-px bg-[linear-gradient(90deg,transparent,rgba(29,91,216,0.6)_20%,rgba(29,91,216,0.6)_80%,transparent)]"
        aria-hidden="true"
      />
      <div
        className="absolute top-full inset-x-0 h-14 pointer-events-none bg-[radial-gradient(50%_100%_at_50%_0%,rgba(29,91,216,0.09),transparent)]"
        aria-hidden="true"
      />
    </section>
  )
}
