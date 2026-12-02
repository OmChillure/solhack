import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import type { ZodType } from "zod";
import { HttpError } from "./errors";

/** zValidator that reports failures in our `{ error }` shape. */
export const validate = <Target extends keyof ValidationTargets, Schema extends ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result) => {
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
      throw new HttpError(400, "BAD_REQUEST", `Invalid ${target}: ${issues.map((i) => `${i.path || target} ${i.message}`).join("; ")}`, issues);
    }
  });
