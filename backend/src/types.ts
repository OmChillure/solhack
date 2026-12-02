import type { Env } from "./config/env";
import type { Database } from "./db/client";
import type { AuthClaims, AuthService } from "./services/auth";
import type { CoinGeckoClient } from "./services/coingecko/client";

/** Everything the app needs from the outside world — injected so tests can fake it. */
export interface AppDeps {
  config: Pick<Env, "CORS_ORIGINS" | "NODE_ENV" | "RATE_LIMIT_PER_MINUTE"> & { PRIVY_APP_ID?: string };
  db: Database;
  auth: AuthService;
  coingecko: CoinGeckoClient;
}

/** Hono generics: values handlers can read with `c.get(...)`. */
export interface AppEnv {
  Variables: {
    auth: AuthClaims;
  };
}
