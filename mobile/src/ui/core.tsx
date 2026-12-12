import * as Clipboard from 'expo-clipboard'
import { Image } from 'expo-image'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, KeyboardAvoidingView, Linking, Modal, Pressable, RefreshControl, ScrollView, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { useAuth } from '../hooks/useAuth'
import { useToggleWatch, useWatchlist } from '../hooks/queries'
import { ApiError } from '../lib/api'
import { pct } from '../lib/format'
import type { WatchKind } from '../types'
import { useColors } from './theme'

/* ── text ─────────────────────────────────────────────────── */

const FONT = { 400: 'InterTight_400Regular', 500: 'InterTight_500Medium', 600: 'InterTight_600SemiBold', 800: 'InterTight_800ExtraBold' } as const
export const font = (w: keyof typeof FONT) => FONT[w]

export interface TProps extends TextProps {
  size?: number
  w?: keyof typeof FONT
  color?: string
  /** Digits that line up and don't jitter as they change. */
  num?: boolean
  right?: boolean
}
export function T({ size = 14, w = 400, color, num, right, style, ...rest }: TProps) {
  const c = useColors()
  const base: TextStyle = { fontFamily: FONT[w], fontSize: size, color: color ?? c.text, lineHeight: Math.round(size * 1.4) }
  if (size >= 20) {
    base.letterSpacing = -size * 0.02
    base.lineHeight = Math.round(size * 1.15)
  }
  if (num) base.fontVariant = ['tabular-nums']
  if (right) base.textAlign = 'right'
  return <Text {...rest} style={[base, style]} />
}
/** Secondary text. */
export const Muted = (p: TProps) => <T {...p} color={p.color ?? useColors().text2} />
/** The quietest text: labels and captions. */
export const Faint = (p: TProps) => <T {...p} size={p.size ?? 12} color={p.color ?? useColors().text3} />

/* ── layout ───────────────────────────────────────────────── */

export function Row({ gap = 8, style, children, between, wrap }: { gap?: number; style?: StyleProp<ViewStyle>; children: ReactNode; between?: boolean; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, justifyContent: between ? 'space-between' : undefined, flexWrap: wrap ? 'wrap' : undefined }, style]}>{children}</View>
}

/** A scrolling page with pull-to-refresh. */
export function Page({ children, onRefresh, refreshing = false }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  const c = useColors()
  const inset = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.ink }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: 32 + inset.bottom }}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[c.accent]} progressBackgroundColor={c.surface2} /> : undefined}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export function Panel({ children, style, flush }: { children: ReactNode; style?: StyleProp<ViewStyle>; flush?: boolean }) {
  const c = useColors()
  return <View style={[{ borderRadius: 16, borderWidth: 1, borderColor: c.hair, backgroundColor: c.surface, padding: flush ? 0 : 16, overflow: 'hidden' }, style]}>{children}</View>
}

/** A panel's title with how many rows it holds. */
export function PanelHead({ title, count, right }: { title: string; count?: number; right?: ReactNode }) {
  const c = useColors()
  return (
    <Row between style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
      <Row>
        <T size={15} w={600}>{title}</T>
        {count !== undefined && (
          <View style={{ minWidth: 24, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, alignItems: 'center', backgroundColor: c.surface3 }}>
            <T size={12} w={500} num color={c.text2}>{count}</T>
          </View>
        )}
      </Row>
      {right}
    </Row>
  )
}

/** A closed-by-default section. */
export function Collapsible({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  const c = useColors()
  const [open, setOpen] = useState(false)
  return (
    <Panel flush>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
        <View style={{ flex: 1 }}>
          <T size={15} w={600}>{title}</T>
          {sub && <Faint>{sub}</Faint>}
        </View>
        <Icon name="chevron" size={16} color={c.text3} style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
      </Pressable>
      {open && <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}>{children}</View>}
    </Panel>
  )
}

