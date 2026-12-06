/**
 * The closing section's background: columns of glyphs (hex digits and price punctuation)
 * falling on a fixed grid, fading out toward the edges and around the heading. Hovering the
 * section writes a price ("NVDAx 131.77 USDC") into the row under the pointer, which then fades.
 *
 * Canvas 2D, one frame per animation tick. It pauses while off screen or in a background tab,
 * and draws still frames for people who prefer reduced motion.
 */

const GLYPHS = '0123456789abcdef$,._x'
const PRICES = ['NVDAx 131.77 USDC', 'SPYx 598.40 USDC', 'TSLAx 412.38 USDC', 'GOLD 2,641.30 USDC', 'AAPLx 229.84 USDC', 'QQQx 512.06 USDC']

const COL_W = 20
const ROW_H = 18
const EDGE = 26 // px of fade at the canvas edges
const FEATHER = 39 // px of fade around the heading and buttons
const LOCK_LIFE = 3 // s a price stays (fading out over the last 1.2s)
const LOCK_GAP = 0.45 // s between prices while the pointer keeps moving
const FONT = "500 13px 'Geist Mono', ui-monospace, Menlo, monospace"
const BLUE = [29, 91, 216] as const // head glyphs and prices
const TAIL = [91, 141, 239] as const

type Drop = { head: number; speed: number; len: number; wait: number; chars: string[] }
type Lock = { row: number; col: number; text: string; age: number }

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0]!

/**
 * `area` is the element the pointer is tracked on; `content` is what the glyphs keep clear of
 * (the heading and buttons).
 */
