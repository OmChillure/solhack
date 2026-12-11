/**
 * Public configuration: EXPO_PUBLIC_* values are bundled into the APK, so anyone can read them.
 * Never put a secret (or an RPC URL with a paid API key) here.
 */
const clean = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined)

export const env = {
  privyAppId: clean(process.env.EXPO_PUBLIC_PRIVY_APP_ID),
  privyClientId: clean(process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID),
  /** Solana mainnet RPC for balances and withdrawals; the public (rate-limited) endpoint when empty. */
  solanaRpcUrl: clean(process.env.EXPO_PUBLIC_SOLANA_RPC_URL),
  /** The Tape backend. On a phone over USB, `adb reverse tcp:8787 tcp:8787` makes localhost reach this computer. */
  apiUrl: (clean(process.env.EXPO_PUBLIC_API_URL) ?? 'http://localhost:8787').replace(/\/$/, ''),
  /** The Tape website: what wallets show when asking to sign in, and where private keys are exported. */
  siteUrl: (clean(process.env.EXPO_PUBLIC_SITE_URL) ?? 'https://solhack-seven.vercel.app').replace(/\/$/, ''),
}
