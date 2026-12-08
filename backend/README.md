# Backend

Bun + Hono API. It verifies Privy wallet logins, stores users and watchlists in Supabase
Postgres through Drizzle, and proxies the CoinGecko API so the key stays on the server.
A leaked key disqualifies a hackathon entry.

```bash
bun install
cp .env.example .env         # fill in every value (see below)
bun run db:migrate           # creates tables in Supabase
bun run dev                  # http://localhost:8787  (watch mode)
bun test                     # 26 tests: in-memory Postgres (PGlite), stubbed CoinGecko
bun run typecheck
```

## Request flow

```
browser ──Bearer <Privy access token>──▶ /api/*
   requireAuth   verifies the JWT (ES256, Privy JWKS or PEM key) → c.get("auth").privyDid
   rateLimit     per-user fixed window (RATE_LIMIT_PER_MINUTE)
   route         validates params with zod → service/repository → JSON
   onError       every failure → { error: { code, message } }
```

## Layout

```
src/
  index.ts             Bun.serve entry: load env → build deps → createApp
  app.ts               middleware chain + route mounting
  types.ts             AppDeps (injected) + Hono context variables
  routes/              health, auth, rwa, coins, watchlist, swap, bridge, funds
  db/                  schema.ts, client.ts, migrate.ts
                       + queries per table: users.ts, watchlist.ts, funds.ts
  services/            outside systems
    auth.ts            Privy: verify access token, read profile from identity token
    coingecko.ts       demo/pro client, TTL cache + in-flight de-dupe, error mapping
    coingecko-types.ts CoinGecko response types
    jupiter.ts         Jupiter Swap API: orders, execute, token facts (swaps inside Solana)
    lifi.ts            LI.FI: cross-chain quotes and transfer status
    funds/             the daily copy-fund baskets (see Funds below)
  jobs/                funds-ingest.ts: run the funds job once by hand
  lib/                 env.ts (zod-validated env), require-auth.ts, rate-limit.ts,
                       error-handler.ts, errors, cache, zod schemas, validator wrapper
drizzle/               generated SQL migrations (bun run db:generate after schema edits)
tests/                 app.test.ts + helpers (PGlite, fake auth, fake fetch)
```

## API

Everything under `/api` needs `Authorization: Bearer <privy access token>`, except `/api/public/*`:
the asset list, token prices and funds, served without sign-in and rate-limited per client IP.

| Method & path | What it returns | CoinGecko plan |
| --- | --- | --- |
| `GET /health`, `GET /health/ready` | liveness; DB + CoinGecko check | none |
| `GET /api/public/rwa/markets?asset_type&order&per_page&page&sparkline&price_change_percentage&ids&issuer` | tokenized RWA market table | Demo |
| `GET /api/public/coins/markets?ids&category&vs_currency&sparkline&price_change_percentage` | token prices | Demo |
| `GET /api/public/funds`, `GET /api/public/funds/:slug` | Tape's copy funds: baskets, live prices, what changed | Demo |
| `POST /api/auth/sync` | upserts the user (profile from the `privy-id-token` header), recording their Privy embedded Solana wallet as `walletAddress` | none |
| `GET /api/auth/me` | current user row + session expiry | none |
| `GET /api/rwa/:id` | asset + every tokenized version and its chains | Demo |
| `GET /api/coins/:id`, `/api/coins/:id/chart?days=` | one token, its price history | Demo |
| `GET /api/coins/:id/profile` | categories, CoinGecko notices, on-chain risk facts (trust score, holders, top-10 share, mint/freeze authority, honeypot) | Analyst+ |
| `GET /api/coins/:id/news` | latest news about the token | Analyst+ |
| `GET/PUT /api/watchlist`, `DELETE /api/watchlist/:kind/:assetId` | starred assets | none |
| `GET /api/portfolio` | the user's Tape wallet: holdings priced by CoinGecko, stock tokens marked, all-time profit and loss from its swaps | Analyst+ |
| `GET /api/portfolio/chart?days=1\|7\|30\|90\|365` | what today's holdings were worth over the range, from each token's price history | Analyst+ |
| `GET /api/swap/order?inputMint&outputMint&amount&taker` | Jupiter quote + unsigned transaction for a swap inside Solana | none |
| `POST /api/swap/execute` `{signedTransaction, requestId}` | lands the user-signed swap through Jupiter | none |
| `GET /api/bridge/quote?toChain&fromToken&toToken&fromAmount&fromAddress&toAddress&slippage` | LI.FI quote + unsigned Solana transaction for a transfer to another chain | none |
| `GET /api/bridge/status?txHash&toChain` | where a cross-chain transfer is | none |

When the key's plan is too low, the API returns `403 { error: { code: "PLAN_REQUIRED" } }`.

## Setting up the services

