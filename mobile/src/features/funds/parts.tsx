import { View } from 'react-native'
import { AssetIcon, Row, T } from '../../ui/core'
import { useColors } from '../../ui/theme'
import type { FundMove, FundTop } from './api'
import { pctOf, shortDate } from './format'

const MOVE_LABEL: Record<FundMove['kind'], string> = { new: 'Opened', exit: 'Closed', add: 'Bought', trim: 'Sold' }

/** Part-to-whole bar of a basket: the biggest holdings in fixed colours, the rest one grey segment, named below. */
export function AllocationBar({ items, total, show = 5 }: { items: Pick<FundTop, 'ticker' | 'weight'>[]; total: number; show?: number }) {
  const c = useColors()
  const top = items.slice(0, show)
  const rest = Math.max(0, 1 - top.reduce((a, h) => a + h.weight, 0))
  const segs = [
    ...top.map((h, i) => ({ label: h.ticker, weight: h.weight, color: c.alloc[i] ?? c.allocRest })),
    ...(rest > 0.0005 ? [{ label: `Others (${total - top.length})`, weight: rest, color: c.allocRest }] : []),
  ]
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 2, height: 8, borderRadius: 4, overflow: 'hidden' }}>
        {segs.map((s) => (
          <View key={s.label} style={{ flexGrow: s.weight, flexBasis: 0, minWidth: 3, backgroundColor: s.color }} />
        ))}
      </View>
      <Row wrap gap={10}>
        {segs.map((s) => (
          <Row key={s.label} gap={5}>
            <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: s.color }} />
            <T size={12}>{s.label}</T>
            <T size={12} num color={c.text2}>{pctOf(s.weight, 0)}</T>
          </Row>
        ))}
      </Row>
    </View>
  )
}

/** Overlapping token logos. */
export function LogoStack({ items, max = 4, size = 22 }: { items: FundTop[]; max?: number; size?: number }) {
  const c = useColors()
  return (
    <View style={{ flexDirection: 'row' }}>
      {items.slice(0, max).map((h, i) => (
        <View key={h.ticker} style={{ marginLeft: i ? -7 : 0, borderRadius: 99, borderWidth: 2, borderColor: c.surface }}>
          <AssetIcon src={h.icon} name={h.ticker} size={size} />
        </View>
      ))}
    </View>
  )
}

/** "Bought TSLA Dec 4" for a fund's move. */
export function MoveLine({ m }: { m: FundMove }) {
  const c = useColors()
  return (
    <Row gap={6}>
      <T size={12} w={500} color={m.kind === 'add' || m.kind === 'new' ? c.goodText : c.badText}>{MOVE_LABEL[m.kind]}</T>
      <T size={13} w={500}>{m.ticker}</T>
      <T size={12} color={c.text3}>{shortDate(m.date)}</T>
    </Row>
  )
}
