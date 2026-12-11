import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '../hooks/useAuth'
import { useTapeWallet } from '../hooks/useTapeWallet'
import { shortAddr } from '../lib/format'
import { Btn, IconButton, Row, T, TapeAvatar, TapeMark } from './core'
import { useColors } from './theme'

/** The top of every tab: the Tape mark, and the wallet chip or a Sign in button. */
export function AppBar() {
  const c = useColors()
  const inset = useSafeAreaInsets()
  const { ready, authenticated, connect } = useAuth()
  const wallet = useTapeWallet()?.address ?? null
  return (
    <View style={{ paddingTop: inset.top, backgroundColor: c.ink, borderBottomWidth: 1, borderBottomColor: c.hair }}>
      <Row between style={{ height: 56, paddingHorizontal: 16 }}>
        <Row gap={7}>
          <TapeMark size={24} />
          <T size={24} w={800}>tape.</T>
        </Row>
        {authenticated ? (
          <Pressable onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel="Your account" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingLeft: 4, paddingRight: 12, borderRadius: 99, backgroundColor: c.surface2 }}>
            <TapeAvatar address={wallet} />
            <T size={13} w={500} num>{wallet ? shortAddr(wallet) : 'Account'}</T>
          </Pressable>
        ) : (
          <Btn label="Sign in" size="sm" onPress={connect} disabled={!ready} />
        )}
      </Row>
    </View>
  )
}

/** The top of a page opened from a tab: Back and its title. */
export function BackBar({ title, right }: { title?: string; right?: React.ReactNode }) {
  const c = useColors()
  const inset = useSafeAreaInsets()
  return (
    <View style={{ paddingTop: inset.top, backgroundColor: c.ink }}>
      <Row style={{ height: 52, paddingHorizontal: 10 }}>
        <IconButton name="back" label="Back" size={22} color={c.text} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T w={600} size={15} numberOfLines={1} style={{ flex: 1 }}>{title ?? ''}</T>
        {right}
      </Row>
    </View>
  )
}
