import type { Env } from "./lib/env";
import type { Database } from "./db/client";
import type { AuthClaims, AuthService } from "./services/auth";
import type { CoinGeckoClient } from "./services/coingecko";
import type { JupiterClient } from "./services/jupiter";
import type { LifiClient } from "./services/lifi";
import type { WalletSigner } from "./services/signer";

/** Injected so tests can swap in fakes. */
export interface AppDeps {
  config: Pick<Env, "CORS_ORIGINS" | "NODE_ENV" | "RATE_LIMIT_PER_MINUTE"> & { PRIVY_APP_ID?: string };
  db: Database;
  auth: AuthService;
  coingecko: CoinGeckoClient;
  /** Swaps inside Solana: stock tokens, funds. */
  jupiter: JupiterClient;
  /** Cross-chain swaps only (the Tools page). */
  lifi: LifiClient;
  /** Tape's signer for automatic fund rebalancing; absent when the server has no key for it. */
  signer?: WalletSigner;
}

export interface AppEnv {
  Variables: {
    auth: AuthClaims;
  };
}
