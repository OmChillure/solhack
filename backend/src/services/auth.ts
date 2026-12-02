import { PrivyClient, type User as PrivyUser } from "@privy-io/node";

export interface AuthClaims {
  /** Privy DID (did:privy:...) */
  privyDid: string;
  sessionId: string;
  /** unix seconds */
  expiresAt: number;
}

export interface PrivyProfile {
  privyDid: string;
  /** All Solana wallets linked to the user, external first. */
  solanaWallets: string[];
  email: string | null;
}

/** What the HTTP layer needs from an identity provider (swappable in tests). */
export interface AuthService {
  verifyAccessToken(token: string): Promise<AuthClaims>;
  /**
   * Resolve the user's profile. Prefers the identity token (verified locally, no
   * network call); falls back to Privy's REST API when it isn't sent.
   */
  getProfile(privyDid: string, identityToken?: string): Promise<PrivyProfile>;
}

export function toProfile(user: PrivyUser): PrivyProfile {
  const solana = user.linked_accounts.filter(
    (a): a is Extract<typeof a, { type: "wallet"; chain_type: "solana" }> =>
      a.type === "wallet" && "chain_type" in a && a.chain_type === "solana",
  );
  // External wallets (Phantom, Solflare, …) before Privy embedded ones.
  solana.sort((a, b) => Number(a.connector_type === "embedded") - Number(b.connector_type === "embedded"));
  const email = user.linked_accounts.find((a) => a.type === "email");
  return {
    privyDid: user.id,
    solanaWallets: solana.map((w) => w.address),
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
