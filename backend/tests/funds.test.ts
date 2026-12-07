import { describe, expect, test } from "bun:test";
import { deflateRawSync } from "node:zlib";
import { fundsRepo } from "../src/db/funds";
import { FUNDS, capWeights, fill, listingProblem, overlap, pool, rankBuys, rankHoldings, rebalance, type BlendFund, type CopyFund } from "../src/services/funds/baskets";
import { isDue, runFundsIngest } from "../src/services/funds/job";
import { BuyChecker, changeOver, companyName, fetchUniverse, pickToken, quoteOrder, tickerOf, type StockToken } from "../src/services/funds/market";
import { cleanTicker, parseArkCsv, parseCsv, parseGlobalXCsv, parseIsharesCsv, parseSpdrXlsx, tickerKey, type Snapshot } from "../src/services/funds/sources";
import { CoinGeckoClient } from "../src/services/coingecko";
import { JupiterClient } from "../src/services/jupiter";
import { fakeFetch, makeApp, type Route } from "./helpers";

/* ── fixtures: trimmed copies of the real files' layouts ── */

const ARKK_CSV = `date,fund,company,ticker,cusip,shares,"market value ($)","weight (%)"
12/04/2026,ARKK,"TESLA INC",TSLA,88160R101,"1,000,000","$400,000,000.00",10.00%
12/04/2026,ARKK,"COINBASE GLOBAL INC -CLASS A",COIN,19260Q107,"1,200,000","$360,000,000.00",9.00%
12/04/2026,ARKK,"ROKU INC",ROKU,77543R102,"4,000,000","$320,000,000.00",8.00%
12/04/2026,ARKK,"PALANTIR TECHNOLOGIES INC",PLTR,69608A108,"1,750,000","$280,000,000.00",7.00%
12/04/2026,ARKK,"ROBINHOOD MARKETS INC",HOOD,770700102,"2,000,000","$240,000,000.00",6.00%
12/04/2026,ARKK,"CRISPR THERAPEUTICS AG",CRSP,H17182108,"4,000,000","$200,000,000.00",5.00%
12/04/2026,ARKK,"SHOPIFY INC",SHOP,82509L107,"1,600,000","$200,000,000.00",5.00%
12/04/2026,ARKK,"ADVANCED MICRO DEVICES",AMD,007903107,"1,000,000","$160,000,000.00",4.00%
12/04/2026,ARKK,"NVIDIA CORP",NVDA,67066G104,"1,000,000","$160,000,000.00",4.00%
12/04/2026,ARKK,"APPLE INC",AAPL,037833100,"500,000","$120,000,000.00",3.00%
12/04/2026,ARKK,"MICROSOFT CORP",MSFT,594918104,"250,000","$120,000,000.00",3.00%
12/04/2026,ARKK,"AMAZON COM INC",AMZN,023135106,"400,000","$80,000,000.00",2.00%
12/04/2026,ARKK,"ALPHABET INC-CL A",GOOGL,02079K305,"250,000","$80,000,000.00",2.00%
12/04/2026,ARKK,"BROADCOM INC",AVGO,11135F101,"200,000","$80,000,000.00",2.00%
12/04/2026,ARKK,"OPENAI (PRIVATE)",,,"1","$40,000,000.00",1.00%

"Investors should carefully consider the investment objectives and risks."`;

const IVV_CSV = `iShares Core S&P 500 ETF
Fund Holdings as of,"Dec 04, 2026"
Inception Date,"May 15, 2000"
Shares Outstanding,"1,000,000,000.00"
Stock,"-"
Bond,"-"
Cash,"-"
Other,"-"

Ticker,Name,Type,Sector,Asset Class,Market Value,Notional Value,Quantity,Price,Location,Exchange,Currency,FX Rate,Market Currency,Accrual Date,Notional Weight,Market Weight
"NVDA","NVIDIA","EQUITY","Information Technology","Equity","70,000","70,000","500","140.00","United States","NASDAQ","USD","1.00","USD","-","7.00","7.00"
"AAPL","APPLE","EQUITY","Information Technology","Equity","65,000","65,000","190","342.00","United States","NASDAQ","USD","1.00","USD","-","6.50","6.50"
"MSFT","MICROSOFT CORP","EQUITY","Information Technology","Equity","60,000","60,000","133","450.00","United States","NASDAQ","USD","1.00","USD","-","6.00","6.00"
"AMZN","AMAZON COM INC","EQUITY","Consumer Discretionary","Equity","40,000","40,000","170","235.00","United States","NASDAQ","USD","1.00","USD","-","4.00","4.00"
"GOOGL","ALPHABET INC CLASS A","EQUITY","Communication","Equity","35,000","35,000","110","318.00","United States","NASDAQ","USD","1.00","USD","-","3.50","3.50"
"BRKB","BERKSHIRE HATHAWAY INC CLASS B","EQUITY","Financials","Equity","20,000","20,000","40","500.00","United States","New York Stock Exchange Inc.","USD","1.00","USD","-","2.00","2.00"
"XTSLA","BLK CSH FND TREASURY SL AGENCY","MONEY MARKET","Cash and/or Derivatives","Money Market","5,000","5,000","5,000","1.00","United States","-","USD","1.00","USD","-","0.50","0.50"

"The content contained herein is owned or licensed by BlackRock."`;

