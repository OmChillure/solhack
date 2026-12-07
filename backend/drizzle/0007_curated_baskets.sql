DROP TABLE "fund_stocks" CASCADE;--> statement-breakpoint
ALTER TABLE "fund_tokens" ADD COLUMN "volume_24h" double precision;--> statement-breakpoint
ALTER TABLE "fund_tokens" ADD COLUMN "lifi_listed" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "fund_baskets" DROP COLUMN "coverage";--> statement-breakpoint
ALTER TABLE "fund_baskets" DROP COLUMN "copied";--> statement-breakpoint
-- The old copy-a-fund baskets are replaced by the curated ones; nothing to compare against.
DELETE FROM "fund_baskets";