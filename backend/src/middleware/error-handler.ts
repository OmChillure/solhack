import type { ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { HttpError } from "../lib/errors";

/** Every failure leaves the API as `{ error: { code, message } }`. */
export const onError: ErrorHandler = (err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
  }
  if (err instanceof HTTPException) {
    // Thrown by Hono helpers / validators.
    const code = err.status === 400 ? "BAD_REQUEST" : err.status === 401 ? "UNAUTHORIZED" : "INTERNAL";
    return c.json({ error: { code, message: err.message } }, err.status);
  }
  // Postgres errors carry a SQLSTATE code (directly or on `cause` when wrapped by Drizzle).
  const pgCode = (err as { code?: string }).code ?? (err.cause as { code?: string } | undefined)?.code;
  if (pgCode === "42P01") {
    console.error("[db] table missing — run `bun run db:migrate`:", err.message);
    return c.json({ error: { code: "INTERNAL", message: "Database tables are missing. Run `bun run db:migrate` in backend/." } }, 500);
  }
  console.error("[unhandled]", err);
  return c.json({ error: { code: "INTERNAL", message: "Something went wrong" } }, 500);
};

export const notFound: NotFoundHandler = (c) =>
  c.json({ error: { code: "NOT_FOUND", message: `No route for ${c.req.method} ${c.req.path}` } }, 404);
