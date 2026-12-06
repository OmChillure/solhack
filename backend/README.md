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
  routes/              health, auth, rwa, coins, market, watchlist
  db/                  schema.ts, client.ts, migrate.ts
                       + queries per table: users.ts, watchlist.ts
  services/            outside systems
    auth.ts            Privy: verify access token, read profile from identity token
    coingecko.ts       demo/pro client, TTL cache + in-flight de-dupe, error mapping
    coingecko-types.ts CoinGecko response types
  lib/                 env.ts (zod-validated env), require-auth.ts, rate-limit.ts,
                       error-handler.ts, errors, cache, zod schemas, validator wrapper
drizzle/               generated SQL migrations (bun run db:generate after schema edits)
tests/                 app.test.ts + helpers (PGlite, fake auth, fake fetch)
```

## API

Everything under `/api` needs `Authorization: Bearer <privy access token>`, except `/api/public/*`:
the asset list and its sectors, served without sign-in and rate-limited per client IP.

| Method & path | What it returns | CoinGecko plan |
| --- | --- | --- |
| `GET /health`, `GET /health/ready` | liveness; DB + CoinGecko check | none |
| `GET /api/public/rwa/markets`, `GET /api/public/coins/markets`, `GET /api/public/market/rwa-categories` | same as the signed-in versions below, no token needed | Demo |
| `POST /api/auth/sync` | upserts the user (profile from the `privy-id-token` header) and returns their platform Solana wallet, creating it on first sign-in | none |
| `GET /api/auth/me` | current user row + session expiry + platform wallet (created if missing) | none |
| `GET /api/rwa/markets?asset_type&order&per_page&page&sparkline&price_change_percentage&ids&issuer` | tokenized RWA market table | Demo |
| `GET /api/rwa/:id` | asset + every tokenized version and its chains | Demo |
| `GET /api/coins/markets?category=xstocks-ecosystem…` | tokens in a category | Demo |
| `GET /api/coins/:id`, `/api/coins/:id/chart?days=` | one token, its price history | Demo |
| `GET /api/coins/:id/ohlcv?tf=5m\|15m\|1h\|4h\|1d` | candles + volume from the token's most liquid DEX pool (the chain with the most recent volume) | Analyst+ |
| `GET /api/coins/:id/profile` | categories, CoinGecko notices, on-chain risk facts (trust score, holders, top-10 share, mint/freeze authority, honeypot) | Analyst+ |
| `GET /api/coins/:id/news` | latest news about the token | Analyst+ |
| `GET /api/market/rwa-categories` | RWA / tokenized sectors only | Demo |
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
- Under Login methods, enable **Wallet** (Solana), **Google** and **Twitter / X**. Any of the
  three signs a user in; none of them is the wallet Tape trades from (see below).
- Add `http://localhost:5173` and your production URL as allowed origins.
- Optional: turn on identity tokens (User management → Authentication → Advanced) so `/auth/sync`
  reads the wallet from the token instead of calling Privy's API.
- Optional: paste the *Verification key* into `PRIVY_JWT_VERIFICATION_KEY` to verify tokens
  fully offline.

**Wallets: custodial, one Solana wallet per user.** On a user's first `/auth/sync` (or `/auth/me`)
the server generates an ed25519 keypair and stores it in `platform_wallets`, envelope-encrypted:
the secret key under a random per-wallet key (AES-256-GCM), that key under
`WALLET_ENCRYPTION_KEY`, both bound to the user id and address. The database holds ciphertext
only; the API only ever returns `{ address, chain, createdAt }`; no route decrypts a key yet.
A unique `(user_id, chain)` index keeps it to one wallet even when sign-ins race.
`WALLET_ENCRYPTION_KEY` (`openssl rand -base64 32`) is required at startup. Back it up outside
the database and never rotate it in place: losing or changing it makes every wallet's key
unrecoverable. Ethereum rows from an earlier version are left in the table, unused.

**CoinGecko.** Put the key in `COINGECKO_API_KEY`. Set `COINGECKO_API_PLAN=pro` for any paid
key, including the hackathon Analyst key, or `demo` for a free key.
