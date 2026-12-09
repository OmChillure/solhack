/**
 * Snapshot of the app's public data, taken 2026-12-07 from /api/public/funds and /api/public/rwa/markets.
 * The landing fetches the same endpoints live and only falls back to this when they can't be reached.
 */
export const SNAPSHOT_AS_OF = "2026-12-07";

export type LandingFund = { slug: string; name: string; tagline: string; holdingsCount: number; change30d: number | null; change90d: number | null; change180d: number | null; change365d: number | null; top: { ticker: string; symbol: string; icon: string | null; weight: number }[] };
export type LandingAsset = { id: string; name: string; symbol: string; type: string; image: string | null; price: number | null; change24h: number | null; change7d: number | null; spark: number[] };

export const FUNDS_SNAPSHOT: LandingFund[] = [
  {
    "slug": "sp500-top-50",
    "name": "S&P 500 Top 50",
    "tagline": "The 50 biggest US companies, weighted by size",
    "holdingsCount": 50,
    "change30d": -2.03,
    "change90d": -3.18,
    "change180d": 2.85,
    "change365d": 15.23,
    "top": [
      {
        "ticker": "AAPL",
        "symbol": "AAPLx",
        "icon": "https://coin-images.coingecko.com/coins/images/55586/large/Ticker_AAPL__Company_Name_Apple_Inc.__size_200x200_2x.png?1746807196",
        "weight": 0.1
      },
      {
        "ticker": "MSFT",
        "symbol": "MSFTon",
        "icon": "https://coin-images.coingecko.com/coins/images/68625/large/msfton_160x160.png?1756130286",
        "weight": 0.0915
      },
      {
        "ticker": "NVDA",
        "symbol": "NVDAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55633/large/Ticker_NVDA__Company_Name_NVIDIA_Corp__size_200x200_2x.png?1746862704",
        "weight": 0.0851
      },
      {
        "ticker": "GOOGL",
        "symbol": "GOOGLon",
        "icon": "https://coin-images.coingecko.com/coins/images/68606/large/googlon_160x160.png?1756130033",
        "weight": 0.0816
      },
      {
        "ticker": "AMZN",
        "symbol": "AMZNx",
        "icon": "https://coin-images.coingecko.com/coins/images/55590/large/Ticker_AMZN__Company_Name_Amazon.com_Inc.__size_200x200_2x.png?1746809003",
        "weight": 0.0674
      }
    ]
  },
  {
    "slug": "ark-innovation",
    "name": "ARK Innovation",
    "tagline": "Cathie Wood's flagship disruptive-innovation fund",
    "holdingsCount": 29,
    "change30d": -6.3,
    "change90d": -18.76,
    "change180d": -14.31,
    "change365d": null,
    "top": [
      {
        "ticker": "TSLA",
        "symbol": "TSLAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55638/large/Ticker_TSLA__Company_Name_Tesla_Inc.__size_200x200_2x.png?1746863299",
        "weight": 0.15
      },
      {
        "ticker": "SPCX",
        "symbol": "SPCX",
        "icon": "https://coin-images.coingecko.com/coins/images/102173747/large/HbrI04tM_400x400.jpg?1781237061",
        "weight": 0.1249
      },
      {
        "ticker": "CRCL",
        "symbol": "CRCLx",
        "icon": "https://coin-images.coingecko.com/coins/images/66918/large/CRCLx.png?1751052233",
        "weight": 0.0505
      },
      {
        "ticker": "TWST",
        "symbol": "TWSTon",
        "icon": "https://coin-images.coingecko.com/coins/images/102179923/large/twston.png?1793357468",
        "weight": 0.0473
      },
      {
        "ticker": "COIN",
        "symbol": "COINx",
        "icon": "https://coin-images.coingecko.com/coins/images/55602/large/Ticker_COIN__Company_Name_Coinbase__size_200x200_2x.png?1746858187",
        "weight": 0.0464
      }
    ]
  },
  {
    "slug": "blackrock-rotation",
    "name": "BlackRock Factor Rotation",
    "tagline": "BlackRock's active fund that rotates between investing styles",
    "holdingsCount": 40,
    "change30d": -2.89,
    "change90d": -6.46,
    "change180d": -0.76,
    "change365d": 12.67,
    "top": [
      {
        "ticker": "AAPL",
        "symbol": "AAPLx",
        "icon": "https://coin-images.coingecko.com/coins/images/55586/large/Ticker_AAPL__Company_Name_Apple_Inc.__size_200x200_2x.png?1746807196",
        "weight": 0.1
      },
      {
        "ticker": "NVDA",
        "symbol": "NVDAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55633/large/Ticker_NVDA__Company_Name_NVIDIA_Corp__size_200x200_2x.png?1746862704",
        "weight": 0.0715
      },
      {
        "ticker": "AMZN",
        "symbol": "AMZNx",
        "icon": "https://coin-images.coingecko.com/coins/images/55590/large/Ticker_AMZN__Company_Name_Amazon.com_Inc.__size_200x200_2x.png?1746809003",
        "weight": 0.0626
      },
      {
        "ticker": "MSFT",
        "symbol": "MSFTon",
        "icon": "https://coin-images.coingecko.com/coins/images/68625/large/msfton_160x160.png?1756130286",
        "weight": 0.0616
      },
      {
        "ticker": "GOOGL",
        "symbol": "GOOGLon",
        "icon": "https://coin-images.coingecko.com/coins/images/68606/large/googlon_160x160.png?1756130033",
        "weight": 0.0579
      }
    ]
  },
  {
    "slug": "ark-fintech",
    "name": "ARK Fintech",
    "tagline": "ARK's bets on digital payments, crypto and online finance",
    "holdingsCount": 23,
    "change30d": -5.79,
    "change90d": -9.89,
    "change180d": 4.14,
    "change365d": null,
    "top": [
      {
        "ticker": "XYZ",
        "symbol": "XYZon",
        "icon": "https://coin-images.coingecko.com/coins/images/71412/large/xyzon_160x160.png?1767879216",
        "weight": 0.1295
      },
      {
        "ticker": "SHOP",
        "symbol": "SHOPon",
        "icon": "https://coin-images.coingecko.com/coins/images/68584/large/shopon_160x160.png?1756129783",
        "weight": 0.1256
      },
      {
        "ticker": "META",
        "symbol": "METAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55628/large/Ticker_META__Company_Name_Meta_Platforms_Inc.__size_200x200_2x.png?1746862467",
        "weight": 0.0758
      },
      {
        "ticker": "AMZN",
        "symbol": "AMZNx",
        "icon": "https://coin-images.coingecko.com/coins/images/55590/large/Ticker_AMZN__Company_Name_Amazon.com_Inc.__size_200x200_2x.png?1746809003",
        "weight": 0.0656
      },
      {
        "ticker": "HOOD",
        "symbol": "HOODx",
        "icon": "https://coin-images.coingecko.com/coins/images/55613/large/Ticker_HOOD__Company_Name_Robinhood__size_200x200_2x.png?1746858880",
        "weight": 0.0624
      }
    ]
  },
  {
    "slug": "ark-robotics",
    "name": "ARK Robotics & Autonomy",
    "tagline": "Self-driving, robots, drones and space",
    "holdingsCount": 25,
    "change30d": -4.39,
    "change90d": -16.33,
    "change180d": -16.34,
    "change365d": null,
    "top": [
      {
        "ticker": "TSLA",
        "symbol": "TSLAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55638/large/Ticker_TSLA__Company_Name_Tesla_Inc.__size_200x200_2x.png?1746863299",
        "weight": 0.15
      },
      {
        "ticker": "SPCX",
        "symbol": "SPCX",
        "icon": "https://coin-images.coingecko.com/coins/images/102173747/large/HbrI04tM_400x400.jpg?1781237061",
        "weight": 0.1244
      },
      {
        "ticker": "KTOS",
        "symbol": "KTOSx",
        "icon": "https://xstocks-metadata.backed.fi/logos/tokens/KTOSx.png",
        "weight": 0.0603
      },
      {
        "ticker": "RKLB",
        "symbol": "RKLBon",
        "icon": "https://coin-images.coingecko.com/coins/images/102172439/large/rklbon_160x160.png?1773419655",
        "weight": 0.0581
      },
      {
        "ticker": "GOOGL",
        "symbol": "GOOGLon",
        "icon": "https://coin-images.coingecko.com/coins/images/68606/large/googlon_160x160.png?1756130033",
        "weight": 0.0534
      }
    ]
  },
  {
    "slug": "tech-leaders",
    "name": "Tech Leaders",
    "tagline": "The largest US technology companies",
    "holdingsCount": 30,
    "change30d": -3.21,
    "change90d": -10.97,
    "change180d": -2.49,
    "change365d": 21.81,
    "top": [
      {
        "ticker": "AAPL",
        "symbol": "AAPLx",
        "icon": "https://coin-images.coingecko.com/coins/images/55586/large/Ticker_AAPL__Company_Name_Apple_Inc.__size_200x200_2x.png?1746807196",
        "weight": 0.2
      },
      {
        "ticker": "MSFT",
        "symbol": "MSFTon",
        "icon": "https://coin-images.coingecko.com/coins/images/68625/large/msfton_160x160.png?1756130286",
        "weight": 0.1351
      },
      {
        "ticker": "NVDA",
        "symbol": "NVDAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55633/large/Ticker_NVDA__Company_Name_NVIDIA_Corp__size_200x200_2x.png?1746862704",
        "weight": 0.1257
      },
      {
        "ticker": "AVGO",
        "symbol": "AVGOon",
        "icon": "https://coin-images.coingecko.com/coins/images/68601/large/avgoon_160x160.png?1756129937",
        "weight": 0.0586
      },
      {
        "ticker": "AMD",
        "symbol": "AMDon",
        "icon": "https://coin-images.coingecko.com/coins/images/68589/large/amdon_160x160.png?1756129814",
        "weight": 0.0503
      }
    ]
  },
  {
    "slug": "semiconductors",
    "name": "Semiconductors",
    "tagline": "Chip makers behind the AI build-out",
    "holdingsCount": 26,
    "change30d": -4.26,
    "change90d": -25.52,
    "change180d": null,
    "change365d": null,
    "top": [
      {
        "ticker": "AMD",
        "symbol": "AMDon",
        "icon": "https://coin-images.coingecko.com/coins/images/68589/large/amdon_160x160.png?1756129814",
        "weight": 0.0997
      },
      {
        "ticker": "AVGO",
        "symbol": "AVGOon",
        "icon": "https://coin-images.coingecko.com/coins/images/68601/large/avgoon_160x160.png?1756129937",
        "weight": 0.0917
      },
      {
        "ticker": "MU",
        "symbol": "MUon",
        "icon": "https://coin-images.coingecko.com/coins/images/68574/large/muon_160x160.png?1756106401",
        "weight": 0.0774
      },
      {
        "ticker": "INTC",
        "symbol": "INTCon",
        "icon": "https://coin-images.coingecko.com/coins/images/68557/large/intcon_160x160.png?1756105832",
        "weight": 0.068
      },
      {
        "ticker": "NVDA",
        "symbol": "NVDAx",
        "icon": "https://coin-images.coingecko.com/coins/images/55633/large/Ticker_NVDA__Company_Name_NVIDIA_Corp__size_200x200_2x.png?1746862704",
        "weight": 0.0648
      }
    ]
  },
  {
    "slug": "momentum",
    "name": "Momentum Leaders",
    "tagline": "US stocks with the strongest recent price trends",
    "holdingsCount": 40,
    "change30d": 2.52,
    "change90d": -2.67,
    "change180d": 11.57,
    "change365d": null,
    "top": [
      {
        "ticker": "LLY",
        "symbol": "LLYon",
        "icon": "https://coin-images.coingecko.com/coins/images/68643/large/llyon_160x160.png?1756156107",
        "weight": 0.0638
      },
      {
        "ticker": "XOM",
        "symbol": "XOMon",
        "icon": "https://coin-images.coingecko.com/coins/images/71421/large/xomon_160x160.png?1767881375",
        "weight": 0.0623
      },
      {
        "ticker": "MU",
        "symbol": "MUon",
        "icon": "https://coin-images.coingecko.com/coins/images/68574/large/muon_160x160.png?1756106401",
        "weight": 0.0593
      },
      {
        "ticker": "JNJ",
        "symbol": "JNJon",
        "icon": "https://coin-images.coingecko.com/coins/images/71435/large/jnjon_160x160.png?1767883191",
        "weight": 0.059
      },
      {
        "ticker": "AMD",
        "symbol": "AMDon",
        "icon": "https://coin-images.coingecko.com/coins/images/68589/large/amdon_160x160.png?1756129814",
        "weight": 0.054
      }
    ]
  }
];

