import { PrivyClient, type User as PrivyUser } from "@privy-io/node";

export interface AuthClaims {
  privyDid: string;
  sessionId: string;
  /** unix seconds */
  expiresAt: number;
}

export type WalletChain = "solana" | "ethereum";

/** A wallet the user linked in Privy. Ethereum addresses also cover BNB Chain, Base and other EVM chains. */
export interface LinkedWallet {
  address: string;
  chain: WalletChain;
  /** e.g. "phantom", "metamask"; null when Privy doesn't say. */
  client: string | null;
}

export interface PrivyProfile {
  privyDid: string;
  /** External wallets first. */
  solanaWallets: string[];
  /** Every linked Solana and Ethereum wallet, external before embedded. */
  wallets: LinkedWallet[];
  /** The user's Tape wallet: their Privy embedded Solana wallet, created at sign-up. Null until it exists. */
  tapeWallet: string | null;
  email: string | null;
}

export interface AuthService {
  verifyAccessToken(token: string): Promise<AuthClaims>;
  /** Prefers the identity token (verified locally); falls back to Privy's REST API. */
  getProfile(privyDid: string, identityToken?: string): Promise<PrivyProfile>;
}

type PrivyWallet = Extract<PrivyUser["linked_accounts"][number], { type: "wallet" }>;

export function toProfile(user: PrivyUser): PrivyProfile {
  const wallets = user.linked_accounts.filter(
    (a): a is PrivyWallet =>
      a.type === "wallet" && "chain_type" in a && (a.chain_type === "solana" || a.chain_type === "ethereum"),
  );

  // External wallets (Phantom, MetaMask, …) before Privy embedded ones.
  wallets.sort((a, b) => Number(a.connector_type === "embedded") - Number(b.connector_type === "embedded"));
  const email = user.linked_accounts.find((a) => a.type === "email");

  const linked: LinkedWallet[] = wallets.map((w) => ({
    address: w.address,
    chain: w.chain_type as WalletChain,
    client: ("wallet_client_type" in w && typeof w.wallet_client_type === "string" ? w.wallet_client_type : null) ?? null,
  }));

  const embedded = wallets.find(
    (w) =>
      w.chain_type === "solana" &&
      (w.connector_type === "embedded" || ("wallet_client_type" in w && (w.wallet_client_type === "privy" || w.wallet_client_type === "privy-v2"))),
  );

  return {
    privyDid: user.id,
    solanaWallets: linked.filter((w) => w.chain === "solana").map((w) => w.address),
    wallets: linked,
    tapeWallet: embedded?.address ?? null,
    email: email && "address" in email ? email.address : null,
  };
}

export function createPrivyAuth(opts: { appId: string; appSecret: string; verificationKey?: string }): AuthService {
  const privy = new PrivyClient({
    appId: opts.appId,
    appSecret: opts.appSecret,
    // Optional PEM; without it the SDK fetches and caches the app's JWKS.
    ...(opts.verificationKey ? { jwtVerificationKey: opts.verificationKey } : {}),
  });

  return {
    async verifyAccessToken(token) {
      const c = await privy.utils().auth().verifyAccessToken(token);

      return { privyDid: c.user_id, sessionId: c.session_id, expiresAt: c.expiration };
    },

    async getProfile(privyDid, identityToken) {
      const user = identityToken
        ? await privy.utils().auth().verifyIdentityToken(identityToken)
        : await privy.users()._get(privyDid);

      if (user.id !== privyDid) throw new Error("Identity token belongs to a different user");

      return toProfile(user);
    },
  };
}
