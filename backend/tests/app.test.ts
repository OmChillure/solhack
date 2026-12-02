import { describe, expect, test } from "bun:test";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import { createPrivyAuth, toProfile } from "../src/services/auth";
import { makeApp, planError } from "./helpers";

const TOKEN = "valid:did:privy:alice";

describe("public + auth boundary", () => {
  test("GET /health is public", async () => {
    const { call } = await makeApp();
    const res = await call("/health");
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
  });

  test("/api/* without a token → 401 in the error envelope", async () => {
    const { call, calls } = await makeApp();
    const res = await call("/api/rwa/markets");
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
    expect(calls.length).toBe(0);
  });

  test("/api/* with a rejected token → 401", async () => {
    const { call } = await makeApp();
    const res = await call("/api/rwa/markets", { token: "forged" });
    expect(res.status).toBe(401);
    expect((await res.json()).error.message).toMatch(/rejected: bad token/);
  });

  test("unknown route → JSON 404", async () => {
    const { call } = await makeApp();
    const res = await call("/nope");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
  });

  test("CORS preflight allows the frontend origin and the auth headers", async () => {
    const { call } = await makeApp();
    const res = await call("/api/rwa/markets", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:5173", "access-control-request-method": "GET", "access-control-request-headers": "authorization,privy-id-token" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    expect(res.headers.get("access-control-allow-headers")?.toLowerCase()).toContain("privy-id-token");
  });
});

describe("CoinGecko proxy", () => {
  const markets = [{ id: "tesla", symbol: "tsla", name: "Tesla", asset_type: "stock", tokenized_market_data: { current_price: 418 } }];

  test("forwards query, uses pro base URL + key header, sets attribution header", async () => {
    const { call, calls } = await makeApp({ routes: { "/rwas/markets": () => Response.json(markets) } });
    const res = await call("/api/rwa/markets?asset_type=stock&per_page=50&sparkline=true", { token: TOKEN });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(markets);
    expect(res.headers.get("x-data-source")).toBe("CoinGecko API");
    const [hit] = calls;
    expect(hit!.url.origin).toBe("https://pro-api.coingecko.com");
    expect(hit!.headers.get("x-cg-pro-api-key")).toBe("cg-test-key");
    expect(Object.fromEntries(hit!.url.searchParams)).toEqual({ asset_type: "stock", per_page: "50", sparkline: "true" });
  });

  test("demo plan uses the demo host + header", async () => {
    const { call, calls } = await makeApp({ plan: "demo", routes: { "/rwas/list": () => Response.json([]) } });
    await call("/api/rwa/list", { token: TOKEN });
    expect(calls[0]!.url.origin).toBe("https://api.coingecko.com");
    expect(calls[0]!.headers.get("x-cg-demo-api-key")).toBe("cg-test-key");
  });

  test("identical requests are served from cache", async () => {
    const { call, calls } = await makeApp({ routes: { "/rwas/markets": () => Response.json(markets) } });
    await Promise.all([call("/api/rwa/markets?page=1", { token: TOKEN }), call("/api/rwa/markets?page=1", { token: TOKEN })]);
    await call("/api/rwa/markets?page=1", { token: TOKEN });
    expect(calls.length).toBe(1);
  });

  test("invalid query → 400 before any upstream call", async () => {
    const { call, calls } = await makeApp();
    const res = await call("/api/rwa/markets?asset_type=bond", { token: TOKEN });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("BAD_REQUEST");
    expect(calls.length).toBe(0);
  });

  test("plan-gated upstream 401 → 403 PLAN_REQUIRED", async () => {
    const { call } = await makeApp({ routes: { "/rwas/tesla/tickers": planError } });
    const res = await call("/api/rwa/tesla/tickers", { token: TOKEN });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("PLAN_REQUIRED");
  });

  test("upstream 429 → 429 RATE_LIMITED", async () => {
    const { call } = await makeApp({ routes: { "/global": () => new Response("{}", { status: 429 }) } });
    const res = await call("/api/market/global", { token: TOKEN });
    expect(res.status).toBe(429);
  });

  test("RWA chart falls back to the Solana xStock token when the plan lacks /rwas/{id}/market_chart", async () => {
    const { call, calls } = await makeApp({
      routes: {
        "/rwas/tesla/market_chart": planError,
        "/rwas/tesla": () =>
          Response.json({
            id: "tesla",
            tokens: [
              { id: "tesla-bstocks", platforms: { "binance-smart-chain": "0x1" } },
              { id: "tesla-xstock", name: "Tesla xStock", platforms: { solana: "XsDo" }, issuer_details: { id: "xstocks-ecosystem" } },
            ],
          }),
        "/coins/tesla-xstock/market_chart": () => Response.json({ prices: [[1, 400]], market_caps: [[1, 9]], total_volumes: [[1, 3]] }),
      },
    });
    const res = await call("/api/rwa/tesla/chart?days=30", { token: TOKEN });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toEqual({ kind: "token", id: "tesla-xstock", name: "Tesla xStock" });
    expect(body.prices).toEqual([[1, 400]]);
    expect(calls.at(-1)!.url.searchParams.get("days")).toBe("30");
  });

  test("RWA chart uses the native endpoint when available", async () => {
    const { call } = await makeApp({
      routes: { "/rwas/gold/market_chart": () => Response.json({ tokenized_prices: [[1, 2]], tokenized_market_caps: [], tokenized_total_volumes: [] }) },
    });
    const body = await (await call("/api/rwa/gold/chart", { token: TOKEN })).json();
    expect(body.source.kind).toBe("rwa");
    expect(body.prices).toEqual([[1, 2]]);
  });

  test("/coins/categories is not swallowed by /coins/:id", async () => {
    const { call, calls } = await makeApp({ routes: { "/coins/categories": () => Response.json([]) } });
    expect((await call("/api/coins/categories", { token: TOKEN })).status).toBe(200);
    expect(calls[0]!.url.pathname).toBe("/api/v3/coins/categories");
  });

  test("rwa-categories filters to tokenized/RWA sectors", async () => {
    const cats = [
      { id: "xstocks-ecosystem", name: "xStocks Ecosystem" },
      { id: "meme-token", name: "Meme" },
      { id: "some-new-thing", name: "Tokenized Real Estate" },
    ];
    const { call } = await makeApp({ routes: { "/coins/categories": () => Response.json(cats) } });
    const body = await (await call("/api/market/rwa-categories", { token: TOKEN })).json();
    expect(body.map((c: { id: string }) => c.id)).toEqual(["xstocks-ecosystem", "some-new-thing"]);
  });

  test("onchain megafilter sends the rwa_stock preset", async () => {
    const { call, calls } = await makeApp({ routes: { "/onchain/pools/megafilter": () => Response.json({ data: [] }) } });
    expect((await call("/api/onchain/rwa-pools", { token: TOKEN })).status).toBe(200);
    const q = calls[0]!.url.searchParams;
    expect(q.get("quote_token_preset")).toBe("rwa_stock");
    expect(q.get("networks")).toBe("solana");
  });

  test("onchain address params are validated", async () => {
    const { call, calls } = await makeApp();
    const res = await call("/api/onchain/networks/solana/tokens/..%2F..%2Fkey", { token: TOKEN });
    expect(res.status).toBe(400);
    expect(calls.length).toBe(0);
  });
});

describe("users + watchlist (Supabase/Postgres)", () => {
  test("sync upserts the user with their Solana wallet; me returns it", async () => {
    const { call } = await makeApp({ profiles: { "did:privy:alice": { solanaWallets: ["AliceSo1ana111111111111111111111111111111111"], email: "a@x.io" } } });
    const sync = await call("/api/auth/sync", { method: "POST", token: TOKEN, headers: { "privy-id-token": "id" } });
    expect(sync.status).toBe(200);
    const body = await sync.json();
    expect(body.profileSynced).toBe(true);
    expect(body.user).toMatchObject({ privyDid: "did:privy:alice", walletAddress: "AliceSo1ana111111111111111111111111111111111", email: "a@x.io" });

    const me = await (await call("/api/auth/me", { token: TOKEN })).json();
    expect(me.user.id).toBe(body.user.id);
  });

  test("a failed profile lookup still records the DID without wiping known fields", async () => {
    const { call } = await makeApp({ profiles: { "did:privy:alice": { solanaWallets: ["W1111111111111111111111111111111"] } } });
    await call("/api/auth/sync", { method: "POST", token: TOKEN });
    const bob = await (await call("/api/auth/sync", { method: "POST", token: "valid:did:privy:bob" })).json();
    expect(bob.profileSynced).toBe(false);
    expect(bob.user.walletAddress).toBeNull();
    const alice = await (await call("/api/auth/me", { token: TOKEN })).json();
    expect(alice.user.walletAddress).toBe("W1111111111111111111111111111111");
  });

  test("watchlist add / list / remove, isolated per user", async () => {
    const { call } = await makeApp();
    const put = await call("/api/watchlist", {
      method: "PUT",
      token: TOKEN,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "rwa", assetId: "tesla", label: "Tesla" }),
    });
    expect(put.status).toBe(201);
    // idempotent
    await call("/api/watchlist", { method: "PUT", token: TOKEN, headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "rwa", assetId: "tesla" }) });

    const mine = await (await call("/api/watchlist", { token: TOKEN })).json();
    expect(mine.items.map((i: { assetId: string }) => i.assetId)).toEqual(["tesla"]);
    const bobs = await (await call("/api/watchlist", { token: "valid:did:privy:bob" })).json();
    expect(bobs.items).toEqual([]);

    expect((await call("/api/watchlist/rwa/tesla", { method: "DELETE", token: "valid:did:privy:bob" })).status).toBe(404);
    expect((await call("/api/watchlist/rwa/tesla", { method: "DELETE", token: TOKEN })).status).toBe(204);
    expect((await (await call("/api/watchlist", { token: TOKEN })).json()).items).toEqual([]);
  });

  test("watchlist rejects bad bodies", async () => {
    const { call } = await makeApp();
    const res = await call("/api/watchlist", { method: "PUT", token: TOKEN, headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "nft", assetId: "x" }) });
    expect(res.status).toBe(400);
  });
});