**Supabase.** Create a project. Go to Connect → *Transaction pooler* and copy the URI (port
6543) into `DATABASE_URL`, then run `bun run db:migrate`. The tables have row-level security
on with no policies, so Supabase's public REST API can't read them. Only this backend, which
connects as `postgres`, can.

**Privy.** In dashboard.privy.io:
- Copy the App ID and App secret into `PRIVY_APP_ID` and `PRIVY_APP_SECRET`. The frontend also
  needs the App ID.
- Under Login methods, enable **Wallet** (Solana), **Google** and **Twitter / X**. Any of the
  three signs a user in; none of them is the wallet Tape trades from (see below).
- Under Embedded wallets, enable **Solana**.
- Add `http://localhost:5173` and your production URL as allowed origins.
- Optional: turn on identity tokens (User management → Authentication → Advanced) so `/auth/sync`
  reads the wallet from the token instead of calling Privy's API.
- Optional: paste the *Verification key* into `PRIVY_JWT_VERIFICATION_KEY` to verify tokens
  fully offline.

**Wallets: Privy embedded, one Solana wallet per user.** Privy creates each user's Tape wallet
at sign-up (`createOnLogin: 'all-users'`, Solana) and secures its key; the user can export it
from Profile through Privy's isolated iframe. This server holds no private keys: `/auth/sync`
only records the embedded wallet's address in `users.wallet_address`. In the Privy dashboard,
enable embedded wallets for Solana. Server-side rebalancing will use Privy session signers
(an authorization key plus a policy the user approves once); not built yet.

**CoinGecko.** Put the key in `COINGECKO_API_KEY`. Set `COINGECKO_API_PLAN=pro` for any paid
key, including the hackathon Analyst key, or `demo` for a free key.

**Jupiter (swaps inside Solana).** Every stock-token buy and sell goes through Jupiter's Swap API
(Jupiter's router, DFlow and OKX, plus market makers quoting on request through JupiterZ). The
market makers are what make Ondo and Securitize tokens tradable at fair prices.
`GET /api/swap/order` returns the quote with an unsigned transaction; the user's Tape wallet signs it
in the browser and `POST /api/swap/execute` hands it to Jupiter, which adds the market maker's
signature when there is one and lands it. This server never signs. `JUPITER_API_KEY` is optional
but recommended: without it Jupiter allows 0.5 requests a second, a free key from
developers.jup.ag/portal raises that to 1.

**LI.FI (cross-chain, Tools page).** `GET /api/bridge/quote` asks LI.FI to move a token from the
user's Tape wallet on Solana to Ethereum, Base, Arbitrum, Optimism, Polygon or BNB Chain; the wallet
signs and sends the Solana transaction, and `GET /api/bridge/status` follows the transfer to the
other side. `LIFI_API_KEY` is optional (a lower rate limit without it). `LIFI_INTEGRATOR` (default
`tape`) names the app in LI.FI's dashboard.

**Funds (copy funds).** `src/services/funds/` builds Tape's funds once a day (about 8:15 PM
New York time, after US issuers publish), served without sign-in at `/api/public/funds`. Most copy
one real fund (the S&P 500's top 50, ARKK, ARKF, ARKQ, DYNF, XLK, SOXX, MTUM); a fund is listed only
when at least 70% of its weight trades on Solana, so its returns stay close to the real fund's.

- `sources.ts` downloads each source fund's holdings (ARK, BlackRock iShares, State Street SPDR)
  and ARK's trades (arkfunds.io).
- `market.ts` lists every Solana stock token from xStocks, Backpack Securities, Securitize and Ondo
  (CoinGecko's categories, plus Jupiter's verified list for the tokens they miss; a token CoinGecko
  doesn't list at all is priced by Jupiter) and checks a $1,000 USDC buy of a token through
  Jupiter, valuing what it delivers at CoinGecko's price.
- `baskets.ts` defines the funds and their rules: a copy keeps the fund's weights over the stocks
  that can be bought (cheapest issuer's token, at most 2% cost), a cap per stock, no position under
  0.5%.
- `job.ts` runs it all and schedules it. Jupiter quotes are only spent on stocks a fund wants,
  best-ranked first, and cached for days (3 for a token that fills, 7 for one that doesn't). When
  Jupiter's rate limit stops the checks, the job comes back an hour later to finish. A
  `JUPITER_API_KEY` doubles the pace. Checks use half of Jupiter's rate limit, so users' swaps keep the other half.
- Returns over 1, 3, 6 and 12 months come from each held stock's daily closing price on Tiingo
  (adjusted for splits and dividends), once a day. Tiingo's free plan allows about 50 requests an
  hour, so a run asks for at most 45 and the hourly retry does the rest. A stock Tiingo doesn't have,
  or every stock when `TIINGO_API_KEY` is unset, uses its Solana tokens' history on CoinGecko instead,
  which is often shorter than a year.

`bun run funds:ingest` runs the job once by hand. `FUNDS_SCHEDULE=off` stops the server running it.
