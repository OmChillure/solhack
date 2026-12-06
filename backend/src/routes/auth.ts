import { Hono } from "hono";
import { usersRepo } from "../db/users";
import { publicWallet, walletsRepo } from "../db/wallets";
import type { AppDeps, AppEnv } from "../types";

const publicUser = (u: { id: string; privyDid: string; walletAddress: string | null; email: string | null; createdAt: Date; lastSeenAt: Date }) => ({
  id: u.id,
  privyDid: u.privyDid,
  walletAddress: u.walletAddress,
  email: u.email,
  createdAt: u.createdAt,
  lastSeenAt: u.lastSeenAt,
});

/**
 * Users sign in with Privy (a wallet, Google or X). On first sign-in the server creates
 * their platform Solana wallet and keeps its key encrypted; only the address is returned.
 */
export const authRoutes = ({ db, auth, vault }: AppDeps) => {
  const repo = usersRepo(db);
  const wallets = walletsRepo(db, vault);

  /** Never blocks sign-in: a wallet failure is logged and reported as null, and the next call retries. */
  const platformWallet = async (userId: string) => {
    try {
      return publicWallet(await wallets.ensureSolana(userId));
    } catch (err) {
      console.error("[auth] platform wallet unavailable:", err instanceof Error ? err.message : err);

      return null;
    }
  };

  return new Hono<AppEnv>()
    .post("/sync", async (c) => {
      const { privyDid } = c.get("auth");
      const idToken = c.req.header("privy-id-token") || undefined;

      let profileSynced = true;
      let profile: Awaited<ReturnType<typeof auth.getProfile>> | null = null;

      try {
        profile = await auth.getProfile(privyDid, idToken);
      } catch (err) {
        // Access token is already verified, so the DID is trustworthy even if the
        // profile lookup fails — store what we know and let the client retry.
        profileSynced = false;
        console.warn("[auth/sync] profile lookup failed:", err instanceof Error ? err.message : err);
      }

      const user = await repo.upsert({
        privyDid,
        walletAddress: profile?.solanaWallets[0] ?? null,
        email: profile?.email ?? null,
      });

      return c.json({ user: publicUser(user), platformWallet: await platformWallet(user.id), profileSynced });
    })

    .get("/me", async (c) => {
      const { privyDid, expiresAt } = c.get("auth");
      const user = (await repo.findByDid(privyDid)) ?? (await repo.upsert({ privyDid }));

      return c.json({ user: publicUser(user), session: { expiresAt }, platformWallet: await platformWallet(user.id) });
    });
};
