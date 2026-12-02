import { HttpError } from "../../lib/errors";
import { TtlCache } from "../../lib/cache";

export type CoinGeckoPlan = "demo" | "pro";
export type Query = Record<string, string | number | boolean | undefined | null>;

export interface CoinGeckoClientOptions {
  apiKey: string;
  plan: CoinGeckoPlan;
  /** Injected in tests. */
  fetch?: typeof fetch;
  cache?: TtlCache;
  timeoutMs?: number;
}

const BASE = {
  demo: { url: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key" },
  pro: { url: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" },
} as const;

/** Cache lifetimes (ms) — tuned to how often CoinGecko itself refreshes each dataset. */
export const TTL = {
  static: 6 * 60 * 60_000, // lists of ids / categories
  slow: 5 * 60_000, // charts, details, categories with market data
  market: 60_000, // market tables, prices
  live: 15_000, // trades, onchain prices
  none: 0,
} as const;

/**
 * Server-side CoinGecko client. The API key never leaves the backend (leaking it
 * disqualifies a hackathon entry). Responses are cached + de-duplicated per URL.
 */
export class CoinGeckoClient {
  readonly plan: CoinGeckoPlan;
  private readonly base: (typeof BASE)[CoinGeckoPlan];
  private readonly fetchImpl: typeof fetch;
  private readonly cache: TtlCache;
  private readonly timeoutMs: number;

  constructor(private readonly opts: CoinGeckoClientOptions) {
    this.plan = opts.plan;
    this.base = BASE[opts.plan];
    this.fetchImpl = opts.fetch ?? fetch;
    this.cache = opts.cache ?? new TtlCache();
    this.timeoutMs = opts.timeoutMs ?? 15_000;
  }

  buildUrl(path: string, query: Query = {}) {
    const url = new URL(this.base.url + (path.startsWith("/") ? path : `/${path}`));
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, String(v));
    }
    url.searchParams.sort(); // stable cache keys
    return url;
  }

  get<T = unknown>(path: string, query: Query = {}, ttlMs: number = TTL.market): Promise<T> {
    const url = this.buildUrl(path, query);
    return this.cache.wrap(url.toString(), ttlMs, () => this.request<T>(url));
  }

  private async request<T>(url: URL): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        headers: { accept: "application/json", [this.base.header]: this.opts.apiKey },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === "TimeoutError";
      throw new HttpError(504, "UPSTREAM_ERROR", timedOut ? "CoinGecko timed out" : "CoinGecko is unreachable");
    }

    if (res.ok) return (await res.json()) as T;
    throw await toHttpError(res);
  }
}

/** Normalise CoinGecko's several error body shapes into our error contract. */
async function toHttpError(res: Response): Promise<HttpError> {
  const body = (await res.json().catch(() => null)) as
    | { status?: { error_code?: number; error_message?: string }; error?: string | { status?: string }; errors?: { title?: string; detail?: string }[] }
    | null;
  const message =
    body?.status?.error_message ??
    (typeof body?.error === "string" ? body.error : undefined) ??
    body?.errors?.[0]?.detail ??
    body?.errors?.[0]?.title ??
    `CoinGecko responded ${res.status}`;

  if (res.status === 429) return new HttpError(429, "RATE_LIMITED", "CoinGecko rate limit reached — try again shortly");
  if (res.status === 404) return new HttpError(404, "NOT_FOUND", message);
  if (res.status === 400 || res.status === 422) return new HttpError(400, "BAD_REQUEST", message);
  if (res.status === 401 || res.status === 403) {
    // Plan-gated endpoints answer 401 with "exclusive to … plan" — surface that distinctly
    // so the UI can show "needs a paid plan" instead of a generic failure.
    if (/plan|upgrade|exclusive|subscri/i.test(message)) return new HttpError(403, "PLAN_REQUIRED", message);
    return new HttpError(502, "UPSTREAM_ERROR", `CoinGecko rejected the API key: ${message}`);
  }
  return new HttpError(502, "UPSTREAM_ERROR", message);
}