const GURU_CSV = `Global X Guru Index ETF
Fund Holdings Data as of 12/04/2026
% of Net Assets,Ticker,Name,SEDOL,Market Price ($),Shares Held,Market Value ($)
0.02,"",OTHER PAYABLE & RECEIVABLES,"",1.0,"11,484.03","11,484.03"
1.59,NAMS,NEWAMSTERDAM PHARMA CO NV,BP8JSP4,25.3,"36,072.00","912,621.60"
1.09,NVDA,NVIDIA CORP,2379504,138.81,"4,499.00","624,506.19"
"The information contained herein may not be reproduced."`;

/** A minimal .xlsx (zip of two XML parts) shaped like SPDR's holdings file. */
function spdrXlsx(rows: string[][]): Uint8Array {
  const strings: string[] = [];
  const sid = (s: string) => (strings.includes(s) ? strings.indexOf(s) : strings.push(s) - 1);
  const cols = "ABCDEFGH";
  const sheet = `<?xml version="1.0"?><worksheet><sheetData>${rows
    .map(
      (r, i) =>
        `<row r="${i + 1}">${r
          .map((v, j) =>
            /^-?\d+(\.\d+)?(E\d+)?$/.test(v) ? `<c r="${cols[j]}${i + 1}" t="n"><v>${v}</v></c>` : `<c r="${cols[j]}${i + 1}" t="s"><v>${sid(v)}</v></c>`,
          )
          .join("")}</row>`,
    )
    .join("")}</sheetData></worksheet>`;
  const shared = `<?xml version="1.0"?><sst>${strings.map((s) => `<si><t>${s.replace(/&/g, "&amp;")}</t></si>`).join("")}</sst>`;
  return zip({ "xl/sharedStrings.xml": shared, "xl/worksheets/sheet1.xml": sheet });
}

