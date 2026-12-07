ALTER TABLE "fund_baskets" ADD COLUMN "coverage" double precision;--> statement-breakpoint
ALTER TABLE "fund_baskets" ADD COLUMN "copied" double precision;--> statement-breakpoint
ALTER TABLE "fund_tokens" ADD COLUMN "decimals" integer;--> statement-breakpoint
ALTER TABLE "fund_baskets" DROP COLUMN "skipped";--> statement-breakpoint
ALTER TABLE "fund_tokens" DROP COLUMN "lifi_listed";--> statement-breakpoint
-- Buy checks were LI.FI's; Jupiter (with market makers) fills tokens LI.FI couldn't, so check everything again.
UPDATE "fund_tokens" SET "cost_1k" = NULL, "routable" = NULL, "checked_at" = NULL;--> statement-breakpoint
-- Baskets are rebuilt as copy funds on the next run.
DELETE FROM "fund_baskets";
