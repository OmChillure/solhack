import { Hono } from "hono";
import { z } from "zod";
import { notFound } from "../lib/errors";
import { validate } from "../lib/validate";
import { usersRepo } from "../repositories/users";
import { watchlistRepo } from "../repositories/watchlist";
import type { AppDeps, AppEnv } from "../types";

const kind = z.enum(["rwa", "coin", "token"]);
const assetId = z.string().regex(/^[A-Za-z0-9._-]{1,120}$/);

/** The signed-in user's starred assets, stored in Supabase. */
export const watchlistRoutes = ({ db }: AppDeps) => {
  const users = usersRepo(db);
  const items = watchlistRepo(db);
  const userIdFor = async (privyDid: string) => ((await users.findByDid(privyDid)) ?? (await users.upsert({ privyDid }))).id;

  return new Hono<AppEnv>()
    .get("/", async (c) => c.json({ items: await items.list(await userIdFor(c.get("auth").privyDid)) }))
    .put("/", validate("json", z.object({ kind, assetId, label: z.string().trim().max(120).nullish() })), async (c) => {
      const item = await items.add(await userIdFor(c.get("auth").privyDid), c.req.valid("json"));
      return c.json({ item }, 201);
    })
    .delete("/:kind/:assetId", validate("param", z.object({ kind, assetId })), async (c) => {
      const { kind, assetId } = c.req.valid("param");
      const removed = await items.remove(await userIdFor(c.get("auth").privyDid), kind, assetId);
      if (!removed) throw notFound("Not in your watchlist");
      return c.body(null, 204);
    });
};