/** "Label ....... value". */
export function Line({ label, value, color }: { label: string; value: ReactNode; color?: string }) {
  return (
    <Row between gap={12}>
      <Faint size={13}>{label}</Faint>
      {typeof value === 'string' ? <T size={13} w={500} num right color={color} style={{ flexShrink: 1 }}>{value}</T> : value}
    </Row>
  )
}

/** A panel that slides up from the bottom. */
export function Sheet({ title, onClose, children, locked }: { title: string; onClose: () => void; children: ReactNode; locked?: boolean }) {
  const c = useColors()
  const inset = useSafeAreaInsets()
  const close = () => !locked && onClose()
  return (
    <Modal transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable onPress={close} accessibilityLabel="Close" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)' }} />
        <View style={{ maxHeight: '88%', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderBottomWidth: 0, borderColor: c.hair, backgroundColor: c.surface }}>
          <Row between style={{ padding: 16 }}>
            <T size={17} w={600}>{title}</T>
            <IconButton name="close" label="Close" onPress={close} filled />
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20 + inset.bottom, gap: 16 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/* ── buttons ──────────────────────────────────────────────── */

export function Btn({ label, onPress, kind = 'solid', size = 'lg', disabled, style }: { label: string; onPress?: () => void; kind?: 'solid' | 'ghost'; size?: 'lg' | 'sm'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useColors()
  const solid = kind === 'solid'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        { height: size === 'lg' ? 48 : 36, paddingHorizontal: size === 'lg' ? 16 : 14, borderRadius: size === 'lg' ? 12 : 8, alignItems: 'center', justifyContent: 'center', backgroundColor: solid ? c.text : 'transparent', borderWidth: solid ? 0 : 1, borderColor: c.hairStrong, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      <T size={size === 'lg' ? 15 : 13} w={600} color={solid ? c.onText : c.text} numberOfLines={1}>{label}</T>
    </Pressable>
  )
}

/** A row of choices; the picked one is filled. */
export function Segmented<V extends string>({ value, options, onChange, label }: { value: V; options: readonly { value: V; label: string }[]; onChange: (v: V) => void; label: string }) {
  const c = useColors()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} accessibilityLabel={label}>
      <View style={{ flexDirection: 'row', padding: 3, borderRadius: 10, borderWidth: 1, borderColor: c.hair, backgroundColor: c.surface }}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center', backgroundColor: on ? c.surface3 : 'transparent' }}>
              <T size={13} w={on ? 600 : 400} color={on ? c.text : c.text2}>{o.label}</T>
            </Pressable>
          )
        })}
      </View>
    </ScrollView>
  )
}

/** A field that opens a list to pick from. */
export function Select<V extends string>({ label, value, options, onChange, disabled, style }: { label: string; value: V; options: readonly { value: V; label: string }[]; onChange: (v: V) => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useColors()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable onPress={() => setOpen(true)} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={[{ height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.hair, opacity: disabled ? 0.5 : 1 }, style]}>
        <T size={15} w={600} numberOfLines={1} style={{ flex: 1 }}>{options.find((o) => o.value === value)?.label ?? ''}</T>
        <Icon name="chevron" size={14} color={c.text3} />
      </Pressable>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <View>
            {options.map((o) => (
              <Pressable key={o.value} onPress={() => (onChange(o.value), setOpen(false))} accessibilityRole="radio" accessibilityState={{ checked: o.value === value }} style={{ flexDirection: 'row', alignItems: 'center', height: 48 }}>
                <T size={15} w={o.value === value ? 600 : 400} style={{ flex: 1 }}>{o.label}</T>
                {o.value === value && <Icon name="check" size={16} />}
              </Pressable>
            ))}
          </View>
        </Sheet>
      )}
    </>
  )
}

/** Underline tabs: the chart ranges. */
export function Tabs<V extends string>({ value, options, onChange }: { value: V; options: readonly { key: V; label: string }[]; onChange: (v: V) => void }) {
  const c = useColors()
  return (
    <View style={{ flexDirection: 'row', gap: 20 }}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <Pressable key={o.key} onPress={() => onChange(o.key)} hitSlop={8} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ height: 34, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: on ? c.text : 'transparent' }}>
            <T w={on ? 600 : 500} color={on ? c.text : c.text3}>{o.label}</T>
          </Pressable>
        )
      })}
    </View>
  )
}

