/**
 * Content for the "How it works" diagram (Stack section): the mock app window
 * the six hub cards drive. Read by Stack.tsx for the first paint and by the
 * runtime in site.ts for the animations. The `html`/`css`/`js` keys are the
 * runtime's slot names (they match `data-file` on the tree rows), not the
 * languages; every file here is JSON.
 */

/** Typed into `asset.json` and the app preview in turn: the pick changes as prices move. */
export const HUB_PICKS = ["TSLAx · Solana", "TSLAon · Ethereum"];

/** `%H%` marks where the current pick goes. */
export const HUB_FILES = {
  html: {
    name: "asset.json",
    lang: "json",
    src: [
      "{",
      '  "id": "tesla",',
      '  "name": "Tesla, Inc.",',
      '  "asset_type": "stock",',
      '  "issuers": ["xStocks", "Ondo"],',
      '  "chains": ["solana", "ethereum"],',
      '  "tokens": [',
      '    { "symbol": "TSLAx", "chain": "solana" },',
      '    { "symbol": "TSLAon", "chain": "ethereum" } ],',
      '  "most_for_your_money": "%H%"',
      "}",
    ],
  },
  css: {
    name: "risk.json",
    lang: "json",
    src: [
      "{",
      '  "token": "TSLAx",',
      '  "trust_score": "green",',
      '  "holders": 18412,',
      '  "top_10_share": 0.38,',
      '  "mint_authority": null,',
      '  "honeypot": false,',
      '  "notices": []',
      "}",
    ],
  },
  js: {
    name: "ohlcv.json",
    lang: "json",
    src: [
      "{",
      '  "tf": "1h",',
      '  "pool": "deepest, by 24h volume",',
      '  "candles": [',
      "    [1764932400, 431.2, 433.9, 430.4, 433.1],",
      "    [1764936000, 433.1, 434.8, 432.0, 432.6],",
      "    [1764939600, 432.6, 436.2, 432.1, 435.7],",
      "    [1764943200, 435.7, 437.0, 434.9, 436.4]",
      "  ]",
      "}",
    ],
  },
} as const;

/** The API pane: [kind, text]. "$" lines are typed out; the rest print. */
export const HUB_TERMINAL: [string, string][] = [
  ["$", "curl /api/rwa/tesla"],
  ["dim", "200 OK · X-Data-Source: CoinGecko API"],
  ["$", "curl -X PUT /api/watchlist"],
  ["dim", '{ "kind": "rwa", "assetId": "tesla" }'],
  ["$", "curl /api/watchlist"],
  ["ok", "rwa:tesla   Tesla, Inc."],
  ["dim", "rwa:gold    Gold"],
  ["dim", "coin:tslax  TSLAx"],
];

/** The Wallets pane's status text while it runs and once it is done. */
export const HUB_WALLETS = {
  busy: "Linking",
  busyNote: "Waiting for your signature",
  done: "Connected",
  doneNote: "Linked from your profile",
};
