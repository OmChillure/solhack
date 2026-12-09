import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { cx } from '../../components/ui/styles'

export type Announcement = {
  id: string
  title: string
  sub: string
  cta: { label: string; onClick: () => void }
  /** Words that roll past on the right, one highlighted at a time. */
  words: string[]
  /** Slide background (the next slide peeks in at the right edge in this colour). */
  bg: string
  dot: string
}

const SLIDE_MS = 6500
const WORD_MS = 1600

/**
 * Banner carousel at the top of the dashboard. Slides advance on their own (paused on hover,
 * on focus, from the ring button, and for reduced motion); the next slide peeks in at the right
 * and can be clicked; swiping works on touch screens.
 */
export function Announcements({ slides }: { slides: Announcement[] }) {
  // pos runs 0..count: count is a copy of the first slide after the last, so the loop keeps moving
  // forward (and the first slide peeks in on the last); on arriving there it snaps back to 0.
  const [pos, setPos] = useState(0)
  const [snap, setSnap] = useState(false)
  const [paused, setPaused] = useState(false)
  const [hover, setHover] = useState(false)
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [cycle, setCycle] = useState(0) // restarts the progress ring
  const drag = useRef<number | null>(null)
  const count = slides.length
  const index = pos % count
  const running = !paused && !hover && !reduced && count > 1

  const go = useCallback(
    (n: number) => {
      const target = ((n % count) + count) % count
      setPos(target === 0 && n === count ? count : target)
      setCycle((c) => c + 1)
    },
    [count],
  )

  // Once the slide onto the copy has finished (700ms), jump to the real first slide unseen.
  useEffect(() => {
    if (pos !== count) return
    const t = setTimeout(() => {
      setSnap(true)
      setPos(0)
    }, 720)
    return () => clearTimeout(t)
  }, [pos, count])

  // After the snap back to the real first slide, turn the slide transition on again.
  useEffect(() => {
    if (!snap) return
    let b = 0
    const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setSnap(false))))
    return () => {
      cancelAnimationFrame(a)
      cancelAnimationFrame(b)
    }
  }, [snap])

  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => go(index + 1), SLIDE_MS)
    return () => clearTimeout(t)
  }, [running, index, cycle, go])

  return (
    <section
      className="relative min-w-0"
      aria-roledescription="carousel"
      aria-label="Announcements"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1)
        if (e.key === 'ArrowLeft') go(index - 1)
      }}
      onPointerDown={(e) => (drag.current = e.clientX)}
      onPointerUp={(e) => {
        if (drag.current == null) return
        const dx = e.clientX - drag.current
        drag.current = null
        if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1))
      }}
    >
      <div className="overflow-hidden rounded-[20px]">
        <div
          className={cx('flex gap-4 motion-reduce:transition-none', !snap && 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]')}
          style={{ transform: `translateX(calc(${-pos} * (100% - 48px + 16px)))` }}
        >
          {slides.map((s, i) => (
            <Slide
              key={s.id}
              slide={s}
              active={i === index}
              label={`${i + 1} of ${count}`}
              onPeek={i === pos + 1 ? () => go(i) : undefined}
            >
              {i === index && count > 1 && (
                <Ring key={cycle} running={running} paused={paused} onToggle={() => setPaused((p) => !p)} />
              )}
            </Slide>
          ))}
          {count > 1 && <Slide key="loop-copy" slide={slides[0]!} active={false} label="" copy onPeek={pos === count - 1 ? () => go(count) : undefined} />}
        </div>
      </div>
      {count > 1 && (
        <div className="flex justify-center gap-[6px] mt-3" role="tablist" aria-label="Choose an announcement">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Announcement ${i + 1}: ${s.title}`}
              className={cx(
                'h-[6px] p-0 border-0 rounded-full cursor-pointer transition-[width,background-color] duration-300',
                i === index ? 'w-5 bg-fg' : 'w-[6px] bg-hair-strong hover:bg-fg-3',
              )}
              onClick={() => go(i)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function Slide({ slide, active, label, copy, onPeek, children }: { slide: Announcement; active: boolean; label: string; copy?: boolean; onPeek?: () => void; children?: ReactNode }) {
  return (
    <article
      className={cx(
        'relative flex-none w-[calc(100%-48px)] min-h-[184px] rounded-[20px] overflow-hidden text-white',
        onPeek && 'cursor-pointer',
      )}
      style={{ background: slide.bg }}
      aria-roledescription={copy ? undefined : 'slide'}
      aria-label={copy ? undefined : `${label}: ${slide.title}`}
      aria-hidden={!active}
      onClick={onPeek}
    >
      <div className="relative z-[1] flex flex-col items-start h-full min-h-[184px] max-w-[54%] py-8 pl-8 pr-4 max-tablet:max-w-none max-tablet:p-6 max-tablet:pr-14">
        <h2 className="mt-auto mb-0 text-[28px] font-medium tracking-[-0.02em] leading-tight max-tablet:text-[22px]">{slide.title}</h2>
        <p className="mt-2 mb-0 text-[14px] text-white/60 max-w-[460px] max-tablet:mb-0">{slide.sub}</p>
        {/* On phones and tablets the word roll sits in the flow, between the copy and the button. */}
        <div className="hidden max-tablet:block relative w-full h-[96px] mb-5">
          <WordRoll words={slide.words} dot={slide.dot} active={active} compact />
        </div>
        <button
          type="button"
          tabIndex={active ? 0 : -1}
          className="mt-4 h-9 px-[14px] rounded-[8px] border-0 bg-white/12 text-white text-[13px] font-medium cursor-pointer transition-colors duration-200 hover:bg-white/20"
          onClick={(e) => {
            e.stopPropagation()
            slide.cta.onClick()
          }}
        >
          {slide.cta.label}
        </button>
      </div>
      <WordRoll words={slide.words} dot={slide.dot} active={active} />
      {children}
    </article>
  )
}

/** The rolling word list on the right of a slide: the middle word is lit, its neighbours blur away. */
function WordRoll({ words, dot, active, compact = false }: { words: string[]; dot: string; active: boolean; compact?: boolean }) {
  const [at, setAt] = useState(0)
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setAt((n) => n + 1), WORD_MS)
    return () => clearInterval(t)
  }, [active])

  const ROW = compact ? 32 : 46
  return (
    <div
      className={cx(
        'absolute overflow-hidden pointer-events-none [mask-image:linear-gradient(transparent,#000_30%,#000_70%,transparent)]',
        compact ? 'inset-0' : 'right-16 top-0 bottom-0 w-[34%] max-tablet:hidden',
      )}
      aria-hidden="true"
    >
      {[-2, -1, 0, 1, 2].map((offset) => {
        const word = words[(((at + offset) % words.length) + words.length) % words.length]!
        const lit = offset === 0
        return (
          <div
            key={at + offset}
            className={cx(
              'absolute left-0 right-0 flex items-center font-medium tracking-[-0.02em] whitespace-nowrap transition-[transform,opacity,filter] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
              compact ? 'gap-2 text-[22px]' : 'gap-3 text-[34px]',
            )}
            style={{
              top: '50%',
              height: ROW,
              marginTop: -ROW / 2,
              transform: `translateY(${offset * ROW}px)`,
              opacity: lit ? 1 : Math.abs(offset) === 1 ? 0.45 : 0.15,
              filter: lit ? 'none' : `blur(${Math.abs(offset) * 1.5}px)`,
            }}
          >
            <span className="w-2 h-2 rounded-[2px] flex-none" style={{ background: lit ? dot : 'transparent' }} />
            {word}
          </div>
        )
      })}
    </div>
  )
}

/** Progress ring in the corner: fills over one slide's time; click to pause or resume. */
function Ring({ running, paused, onToggle }: { running: boolean; paused: boolean; onToggle: () => void }) {
  const C = 2 * Math.PI * 9
  return (
    <button
      type="button"
      className="absolute top-3 right-3 z-[2] grid place-items-center w-8 h-8 p-0 border-0 rounded-full bg-transparent text-white cursor-pointer hover:bg-white/10"
      aria-label={paused ? 'Resume announcements' : 'Pause announcements'}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <circle cx="11" cy="11" r="9" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
        <circle
          cx="11"
          cy="11"
          r="9"
          fill="none"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C}
          transform="rotate(-90 11 11)"
          style={{ animation: `ring-fill ${SLIDE_MS}ms linear forwards`, animationPlayState: running ? 'running' : 'paused' }}
        />
        {paused && <path d="M9 7.5v7l6-3.5z" fill="#fff" />}
      </svg>
    </button>
  )
}
