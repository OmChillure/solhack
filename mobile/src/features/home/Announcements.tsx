import { router, useIsFocused } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, PanResponder, Pressable, useWindowDimensions, View } from 'react-native'
import { useAuth } from '../../hooks/useAuth'
import { Icon, Row, T } from '../../ui/core'
import { useColors } from '../../ui/theme'

interface Slide {
  id: string
  title: string
  sub: string
  cta: { label: string; onPress: () => void }
  /** Words that roll past, one lit at a time. */
  words: string[]
  bg: string
  dot: string
}

const SLIDE_MS = 6500
const WORD_MS = 1600
/** The front card's share of the screen. */
const CARD = 0.8
const HEIGHT = 330
/** The cards behind are smaller and dimmer, so the front one stands out. */
const BACK_SCALE = 0.86
const BACK_OPACITY = 0.55
const PAGE_PADDING = 16

/**
 * The banner on Funds and Assets: a stack of cards, the front one centred and the ones before and
 * after it tucked behind, peeking out on the left and right. It loops, moves on by itself (the
 * button in its corner pauses it), and follows a swipe; tapping a card behind brings it forward.
 */
export function Announcements() {
  const c = useColors()
  const { authenticated, connect } = useAuth()
  const focused = useIsFocused()
  const [reduced, setReduced] = useState(false)
  const [paused, setPaused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const screen = useWindowDimensions().width
  const cardWidth = Math.round(screen * CARD)
  // How far a card behind sits from the centre: enough to show a sliver past the front card's edge.
  const shift = (screen - cardWidth) / 2 - 8 + (cardWidth * (1 - BACK_SCALE)) / 2

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {})
  }, [])

  const slides = useMemo<Slide[]>(
    () => [
      {
        id: 'one-table',
        title: 'Every tokenized stock, one table',
        sub: 'The same share from every issuer and chain, side by side, with the one that gets you the most marked.',
        cta: { label: 'Browse assets', onPress: () => router.navigate('/assets') },
        words: ['Tesla', 'NVIDIA', 'Apple', 'S&P 500', 'Gold', 'Nasdaq 100'],
        bg: '#0a0a0b',
        dot: '#3ccf55',
      },
      {
        id: 'funds',
        title: 'Invest like the smart money',
        sub: 'Tape Funds copy real funds (the S&P 500, ARK, BlackRock, sector ETFs) in tokenized stocks on Solana, rebuilt every day.',
        cta: { label: 'See funds', onPress: () => router.navigate('/') },
        words: ['S&P 500 Top 50', 'ARK Innovation', 'Semiconductors', 'Tech Leaders', 'Momentum', 'ARK Fintech'],
        bg: '#131417',
        dot: '#b4b4ba',
      },
      {
        id: 'watchlist',
        title: 'Keep a watchlist',
        sub: 'Star any stock or token to follow its price. Sign in to keep your list on every device.',
        cta: authenticated ? { label: 'Open your watchlist', onPress: () => router.navigate({ pathname: '/assets', params: { list: 'watchlist' } }) } : { label: 'Sign in', onPress: connect },
        words: ['Microsoft', 'Amazon', 'Coinbase', 'Silver', 'Meta'],
        bg: '#0b1220',
        dot: '#5b8def',
      },
    ],
    [authenticated, connect],
  )
  const n = slides.length

  // `at` counts cards moved past, without wrapping (1.5 = halfway from the second card to the third).
  const at = useRef(new Animated.Value(0)).current
  const now = useRef(0)
  const [front, setFront] = useState(0)
  useEffect(() => {
    const id = at.addListener(({ value }) => {
      now.current = value
      setFront(Math.round(value))
    })
    return () => at.removeListener(id)
  }, [at])
  const index = ((front % n) + n) % n

  const go = (to: number) => {
    if (reduced) return at.setValue(to)
    Animated.spring(at, { toValue: to, useNativeDriver: true, damping: 20, stiffness: 140, mass: 0.9 }).start()
  }
  /** The nearest position that shows slide `i` in front. */
  const toSlide = (i: number) => {
    const base = Math.round(now.current)
    const ahead = (((i - base) % n) + n) % n
    return base + (ahead > n / 2 ? ahead - n : ahead)
  }

  const drag = useRef({ start: 0 })
  const pan = useMemo(
    () =>
      PanResponder.create({
        // Horizontal swipes only: taps reach the buttons, and up-down still scrolls the page.
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          at.stopAnimation()
          drag.current.start = now.current
          setDragging(true)
        },
        onPanResponderMove: (_, g) => at.setValue(drag.current.start - g.dx / cardWidth),
        onPanResponderRelease: (_, g) => {
          const moved = drag.current.start - g.dx / cardWidth - g.vx * 0.35
          const from = Math.round(drag.current.start)
          go(Math.max(from - 1, Math.min(from + 1, Math.round(moved))))
          setDragging(false)
        },
        onPanResponderTerminate: () => {
          go(Math.round(now.current))
          setDragging(false)
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cardWidth, reduced],
  )

  const running = focused && !paused && !dragging && !reduced
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => go(front + 1), SLIDE_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, front])

  return (
    <View accessibilityLabel="Announcements" style={{ gap: 12, marginHorizontal: -PAGE_PADDING }}>
      <View style={{ height: HEIGHT }} {...pan.panHandlers}>
        {slides.map((s, k) => {
          // Where this card sits relative to the front: -1 behind on the left, 0 in front, 1 behind
          // on the right, wrapping round so there is always one on each side.
          const rel = Animated.subtract(Animated.modulo(Animated.add(Animated.multiply(at, -1), k + 1.5 + n * 1000), n), 1.5)
          const isFront = k === index
          const behindRight = ((k - index + n) % n) === 1
          return (
            <Animated.View
              key={s.id}
              importantForAccessibility={isFront ? 'auto' : 'no-hide-descendants'}
              style={{
                position: 'absolute',
                top: 0,
                left: (screen - cardWidth) / 2,
                width: cardWidth,
                height: HEIGHT,
                zIndex: isFront ? 3 : behindRight ? 2 : 1,
                opacity: rel.interpolate({ inputRange: [-1.5, -1, 0, 1, 1.5], outputRange: [0, BACK_OPACITY, 1, BACK_OPACITY, 0] }),
                transform: [
                  { translateX: rel.interpolate({ inputRange: [-1.5, -1, 0, 1, 1.5], outputRange: [0, -shift, 0, shift, 0] }) },
                  { scale: rel.interpolate({ inputRange: [-1.5, -1, 0, 1, 1.5], outputRange: [0.8, BACK_SCALE, 1, BACK_SCALE, 0.8] }) },
                ],
              }}
            >
              <Pressable onPress={isFront ? undefined : () => go(toSlide(k))} disabled={isFront} accessibilityLabel={isFront ? undefined : `Show ${s.title}`} style={{ flex: 1, padding: 22, borderRadius: 20, backgroundColor: s.bg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
                <T size={22} w={500} color="#fff" style={{ paddingRight: 28 }}>{s.title}</T>
                <T size={14} color="rgba(255,255,255,0.6)" style={{ marginTop: 8 }} numberOfLines={3}>{s.sub}</T>
                <View style={{ flex: 1, marginVertical: 10 }}>
                  <WordRoll words={s.words} dot={s.dot} active={focused && !reduced && isFront} />
                </View>
                <Pressable onPress={s.cta.onPress} disabled={!isFront} accessibilityRole="button" style={({ pressed }) => ({ alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)' })}>
                  <T size={13} w={500} color="#fff">{s.cta.label}</T>
                </Pressable>
              </Pressable>
              {isFront && (
                <Pressable onPress={() => setPaused((p) => !p)} hitSlop={8} accessibilityRole="button" accessibilityLabel={paused ? 'Resume announcements' : 'Pause announcements'} style={{ position: 'absolute', top: 12, right: 12, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={paused ? 'play' : 'pause'} size={14} color="rgba(255,255,255,0.7)" />
                </Pressable>
              )}
            </Animated.View>
          )
        })}
      </View>
      <Row gap={6} style={{ justifyContent: 'center' }}>
        {slides.map((s, i) => (
          <Pressable key={s.id} onPress={() => go(toSlide(i))} hitSlop={8} accessibilityRole="tab" accessibilityState={{ selected: i === index }} accessibilityLabel={`Announcement ${i + 1}: ${s.title}`} style={{ height: 6, width: i === index ? 20 : 6, borderRadius: 99, backgroundColor: i === index ? c.text : c.hairStrong }} />
        ))}
      </Row>
    </View>
  )
}

const ROW = 32

/** The rolling word list: the middle word is lit, its neighbours fade away. */
function WordRoll({ words, dot, active }: { words: string[]; dot: string; active: boolean }) {
  const [at, setAt] = useState(0)
  const pos = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setAt((n) => n + 1), WORD_MS)
    return () => clearInterval(t)
  }, [active])
  useEffect(() => {
    Animated.timing(pos, { toValue: at, duration: 700, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start()
  }, [at, pos])

  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ flex: 1, overflow: 'hidden', justifyContent: 'center' }}>
      <View style={{ height: ROW }}>
        {[-2, -1, 0, 1, 2].map((offset) => {
          const i = at + offset
          const word = words[((i % words.length) + words.length) % words.length]!
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                height: ROW,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                transform: [{ translateY: pos.interpolate({ inputRange: [i - 2, i + 2], outputRange: [2 * ROW, -2 * ROW], extrapolate: 'extend' }) }],
                opacity: pos.interpolate({ inputRange: [i - 2, i - 1, i, i + 1, i + 2], outputRange: [0, 0.4, 1, 0.4, 0], extrapolate: 'clamp' }),
              }}
            >
              <Animated.View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: dot, opacity: pos.interpolate({ inputRange: [i - 0.5, i, i + 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }} />
              <T size={22} w={500} color="#fff" numberOfLines={1}>{word}</T>
            </Animated.View>
          )
        })}
      </View>
    </View>
  )
}