export const ASSETS_SNAPSHOT: LandingAsset[] = [
  {
    "id": "tesla",
    "name": "Tesla",
    "symbol": "TSLA",
    "type": "stock",
    "image": "https://coin-images.coingecko.com/coins/images/55638/large/Ticker_TSLA__Company_Name_Tesla_Inc.__size_200x200_2x.png?1746863299",
    "price": 358.8,
    "change24h": -1.14,
    "change7d": -14.72,
    "spark": [
      420.66,
      422.76,
      425.02,
      422.78,
      426.11,
      422.42,
      416.54,
      428.38,
      424.29,
      422.95,
      414.86,
      413.32,
      419.83,
      415.57,
      410.67,
      405.04,
      407.91,
      408.98,
      403.75,
      405.51,
      407.33,
      407.97,
      408.36,
      408.52,
      409.9,
      413.72,
      415.28,
      410.88,
      410.91,
      409.74,
      374.11,
      367.79,
      368.51,
      365.51,
      369.14,
      366.41,
      363.12,
      355.73,
      364.81,
      361.67,
      358.39,
      358.57,
      358.82
    ]
  },
  {
    "id": "nvidia",
    "name": "Nvidia",
    "symbol": "NVDA",
    "type": "stock",
    "image": "https://coin-images.coingecko.com/coins/images/102173743/large/nvidia-tokenized-bStocks-nvdab.png?1781196662",
    "price": 132.09,
    "change24h": -0.39,
    "change7d": -14.42,
    "spark": [
      154.24,
      151.85,
      151.91,
      150.45,
      152.63,
      151.2,
      145.6,
      151.12,
      150.62,
      149.6,
      144.42,
      143.63,
      144.1,
      139.56,
      138.99,
      133.74,
      134.16,
      134.66,
      131.78,
      132.33,
      133.37,
      133.77,
      133.95,
      134.22,
      135.34,
      140.14,
      140.32,
      138.16,
      136.77,
      137.13,
      131.35,
      131.11,
      130.76,
      130.38,
      132.95,
      133.48,
      132.68,
      129.83,
      129.95,
      130.14,
      128.81,
      129.16,
      131.58
    ]
  },
  {
    "id": "apple",
    "name": "Apple",
    "symbol": "AAPL",
    "type": "stock",
    "image": "https://coin-images.coingecko.com/coins/images/55586/large/Ticker_AAPL__Company_Name_Apple_Inc.__size_200x200_2x.png?1746807196",
    "price": 353.19,
    "change24h": 1.24,
    "change7d": -0.1,
    "spark": [
      353.8,
      351.23,
      351.05,
      351.04,
      351.33,
      349.29,
      348.47,
      345.3,
      346.71,
      346.48,
      345.03,
      347.21,
      348.84,
      348.19,
      346.52,
      344.98,
      347.06,
      346.65,
      346.17,
      347.02,
      346.81,
      346.93,
      345.93,
      346.17,
      346.61,
      347.53,
      347.14,
      346.62,
      347.16,
      346.22,
      348.43,
      346.98,
      348.88,
      348.99,
      348.75,
      348.54,
      348.77,
      351.6,
      354.28,
      353.13,
      352.52,
      352.73,
      353.23
    ]
  },
  {
    "id": "microsoft",
    "name": "Microsoft",
    "symbol": "MSFT",
    "type": "stock",
    "image": "https://coin-images.coingecko.com/coins/images/55630/large/Ticker_MSFT__Company_Name_Microsoft_Inc.__size_200x200_2x.png?1746862508",
    "price": 464.76,
    "change24h": 0.86,
    "change7d": -2.61,
    "spark": [
      476.81,
      471.25,
      475.58,
      472.75,
      474.5,
      472,
      465.12,
      467.93,
      466.57,
      466.15,
      459.8,
      458.35,
      456.06,
      452.53,
      449.67,
      446.14,
      447.64,
      448.42,
      443.17,
      444.92,
      445.94,
      446.13,
      446.66,
      446.97,
      447.59,
      451.43,
      451.13,
      450.08,
      450.39,
      451.56,
      452.17,
      452.58,
      457.85,
      458.39,
      459.29,
      460.94,
      460.62,
      469.52,
      476.49,
      471.25,
      469.78,
      471.18,
      464.35
    ]
  },
  {
    "id": "amazon",
    "name": "Amazon",
    "symbol": "AMZN",
    "type": "stock",
    "image": "https://coin-images.coingecko.com/coins/images/55590/large/Ticker_AMZN__Company_Name_Amazon.com_Inc.__size_200x200_2x.png?1746809003",
    "price": 258.26,
    "change24h": 0.45,
    "change7d": -2.28,
    "spark": [
      264.2,
      262.92,
      262.07,
      261.41,
      262.97,
      261.04,
      256.24,
      259.16,
      258.67,
      258.36,
      254.83,
      254.02,
      256.97,
      254.24,
      254.48,
      251.84,
      252.86,
      253.63,
      251.01,
      251.1,
      252.19,
      252.5,
      252.55,
      252.6,
      253.19,
      255.4,
      254.27,
      254.02,
      254.21,
      254.5,
      255.46,
      256.18,
      254.91,
      255.01,
      256.02,
      256.31,
      257.19,
      259.38,
      259.49,
      258.47,
      256.96,
      257.32,
      258.19
    ]
  }
];

