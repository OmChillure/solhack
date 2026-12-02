import { createMiddleware } from "hono/factory";
import { HttpError, unauthorized } from "../lib/errors";
import type { AuthService } from "../services/auth";
import type { AppEnv } from "../types";

/** Unverified peek at a JWT's header + claims — for debugging rejections only. */
function describeToken(token: string, expectedAppId?: string) {
  try {
    const [h, p] = token.split(".");
    const dec = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));
    const header = dec(h!);
    const claims = dec(p!);
    const now = Math.floor(Date.now() / 1000);
    return {
      alg: header.alg,
      typ: header.typ,
      kid: header.kid,
      iss: claims.iss,
      aud: claims.aud,
      audMatchesServer: expectedAppId ? claims.aud === expectedAppId : undefined,
      expiresInSec: typeof claims.exp === "number" ? claims.exp - now : undefined,
    };
  } catch {
    return { malformed: true, length: token.length, segments: token.split(".").length };
  }
}

/**
 * Requires `Authorization: Bearer <privy access token>`.
 * On success the verified claims are available as `c.get("auth")`.
 * Outside production, a rejection explains *why* (never echoing the token itself).
 */
export const requireAuth = (auth: AuthService, opts: { debug?: boolean; appId?: string } = {}) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header("authorization") ?? "";
    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() !== "bearer" || !token) throw unauthorized();

    let claims;
    try {
      claims = await auth.verifyAccessToken(token);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      if (!opts.debug) throw unauthorized("Access token is invalid or expired");
      const info = describeToken(token, opts.appId);
      console.warn("[auth] rejected access token:", reason, info);
      throw new HttpError(401, "UNAUTHORIZED", `Access token rejected: ${reason} · ${JSON.stringify(info)}`, info);
    }
    c.set("auth", claims);
    await next();
  });
