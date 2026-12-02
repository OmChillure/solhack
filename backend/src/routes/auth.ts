import { Hono } from "hono";
import { usersRepo } from "../repositories/users";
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
 * POST /api/auth/sync — call right after Privy login. Verifies the identity token
 * (header `privy-id-token`), pulls the linked Solana wallet and upserts the user
 * row in Supabase.  GET /api/auth/me — the current user's row.
 */
export const authRoutes = ({ db, auth }: AppDeps) => {
  const repo = usersRepo(db);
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
      return c.json({ user: publicUser(user), wallets: profile?.solanaWallets ?? [], profileSynced });
    })
    .get("/me", async (c) => {
      const { privyDid, expiresAt } = c.get("auth");
      const user = (await repo.findByDid(privyDid)) ?? (await repo.upsert({ privyDid }));
      return c.json({ user: publicUser(user), session: { expiresAt } });
    });
};