export type TradeSide = 'buy' | 'sell'
export function SideSwitch({ value, onChange }: { value: TradeSide; onChange: (v: TradeSide) => void }) {
  const c = useColors()
  return (
    <Row>
      {(['buy', 'sell'] as const).map((s) => {
        const on = s === value
        return (
          <Pressable key={s} onPress={() => onChange(s)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={{ flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: !on ? c.surface2 : s === 'buy' ? c.good : c.bad }}>
            <T w={on ? 600 : 500} color={on ? '#fff' : c.text3}>{s === 'buy' ? 'Buy' : 'Sell'}</T>
          </Pressable>
        )
      })}
    </Row>
  )
}

/* ── icons ────────────────────────────────────────────────── */

const ICONS = {
  funds: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  assets: 'M3 17l6-6 4 4 8-9M15 6h6v6',
  portfolio: 'M12 3a9 9 0 1 0 9 9h-9zM16 3.5A9 9 0 0 1 20.5 8H16z',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  tools: 'M4 8h15l-4-4M20 16H5l4 4',
  pencil: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  pause: 'M9 6v12M15 6v12',
  play: 'M8 5l11 7-11 7z',
  chevron: 'm6 9 6 6 6-6',
  back: 'm15 6-6 6 6 6',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12 5 5 9-10',
  copy: 'M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM15 9V6.5a2.5 2.5 0 0 0-2.5-2.5h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9',
  receive: 'M12 4v14M6 12l6 6 6-6',
  withdraw: 'M12 20V6M6 12l6-6 6 6',
  swap: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z',
  star: 'M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z',
} as const
export type IconName = keyof typeof ICONS
export function Icon({ name, size = 20, color, fill, style }: { name: IconName; size?: number; color?: string; fill?: string; style?: StyleProp<ViewStyle> }) {
  const c = useColors()
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Path d={ICONS[name]} fill={fill ?? 'none'} stroke={color ?? c.text} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}
export function IconButton({ name, label, onPress, filled, color, fill, size = 18 }: { name: IconName; label: string; onPress: () => void; filled?: boolean; color?: string; fill?: string; size?: number }) {
  const c = useColors()
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={{ width: 34, height: 34, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? c.surface2 : 'transparent' }}>
      <Icon name={name} size={size} color={color ?? c.text2} fill={fill} />
    </Pressable>
  )
}
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const c = useColors()
  const [done, setDone] = useState(false)
  return (
    <IconButton
      name={done ? 'check' : 'copy'}
      label={done ? 'Copied' : label}
      size={15}
      color={done ? c.goodText : c.text3}
      onPress={async () => {
        await Clipboard.setStringAsync(text)
        setDone(true)
        setTimeout(() => setDone(false), 1200)
      }}
    />
  )
}
/** Watchlist toggle: the account's list when signed in, this phone's otherwise. */
export function StarButton({ kind, assetId, label }: { kind: WatchKind; assetId: string; label: string }) {
  const c = useColors()
  const { data } = useWatchlist()
  const toggle = useToggleWatch()
  const on = !!data?.items.some((i) => i.kind === kind && i.assetId === assetId)
  return <IconButton name="star" label={on ? `Remove ${label} from watchlist` : `Add ${label} to watchlist`} color={on ? c.accent : c.text3} fill={on ? c.accent : undefined} onPress={() => toggle.mutate({ kind, assetId, label, on: !on })} />
}

const MARK = 'M28.79 71.21 A30 30 0 0 0 80 50 A30 30 0 0 0 50 20 A30 30 0 0 0 20 50 L20 60 Q20 66 15 71.5'
/** Tape's mark: a roll of tape seen from the side. */
export function TapeMark({ size = 24, color }: { size?: number; color?: string }) {
  const c = useColors()
  return (
    <Svg width={size * 1.072} height={size} viewBox="10.25 15.25 74.5 69.5">
      <G fill="none" stroke={color ?? c.mark} strokeWidth={8.5} strokeLinecap="round">
        <Circle cx={50} cy={50} r={9} />
        <Path d={MARK} />
      </G>
    </Svg>
  )
}

