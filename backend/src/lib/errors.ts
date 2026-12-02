import type { ContentfulStatusCode } from "hono/utils/http-status";

export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "PLAN_REQUIRED"
  | "UPSTREAM_ERROR"
  | "INTERNAL";

/** Throw anywhere in a handler; the error middleware turns it into `{ error: { code, message } }`. */
export class HttpError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const unauthorized = (msg = "Missing or invalid access token") => new HttpError(401, "UNAUTHORIZED", msg);
export const notFound = (msg = "Not found") => new HttpError(404, "NOT_FOUND", msg);
