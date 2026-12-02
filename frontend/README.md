# Frontend

React 19 + TypeScript + Vite, with two pages:

| URL     | Entry                              | What it is                                                     |
| ------- | ---------------------------------- | -------------------------------------------------------------- |
| `/`     | `index.html` → `src/main.tsx`      | Landing page. Every "Launch app" button links to `/app/`.     |
| `/app/` | `app/index.html` → `src/app/main.tsx` | Dashboard, gated by a Privy Solana wallet login.            |

```bash
pnpm install
cp .env.example .env.local   # set VITE_PRIVY_APP_ID
pnpm dev                     # http://localhost:5173  (the backend must be running on :8787)
pnpm build                   # outputs to dist/  (dist/index.html + dist/app/index.html)
```

In development, Vite proxies `/api/*` and `/health` to the backend (`API_PROXY_TARGET`, default
`http://localhost:8787`). The browser never sees the CoinGecko key.

## Dashboard layout (`src/app/`)

```
main.tsx                     mounts Providers → AppRoot (or SetupPage if VITE_PRIVY_APP_ID is missing)
env.ts                       VITE_* config
providers/
  AppProviders.tsx           PrivyProvider (Solana-only wallets) + react-query
  queryClient.ts
lib/
  api.ts                     fetch wrapper: adds the Privy access token (+ identity token on sync)
  format.ts, constants.ts
hooks/
  queries.ts                 one react-query hook per backend endpoint
  useUrlState.ts             ?view=…&open=rwa:tesla, so views can be shared and reloaded
pages/                       AppRoot (auth gate), LoginPage, DashboardPage, SetupPage
components/
  Topbar.tsx                 global search, wallet chip, sign out
  charts/                    PriceChart (crosshair + tooltip + data table), Sparkline, SectorBars, TypeSplit
  ui/                        Drawer, StarButton (watchlist), ErrorNote (plan-aware), small bits
features/
  rwa/                       Overview tiles + charts, RwaTable (every tokenized RWA), RwaDetail
  tokens/                    TokensView (xStocks, Ondo, bStocks…), CoinDetail
  onchain/                   PoolsView (tokenized-stock pools), SolanaTokenPanel (pools, trades, holders)
  watchlist/                 WatchlistView (stored in Supabase)
styles/app.css               dashboard styles (Umbra tokens; separate from the landing CSS)
```

Endpoints that need a higher CoinGecko plan return `PLAN_REQUIRED`. The UI shows a short note
for those instead of an error. The hackathon's Analyst plan unlocks all of them.

## Landing layout (`src/`)

```
App.tsx                      page composition (section order)
components/layout|sections/  Intro, Masthead, Drawer, Footer, Hero, Problem, Ships, …
hooks/useUmbraRuntime.ts     boots the animation/interaction runtime once after mount
lib/umbra/                   GSAP / ScrollTrigger / Lenis motion and demos
styles/umbra.css, base.css
config/links.ts              APP_URL used by every "Launch app" button
```

The scripts in `lib/umbra/` drive the DOM by id and class. If you rename an `id` or `className`
in a section, update the matching selector there too.
