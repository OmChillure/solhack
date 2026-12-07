import { inflateRawSync } from "node:zlib";

/**
 * Where the funds data comes from: every source fund's daily holdings file (ARK, iShares, SPDR,
 * Global X) and ARK's trades, downloaded and parsed into one shape.
 */

/** One stock in a source fund on one day. `weight` is percent of the fund (0–100). */
export interface Holding {
  ticker: string;
  name: string;
  weight: number;
  shares: number | null;
  price: number | null;
  sector: string | null;
}

export interface Snapshot {
  fund: string;
  source: SourceKind;
  /** YYYY-MM-DD, the date the issuer says the holdings are as of. */
  asOf: string;
  holdings: Holding[];
}

export interface Trade {
  fund: string;
  date: string;
  ticker: string;
  name: string;
  direction: "buy" | "sell";
  shares: number;
  etfPercent: number;
}

export type SourceKind = "ark" | "ishares" | "spdr" | "globalx";


/**
 * The funds we download, and where from. Every issuer here publishes full holdings each business
 * day as a plain file; all were checked by script on 2026-12-06/07.
 */
export interface SourceFund {
  fund: string;
  kind: SourceKind;
  name: string;
  issuer: string;
  /** The fund's own page, for people. */
  page: string;
  /** Download address (Global X adds the date itself). */
  file: string;
}

const ark = (fund: string, name: string, file: string, page: string): SourceFund => ({
  fund,
  kind: "ark",
  name,
  issuer: "ARK Invest",
  page: `https://www.ark-funds.com/funds/${page}`,
  file: `https://assets.ark-funds.com/fund-documents/funds-etf-csv/${file}.csv`,
});

const ishares = (fund: string, name: string, productId: string): SourceFund => ({
  fund,
  kind: "ishares",
  name,
  issuer: "BlackRock iShares",
  page: `https://www.ishares.com/us/products/${productId}/`,
  // The slug segment is ignored by iShares; any value works.
  file: `https://www.ishares.com/us/products/${productId}/fund/latest-holdings.csv`,
});

export const SOURCE_FUNDS: Record<string, SourceFund> = {
  ARKK: ark("ARKK", "ARK Innovation ETF", "ARK_INNOVATION_ETF_ARKK_HOLDINGS", "arkk"),
  ARKW: ark("ARKW", "ARK Next Generation Internet ETF", "ARK_NEXT_GENERATION_INTERNET_ETF_ARKW_HOLDINGS", "arkw"),
  ARKG: ark("ARKG", "ARK Genomic Revolution ETF", "ARK_GENOMIC_REVOLUTION_ETF_ARKG_HOLDINGS", "arkg"),
  ARKF: ark("ARKF", "ARK Blockchain & Fintech Innovation ETF", "ARK_BLOCKCHAIN_&_FINTECH_INNOVATION_ETF_ARKF_HOLDINGS", "arkf"),
  ARKQ: ark("ARKQ", "ARK Autonomous Technology & Robotics ETF", "ARK_AUTONOMOUS_TECH._&_ROBOTICS_ETF_ARKQ_HOLDINGS", "arkq"),
  ARKX: ark("ARKX", "ARK Space & Defense Innovation ETF", "ARK_SPACE_&_DEFENSE_INNOVATION_ETF_ARKX_HOLDINGS", "arkx"),
  DYNF: ishares("DYNF", "iShares U.S. Equity Factor Rotation Active ETF", "307283"),
  MTUM: ishares("MTUM", "iShares MSCI USA Momentum Factor ETF", "251614"),
  QUAL: ishares("QUAL", "iShares MSCI USA Quality Factor ETF", "256101"),
  SOXX: ishares("SOXX", "iShares Semiconductor ETF", "239705"),
  IGV: ishares("IGV", "iShares Expanded Tech-Software Sector ETF", "239771"),
  IVV: ishares("IVV", "iShares Core S&P 500 ETF", "239726"),
  XLK: {
    fund: "XLK",
    kind: "spdr",
    name: "Technology Select Sector SPDR Fund",
    issuer: "State Street SPDR",
    page: "https://www.ssga.com/us/en/intermediary/etfs/technology-select-sector-spdr-fund-xlk",
    file: "https://www.ssga.com/library-content/products/fund-data/etfs/us/holdings-daily-us-en-xlk.xlsx",
  },
  GURU: {
    fund: "GURU",
    kind: "globalx",
    name: "Global X Guru Index ETF",
    issuer: "Global X",
    page: "https://www.globalxetfs.com/funds/guru/",
    file: "https://assets.globalxetfs.com/funds/holdings/guru_full-holdings_{date}.csv",
  },
};

export const ARK_FUNDS = Object.values(SOURCE_FUNDS)
  .filter((s) => s.kind === "ark")
  .map((s) => s.fund);

