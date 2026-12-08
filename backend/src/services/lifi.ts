import { HttpError } from "../lib/errors";

/**
 * LI.FI, for cross-chain swaps only (Solana ↔ Ethereum, Base, Arbitrum…): it picks the bridge and
 * builds the transaction. Swaps inside Solana go through Jupiter instead.
 */

export interface LifiClientOptions {
  /** Optional: without one LI.FI still answers, under a lower rate limit. */
  apiKey?: string;
  /** Shows up in LI.FI's dashboard as the app that sent the swap. */
  integrator: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface QuoteParams {
  /** LI.FI chain ids or keys ("SOL", "BAS", 8453…). */
  fromChain: string;
  toChain: string;
  fromToken: string;
  toToken: string;
  /** In the from-token's smallest unit. */
  fromAmount: string;
  fromAddress: string;
  toAddress: string;
  /** 0.005 = 0.5%. */
  slippage: number;
}

interface LifiToken {
  address: string;
  chainId: number;
  symbol: string;
  decimals: number;
  priceUSD?: string;
  logoURI?: string;
}

interface LifiCost {
  amountUSD?: string;
}

/** The parts of LI.FI's /v1/quote response we use. */
export interface LifiQuote {
  id: string;
  tool: string;
  toolDetails?: { name?: string; logoURI?: string };
  action: { fromToken: LifiToken; toToken: LifiToken; slippage: number; fromAddress?: string; toAddress?: string };
  estimate: {
    fromAmount: string;
    toAmount: string;
    toAmountMin: string;
    fromAmountUSD?: string;
    toAmountUSD?: string;
    executionDuration?: number;
    feeCosts?: LifiCost[];
    gasCosts?: LifiCost[];
  };
  /** On Solana, `data` is the whole serialized transaction in base64, ready to sign. */
  transactionRequest?: { data?: string };
}

/** Quotes come back with a transaction already built for the user's wallet; the server never signs anything. */
export class LifiClient {
  private readonly base = "https://li.quest/v1";
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly opts: LifiClientOptions) {
    this.fetchImpl = opts.fetch ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  get hasApiKey() {
    return !!this.opts.apiKey;
  }

  quote(p: QuoteParams): Promise<LifiQuote> {
    const { slippage, ...rest } = p;
    return this.request<LifiQuote>("/quote", { ...rest, slippage: String(slippage), integrator: this.opts.integrator });
  }

  /** Where a cross-chain transfer is: PENDING until the destination chain has received it. */
  async status(p: { txHash: string; fromChain: string; toChain: string }): Promise<LifiStatus> {
    try {
      return await this.request<LifiStatus>("/status", p);
    } catch (err) {
      // LI.FI answers 404 until it has indexed the source transaction.
      if (err instanceof HttpError && err.status === 404) return { status: "NOT_FOUND" };
      throw err;
    }
  }

  private async request<T>(path: string, query: Record<string, string>): Promise<T> {
    const url = new URL(`${this.base}${path}`);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
    const headers: Record<string, string> = { accept: "application/json" };
    if (this.opts.apiKey) headers["x-lifi-api-key"] = this.opts.apiKey;

    let res: Response;
    try {
      res = await this.fetchImpl(url, { headers, signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (err) {
      const timedOut = err instanceof DOMException && err.name === "TimeoutError";
      throw new HttpError(504, "UPSTREAM_ERROR", timedOut ? "LI.FI timed out" : "LI.FI is unreachable");
    }
    if (res.ok) return (await res.json()) as T;

    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    const message = body?.message ?? `LI.FI responded ${res.status}`;
    if (res.status === 429) throw new HttpError(429, "RATE_LIMITED", "LI.FI rate limit reached. Try again in a moment.");
    // 404 = no route for this pair or amount.
    if (res.status === 404) throw new HttpError(404, "NOT_FOUND", message);
    if (res.status === 400 || res.status === 422) throw new HttpError(400, "BAD_REQUEST", message);
    throw new HttpError(502, "UPSTREAM_ERROR", message);
  }
}

export interface LifiStatus {
  status: "NOT_FOUND" | "INVALID" | "PENDING" | "DONE" | "FAILED";
  substatus?: string;
  substatusMessage?: string;
  receiving?: { txHash?: string; txLink?: string };
  lifiExplorerLink?: string;
}
