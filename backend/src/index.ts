import { createApp } from "./app";
import { loadEnv } from "./lib/env";
import { createDb } from "./db/client";
import { createPrivyAuth } from "./services/auth";
import { CoinGeckoClient } from "./services/coingecko";
import { startFundsSchedule } from "./services/funds/job";
import { JupiterClient } from "./services/jupiter";
import { LifiClient } from "./services/lifi";
import { TiingoClient } from "./services/tiingo";

const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);

const coingecko = new CoinGeckoClient({ apiKey: env.COINGECKO_API_KEY, plan: env.COINGECKO_API_PLAN });
const jupiter = new JupiterClient({ apiKey: env.JUPITER_API_KEY });
const lifi = new LifiClient({ apiKey: env.LIFI_API_KEY, integrator: env.LIFI_INTEGRATOR });
const tiingo = env.TIINGO_API_KEY ? new TiingoClient({ apiKey: env.TIINGO_API_KEY }) : undefined;

const app = createApp({
  config: env,
  db,
  auth: createPrivyAuth({
    appId: env.PRIVY_APP_ID,
    appSecret: env.PRIVY_APP_SECRET,
    verificationKey: env.PRIVY_JWT_VERIFICATION_KEY,
  }),
  coingecko,
  jupiter,
  lifi,
});

const server = Bun.serve({ port: env.PORT, fetch: app.fetch });

console.log(`▲ API listening on ${server.url} (CoinGecko plan: ${env.COINGECKO_API_PLAN}, Jupiter key: ${env.JUPITER_API_KEY ? "set" : "none"}, LI.FI key: ${env.LIFI_API_KEY ? "set" : "none"}, Tiingo key: ${tiingo ? "set" : "none"})`);

const stopFunds = env.FUNDS_SCHEDULE === "on" ? startFundsSchedule({ db, coingecko, jupiter, tiingo }) : () => {};

const shutdown = async () => {
  stopFunds();
  await server.stop();
  await close();

  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
