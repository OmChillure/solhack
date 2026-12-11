import { usePrivy } from '@privy-io/expo'
import { router } from 'expo-router'
import { queryClient } from '../providers/queryClient'

const connect = () => router.push('/sign-in')

/** Who is signed in. `connect` opens the sign-in screen. */
export function useAuth() {
  const { user, isReady, logout } = usePrivy()
  return {
    /** Privy has loaded and knows whether the user is signed in. */
    ready: isReady,
    authenticated: isReady && !!user,
    user: isReady ? user : null,
    connect,
    signOut: async () => {
      await logout()
      queryClient.clear()
    },
  }
}
