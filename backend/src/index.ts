import { createApp } from "./app";
import { loadEnv } from "./lib/env";
import { createDb } from "./db/client";
import { createPrivyAuth } from "./services/auth";
import { CoinGeckoClient } from "./services/coingecko";
import { createWalletVault } from "./services/wallet-vault";

const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);

const app = createApp({
  config: env,
  db,
  auth: createPrivyAuth({
    appId: env.PRIVY_APP_ID,
    appSecret: env.PRIVY_APP_SECRET,
    verificationKey: env.PRIVY_JWT_VERIFICATION_KEY,
  }),
  coingecko: new CoinGeckoClient({ apiKey: env.COINGECKO_API_KEY, plan: env.COINGECKO_API_PLAN }),
  vault: createWalletVault(env.WALLET_ENCRYPTION_KEY),
});

const server = Bun.serve({ port: env.PORT, fetch: app.fetch });

console.log(`▲ API listening on ${server.url} (CoinGecko plan: ${env.COINGECKO_API_PLAN})`);

const shutdown = async () => {
  await server.stop();
  await close();

  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
