// One import per weight: the package's main entry would put all 18 in the app.
import { InterTight_400Regular } from '@expo-google-fonts/inter-tight/400Regular'
import { InterTight_500Medium } from '@expo-google-fonts/inter-tight/500Medium'
import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold'
import { InterTight_800ExtraBold } from '@expo-google-fonts/inter-tight/800ExtraBold'
import { PrivyProvider } from '@privy-io/expo'
import { QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { env } from '../env'
import { Intro } from '../features/intro/Intro'
import { useMergeLocalWatchlist, useSessionSync } from '../hooks/queries'
import { useAuth } from '../hooks/useAuth'
import { useTapeWallet } from '../hooks/useTapeWallet'
import { privy } from '../lib/privy'
import { queryClient } from '../providers/queryClient'
import { Muted, T, TapeMark } from '../ui/core'
import { ThemeProvider, useTheme } from '../ui/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded, failed] = useFonts({ InterTight_400Regular, InterTight_500Medium, InterTight_600SemiBold, InterTight_800ExtraBold })
  const ready = loaded || !!failed
  // The opening screen plays once per launch, over the app as it loads underneath; it needs no fonts.
  const [intro, setIntro] = useState(true)

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {!ready ? null : privy ? (
          <PrivyProvider client={privy} appId={env.privyAppId!} clientId={env.privyClientId} config={{ embedded: { solana: { createOnLogin: 'all-users' } } }}>
            <QueryClientProvider client={queryClient}>
              <Session />
              <Screens />
            </QueryClientProvider>
          </PrivyProvider>
        ) : (
          <Setup />
        )}
        {/* The building is the first thing drawn: the system launch screen is hidden as soon as it is. */}
        {intro && <Intro ready={ready} onShown={() => void SplashScreen.hideAsync()} onDone={() => setIntro(false)} />}
      </ThemeProvider>
    </SafeAreaProvider>
  )
}

/** Keeps the server in step with who is signed in, and moves a signed-out watchlist to the account. */
function Session() {
  const { authenticated } = useAuth()
  const wallet = useTapeWallet()?.address ?? null
  const session = useSessionSync(authenticated)
  useMergeLocalWatchlist(authenticated && session.isSuccess)
  // Privy may create the wallet after the first sync: sync again so the server records its address.
  const refetch = session.refetch
  const recorded = session.data?.user.walletAddress
  useEffect(() => {
    if (authenticated && wallet && session.isSuccess && recorded !== wallet) void refetch()
  }, [authenticated, wallet, recorded, session.isSuccess, refetch])
  return null
}

function Screens() {
  const { c, mode } = useTheme()
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ink }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  )
}

/** Shown when the app was built without a Privy app id. */
function Setup() {
  const { c } = useTheme()
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: c.ink }}>
      <TapeMark size={40} />
      <T size={22} w={600}>Almost there</T>
      <Muted>Set EXPO_PUBLIC_PRIVY_APP_ID in mobile/.env and restart.</Muted>
    </View>
  )
}