/** oklch → #rrggbb: the website's avatar colours, which React Native can't read directly. */
function oklch(L: number, C: number, hue: number) {
  const h = (hue * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return `#${rgb
    .map((v) => Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))
    .map((v) => Math.round(v * 255).toString(16).padStart(2, '0'))
    .join('')}`
}
/** The same wallet always draws the same roll, here and on the website. */
function rollFor(addr: string) {
  let h = 2166136261
  for (let i = 0; i < addr.length; i++) h = Math.imul(h ^ addr.charCodeAt(i), 16777619)
  let s = h >>> 0
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const hue = Math.floor(r() * 360)
  const isDark = r() < 0.22
  const turn = Math.floor(r() * 8) * 45
  return { turn, bg: isDark ? oklch(0.3, 0.03, hue) : oklch(0.93, 0.05, hue), ink: isDark ? oklch(0.86, 0.1, hue) : oklch(0.42, 0.12, hue) }
}
export function TapeAvatar({ address, size = 28 }: { address?: string | null; size?: number }) {
  const c = useColors()
  if (!address) return <View style={{ width: size, height: size, borderRadius: 999, backgroundColor: c.hairStrong }} />
  const g = rollFor(address)
  return (
    <Svg viewBox="0 0 100 100" width={size} height={size}>
      <Circle cx={50} cy={50} r={50} fill={g.bg} />
      <G transform={`translate(50 50) rotate(${g.turn}) scale(0.58) translate(-47.5 -50)`} fill="none" stroke={g.ink} strokeWidth={8.5} strokeLinecap="round">
        <Circle cx={50} cy={50} r={9} />
        <Path d={MARK} />
      </G>
    </Svg>
  )
}

/* ── bits ─────────────────────────────────────────────────── */

export function AssetIcon({ src, name, size = 28 }: { src?: string | null; name: string; size?: number }) {
  const c = useColors()
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [src])
  const box: ViewStyle = { width: size, height: size, borderRadius: size / 2, backgroundColor: c.surface3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }
  if (!src || broken)
    return (
      <View style={box}>
        <T size={Math.round(size * 0.45)} w={600} color={c.text2}>{name.slice(0, 1).toUpperCase()}</T>
      </View>
    )
  return (
    <View style={box}>
      {/* bStocks logos ship with a gold ring baked in; zoom past it. */}
      <Image source={{ uri: src }} style={[{ width: size, height: size }, /bstocks/i.test(src) && { transform: [{ scale: 1.16 }] }]} contentFit="cover" onError={() => setBroken(true)} />
    </View>
  )
}

/** % change: the arrow carries direction, colour only reinforces it. */
export function Change({ value, size = 13, w = 500 }: { value: number | null | undefined; size?: number; w?: TProps['w'] }) {
  const c = useColors()
  if (value === null || value === undefined || !Number.isFinite(value)) return <T size={size} color={c.text2}>—</T>
  const up = value > 0
  return (
    <T size={size} w={w} num color={up ? c.goodText : value < 0 ? c.badText : c.text2} numberOfLines={1}>
      <T size={Math.max(8, size * 0.6)} color={up ? c.goodText : value < 0 ? c.badText : c.text2}>{up ? '▲' : value < 0 ? '▼' : '•'}</T> {pct(Math.abs(value)).replace('+', '')}
    </T>
  )
}