describe("rate limiting", () => {
  test("per-user limit returns 429 with Retry-After", async () => {
    const { call } = await makeApp({ rateLimit: 2, routes: { "/global": () => Response.json({}) } });
    expect((await call("/api/market/global", { token: TOKEN })).status).toBe(200);
    expect((await call("/api/market/global", { token: TOKEN })).status).toBe(200);
    const third = await call("/api/market/global", { token: TOKEN });
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBeTruthy();
    // another user has their own bucket
    expect((await call("/api/market/global", { token: "valid:did:privy:bob" })).status).toBe(200);
  });
});

describe("Privy integration (real SDK, offline key)", () => {
  test("verifies a correctly signed ES256 access token and rejects tampered ones", async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256", { extractable: true });
    const appId = "test-app-id";
    const auth = createPrivyAuth({ appId, appSecret: "secret", verificationKey: await exportSPKI(publicKey) });
    const now = Math.floor(Date.now() / 1000);
    const sign = (claims: Record<string, unknown>) =>
      new SignJWT({ sid: "sess-1", ...claims }).setProtectedHeader({ alg: "ES256", typ: "JWT" }).setIssuer("privy.io").setIssuedAt(now).setExpirationTime(now + 3600).sign(privateKey);

    const good = await sign({ sub: "did:privy:alice", aud: appId });
    expect(await auth.verifyAccessToken(good)).toEqual({ privyDid: "did:privy:alice", sessionId: "sess-1", expiresAt: now + 3600 });

    const wrongApp = await sign({ sub: "did:privy:alice", aud: "other-app" });
    await expect(auth.verifyAccessToken(wrongApp)).rejects.toThrow();
    await expect(auth.verifyAccessToken(good.slice(0, -4) + "AAAA")).rejects.toThrow();
  });

  test("toProfile lists external Solana wallets before embedded ones", () => {
    const profile = toProfile({
      id: "did:privy:alice",
      created_at: 0,
      has_accepted_terms: true,
      is_guest: false,
      mfa_methods: [],
      linked_accounts: [
        { type: "wallet", chain_type: "solana", connector_type: "embedded", address: "Embedded" },
        { type: "wallet", chain_type: "ethereum", address: "0xabc" },
        { type: "wallet", chain_type: "solana", connector_type: "solana_adapter", address: "Phantom" },
        { type: "email", address: "a@x.io" },
      ],
    } as never);
    expect(profile).toEqual({ privyDid: "did:privy:alice", solanaWallets: ["Phantom", "Embedded"], email: "a@x.io" });
  });
});
