# Tape

Tokenized stocks, ETFs and commodities from every issuer and chain, in one table. Sign in with a
Solana wallet to keep a watchlist, open charts and see on-chain details for each token.

Live: [solhack-seven.vercel.app](https://solhack-seven.vercel.app)

| Folder                     | What it is                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| [`frontend/`](frontend/)   | React 19 + Vite + Tailwind. The landing page at `/` and the dashboard at `/app/`.              |
| [`backend/`](backend/)     | Bun + Hono API. Privy sign-in, Supabase Postgres via Drizzle, and a CoinGecko proxy that keeps the API key on the server. |

## Run it locally

You need [Bun](https://bun.sh), a Supabase Postgres database, a Privy app and a CoinGecko API key.

```bash
# 1. API on http://localhost:8787
cd backend
bun install
cp .env.example .env        # fill in DATABASE_URL, PRIVY_*, COINGECKO_*
bun run db:migrate
bun run dev

# 2. Web app on http://localhost:5173 (in a second terminal)
cd frontend
bun install
cp .env.example .env.local  # set VITE_PRIVY_APP_ID
bun run dev
```

In development, Vite forwards `/api` to the backend, so the browser never sees the CoinGecko key.
The READMEs in [`frontend/`](frontend/README.md) and [`backend/`](backend/README.md) cover each
part in more detail.

## Data

Market data comes from the [CoinGecko API](https://www.coingecko.com/en/api). Prices and
information only, not financial advice.
