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

export const authRoutes = ({ db, auth, vault }: AppDeps) => {
  const repo = usersRepo(db);
  const wallets = walletsRepo(db, vault);

  /** Never blocks sign-in: a wallet failure is logged and reported as empty. */
  const ensureWallets = async (userId: string) => {
    try {
      const list = (await wallets.ensureForUser(userId)).map(publicWallet);

      return { platformWallet: list.find((w) => w.chain === "solana") ?? null, platformWallets: list };
    } catch (err) {
      console.error("[auth] platform wallets unavailable:", err instanceof Error ? err.message : err);

      return { platformWallet: null, platformWallets: [] };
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

      return c.json({ user: publicUser(user), wallets: profile?.solanaWallets ?? [], profileSynced, ...(await ensureWallets(user.id)) });
    })

    .get("/me", async (c) => {
      const { privyDid, expiresAt } = c.get("auth");
      const user = (await repo.findByDid(privyDid)) ?? (await repo.upsert({ privyDid }));

      return c.json({ user: publicUser(user), session: { expiresAt }, ...(await ensureWallets(user.id)) });
    });
};
