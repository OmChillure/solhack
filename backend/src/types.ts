import type { Env } from "./lib/env";
import type { Database } from "./db/client";
import type { AuthClaims, AuthService } from "./services/auth";
import type { CoinGeckoClient } from "./services/coingecko";
import type { WalletVault } from "./services/wallet-vault";

/** Injected so tests can swap in fakes. */
export interface AppDeps {
  config: Pick<Env, "CORS_ORIGINS" | "NODE_ENV" | "RATE_LIMIT_PER_MINUTE"> & { PRIVY_APP_ID?: string };
  db: Database;
  auth: AuthService;
  coingecko: CoinGeckoClient;
  vault: WalletVault;
}

export interface AppEnv {
  Variables: {
    auth: AuthClaims;
  };
}
