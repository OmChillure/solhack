import { describe, expect, test } from "bun:test";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import { createPrivyAuth, toProfile } from "../src/services/auth";
import { platformWallets } from "../src/db/schema";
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

  test("/api/public serves the asset list and sectors without a token", async () => {
    const { call } = await makeApp({
      routes: {
        "/rwas/markets": () => Response.json([{ id: "tesla" }]),
        "/coins/categories": () => Response.json([{ id: "tokenized-stock", name: "Tokenized Stock" }]),
      },
    });
    const list = await call("/api/public/rwa/markets?per_page=50");
    expect(list.status).toBe(200);
    expect(await list.json()).toEqual([{ id: "tesla" }]);
    expect(list.headers.get("x-data-source")).toBe("CoinGecko API");
    expect((await call("/api/public/market/rwa-categories")).status).toBe(200);
  });

  test("/api/public exposes nothing else; details, search and watchlist still need a token", async () => {
    const { call, calls } = await makeApp();
    // Anything not on the public list falls through to the signed-in API.
    expect((await call("/api/public/rwa/tesla")).status).toBe(401);
    expect((await call("/api/public/watchlist")).status).toBe(401);
    expect((await call("/api/rwa/tesla")).status).toBe(401);
    expect((await call("/api/watchlist")).status).toBe(401);
    expect(calls.length).toBe(0);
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
    const { call, calls } = await makeApp({ plan: "demo", routes: { "/rwas/markets": () => Response.json([]) } });
    await call("/api/rwa/markets", { token: TOKEN });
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
    const { call } = await makeApp({ routes: { "/rwas/tesla": planError } });
    const res = await call("/api/rwa/tesla", { token: TOKEN });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("PLAN_REQUIRED");
  });

  test("upstream 429 → 429 RATE_LIMITED", async () => {
    const { call } = await makeApp({ routes: { "/coins/categories": () => new Response("{}", { status: 429 }) } });
    const res = await call("/api/market/rwa-categories", { token: TOKEN });
    expect(res.status).toBe(429);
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

  test("ohlcv charts the chain with the most recent volume, oldest candle first", async () => {
    const { call, calls } = await makeApp({
      routes: {
        "/coins/nvidia-xstock": () => Response.json({ platforms: { ethereum: "0xabc", solana: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh" } }),
        "/onchain/networks/eth/tokens/0xabc/ohlcv/hour": () => Response.json({ data: { attributes: { ohlcv_list: [[200, 9, 9, 9, 9, 1]] } } }),
        "/onchain/networks/solana/tokens/Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh/ohlcv/hour": () =>
          Response.json({ data: { attributes: { ohlcv_list: [[200, 2, 3, 1, 2.5, 10], [100, 1, 2, 0.5, 2, 5]] } } }),
      },
    });

    const body = await (await call("/api/coins/nvidia-xstock/ohlcv?tf=4h", { token: TOKEN })).json();

    expect(body.network).toBe("solana");
    expect(body.candles.map((k: { time: number }) => k.time)).toEqual([100, 200]);
    expect(body.candles[1]).toEqual({ time: 200, open: 2, high: 3, low: 1, close: 2.5, volume: 10 });
    expect(calls.filter((x) => x.url.pathname.includes("/ohlcv/")).every((x) => x.url.searchParams.get("aggregate") === "4")).toBe(true);
  });

  test("profile merges CoinGecko categories/notices with on-chain risk facts from the most-held chain", async () => {
    const info = (count: number, score: number) => () =>
      Response.json({ data: { attributes: { gt_score: score, gt_verified: true, holders: { count, distribution_percentage: { top_10: "66.3" } }, mint_authority: "yes", freeze_authority: "no", is_honeypot: "no" } } });

    const { call } = await makeApp({
      routes: {
        "/coins/nvidia-xstock": () =>
          Response.json({ platforms: { ethereum: "0xabc", solana: "Xsc9" }, categories: ["Tokenized Stocks"], public_notice: "<b>Paused</b> on X", links: { homepage: ["", "https://xstocks.com"] } }),
        "/onchain/networks/eth/tokens/0xabc/info": info(10, 20),
        "/onchain/networks/solana/tokens/Xsc9/info": info(5000, 79),
      },
    });

    const body = await (await call("/api/coins/nvidia-xstock/profile", { token: TOKEN })).json();

    expect(body.categories).toEqual(["Tokenized Stocks"]);
    expect(body.notices).toEqual(["Paused on X"]);
    expect(body.homepage).toBe("https://xstocks.com");
    expect(body.onchain).toMatchObject({ network: "solana", gtScore: 79, holders: 5000, top10Pct: 66.3, mintAuthority: "yes", freezeAuthority: "no" });
  });

  test("news is filtered to the token", async () => {
    const { call, calls } = await makeApp({ routes: { "/news": () => Response.json([{ title: "t" }]) } });

    expect(await (await call("/api/coins/pax-gold/news", { token: TOKEN })).json()).toEqual([{ title: "t" }]);
    expect(calls[0]!.url.searchParams.get("coin_id")).toBe("pax-gold");
  });

  test("id params are validated before any upstream call", async () => {
    const { call, calls } = await makeApp();
    const res = await call("/api/coins/..%2F..%2Fkey", { token: TOKEN });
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

  test("first sign-in creates one encrypted Solana wallet; only its address is exposed", async () => {
    const { call, db } = await makeApp({ profiles: { "did:privy:alice": { email: "a@x.io" } } });
    const first = await (await call("/api/auth/sync", { method: "POST", token: TOKEN })).json();
    expect(first.platformWallet).toMatchObject({ chain: "solana" });
    expect(first.platformWallet.address).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
    expect(Object.keys(first.platformWallet).sort()).toEqual(["address", "chain", "createdAt"]);
    expect(first).not.toHaveProperty("wallets");

    // Same wallet on every later call, and on /me; never a second row.
    const again = await (await call("/api/auth/sync", { method: "POST", token: TOKEN })).json();
    const me = await (await call("/api/auth/me", { token: TOKEN })).json();
    expect(again.platformWallet.address).toBe(first.platformWallet.address);
    expect(me.platformWallet.address).toBe(first.platformWallet.address);

    // A second user (who never synced, e.g. Google/X sign-in hitting /me first) gets their own.
    const bob = await (await call("/api/auth/me", { token: "valid:did:privy:bob" })).json();
    expect(bob.platformWallet.address).not.toBe(first.platformWallet.address);

    const rows = await db.select().from(platformWallets);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.address === first.platformWallet.address)?.userId).toBe(first.user.id);
    // The row holds ciphertext, never the raw key, and the response never carries it.
    const raw = JSON.stringify(first) + JSON.stringify(me);
    for (const r of rows) {
      expect(r.ciphertext.length).toBeGreaterThan(0);
      expect(raw.includes(r.ciphertext)).toBe(false);
      expect(raw.includes(r.wrappedDek)).toBe(false);
    }
  });

  test("concurrent first sign-ins still leave exactly one wallet", async () => {
    const { call, db } = await makeApp({ profiles: { "did:privy:alice": {} } });
    const res = await Promise.all([1, 2, 3, 4].map(() => call("/api/auth/sync", { method: "POST", token: TOKEN }).then((r) => r.json())));
    const addresses = new Set(res.map((r) => r.platformWallet.address));
    expect(addresses.size).toBe(1);
    expect(await db.select().from(platformWallets)).toHaveLength(1);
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
    const { call } = await makeApp({ rateLimit: 2, routes: { "/coins/categories": () => Response.json([]) } });
    expect((await call("/api/market/rwa-categories", { token: TOKEN })).status).toBe(200);
    expect((await call("/api/market/rwa-categories", { token: TOKEN })).status).toBe(200);
    const third = await call("/api/market/rwa-categories", { token: TOKEN });
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBeTruthy();
    // another user has their own bucket
    expect((await call("/api/market/rwa-categories", { token: "valid:did:privy:bob" })).status).toBe(200);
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

  test("toProfile lists linked Solana + Ethereum wallets, external before embedded", () => {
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
    expect(profile).toEqual({
      privyDid: "did:privy:alice",
      solanaWallets: ["Phantom", "Embedded"],
      wallets: [
        { address: "0xabc", chain: "ethereum", client: null },
        { address: "Phantom", chain: "solana", client: null },
        { address: "Embedded", chain: "solana", client: null },
      ],
      email: "a@x.io",
    });
  });
});