const BROWSER_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TIMEOUT = 30_000;

export class SourceError extends Error {}

async function get(f: typeof fetch, url: string, accept = "*/*"): Promise<Response> {
  const res = await f(url, { headers: { "user-agent": BROWSER_UA, accept }, signal: AbortSignal.timeout(TIMEOUT) });
  return res;
}

async function getOk(f: typeof fetch, url: string, accept?: string) {
  const res = await get(f, url, accept);
  if (!res.ok) throw new SourceError(`${new URL(url).host} answered ${res.status}`);
  return res;
}

/** Downloads and parses one fund's latest holdings. */
export async function fetchSnapshot(src: SourceFund, f: typeof fetch, now = new Date()): Promise<Snapshot> {
  switch (src.kind) {
    case "ark": {
      try {
        const text = await (await getOk(f, src.file, "text/csv")).text();
        return parseArkCsv(src.fund, text);
      } catch (err) {
        // ARK's own file moves now and then; arkfunds.io mirrors it.
        const res = await getOk(f, `https://arkfunds.io/api/v2/etf/holdings?symbol=${src.fund}`, "application/json").catch(() => {
          throw err;
        });
        return parseArkJson(src.fund, await res.json());
      }
    }
    case "ishares":
      return parseIsharesCsv(src.fund, await (await getOk(f, src.file, "text/csv")).text());
    case "spdr":
      return parseSpdrXlsx(src.fund, new Uint8Array(await (await getOk(f, src.file)).arrayBuffer()));
    case "globalx": {
      // The file name carries the holdings date: walk back from today to the last business day.
      for (let back = 0; back < 8; back++) {
        const day = isoDate(new Date(now.getTime() - back * 86_400_000)).replaceAll("-", "");
        const res = await get(f, src.file.replace("{date}", day), "text/csv");
        if (res.ok) return parseGlobalXCsv(src.fund, await res.text());
        if (res.status !== 404) throw new SourceError(`Global X answered ${res.status}`);
      }
      throw new SourceError("Global X has no holdings file for the last week");
    }
  }
}

/** ARK's trades for the given funds since `from` (YYYY-MM-DD), via arkfunds.io. */
export async function fetchArkTrades(funds: string[], from: string, f: typeof fetch): Promise<Trade[]> {
  const out: Trade[] = [];
  for (const fund of funds) {
    const res = await getOk(f, `https://arkfunds.io/api/v2/etf/trades?symbol=${fund}&date_from=${from}`, "application/json");
    const body = (await res.json()) as { trades?: ArkTradeRow[] };
    for (const t of body.trades ?? []) {
      const ticker = cleanTicker(t.ticker);
      const direction = t.direction?.toLowerCase();
      if (!ticker || (direction !== "buy" && direction !== "sell")) continue;
      out.push({
        fund: t.fund || fund,
        date: t.date,
        ticker,
        name: t.company ?? ticker,
        direction,
        shares: Number(t.shares) || 0,
        etfPercent: Number(t.etf_percent) || 0,
      });
    }
  }
  return out;
}

interface ArkTradeRow {
  fund: string;
  date: string;
  ticker: string | null;
  company: string | null;
  direction: string | null;
  shares: number | string;
  etf_percent: number | string;
}

/* ── parsers ─────────────────────────────────────────────── */

export function parseArkCsv(fund: string, text: string): Snapshot {
  const rows = parseCsv(text);
  const head = rows.findIndex((r) => r.includes("ticker") && r.includes("company"));
  if (head < 0) throw new SourceError(`${fund}: no header row in ARK file`);
  const col = indexer(rows[head]!);
  const holdings: Holding[] = [];
  let asOf = "";

  for (const r of rows.slice(head + 1)) {
    const ticker = cleanTicker(r[col("ticker")]);
    const weight = number(r[col("weight (%)")]);
    if (!ticker || weight === null || weight <= 0) continue;
    asOf ||= usDate(r[col("date")]);
    const shares = number(r[col("shares")]);
    const value = number(r[col("market value ($)")]);
    holdings.push({
      ticker,
      name: r[col("company")]?.trim() || ticker,
      weight,
      shares,
      price: shares && value ? value / shares : null,
      sector: null,
    });
  }

  return finish(fund, "ark", asOf, holdings);
}

export function parseArkJson(fund: string, body: unknown): Snapshot {
  const rows = ((body as { holdings?: unknown[] })?.holdings ?? []) as {
    date: string;
    ticker: string | null;
    company: string;
    shares: number;
    share_price: number | null;
    weight: number;
  }[];
  const holdings: Holding[] = [];
  for (const r of rows) {
    const ticker = cleanTicker(r.ticker);
    if (!ticker || !(r.weight > 0)) continue;
    holdings.push({ ticker, name: r.company || ticker, weight: r.weight, shares: r.shares ?? null, price: r.share_price ?? null, sector: null });
  }
  return finish(fund, "ark", rows[0]?.date ?? "", holdings);
}

