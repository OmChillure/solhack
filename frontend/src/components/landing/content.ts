/** Copy for the landing sections below the hero. */

export type Brand = {
  name: string;
  /** The brand's official lockup (symbol and wordmark together), served from /public/logos. */
  logo: string;
  /** Rendered height in px (lockups differ in how much of their box they fill). */
  height: number;
};

/** Fund managers whose funds Tape copies, then the issuers whose stock tokens it buys. Official lockups only. */
export const BRANDS: Brand[] = [
  { name: "iShares by BlackRock", logo: "/logos/ishares.svg", height: 24 },
  { name: "ARK Invest", logo: "/logos/ark.svg", height: 30 },
  { name: "State Street Investment Management", logo: "/logos/statestreet.svg", height: 28 },
  { name: "Global X", logo: "/logos/globalx.svg", height: 20 },
  { name: "xStocks", logo: "/logos/xstocks.svg", height: 28 },
  { name: "Ondo", logo: "/logos/ondo.svg", height: 28 },
  { name: "Backpack", logo: "/logos/backpack.svg", height: 28 },
  { name: "Securitize", logo: "/logos/securitize.svg", height: 22 },
];

export const HOW = {
  lead: "Real funds,",
  rest: "rebuilt from onchain assets",
  steps: [
    {
      title: "Read the holdings",
      text: "Every evening after the US close, Tape reads the holdings iShares, ARK and SPDR publish.",
    },
    {
      title: "Match them to tokens",
      text: "A fund is listed only when at least 70% of its weight trades as tokens on Solana.",
    },
    {
      title: "Buy at the best price",
      text: "Each stock goes through the cheapest of xStocks, Ondo, Backpack and Securitize.",
    },
    {
      title: "Hold it as one fund",
      text: "The tokens are held at the real fund's weights, so its returns track the original closely.",
    },
  ],
};

export const DATA = {
  lead: "Fund data you can check",
  rest: "before you buy",
  intro:
    "Every Tape fund shows where its holdings come from, how much of the real fund it matches and what each stock costs to buy.",
  steps: [
    {
      title: "Holdings from the source",
      text: "The daily holdings files of ARK, BlackRock iShares, State Street SPDR and Global X, read straight from the managers.",
    },
    {
      title: "Tracking you can see",
      text: "A fund is listed only when at least 70% of its weight trades on Solana, so its returns stay close to the real fund's.",
    },
    { title: "1-year returns", text: "Each fund's return over the last year and the return of every stock in it." },
    {
      title: "The cheapest token per stock",
      text: "Each stock is bought through the cheapest of xStocks, Ondo, Backpack and Securitize, and dropped if a $1,000 buy costs over 2%.",
    },
  ],
};

export const USE_CASES = {
  eyebrow: "Funds",
  lead: "Index funds, managers,",
  rest: "sectors and strategies",
  intro: "Each one rebuilt from tokenized stocks and rebalanced every trading day.",
  cards: [
    { title: "S&P 500 Top 50", text: "The 50 biggest US companies, weighted by size, copied from BlackRock's iShares IVV." },
    { title: "ARK Innovation", text: "ARKK, plus ARK Fintech and ARK Robotics & Autonomy." },
    { title: "Tech and chips", text: "Tech Leaders from the XLK, and Semiconductors from the SOXX." },
    { title: "Factor Rotation", text: "BlackRock's active DYNF, which rotates between investing styles." },
    { title: "Momentum Leaders", text: "US stocks with the strongest recent price trends, from the MTUM." },
  ],
};

export const STOCKS = {
  eyebrow: "Single stocks",
  lead: "Rather pick",
  rest: "your own stocks?",
  intro:
    "Tesla, Nvidia, Apple and hundreds more stocks and tokenized assets trade onchain. Tape puts every version of the same asset side by side and marks the one that gets you the most for your money.",
  tickers: ["TSLA", "NVDA", "AAPL", "MSFT", "GOOGL", "AMZN", "META", "COIN", "SPY", "QQQ", "GLD"],
  points: [
    { title: "Price comparison", text: "Every token for the same share, the best one marked." },
    { title: "Risk checks", text: "Holders, mint authority and honeypot flags per token." },
    { title: "Price charts", text: "Price history for every token, from 24 hours to a year." },
    { title: "Any currency", text: "Compare in any of 18 currencies, from USD to SOL." },
  ],
  cta: "Browse stocks",
};

export const NUMBERS = {
  lead: "Built on",
  rest: "real fund holdings",
  stats: [
    { value: 8, label: "funds rebuilt every day" },
    { value: 4, label: "token issuers compared" },
    { value: 18, label: "currencies to price in" },
  ],
};

export const WALLETS = { eyebrow: "Wallets", lead: "Sign in with the wallet", rest: "you already use" };

export const FAQ = {
  lead: "Your questions",
  rest: "answered",
  intro: "Tape funds and tokenized stocks.",
  items: [
    {
      q: "What is a Tape fund?",
      a: "A basket of tokenized stocks on Solana that copies a real fund, such as iShares IVV or ARK's ARKK. Every evening after the US close, Tape reads the fund's published holdings and rebuilds it from the stocks that trade as tokens, weighted like the original.",
    },
    {
      q: "Is a Tape fund the same as owning the ETF?",
      a: "No. You hold the tokenized stocks in the basket, not shares of the ETF, and Tape isn't affiliated with ARK, BlackRock or State Street. A fund is listed only when at least 70% of its weight trades on Solana, so its returns track the real fund closely but won't match it exactly.",
    },
    {
      q: "Can I buy a whole fund today?",
      a: "Not yet. Buying a whole fund with one USDC amount, split across every stock, is on the way. Today you can follow each fund's holdings, changes and returns, and buy its stocks one at a time.",
    },
    {
      q: "Can I buy single stocks instead?",
      a: "Yes. Tape lists the tokenized stocks, ETFs and commodities CoinGecko tracks, from xStocks, Ondo, Backpack, Securitize and more. Enter an amount in any of 18 currencies and Tape marks the token that gets you the most of that asset, with risk checks for each.",
    },
    {
      q: "What do I need to sign in?",
      a: "A Google or X account, or a Solana wallet such as Phantom, Solflare or Backpack. Every account also gets its own Solana wallet, secured by Privy, which you can export any time.",
    },
    {
      q: "Is this financial advice?",
      a: "No. Tape shows fund holdings and prices. It doesn't give financial advice.",
    },
  ],
};
