# Backend

Bun + Hono API. It verifies Privy wallet logins, stores users and watchlists in Supabase
Postgres through Drizzle, and proxies the CoinGecko API so the key stays on the server.
A leaked key disqualifies a hackathon entry.

```bash
bun install
cp .env.example .env         # fill in every value (see below)
bun run db:migrate           # creates tables in Supabase
bun run dev                  # http://localhost:8787  (watch mode)
bun test                     # 24 tests: in-memory Postgres (PGlite), stubbed CoinGecko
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
  index.ts                 Bun.serve entry: load env → build deps → createApp
  app.ts                   middleware chain + route mounting
  config/env.ts            zod-validated env (fails fast with a readable list)
  types.ts                 AppDeps (injected) + Hono context variables
  middleware/              auth.ts, rate-limit.ts, error-handler.ts
  services/
    auth.ts                Privy: verify access token, read profile from identity token
    coingecko/client.ts    demo/pro client, TTL cache + in-flight de-dupe, error mapping
  repositories/            users.ts, watchlist.ts (Drizzle queries)
  routes/                  health, auth, rwa, coins, market, onchain, watchlist
  db/                      schema.ts, client.ts, migrate.ts
  lib/                     errors, cache, zod schemas, validator wrapper
drizzle/                   generated SQL migrations (bun run db:generate after schema edits)
tests/                     app.test.ts + helpers (PGlite, fake auth, fake fetch)
```

## API

Everything under `/api` needs `Authorization: Bearer <privy access token>`.

| Method & path | What it returns | CoinGecko plan |
| --- | --- | --- |
| `GET /health`, `GET /health/ready` | liveness; DB + CoinGecko check | none |
| `POST /api/auth/sync` | upserts the user (Solana wallet from the `privy-id-token` header) | none |
| `GET /api/auth/me` | current user row | none |
| `GET /api/rwa/list?asset_type=` | every RWA id (stock / etf / commodity) | Demo |
| `GET /api/rwa/markets?asset_type&order&per_page&page&sparkline&price_change_percentage&ids&issuer` | tokenized RWA market table | Demo |
| `GET /api/rwa/:id` | asset + every tokenized version and its chains | Demo |
| `GET /api/rwa/:id/chart?days=` | price history; falls back to the Solana xStock's chart on Demo | Basic+ (fallback on Demo) |
| `GET /api/rwa/:id/tickers` | venues, spread, ±2% depth | Basic+ |
| `GET /api/coins/markets?category=xstocks-ecosystem…` | tokens in a category | Demo |
| `GET /api/coins/categories`, `/categories/list` | categories with market data | Demo |
| `GET /api/coins/:id`, `/api/coins/:id/chart?days=` | one token, its price history | Demo |
| `GET /api/market/global`, `/trending`, `/search?q=` | market-wide data | Demo |
| `GET /api/market/rwa-categories` | RWA / tokenized sectors only | Demo |
| `GET /api/market/usage` | your key's plan + credits used | Basic+ |
| `GET /api/onchain/rwa-pools?sort=` | tokenized-stock DEX pools (megafilter `rwa_stock`) | Analyst+ |
| `GET /api/onchain/networks/:network/tokens/:address` | token price, liquidity, top pools | Basic+ |
| `…/tokens/:address/pools` · `…/pools/:address/trades` · `…/pools/:address/ohlcv/:tf` | DEX data | Basic+ |
| `…/tokens/:address/ohlcv/:tf` · `…/holders` · `…/holders-chart` | token candles, holders | Analyst+ |
| `…/networks/:network/trending-pools`, `…/token-price/:addresses` | trending pools, batch prices | Basic+ |
| `GET/PUT /api/watchlist`, `DELETE /api/watchlist/:kind/:assetId` | starred assets | none |

When the key's plan is too low, the API returns `403 { error: { code: "PLAN_REQUIRED" } }`.

## Setting up the services

**Supabase.** Create a project. Go to Connect → *Transaction pooler* and copy the URI (port
6543) into `DATABASE_URL`, then run `bun run db:migrate`. The tables have row-level security
on with no policies, so Supabase's public REST API can't read them. Only this backend, which
connects as `postgres`, can.

**Privy.** In dashboard.privy.io:
- Copy the App ID and App secret into `PRIVY_APP_ID` and `PRIVY_APP_SECRET`. The frontend also
  needs the App ID.
- Under Login methods, enable **Wallet** and turn on **Solana**.
- Add `http://localhost:5173` and your production URL as allowed origins.
- Optional: turn on identity tokens (User management → Authentication → Advanced) so `/auth/sync`
  reads the wallet from the token instead of calling Privy's API.
- Optional: paste the *Verification key* into `PRIVY_JWT_VERIFICATION_KEY` to verify tokens
  fully offline.

**CoinGecko.** Put the key in `COINGECKO_API_KEY`. Set `COINGECKO_API_PLAN=pro` for any paid
key, including the hackathon Analyst key, or `demo` for a free key.
