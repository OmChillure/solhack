import { describe, expect, test } from "bun:test";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import { createPrivyAuth, toProfile } from "../src/services/auth";
import { fundPositions, fundTokens, users } from "../src/db/schema";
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

  test("/api/public serves the asset list and token prices without a token", async () => {
    const { call } = await makeApp({
      routes: {
        "/rwas/markets": () => Response.json([{ id: "tesla" }]),
        "/coins/markets": () => Response.json([{ id: "tesla" }]),
      },
    });
    const list = await call("/api/public/rwa/markets?per_page=50");
    expect(list.status).toBe(200);
    expect(await list.json()).toEqual([{ id: "tesla" }]);
    expect(list.headers.get("x-data-source")).toBe("CoinGecko API");
    expect((await call("/api/public/coins/markets?ids=tesla")).status).toBe(200);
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
    const res = await call("/api/public/rwa/markets?asset_type=stock&per_page=50&sparkline=true", { token: TOKEN });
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
    await call("/api/public/rwa/markets", { token: TOKEN });
    expect(calls[0]!.url.origin).toBe("https://api.coingecko.com");
    expect(calls[0]!.headers.get("x-cg-demo-api-key")).toBe("cg-test-key");
  });

  test("identical requests are served from cache", async () => {
    const { call, calls } = await makeApp({ routes: { "/rwas/markets": () => Response.json(markets) } });
    await Promise.all([call("/api/public/rwa/markets?page=1", { token: TOKEN }), call("/api/public/rwa/markets?page=1", { token: TOKEN })]);
    await call("/api/public/rwa/markets?page=1", { token: TOKEN });
    expect(calls.length).toBe(1);
  });

  test("invalid query → 400 before any upstream call", async () => {
    const { call, calls } = await makeApp();
    const res = await call("/api/public/rwa/markets?asset_type=bond", { token: TOKEN });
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
    const { call } = await makeApp({ routes: { "/rwas/markets": () => new Response("{}", { status: 429 }) } });
    const res = await call("/api/public/rwa/markets");
    expect(res.status).toBe(429);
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
  test("sync upserts the user with their Tape wallet; me returns it", async () => {
    const { call } = await makeApp({ profiles: { "did:privy:alice": { tapeWallet: "AliceSo1ana111111111111111111111111111111111", email: "a@x.io" } } });
    const sync = await call("/api/auth/sync", { method: "POST", token: TOKEN, headers: { "privy-id-token": "id" } });
    expect(sync.status).toBe(200);
    const body = await sync.json();
    expect(body.profileSynced).toBe(true);
    expect(body.user).toMatchObject({ privyDid: "did:privy:alice", walletAddress: "AliceSo1ana111111111111111111111111111111111", email: "a@x.io" });

    const me = await (await call("/api/auth/me", { token: TOKEN })).json();
    expect(me.user.id).toBe(body.user.id);
  });

  test("sync records the Privy embedded wallet as the Tape wallet", async () => {
    const { call } = await makeApp({
      profiles: { "did:privy:alice": { solanaWallets: ["Phantom1111111111111111111111111111111111111"], tapeWallet: "Tape11111111111111111111111111111111111111111" } },
    });
    const sync = await (await call("/api/auth/sync", { method: "POST", token: TOKEN })).json();
    expect(sync.user.walletAddress).toBe("Tape11111111111111111111111111111111111111111");
    expect(sync).not.toHaveProperty("platformWallet");

    const me = await (await call("/api/auth/me", { token: TOKEN })).json();
    expect(Object.keys(me).sort()).toEqual(["session", "user"]);
  });

  test("a sync before the embedded wallet exists keeps the address once it appears", async () => {
    const profiles: Record<string, { tapeWallet: string | null }> = { "did:privy:alice": { tapeWallet: null } };
    const { call } = await makeApp({ profiles });
    const first = await (await call("/api/auth/sync", { method: "POST", token: TOKEN })).json();
    expect(first.user.walletAddress).toBeNull();

    profiles["did:privy:alice"]!.tapeWallet = "Tape11111111111111111111111111111111111111111";
    const second = await (await call("/api/auth/sync", { method: "POST", token: TOKEN })).json();
    expect(second.user.walletAddress).toBe("Tape11111111111111111111111111111111111111111");
  });

  test("a failed profile lookup still records the DID without wiping known fields", async () => {
    const { call } = await makeApp({ profiles: { "did:privy:alice": { tapeWallet: "W1111111111111111111111111111111" } } });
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
    const { call } = await makeApp({ rateLimit: 2, routes: { "/coins/tesla": () => Response.json({}) } });
    expect((await call("/api/coins/tesla", { token: TOKEN })).status).toBe(200);
    expect((await call("/api/coins/tesla", { token: TOKEN })).status).toBe(200);
    const third = await call("/api/coins/tesla", { token: TOKEN });
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBeTruthy();
    // another user has their own bucket
    expect((await call("/api/coins/tesla", { token: "valid:did:privy:bob" })).status).toBe(200);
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

  test("toProfile lists linked wallets, external first, and picks the embedded Solana wallet as the Tape wallet", () => {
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
      tapeWallet: "Embedded",
      wallets: [
        { address: "0xabc", chain: "ethereum", client: null },
        { address: "Phantom", chain: "solana", client: null },
        { address: "Embedded", chain: "solana", client: null },
      ],
      email: "a@x.io",
    });
  });
});

