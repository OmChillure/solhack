import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { createApp } from "../src/app";
import type { Database } from "../src/db/client";
import * as schema from "../src/db/schema";
import type { AuthService, PrivyProfile } from "../src/services/auth";
import { CoinGeckoClient } from "../src/services/coingecko";
import { JupiterClient } from "../src/services/jupiter";
import { LifiClient } from "../src/services/lifi";

/** Real Postgres (WASM) with the real migrations applied. */
export async function testDb() {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: new URL("../drizzle", import.meta.url).pathname });
  return db as unknown as Database;
}

/** Tokens look like `valid:<did>`; anything else is rejected. */
export function fakeAuth(profiles: Record<string, Partial<PrivyProfile>> = {}): AuthService {
  return {
    async verifyAccessToken(token) {
      if (!token.startsWith("valid:")) throw new Error("bad token");
      return { privyDid: token.slice(6), sessionId: "sess", expiresAt: 9_999_999_999 };
    },
    async getProfile(did) {
      const p = profiles[did];
      if (!p) throw new Error("no profile");
      return { privyDid: did, solanaWallets: [], wallets: [], tapeWallet: null, email: null, ...p };
    },
  };
}

export type Route = (url: URL) => Response | Promise<Response>;

/** Stub fetch that records calls and answers from a path → handler map. */
export function fakeFetch(routes: Record<string, Route>) {
  const calls: { url: URL; headers: Headers }[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    calls.push({ url, headers: new Headers(init?.headers) });
    const path = url.pathname.replace(/^\/api\/v3/, "");
    const handler = routes[path];
    if (!handler) return Response.json({ error: "coin not found" }, { status: 404 });
    return handler(url);
  }) as typeof fetch;
  return { impl, calls };
}

export const planError = () =>
  Response.json(
    { status: { error_code: 401, error_message: "This request is exclusive to Basic plan or above subscribers only." } },
    { status: 401 },
  );

export async function makeApp(opts: { routes?: Record<string, Route>; profiles?: Record<string, Partial<PrivyProfile>>; plan?: "demo" | "pro"; rateLimit?: number } = {}) {
  const db = await testDb();
  const fetcher = fakeFetch(opts.routes ?? {});
  const coingecko = new CoinGeckoClient({ apiKey: "cg-test-key", plan: opts.plan ?? "pro", fetch: fetcher.impl });
  const app = createApp({
    config: { CORS_ORIGINS: ["http://localhost:5173"], NODE_ENV: "test", RATE_LIMIT_PER_MINUTE: opts.rateLimit ?? 1000 },
    db,
    auth: fakeAuth(opts.profiles),
    coingecko,
    jupiter: new JupiterClient({ fetch: fetcher.impl }),
    lifi: new LifiClient({ integrator: "tape-test", fetch: fetcher.impl }),
  });
  const call = (path: string, init: RequestInit & { token?: string } = {}) => {
    const headers = new Headers(init.headers);
    if (init.token) headers.set("authorization", `Bearer ${init.token}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests assert on loose JSON
    return app.request(path, { ...init, headers }) as Promise<Omit<Response, "json"> & { json(): Promise<any> }>;
  };
  return { app, db, call, calls: fetcher.calls };
}
