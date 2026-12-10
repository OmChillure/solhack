# Frontend

React 19 + TypeScript + Vite, with two pages:

| URL     | Entry                              | What it is                                                     |
| ------- | ---------------------------------- | -------------------------------------------------------------- |
| `/`     | `index.html` → `src/main.tsx`      | Landing page. Every "Launch app" button links to `/app/`.     |
| `/app/` | `app/index.html` → `src/app/main.tsx` | Dashboard. The asset list is public; search, other tabs and asset pages need a Privy Solana wallet. |

```bash
bun install
cp .env.example .env.local   # set PRIVY_APP_ID
bun run dev                  # http://localhost:5173  (the backend must be running on :8787)
bun run build                # outputs to dist/  (dist/index.html + dist/app/index.html)
```

In development, Vite proxies `/api/*` and `/health` to the backend (`API_PROXY_TARGET`, default
`http://localhost:8787`). The browser never sees the CoinGecko key.

## Dashboard layout (`src/app/`)

```
main.tsx                     mounts Providers → AppRoot (or SetupPage if PRIVY_APP_ID is missing)
env.ts                       browser config (names listed in vite.config.ts envPrefix)
providers/
  AppProviders.tsx           PrivyProvider (sign in: Solana wallet, Google, X) + react-query
  queryClient.ts
lib/
  api.ts                     fetch wrapper: adds the Privy access token (+ identity token on sync)
  format.ts, constants.ts
hooks/
  queries.ts                 one react-query hook per backend endpoint
  useUrlState.ts             ?view=…&open=rwa:tesla, so views can be shared and reloaded
pages/                       AppRoot, DashboardPage, SetupPage
hooks/useConnect.tsx         one Privy login for the app: ready / authenticated / connect()
components/
  Topbar.tsx                 Connect wallet (signed out), wallet chip + sign out (signed in)
  ConnectGate.tsx            "connect a wallet to see …" panel around every signed-in view
  charts/                    PriceChart (crosshair + tooltip + data table), Sparkline, SectorBars, TypeSplit
  ui/                        Drawer, StarButton (watchlist), ErrorNote (plan-aware), small bits
features/
  rwa/                       Overview tiles + charts, RwaTable (every tokenized RWA), RwaDetail
  tokens/                    TokensView (xStocks, Ondo, bStocks…), CoinDetail
  onchain/                   PoolsView (tokenized-stock pools), SolanaTokenPanel (pools, trades, holders)
  watchlist/                 WatchlistView (stored in Supabase)
components/ui/styles.ts      shared Tailwind class strings (buttons, inputs, panels, tables…)
tailwind.css                 Tailwind entry: light/dark colour roles, fonts, keyframes
```

Endpoints that need a higher CoinGecko plan return `PLAN_REQUIRED`. The UI shows a short note
for those instead of an error. The hackathon's Analyst plan unlocks all of them.

## Landing layout (`src/`)

```
App.tsx                      page composition: masthead, hero, then the sections below
components/layout/           Masthead, Drawer, SvgSprites
components/sections/         Hero (+ HeroMap)
components/aoutive/          everything below the hero: sections-{1440,1024,390}.html (one per
                             breakpoint), AoutiveSections.tsx (FAQ, cycling list), motion.ts
                             (scroll fades, heading reveal, counters)
hooks/useUmbraRuntime.ts     boots the animation/interaction runtime once after mount
lib/umbra/                   GSAP / ScrollTrigger / Lenis motion
styles/landing.css           Tailwind entry; hand-written styles are utility classes in the components
styles/template/             the template's generated CSS, kept as is: umbra.css, base.css,
                             aoutive.css (the sections, scoped under .aoutive) and
                             aoutive-tape.css (hand edits for that copied markup)
public/aoutive/              the sections' fonts and images
config/links.ts              APP_URL used by every "Launch app" button
```

The scripts in `lib/umbra/` drive the DOM by id and class. If you rename an `id` or `className`
in a section, update the matching selector there too.
