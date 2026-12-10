import { HttpError } from "../lib/errors";

/**
 * Jupiter Swap API V2 (meta-aggregator): Jupiter's own router, DFlow and OKX, plus market makers
 * quoting on request (JupiterZ). The market makers are what make Ondo and Securitize stock tokens
 * tradable at fair prices on Solana. Works without a key at a low rate; a free key from
 * developers.jup.ag/portal raises it.
 */

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOL_MINT = "So11111111111111111111111111111111111111112";

export interface JupiterClientOptions {
  apiKey?: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface OrderParams {
  inputMint: string;
  outputMint: string;
  /** In the input token's smallest unit. */
  amount: string;
  /** The wallet that will sign. Without it the order is a quote only (no transaction). */
  taker?: string;
}

/** The parts of /swap/v2/order we use. */
export interface JupiterOrder {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  /** Least the taker receives after slippage. */
  otherAmountThreshold: string;
  slippageBps: number;
  feeBps: number;
  /** Unsigned transaction, base64; null without a taker. Market-maker fills are co-signed at /execute. */
  transaction: string | null;
  requestId: string;
  /** "jupiterz" (market maker), "metis" (Jupiter's router), "dflow", "okx"… */
  router: string;
  swapType?: string;
  /** Jupiter pays the network fee. */
  gasless?: boolean;
  inUsdValue?: number | null;
  outUsdValue?: number | null;
  signatureFeeLamports?: number;
  prioritizationFeeLamports?: number;
  rentFeeLamports?: number;
  error?: string | null;
  errorMessage?: string | null;
}

export interface JupiterExecuteResult {
  status: "Success" | "Failed";
  signature?: string;
  code?: number;
  error?: string;
  /** Raw amounts that actually moved, when Jupiter reports them. */
  inputAmountResult?: string;
  outputAmountResult?: string;
}

export interface JupiterToken {
  id: string;
  symbol: string;
  name?: string;
  decimals: number;
  icon?: string | null;
  usdPrice?: number | null;
  /** "verified", and the issuer for stock tokens: "xstocks", "ondo", "backpack". */
  tags?: string[];
  stats24h?: { priceChange?: number | null; buyVolume?: number | null; sellVolume?: number | null } | null;
}

export class JupiterClient {
  private readonly base = "https://api.jup.ag";
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly opts: JupiterClientOptions = {}) {
    this.fetchImpl = opts.fetch ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  get hasApiKey() {
    return !!this.opts.apiKey;
  }

  /** A quote, and with a taker the transaction for it. Throws 404 when no route fills the amount. */
  async order(p: OrderParams): Promise<JupiterOrder> {
    const q = new URLSearchParams({ inputMint: p.inputMint, outputMint: p.outputMint, amount: p.amount });
    if (p.taker) q.set("taker", p.taker);
    const order = await this.request<JupiterOrder>(`/swap/v2/order?${q}`);
    if (!order.outAmount || order.outAmount === "0" || order.error || order.errorMessage) {
      throw new HttpError(404, "NOT_FOUND", order.errorMessage ?? order.error ?? "No route for this swap");
    }
    return order;
  }

  /** Sends a signed order transaction; Jupiter adds the market maker's signature and lands it. */
  execute(signedTransaction: string, requestId: string): Promise<JupiterExecuteResult> {
    return this.request<JupiterExecuteResult>("/swap/v2/execute", { signedTransaction, requestId });
  }

  /** Token facts (decimals above all) for up to 100 mints per request. */
  async tokens(mints: string[]): Promise<Map<string, JupiterToken>> {
    const out = new Map<string, JupiterToken>();
    const unique = [...new Set(mints)];
    for (let i = 0; i < unique.length; i += 100) {
      const rows = await this.request<JupiterToken[]>(`/tokens/v2/search?query=${encodeURIComponent(unique.slice(i, i + 100).join(","))}`);
      for (const t of rows) out.set(t.id, t);
    }
    return out;
  }

  /** Every token Jupiter has verified: a few thousand, in one request. */
  verified(): Promise<JupiterToken[]> {
    return this.request<JupiterToken[]>("/tokens/v2/tag?query=verified");
  }

  private async request<T>(path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (body) headers["content-type"] = "application/json";
    if (this.opts.apiKey) headers["x-api-key"] = this.opts.apiKey;

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.base}${path}`, {
        method: body ? "POST" : "GET",
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === "TimeoutError";
      throw new HttpError(504, "UPSTREAM_ERROR", timedOut ? "Jupiter timed out" : "Jupiter is unreachable");
    }

    if (res.ok) return (await res.json()) as T;

    const data = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
    const message = data?.error ?? data?.message ?? `Jupiter responded ${res.status}`;
    if (res.status === 429) throw new HttpError(429, "RATE_LIMITED", "Jupiter rate limit reached. Try again in a moment.");
    if (res.status === 400 || res.status === 422) throw new HttpError(400, "BAD_REQUEST", message);
    if (res.status === 404) throw new HttpError(404, "NOT_FOUND", message);
    throw new HttpError(502, "UPSTREAM_ERROR", message);
  }
}