describe("swaps on Solana (Jupiter)", () => {
  const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const XSTOCK = "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB";
  const WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
  const order = `/api/swap/order?inputMint=${USDC}&outputMint=${XSTOCK}&amount=1000000&taker=${WALLET}`;
  const tokens = () =>
    Response.json([
      { id: USDC, symbol: "USDC", decimals: 6, usdPrice: 1 },
      { id: XSTOCK, symbol: "TSLAx", decimals: 8, usdPrice: 250, icon: "https://x/t.png" },
    ]);

  test("needs sign-in", async () => {
    const { call } = await makeApp();
    expect((await call(order)).status).toBe(401);
  });

  test("order: Jupiter's quote and unsigned transaction, with both tokens' facts", async () => {
    const { call, calls } = await makeApp({
      routes: {
        "/tokens/v2/search": tokens,
        "/swap/v2/order": () =>
          Response.json({
            inputMint: USDC,
            outputMint: XSTOCK,
            inAmount: "1000000",
            outAmount: "400000",
            otherAmountThreshold: "398000",
            feeBps: 5,
            transaction: "AQID",
            requestId: "req-1",
            router: "jupiterz",
            gasless: false,
            inUsdValue: 1,
            outUsdValue: 1,
            signatureFeeLamports: 5000,
            prioritizationFeeLamports: 1000,
            rentFeeLamports: 0,
          }),
      },
    });
    const res = await call(order, { token: TOKEN });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      requestId: "req-1",
      route: "Market maker",
      outAmount: "400000",
      minOutAmount: "398000",
      feeBps: 5,
      networkFeeLamports: 6000,
      outputToken: { mint: XSTOCK, symbol: "TSLAx", decimals: 8, priceUSD: 250 },
      transaction: "AQID",
    });
    const hit = calls.find((c) => c.url.pathname === "/swap/v2/order")!;
    expect(hit.url.origin).toBe("https://api.jup.ag");
    expect(hit.url.searchParams.get("taker")).toBe(WALLET);
    expect(hit.headers.has("x-api-key")).toBe(false);
  });

  test("an order for a different swap than requested is refused", async () => {
    const { call } = await makeApp({
      routes: {
        "/tokens/v2/search": tokens,
        "/swap/v2/order": () =>
          Response.json({ inputMint: USDC, outputMint: USDC, inAmount: "1000000", outAmount: "1", otherAmountThreshold: "1", feeBps: 0, transaction: "AQID", requestId: "r", router: "metis" }),
      },
    });
    expect((await call(order, { token: TOKEN })).status).toBe(502);
  });

  test("bad amount → 400 before calling Jupiter", async () => {
    const { call, calls } = await makeApp();
    const res = await call(order.replace("amount=1000000", "amount=1.5"), { token: TOKEN });
    expect(res.status).toBe(400);
    expect(calls.length).toBe(0);
  });

  test("no route → 404", async () => {
    const { call } = await makeApp({
      routes: { "/tokens/v2/search": tokens, "/swap/v2/order": () => Response.json({ outAmount: "0", transaction: null, requestId: "r", error: "No routes found" }) },
    });
    const res = await call(order, { token: TOKEN });
    expect(res.status).toBe(404);
    expect((await res.json()).error.message).toMatch(/No routes found/);
  });

  test("execute: hands the signed transaction to Jupiter; a failed swap is an error", async () => {
    let result: Record<string, unknown> = { status: "Success", signature: "sig1" };
    const { call } = await makeApp({
      routes: {
        "/swap/v2/execute": () => Response.json(result),
      },
    });
    const post = () => call("/api/swap/execute", { method: "POST", token: TOKEN, headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction: "AQID", requestId: "req-1" }) });
    const ok = await post();
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ signature: "sig1" });
    result = { status: "Failed", code: -1, error: "Slippage exceeded" };
    const bad = await post();
    expect(bad.status).toBe(502);
    expect((await bad.json()).error.message).toBe("Slippage exceeded");
  });
});