/** Stock token icons from the funds' holdings, for the logo pile. */
export const TOKEN_ICONS: string[] = [
  "https://coin-images.coingecko.com/coins/images/55586/large/Ticker_AAPL__Company_Name_Apple_Inc.__size_200x200_2x.png?1746807196",
  "https://coin-images.coingecko.com/coins/images/68625/large/msfton_160x160.png?1756130286",
  "https://coin-images.coingecko.com/coins/images/55633/large/Ticker_NVDA__Company_Name_NVIDIA_Corp__size_200x200_2x.png?1746862704",
  "https://coin-images.coingecko.com/coins/images/68606/large/googlon_160x160.png?1756130033",
  "https://coin-images.coingecko.com/coins/images/55590/large/Ticker_AMZN__Company_Name_Amazon.com_Inc.__size_200x200_2x.png?1746809003",
  "https://coin-images.coingecko.com/coins/images/68601/large/avgoon_160x160.png?1756129937",
  "https://coin-images.coingecko.com/coins/images/55628/large/Ticker_META__Company_Name_Meta_Platforms_Inc.__size_200x200_2x.png?1746862467",
  "https://coin-images.coingecko.com/coins/images/68643/large/llyon_160x160.png?1756156107",
  "https://coin-images.coingecko.com/coins/images/55638/large/Ticker_TSLA__Company_Name_Tesla_Inc.__size_200x200_2x.png?1746863299",
  "https://coin-images.coingecko.com/coins/images/102173747/large/HbrI04tM_400x400.jpg?1781237061",
  "https://coin-images.coingecko.com/coins/images/66918/large/CRCLx.png?1751052233",
  "https://coin-images.coingecko.com/coins/images/102179923/large/twston.png?1793357468",
  "https://coin-images.coingecko.com/coins/images/55602/large/Ticker_COIN__Company_Name_Coinbase__size_200x200_2x.png?1746858187",
  "https://coin-images.coingecko.com/coins/images/68584/large/shopon_160x160.png?1756129783"
];

/** The stocks in the logo pile, each linked to its page in the app (RWA ids checked against /api/public/rwa/markets). */
export const PILE_STOCKS: { id: string; name: string; icon: string }[] = [
  ["apple", "Apple", 0], ["microsoft", "Microsoft", 1], ["nvidia", "Nvidia", 2], ["alphabet-class-a", "Alphabet", 3],
  ["amazon", "Amazon", 4], ["broadcom", "Broadcom", 5], ["meta-platforms", "Meta", 6], ["eli-lilly", "Eli Lilly", 7], ["tesla", "Tesla", 8],
].map(([id, name, i]) => ({ id: id as string, name: name as string, icon: TOKEN_ICONS[i as number]! }));
