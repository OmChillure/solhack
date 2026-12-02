import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { requireAuth } from "./middleware/auth";
import { notFound, onError } from "./middleware/error-handler";
import { rateLimit } from "./middleware/rate-limit";
import { authRoutes } from "./routes/auth";
import { coinRoutes } from "./routes/coins";
import { healthRoutes } from "./routes/health";
import { marketRoutes } from "./routes/market";
import { onchainRoutes } from "./routes/onchain";
import { rwaRoutes } from "./routes/rwa";
import { watchlistRoutes } from "./routes/watchlist";
import type { AppDeps, AppEnv } from "./types";

/**
 *   /health            public probes
 *   /api/*             requireAuth (Privy JWT) → rateLimit → route modules
 *     /auth            sync + me (Supabase users)
 *     /rwa             tokenized stocks / commodities / ETFs
 *     /coins           coin markets, categories, charts
 *     /market          global, search, trending, RWA sectors, API usage
 *     /onchain         Solana (and other) DEX pools, trades, OHLCV, holders
 *     /watchlist       per-user starred assets
 */
export function createApp(deps: AppDeps) {
  const app = new Hono<AppEnv>();

  app.use("*", requestId());
  if (deps.config.NODE_ENV !== "test") app.use("*", logger());
  app.use("*", secureHeaders());
  app.use(
    "*",
    cors({
      origin: deps.config.CORS_ORIGINS,
      allowHeaders: ["Authorization", "Content-Type", "privy-id-token"],
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      exposeHeaders: ["RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset", "X-Request-Id"],
      maxAge: 600,
    }),
  );

  app.onError(onError);
  app.notFound(notFound);

  app.route("/health", healthRoutes(deps));

  const api = new Hono<AppEnv>()
    .use("*", requireAuth(deps.auth, { debug: deps.config.NODE_ENV !== "production", appId: deps.config.PRIVY_APP_ID }))
    .use("*", rateLimit({ limit: deps.config.RATE_LIMIT_PER_MINUTE }))
    .use("*", async (c, next) => {
      await next();
      // Required attribution for anything built on the CoinGecko API.
      c.header("X-Data-Source", "CoinGecko API");
    })
    .route("/auth", authRoutes(deps))
    .route("/rwa", rwaRoutes(deps))
    .route("/coins", coinRoutes(deps))
    .route("/market", marketRoutes(deps))
    .route("/onchain", onchainRoutes(deps))
    .route("/watchlist", watchlistRoutes(deps));

  app.route("/api", api);
  return app;
}

export type App = ReturnType<typeof createApp>;
