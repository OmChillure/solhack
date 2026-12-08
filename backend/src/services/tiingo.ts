import { HttpError } from "../lib/errors";

/**
 * Tiingo end-of-day stock prices (api.tiingo.com), adjusted for splits and dividends. The free plan
 * allows about 50 requests an hour and 1,000 a day, so the funds job rations its calls.
 */

export interface TiingoClientOptions {
  apiKey: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export class TiingoClient {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly opts: TiingoClientOptions) {
    this.fetchImpl = opts.fetch ?? fetch;
  }

  /**
   * Daily adjusted closes since `startDate` (YYYY-MM-DD) as [time ms, price], oldest first. Null when
   * Tiingo doesn't have the ticker. Throws 429 once the plan's requests are used up, 401 for a bad key.
   */
  async daily(ticker: string, startDate: string): Promise<[number, number][] | null> {
    const symbol = ticker.replace(/[./]/g, "-").toLowerCase(); // BRK.B → brk-b
    let res: Response;
    try {
      res = await this.fetchImpl(`https://api.tiingo.com/tiingo/daily/${encodeURIComponent(symbol)}/prices?startDate=${startDate}`, {
        headers: { accept: "application/json", authorization: `Token ${this.opts.apiKey}` },
        signal: AbortSignal.timeout(this.opts.timeoutMs ?? 20_000),
      });
    } catch (err) {
      throw new HttpError(502, "UPSTREAM_ERROR", `Tiingo unreachable: ${err instanceof Error ? err.message : String(err)}`);
    }
    const body = (await res.json().catch(() => null)) as { date: string; adjClose?: number | null }[] | { detail?: string } | null;
    // Errors come as { detail }, sometimes with a 200: read the words as well as the status.
    const detail = body && !Array.isArray(body) ? String(body.detail ?? "") : "";
    if (res.status === 429 || /allocation|limit/i.test(detail)) throw new HttpError(429, "RATE_LIMITED", "Tiingo's request allowance is used up");
    if (res.status === 401 || res.status === 403 || /token/i.test(detail)) throw new HttpError(401, "UPSTREAM_ERROR", "Tiingo rejected the API key");
    if (res.status === 404 || /not found/i.test(detail)) return null;
    if (!res.ok || !Array.isArray(body)) throw new HttpError(502, "UPSTREAM_ERROR", `Tiingo returned ${res.status}`);
    return body.flatMap((r) => (typeof r.adjClose === "number" && r.adjClose > 0 ? [[Date.parse(r.date), r.adjClose] as [number, number]] : []));
  }
}
