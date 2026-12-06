import { useLogin, usePrivy } from '@privy-io/react-auth'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

interface ConnectState {
  /** Privy has loaded and knows whether a wallet is connected. */
  ready: boolean
  authenticated: boolean
  /** Opens Privy's wallet modal. After sign-in, API calls carry the Privy JWT. */
  connect: () => void
  /** Privy's error code from the last failed attempt; null when closed by the user. */
  error: string | null
}

const Ctx = createContext<ConnectState | null>(null)

/** One `useLogin` for the whole app, so every "Connect wallet" button shares its callbacks and error. */
export function ConnectProvider({ children }: { children: ReactNode }) {
  const { ready, authenticated } = usePrivy()
  const [error, setError] = useState<string | null>(null)
  const { login } = useLogin({
    onComplete: () => setError(null),
    // "exited_auth_flow" = the user closed the modal, which is not an error.
    onError: (code) => setError(String(code) === 'exited_auth_flow' ? null : String(code)),
  })

  const value = useMemo<ConnectState>(
    () => ({
      ready,
      authenticated,
      error,
      connect: () => {
        setError(null)
        login()
      },
    }),
    [ready, authenticated, error, login],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useConnect() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useConnect must be used inside <ConnectProvider>')
  return v
}