export function parseIsharesCsv(fund: string, text: string): Snapshot {
  const rows = parseCsv(text);
  const asOf = longDate(rows.find((r) => /holdings as of/i.test(r[0] ?? ""))?.[1]);
  const head = rows.findIndex((r) => r[0] === "Ticker");
  if (head < 0) throw new SourceError(`${fund}: no header row in iShares file`);
  const col = indexer(rows[head]!);
  const weightCol = col("Weight (%)") >= 0 ? col("Weight (%)") : col("Market Weight");
  const holdings: Holding[] = [];

  for (const r of rows.slice(head + 1)) {
    if (r.length < 4) break; // the footer starts after a blank line
    if ((r[col("Asset Class")] ?? "").toLowerCase() !== "equity") continue;
    const ticker = cleanTicker(r[col("Ticker")]);
    const weight = number(r[weightCol]);
    if (!ticker || weight === null || weight <= 0) continue;
    holdings.push({
      ticker,
      name: titleCase(r[col("Name")] ?? ticker),
      weight,
      shares: number(r[col("Quantity")]),
      price: number(r[col("Price")]),
      sector: r[col("Sector")]?.trim() || null,
    });
  }

  return finish(fund, "ishares", asOf, holdings);
}

export function parseSpdrXlsx(fund: string, bytes: Uint8Array): Snapshot {
  const rows = readFirstSheet(bytes);
  const asOfCell = rows.find((r) => /^holdings:?$/i.test(r[0]?.trim() ?? ""))?.[1] ?? "";
  const asOf = dmyDate(asOfCell.replace(/^as of\s*/i, ""));
  const head = rows.findIndex((r) => r.includes("Ticker") && r.includes("Weight"));
  if (head < 0) throw new SourceError(`${fund}: no header row in SPDR file`);
  const col = indexer(rows[head]!);
  const holdings: Holding[] = [];

  for (const r of rows.slice(head + 1)) {
    const ticker = cleanTicker(r[col("Ticker")]);
    const weight = number(r[col("Weight")]);
    if (!ticker || weight === null || weight <= 0) continue;
    const sector = r[col("Sector")]?.trim();
    holdings.push({
      ticker,
      name: titleCase(r[col("Name")] ?? ticker),
      weight,
      shares: number(r[col("Shares Held")]),
      price: null,
      sector: sector && sector !== "-" ? sector : null,
    });
  }

  return finish(fund, "spdr", asOf, holdings);
}

export function parseGlobalXCsv(fund: string, text: string): Snapshot {
  const rows = parseCsv(text);
  const asOf = usDate(/as of\s+(\S+)/i.exec(rows.find((r) => /as of/i.test(r[0] ?? ""))?.[0] ?? "")?.[1]);
  const head = rows.findIndex((r) => r.includes("Ticker") && r.some((c) => /net assets/i.test(c)));
  if (head < 0) throw new SourceError(`${fund}: no header row in Global X file`);
  const col = indexer(rows[head]!);
  const weightCol = rows[head]!.findIndex((c) => /net assets/i.test(c));
  const holdings: Holding[] = [];

  for (const r of rows.slice(head + 1)) {
    const ticker = cleanTicker(r[col("Ticker")]);
    const weight = number(r[weightCol]);
    if (!ticker || weight === null || weight <= 0) continue;
    holdings.push({
      ticker,
      name: titleCase(r[col("Name")] ?? ticker),
      weight,
      shares: number(r[col("Shares Held")]),
      price: number(r[col("Market Price ($)")]),
      sector: null,
    });
  }

  return finish(fund, "globalx", asOf, holdings);
}

function finish(fund: string, source: SourceKind, asOf: string, holdings: Holding[]): Snapshot {
  if (!asOf) throw new SourceError(`${fund}: holdings file has no date`);
  if (holdings.length === 0) throw new SourceError(`${fund}: holdings file has no stocks`);
  // One row per ticker (some files split a position across lots).
  const merged = new Map<string, Holding>();
  for (const h of holdings) {
    const prev = merged.get(h.ticker);
    if (!prev) merged.set(h.ticker, { ...h });
    else {
      prev.weight += h.weight;
      prev.shares = prev.shares !== null && h.shares !== null ? prev.shares + h.shares : prev.shares;
    }
  }
  return { fund, source, asOf, holdings: [...merged.values()].sort((a, b) => b.weight - a.weight) };
}

/* ── small helpers ───────────────────────────────────────── */

