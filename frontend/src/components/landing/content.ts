/** Copy for the landing sections below the hero. */

export type Brand = {
  name: string;
  /** The brand's official lockup (symbol and wordmark together), served from /public/logos. */
  logo: string;
  /** Rendered height in px (lockups differ in how much of their box they fill). */
  height: number;
};

/**
 * Fund managers whose funds Tape copies, then the issuers whose stock tokens it buys. Official
 * lockups only: to add ARK Invest, SPDR, Global X or Securitize, drop its lockup SVG into
 * public/logos and add a line here.
 */
export const BRANDS: Brand[] = [
  { name: "iShares by BlackRock", logo: "/logos/ishares.svg", height: 24 },
  { name: "xStocks", logo: "/logos/xstocks.svg", height: 28 },
  { name: "Ondo", logo: "/logos/ondo.svg", height: 28 },
  { name: "Backpack", logo: "/logos/backpack.svg", height: 28 },
];

export const HOW = {
  lead: "Wall Street’s portfolios,",
  rest: "rebuilt from tokens",
  intro:
    "Every evening after the US close, Tape reads the holdings real funds publish, from the S&P 500 to ARK Innovation, finds each stock as a token on Solana, and rebuilds the fund from the tokens you can actually buy.",
  cards: [
    { title: "Copy funds", text: "The S&P 500’s top 50, ARKK, XLK, SOXX and more, weighted like the original." },
    { title: "Smart money", text: "What ARK, BlackRock and top hedge funds hold, and what they bought this week." },
    { title: "Daily rebuilds", text: "Holdings refresh after the managers publish, and every change is logged." },
    { title: "Real buy costs", text: "Each stock’s cost to buy, from a live $1,000 quote through Jupiter." },
  ],
};

export const DATA = {
  lead: "Fund data you can check",
  rest: "before you buy",
  intro:
    "Every Tape fund shows where its holdings come from, how closely it tracks the real fund, and what each stock costs to buy, so you know exactly what you are following.",
  steps: [
    {
      title: "Holdings from the source",
      text: "The daily holdings files of ARK, BlackRock iShares, State Street SPDR and Global X, read straight from the managers.",
    },
    {
      title: "Tracking you can see",
      text: "A fund is listed only when at least 70% of its weight trades on Solana, so its returns stay close to the real fund’s.",
    },
    { title: "1-year returns", text: "Each fund’s return over the last year, and that of every stock in it, next to the real fund it copies." },
    {
      title: "The cheapest token per stock",
      text: "Each stock is bought through the cheapest of xStocks, Ondo, Backpack and Securitize, and dropped if a $1,000 buy costs over 2%.",
    },
    {
      title: "Non-custodial by design",
      text: "Your keys stay in your wallet. Tape never holds funds, and your wallet asks before anything is signed.",
    },
  ],
};

export const USE_CASES = {
  eyebrow: "Funds",
  lead: "Pick a fund",
  rest: "the way Wall Street does",
  intro: "Index funds, star managers, sectors and strategies, each rebuilt from tokenized stocks and refreshed every trading day.",
  cards: [
    { title: "S&P 500 Top 50", text: "The 50 biggest US companies, weighted by size, copied from BlackRock’s iShares IVV." },
    { title: "ARK Innovation", text: "Cathie Wood’s flagship ARKK, plus ARK Fintech and ARK Robotics & Autonomy." },
    { title: "Tech and chips", text: "Tech Leaders from the XLK, and Semiconductors from the SOXX." },
    { title: "Smart Money", text: "What ARK, BlackRock and top hedge funds hold most, and what they bought last week." },
    { title: "Strategies", text: "BlackRock’s Factor Rotation and the Momentum Leaders of the MTUM." },
  ],
};

export const STOCKS = {
  eyebrow: "Single stocks",
  lead: "Rather pick",
  rest: "your own stocks?",
  intro:
    "Tesla, Nvidia, Apple and hundreds more trade as tokens from several issuers, on several chains, at several prices. Tape puts every version of the same share side by side and marks the one that gets you the most for your money.",
  tickers: ["TSLA", "NVDA", "AAPL", "MSFT", "GOOGL", "AMZN", "META", "COIN", "SPY", "QQQ", "GLD"],
  points: [
    { title: "Price comparison", text: "Every token for the same share, the best one marked." },
    { title: "Risk checks", text: "Holders, mint authority and honeypot flags per token." },
    { title: "Live candles", text: "Charts from each token’s most liquid pool." },
    { title: "Any currency", text: "Compare in any of 18 currencies, from USD to SOL." },
  ],
  cta: "Browse stocks",
};

export const NUMBERS = {
  lead: "Built on",
  rest: "real fund holdings",
  stats: [
    { value: 10, label: "funds rebuilt every day" },
    { value: 4, label: "token issuers compared" },
    { value: 18, label: "currencies to price in" },
    { value: 0, label: "keys held by Tape" },
  ],
};

export const WALLETS = { eyebrow: "Wallets", lead: "Sign in with the wallet", rest: "you already use" };

export const FAQ = {
  lead: "Your questions",
  rest: "answered",
  intro: "Quick answers about Tape’s funds and tokenized stocks.",
  items: [
    {
      q: "What is a Tape fund?",
      a: "A basket of tokenized stocks on Solana that copies a real fund. Every evening after the US close, Tape reads the holdings a fund publishes, such as BlackRock’s iShares IVV or ARK’s ARKK, and rebuilds it from the stocks that trade as tokens, weighted like the original. Two funds are Tape’s own: Smart Money Favorites and Smart Money Buys.",
    },
    {
      q: "Is a Tape fund the same as owning the ETF?",
      a: "No. You hold the tokenized stocks in the basket, not shares of the ETF, and Tape is not affiliated with ARK, BlackRock, State Street or Global X. A fund is listed only when at least 70% of its weight trades on Solana, so its returns stay close to the real fund’s, but they will not match it exactly.",
    },
    {
      q: "Can I buy a whole fund today?",
      a: "Buying a fund in one go, with a single USDC deposit split across every stock, is coming soon. Today you can follow every fund’s holdings, changes and returns, and buy any of its stocks on its own.",
    },
    {
      q: "Can I buy single stocks instead?",
      a: "Yes. Tape lists every tokenized stock, ETF and commodity CoinGecko tracks, from xStocks, Ondo, Backpack, Securitize and more. Enter an amount in any of 18 currencies and Tape marks the token that gets you the most of the share, with risk checks for each.",
    },
    {
      q: "What do I need to sign in?",
      a: "A Solana wallet such as Phantom, Solflare or Backpack. You sign one message through Privy to prove you own it: no transaction and no fees. On your profile you can link more wallets, Solana or Ethereum.",
    },
    {
      q: "Does Tape hold my funds or keys?",
      a: "No. Tape is non-custodial: your keys stay in your own wallets, and nothing is ever sent to Tape. Your wallet app asks you to approve anything that needs a signature. Tape shows prices and information, not financial advice.",
    },
  ],
};
