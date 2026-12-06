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

  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),

  /** Encrypts every platform wallet's secret key. `openssl rand -base64 32` */
  WALLET_ENCRYPTION_KEY: z
    .string()
    .trim()
    .refine((v) => Buffer.from(v, "base64").length === 32, "WALLET_ENCRYPTION_KEY must be 32 random bytes, base64 (openssl rand -base64 32)"),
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