function zip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = enc.encode(name);
    const data = new Uint8Array(deflateRawSync(enc.encode(content)));
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(18, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(20, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    locals.push(local);
    central.push(cd);
    offset += local.length;
  }
  const cdSize = central.reduce((a, c) => a + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, central.length, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  return new Uint8Array(Buffer.concat([...locals, ...central, end]));
}

const XLK_XLSX = spdrXlsx([
  ["Fund Name:", "Technology Select Sector SPDR"],
  ["Ticker Symbol:", "XLK"],
  ["Holdings:", "As of 03-Dec-2026"],
  ["Name", "Ticker", "Identifier", "SEDOL", "Weight", "Sector", "Shares Held", "Local Currency"],
  ["APPLE INC", "AAPL", "037833100", "2046251", "16.5", "-", "5.4663941E7", "USD"],
  ["NVIDIA CORP", "NVDA", "67066G104", "2379504", "11.9", "-", "9.0643416E7", "USD"],
  ["MICROSOFT CORP", "MSFT", "594918104", "2588173", "11.3", "-", "2.7813166E7", "USD"],
  ["BROADCOM INC", "AVGO", "11135F101", "BDZ78H9", "5.2", "-", "1.2E7", "USD"],
  ["ADVANCED MICRO DEVICES", "AMD", "007903107", "2007849", "3.1", "-", "9.1E6", "USD"],
  ["PALANTIR TECHNOLOGIES INC", "PLTR", "69608A108", "BN78DQ4", "2.9", "-", "1.1E7", "USD"],
  ["US DOLLAR", "CASH_USD", "-", "-", "0.1", "-", "1", "USD"],
]);


/* ── fake CoinGecko + Jupiter ── */

type Tok = { cat: string; route: "ok" | "none" | "costly"; volume?: number; solana?: false };
const XS = "xstocks-ecosystem";
const BP = "backpack-securities-ecosystem";
const SEC = "securitize-ecosystem";
const ONDO = "ondo-tokenized-assets";
/**
 * Each stock's tokens. ROKU: xStocks has no route, Ondo is costly. HOOD: xStocks doesn't trade and
 * has no route, Backpack works (so xStocks is never quoted). CRSP: no token. BRK.B: Jupiter has no route.
 */
const STOCKS: Record<string, Tok[]> = {
  TSLA: [{ cat: XS, route: "ok" }],
  COIN: [{ cat: XS, route: "ok" }],
  ROKU: [
    { cat: XS, route: "none" },
    { cat: ONDO, route: "costly" },
  ],
  PLTR: [{ cat: XS, route: "ok" }],
  HOOD: [
    { cat: XS, route: "none", volume: 0 },
    { cat: BP, route: "ok" },
  ],
  SHOP: [{ cat: SEC, route: "ok" }],
  AMD: [{ cat: XS, route: "ok" }],
  NVDA: [
    { cat: XS, route: "ok" },
    { cat: ONDO, route: "ok", solana: false }, // not on Solana: ignored
  ],
  AAPL: [{ cat: XS, route: "ok" }],
  MSFT: [{ cat: XS, route: "ok" }],
  AMZN: [{ cat: XS, route: "ok" }],
  GOOGL: [{ cat: XS, route: "ok" }],
  "BRK.B": [{ cat: XS, route: "none" }],
  AVGO: [{ cat: XS, route: "ok" }],
};
const tag = (cat: string) => cat.split("-")[0]!;
const coinId = (t: string, cat: string) => `${t.toLowerCase().replace(".", "-")}-${tag(cat)}`;
const mintOf = (t: string, cat: string) => `${tag(cat)}${t.replace(".", "")}${"1".repeat(40 - t.length - tag(cat).length)}`;
const symbolOf = (t: string, cat: string) => (cat === XS ? `${t.toLowerCase()}x` : cat === ONDO ? `${t.toLowerCase()}on` : t.toLowerCase());
const TOKENS = Object.entries(STOCKS).flatMap(([t, toks]) => toks.map((k) => ({ t, ...k, id: coinId(t, k.cat), mint: mintOf(t, k.cat) })));
const ROUTE = new Map(TOKENS.map((k) => [k.mint, k.route]));

const COINGECKO: Record<string, Route> = {
  "/coins/list": () =>
    Response.json([...TOKENS.map((k) => ({ id: k.id, platforms: k.solana === false ? { ethereum: "0xabc" } : { solana: k.mint } })), { id: "bitcoin", platforms: {} }]),
  "/coins/markets": (url) =>
    url.searchParams.has("ids")
      ? Response.json(
          url.searchParams.get("ids")!.split(",").map((id) => ({ id, current_price: 100, price_change_percentage_24h: 2 })),
        )
      : Response.json(
      TOKENS.filter((k) => k.cat === url.searchParams.get("category")).map((k) => ({
        id: k.id,
        symbol: symbolOf(k.t, k.cat),
        name: k.cat === XS ? `${k.t} Corp xStock` : `${k.t} Corp (${tag(k.cat)})`,
        image: null,
        current_price: 100,
        price_change_percentage_24h: 2,
        total_volume: k.volume ?? 50_000,
      })),
    ),
};

/**
 * Daily price history: $44 a year ago, $55 six months ago, $88 three months ago, $100 a month ago,
 * $110 now (so +150%, +100%, +25%, +10%). xStocks tokens go back 400 days; the other issuers' only 60.
 */
const DAY_MS = 86_400_000;
const priceDaysAgo = (d: number) => (d > 365 ? 44 : d > 180 ? 55 : d > 90 ? 88 : d > 30 ? 100 : 110);
const CHARTS: Record<string, Route> = Object.fromEntries(
  TOKENS.map((k) => [
    `/coins/${k.id}/market_chart`,
    () => {
      const days = k.cat === XS ? 400 : 60;
      const now = Date.now();
      return Response.json({ prices: Array.from({ length: days + 1 }, (_, i) => [now - (days - i) * DAY_MS, priceDaysAgo(days - i)]) });
    },
  ]),
);

/** $1,000 buys 10 tokens at $100 (no cost), or 5% fewer for a costly route. Every token has 8 decimals. */
const JUPITER: Record<string, Route> = {
  "/tokens/v2/search": (url) => {
    const mints = url.searchParams.get("query")!.split(",");
    return Response.json(TOKENS.filter((k) => mints.includes(k.mint)).map((k) => ({ id: k.mint, symbol: symbolOf(k.t, k.cat), decimals: 8, usdPrice: 100 })));
  },
  "/swap/v2/order": (url) => {
    const route = ROUTE.get(url.searchParams.get("outputMint")!);
    if (route === undefined) return Response.json({ error: "Invalid outputMint" }, { status: 400 });
    if (route === "none") return Response.json({ inAmount: "1000000000", outAmount: "0", transaction: null, requestId: "r", error: "No routes found" });
    const tokens = route === "costly" ? 9.5 : 10;
    return Response.json({
      inAmount: "1000000000",
      outAmount: String(tokens * 1e8),
      otherAmountThreshold: "0",
      feeBps: 2,
      transaction: null,
      requestId: "r",
      router: "jupiterz",
      inUsdValue: 1000,
      outUsdValue: tokens * 100,
    });
  },
};

const clients = (impl: typeof fetch) => ({
  coingecko: new CoinGeckoClient({ apiKey: "cg", plan: "pro", fetch: impl }),
  jupiter: new JupiterClient({ fetch: impl }),
  checkGapMs: 0,
  checkBackoffMs: 0,
});

const SOURCES: Record<string, Route> = {
  "/fund-documents/funds-etf-csv/ARK_INNOVATION_ETF_ARKK_HOLDINGS.csv": () => new Response(ARKK_CSV),
  "/us/products/239726/fund/latest-holdings.csv": () => new Response(IVV_CSV),
  "/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlk.xlsx": () => new Response(XLK_XLSX),
  "/api/v2/etf/trades": (url) =>
    Response.json({
      trades:
        url.searchParams.get("symbol") === "ARKK"
          ? [
              { fund: "ARKK", date: "2026-12-04", ticker: "TSLA", company: "Tesla", direction: "Buy", shares: 1000, etf_percent: 0.1 },
              { fund: "ARKK", date: "2026-12-03", ticker: "PLTR", company: "Palantir", direction: "Buy", shares: 5000, etf_percent: 0.2 },
              { fund: "ARKK", date: "2026-12-03", ticker: "COIN", company: "Coinbase", direction: "Sell", shares: 100, etf_percent: 0.01 },
            ]
          : [],
    }),
};

const NOW = new Date("2026-12-07T12:00:00Z");
const ALL = { ...SOURCES, ...COINGECKO, ...CHARTS, ...JUPITER };

const token = (key: string, o: Partial<StockToken> = {}): StockToken => ({
  key,
  ticker: key,
  issuer: "xstocks",
  coinId: key,
  mint: `${key}-${o.issuer ?? "xstocks"}`,
  symbol: `${key}x`,
  name: key,
  icon: null,
  volume24h: 1000,
  decimals: 8,
  cost1k: 0.2,
  routable: true,
  checkedAt: null,
  ...o,
});

const snap = (fund: string, rows: [string, number, number?][], asOf = "2026-12-04"): Snapshot => ({
  fund,
  source: "ishares",
  asOf,
  holdings: rows.map(([ticker, weight, value]) => ({ ticker, name: ticker, weight, shares: value ?? null, price: value ? 1 : null, sector: null })),
});

/* ── tests ── */

describe("funds: parsing issuer files", () => {
  test("CSV handles quotes, doubled quotes and CRLF", () => {
    expect(parseCsv('a,"b,c","d ""e"""\r\n1,2,3')).toEqual([
      ["a", "b,c", 'd "e"'],
      ["1", "2", "3"],
    ]);
  });

  test("tickers: share classes normalise, cash and foreign codes drop, GOOG joins GOOGL", () => {
    expect(cleanTicker("BRK/B")).toBe("BRK.B");
    expect(cleanTicker(" tsla ")).toBe("TSLA");
    expect(cleanTicker("")).toBeNull();
    expect(cleanTicker("3690 HK")).toBeNull();
    expect(cleanTicker("CASH")).toBeNull();
    expect(tickerKey("BRK.B")).toBe("BRKB");
    expect(tickerKey("GOOG")).toBe("GOOGL");
  });

  test("ARK CSV: date, $ and % values, private rows without a ticker skipped", () => {
    const s = parseArkCsv("ARKK", ARKK_CSV);
    expect(s.asOf).toBe("2026-12-04");
    expect(s.holdings.length).toBe(14);
    expect(s.holdings[0]).toMatchObject({ ticker: "TSLA", weight: 10, shares: 1_000_000, price: 400 });
  });

  test("iShares CSV: skips the preamble, uses Market Weight, keeps only equities", () => {
    const s = parseIsharesCsv("IVV", IVV_CSV);
    expect(s.asOf).toBe("2026-12-04");
    expect(s.holdings.map((h) => h.ticker)).toEqual(["NVDA", "AAPL", "MSFT", "AMZN", "GOOGL", "BRKB"]);
    expect(s.holdings[0]).toMatchObject({ weight: 7, sector: "Information Technology", price: 140, name: "Nvidia" });
  });

  test("SPDR xlsx: reads the zipped sheet, date and weights", () => {
    const s = parseSpdrXlsx("XLK", XLK_XLSX);
    expect(s.asOf).toBe("2026-12-03");
    expect(s.holdings.map((h) => h.ticker)).toEqual(["AAPL", "NVDA", "MSFT", "AVGO", "AMD", "PLTR"]);
    expect(s.holdings[0]!.shares).toBe(54_663_941);
  });

  test("Global X CSV: date from the second line, cash rows skipped", () => {
    const s = parseGlobalXCsv("GURU", GURU_CSV);
    expect(s.asOf).toBe("2026-12-04");
    expect(s.holdings.map((h) => h.ticker)).toEqual(["NAMS", "NVDA"]);
  });
});

describe("funds: tokens and buy checks", () => {
  test("token symbols and names map back to the stock", () => {
    expect(tickerOf("xstocks", "nvdax")).toBe("NVDA");
    expect(tickerOf("xstocks", "nflxx")).toBe("NFLX");
    expect(tickerOf("ondo", "onon")).toBe("ON");
    expect(tickerOf("backpack", "mu")).toBe("MU");
    expect(companyName("NVIDIA xStock")).toBe("NVIDIA");
    expect(companyName("Circle Internet Group (Ondo Tokenized Stock)")).toBe("Circle Internet Group");
  });

  test("universe: the four issuers' Solana tokens from CoinGecko", async () => {
    const { impl, calls } = fakeFetch(COINGECKO);
    const { tokens, prices } = await fetchUniverse(new CoinGeckoClient({ apiKey: "k", plan: "pro", fetch: impl }));
    expect(tokens.length).toBe(TOKENS.length - 1); // NVDA's Ondo token isn't on Solana
    expect(tokens.find((t) => t.mint === mintOf("NVDA", XS))).toMatchObject({ key: "NVDA", ticker: "NVDA", symbol: "NVDAx", issuer: "xstocks", name: "NVDA Corp", volume24h: 50_000 });
    expect(tokens.find((t) => t.key === "BRKB")).toMatchObject({ ticker: "BRK.B" });
    expect(prices.get(coinId("TSLA", XS))).toMatchObject({ usd: 100, change24h: 2 });
    expect(calls.length).toBe(5); // coin list, one page per issuer
  });

  test("price change over a period needs history reaching back that far", () => {
    const day = 86_400_000;
    const series = (days: number, price: (d: number) => number) => Array.from({ length: days + 1 }, (_, i) => [i * day, price(days - i)] as [number, number]);
    const s = series(200, (d) => (d > 90 ? 50 : 100));
    expect(changeOver(s, 180)).toBeCloseTo(100);
    expect(changeOver(s, 30)).toBeCloseTo(0);
    expect(changeOver(series(60, () => 100), 90)).toBeNull(); // the token is only 60 days old
    expect(changeOver(s, 365)).toBeNull(); // 200 days of history, no 1-year figure
    expect(changeOver([], 30)).toBeNull();
  });

  test("token pick: cheapest buyable issuer, else the reason", () => {
    expect(pickToken(undefined, 2)).toEqual({ reason: "no-token" });
    expect(pickToken([token("X", { cost1k: 0.8 }), token("X", { issuer: "backpack", cost1k: 0.3 })], 2)).toMatchObject({ token: { issuer: "backpack" } });
    expect(pickToken([token("X", { routable: false, cost1k: null }), token("X", { issuer: "ondo", routable: null, cost1k: null })], 2)).toEqual({ reason: "unchecked" });
    expect(pickToken([token("X", { routable: false, cost1k: null }), token("X", { issuer: "ondo", cost1k: 5 })], 2)).toEqual({ reason: "costly" });
    expect(pickToken([token("X", { routable: false, cost1k: null })], 2)).toEqual({ reason: "no-route" });
  });

  test("quote order: busiest token first", () => {
    const order = quoteOrder([
      token("X", { issuer: "securitize", volume24h: 0 }),
      token("X", { issuer: "ondo", volume24h: 9e9 }),
      token("X", { issuer: "xstocks", volume24h: 10 }),
      token("X", { issuer: "backpack", volume24h: null }),
    ]);
    expect(order.map((t) => t.issuer)).toEqual(["ondo", "xstocks", "securitize", "backpack"]);
  });

  test("buy cost values what Jupiter delivers at CoinGecko's price; no route or unknown token is null", async () => {
    const { impl, calls } = fakeFetch(JUPITER);
    const checker = new BuyChecker(new JupiterClient({ fetch: impl }), { gapMs: 0, backoffMs: 0 });
    expect(await checker.cost({ mint: mintOf("TSLA", XS), decimals: 8 }, 100)).toBeCloseTo(0);
    expect(await checker.cost({ mint: mintOf("ROKU", ONDO), decimals: 8 }, 100)).toBeCloseTo(5);
    // Without a CoinGecko price, Jupiter's own USD value.
    expect(await checker.cost({ mint: mintOf("ROKU", ONDO), decimals: 8 }, null)).toBeCloseTo(5);
    expect(await checker.cost({ mint: mintOf("ROKU", XS), decimals: 8 }, 100)).toBeNull();
    expect(await checker.cost({ mint: "unknown", decimals: 8 }, 100)).toBeNull();
    expect(calls[0]!.url.searchParams.get("amount")).toBe("1000000000"); // $1,000 of USDC
  });

  test("rate limits: backs off, then gives up for the run", async () => {
    const { impl, calls } = fakeFetch({ "/swap/v2/order": () => Response.json({ error: "Too many requests" }, { status: 429 }) });
    const checker = new BuyChecker(new JupiterClient({ fetch: impl }), { gapMs: 0, backoffMs: 0 });
    await expect(checker.cost({ mint: mintOf("TSLA", XS), decimals: 8 }, 100)).rejects.toMatchObject({ status: 429 });
    expect(checker.exhausted).toBe(true);
    expect(calls.length).toBe(3);
  });
});

describe("funds: basket rules", () => {
  test("capWeights caps, hands the excess on in proportion, and sums to 1", () => {
    const w = capWeights([50, 30, 10, 10], 0.4);
    expect(w[0]).toBeCloseTo(0.4);
    expect(w[1]).toBeCloseTo(0.36);
    expect(w[2]).toBeCloseTo(0.12);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    // A cap that can't be met falls back to equal weights.
    expect(capWeights([9, 1], 0.2)).toEqual([0.5, 0.5]);
  });

  test("pool: funds in one book count by dollar size", () => {
    // Fund A is $300 in A1; fund B is $100 split over A1 and B1.
    const p = pool([snap("A", [["A1", 100, 300]]), snap("B", [["A1", 50, 50], ["B1", 50, 50]])]);
    expect(p.get("A1")!.weight).toBeCloseTo(87.5);
    expect(p.get("B1")!.weight).toBeCloseTo(12.5);
  });

  test("rank: a copy keeps the fund's weights; a blend averages its books (0 where absent), stale funds left out", () => {
    const copyDef = FUNDS.find((f) => f.slug === "ark-innovation") as CopyFund;
    const blend = FUNDS.find((f) => f.slug === "smart-money") as BlendFund;
    const snaps = new Map([
      ["ARKK", snap("ARKK", [["AAA", 60], ["BBB", 40]])],
      ["DYNF", snap("DYNF", [["AAA", 30], ["CCC", 70]])],
    ]);
    expect(rankHoldings(copyDef, snaps, NOW).ranked.map((c) => [c.key, c.score])).toEqual([
      ["AAA", 60],
      ["BBB", 40],
    ]);
    const r = rankHoldings(blend, snaps, NOW);
    expect(r.ranked.map((c) => [c.key, c.score])).toEqual([
      ["AAA", 45],
      ["CCC", 35],
      ["BBB", 20],
    ]);
    expect(r.asOf).toBe("2026-12-04");
    expect(r.used).toEqual(["ARKK", "DYNF"]);
    snaps.set("DYNF", snap("DYNF", [["CCC", 100]], "2026-10-01"));
    expect(rankHoldings(blend, snaps, NOW).ranked.map((c) => c.key)).toEqual(["AAA", "BBB"]);
  });

  test("buys: bought by ARK and BlackRock beats a bigger buy by one; sells cancel", () => {
    const trade = (ticker: string, direction: "buy" | "sell", shares: number) => ({ fund: "ARKK", date: "2026-12-04", ticker, name: ticker, direction, shares, etfPercent: 0 });
    const prices = new Map([
      ["AAA", 10],
      ["BBB", 10],
      ["CCC", 10],
    ]);
    const before = snap("DYNF", [["AAA", 1, 100]]);
    const now = snap("DYNF", [["AAA", 1, 150]]);
    const ranked = rankBuys([trade("AAA", "buy", 10), trade("BBB", "buy", 1000), trade("CCC", "buy", 50), trade("CCC", "sell", 60)], now, before, prices);
    expect(ranked.map((c) => [c.key, c.score])).toEqual([
      ["AAA", 150],
      ["BBB", 10_000],
    ]);
  });

  test("fill: walks the ranking until full; coverage and copied are shares of the fund", () => {
    const def = { ...FUNDS[1]!, maxNames: 2, cap: 1 };
    const market = new Map([
      ["AAA", [token("AAA")]],
      ["BBB", [token("BBB", { cost1k: 5 })]],
      ["CCC", [token("CCC")]],
      ["DDD", [token("DDD")]],
    ]);
    const ranked = ["AAA", "BBB", "NOPE", "CCC", "DDD"].map((key, i) => ({ key, ticker: key, name: key, score: 10 - i }));
    const b = fill(def, ranked, market);
    expect(b.holdings.map((h) => [h.ticker, h.weight])).toEqual([
      ["AAA", 10 / 17],
      ["CCC", 7 / 17],
    ]);
    // NOPE has no token: 32 of 40 trades on Solana. AAA and CCC are held: 17 of 40.
    expect(b.coverage).toBeCloseTo(0.8);
    expect(b.copied).toBeCloseTo(17 / 40);
    expect(listingProblem(FUNDS[1]!, b, "2026-12-04", NOW)).toMatch(/Only 2 .*needs 12/);
    expect(listingProblem(FUNDS[1]!, { ...b, coverage: 0.6 }, "2026-12-04", NOW)).toBe("Only 60% of ARKK trades on Solana (needs 70%)");
    expect(listingProblem(FUNDS[1]!, { ...b, unchecked: 1 }, "2026-12-04", NOW)).toMatch(/Still checking/);
    expect(listingProblem(FUNDS[1]!, b, "2026-11-01", NOW)).toMatch(/hasn't published/);
  });

  test("fill: positions under 0.5% drop off the bottom", () => {
    const keys = ["A", "B", "C", "D", "E", "F", "G"];
    const market = new Map(keys.map((k) => [k, [token(k)]]));
    const ranked = keys.map((key, i) => ({ key, ticker: key, name: key, score: i < 5 ? 20 : 0.01 }));
    const b = fill({ ...FUNDS[1]!, maxNames: 10, cap: 1 }, ranked, market);
    expect(b.holdings.map((h) => h.ticker)).toEqual(["A", "B", "C", "D", "E"]);
    expect(b.holdings.every((h) => h.weight === 0.2)).toBe(true);
  });

  test("rebalance and overlap compare by token", () => {
    const h = (ticker: string, weight: number) => ({ ticker, symbol: `${ticker}x`, mint: ticker, coinId: ticker, issuer: "xstocks" as const, name: ticker, icon: null, weight, sourceWeight: null, cost1k: 0 });
    const moves = rebalance([h("A", 0.5), h("B", 0.5)], [h("A", 0.6), h("C", 0.4)]);
    expect(moves.map((m) => [m.ticker, m.kind])).toEqual([
      ["B", "out"],
      ["C", "in"],
      ["A", "up"],
    ]);
    expect(overlap([h("A", 0.5), h("B", 0.5)], [h("A", 0.6), h("C", 0.4)])).toBeCloseTo(0.5);
  });

  test("schedule: first run now, then daily after 8:15 PM New York; an hour after a failed or rate-limited run", () => {
    const at = (iso: string) => new Date(iso);
    expect(isDue(at("2026-12-07T15:00:00Z"), null)).toBe(true);
    const ok = (iso: string, pending = false) => ({ startedAt: at(iso), finishedAt: at(iso), ok: true, report: { pending } });
    // 8:00 PM New York = 01:00Z next day (EST, UTC-5).
    expect(isDue(at("2026-12-08T01:00:00Z"), ok("2026-12-07T15:00:00Z"))).toBe(false);
    expect(isDue(at("2026-12-08T01:20:00Z"), ok("2026-12-07T15:00:00Z"))).toBe(true);
    expect(isDue(at("2026-12-08T02:00:00Z"), ok("2026-12-08T01:20:00Z"))).toBe(false);
    expect(isDue(at("2026-12-07T15:30:00Z"), ok("2026-12-07T15:00:00Z", true))).toBe(false);
    expect(isDue(at("2026-12-07T16:30:00Z"), ok("2026-12-07T15:00:00Z", true))).toBe(true);
    const failed = { startedAt: at("2026-12-07T15:00:00Z"), finishedAt: at("2026-12-07T15:01:00Z"), ok: false };
    expect(isDue(at("2026-12-07T15:30:00Z"), failed)).toBe(false);
    expect(isDue(at("2026-12-07T16:30:00Z"), failed)).toBe(true);
  });
});

describe("funds: daily job + public API", () => {
  test("builds the baskets from the sources that answered and serves them without sign-in", async () => {
    const app = await makeApp({ routes: ALL });
    const { impl, calls } = fakeFetch(ALL);
    const report = await runFundsIngest({ db: app.db, ...clients(impl), fetch: impl, now: () => NOW });

    expect(report.snapshots.ARKK).toBe("2026-12-04 (14 stocks)");
    expect(report.snapshots.GURU).toMatch(/^failed/);
    expect(report.trades).toBe(3);
    expect(report.tokens).toBe(TOKENS.length - 1);
    expect(report.pending).toBe(false);
    // HOOD's xStocks token doesn't trade, so Backpack's was tried first and was enough.
    const quoted = calls.filter((c) => c.url.pathname === "/swap/v2/order").map((c) => c.url.searchParams.get("outputMint"));
    expect(quoted).toContain(mintOf("HOOD", BP));
    expect(quoted).not.toContain(mintOf("HOOD", XS));
    expect(quoted).not.toContain(mintOf("CRSP", XS));
    expect(calls.some((c) => c.url.pathname === "/tokens/v2/search")).toBe(true); // decimals, looked up once

    const list = await app.call("/api/public/funds");
    expect(list.status).toBe(200);
    expect(list.headers.get("x-data-source")).toContain("CoinGecko");
    const body = await list.json();
    const bySlug = Object.fromEntries(body.funds.map((f: { slug: string }) => [f.slug, f]));

    // ARKK: 65 of its 70% in stocks trades on Solana (CRSP doesn't); ROKU is too costly, so 57 is held.
    // Returns over the holdings that have a change for the period (TSLA has no 30-day one).
    expect(bySlug["ark-innovation"]).toMatchObject({ listed: true, kind: "copy", holdingsCount: 12, cost1k: 0, asOf: "2026-12-04", books: ["ARKK"] });
    expect(bySlug["ark-innovation"].change24h).toBeCloseTo(2);
    // 1/3/6/12 months from the oldest token's history. SHOP (Securitize only, 60 days of history) has
    // no 3, 6 or 12-month figure; the rest of the basket (over 80% of it) still does. HOOD's history
    // comes from its xStocks token, though the basket holds Backpack's.
    expect(bySlug["ark-innovation"].change30d).toBeCloseTo(10);
    expect(bySlug["ark-innovation"].change90d).toBeCloseTo(25);
    expect(bySlug["ark-innovation"].change180d).toBeCloseTo(100);
    expect(bySlug["ark-innovation"].change365d).toBeCloseTo(150);
    expect(report.returns).toBe(12); // every stock held by any basket (the other baskets hold ARKK's names)
    expect(bySlug["ark-innovation"].coverage).toBeCloseTo(65 / 70);
    expect(bySlug["ark-innovation"].copied).toBeCloseTo(57 / 70);
    expect(bySlug["ark-innovation"].issuers.sort()).toEqual(["backpack", "securitize", "xstocks"]);
    // Only ARK's data came in, so Smart Money Favorites holds the same stocks: hidden as a duplicate.
    expect(bySlug["smart-money"]).toMatchObject({ listed: false, kind: "blend", reason: "Holds mostly the same stocks as ARK Innovation" });
    // BRK.B has a token but no route; five stocks is short of the 20 the S&P basket needs.
    expect(bySlug["sp500-top-50"]).toMatchObject({ listed: false, holdingsCount: 5, coverage: 1 });
    expect(bySlug["sp500-top-50"].reason).toMatch(/Only 5 .*needs 20/);
    expect(bySlug["tech-leaders"].holdingsCount).toBe(6);
    expect(bySlug["smart-money-buys"]).toMatchObject({ listed: false, holdingsCount: 2, coverage: null, copied: null });
    // No data at all → no card.
    expect(bySlug["blackrock-rotation"]).toBeUndefined();
    const firstHidden = body.funds.findIndex((f: { listed: boolean }) => !f.listed);
    expect(body.funds.slice(firstHidden).every((f: { listed: boolean }) => !f.listed)).toBe(true);

    const detail = await (await app.call("/api/public/funds/ark-innovation")).json();
    expect(detail.holdings[0]).toMatchObject({ ticker: "TSLA", issuer: "xstocks", price: 100, change24h: 2 });
    expect(detail.holdings[0].change30d).toBeCloseTo(10);
    expect(detail.holdings[0].change180d).toBeCloseTo(100);
    expect(detail.holdings.find((h: { ticker: string }) => h.ticker === "SHOP")).toMatchObject({ change90d: null, change180d: null, change365d: null });
    const hood = detail.holdings.find((h: { ticker: string }) => h.ticker === "HOOD");
    expect(hood.issuer).toBe("backpack");
    expect(hood.change180d).toBeCloseTo(100);
    expect(hood.change365d).toBeCloseTo(150);
    expect(detail.holdings.find((h: { ticker: string }) => h.ticker === "HOOD")).toMatchObject({ issuer: "backpack", mint: mintOf("HOOD", BP) });
    expect(detail.holdings.map((h: { ticker: string }) => h.ticker)).not.toContain("ROKU");
    expect(detail.notes.join(" ")).toContain("70%");
    expect(detail.moves.map((m: { ticker: string; kind: string }) => [m.ticker, m.kind])).toEqual([
      ["TSLA", "add"],
      ["PLTR", "add"],
      ["COIN", "trim"],
    ]);
    const buys = await (await app.call("/api/public/funds/smart-money-buys")).json();
    expect(buys.holdings.map((h: { ticker: string; sourceWeight: number }) => [h.ticker, h.sourceWeight])).toEqual([
      ["PLTR", 800_000],
      ["TSLA", 400_000],
    ]);

    expect((await app.call("/api/public/funds/nope")).status).toBe(404);
    expect((await app.call("/api/public/funds/Bad Slug!")).status).toBe(400);
  });

  test("when Jupiter rate-limits the decimals lookup, nothing is checked and the run comes back", async () => {
    const { db } = await makeApp();
    const { impl, calls } = fakeFetch({ ...ALL, "/tokens/v2/search": () => Response.json({ error: "Too many requests" }, { status: 429 }) });
    const report = await runFundsIngest({ db, ...clients(impl), fetch: impl, now: () => NOW });
    expect(report.pending).toBe(true);
    expect(calls.filter((c) => c.url.pathname === "/swap/v2/order").length).toBe(0);
    expect((await fundsRepo(db).latestBasket("ark-innovation"))!.reason).toMatch(/Still checking/);
  });

  test("a token Jupiter doesn't know counts as not buyable, without a quote", async () => {
    const { db } = await makeApp();
    const known = TOKENS.filter((k) => k.t !== "TSLA").map((k) => k.mint);
    const { impl, calls } = fakeFetch({
      ...ALL,
      "/tokens/v2/search": (url) =>
        Response.json(url.searchParams.get("query")!.split(",").filter((m) => known.includes(m)).map((m) => ({ id: m, symbol: "x", decimals: 8 }))),
    });
    await runFundsIngest({ db, ...clients(impl), fetch: impl, now: () => NOW });
    expect(calls.some((c) => c.url.searchParams.get("outputMint") === mintOf("TSLA", XS))).toBe(false);
    const basket = await fundsRepo(db).latestBasket("ark-innovation");
    expect(basket!.holdings.map((h) => h.ticker)).not.toContain("TSLA");
  });

  test("a second day records what changed, without repeating Jupiter checks", async () => {
    const { db } = await makeApp();
    const day1 = fakeFetch(ALL);
    await runFundsIngest({ db, ...clients(day1.impl), fetch: day1.impl, now: () => NOW });
    expect(day1.calls.filter((c) => c.url.pathname === "/swap/v2/order").length).toBeGreaterThan(0);

    // Next day ARK sold out of AMD.
    const csv = ARKK_CSV.replaceAll("12/04/2026", "12/07/2026").replace(/\n.*AMD.*\n/, "\n");
    const day2 = fakeFetch({ ...ALL, "/fund-documents/funds-etf-csv/ARK_INNOVATION_ETF_ARKK_HOLDINGS.csv": () => new Response(csv) });
    await runFundsIngest({ db, ...clients(day2.impl), fetch: day2.impl, now: () => new Date(NOW.getTime() + 3600_000) });
    expect(day2.calls.filter((c) => c.url.pathname === "/swap/v2/order" || c.url.pathname === "/tokens/v2/search").length).toBe(0);
    expect(day2.calls.filter((c) => c.url.pathname.endsWith("/market_chart")).length).toBe(0); // history refreshes once a day

    const latest = await fundsRepo(db).latestBasket("ark-innovation");
    expect(latest!.asOf).toBe("2026-12-07");
    expect(latest!.rebalance.find((m) => m.ticker === "AMD")?.kind).toBe("out");
    expect((await fundsRepo(db).lastRun())!.ok).toBe(true);
  });
});
