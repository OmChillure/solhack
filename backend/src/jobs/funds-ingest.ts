/** Runs the funds job once against the database in backend/.env.  Run: `bun run funds:ingest` */
import { createDb } from "../db/client";
import { loadEnv } from "../lib/env";
import { CoinGeckoClient } from "../services/coingecko";
import { runFundsIngest } from "../services/funds/job";
import { JupiterClient } from "../services/jupiter";
import { TiingoClient } from "../services/tiingo";

const env = loadEnv();
const { db, close } = createDb(env.DATABASE_URL);
const started = Date.now();

try {
  const report = await runFundsIngest({
    db,
    coingecko: new CoinGeckoClient({ apiKey: env.COINGECKO_API_KEY, plan: env.COINGECKO_API_PLAN }),
    jupiter: new JupiterClient({ apiKey: env.JUPITER_API_KEY }),
    tiingo: env.TIINGO_API_KEY ? new TiingoClient({ apiKey: env.TIINGO_API_KEY }) : undefined,
    log: (m) => console.log(`· ${m}`),
  });
  console.log(JSON.stringify(report, null, 2));
  console.log(`✔ funds rebuilt in ${Math.round((Date.now() - started) / 1000)}s`);
} catch (err) {
  console.error("✖ funds job failed:", err);
  process.exitCode = 1;
} finally {
  await close();
}
