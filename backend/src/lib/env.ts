import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),

  DATABASE_URL: z.string().url("DATABASE_URL must be a postgres connection string"),

  PRIVY_APP_ID: z.string().min(1, "PRIVY_APP_ID is required"),
  PRIVY_APP_SECRET: z.string().min(1, "PRIVY_APP_SECRET is required"),
  PRIVY_JWT_VERIFICATION_KEY: optionalString,

  COINGECKO_API_KEY: z.string().min(1, "COINGECKO_API_KEY is required"),
  COINGECKO_API_PLAN: z.enum(["demo", "pro"]).default("pro"),

  // Optional: Jupiter (swaps inside Solana) works without a key at 0.5 requests a second; a free key gives 1.
  JUPITER_API_KEY: optionalString,

  // Optional: Tiingo (real stock closing prices for the funds' 1/3/6/12-month returns). Without it,
  // returns come from the Solana tokens' own history, which is often shorter than a year.
  TIINGO_API_KEY: optionalString,

  // Optional: LI.FI (cross-chain swaps) works without a key, just under a lower rate limit.
  LIFI_API_KEY: optionalString,
  LIFI_INTEGRATOR: z.string().trim().min(1).default("tape"),

  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),

  /** "off" stops the daily funds job in this process (run `bun run funds:ingest` by hand instead). */
  FUNDS_SCHEDULE: z.enum(["on", "off"]).default("on"),

  // Optional: automatic fund rebalancing. A Privy authorization key (dashboard → Wallet
  // infrastructure → Authorization keys): its id is the signer users add to their wallet, and its
  // private key (base64 PKCS8, no PEM header) lets this server sign their rebalance trades.
  // Without both, users rebalance by hand.
  PRIVY_SIGNER_ID: optionalString,
  PRIVY_SIGNER_PRIVATE_KEY: optionalString,
  /** "off" stops the weekday rebalance in this process. */
  REBALANCE_SCHEDULE: z.enum(["on", "off"]).default("on"),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = EnvSchema.safeParse(source);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  • ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");

    console.error(`\n✖ Invalid environment — check backend/.env (see .env.example):\n${problems}\n`);
    process.exit(1);
  }

  const key = parsed.data.PRIVY_JWT_VERIFICATION_KEY?.replace(/\\n/g, "\n");

  return { ...parsed.data, PRIVY_JWT_VERIFICATION_KEY: key };
}