export function Badge({ label, tone }: { label: string; tone?: 'solana' | 'best' }) {
  const c = useColors()
  const [bg, fg] = tone === 'solana' ? ['rgba(155,123,255,0.16)', c.solText] : tone === 'best' ? ['rgba(61,123,240,0.14)', c.accentText] : [c.surface3, c.text2]
  return (
    <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 99, backgroundColor: bg, alignSelf: 'flex-start' }}>
      <T size={10} w={500} color={fg}>{label}</T>
    </View>
  )
}
export function Chip({ label }: { label: string }) {
  const c = useColors()
  return (
    <View style={{ height: 28, paddingHorizontal: 10, borderRadius: 99, justifyContent: 'center', backgroundColor: c.surface2 }}>
      <T size={13} w={500}>{label}</T>
    </View>
  )
}

export function Skeleton({ height = 90 }: { height?: number }) {
  const c = useColors()
  const v = useRef(new Animated.Value(0.5)).current
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(v, { toValue: 0.5, duration: 700, useNativeDriver: true })]))
    loop.start()
    return () => loop.stop()
  }, [v])
  return <Animated.View style={{ height, borderRadius: 12, backgroundColor: c.surface2, opacity: v }} />
}

export function Note({ children, tone = 'plan' }: { children: ReactNode; tone?: 'plan' | 'error' }) {
  return (
    <View style={{ padding: 14, borderRadius: 10, borderWidth: 1, gap: 8, borderColor: tone === 'error' ? 'rgba(220,60,61,0.4)' : 'rgba(61,123,240,0.35)', backgroundColor: tone === 'error' ? 'rgba(220,60,61,0.08)' : 'rgba(61,123,240,0.07)' }}>
      {typeof children === 'string' ? <T size={13}>{children}</T> : children}
    </View>
  )
}

/** Explains a failed request in plain words; a missing sign-in gets a Sign in button. */
export function ErrorNote({ error, what, onRetry }: { error: unknown; what?: string; onRetry?: () => void }) {
  const { connect } = useAuth()
  const e = error instanceof ApiError ? error : null
  if (e?.status === 401)
    return (
      <Panel style={{ gap: 12 }}>
        <Muted>Sign in to see this.</Muted>
        <Btn label="Sign in" size="sm" onPress={connect} style={{ alignSelf: 'flex-start' }} />
      </Panel>
    )
  if (e?.planRequired) return <Note>{`${what ? `${what} needs` : 'This needs'} a higher CoinGecko plan than the server’s key has.`}</Note>
  return (
    <Note tone="error">
      <T size={13}>
        {what ? `Couldn’t load ${what.toLowerCase()}. ` : 'Couldn’t load this. '}
        {error instanceof Error ? error.message : 'Unknown error'}
      </T>
      {onRetry && <TextLink label="Retry" onPress={onRetry} />}
    </Note>
  )
}

export function TextLink({ label, onPress, href }: { label: string; onPress?: () => void; href?: string }) {
  const c = useColors()
  return (
    <Pressable onPress={onPress ?? (() => href && Linking.openURL(href).catch(() => {}))} hitSlop={6} accessibilityRole="link">
      <T size={13} w={500} color={c.accentText}>{label}</T>
    </Pressable>
  )
}

/** Shown where a screen needs an account. */
export function SignInPanel({ title, body }: { title: string; body: string }) {
  const { connect } = useAuth()
  return (
    <Panel style={{ gap: 12, paddingVertical: 32, alignItems: 'center' }}>
      <TapeMark size={40} />
      <T size={18} w={600}>{title}</T>
      <Muted style={{ textAlign: 'center' }}>{body}</Muted>
      <Btn label="Sign in" onPress={connect} style={{ alignSelf: 'stretch', marginTop: 8 }} />
    </Panel>
  )
}

/** Shows its children only when signed in; otherwise asks to sign in. Children mount after sign-in, so their data loads then. */
export function SignInGate({ what, children }: { what: string; children: ReactNode }) {
  const { ready, authenticated } = useAuth()
  if (authenticated) return <>{children}</>
  return <Page>{ready ? <SignInPanel title={`Sign in to see ${what}`} body="Funds, assets and your watchlist are open to everyone. Asset pages, your portfolio and your profile need an account." /> : <Skeleton height={280} />}</Page>
}