describe("cross-chain swaps (LI.FI)", () => {
  const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
  const WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
  const EVM = "0x1111111111111111111111111111111111111111";
  const quote = `/api/bridge/quote?toChain=BAS&fromToken=${USDC}&toToken=${BASE_USDC}&fromAmount=10000000&fromAddress=${WALLET}&toAddress=${EVM}`;

  test("quote: from Solana to the chosen chain, with the transaction to sign", async () => {
    const { call, calls } = await makeApp({
      routes: {
        "/v1/quote": () =>
          Response.json({
            id: "q1",
            tool: "mayan",
            toolDetails: { name: "Mayan" },
            action: { fromToken: { address: USDC, symbol: "USDC", decimals: 6, priceUSD: "1" }, toToken: { address: BASE_USDC, symbol: "USDC", decimals: 6, priceUSD: "1" }, slippage: 0.005, fromAddress: WALLET, toAddress: EVM },
            estimate: { fromAmount: "10000000", toAmount: "9950000", toAmountMin: "9900000", executionDuration: 30, feeCosts: [{ amountUSD: "0.03" }], gasCosts: [{ amountUSD: "0.01" }] },
            transactionRequest: { data: "AQID" },
          }),
      },
    });
    const res = await call(quote, { token: TOKEN });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ route: "Mayan", toAmount: "9950000", durationSec: 30, feesUSD: 0.03, transaction: "AQID" });
    const hit = calls.find((c) => c.url.pathname === "/v1/quote")!;
    expect(hit.url.origin).toBe("https://li.quest");
    expect(Object.fromEntries(hit.url.searchParams)).toMatchObject({ fromChain: "SOL", toChain: "BAS", toAddress: EVM });
  });

  test("a quote that doesn't send to the requested address is refused", async () => {
    const { call } = await makeApp({
      routes: {
        "/v1/quote": () =>
          Response.json({
            id: "q1",
            tool: "mayan",
            action: { fromToken: { address: USDC, symbol: "USDC", decimals: 6 }, toToken: { address: BASE_USDC, symbol: "USDC", decimals: 6 }, slippage: 0.005, toAddress: "0x2222222222222222222222222222222222222222" },
            estimate: { fromAmount: "10000000", toAmount: "9950000", toAmountMin: "9900000" },
            transactionRequest: { data: "AQID" },
          }),
      },
    });
    expect((await call(quote, { token: TOKEN })).status).toBe(502);
    expect((await call(`${quote}&slippage=0.2`, { token: TOKEN })).status).toBe(400);
  });

  test("rejects a Solana address as the destination", async () => {
    const { call, calls } = await makeApp();
    const res = await call(quote.replace(`toAddress=${EVM}`, `toAddress=${WALLET}`), { token: TOKEN });
    expect(res.status).toBe(400);
    expect(calls.length).toBe(0);
  });

  test("Solana as the destination: a swap to a Solana address, EVM addresses refused", async () => {
    const SOL = "11111111111111111111111111111111";
    const OTHER = "7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV";
    const { call, calls } = await makeApp({
      routes: {
        "/v1/quote": () =>
          Response.json({
            id: "q2",
            tool: "jupiter",
            action: { fromToken: { address: USDC, symbol: "USDC", decimals: 6 }, toToken: { address: SOL, symbol: "SOL", decimals: 9 }, slippage: 0.005, toAddress: OTHER },
            estimate: { fromAmount: "10000000", toAmount: "60000000", toAmountMin: "59700000" },
            transactionRequest: { data: "AQID" },
          }),
      },
    });
    const sol = `/api/bridge/quote?toChain=SOL&fromToken=${USDC}&toToken=${SOL}&fromAmount=10000000&fromAddress=${WALLET}&toAddress=${OTHER}`;
    const res = await call(sol, { token: TOKEN });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ toAmount: "60000000", transaction: "AQID" });
    expect(Object.fromEntries(calls.find((c) => c.url.pathname === "/v1/quote")!.url.searchParams)).toMatchObject({ fromChain: "SOL", toChain: "SOL", toAddress: OTHER });
    // An EVM address, or the same token (a plain transfer, not a swap), is refused before LI.FI is asked.
    const before = calls.length;
    expect((await call(sol.replace(`toAddress=${OTHER}`, `toAddress=${EVM}`), { token: TOKEN })).status).toBe(400);
    expect((await call(sol.replace(`toToken=${SOL}`, `toToken=${USDC}`), { token: TOKEN })).status).toBe(400);
    expect(calls.length).toBe(before);
  });

  test("status: pending until LI.FI has indexed it, then the receiving transaction", async () => {
    const SIG = "5".repeat(88);
    let body: Response | null = null;
    const { call } = await makeApp({ routes: { "/v1/status": () => body ?? Response.json({ message: "Not found" }, { status: 404 }) } });
    expect(await (await call(`/api/bridge/status?txHash=${SIG}&toChain=BAS`, { token: TOKEN })).json()).toMatchObject({ status: "NOT_FOUND" });
    body = Response.json({ status: "DONE", receiving: { txLink: "https://basescan.org/tx/0xabc" }, lifiExplorerLink: "https://scan.li.fi/tx/x" });
    expect(await (await call(`/api/bridge/status?txHash=${SIG}&toChain=BAS`, { token: TOKEN })).json()).toEqual({
      status: "DONE",
      message: null,
      receivingTx: "https://basescan.org/tx/0xabc",
      explorer: "https://scan.li.fi/tx/x",
    });
  });
});

