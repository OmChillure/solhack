/** Copy for the landing sections below the hero. */

export const ISSUERS = ["xStocks", "Ondo Global Markets", "bStocks", "Robinhood Chain", "Backed Finance", "Paxos Gold", "Tether Gold"];

export const HOW = {
  lead: "One table",
  rest: "every issuer and chain",
  intro:
    "One share of Tesla now trades as several different tokens, from different issuers, on different chains, at different prices. Tape puts them side by side, with the price, liquidity and risk of each.",
  cards: [
    { title: "Price comparison", text: "Every token for the same asset, the best one marked." },
    { title: "Risk checks", text: "Holders, mint authority and honeypot flags per token." },
    { title: "Live candles", text: "Charts from each token's most liquid DEX pool." },
    { title: "Any currency", text: "Compare in any of 18 currencies, from USD to SOL." },
  ],
};

export const DATA = {
  lead: "Market data you can check",
  rest: "before you buy",
  intro:
    "Tape reads every tokenized stock, ETF and commodity CoinGecko lists, and puts price, liquidity and risk side by side, so the cheapest token is never the only thing you see.",
  steps: [
    { title: "Live market prices", text: "Prices, market caps and volume from the CoinGecko API, for every token it lists." },
    {
      title: "On-chain risk checks",
      text: "Holder count, the top ten holders’ share, live mint or freeze authority, honeypot flags and CoinGecko notices.",
    },
    { title: "Deepest-pool candles", text: "Each token's chart comes from its most liquid DEX pool, so a thin market is easy to spot." },
    {
      title: "Every issuer and chain",
      text: "xStocks, Ondo, bStocks, Robinhood Chain and tokenized gold, on Solana, Ethereum, BNB Chain and more.",
    },
    {
      title: "Non-custodial by design",
      text: "Your keys stay in your wallet. Tape never holds funds, and your wallet asks before anything is signed.",
    },
  ],
};

export const USE_CASES = {
  eyebrow: "Use Cases",
  lead: "Find the best version",
  rest: "of any real-world asset",
  intro: "Stocks, ETFs and gold, wrapped by different issuers on different chains. Tape lines them up so you can pick one with your eyes open.",
  cards: [
    {
      title: "Tokenized stocks",
      text: "Every token for the same share, from xStocks to Ondo, with the one that gets you the most for your money marked.",
    },
    { title: "Tokenized gold", text: "One ounce of gold, several tokens such as PAXG and XAUT, several prices. See the spread before you buy." },
    { title: "ETFs", text: "Index funds as tokens, compared the same way as single stocks." },
    { title: "Risk checks", text: "See who holds a token and what its issuer can still do to it." },
    { title: "Any currency", text: "Enter an amount in any of 18 currencies and compare in that." },
  ],
};

export const NUMBERS = {
  lead: "Built on",
  rest: "live market data",
  stats: [
    { value: 18, label: "currencies to price in" },
    { value: 6, label: "risk signals per token" },
    { value: 1, label: "signature to sign in" },
    { value: 0, label: "keys held by Tape" },
  ],
};

export const WALLETS = { eyebrow: "Wallets", lead: "Sign in with the wallet", rest: "you already use" };

export const FAQ = {
  lead: "Your questions",
  rest: "answered",
  intro: "Quick answers about comparing tokenized assets with Tape.",
  items: [
    {
      q: "What is a tokenized stock?",
      a: "A token on a blockchain that tracks the price of a real share, ETF or commodity, issued by a company that holds the underlying asset or an exposure to it. Different issuers wrap the same stock in different tokens, on different chains, under different terms.",
    },
    {
      q: "Which issuers and chains does Tape cover?",
      a: "Every tokenized stock, ETF and commodity that CoinGecko lists: xStocks on Solana, Ondo Global Markets, bStocks on BNB Chain, Robinhood Chain stocks, pre-IPO tokens and tokenized gold such as PAXG and XAUT. When a new issuer appears there, it appears in Tape.",
    },
    {
      q: "How does Tape pick “most for your money”?",
      a: "Enter an amount in any of 18 currencies, from USD and INR to SOL and BTC. Tape converts it at each token's live price and marks the version that gets you the most of the asset. It compares price only, so check the liquidity and risk panel before you trade.",
    },
    {
      q: "What do the risk checks look at?",
      a: "For each token: its trust score, holder count, how much the top ten holders own, whether the mint or freeze authority is still live, honeypot flags, and any notice CoinGecko has published about it. Candles come from the token's most liquid DEX pool, so a thin market is easy to spot.",
    },
    {
      q: "What do I need to sign in?",
      a: "A Solana wallet such as Phantom, Solflare or Backpack. You sign one message through Privy to prove you own it: no transaction and no fees. On your profile you can link more wallets, Solana or Ethereum, and an Ethereum address also works on BNB Chain, Base and other EVM chains.",
    },
    {
      q: "Does Tape hold my funds or keys?",
      a: "No. Tape is non-custodial: your keys stay in your own wallets, and nothing is ever sent to Tape. Your wallet app asks you to approve anything that needs a signature. Tape shows prices and information, not financial advice.",
    },
  ],
};
