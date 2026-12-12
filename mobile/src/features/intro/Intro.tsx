import { StatusBar } from 'expo-status-bar'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { T } from '../../ui/core'
import { FACADE, FACADE_COLS, FACADE_ROWS } from './facade'

/**
 * The opening screen: the New York Stock Exchange front rebuilt from small cobalt squares, rings
 * and dots, as in the website's hero (frontend/src/components/sections/HeroSymbols.tsx), with the
 * "tape." wordmark below. The tiles keep flipping to a brighter shade and back along two paths that
 * sweep over the facade, the way the website's do under the pointer. Tap to skip.
 */

const PAPER = '#fafafb'
const INK = '#0a0a0b'
/** Band colours, darkest first; the lightest band is left as paper. */
const COLORS = ['#0f2a6b', '#1d5bd8', '#8fb0f5'] as const
/** The bright side of a flipped tile. */
const SHINE = ['#4a82ff', '#4a82ff', '#b9ceff', '#b9ceff'] as const

/** The website's load-in sweep, kept to split the tiles into layers. */
const SWEEP_X = 1100
const SWEEP_Y = 350
const JITTER = 220
/** The tiles are drawn in this many layers. */
const WAVES = 12
/** How long the screen stays at least, and how long it takes to fade into the app. */
const SHOW_MS = 5000
const FADE_MS = 350
const FLIP_MS = 220
const HOLD_MS = 260
const SPRITES = 140

/** Deterministic 0–1 noise per cell (the website's). */
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

const band = (c: number, r: number) => Number(FACADE[r]?.[c] ?? 3)

/** One tile's symbol as path data, on a 32-unit square scaled to the cell (the website's glyphs). */
function symbol(b: number, x: number, y: number, u: number) {
  const cx = x + 16 * u
  const cy = y + 16 * u
  const circle = (r: number) => `M${cx - r * u},${cy}a${r * u},${r * u} 0 1,0 ${2 * r * u},0a${r * u},${r * u} 0 1,0 ${-2 * r * u},0`
  const square = (h: number) => `M${cx - h * u},${cy - h * u}h${2 * h * u}v${2 * h * u}h${-2 * h * u}z`
  if (b === 0) return square(10) + square(5) // frame
  if (b === 1) return circle(9) + circle(5.5) // ring
  return circle(4.5) // dot
}

export function Intro({ ready, onShown, onDone }: { ready: boolean; onShown: () => void; onDone: () => void }) {
  const { width, height } = useWindowDimensions()
  const cell = width / FACADE_COLS
  const rows = Math.min(FACADE_ROWS, Math.floor((height * 0.78) / cell))
  const facadeHeight = rows * cell
  const [still, setStill] = useState(false)
  const [flipping, setFlipping] = useState(false)
  const [minDone, setMinDone] = useState(false)
  const fade = useRef(new Animated.Value(1)).current
  const waves = useRef(Array.from({ length: WAVES }, () => new Animated.Value(0))).current
  const word = useRef(new Animated.Value(0)).current
  const leaving = useRef(false)

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {})
  }, [])

  // Path data per wave and band: thousands of tiles drawn as a few dozen shapes.
  const layers = useMemo(() => {
    const out = Array.from({ length: WAVES }, () => ['', '', ''])
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < FACADE_COLS; c++) {
        const b = band(c, r)
        if (b === 3) continue
        const at = (c / FACADE_COLS) * SWEEP_X + (r / rows) * SWEEP_Y + hash(c, r, 29) * JITTER
        const w = Math.min(WAVES - 1, Math.floor((at / (SWEEP_X + SWEEP_Y + JITTER)) * WAVES))
        out[w]![b] += symbol(b, c * cell, r * cell, cell / 32)
      }
    return out
  }, [rows, cell])

  useEffect(() => {
    // The building is there from the first frame; only the wordmark fades in.
    waves.forEach((v) => v.setValue(1))
    Animated.timing(word, { toValue: 1, duration: still ? 0 : 500, delay: still ? 0 : 150, useNativeDriver: true }).start()
    setFlipping(!still)
    const min = setTimeout(() => setMinDone(true), still ? 900 : SHOW_MS)
    return () => {
      clearTimeout(min)
    }
  }, [still, waves, word])

  const leave = () => {
    if (leaving.current) return
    leaving.current = true
    Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(onDone)
  }
  useEffect(() => {
    if (ready && minDone) leave()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, minDone])

  const below = facadeHeight + (height - facadeHeight) / 2 - 40

  return (
    <Animated.View onLayout={onShown} style={[StyleSheet.absoluteFill, { backgroundColor: PAPER, opacity: fade, zIndex: 100 }]} accessibilityLabel="Tape. Wall Street funds onchain.">
      <StatusBar style="dark" />
      <Pressable style={StyleSheet.absoluteFill} onPress={ready ? leave : undefined} accessible={false}>
        {layers.map((paths, i) => (
          <Animated.View key={i} pointerEvents="none" renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, { opacity: waves[i] }]}>
            <Svg width={width} height={facadeHeight}>
              {paths.map((d, b) => (d ? <Path key={b} d={d} fill={COLORS[b]} fillRule="evenodd" /> : null))}
            </Svg>
          </Animated.View>
        ))}
        {flipping && <Flips cell={cell} rows={rows} />}
        {/* Soft edges, as the website masks its canvas, and a long fade into the paper below. */}
        <Svg pointerEvents="none" width={width} height={facadeHeight} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="down" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={PAPER} stopOpacity={1} />
              <Stop offset="0.08" stopColor={PAPER} stopOpacity={0} />
              <Stop offset="0.8" stopColor={PAPER} stopOpacity={0} />
              <Stop offset="1" stopColor={PAPER} stopOpacity={1} />
            </LinearGradient>
            <LinearGradient id="across" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={PAPER} stopOpacity={1} />
              <Stop offset="0.06" stopColor={PAPER} stopOpacity={0} />
              <Stop offset="0.94" stopColor={PAPER} stopOpacity={0} />
              <Stop offset="1" stopColor={PAPER} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={facadeHeight} fill="url(#down)" />
          <Rect width={width} height={facadeHeight} fill="url(#across)" />
        </Svg>
        {ready && <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: below, alignItems: 'center', opacity: word }}>
          <T size={64} w={800} color={INK} style={{ letterSpacing: -2, lineHeight: 72 }}>tape.</T>
          <T size={15} w={500} color="#52525a">Wall Street funds, onchain.</T>
        </Animated.View>}
      </Pressable>
    </Animated.View>
  )
}