/** RFC 4180-ish: quoted fields, doubled quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row.length === 1 && row[0] === "" ? [] : row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);

  return rows.map((r) => r.map((c) => c.replace(/^﻿/, "").trim()));
}

const indexer = (header: string[]) => {
  const lower = header.map((h) => h.trim().toLowerCase());
  return (name: string) => lower.indexOf(name.toLowerCase());
};

/** "$1,234.50", "12.5%", "1.2E7", "-" → number | null. */
export function number(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const s = raw.replace(/[$,%\s]/g, "");
  if (s === "" || s === "-") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** A US stock ticker, uppercased, with share classes written "BRK.B". Null for cash and the like. */
export function cleanTicker(raw: string | null | undefined): string | null {
  const t = (raw ?? "").trim().toUpperCase().replace(/[/ ]/g, ".");
  if (!/^[A-Z][A-Z0-9]{0,5}(\.[A-Z])?$/.test(t)) return null;
  if (["CASH", "USD", "OTHER"].includes(t)) return null;
  return t;
}

/** Share classes of one company, counted as one stock (the class tokens exist for, first). */
const SAME_COMPANY: Record<string, string> = { GOOG: "GOOGL", BRKA: "BRKB", FOX: "FOXA", NWS: "NWSA" };

/** The key we match stocks on, so "BRK.B", "BRK/B" and "BRKB" meet, and GOOG joins GOOGL. */
export const tickerKey = (t: string) => {
  const k = t.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return SAME_COMPANY[k] ?? k;
};

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** "12/04/2026" → "2026-12-04". */
function usDate(raw: string | undefined): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw?.trim() ?? "");
  return m ? `${m[3]}-${pad(Number(m[1]))}-${pad(Number(m[2]))}` : "";
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "Dec 04, 2026" → "2026-12-04". */
function longDate(raw: string | undefined): string {
  const m = /^([A-Za-z]{3})[a-z]*\s+(\d{1,2}),\s*(\d{4})$/.exec(raw?.trim() ?? "");
  const month = m ? MONTHS.indexOf(m[1]!.toLowerCase()) : -1;
  return m && month >= 0 ? `${m[3]}-${pad(month + 1)}-${pad(Number(m[2]))}` : "";
}

/** "03-Dec-2026" → "2026-12-03". */
function dmyDate(raw: string): string {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(raw.trim());
  const month = m ? MONTHS.indexOf(m[2]!.toLowerCase()) : -1;
  return m && month >= 0 ? `${m[3]}-${pad(month + 1)}-${pad(Number(m[1]))}` : "";
}

/** Issuers shout ("NVIDIA CORP"); make it readable without touching short all-caps words like "AMD". */
function titleCase(s: string): string {
  const t = s.trim();
  if (t !== t.toUpperCase()) return t;
  return t
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length <= 3 && /^[a-z]+$/.test(w) && !["inc", "co", "the", "and", "of"].includes(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/* ── .xlsx (SPDR) ──────────────────────────────────────── */

/**
 * Just enough of .xlsx to read SPDR's holdings sheet: unzip with the built-in zlib, then pull the
 * first worksheet's cells as strings. No formulas, dates or styles.
 */
export function readFirstSheet(bytes: Uint8Array): string[][] {
  const files = unzip(bytes);
  const sheetName = [...files.keys()].filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
  if (!sheetName) throw new Error("xlsx has no worksheet");

  const shared = files.has("xl/sharedStrings.xml")
    ? [...utf8(files.get("xl/sharedStrings.xml")!).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => xmlText(m[1]!))
    : [];

  const rows: string[][] = [];
  for (const row of utf8(files.get(sheetName)!).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of row[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]!;
      const col = colIndex(/\br="([A-Z]+)\d+"/.exec(attrs)?.[1] ?? "");
      const body = c[2] ?? "";
      let value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
      if (/\bt="s"/.test(attrs)) value = shared[Number(value)] ?? "";
      else if (/\bt="inlineStr"/.test(attrs)) value = xmlText(body);
      else value = decode(value);
      cells[col >= 0 ? col : cells.length] = value;
    }
    rows.push(Array.from(cells, (v) => v ?? ""));
  }

  return rows;
}

const colIndex = (letters: string) => [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

/** Text of every <t> run in a shared string or inline string. */
const xmlText = (xml: string) => decode([...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));

const utf8 = (b: Uint8Array) => new TextDecoder().decode(b);

/** Reads a zip's central directory and inflates each entry (stored or deflated). */
function unzip(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");

  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const out = new Map<string, Uint8Array>();

  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error("bad zip directory");
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = utf8(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;

    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (method === 0) out.set(name, data);
    else if (method === 8) out.set(name, new Uint8Array(inflateRawSync(data)));
  }

  return out;
}
