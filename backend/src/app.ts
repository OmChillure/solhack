import { Hono } from "hono";
import { cors } from "hono/cors";
import { createMiddleware } from "hono/factory";
import { logger } from "hono/logger";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { requireAuth } from "./lib/require-auth";
import { notFound, onError } from "./lib/error-handler";
import { rateLimit } from "./lib/rate-limit";
import { authRoutes } from "./routes/auth";
import { bridgeRoutes } from "./routes/bridge";
import { coinMarketRoutes, coinRoutes } from "./routes/coins";
import { fundTradeRoutes } from "./routes/fund-trade";
import { fundsRoutes } from "./routes/funds";
import { healthRoutes } from "./routes/health";
import { portfolioRoutes } from "./routes/portfolio";
import { rwaMarketRoutes, rwaRoutes } from "./routes/rwa";
import { swapRoutes } from "./routes/swap";
import { watchlistRoutes } from "./routes/watchlist";
import type { AppDeps, AppEnv } from "./types";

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

  // Required attribution for anything built on the CoinGecko API.
  const attribution = createMiddleware<AppEnv>(async (c, next) => {
    await next();
    c.header("X-Data-Source", "CoinGecko API");
  });

  /** No sign-in: the asset list and token prices, rate-limited per client IP. */
  const publicApi = new Hono<AppEnv>()
    .use("*", rateLimit({ limit: deps.config.RATE_LIMIT_PER_MINUTE }))
    .use("*", attribution)
    .route("/rwa", rwaMarketRoutes(deps))
    .route("/coins", coinMarketRoutes(deps));

  /** Everything else needs a Privy access token. */
  const api = new Hono<AppEnv>()
    .use("*", requireAuth(deps.auth, { debug: deps.config.NODE_ENV !== "production", appId: deps.config.PRIVY_APP_ID }))
    .use("*", rateLimit({ limit: deps.config.RATE_LIMIT_PER_MINUTE }))
    .use("/rwa/*", attribution)
    .use("/coins/*", attribution)
    .use("/portfolio/*", attribution)
    .route("/auth", authRoutes(deps))
    .route("/rwa", rwaRoutes(deps))
    .route("/coins", coinRoutes(deps))
    .route("/watchlist", watchlistRoutes(deps))
    .route("/portfolio", portfolioRoutes(deps))
    .route("/swap", swapRoutes(deps))
    .route("/funds", fundTradeRoutes(deps))
    .route("/bridge", bridgeRoutes(deps));

  // Registered first so /api/public/* never reaches requireAuth. Funds come before the rest of
  // the public API because their data isn't CoinGecko's.
  app.route("/api/public/funds", fundsRoutes(deps));
  app.route("/api/public", publicApi);
  app.route("/api", api);

  return app;
}