/**
 * Tiles flipping to their bright side and back. Most pick a tile near a point that drifts over the
 * facade, like a pointer brushing it on the website; the rest sparkle anywhere.
 */
function Flips({ cell, rows }: { cell: number; rows: number }) {
  const start = useRef(Date.now()).current
  const pick = useMemo(
    () => () => {
      const t = (Date.now() - start) / 1000
      const near = Math.random() < 0.7
      const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 6
      // Two brushes sweeping the facade in different directions.
      const k = Math.random() < 0.5 ? 0 : 1
      const bx = k ? 0.5 + 0.42 * Math.sin(t * 1.7) : 0.5 + 0.42 * Math.cos(t * 1.3 + 2)
      const by = k ? 0.45 + 0.38 * Math.sin(t * 1.1 + 1.3) : 0.5 + 0.4 * Math.sin(t * 0.9)
      const c = near ? Math.round(bx * FACADE_COLS + gauss()) : Math.floor(Math.random() * FACADE_COLS)
      const r = near ? Math.round(by * rows + gauss()) : Math.floor(Math.random() * rows)
      return { c: Math.max(0, Math.min(FACADE_COLS - 1, c)), r: Math.max(0, Math.min(rows - 1, r)) }
    },
    [rows, start],
  )
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: SPRITES }, (_, i) => (
        <Sprite key={i} cell={cell} pick={pick} delay={(i / SPRITES) * 500} />
      ))}
    </View>
  )
}

/** One flipping tile: it squeezes to a sliver, shows its bright side, holds, and turns back. */
const Sprite = memo(function Sprite({ cell, pick, delay }: { cell: number; pick: () => { c: number; r: number }; delay: number }) {
  const [at, setAt] = useState(pick)
  const p = useRef(new Animated.Value(0)).current
  useEffect(() => {
    let alive = true
    const run = (wait: number) =>
      Animated.sequence([
        Animated.delay(wait),
        Animated.timing(p, { toValue: 1, duration: FLIP_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.delay(HOLD_MS + Math.random() * 120),
        Animated.timing(p, { toValue: 0, duration: FLIP_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (!alive || !finished) return
        setAt(pick())
      })
    run(delay)
    return () => {
      alive = false
      p.stopAnimation()
    }
    // A new tile restarts the cycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])

  const b = band(at.c, at.r)
  const u = cell / 32
  const face = (bright: boolean) => {
    const color = bright ? SHINE[b]! : COLORS[b as 0 | 1 | 2]
    if (!bright && b === 3) return null
    if (b === 0) return <View style={{ width: 20 * u, height: 20 * u, borderWidth: 5 * u, borderColor: color }} />
    if (b === 1) return <View style={{ width: 18 * u, height: 18 * u, borderRadius: 9 * u, borderWidth: 3.5 * u, borderColor: color }} />
    const d = b === 2 ? 9 : 6
    return <View style={{ width: d * u, height: d * u, borderRadius: (d / 2) * u, backgroundColor: color }} />
  }
  const centre = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' } as const
  return (
    <Animated.View style={{ position: 'absolute', left: at.c * cell, top: at.r * cell, width: cell, height: cell, backgroundColor: PAPER, opacity: p.interpolate({ inputRange: [0, 0.01], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.05, 1] }) }] }]}>
        <Animated.View style={[centre, { opacity: p.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] }) }]}>{face(false)}</Animated.View>
        <Animated.View style={[centre, { opacity: p.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] }) }]}>{face(true)}</Animated.View>
      </Animated.View>
      {/* The glint as the tile turns edge-on. */}
      <Animated.View style={[centre, { opacity: p.interpolate({ inputRange: [0.3, 0.5, 0.7], outputRange: [0, 0.7, 0], extrapolate: 'clamp' }) }]}>
        <View style={{ width: cell * 0.4, height: cell * 0.4, backgroundColor: '#fff' }} />
      </Animated.View>
    </Animated.View>
  )
})