describe("portfolio (balances from the browser, priced by Jupiter)", () => {
  const WALLET = "Tape1111111111111111111111111111111111111111";
  const STOCK = "XsTsLa1111111111111111111111111111111111111";
  const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const SOL = "11111111111111111111111111111111";
  const SPAM = "Spam111111111111111111111111111111111111111";
  const DAY = 86_400_000;

  const jup = (id: string, symbol: string, price: number | null, change: number | null) => ({ id, symbol, name: symbol, decimals: 6, usdPrice: price, stats24h: { priceChange: change } });
  const tokens = {
    [USDC]: jup(USDC, "USDC", 1, 0.01),
    [STOCK]: jup(STOCK, "TSLAx", 400, 25),
    So11111111111111111111111111111111111111112: jup("So11111111111111111111111111111111111111112", "SOL", 20, -20),
    [SPAM]: jup(SPAM, "SCAM", null, null),
  } as Record<string, unknown>;

  const routes = {
    "/tokens/v2/search": (url: URL) => Response.json((url.searchParams.get("query") ?? "").split(",").flatMap((m) => (tokens[m] ? [tokens[m]] : []))),
    // $300 → $400 over the range for the stock.
    "/coins/tesla-xstock/market_chart": () =>
      Response.json({ prices: Array.from({ length: 31 }, (_, i) => [Date.now() - (30 - i) * DAY, 300 + (100 * i) / 30]) }),
  };

  // 500 USDC, 2 TSLAx, 10 SOL (9 decimals), and a spam token with no price.
  const BALANCES = [
    { mint: USDC, amount: "500000000", decimals: 6 },
    { mint: STOCK, amount: "2000000", decimals: 6 },
    { mint: SOL, amount: "10000000000", decimals: 9 },
    { mint: SPAM, amount: "1000000000000000", decimals: 6 },
  ];
  const post = (body: unknown) => ({ method: "POST", token: TOKEN, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  async function signedIn(opts: { wallet?: string | null } = {}) {
    const ctx = await makeApp({ routes, profiles: { "did:privy:alice": { tapeWallet: opts.wallet === undefined ? WALLET : opts.wallet } } });
    await ctx.call("/api/auth/sync", { method: "POST", token: TOKEN });
    await ctx.db.insert(fundTokens).values({ mint: STOCK, key: "TSLA", ticker: "TSLA", issuer: "xstocks", coinId: "tesla-xstock", symbol: "TSLAx", name: "Tesla xStock", icon: "https://img/tsla.png" });
    return ctx;
  }

  test("needs sign-in", async () => {
    const { call } = await makeApp({ routes });
    expect((await call("/api/portfolio", { method: "POST", body: "{}" })).status).toBe(401);
  });

  test("404 until the user has a Tape wallet", async () => {
    const { call } = await signedIn({ wallet: null });
    expect((await call("/api/portfolio", post({ balances: BALANCES }))).status).toBe(404);
  });

  test("rejects malformed balances", async () => {
    const { call } = await signedIn();
    expect((await call("/api/portfolio", post({ balances: [{ mint: USDC, amount: "-5", decimals: 6 }] }))).status).toBe(400);
  });

  test("balances priced by Jupiter, stock tokens recognised, dust hidden, crypto not counted", async () => {
    const { call } = await signedIn();
    const res = await call("/api/portfolio", post({ balances: BALANCES }));
    expect(res.status).toBe(200);
    const p = await res.json();

    expect(p.wallet).toBe(WALLET);
    // SOL is listed but not counted: the total is stocks, funds and cash.
    expect(p.totalValue).toBe(1300);
    expect(p.funds).toEqual([]);
    expect(p.hidden).toBe(1);
    expect(p.holdings.map((h: { symbol: string }) => h.symbol)).toEqual(["TSLAx", "USDC", "SOL"]);
    expect(p.holdings[0]).toMatchObject({ kind: "stock", ticker: "TSLA", issuer: "xstocks", coinId: "tesla-xstock", icon: "https://img/tsla.png", amount: 2, value: 800 });
    expect(p.holdings[1]).toMatchObject({ kind: "cash", value: 500 });
    expect(p.holdings[2]).toMatchObject({ kind: "crypto", amount: 10, value: 200 });
    // Yesterday: TSLAx $640 (+25% → $800), USDC $500.
    expect(p.change24h.usd).toBeCloseTo(160);
    expect(p.change24h.pct).toBeCloseTo((160 / 1140) * 100);
  });

  test("chart: today's holdings at past prices, ending at today's total", async () => {
    const { call } = await signedIn();
    const res = await call("/api/portfolio/chart", post({ balances: BALANCES, days: "30" }));
    expect(res.status).toBe(200);
    const c = await res.json();
    expect(c.days).toBe(30);
    expect(c.coverage).toBeCloseTo(1);
    // 30 days ago: 2 × $300 + $500 cash (SOL isn't counted).
    expect(c.series[0][1]).toBeCloseTo(1100);
    expect(c.series.at(-1)[1]).toBe(1300);
    expect(c.series.every((p: [number, number], i: number, s: [number, number][]) => i === 0 || p[0] > s[i - 1]![0])).toBe(true);

    expect((await call("/api/portfolio/chart", post({ balances: BALANCES, days: "2" }))).status).toBe(400);
  });

  test("tokens bought through a fund show as that fund", async () => {
    const { call, db } = await signedIn();
    const [user] = await db.select().from(users);
    // One of the two TSLAx belongs to the Tech Leaders fund, bought for $350.
    await db.insert(fundPositions).values({ userId: user!.id, slug: "tech-leaders", units: { [STOCK]: "1000000" }, netDepositUsd: 350 });

    const p = await (await call("/api/portfolio", post({ balances: BALANCES }))).json();
    expect(p.totalValue).toBe(1300);
    expect(p.funds).toHaveLength(1);
    expect(p.funds[0]).toMatchObject({ slug: "tech-leaders", name: "Tech Leaders", value: 400, change24h: 25, pnl: 50 });
    expect(p.holdings.find((h: { symbol: string }) => h.symbol === "TSLAx")).toMatchObject({ amount: 1, value: 400 });

    // The chart still counts the fund's tokens.
    const c = await (await call("/api/portfolio/chart", post({ balances: BALANCES, days: "30" }))).json();
    expect(c.series.at(-1)[1]).toBe(1300);
    expect(c.series[0][1]).toBeCloseTo(1100);

    // Each part on its own: the fund's TSLAx, and the TSLAx held directly (no cash).
    const funds = await (await call("/api/portfolio/chart", post({ balances: BALANCES, days: "30", scope: "funds" }))).json();
    expect(funds.series.at(-1)[1]).toBe(400);
    expect(funds.series[0][1]).toBeCloseTo(300);
    const stocks = await (await call("/api/portfolio/chart", post({ balances: BALANCES, days: "30", scope: "stocks" }))).json();
    expect(stocks.series.at(-1)[1]).toBe(400);
    expect(stocks.series[0][1]).toBeCloseTo(300);
  });
});
