import { router, useIsFocused } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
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
const GAP = 12
/** How much of the next slide peeks in at the right. */
const PEEK = 48
const PAGE_PADDING = 32

/** The banner on Funds and Assets. It moves on by itself; the button in its corner pauses it, and swiping works too. */
export function Announcements() {
  const c = useColors()
  const { authenticated, connect } = useAuth()
  const focused = useIsFocused()
  const [reduced, setReduced] = useState(false)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const scroll = useRef<ScrollView>(null)
  const width = useWindowDimensions().width - PAGE_PADDING - PEEK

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

  const go = (n: number) => {
    setIndex(n)
    scroll.current?.scrollTo({ x: n * (width + GAP), animated: !reduced })
  }

  const running = focused && !paused && !dragging && !reduced
  useEffect(() => {
    if (!running) return
    const next = (index + 1) % slides.length
    const t = setTimeout(() => {
      setIndex(next)
      scroll.current?.scrollTo({ x: next * (width + GAP), animated: true })
    }, SLIDE_MS)
    return () => clearTimeout(t)
  }, [running, index, slides.length, width])

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.max(0, Math.min(slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / (width + GAP)))))
    setDragging(false)
  }

  return (
    <View accessibilityLabel="Announcements" style={{ gap: 12 }}>
      <View style={{ borderRadius: 20, overflow: 'hidden' }}>
        <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + GAP} decelerationRate="fast" contentContainerStyle={{ gap: GAP, paddingRight: PEEK }} onScrollBeginDrag={() => setDragging(true)} onScrollEndDrag={settle} onMomentumScrollEnd={settle}>
          {slides.map((s, i) => (
            <View key={s.id} style={{ width, height: 330, padding: 22, borderRadius: 20, backgroundColor: s.bg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}>
              <T size={22} w={500} color="#fff" style={{ paddingRight: 28 }}>{s.title}</T>
              <T size={14} color="rgba(255,255,255,0.6)" style={{ marginTop: 8 }} numberOfLines={3}>{s.sub}</T>
              <View style={{ flex: 1, marginVertical: 10 }}>
                <WordRoll words={s.words} dot={s.dot} active={focused && !reduced && i === index} />
              </View>
              <Pressable onPress={s.cta.onPress} accessibilityRole="button" style={({ pressed }) => ({ alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)' })}>
                <T size={13} w={500} color="#fff">{s.cta.label}</T>
              </Pressable>
              {i === index && (
                <Pressable onPress={() => setPaused((p) => !p)} hitSlop={8} accessibilityRole="button" accessibilityLabel={paused ? 'Resume announcements' : 'Pause announcements'} style={{ position: 'absolute', top: 12, right: 12, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={paused ? 'play' : 'pause'} size={14} color="rgba(255,255,255,0.7)" />
                </Pressable>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
      <Row gap={6} style={{ justifyContent: 'center' }}>
        {slides.map((s, i) => (
          <Pressable key={s.id} onPress={() => go(i)} hitSlop={8} accessibilityRole="tab" accessibilityState={{ selected: i === index }} accessibilityLabel={`Announcement ${i + 1}: ${s.title}`} style={{ height: 6, width: i === index ? 20 : 6, borderRadius: 99, backgroundColor: i === index ? c.text : c.hairStrong }} />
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