export function startGlyphRain(canvas: HTMLCanvasElement, area: HTMLElement, content: HTMLElement): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  let w = 0
  let h = 0
  let cols = 0
  let rows = 0
  let drops: Drop[] = []
  let locks: Lock[] = []
  let sinceLock = LOCK_GAP
  let nextPrice = 0
  let hole = { x: 0, y: 0, w: 0, h: 0 }

  const newDrop = (first: boolean): Drop => {
    const len = rnd(4, 13) | 0
    return {
      head: first ? rnd(-rows, rows) : -1,
      speed: rnd(5, 13),
      len,
      wait: first ? 0 : rnd(0.2, 3.5),
      chars: Array.from({ length: rows + len + 2 }, glyph),
    }
  }

  // The clear area, from the content's live position (fonts and layout can move it).
  const measureHole = () => {
    const box = canvas.getBoundingClientRect()
    const r = content.getBoundingClientRect()
    hole = { x: r.left - box.left - 24, y: r.top - box.top - 16, w: r.width + 48, h: r.height + 32 }
  }

  const measure = () => {
    const box = canvas.getBoundingClientRect()
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const nw = box.width
    const nh = box.height
    if (nw !== w || nh !== h) {
      w = nw
      h = nh
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.ceil(w / COL_W)
      rows = Math.ceil(h / ROW_H)
      drops = Array.from({ length: cols }, () => newDrop(true))
      locks = []
    }
    measureHole()
  }

  // 0 inside the clear area and at the edges, 1 in open space.
  const visibility = (x: number, y: number) => {
    const edge = Math.min(x, w - x, y, h - y) / EDGE
    const dx = Math.max(hole.x - x, 0, x - (hole.x + hole.w))
    const dy = Math.max(hole.y - y, 0, y - (hole.y + hole.h))
    const away = Math.hypot(dx, dy) / FEATHER
    return Math.max(0, Math.min(1, edge, away))
  }

  const rgba = (c: readonly number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`

  const draw = () => {
    ctx.clearRect(0, 0, w, h)
    ctx.font = FONT
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // columns under a price stay quiet so the price reads cleanly
    const quiet = new Map<number, number>()
    for (const l of locks) for (let i = 0; i < l.text.length; i++) quiet.set(l.row * 10000 + l.col + i, 1)
    for (let c = 0; c < cols; c++) {
      const d = drops[c]!
      if (d.wait > 0) continue
      const x = c * COL_W + COL_W / 2
      const top = Math.floor(d.head)
      for (let i = 0; i <= d.len; i++) {
        const r = top - i
        if (r < 0 || r >= rows || quiet.has(r * 10000 + c)) continue
        const y = r * ROW_H + ROW_H / 2
        const v = visibility(x, y)
        if (v <= 0) continue
        const fade = 1 - i / (d.len + 1)
        ctx.fillStyle = i === 0 ? rgba(BLUE, 0.9 * v) : rgba(TAIL, 0.55 * fade * fade * v)
        ctx.fillText(d.chars[(r + i * 7) % d.chars.length]!, x, y)
      }
    }
    for (const l of locks) {
      const a = still ? 1 : Math.min(1, l.age / 0.2, Math.max(0, (LOCK_LIFE - l.age) / 1.2))
      const y = l.row * ROW_H + ROW_H / 2
      for (let i = 0; i < l.text.length; i++) {
        const ch = l.text[i]!
        if (ch === ' ') continue
        const x = (l.col + i) * COL_W + COL_W / 2
        const v = visibility(x, y)
        if (v > 0) {
          ctx.fillStyle = rgba(BLUE, a * v)
          ctx.fillText(ch, x, y)
        }
      }
    }
  }

  const step = (dt: number) => {
    for (let c = 0; c < cols; c++) {
      const d = drops[c]!
      if (d.wait > 0) {
        d.wait -= dt
        continue
      }
      d.head += d.speed * dt
      if (Math.random() < dt * 4) d.chars[(Math.random() * d.chars.length) | 0] = glyph()
      if (d.head - d.len > rows) drops[c] = newDrop(false)
    }
    sinceLock += dt
    for (const l of locks) l.age += dt
    locks = locks.filter((l) => l.age < LOCK_LIFE)
  }

  // Write the next price into the row under the pointer, centred on it, if that row is open.
  const onPointer = (e: PointerEvent) => {
    if (sinceLock < LOCK_GAP) return
    const box = canvas.getBoundingClientRect()
    const px = e.clientX - box.left
    const py = e.clientY - box.top
    const row = Math.floor(py / ROW_H)
    if (row < 1 || row > rows - 2 || locks.some((l) => l.row === row)) return
    const text = PRICES[nextPrice % PRICES.length]!
    const col = Math.max(1, Math.min(cols - text.length - 1, Math.round(px / COL_W - text.length / 2)))
    const y = row * ROW_H + ROW_H / 2
    const x0 = col * COL_W
    const x1 = (col + text.length) * COL_W
    const overlapsHole = y > hole.y - 4 && y < hole.y + hole.h + 4 && x1 > hole.x && x0 < hole.x + hole.w
    if (overlapsHole) return
    nextPrice++
    sinceLock = 0
    if (still) locks = []
    locks.push({ row, col, text, age: 0 })
    if (still) draw()
  }

  measure()
  area.addEventListener('pointermove', onPointer)
  area.addEventListener('pointerdown', onPointer)
  const ro = new ResizeObserver(() => {
    measure()
    if (still) draw()
  })
  ro.observe(canvas)
  ro.observe(content)
  document.fonts?.ready.then(() => {
    measureHole()
    if (still) draw()
  })

  const detach = () => {
    ro.disconnect()
    area.removeEventListener('pointermove', onPointer)
    area.removeEventListener('pointerdown', onPointer)
  }

  if (still) {
    for (let i = 0; i < 40; i++) step(0.05)
    draw()
    return detach
  }

  let raf = 0
  let last = 0
  let inView = false
  const tick = (t: number) => {
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 0
    last = t
    step(dt)
    draw()
    raf = requestAnimationFrame(tick)
  }
  const run = () => {
    if (raf || !inView || document.hidden) return
    last = 0
    measureHole()
    raf = requestAnimationFrame(tick)
  }
  const pause = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }
  const io = new IntersectionObserver(([e]) => {
    inView = !!e?.isIntersecting
    if (inView) run()
    else pause()
  })
  io.observe(canvas)
  const onVis = () => (document.hidden ? pause() : run())
  document.addEventListener('visibilitychange', onVis)

  return () => {
    pause()
    detach()
    io.disconnect()
    document.removeEventListener('visibilitychange', onVis)
  }
}
