/** Public (browser) configuration. Only VITE_* vars and BACKEND_API_URL exist here — never secrets. */
const clean = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined)

export const env = {
  privyAppId: clean(import.meta.env.VITE_PRIVY_APP_ID),
  privyClientId: clean(import.meta.env.VITE_PRIVY_CLIENT_ID),
  walletConnectProjectId: clean(import.meta.env.VITE_WALLETCONNECT_PROJECT_ID),
  /** Solana mainnet RPC used for balances and sending swaps. Falls back to the public (rate-limited) endpoint. */
  solanaRpcUrl: clean(import.meta.env.VITE_SOLANA_RPC_URL),
  /** '' = same origin (Vite dev proxy / reverse proxy in prod). */
  apiUrl: (clean(import.meta.env.BACKEND_API_URL) ?? '').replace(/\/$/, ''),
}
