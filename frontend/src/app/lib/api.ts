import { getAccessToken, getIdentityToken } from '@privy-io/react-auth'
import { env } from '../env'

/** Mirrors the backend's `{ error: { code, message } }` envelope. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
  /** The endpoint needs a higher CoinGecko plan than the backend's key has. */
  get planRequired() {
    return this.code === 'PLAN_REQUIRED'
  }
}

type Params = Record<string, string | number | boolean | undefined | null>

export function qs(params: Params) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v))
  const s = sp.toString()
  return s ? `?${s}` : ''
}

/**
 * Fetch against the backend. Attaches the Privy access token (refreshed by the
 * SDK when it nears expiry) and, when asked, the identity token. `anon` calls
 * go to the public endpoints and send no token at all.
 */
export async function api<T>(path: string, init: RequestInit & { identity?: boolean; json?: unknown; anon?: boolean } = {}): Promise<T> {
  const { identity, json, anon, ...rest } = init
  const headers = new Headers(rest.headers)

  if (!anon) {
    const token = await getAccessToken()
    if (!token) throw new ApiError(401, 'UNAUTHORIZED', 'Connect a wallet to see this')
    headers.set('authorization', `Bearer ${token}`)
  }
  if (identity) {
    const idToken = await getIdentityToken()
    if (idToken) headers.set('privy-id-token', idToken)
  }
  if (json !== undefined) headers.set('content-type', 'application/json')

  let res: Response
  try {
    res = await fetch(env.apiUrl + path, { ...rest, headers, body: json !== undefined ? JSON.stringify(json) : rest.body })
  } catch {
    throw new ApiError(0, 'NETWORK', 'Can’t reach the API. Is the backend running?')
  }
  if (res.status === 204) return undefined as T

  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const fallback =
      res.status >= 500 && !body ? 'The API is unavailable. Is the backend running?' : `Request failed (${res.status})`
    throw new ApiError(res.status, body?.error?.code ?? 'INTERNAL', body?.error?.message ?? fallback)
  }
  return body as T
}
